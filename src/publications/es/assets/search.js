/* Discover: search and filter the page's lists over the local index. The query and the results stay in this page:
   nothing is requested, stored or written to the address. */
(function () {
  'use strict';
  var tools = document.getElementById('discover-tools');
  var form = document.getElementById('discover-form');
  var data = window.IBR && window.IBR.discover;
  if (!tools || !form || !data) return;
  var rows = [].slice.call(document.querySelectorAll('[data-r]'));
  var groups = [].slice.call(document.querySelectorAll('[data-group]'));
  var entries = [].slice.call(document.querySelectorAll('[data-for]'));
  var selects = [].slice.call(form.querySelectorAll('select'));
  var count = document.getElementById('discover-count');
  var start = document.getElementById('discover-start');      // shown while the stage chosen is Starting
  // a query word matches at the start of a word of the row: the words and the tokens are padded with spaces
  var index = data.rows.map(function (r) { return {w: ' ' + r[0], t: ' ' + r[1] + ' '}; });
  var pause = 0;

  function norm(s) {
    return s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function apply(announce) {
    var q = norm(form.elements.q.value).split(' ').filter(Boolean);
    var want = selects.filter(function (s) { return s.value; }).map(function (s) {
      return ' ' + s.getAttribute('data-p') + ':' + s.value + ' ';
    });
    var shown = 0;
    rows.forEach(function (row, i) {
      var e = index[i];                                          // the rows are in the index's order
      var ok = q.every(function (w) { return e.w.indexOf(' ' + w) >= 0; }) &&
        want.every(function (t) { return e.t.indexOf(t) >= 0; });
      row.hidden = !ok;
      if (ok) shown++;
    });
    if (start) start.hidden = !form.elements.maturity || form.elements.maturity.value !== 'starting';
    groups.forEach(function (g) { g.hidden = !g.querySelector('[data-r]:not([hidden])'); });
    entries.forEach(function (li) {
      var n = document.getElementById(li.getAttribute('data-for')).parentNode.querySelectorAll('[data-r]:not([hidden])').length;
      li.querySelector('.n').textContent = n;
      li.hidden = n === 0;
    });
    var say = function () {
      count.textContent = shown === 0 ? 'Sin coincidencias. Borre los filtros o use menos palabras.' :
        shown + ' of ' + rows.length + (rows.length === 1 ? ' elemento mostrado' : ' elementos mostrados');
    };
    clearTimeout(pause);
    if (announce) pause = setTimeout(say, 400); else say();
  }

  var params = new URLSearchParams(location.search);
  if (params.get('q')) form.elements.q.value = params.get('q');
  selects.forEach(function (s) {
    var v = params.get(s.name);
    if (v && [].some.call(s.options, function (o) { return o.value === v; })) s.value = v;
  });
  // rows follow every change at once; the count is announced after a short pause, so stepping through a list with the
  // arrow keys is announced once, when the visitor stops
  form.addEventListener('input', function () { apply(true); });
  form.addEventListener('change', function () { apply(true); });
  form.addEventListener('submit', function (e) { e.preventDefault(); apply(false); });
  form.addEventListener('reset', function () { setTimeout(function () { apply(false); }, 0); });
  tools.hidden = false;
  apply(false);
})();
