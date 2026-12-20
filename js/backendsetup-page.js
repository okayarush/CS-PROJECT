/* ==========================================================================
   Revogue /backendsetup controller
   Checks the API server, the PostgreSQL database and this browser's live-mode setting,
   and keeps checking every few seconds until everything is connected.
   ========================================================================== */

(function (global) {
  'use strict';

  const Revogue = global.Revogue || {};
  const Config = Revogue.Config || {};
  const Icons = Revogue.Icons;
  const BACKEND_URL_KEY = Config.BACKEND_URL_KEY || 'revogue_backend_url';
  const SESSION_KEY = Config.SESSION_KEY || 'revogue_frontend_session_v2';
  const SERVED_BY_BACKEND = Boolean(Config.SERVED_BY_BACKEND);
  const POLL_MS = 5000;
  const TIMEOUT_MS = 4000;

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const icon = (name) => (Icons ? Icons.icon(name) : '');

  const store = {
    get() {
      try { return global.localStorage.getItem(BACKEND_URL_KEY); } catch (e) { return null; }
    },
    set(url) {
      try {
        global.localStorage.setItem(BACKEND_URL_KEY, url);
        global.localStorage.removeItem(SESSION_KEY); // a demo-mode login means nothing to the server
      } catch (e) { /* storage blocked: nothing to save */ }
    },
    clear() {
      try {
        global.localStorage.removeItem(BACKEND_URL_KEY);
        global.localStorage.removeItem(SESSION_KEY);
      } catch (e) { /* ignore */ }
    }
  };

  const state = {
    url: '',
    server: { state: 'idle' },
    db: { state: 'idle' },
    login: { state: 'idle' },
    inFlight: false,
    timer: null,
    lastSummary: ''
  };

  /* ---------- Address ---------- */
  function defaultUrl() {
    if (SERVED_BY_BACKEND) return global.location.origin;
    const saved = store.get();
    if (saved) return saved;
    const host = global.location.hostname || '127.0.0.1';
    return `http://${host}:3000`;
  }

  function normalizeUrl(raw) {
    let value = String(raw || '').trim();
    if (!value) return null;
    if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
    try {
      const u = new URL(value);
      return u.origin;
    } catch (e) {
      return null;
    }
  }

  /* ---------- Checks ---------- */
  async function fetchJson(path, options) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${state.url}/api${path}`, {
        cache: 'no-store',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        ...options
      });
      const data = await res.json().catch(() => ({}));
      return { res, data };
    } finally {
      clearTimeout(t);
    }
  }

  const DB_ERRORS = {
    NO_DATABASE_URL: ['DATABASE_URL isn’t set. Add it to server/.env (step 3), or to the Vercel project’s environment variables when deployed.', 'Not configured'],
    AUTH_FAILED: ['The database refused the password in DATABASE_URL. Copy the URL again from Vercel, then restart the server.', 'Wrong password'],
    NO_DATABASE: ['The database named in DATABASE_URL doesn’t exist. Copy the URL again from Vercel.', 'Not found'],
    NO_TABLES: ['The database is connected but the tables are missing. Run npm run db:setup (step 4).', 'No tables'],
    ECONNREFUSED: ['Nothing is answering at the address in DATABASE_URL. Check the URL in server/.env.', 'Unreachable'],
    ENOTFOUND: ['The host in DATABASE_URL doesn’t exist. Copy the URL again from Vercel.', 'Host not found'],
    ETIMEDOUT: ['The database didn’t answer in time. Check your internet connection.', 'Timed out']
  };

  async function runChecks() {
    if (state.inFlight || !state.url) return;
    state.inFlight = true;
    if (state.server.state !== 'ok') state.server = { state: 'checking' };
    render();

    try {
      const { res, data } = await fetchJson('/health');
      if (!res.ok || data.service !== 'revogue-api') {
        state.server = {
          state: 'fail',
          detail: `Something answered at ${state.url}, but it isn’t the Revogue API. Check the port.`
        };
        state.db = { state: 'idle' };
      } else {
        state.server = { state: 'ok', detail: `Responding at ${state.url}/api` };
        const db = data.db || {};
        if (db.seeded) {
          state.db = { state: 'ok', detail: `Connected to PostgreSQL · ${db.users} accounts` };
        } else if (db.connected && !db.error) {
          state.db = { state: 'fail', label: 'Empty', detail: 'The tables exist but hold no accounts. Run npm run db:setup (step 4).' };
        } else {
          const [detail, label] = DB_ERRORS[db.error] || [`The database returned an error (${db.error}). Check the server logs.`, 'Error'];
          state.db = { state: 'fail', label, detail };
        }
      }
    } catch (err) {
      state.server = {
        state: 'fail',
        detail: `No response from ${state.url}. Start it with npm start in server/ (step 5).`
      };
      state.db = { state: 'idle' };
    } finally {
      state.inFlight = false;
      state.checkedAt = new Date();
      render();
      schedule();
    }
  }

  function allConnected() {
    return state.server.state === 'ok' && state.db.state === 'ok' && liveState().state === 'ok';
  }

  /* Keep polling until everything is green; pause while the tab is hidden. */
  function schedule() {
    clearTimeout(state.timer);
    if (allConnected() || document.hidden) return;
    state.timer = setTimeout(runChecks, POLL_MS);
  }

  function liveState() {
    if (SERVED_BY_BACKEND) {
      return { state: 'ok', label: 'On', detail: 'This page is served by the Node server, so the app always uses it.' };
    }
    const saved = store.get();
    if (!saved) {
      return { state: 'off', label: 'Off', detail: 'The app still uses demo data stored in this browser.' };
    }
    if (saved !== state.url) {
      return { state: 'fail', label: 'Other address', detail: `Live mode points to ${saved}. Turn it on again to use ${state.url}.` };
    }
    return { state: 'ok', label: 'On', detail: `The app sends every request to ${saved}/api.` };
  }

  /* Live mode needs a reachable server and a ready database. */
  function canEnableLive() {
    return state.server.state === 'ok' && state.db.state === 'ok';
  }

  /* ---------- Login test ---------- */
  async function runLoginTest() {
    const btn = $('#login-test-btn');
    const out = $('#login-test-result');
    if (!canEnableLive()) {
      state.login = { state: 'fail' };
      out.className = 'form-hint is-fail';
      out.textContent = 'Get the API server and database working first (steps 4 and 5).';
      render();
      return;
    }
    btn.disabled = true;
    out.className = 'form-hint';
    out.textContent = 'Signing in as maya@revogue.demo…';
    try {
      const login = await fetchJson('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'maya@revogue.demo', password: 'demo123' })
      });
      if (!login.res.ok) throw new Error(login.data.message || `Login failed (HTTP ${login.res.status}).`);

      const mine = await fetchJson('/recipient/requests');
      if (mine.res.status === 401) {
        throw new Error(
          'Signed in, but the browser didn’t send the login back. Use the same host for this page and the backend address (both localhost or both 127.0.0.1).'
        );
      }
      if (!mine.res.ok) throw new Error(mine.data.message || `Loading requests failed (HTTP ${mine.res.status}).`);

      await fetchJson('/auth/logout', { method: 'POST' });
      try { global.localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }

      state.login = { state: 'ok' };
      out.className = 'form-hint is-ok';
      out.textContent = `Passed: signed in, loaded ${mine.data.length} requests from the database, signed out.`;
    } catch (err) {
      state.login = { state: 'fail' };
      out.className = 'form-hint is-fail';
      out.textContent = err.name === 'AbortError' ? 'The server took too long to answer.' : err.message;
    } finally {
      btn.disabled = false;
      render();
    }
  }

  /* ---------- Rendering ---------- */
  const PILL = {
    ok: ['status-pill--approved', 'check'],
    fail: ['status-pill--rejected', 'x'],
    checking: ['status-pill--pending', 'refresh'],
    off: ['status-pill--cancelled', 'clock'],
    idle: ['status-pill--cancelled', 'clock']
  };

  function setPill(el, s, label) {
    const [cls] = PILL[s] || PILL.idle;
    el.className = `status-pill ${cls}`;
    el.textContent = label;
  }

  function rowInfo(name) {
    if (name === 'server') {
      const s = state.server;
      return {
        state: s.state,
        label: { ok: 'Connected', fail: 'Not reachable', checking: 'Checking', idle: 'Not checked' }[s.state],
        detail: s.detail || (s.state === 'checking' ? `Looking for the API at ${state.url}…` : 'Waiting for a check.')
      };
    }
    if (name === 'db') {
      const s = state.db;
      if (s.state === 'idle') {
        return { state: 'idle', label: 'Waiting', detail: 'Checked once the API server answers.' };
      }
      return { state: s.state, label: s.label || (s.state === 'ok' ? 'Ready' : 'Not ready'), detail: s.detail };
    }
    return liveState();
  }

  function renderRow(name) {
    const row = $(`.status-row[data-check="${name}"]`);
    const info = rowInfo(name);
    row.dataset.state = info.state;
    $('.status-row__icon', row).innerHTML = icon((PILL[info.state] || PILL.idle)[1]);
    $('.status-row__detail', row).textContent = info.detail;
    setPill($('.status-pill', row), info.state, info.label);
    return info;
  }

  function renderStep(name, info) {
    const step = $(`.setup-step[data-step-check="${name}"]`);
    if (!step) return;
    const num = $('.setup-step__num', step);
    const done = info.state === 'ok';
    if (done !== step.classList.contains('is-done')) {
      step.classList.toggle('is-done', done);
      num.innerHTML = done ? icon('check') : num.dataset.n;
      num.setAttribute('aria-label', done ? `Step ${num.dataset.n}, done` : `Step ${num.dataset.n}`);
    }
    const pill = $('[data-step-pill]', step);
    const labels = { ok: 'Done', fail: 'Needs attention', checking: 'Checking', off: 'Not yet', idle: 'Not yet' };
    setPill(pill, info.state, labels[info.state] || 'Not yet');
  }

  function render() {
    const server = renderRow('server');
    const db = renderRow('db');
    const live = renderRow('live');
    renderStep('server', server);
    renderStep('db', db);
    renderStep('live', live);
    renderStep('login', { state: state.login.state === 'idle' ? 'idle' : state.login.state });

    const liveOn = live.state === 'ok';
    $$('[data-live-toggle]').forEach((btn) => {
      if (SERVED_BY_BACKEND) {
        btn.hidden = true;
        return;
      }
      const savedSomewhere = Boolean(store.get());
      if (liveOn) {
        btn.textContent = 'Turn off live mode';
        btn.className = btn.className.replace('btn-primary', 'btn-secondary');
        btn.disabled = false;
      } else {
        btn.textContent = savedSomewhere ? 'Use this address for live mode' : 'Turn on live mode';
        btn.className = btn.className.replace('btn-secondary', 'btn-primary');
        btn.disabled = !canEnableLive();
        btn.title = btn.disabled ? 'Available once the API server and database are connected' : '';
      }
    });
    $('#open-app-link').hidden = !liveOn;

    const stamp = $('#status-stamp');
    if (state.inFlight) stamp.textContent = 'Checking…';
    else if (state.checkedAt) {
      const time = state.checkedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      stamp.textContent = allConnected() ? `All connected · ${time}` : `Checked ${time} · rechecking every 5s`;
    }

    // Announce only real changes, not every poll.
    const summary = `API server ${server.label}. Database ${db.label}. Live mode ${live.label}.`;
    if (!state.inFlight && summary !== state.lastSummary) {
      state.lastSummary = summary;
      $('#status-announcer').textContent = summary;
    }
  }

  /* ---------- Wiring ---------- */
  function addCopyButtons() {
    $$('.setup-step .code-wrap').forEach((wrap) => {
      const code = $('code', wrap);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', `Copy command: ${code.textContent.split('\n')[0]}`);
      btn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(code.textContent);
          btn.textContent = 'Copied';
          btn.classList.add('is-copied');
        } catch (e) {
          const range = document.createRange();
          range.selectNodeContents(code);
          const sel = global.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          btn.textContent = 'Press ⌘C';
        }
        setTimeout(() => {
          btn.textContent = 'Copy';
          btn.classList.remove('is-copied');
        }, 1600);
      });
      wrap.appendChild(btn);
    });
  }

  function showContextNote() {
    const note = $('#setup-context-note');
    const { protocol, hostname } = global.location;
    let text = '';
    if (SERVED_BY_BACKEND && protocol !== 'file:') return; // the API lives on this same address
    if (protocol === 'file:') {
      text = 'This page was opened as a file. Browsers block the checks from there: open the project with Live Server and visit /backendsetup/ instead.';
    } else if (protocol === 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(hostname)) {
      text = 'You’re viewing the hosted copy of Revogue. The backend runs on your own computer, so open this page from Live Server to run the checks.';
    }
    if (text) {
      note.textContent = text;
      note.hidden = false;
    }
  }

  function init() {
    if (Icons) {
      $('#setup-brand-link').innerHTML = Icons.brandLogo(false);
      $('#setup-footer-logo').innerHTML = Icons.brandLogo(true);
    }
    $$('.setup-step__num').forEach((n) => { n.dataset.n = n.textContent.trim(); });
    showContextNote();
    addCopyButtons();

    const input = $('#backend-url');
    state.url = normalizeUrl(defaultUrl()) || 'http://127.0.0.1:3000';
    input.value = state.url;
    if (SERVED_BY_BACKEND) {
      input.readOnly = true;
      $('#check-now-btn').hidden = true;
      $('#address-hint').textContent = 'This page is served by the Revogue server itself, so the address is fixed.';
    }

    $('#address-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const url = normalizeUrl(input.value);
      if (!url) {
        input.classList.add('is-invalid');
        $('#address-hint').textContent = 'Enter an address like http://127.0.0.1:3000.';
        input.focus();
        return;
      }
      input.classList.remove('is-invalid');
      input.value = url;
      if (url !== state.url) {
        state.url = url;
        state.server = { state: 'idle' };
        state.db = { state: 'idle' };
        state.login = { state: 'idle' };
      }
      runChecks();
    });

    $$('[data-live-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (liveState().state === 'ok') store.clear();
        else if (canEnableLive()) store.set(state.url);
        render();
        schedule();
      });
    });

    $('#login-test-btn').addEventListener('click', runLoginTest);

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) runChecks();
    });

    render();
    runChecks();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
