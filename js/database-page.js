/* Revogue /database page: reads /api/database/overview and renders each table. */
(function (global) {
  'use strict';
  const Config = (global.Revogue && global.Revogue.Config) || {};
  const base = String(Config.API_BASE_URL || '/api').replace(/\/$/, '');

  function el(tag, attrs, children) {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => (k === 'class' ? (n.className = v) : n.setAttribute(k, v)));
    [].concat(children || []).forEach((c) => n.append(c));
    return n;
  }

  function cell(v) {
    if (v === null || v === undefined) return el('span', { class: 'db-null' }, 'NULL');
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  }

  function typeLabel(c) {
    const t = c.data_type.replace('character varying', 'varchar').replace('timestamp with time zone', 'timestamptz');
    return c.max_len ? `${t}(${c.max_len})` : t;
  }

  function tableWrap(headers, rows) {
    const thead = el('thead', {}, el('tr', {}, headers.map((h) => el('th', { scope: 'col' }, h))));
    const tbody = el('tbody', {}, rows);
    return el('div', { class: 'doc-table-wrap' }, el('table', { class: 'doc-table' }, [thead, tbody]));
  }

  function renderTable(t) {
    const pk = new Set(), fk = new Set();
    t.constraints.forEach((c) => {
      const m = c.definition.match(/\(([^)]+)\)/);
      if (!m) return;
      const cols = m[1].split(',').map((s) => s.trim().replace(/"/g, ''));
      if (c.type === 'p') cols.forEach((x) => pk.add(x));
      if (c.type === 'f') cols.forEach((x) => fk.add(x));
    });

    const colRows = t.columns.map((c) => {
      const name = el('td', {}, c.column_name);
      if (pk.has(c.column_name)) name.append(el('span', { class: 'key-tag' }, 'PK'));
      if (fk.has(c.column_name)) name.append(el('span', { class: 'key-tag key-tag--fk' }, 'FK'));
      return el('tr', {}, [name, el('td', {}, typeLabel(c)), el('td', {}, c.is_nullable === 'YES' ? 'yes' : 'no'), el('td', {}, c.column_default || '')]);
    });

    const rules = t.constraints.filter((c) => c.type !== 'n').map((c) => el('li', {}, c.definition));
    const names = t.columns.map((c) => c.column_name);
    const dataRows = t.rows.map((r) => el('tr', {}, names.map((n) => el('td', {}, cell(r[n])))));
    const shown = t.rows.length < t.row_count ? ` Showing the first ${t.rows.length}.` : '';

    return el('section', { class: 'db-table', id: `t-${t.name}` }, [
      el('div', { class: 'db-table__head' }, [el('h2', {}, t.name), el('span', { class: 'db-table__count' }, `${t.row_count} row${t.row_count === 1 ? '' : 's'}, ${t.columns.length} columns`)]),
      el('h3', {}, 'Columns'),
      tableWrap(['Column', 'Type', 'Nullable', 'Default'], colRows),
      rules.length ? el('h3', {}, 'Keys and rules') : '',
      rules.length ? el('ul', { class: 'db-rules' }, rules) : '',
      el('h3', {}, `Rows${shown}`),
      t.rows.length ? tableWrap(names, dataRows) : el('p', { class: 'db-empty' }, 'This table is empty.')
    ]);
  }

  async function init() {
    const { brandLogo } = (global.Revogue && global.Revogue.Icons) || {};
    const brand = document.getElementById('db-brand-link');
    if (brand && brandLogo) brand.innerHTML = brandLogo(false);

    const chip = document.getElementById('db-chip');
    const text = document.getElementById('db-chip-text');
    if (Config.USE_MOCK_API !== false) {
      chip.dataset.state = 'off';
      text.innerHTML = 'This copy is in demo mode, so there is no database. Open the live site or <a href="../backendsetup/">connect a local backend</a>.';
      return;
    }
    try {
      const res = await fetch(`${base}/database/overview`, { credentials: 'include' });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      const total = data.tables.reduce((s, t) => s + t.row_count, 0);
      chip.dataset.state = 'ok';
      text.textContent = `Live from ${data.engine} on ${data.host}: ${data.tables.length} tables, ${total} rows.`;
      const jump = document.getElementById('db-jump');
      data.tables.forEach((t) => {
        const a = el('a', { href: `#t-${t.name}` }, [t.name, el('small', {}, String(t.row_count))]);
        jump.append(a);
      });
      jump.hidden = false;
      document.getElementById('db-relations').hidden = false;
      const host = document.getElementById('db-tables');
      data.tables.forEach((t) => host.append(renderTable(t)));
    } catch (_) {
      chip.dataset.state = 'warn';
      text.textContent = 'Could not read the database. Is the server running and connected?';
    }
  }
  document.addEventListener('DOMContentLoaded', init);
})(window);
