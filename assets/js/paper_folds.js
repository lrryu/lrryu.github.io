/* Native details do the unfolding; the end-of-paper button returns to its summary. */
(function () {
  'use strict';
  document.querySelectorAll('button[data-paper-close]').forEach(function (button) {
    var paper = button.closest('details.paper-foldout');
    if (!paper) return;
    var summary = Array.from(paper.children).find(function (child) { return child.matches('summary'); });
    if (!summary) return;
    button.addEventListener('click', function () {
      if (!paper.open) return;
      paper.open = false;
      summary.focus({ preventScroll: true });
      if (typeof summary.scrollIntoView === 'function') {
        var reduce = !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        summary.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
      }
    });
    button.hidden = false;
  });

  var printState = null;
  window.addEventListener('beforeprint', function () {
    if (printState) return;
    printState = Array.from(document.querySelectorAll('details.paper-foldout')).map(function (paper) {
      return { paper: paper, open: paper.open };
    });
    printState.forEach(function (state) { state.paper.open = true; });
  });
  window.addEventListener('afterprint', function () {
    if (!printState) return;
    printState.forEach(function (state) { state.paper.open = state.open; });
    printState = null;
  });
})();
