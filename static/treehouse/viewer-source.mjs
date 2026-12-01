import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const en = new URLSearchParams(location.search).get('lang') === 'en';
const words = en ? {
  title: 'Treehouse · Site scan', back: 'Back to project', scan: 'SITE SCAN\nRoots / stone walls / paths',
  gesture: 'Drag to orbit · Pinch to zoom · Arrow keys to turn', perspective: 'Oblique', top: 'Above', reverse: 'Other side',
  texture: 'Scan', clay: 'Clay', wire: 'Wireframe', reset: 'Reset view',
  note: 'Yung Shue Au, Sha Tau Kok. A lightweight field record retaining the original texture and scan boundary.',
  loading: 'Unfolding the site scan…', failure: 'The 3D view could not load. The static scan remains available.',
  retry: 'Try again', ready: 'The interactive scan is ready.', canvas: 'Interactive treehouse scan. Drag or use arrow keys to orbit, + and − to zoom, R to reset.',
  zoomIn: 'Zoom in', zoomOut: 'Zoom out'
} : {
  loading: '正在展开场地扫描…', failure: '三维视图暂时无法加载，仍可查看静态扫描预览。', retry: '重新载入',
  ready: '交互扫描已载入。', canvas: '树屋交互扫描。拖动或用方向键旋转，加减键缩放，R 键重置。', zoomIn: '放大', zoomOut: '缩小'
};
if (en) {
  document.documentElement.lang = 'en';
  document.title = 'Treehouse · Site scan — Linyu Xiang';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = words[el.dataset.i18n]; el.style.whiteSpace = 'pre-line'; });
  document.querySelector('#back-link').href = '/work/treehouse/';
  document.querySelector('#stage').setAttribute('aria-label', 'Interactive treehouse scan');
  document.querySelector('#poster').alt = 'Oblique view of the Yung Shue Au treehouse scan';
  document.querySelector('#progress').setAttribute('aria-label', 'Model loading progress');
  document.querySelector('.zoom-controls').setAttribute('aria-label', 'Zoom');
  document.querySelectorAll('.control-group').forEach((group, index) => group.setAttribute('aria-label', index ? 'Display mode' : 'Viewpoint'));
}
for (const [id, text] of [['zoom-in', words.zoomIn], ['zoom-out', words.zoomOut]]) {
  const button = document.getElementById(id); button.title = text; button.setAttribute('aria-label', text);
}
const status = document.getElementById('load-state');
document.getElementById('load-text').textContent = words.loading;
const stage = document.getElementById('stage');
let renderer;

async function initialize() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', words.canvas);
  stage.append(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, .01, 1000);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  controls.autoRotate = false;
  controls.enablePan = false;
  controls.minPolarAngle = .015;
  controls.maxPolarAngle = Math.PI * .49;
  controls.zoomSpeed = .7;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x7d828a, 2.6));
  const key = new THREE.DirectionalLight(0xfff2da, 3.2); key.position.set(-10, 16, 12); scene.add(key);
  const fill = new THREE.DirectionalLight(0xe5edff, 1.4); fill.position.set(10, 8, -10); scene.add(fill);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(new URL('./treehouse.glb', import.meta.url).href, event => {
    if (event.total > 0) document.getElementById('progress').value = Math.round(event.loaded / event.total * 100);
  });
  const model = gltf.scene;
  const bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  model.position.sub(center);
  scene.add(model);
  const radius = size.length() / 2;
  let distance = radius * 2.55;
  controls.minDistance = radius * .38;
  controls.maxDistance = radius * 5;
  camera.near = radius / 1000;
  camera.far = radius * 15;
  const meshes = [];
  model.traverse(object => {
    if (!object.isMesh) return;
    const original = object.material;
    const map = original.map;
    if (map) map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const materials = {
      texture: new THREE.MeshBasicMaterial({ map, color: 0xffffff, side: THREE.DoubleSide }),
      clay: new THREE.MeshStandardMaterial({ color: 0xd7d8d6, roughness: .86, metalness: .06, side: THREE.DoubleSide }),
      wire: new THREE.MeshBasicMaterial({ color: 0x7b6c47, wireframe: true, transparent: true, opacity: .54, side: THREE.DoubleSide })
    };
    original.dispose();
    object.material = materials.texture;
    meshes.push({ object, materials });
  });
  const render = () => renderer.render(scene, camera);
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    render();
  }
  function setView(view) {
    const direction = view === 'top' ? new THREE.Vector3(.001, 1, .001) : view === 'reverse' ? new THREE.Vector3(-1, .8, -1.2) : new THREE.Vector3(1, .85, 1.2);
    // Fit narrow viewports too, without cropping the captured site boundary.
    distance = radius * 2.55 * Math.max(1, .9 / camera.aspect);
    camera.position.copy(direction.normalize().multiplyScalar(distance));
    controls.target.set(0, 0, 0);
    controls.update();
    document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
    render();
  }
  function setMode(mode) {
    meshes.forEach(({ object, materials }) => { object.material = materials[mode]; });
    document.querySelectorAll('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === mode)));
    render();
  }
  function zoom(scale) {
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(THREE.MathUtils.clamp(offset.length() * scale, controls.minDistance, controls.maxDistance));
    camera.position.copy(controls.target).add(offset); controls.update(); render();
  }
  controls.addEventListener('change', render);
  controls.addEventListener('start', () => document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', 'false')));
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
  document.querySelectorAll('[data-mode]').forEach(button => button.addEventListener('click', () => setMode(button.dataset.mode)));
  document.getElementById('reset').addEventListener('click', () => { setMode('texture'); setView('perspective'); });
  document.getElementById('zoom-in').addEventListener('click', () => zoom(.82));
  document.getElementById('zoom-out').addEventListener('click', () => zoom(1.22));
  canvas.addEventListener('keydown', event => {
    if (/^Arrow/.test(event.key)) {
      event.preventDefault();
      const sphere = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      if (event.key === 'ArrowLeft') sphere.theta -= .13;
      if (event.key === 'ArrowRight') sphere.theta += .13;
      if (event.key === 'ArrowUp') sphere.phi = Math.max(.02, sphere.phi - .10);
      if (event.key === 'ArrowDown') sphere.phi = Math.min(Math.PI * .49, sphere.phi + .10);
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sphere));
      controls.update(); render();
    } else if (['+', '=', '-', 'r', 'R'].includes(event.key)) {
      event.preventDefault();
      if (event.key.toLowerCase() === 'r') setView('perspective');
      else zoom(event.key === '-' ? 1.22 : .82);
    }
  });
  const observer = new ResizeObserver(resize); observer.observe(stage);
  resize(); setView('perspective');
  document.querySelectorAll('button').forEach(button => { button.disabled = false; });
  document.getElementById('poster').hidden = true;
  status.hidden = true;
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); fail(); });
  // Event-driven rendering, no perpetual animation loop and no automatic camera motion.
  window.addEventListener('pagehide', event => { if (!event.persisted) { observer.disconnect(); controls.dispose(); renderer.dispose(); } });
}
function fail(error) {
  if (error) console.error('Treehouse viewer:', error);
  if (renderer) renderer.domElement.hidden = true;
  document.getElementById('poster').hidden = false;
  status.hidden = false;
  status.textContent = words.failure;
  const retry = document.createElement('a'); retry.href = location.href; retry.textContent = words.retry; status.append(document.createElement('br'), retry);
  document.querySelectorAll('button').forEach(button => { button.disabled = true; });
}
initialize().catch(fail);
