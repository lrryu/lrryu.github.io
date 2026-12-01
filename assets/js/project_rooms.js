/* Project-specific controls: explicit selection and native scrolling, never autoplay. */
(function () {
  'use strict';
  var pans = [];
  var id = 0;

  function owned(root, selector, owner) {
    return Array.from(root.querySelectorAll(selector)).filter(function (node) { return node.closest(owner) === root; });
  }
  function identify(node) {
    if (!node.id) {
      do { id++; } while (document.getElementById('room-control-' + id));
      node.id = 'room-control-' + id;
    }
    return node.id;
  }
  function enabled(button) { return !button.disabled && button.getAttribute('aria-disabled') !== 'true'; }
  function refreshPans(root) {
    pans.forEach(function (pan) { if (root.contains(pan.viewport)) pan.sync(); });
  }

  document.querySelectorAll('[data-room-tabs]').forEach(function (room) {
    var buttons = owned(room, 'button[data-room-tab]', '[data-room-tabs]');
    var panels = owned(room, '[data-room-panel]', '[data-room-tabs]');
    var keys = buttons.map(function (button) { return button.getAttribute('data-room-tab'); });
    if (!buttons.length || new Set(keys).size !== keys.length || keys.some(function (key) { return !key; })) return;
    var matched = buttons.map(function (button) {
      return panels.filter(function (panel) { return panel.getAttribute('data-room-panel') === button.getAttribute('data-room-tab'); });
    });
    if (panels.length !== buttons.length || matched.some(function (items) { return items.length !== 1; })) return;
    panels = matched.map(function (items) { return items[0]; });
    var initial = buttons.findIndex(function (button, index) { return enabled(button) && !panels[index].hidden; });
    if (initial < 0) initial = buttons.findIndex(enabled);
    if (initial < 0) return;
    room.setAttribute('data-deck-ignore', '');
    buttons.forEach(function (button, index) {
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-controls', identify(panels[index]));
      panels[index].setAttribute('role', 'tabpanel');
      panels[index].setAttribute('aria-labelledby', identify(button));
    });

    function select(index, focus) {
      if (!enabled(buttons[index])) return;
      var hiddenFocus = panels.some(function (panel, i) { return i !== index && panel.contains(document.activeElement); });
      panels[index].hidden = false;
      panels[index].inert = false;
      if (focus || hiddenFocus) buttons[index].focus({ preventScroll: true });
      buttons.forEach(function (button, i) {
        var selected = i === index;
        button.setAttribute('aria-selected', String(selected));
        button.setAttribute('aria-pressed', String(selected));
        button.tabIndex = selected ? 0 : -1;
        panels[i].hidden = !selected;
        panels[i].inert = !selected;
      });
      refreshPans(room);
    }
    buttons.forEach(function (button, index) {
      button.addEventListener('click', function () { select(index, false); });
      button.addEventListener('keydown', function (event) {
        if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        var available = buttons.filter(enabled);
        if (!available.length || !enabled(button)) return;
        var position = available.indexOf(button);
        if (event.key === 'ArrowRight') position = (position + 1) % available.length;
        else if (event.key === 'ArrowLeft') position = (position + available.length - 1) % available.length;
        else if (event.key === 'Home') position = 0;
        else if (event.key === 'End') position = available.length - 1;
        else return;
        event.preventDefault();
        select(buttons.indexOf(available[position]), true);
      });
    });
    select(initial, false);
  });

  document.querySelectorAll('[data-room-stack]').forEach(function (room) {
    var cards = owned(room, '[data-stack-card]', '[data-room-stack]');
    var buttons = owned(room, 'button[data-stack-select]', '[data-room-stack]');
    var pairs = buttons.map(function (button) {
      var key = button.getAttribute('data-stack-select');
      var matches = cards.filter(function (card) { return key && card.getAttribute('data-stack-card') === key; });
      return { button: button, card: matches.length === 1 ? matches[0] : null };
    }).filter(function (pair) { return pair.card; });
    if (!pairs.length) return;
    room.setAttribute('data-deck-ignore', '');
    function select(card) {
      card.inert = false;
      if (cards.some(function (item) { return item !== card && item.contains(document.activeElement); })) {
        pairs.find(function (pair) { return pair.card === card; }).button.focus({ preventScroll: true });
      }
      cards.forEach(function (item) {
        item.classList.toggle('is-front', item === card);
        item.inert = item !== card;
      });
      buttons.forEach(function (button) { button.setAttribute('aria-pressed', String(button.getAttribute('data-stack-select') === card.getAttribute('data-stack-card'))); });
    }
    pairs.forEach(function (pair) { pair.button.addEventListener('click', function () { if (enabled(pair.button)) select(pair.card); }); });
    var initial = pairs.find(function (pair) { return pair.card.classList.contains('is-front'); }) || pairs[0];
    select(initial.card);
  });

  document.querySelectorAll('[data-room-pan]').forEach(function (room) {
    var range = owned(room, 'input[data-pan-range]', '[data-room-pan]')[0];
    var viewport = owned(room, '[data-pan-viewport]', '[data-room-pan]')[0];
    if (!range || !viewport) return;
    room.setAttribute('data-deck-ignore', '');
    range.min = '0';
    range.max = '100';
    function extent() { return Math.max(0, viewport.scrollWidth - viewport.clientWidth); }
    function sync() {
      var width = extent();
      range.disabled = width <= 0 || viewport.clientWidth <= 0;
      range.value = String(range.disabled ? 0 : Math.min(100, Math.max(0, viewport.scrollLeft / width * 100)));
    }
    function pan() {
      var value = Number(range.value);
      if (!Number.isFinite(value) || range.disabled) return;
      viewport.scrollLeft = extent() * Math.min(100, Math.max(0, value)) / 100;
      sync();
    }
    range.addEventListener('input', pan);
    range.addEventListener('change', pan);
    viewport.addEventListener('scroll', sync, { passive: true });
    viewport.addEventListener('load', sync, true);
    window.addEventListener('resize', sync);
    var deck = room.closest('[data-deck]');
    if (deck) deck.addEventListener('deckchange', sync);
    if (typeof window.ResizeObserver === 'function') {
      var observer = new window.ResizeObserver(sync);
      observer.observe(viewport);
    }
    pans.push({ viewport: viewport, sync: sync });
    sync();
  });
})();
