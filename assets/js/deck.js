/* A progressively enhanced slide reader. Ordinary sections and anchor links are
   the fallback; no JavaScript, missing controls, and reduced motion are supported. */
(function () {
  'use strict';
  var deck = document.querySelector('[data-deck]');
  if (!deck) return;
  var slides = Array.from(deck.children).filter(function (node) { return node.matches('[data-slide]'); });
  var ids = slides.map(function (slide) { return slide.id; });
  if (!slides.length || ids.some(function (id) { return !id; }) || new Set(ids).size !== ids.length) return;

  var previous = Array.from(document.querySelectorAll('[data-deck-prev]'));
  var next = Array.from(document.querySelectorAll('[data-deck-next]'));
  var counters = Array.from(document.querySelectorAll('[data-deck-count]'));
  var statuses = Array.from(document.querySelectorAll('[data-deck-status]'));
  var links = Array.from(document.querySelectorAll('[data-deck-link]'));
  var reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: true };
  var current = -1;
  var animation = null;
  var printing = false;
  var lastHash = null;
  var lastMove = -Infinity;
  var wheelSum = 0;
  var lastWheel = -Infinity;
  var ignored = 'input,textarea,select,button,summary,iframe,canvas,video,audio,[contenteditable]:not([contenteditable="false"]),[role="slider"],[role="tablist"],[role="listbox"],[role="menu"],[data-deck-ignore],.poem-scroll';

  function element(node) { return node && (node.nodeType === 1 ? node : node.parentElement); }
  function destination(hash) {
    var id;
    try { id = decodeURIComponent((hash || '').replace(/^#/, '')); }
    catch (_) { return null; }
    if (!id) return { index: 0, target: slides[0] };
    var target = document.getElementById(id);
    if (!target) return null;
    var index = slides.findIndex(function (slide) { return slide === target || slide.contains(target); });
    if (index >= 0) return { index: index, target: target };
    if (target === deck || target.contains(deck)) return { index: 0, target: slides[0] };
    return null;
  }

  function focusTarget(target) {
    if (!target.hasAttribute('tabindex') && !target.matches('a[href],button,input,select,textarea')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }

  function updateHistory(target) {
    var hash = '#' + encodeURIComponent(target.id);
    if (window.location.hash !== hash) {
      try { window.history.pushState(null, '', hash); }
      catch (_) { window.location.hash = hash; }
    }
    lastHash = window.location.hash;
  }

  function enter(slide, direction) {
    if (animation) { animation.cancel(); animation = null; }
    if (reducedMotion.matches || typeof slide.animate !== 'function') return;
    var mode = slide.getAttribute('data-transition');
    var frames = [{ opacity: 0 }, { opacity: 1 }];
    if (mode === 'rise') frames = [{ opacity: 0, transform: 'translateY(' + (direction * 18) + 'px)' }, { opacity: 1, transform: 'translateY(0)' }];
    if (mode === 'reveal') frames = [{ opacity: 0.5, clipPath: direction > 0 ? 'inset(0 12% 0 0)' : 'inset(0 0 0 12%)' }, { opacity: 1, clipPath: 'inset(0)' }];
    animation = slide.animate(frames, { duration: mode === 'fade' ? 240 : 340, easing: 'cubic-bezier(.2,.65,.3,1)' });
  }

  function show(index, options) {
    options = options || {};
    if (printing || index < 0 || index >= slides.length) return false;
    var old = slides[current];
    var changed = current !== index;
    var active = slides[index];
    var target = options.target || active;
    var mustMoveFocus = slides.some(function (slide, i) { return i !== index && slide.contains(document.activeElement); });
    active.hidden = false;
    active.inert = false;
    current = index;
    if (changed && !options.target) active.scrollTop = 0;
    previous.forEach(function (button) { button.disabled = index === 0; });
    next.forEach(function (button) { button.disabled = index === slides.length - 1; });
    var disabledFocus = previous.concat(next).some(function (button) { return button.disabled && button === document.activeElement; });
    if (options.focus || mustMoveFocus || disabledFocus) focusTarget(target);
    slides.forEach(function (slide, i) {
      var selected = i === index;
      slide.classList.toggle('is-active', selected);
      slide.hidden = !selected;
      slide.inert = !selected;
    });
    links.forEach(function (link) {
      var located = destination(link.hash || link.getAttribute('href'));
      if (located && located.index === index) link.setAttribute('aria-current', 'step');
      else link.removeAttribute('aria-current');
    });
    var count = (index + 1) + ' / ' + slides.length;
    var title = active.getAttribute('data-slide-title') || active.id;
    counters.forEach(function (node) { node.textContent = count; });
    statuses.forEach(function (node) { node.textContent = count + ' · ' + title; });
    if (options.history) updateHistory(target);
    if (options.scroll !== false && target !== active && typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    if (changed) {
      lastMove = Date.now();
      wheelSum = 0;
      if (old && options.animate !== false) enter(active, index > slides.indexOf(old) ? 1 : -1);
      deck.dispatchEvent(new CustomEvent('deckchange', { detail: { index: index, id: active.id, total: slides.length } }));
    }
    return true;
  }

  function move(delta, focus) { return show(current + delta, { history: true, focus: focus }); }
  previous.forEach(function (button) { button.addEventListener('click', function () { move(-1, false); }); });
  next.forEach(function (button) { button.addEventListener('click', function () { move(1, false); }); });

  document.addEventListener('click', function (event) {
    if (printing || event.defaultPrevented || (event.button != null && event.button !== 0) || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    var node = element(event.target);
    var link = node && node.closest('a[href]');
    if (!link || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    var url;
    try { url = new URL(link.getAttribute('href'), window.location.href); } catch (_) { return; }
    var here = new URL(window.location.href);
    if (url.origin !== here.origin || url.pathname !== here.pathname || url.search !== here.search || !url.hash) return;
    var found = destination(url.hash);
    if (!found) return;
    event.preventDefault();
    show(found.index, { target: found.target, history: true, focus: deck.contains(link) || !link.hasAttribute('data-deck-link') });
  });

  function fromHash() {
    if (printing || lastHash === window.location.hash) return;
    lastHash = window.location.hash;
    var found = destination(lastHash);
    if (found) show(found.index, { target: found.target, focus: true });
  }
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('popstate', fromHash);

  document.addEventListener('keydown', function (event) {
    if (printing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    var node = element(event.target);
    if (node && node.closest(ignored + ',a,[role="button"]')) return;
    var index = current;
    if (event.key === 'ArrowRight' || event.key === 'PageDown') index++;
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') index--;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = slides.length - 1;
    else return;
    if (index >= 0 && index < slides.length) {
      event.preventDefault();
      show(index, { history: true, focus: true });
    }
  });

  function canScroll(node, direction) {
    for (var parent = node; parent && parent !== deck; parent = parent.parentElement) {
      var overflow = window.getComputedStyle(parent).overflowY;
      if (/(auto|scroll|overlay)/.test(overflow) && parent.scrollHeight > parent.clientHeight + 2) {
        if (direction > 0 && parent.scrollTop + parent.clientHeight < parent.scrollHeight - 2) return true;
        if (direction < 0 && parent.scrollTop > 2) return true;
      }
    }
    return false;
  }
  deck.addEventListener('wheel', function (event) {
    if (printing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    var node = element(event.target);
    if (!node || node.closest(ignored)) return;
    var delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? deck.clientHeight : 1);
    var direction = Math.sign(delta);
    if (!direction) return;
    if (canScroll(node, direction)) { wheelSum = 0; return; }
    if (current + direction < 0 || current + direction >= slides.length) { wheelSum = 0; return; }
    event.preventDefault();
    var now = Date.now();
    if (now - lastMove < 650) return;
    if (now - lastWheel > 200 || Math.sign(wheelSum) !== direction) wheelSum = 0;
    lastWheel = now;
    wheelSum += delta;
    if (Math.abs(wheelSum) >= 85) move(direction, true);
  }, { passive: false });

  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', function () {
    if (reducedMotion.matches && animation) { animation.cancel(); animation = null; }
  });
  window.addEventListener('beforeprint', function () {
    printing = true;
    if (animation) animation.cancel();
    slides.forEach(function (slide) { slide.hidden = false; slide.inert = false; });
    document.documentElement.classList.remove('deck-ready');
  });
  window.addEventListener('afterprint', function () {
    printing = false;
    show(current, { animate: false });
    document.documentElement.classList.add('deck-ready');
  });

  var initial = destination(window.location.hash) || { index: 0, target: slides[0] };
  show(initial.index, { target: initial.target, animate: false, scroll: false });
  lastHash = window.location.hash;
  document.documentElement.classList.add('deck-ready');
  document.documentElement.scrollTop = 0;
  if (document.body) document.body.scrollTop = 0;
  if (initial.target !== slides[initial.index]) initial.target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
})();
