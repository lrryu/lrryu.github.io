/* Native scrolls stay readable without this enhancement; no automatic playback. */
(function () {
  'use strict';
  var records = [];
  var histories = [];
  var printing = false;
  var printState = null;
  var action = 0;

  function directSummary(paper) {
    return Array.from(paper.children).find(function (child) { return child.matches('summary'); });
  }
  function scrollTo(node, block) {
    if (!node || typeof node.scrollIntoView !== 'function') return;
    var reduce = !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollIntoView({ block: block, inline: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
  }
  function returnToSummary(record) {
    record.summary.focus({ preventScroll: true });
    scrollTo(record.summary, 'nearest');
  }
  function setOpen(record, open) {
    // Update before mutating: the native toggle event may arrive after another click or print.
    record.seenOpen = open;
    record.paper.open = open;
  }
  function recordFor(paper, group, closeSelector) {
    var summary = directSummary(paper);
    if (!summary) return null;
    var record = { paper: paper, summary: summary, seenOpen: paper.open, intent: 0 };
    records.push(record);
    summary.addEventListener('click', function (event) {
      if (printing || event.defaultPrevented) return;
      record.intent = ++action;
      group.lastAction = record;
    });
    paper.querySelectorAll(closeSelector).forEach(function (button) {
      if (button.closest('details') !== paper) return;
      button.addEventListener('click', function () {
        if (printing || !paper.open) return;
        group.lastAction = record;
        setOpen(record, false);
        if (record.sync) record.sync();
        returnToSummary(record);
      });
      button.hidden = false;
    });
    record.onClose = function () {
      // A delayed close from an older interaction must not steal the newer summary's focus.
      if (group.lastAction === record || (!group.lastAction && paper.contains(document.activeElement))) returnToSummary(record);
    };
    return record;
  }

  document.querySelectorAll('[data-nine-stars]').forEach(function (room) {
    var group = { records: [], lastAction: null };
    Array.from(room.querySelectorAll('details[data-star-scroll]')).filter(function (paper) {
      return paper.closest('[data-nine-stars]') === room;
    }).forEach(function (paper) {
      var record = recordFor(paper, group, 'button[data-star-close]');
      if (record) group.records.push(record);
    });
    if (!group.records.length) return;
    room.setAttribute('data-deck-ignore', '');
    var initial = group.records.find(function (record) { return record.paper.open; });
    group.records.forEach(function (record) {
      if (record !== initial && record.paper.open) setOpen(record, false);
      record.paper.addEventListener('toggle', function () {
        if (printing || record.seenOpen === record.paper.open) return;
        record.seenOpen = record.paper.open;
        if (!record.paper.open) { record.onClose(); return; }
        var winner = group.records.filter(function (item) { return item.paper.open; }).reduce(function (best, item) {
          return item.intent > best.intent ? item : best;
        }, record);
        if (winner !== record) { setOpen(record, false); return; }
        group.records.forEach(function (other) { if (other !== record && other.paper.open) setOpen(other, false); });
        scrollTo(record.paper.querySelector('.star-scroll-body') || record.summary, 'start');
      });
    });
  });

  document.querySelectorAll('details[data-history-scroll]').forEach(function (paper) {
    var record = recordFor(paper, { lastAction: null }, 'button[data-history-close]');
    if (!record) return;
    paper.setAttribute('data-deck-ignore', '');
    var viewport = paper.querySelector('[data-history-viewport]');
    var range = paper.querySelector('input[type="range"][data-history-position]');
    if (viewport && range) {
      range.min = '0';
      range.max = '100';
      function extent() { return Math.max(0, viewport.scrollWidth - viewport.clientWidth); }
      record.sync = function () {
        if (printing) return;
        var width = extent();
        range.disabled = !paper.open || viewport.clientWidth <= 0 || width <= 0;
        range.value = String(range.disabled ? 0 : Math.min(100, Math.max(0, viewport.scrollLeft / width * 100)));
      };
      function pan() {
        if (printing || range.disabled) return;
        var value = Number(range.value);
        if (!Number.isFinite(value)) return;
        viewport.scrollLeft = extent() * Math.min(100, Math.max(0, value)) / 100;
        record.sync();
      }
      range.addEventListener('input', pan);
      range.addEventListener('change', pan);
      viewport.addEventListener('scroll', record.sync, { passive: true });
      viewport.addEventListener('load', record.sync, true);
      window.addEventListener('resize', record.sync);
      var deck = paper.closest('[data-deck]');
      if (deck) deck.addEventListener('deckchange', record.sync);
      if (typeof window.ResizeObserver === 'function') {
        var observer = new window.ResizeObserver(record.sync);
        observer.observe(viewport);
      }
      range.hidden = false;
      var wrapper = range.closest('[data-history-range]');
      if (wrapper && paper.contains(wrapper)) wrapper.hidden = false;
      histories.push(record);
      record.sync();
    }
    paper.addEventListener('toggle', function () {
      if (printing || record.seenOpen === paper.open) return;
      record.seenOpen = paper.open;
      if (record.sync) record.sync();
      if (!paper.open) record.onClose();
    });
  });

  window.addEventListener('beforeprint', function () {
    if (printing) return;
    printing = true;
    printState = records.map(function (record) { return { record: record, open: record.paper.open }; });
    records.forEach(function (record) { setOpen(record, true); });
  });
  window.addEventListener('afterprint', function () {
    if (!printState) return;
    printState.forEach(function (state) { setOpen(state.record, state.open); });
    printState = null;
    printing = false;
    histories.forEach(function (record) { record.sync(); });
  });
})();
