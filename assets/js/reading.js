/* Keep the two language editions on the same page of the home sequence. */
(function () {
  'use strict';
  const deck = document.querySelector('.home-exhibition');
  const position = document.querySelector('.deck-position');
  if (!deck || !position || !document.documentElement.classList.contains('deck-ready')) return;
  const alt = document.querySelector('.lang');
  const chapters = Array.from(deck.querySelectorAll('[data-slide]'));
  const stops = document.createElement('nav');
  stops.className = 'chapter-stops';
  stops.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Contents' : '本页目录');
  const points = chapters.map(slide => {
    const link = document.createElement('a');
    link.href = '#' + slide.id;
    link.title = slide.dataset.slideTitle;
    link.setAttribute('aria-label', link.title);
    stops.append(link);
    return link;
  });
  position.prepend(stops);

  function sync() {
    const index = chapters.findIndex(slide => !slide.hidden);
    if (index < 0) return;
    points.forEach((point, n) => {
      if (index === n) point.setAttribute('aria-current', 'step');
      else point.removeAttribute('aria-current');
    });
    if (alt) alt.hash = index ? chapters[index].id : '';
  }

  deck.addEventListener('deckchange', sync);
  sync();
})();

// Direct links to the original plates remain usable without dialog support.
(function () {
  'use strict';
  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;
  const panorama = document.getElementById('panorama-detail');
  const viewport = panorama.querySelector('.pan-view');
  const photo = viewport.querySelector('img');
  const heading = document.getElementById('panorama-title');
  const title = heading.textContent;
  panorama.querySelector('.pan-zoom').addEventListener('click', () => {
    viewport.classList.toggle('actual-size');
    viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
  });
  document.querySelectorAll('[data-reader]').forEach(link => {
    const dialog = document.getElementById(link.dataset.reader);
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (dialog === panorama) {
        viewport.classList.remove('actual-size');
        heading.textContent = title + ' · ' + link.closest('figure').querySelector('figcaption span').textContent;
        photo.src = link.href;
        photo.alt = link.querySelector('img').alt;
        viewport.scrollLeft = 0;
      }
      dialog.showModal();
      dialog.scrollTop = link.hasAttribute('data-metrics') ? dialog.scrollHeight : 0;
    });
  });
  document.querySelectorAll('.plate-detail').forEach(dialog => {
    dialog.addEventListener('keydown', event => event.stopPropagation());
    dialog.addEventListener('click', event => {
      if (event.target.closest('[data-deck-link]')) dialog.close();
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
  });
  document.querySelector('.home-exhibition').addEventListener('deckchange', () => {
    document.querySelectorAll('.plate-detail[open]').forEach(dialog => dialog.close());
  });
})();
