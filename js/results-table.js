/* Results tables (belpho.org/results/…).
 *
 * - Click a column header to sort that table (again: reverse).
 * - Click a teacher / school / region / class / diploma: every table on the page
 *   shows only the rows with that value; a table with no such rows is hidden.
 *   Click the value again, or its chip in the bar above, to show everyone.
 * - A solid line separates groups (diplomas, or countries) while the table is in
 *   its own order or sorted by place, score or the grouping column.
 * - A table wider than the page is shown as cards (whole page at once), so
 *   nothing scrolls sideways; a select then takes over sorting.
 *
 * Markup contract (written by gen_results.py):
 *   <section class="rt-section"><h2>…</h2><div class="table-wrap"><table class="rt" data-break="dip|region">
 *   <th data-col="N" data-type="num|text|place">  sortable header for the N-th cell of each row
 *   <td class="KIND f">   filterable cell; KIND = teacher|school|region|dip|…; several
 *                         <span class="fv"> inside (e.g. three teachers) match separately
 *   <td data-v="…">       sort value overriding the text
 */
(function () {
  'use strict';

  var EN = function () { return (document.documentElement.lang || '').indexOf('en') === 0; };
  var T = {
    only: function () { return EN() ? 'Showing only:' : 'Показаны только:'; },
    clear: function () { return EN() ? 'Show everyone' : 'Показать всех'; },
    rows: function (n, all) { return EN() ? n + ' of ' + all : n + ' из ' + all; },
    hint: function () { return EN() ? 'Click to show only these rows' : 'Нажмите, чтобы показать только эти строки'; },
    sortby: function () { return EN() ? 'Sort by' : 'Сортировка'; },
    reverse: function () { return EN() ? 'Reverse' : 'В обратном порядке'; }
  };
  var SHORT = { 'Теоретический тур': 'Т', 'Экспериментальный тур': 'Э', 'Theoretical round': 'T', 'Experimental round': 'E' };
  var SINGLE = { 'Теоретический тур': 'Теория', 'Экспериментальный тур': 'Эксперимент', 'Theoretical round': 'Theory', 'Experimental round': 'Experiment' };
  var KINDS = ['teacher', 'school', 'region', 'dip', 'place', 'name'];

  function kindOf(td) {
    for (var i = 0; i < KINDS.length; i++) if (td.classList.contains(KINDS[i])) return KINDS[i];
    return '';
  }
  function vals(td) {
    var sp = td.querySelectorAll('.fv');
    if (!sp.length) return [td.textContent.trim()];
    return Array.prototype.map.call(sp, function (x) { return x.textContent.trim(); });
  }
  function num(s) {
    var m = String(s).replace(/\s/g, '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }
  function key(td, type) {
    var raw = td.hasAttribute('data-v') ? td.getAttribute('data-v') : td.textContent.trim();
    if (type === 'num' || type === 'place') { var n = num(raw); return n === null ? Infinity : n; }
    return raw.toLocaleLowerCase('ru');
  }

  var blocks = [];
  var filters = {};            // kind -> value, shared by every table on the page
  var bar = null;

  // ---------------------------------------------------------------- one table
  function setup(table) {
    var tbody = table.tBodies[0];
    if (!tbody) return;
    var wrap = table.closest('.table-wrap') || table;
    var section = table.closest('.rt-section') || wrap;
    var rows = Array.prototype.slice.call(tbody.rows);
    rows.forEach(function (r, i) { r._i = i; });
    var heads = Array.prototype.slice.call(table.querySelectorAll('thead th[data-col]'));
    var b = { table: table, tbody: tbody, wrap: wrap, section: section, rows: rows, heads: heads, sort: null, box: null, sel: null, kinds: {} };
    if (rows[0]) Array.prototype.forEach.call(rows[0].cells, function (td, c) { var k = kindOf(td); if (k && !(k in b.kinds)) b.kinds[k] = c; });

    rows.forEach(function (r) {
      Array.prototype.forEach.call(r.cells, function (td) {
        if (!td.classList.contains('f')) return;
        var sp = td.querySelectorAll('.fv');
        if (sp.length) Array.prototype.forEach.call(sp, function (x) { x.title = T.hint(); x.tabIndex = 0; });
        else { td.title = T.hint(); td.tabIndex = 0; }
      });
    });
    tbody.addEventListener('click', function (e) {
      var td = e.target.closest('td.f');
      if (!td || !tbody.contains(td)) return;
      var sp = e.target.closest('.fv');
      if (!sp && td.querySelector('.fv')) return;
      var k = kindOf(td), v = (sp || td).textContent.trim();
      if (!v || !k) return;
      if (filters[k] === v) delete filters[k]; else filters[k] = v;
      applyAll();
    });
    tbody.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('td.f, td.f .fv')) { e.preventDefault(); e.target.click(); }
    });

    heads.forEach(function (th) {
      th.classList.add('rt-sort');
      th.tabIndex = 0;
      th.setAttribute('aria-sort', 'none');
      function go() {
        var col = +th.getAttribute('data-col');
        sortBy(b, th, (b.sort && b.sort.col === col) ? -b.sort.dir : firstDir(th));
      }
      th.addEventListener('click', go);
      th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });

    if (heads.length) {
      var box = document.createElement('div');
      box.className = 'rt-msort';
      var cap = document.createElement('span');
      var sel = document.createElement('select');
      var rev = document.createElement('button');
      rev.type = 'button';
      rev.className = 'rt-clear';
      box.appendChild(cap); box.appendChild(sel); box.appendChild(rev);
      wrap.parentNode.insertBefore(box, wrap);
      sel.addEventListener('change', function () {
        var th = heads.filter(function (h) { return h.getAttribute('data-col') === sel.value; })[0];
        if (th) sortBy(b, th, firstDir(th));
      });
      rev.addEventListener('click', function () {
        var th = b.sort ? heads.filter(function (h) { return +h.getAttribute('data-col') === b.sort.col; })[0] : heads[0];
        sortBy(b, th, b.sort ? -b.sort.dir : firstDir(th));
      });
      b.box = box; b.sel = sel; b.cap = cap; b.rev = rev;
    }

    blocks.push(b);
    applyLabels(b);
    new MutationObserver(function () { applyLabels(b); fitAll(); }).observe(table.tHead, { subtree: true, characterData: true, childList: true });
  }

  function firstDir(th) { return th.getAttribute('data-type') === 'num' ? -1 : 1; }  // scores: highest first

  function sortBy(b, th, dir) {
    var col = +th.getAttribute('data-col'), type = th.getAttribute('data-type') || 'text';
    b.sort = { col: col, dir: dir };
    var order = b.rows.slice();
    order.sort(function (x, y) {
      var p = key(x.cells[col], type), q = key(y.cells[col], type);
      if (p < q) return -dir;
      if (p > q) return dir;
      return x._i - y._i;
    });
    order.forEach(function (r) { b.tbody.appendChild(r); });
    b.heads.forEach(function (h) { h.setAttribute('aria-sort', 'none'); h.classList.remove('rt-asc', 'rt-desc'); });
    th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
    th.classList.add(dir === 1 ? 'rt-asc' : 'rt-desc');
    if (b.sel) b.sel.value = String(col);
    breaks(b);
  }

  // Column captions from the header grid (rowspan/colspan aware), for the cards.
  function labels(b) {
    var grid = [];
    Array.prototype.forEach.call(b.table.tHead.rows, function (tr, r) {
      if (tr.classList.contains('max')) return;
      grid[r] = grid[r] || [];
      var c = 0;
      Array.prototype.forEach.call(tr.cells, function (th) {
        while (grid[r][c]) c++;
        var rs = th.rowSpan || 1, cs = th.colSpan || 1;
        for (var i = 0; i < rs; i++) for (var j = 0; j < cs; j++) { grid[r + i] = grid[r + i] || []; grid[r + i][c + j] = th; }
        c += cs;
      });
    });
    var out = [];
    grid.forEach(function (row) {
      if (!row) return;
      row.forEach(function (th, c) {
        if (!th) return;
        var t = th.textContent.trim();
        out[c] = out[c] || [];
        if (out[c].indexOf(t) < 0) out[c].push(t);
      });
    });
    return out.map(function (parts) {
      if (!parts) return '';
      if (parts.length > 1 && SHORT[parts[0]]) return SHORT[parts[0]] + (/^\d+$/.test(parts[1]) ? parts[1] : ' ' + parts[1].toLowerCase());
      return SINGLE[parts[0]] || parts[parts.length - 1];
    });
  }
  function applyLabels(b) {
    var lab = labels(b);
    b.rows.forEach(function (r) {
      Array.prototype.forEach.call(r.cells, function (td, c) { if (lab[c]) td.setAttribute('data-label', lab[c]); });
    });
    if (!b.sel) return;
    b.cap.textContent = T.sortby();
    b.rev.textContent = T.reverse();
    var cur = b.sel.value;
    b.sel.textContent = '';
    b.heads.slice().sort(function (x, y) { return x.getAttribute('data-col') - y.getAttribute('data-col'); }).forEach(function (h) {
      var o = document.createElement('option');
      o.value = h.getAttribute('data-col');
      o.textContent = lab[+o.value] || h.textContent.trim();
      b.sel.appendChild(o);
    });
    b.sel.value = cur || (b.sort ? String(b.sort.col) : b.sel.options[0].value);
  }

  // A solid line after each group (diploma I / II / III, or a country), shown only in
  // an order where the groups are contiguous.
  function breaks(b) {
    var by = b.table.getAttribute('data-break');
    var col = by ? b.kinds[by] : undefined;
    b.rows.forEach(function (r) { r.classList.remove('rt-break'); });
    if (col === undefined) return;
    if (b.sort) {
      var sk = '';
      var first = b.rows[0] && b.rows[0].cells[b.sort.col];
      if (first) sk = kindOf(first) || (first.classList.contains('total') ? 'total' : (first.classList.contains('pct') ? 'pct' : ''));
      var ok = sk === by || (by === 'dip' && (sk === 'place' || sk === 'total' || sk === 'pct'));
      if (!ok) return;
    }
    var vis = b.rows.filter(function (r) { return !r.hidden; });
    vis.sort(function (x, y) { return Array.prototype.indexOf.call(b.tbody.rows, x) - Array.prototype.indexOf.call(b.tbody.rows, y); });
    for (var i = 0; i < vis.length - 1; i++) {
      var g = vis[i].cells[col].textContent.trim(), h = vis[i + 1].cells[col].textContent.trim();
      if (g && g !== h) vis[i].classList.add('rt-break');
    }
  }

  // ---------------------------------------------------------------- page-wide filters
  function applyAll() {
    var shown = 0, all = 0, kinds = Object.keys(filters);
    blocks.forEach(function (b) {
      var n = 0;
      b.rows.forEach(function (r) {
        var ok = true;
        kinds.forEach(function (k) {
          if (!ok) return;
          var c = b.kinds[k];
          if (c === undefined || vals(r.cells[c]).indexOf(filters[k]) < 0) ok = false;
        });
        r.hidden = !ok;
        if (ok) n++;
        Array.prototype.forEach.call(r.cells, function (td) {
          var k = kindOf(td), sp = td.querySelectorAll('.fv');
          if (sp.length) Array.prototype.forEach.call(sp, function (x) { x.classList.toggle('rt-on', filters[k] === x.textContent.trim()); });
          else td.classList.toggle('rt-on', !!k && filters[k] !== undefined && td.textContent.trim() === filters[k]);
        });
      });
      b.n = n;
      shown += n; all += b.rows.length;
      breaks(b);
    });
    // a table with no matching rows hides (with its sub-heading); a section hides when all its tables are empty
    blocks.forEach(function (b) {
      var off = kinds.length > 0 && b.n === 0, h = b.wrap.previousElementSibling;
      while (h && !h.classList.contains('rt-sub') && (h.classList.contains('rt-msort') || h.classList.contains('rt-bar'))) h = h.previousElementSibling;
      b.wrap.hidden = off;
      if (b.box) b.box.hidden = off;  // the sort controls of the card view go with their table
      if (h && h.classList.contains('rt-sub')) h.hidden = off;
      b.section.hidden = kinds.length > 0 && !blocks.some(function (o) { return o.section === b.section && o.n > 0; });
    });
    if (!bar) return;
    bar.hidden = kinds.length === 0;
    bar.textContent = '';
    if (!kinds.length) return;
    var lab = document.createElement('span');
    lab.className = 'rt-bar-label';
    lab.textContent = T.only();
    bar.appendChild(lab);
    kinds.forEach(function (k) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'rt-chip';
      chip.textContent = filters[k] + ' ✕';
      chip.addEventListener('click', function () { delete filters[k]; applyAll(); });
      bar.appendChild(chip);
    });
    var count = document.createElement('span');
    count.className = 'rt-count';
    count.textContent = T.rows(shown, all);
    bar.appendChild(count);
    if (kinds.length > 1) {
      var clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'rt-clear';
      clr.textContent = T.clear();
      clr.addEventListener('click', function () { filters = {}; applyAll(); });
      bar.appendChild(clr);
    }
    fitAll();
  }

  // ---------------------------------------------------------------- cards when too wide
  function fitAll() {
    var over = false;
    blocks.forEach(function (b) { b.wrap.classList.remove('rt-cards'); });
    blocks.forEach(function (b) { if (!b.section.hidden && b.table.scrollWidth > b.wrap.clientWidth + 1) over = true; });
    blocks.forEach(function (b) {
      b.wrap.classList.toggle('rt-cards', over);
      if (b.box) b.box.classList.toggle('on', over);
    });
  }
  var pending = false;
  window.addEventListener('resize', function () {
    if (pending) return;
    pending = true;
    requestAnimationFrame(function () { pending = false; fitAll(); });
  });

  function init() {
    var tables = document.querySelectorAll('table.rt');
    if (!tables.length) return;
    bar = document.createElement('div');
    bar.className = 'rt-bar';
    bar.hidden = true;
    var first = tables[0].closest('.rt-section') || tables[0].closest('.table-wrap') || tables[0];
    first.parentNode.insertBefore(bar, first);
    Array.prototype.forEach.call(tables, setup);
    blocks.forEach(breaks);
    fitAll();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  }
  // Grade tabs (<div class="tabs" data-tabs>): one grade at a time, the first tab (or the one in the URL
  // hash) open, the active button highlighted. While a value filter is on, every grade with matching
  // rows is shown, so page-wide filtering keeps working.
  function initTabs() {
    var tabs = document.querySelector('.tabs[data-tabs]');
    if (!tabs) return;
    var links = Array.prototype.slice.call(tabs.querySelectorAll('a[href^="#"]'));
    var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    function show(id, push) {
      var k = links.findIndex(function (a) { return a.getAttribute('href') === '#' + id; });
      if (k < 0) k = 0;
      links.forEach(function (a, i) { a.classList.toggle('is-active', i === k); a.setAttribute('aria-selected', i === k ? 'true' : 'false'); });
      secs.forEach(function (sec, i) { if (sec) sec.classList.toggle('rt-off', i !== k); });
      if (push && history.replaceState) history.replaceState(null, '', '#' + secs[k].id);
      fitAll();
    }
    tabs.setAttribute('role', 'tablist');
    links.forEach(function (a) {
      a.setAttribute('role', 'tab');
      a.addEventListener('click', function (e) { e.preventDefault(); show(a.getAttribute('href').slice(1), true); });
    });
    window.addEventListener('hashchange', function () { show(location.hash.slice(1), false); });
    show(location.hash.slice(1), false);
    if (bar && window.MutationObserver) new MutationObserver(function () {
      document.body.classList.toggle('rt-filtering', !bar.hidden); fitAll();
    }).observe(bar, { attributes: true, attributeFilter: ['hidden'] });
  }
  // English pages: names of participants and teachers in Latin letters (data-en, written by the generator);
  // only the name's own text changes, a note after it («, 8 класс») is translated by the site dictionary
  function englishNames() {
    if (!EN()) return;
    Array.prototype.forEach.call(document.querySelectorAll('[data-en]'), function (el) {
      var t = el.firstChild;
      if (t && t.nodeType === 3) t.nodeValue = el.getAttribute('data-en');
    });
  }
  function start() { englishNames(); init(); initTabs(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
