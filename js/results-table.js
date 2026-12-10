/* Results tables: click a column header to sort, click a teacher / school /
 * region / diploma / team cell to show only rows with that value (click it
 * again, or the ✕ in the filter bar, to show everyone).
 *
 * Markup contract:
 *   <table class="rt">           one per results block
 *   <th data-col="N" data-type="num|text|place|dip">   sortable header for
 *                                 the N-th <td> of each body row (0-based)
 *   <td class="f">               filterable cell (its text is the value); a cell
 *                                 holding several <span class="fv"> (e.g. three
 *                                 teachers) matches each of them separately
 *   <td data-v="...">            optional sort value overriding the text
 */
(function () {
  'use strict';

  var EN = function () { return (document.documentElement.lang || '').indexOf('en') === 0; };
  var T = {
    only: function () { return EN() ? 'Showing only:' : 'Показаны только:'; },
    clear: function () { return EN() ? 'Show everyone' : 'Показать всех'; },
    rows: function (n, all) { return EN() ? n + ' of ' + all : n + ' из ' + all; },
    hint: function () { return EN() ? 'Click to show only these rows' : 'Нажмите, чтобы показать только эти строки'; }
  };
  var DIP = { 'I': 1, 'II': 2, 'III': 3, 'ПО': 4 };

  function num(s) {
    var m = String(s).replace(/\s/g, '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    return m ? parseFloat(m[0]) : null;
  }

  function key(td, type) {
    var raw = td.hasAttribute('data-v') ? td.getAttribute('data-v') : td.textContent.trim();
    if (type === 'dip') return DIP.hasOwnProperty(raw) ? DIP[raw] : 9;
    if (type === 'num' || type === 'place') { var n = num(raw); return n === null ? Infinity : n; }
    return raw.toLocaleLowerCase('ru');
  }

  function setup(table) {
    var tbody = table.tBodies[0];
    if (!tbody) return;
    var rows = Array.prototype.slice.call(tbody.rows);
    rows.forEach(function (r, i) { r._i = i; });
    var filters = {};          // column index -> value
    var sort = null;           // {col, dir}

    var bar = document.createElement('div');
    bar.className = 'rt-bar';
    bar.hidden = true;
    var wrap = table.closest('.table-wrap') || table;
    wrap.parentNode.insertBefore(bar, wrap);

    function colOf(td) { return Array.prototype.indexOf.call(td.parentNode.cells, td); }
    function vals(td) {
      var sp = td.querySelectorAll('.fv');
      if (!sp.length) return [td.textContent.trim()];
      return Array.prototype.map.call(sp, function (x) { return x.textContent.trim(); });
    }

    function apply() {
      var shown = 0;
      rows.forEach(function (r) {
        var ok = true;
        for (var c in filters) {
          var cell = r.cells[c];
          if (!cell || vals(cell).indexOf(filters[c]) < 0) { ok = false; break; }
        }
        r.hidden = !ok;
        if (ok) shown++;
      });
      rows.forEach(function (r) {
        Array.prototype.forEach.call(r.cells, function (td, c) {
          var sp = td.querySelectorAll('.fv');
          if (sp.length) {
            Array.prototype.forEach.call(sp, function (x) { x.classList.toggle('rt-on', filters[c] === x.textContent.trim()); });
          } else {
            td.classList.toggle('rt-on', filters[c] !== undefined && td.textContent.trim() === filters[c]);
          }
        });
      });
      var cols = Object.keys(filters);
      bar.hidden = cols.length === 0;
      bar.textContent = '';
      if (!cols.length) return;
      var lab = document.createElement('span');
      lab.className = 'rt-bar-label';
      lab.textContent = T.only();
      bar.appendChild(lab);
      cols.forEach(function (c) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'rt-chip';
        chip.textContent = filters[c] + ' ✕';
        chip.addEventListener('click', function () { delete filters[c]; apply(); });
        bar.appendChild(chip);
      });
      var count = document.createElement('span');
      count.className = 'rt-count';
      count.textContent = T.rows(shown, rows.length);
      bar.appendChild(count);
      if (cols.length > 1) {
        var all = document.createElement('button');
        all.type = 'button';
        all.className = 'rt-clear';
        all.textContent = T.clear();
        all.addEventListener('click', function () { filters = {}; apply(); });
        bar.appendChild(all);
      }
    }

    tbody.addEventListener('click', function (e) {
      var td = e.target.closest('td.f');
      if (!td || !tbody.contains(td)) return;
      var sp = e.target.closest('.fv');
      if (!sp && td.querySelector('.fv')) return;
      var c = colOf(td), v = (sp || td).textContent.trim();
      if (!v) return;
      if (filters[c] === v) delete filters[c]; else filters[c] = v;
      apply();
    });
    rows.forEach(function (r) {
      Array.prototype.forEach.call(r.cells, function (td) {
        if (!td.classList.contains('f')) return;
        var sp = td.querySelectorAll('.fv');
        if (sp.length) Array.prototype.forEach.call(sp, function (x) { x.title = T.hint(); x.tabIndex = 0; });
        else { td.title = T.hint(); td.tabIndex = 0; }
      });
    });
    tbody.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('td.f, td.f .fv')) { e.preventDefault(); e.target.click(); }
    });

    var heads = Array.prototype.slice.call(table.querySelectorAll('thead th[data-col]'));

    // Column labels from the header grid (rowspan/colspan aware), used as the
    // captions of the values when a row is shown as a card on narrow screens.
    var SHORT = { 'Теоретический тур': 'Т', 'Экспериментальный тур': 'Э', 'Theoretical round': 'T', 'Experimental round': 'E' };
    function labels() {
      var grid = [];
      Array.prototype.forEach.call(table.tHead.rows, function (tr, r) {
        if (tr.classList.contains('max')) return;
        grid[r] = grid[r] || [];
        var c = 0;
        Array.prototype.forEach.call(tr.cells, function (th) {
          while (grid[r][c]) c++;
          var rs = th.rowSpan || 1, cs = th.colSpan || 1;
          for (var i = 0; i < rs; i++) for (var j = 0; j < cs; j++) {
            grid[r + i] = grid[r + i] || [];
            grid[r + i][c + j] = th;
          }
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
        return parts[parts.length - 1];
      });
    }
    function applyLabels() {
      var lab = labels();
      rows.forEach(function (r) {
        Array.prototype.forEach.call(r.cells, function (td, c) { if (lab[c]) td.setAttribute('data-label', lab[c]); });
      });
      fillSelect(lab);
    }

    function sortBy(th, dir) {
      var col = +th.getAttribute('data-col'), type = th.getAttribute('data-type') || 'text';
      sort = { col: col, dir: dir };
      var order = rows.slice();
      order.sort(function (a, b) {
        var x = key(a.cells[col], type), y = key(b.cells[col], type);
        if (x < y) return -dir;
        if (x > y) return dir;
        return a._i - b._i;
      });
      order.forEach(function (r) { tbody.appendChild(r); });
      heads.forEach(function (h) {
        h.setAttribute('aria-sort', 'none');
        h.classList.remove('rt-asc', 'rt-desc');
      });
      th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
      th.classList.add(dir === 1 ? 'rt-asc' : 'rt-desc');
      if (sel) sel.value = String(col);
    }
    function firstDir(th) { return (th.getAttribute('data-type') === 'num') ? -1 : 1; }  // scores: highest first

    heads.forEach(function (th) {
      th.classList.add('rt-sort');
      th.tabIndex = 0;
      th.setAttribute('aria-sort', 'none');
      function go() {
        var col = +th.getAttribute('data-col');
        sortBy(th, (sort && sort.col === col) ? -sort.dir : firstDir(th));
      }
      th.addEventListener('click', go);
      th.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    });

    // Narrow screens hide the header row; a select takes over sorting.
    var sel = null, rev = null;
    if (heads.length) {
      var box = document.createElement('div');
      box.className = 'rt-msort';
      var cap = document.createElement('span');
      cap.className = 'rt-msort-label';
      sel = document.createElement('select');
      rev = document.createElement('button');
      rev.type = 'button';
      rev.className = 'rt-clear';
      box.appendChild(cap); box.appendChild(sel); box.appendChild(rev);
      wrap.parentNode.insertBefore(box, bar);
      sel.addEventListener('change', function () {
        var th = heads.filter(function (h) { return h.getAttribute('data-col') === sel.value; })[0];
        if (th) sortBy(th, firstDir(th));
      });
      rev.addEventListener('click', function () {
        var th = sort ? heads.filter(function (h) { return +h.getAttribute('data-col') === sort.col; })[0] : heads[0];
        sortBy(th, sort ? -sort.dir : firstDir(th));
      });
    }
    function fillSelect(lab) {
      if (!sel) return;
      sel.previousSibling.textContent = EN() ? 'Sort by' : 'Сортировка';
      rev.textContent = EN() ? 'Reverse' : 'В обратном порядке';
      var cur = sel.value;
      sel.textContent = '';
      heads.slice().sort(function (x, y) { return x.getAttribute('data-col') - y.getAttribute('data-col'); }).forEach(function (h) {
        var o = document.createElement('option');
        o.value = h.getAttribute('data-col');
        o.textContent = lab[+o.value] || h.textContent.trim();
        sel.appendChild(o);
      });
      sel.value = cur || (sort ? String(sort.col) : sel.options[0].value);
    }

    // Cards instead of a table whenever the table is wider than the page: measured,
    // not guessed from the screen width, because the tables differ in width.
    if (wrap !== table) blocks.push({ table: table, wrap: wrap, box: box });

    applyLabels();
    // the language switch rewrites the header text after load: relabel and re-measure then
    new MutationObserver(function () { applyLabels(); fitAll(); }).observe(table.tHead, { subtree: true, characterData: true, childList: true });
  }

  // Cards instead of tables whenever a table is wider than the page. Measured, not
  // guessed from the screen width (the tables differ in width), and decided for the
  // whole page at once so one page never mixes tables and cards.
  var blocks = [];
  function fitAll() {
    var over = false;
    blocks.forEach(function (b) { b.wrap.classList.remove('rt-cards'); });
    blocks.forEach(function (b) { if (b.table.scrollWidth > b.wrap.clientWidth + 1) over = true; });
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
    Array.prototype.forEach.call(document.querySelectorAll('table.rt'), setup);
    fitAll();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitAll);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
