/* Revogue /backend page: brand logos, live API status, try-it panel, contents scroll-spy. */
(function (global) {
  'use strict';

  const Config = (global.Revogue && global.Revogue.Config) || {};
  const live = Config.USE_MOCK_API === false;
  const base = String(Config.API_BASE_URL || '/api').replace(/\/$/, '');

  function initBrands() {
    if (!global.Revogue || !global.Revogue.Icons) return;
    const { brandLogo } = global.Revogue.Icons;
    const header = document.getElementById('backend-brand-link');
    const footer = document.getElementById('backend-footer-logo');
    if (header) header.innerHTML = brandLogo(false);
    if (footer) footer.innerHTML = brandLogo(true);
  }

  async function getJson(path) {
    const started = performance.now();
    const res = await fetch(base + path, { credentials: 'include', headers: { Accept: 'application/json' } });
    const ms = Math.round(performance.now() - started);
    let body;
    try { body = await res.json(); } catch (_) { body = null; }
    return { res, body, ms };
  }

  async function initLiveChip() {
    const chip = document.getElementById('live-chip');
    const text = document.getElementById('live-chip-text');
    if (!chip || !text) return;
    if (!live) {
      chip.dataset.state = 'off';
      text.innerHTML = 'This copy is in demo mode, so there is no API to check. <a href="../backendsetup/">Connect a backend</a>';
      return;
    }
    try {
      const { body, ms } = await getJson('/health');
      const db = body && body.db;
      if (db && db.connected) {
        chip.dataset.state = 'ok';
        text.textContent = `Live API answering at ${base} in ${ms} ms: PostgreSQL connected, ${db.users} users.`;
      } else {
        chip.dataset.state = 'warn';
        text.textContent = `The API is running at ${base}, but the database isn't ready${db && db.error ? ` (${db.error})` : ''}.`;
      }
    } catch (_) {
      chip.dataset.state = 'off';
      text.textContent = `Can't reach the API at ${base}.`;
    }
  }

  function initTryPanel() {
    const buttons = document.querySelectorAll('[data-try]');
    const meta = document.getElementById('try-meta');
    const out = document.getElementById('try-out');
    if (!buttons.length || !meta || !out) return;
    const code = out.querySelector('code');

    buttons.forEach((btn) => {
      btn.setAttribute('aria-pressed', 'false');
      btn.addEventListener('click', async () => {
        buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        const path = btn.getAttribute('data-try');
        if (!live) {
          out.hidden = true;
          meta.innerHTML = 'This copy runs in demo mode, so there is no server to call. Open the live site or <a href="../backendsetup/">connect a local backend</a> first.';
          return;
        }
        meta.textContent = `Calling GET ${base}${path}…`;
        btn.disabled = true;
        try {
          const { res, body, ms } = await getJson(path);
          let shown = body;
          let note = '';
          if (Array.isArray(body) && body.length > 2) {
            shown = body.slice(0, 2);
            note = ` Showing 2 of ${body.length} items.`;
          }
          meta.innerHTML = `<strong>${res.status} ${res.statusText || ''}</strong> in ${ms} ms.${note}`;
          code.textContent = JSON.stringify(shown, null, 2);
          out.hidden = false;
        } catch (_) {
          out.hidden = true;
          meta.textContent = `Couldn't reach ${base}${path}. Is the server running?`;
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  function initScrollSpy() {
    const links = document.querySelectorAll('[data-toc-link]');
    if (!links.length || !('IntersectionObserver' in global)) return;
    const byId = new Map();
    links.forEach((a) => byId.set(a.getAttribute('data-toc-link'), a));
    const visible = new Set();
    const sections = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean);

    const update = () => {
      const current = sections.find((s) => visible.has(s.id));
      links.forEach((a) => {
        const on = current && a.getAttribute('data-toc-link') === current.id;
        a.classList.toggle('is-current', !!on);
        if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target.id) : visible.delete(e.target.id)));
      update();
    }, { rootMargin: '-90px 0px -55% 0px' });
    sections.forEach((s) => io.observe(s));
  }

  document.addEventListener('DOMContentLoaded', () => {
    initBrands();
    initLiveChip();
    initTryPanel();
    initScrollSpy();
  });
})(window);
