# Treehouse viewer dependencies

The viewer is fully self-hosted. It does not request models, scripts, textures, or telemetry from a CDN.

- **Three.js 0.187.0**, MIT. Copyright Three.js authors. Source: https://github.com/mrdoob/three.js. Full license: `THREE-LICENSE.txt`. The bundle contains WebGLRenderer, OrbitControls, GLTFLoader and their required dependencies.
- **meshoptimizer decoder**, bundled with Three.js 0.187.0, MIT. Copyright Arseny Kapoulkine. Source: https://github.com/zeux/meshoptimizer. Full license: `MESHOPT-LICENSE.txt`.
- **gltfpack 1.3.0**, MIT, is a build-time model converter only and is not shipped to the visitor. Source: https://github.com/zeux/meshoptimizer/tree/master/gltf.

`viewer-source.mjs` is the editable source; `viewer.js` is the minified browser bundle, generated with esbuild. The source module's package imports require a build step; the HTML loads only `viewer.js`.

The supplied Scaniverse OBJ, MTL and texture remain untouched in the original source directory. `tools/prepare_treehouse.py` documents the geometry simplification, texture reduction and deterministic static scan rendering. `model-info.json` records exact sizes and counts. The lightweight model is a visual record, not survey-grade data.
