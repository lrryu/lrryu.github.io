/* Loading is explicit, so the 3D scene never captures a passing scroll. */
document.querySelectorAll('[data-model-launch]').forEach(function (button) {
  button.addEventListener('click', function () {
    var host = button.closest('[data-model-host]');
    if (!host || host.querySelector('iframe')) return;
    var frame = document.createElement('iframe');
    frame.src = button.dataset.modelLaunch;
    frame.title = button.dataset.modelTitle || 'Treehouse 3D';
    frame.className = 'model-frame';
    frame.allow = 'fullscreen';
    host.appendChild(frame);
    host.classList.add('is-loaded');
    frame.focus();
  });
});
document.querySelectorAll('[data-model-close]').forEach(function (button) {
  button.addEventListener('click', function () {
    var host = button.closest('[data-model-host]');
    var frame = host.querySelector('iframe');
    if (frame) frame.remove();
    host.classList.remove('is-loaded');
    host.querySelector('[data-model-launch]').focus();
  });
});
document.querySelectorAll('[data-deck]').forEach(function (deck) { deck.addEventListener('deckchange', function () {
  document.querySelectorAll('[data-slide][hidden] [data-model-host]').forEach(function (host) {
    var frame = host.querySelector('iframe');
    if (frame) frame.remove();
    host.classList.remove('is-loaded');
  });
}); });
