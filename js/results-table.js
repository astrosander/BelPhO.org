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

    var heads = table.querySelectorAll('thead th[data-col]');
    Array.prototype.forEach.call(heads, function (th) {
      th.classList.add('rt-sort');
      th.tabIndex = 0;
      th.setAttribute('aria-sort', 'none');
      function go() {
        var col = +th.getAttribute('data-col'), type = th.getAttribute('data-type') || 'text';
        // first click: scores highest first, everything else ascending; next click reverses
        var dir = (sort && sort.col === col) ? -sort.dir : ((type === 'num') ? -1 : 1);
        sort = { col: col, dir: dir };
        var order = rows.slice();
        if (sort) {
          order.sort(function (a, b) {
            var x = key(a.cells[col], type), y = key(b.cells[col], type);
            if (x < y) return -dir;
            if (x > y) return dir;
            return a._i - b._i;
          });
        } else {
          order.sort(function (a, b) { return a._i - b._i; });
        }
        order.forEach(function (r) { tbody.appendChild(r); });
        Array.prototype.forEach.call(heads, function (h) {
          h.setAttribute('aria-sort', 'none');
          h.classList.remove('rt-asc', 'rt-desc');
        });
        if (sort) {
          th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
          th.classList.add(dir === 1 ? 'rt-asc' : 'rt-desc');
        }
      }
      th.addEventListener('click', go);
      th.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
      });
    });
  }

  function init() {
    Array.prototype.forEach.call(document.querySelectorAll('table.rt'), setup);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
