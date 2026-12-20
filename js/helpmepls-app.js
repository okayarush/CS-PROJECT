/* ==========================================================================
   Revogue /helpmepls Live X-Ray Teacher Studio Controller
   ========================================================================== */

(function (global) {
  'use strict';

  const state = {
    mode: 'inspect', // 'inspect' | 'interact'
    activeTab: 'inspector', // 'inspector' | 'animations' | 'livedata' | 'script'
    currentRoute: '#/',
    selectedElement: null,
    activeScriptStep: 0,
    apiLogs: [],
    iframeWin: null,
    iframeDoc: null,
    highlightedNode: null
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getKnowledge() {
    return global.RevogueTeacherData || { ELEMENTS: [], SCREEN_GUIDES: {}, ANIMATIONS: [], DEMO_SCRIPT: [] };
  }

  function findElementMatch(target) {
    if (!target || typeof target.closest !== 'function') return null;
    const { ELEMENTS } = getKnowledge();
    for (let i = 0; i < ELEMENTS.length; i += 1) {
      try {
        const matched = target.closest(ELEMENTS[i].selector);
        if (matched) return { entry: ELEMENTS[i], node: matched };
      } catch (e) {
        // Ignore unsupported selector edge cases
      }
    }
    return null;
  }

  function buildFallbackEntry(node) {
    const tag = (node.tagName || 'div').toLowerCase();
    const cls = node.className && typeof node.className === 'string'
      ? node.className.trim().split(/\s+/).slice(0, 3).map((c) => `.${c}`).join('')
      : '';
    const route = state.currentRoute || '#/';
    const screen = getKnowledge().SCREEN_GUIDES[route] || getKnowledge().SCREEN_GUIDES['#/'];
    return {
      id: 'generic',
      title: `<${tag}${cls}> Element`,
      category: 'DOM Element',
      summary: `Part of the "${screen ? screen.title : route}" view rendered by ${screen ? screen.file : 'Revogue Views'}.`,
      howItWorks: 'Rendered as semantic HTML inside #app by the active view module and styled using CSS custom properties from css/tokens.css.',
      files: [screen ? screen.file : 'js/router.js', 'css/tokens.css', 'css/components.css'],
      code: `<${tag}${cls ? ` class="${cls.replace(/\./g, ' ').trim()}"` : ''}>...</${tag}>`,
      vivaAnswer: 'All UI components are built with plain semantic HTML and CSS tokens without external frameworks, making every element lightweight and easy to inspect.'
    };
  }

  function ensureXrayOverlay(doc) {
    if (!doc || !doc.head || !doc.body) return null;
    if (!doc.getElementById('revogue-xray-style')) {
      const style = doc.createElement('style');
      style.id = 'revogue-xray-style';
      style.textContent = `
        body.revogue-xray-active,
        body.revogue-xray-active * {
          cursor: crosshair !important;
        }
        #revogue-xray-box {
          position: fixed;
          z-index: 99999;
          pointer-events: none;
          border: 2.5px solid #C56A4A;
          background: rgba(197, 106, 74, 0.12);
          border-radius: 8px;
          outline: 2px solid rgba(241, 245, 239, 0.9);
          transition: top 70ms ease, left 70ms ease, width 70ms ease, height 70ms ease, opacity 120ms ease;
          opacity: 0;
        }
        #revogue-xray-label {
          position: absolute;
          left: 0;
          top: -26px;
          background: #1B3A2F;
          color: #F1F5EF;
          font-family: 'Hanken Grotesk', sans-serif;
          font-size: 11px;
          font-weight: 600;
          padding: 3px 9px;
          border-radius: 999px;
          white-space: nowrap;
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.18);
        }
      `;
      doc.head.appendChild(style);
    }

    let box = doc.getElementById('revogue-xray-box');
    if (!box) {
      box = doc.createElement('div');
      box.id = 'revogue-xray-box';
      box.innerHTML = '<span id="revogue-xray-label"></span>';
      doc.body.appendChild(box);
    }
    doc.body.classList.toggle('revogue-xray-active', state.mode === 'inspect');
    return box;
  }

  function highlightNodeInIframe(node, labelText) {
    const box = ensureXrayOverlay(state.iframeDoc);
    if (!box || !node || !node.getBoundingClientRect) return;
    const rect = node.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return;

    state.highlightedNode = node;
    box.style.left = `${Math.max(2, rect.left - 3)}px`;
    box.style.top = `${Math.max(2, rect.top - 3)}px`;
    box.style.width = `${rect.width + 6}px`;
    box.style.height = `${rect.height + 6}px`;
    box.style.opacity = '1';

    const label = box.querySelector('#revogue-xray-label');
    if (label) {
      label.textContent = labelText || 'Inspect';
      label.style.top = rect.top < 32 ? `${rect.height + 6}px` : '-26px';
    }
  }

  function hideXrayOverlay() {
    state.highlightedNode = null;
    if (!state.iframeDoc) return;
    const box = state.iframeDoc.getElementById('revogue-xray-box');
    if (box) box.style.opacity = '0';
  }

  function wrapIframeApi(win) {
    if (!win || !win.Revogue || !win.Revogue.API || win.__revogueSpyAttached) return;
    win.__revogueSpyAttached = true;

    const api = win.Revogue.API;
    const groups = ['auth', 'clothing', 'requests', 'distributions', 'admin', 'stats'];

    groups.forEach((group) => {
      const targetGroup = api[group];
      if (!targetGroup) return;
      Object.keys(targetGroup).forEach((methodName) => {
        const original = targetGroup[methodName];
        if (typeof original !== 'function') return;
        targetGroup[methodName] = function (...args) {
          const result = original.apply(this, args);
          const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          state.apiLogs.unshift({
            time,
            call: `Revogue.API.${group}.${methodName}()`,
            mode: api.isDemoMode() ? 'Demo (localStorage)' : 'REST API'
          });
          if (state.apiLogs.length > 18) state.apiLogs.pop();
          if (state.activeTab === 'livedata') renderPanel();
          return result;
        };
      });
    });
  }

  function updateRoutePill() {
    const pill = document.getElementById('studio-current-route');
    if (!pill) return;
    if (!state.iframeWin) {
      pill.textContent = 'Connecting to live Revogue preview...';
      return;
    }
    const rawHash = state.iframeWin.location.hash || '#/';
    const route = rawHash.split('?')[0] || '#/';
    state.currentRoute = route;
    const session = state.iframeWin.Revogue && state.iframeWin.Revogue.API
      ? state.iframeWin.Revogue.API.auth.getSession()
      : null;
    const roleText = session ? `${session.role} (${session.name.split(' ')[0]})` : 'Guest';
    const modeTag = state.mode === 'inspect' ? 'X-Ray ON' : 'Use Site';
    pill.textContent = `${modeTag} · ${route} · ${roleText}`;
  }

  function waitForIframeReady() {
    return new Promise((resolve) => {
      if (state.iframeWin && state.iframeWin.Revogue && state.iframeWin.Revogue.Router) {
        return resolve(state.iframeWin);
      }
      let attempts = 0;
      const timer = setInterval(() => {
        attempts += 1;
        attachIframeListeners();
        if (state.iframeWin && state.iframeWin.Revogue && state.iframeWin.Revogue.Router) {
          clearInterval(timer);
          resolve(state.iframeWin);
        } else if (attempts >= 40) {
          clearInterval(timer);
          resolve(null);
        }
      }, 100);
    });
  }

  async function jumpIframeTo(route, email) {
    const win = await waitForIframeReady();
    if (!win || !win.Revogue) return;

    try {
      if (email) {
        await win.Revogue.API.auth.login(email, 'demo123');
      } else if (route === '#/login' || route === '#/register') {
        await win.Revogue.API.auth.logout();
      }
      win.Revogue.Router.navigate(route);
      state.selectedElement = null;
      hideXrayOverlay();
    } catch (err) {
      win.location.hash = route;
    }

    setTimeout(() => {
      updateRoutePill();
      renderPanel();
    }, 180);
  }

  function renderInspectorTab() {
    const { ELEMENTS, SCREEN_GUIDES } = getKnowledge();
    const screen = SCREEN_GUIDES[state.currentRoute] || SCREEN_GUIDES['#/'];
    const selected = state.selectedElement;

    const hotspotsHtml = (screen.hotspots || [])
      .map((id) => ELEMENTS.find((e) => e.id === id))
      .filter(Boolean)
      .map(
        (entry) =>
          `<button type="button" class="hotspot-btn" data-hotspot-id="${escapeHtml(entry.id)}">${escapeHtml(entry.title)}</button>`
      )
      .join('');

    return `
      <div class="teach-card">
        <span class="teach-card__kicker">Active Screen · ${escapeHtml(state.currentRoute)}</span>
        <h3>${escapeHtml(screen.title)}</h3>
        <p>${escapeHtml(screen.summary)}</p>
        <div class="teach-files">
          <span class="teach-file-pill">${escapeHtml(screen.file)}</span>
        </div>
      </div>

      ${
        selected
          ? `
            <div class="teach-card teach-card--white">
              <span class="teach-card__kicker">${escapeHtml(selected.category)}</span>
              <h2>${escapeHtml(selected.title)}</h2>
              <p><strong>What it is:</strong> ${escapeHtml(selected.summary)}</p>
              <p><strong>How it works:</strong> ${escapeHtml(selected.howItWorks)}</p>
              <div class="teach-files">
                ${selected.files.map((f) => `<span class="teach-file-pill">${escapeHtml(f)}</span>`).join('')}
              </div>
              <pre class="teach-code"><code>${escapeHtml(selected.code)}</code></pre>
              <div class="teach-viva">
                <strong>What to tell the teacher</strong>
                <span>${escapeHtml(selected.vivaAnswer)}</span>
              </div>
            </div>
          `
          : `
            <div class="teach-card teach-card--white">
              <span class="teach-card__kicker">Click-to-Inspect Ready</span>
              <h3>Click any element on the left</h3>
              <p>In <strong>X-Ray Inspect</strong> mode, hover and click any heading, photo, card, button, or form field on the live website to see how it is built—or click a hotspot below:</p>
            </div>
          `
      }

      <div class="teach-card">
        <h3>Key Hotspots on This Screen</h3>
        <div class="hotspot-list">${hotspotsHtml}</div>
      </div>
    `;
  }

  function renderAnimationsTab() {
    const { ANIMATIONS } = getKnowledge();
    return `
      <div class="teach-card">
        <span class="teach-card__kicker">12 Built-in Animations</span>
        <h3>Animations Lab</h3>
        <p>Click <strong>Show Me</strong> on any animation to jump the live website to that element and highlight it.</p>
      </div>
      ${ANIMATIONS.map(
        (anim, idx) => `
          <div class="teach-card teach-card--white">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
              <h3>${escapeHtml(anim.name)}</h3>
              <button type="button" class="btn btn-primary btn-sm" data-show-anim="${idx}">Show Me</button>
            </div>
            <p>${escapeHtml(anim.trigger)}</p>
            <pre class="teach-code"><code>${escapeHtml(anim.code)}</code></pre>
          </div>
        `
      ).join('')}
    `;
  }

  function renderLiveDataTab() {
    let rawState = null;
    try {
      const storage = state.iframeWin ? state.iframeWin.localStorage : localStorage;
      rawState = JSON.parse(storage.getItem('revogue_frontend_state_v2') || 'null');
    } catch (e) {
      rawState = null;
    }

    const usersCount = rawState ? rawState.users.length : 0;
    const clothCount = rawState ? rawState.clothing.length : 0;
    const reqCount = rawState ? rawState.requests.length : 0;
    const distCount = rawState ? rawState.distributions.length : 0;

    return `
      <div class="teach-card">
        <span class="teach-card__kicker">localStorage Persistence</span>
        <h3>Live Database Snapshot</h3>
        <p>Every action on the left updates <code>revogue_frontend_state_v2</code> in <code>localStorage</code> via <code>StorageService</code>.</p>
        <div class="live-stats-row">
          <div class="live-stat-mini"><strong class="tnum">${usersCount}</strong><span>Users</span></div>
          <div class="live-stat-mini"><strong class="tnum">${clothCount}</strong><span>Clothing</span></div>
          <div class="live-stat-mini"><strong class="tnum">${reqCount}</strong><span>Requests</span></div>
          <div class="live-stat-mini"><strong class="tnum">${distCount}</strong><span>Dists</span></div>
        </div>
      </div>

      <div class="teach-card teach-card--white">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <h3>Live API Call Feed</h3>
          <button type="button" class="btn btn-ghost btn-sm" id="refresh-livedata-btn">Refresh</button>
        </div>
        ${
          state.apiLogs.length
            ? `<div class="api-log-list">${state.apiLogs
                .map(
                  (log) => `
                    <div class="api-log-item">
                      <div class="api-log-item__top">
                        <code>${escapeHtml(log.call)}</code>
                        <span class="tnum">${escapeHtml(log.time)}</span>
                      </div>
                      <div class="api-log-item__meta">${escapeHtml(log.mode)}</div>
                    </div>
                  `
                )
                .join('')}</div>`
            : `<p>Switch to <strong>Use Site</strong> mode and click around—every <code>Revogue.API.*</code> call will appear here live.</p>`
        }
      </div>

      ${
        rawState
          ? `
            <details class="teach-card">
              <summary style="cursor:pointer; font-size:var(--text-xs); font-weight:600; color:var(--color-forest);">
                Inspect Raw localStorage JSON (${clothCount} items)
              </summary>
              <pre class="teach-code" style="margin-top:0.65rem; max-height:240px;"><code>${escapeHtml(JSON.stringify(rawState.clothing.map((c) => ({ id: c.cloth_id, title: c.title, approval: c.approval_status, availability: c.availability_status })), null, 2))}</code></pre>
            </details>
          `
          : ''
      }
    `;
  }

  function renderDemoScriptTab() {
    const { DEMO_SCRIPT } = getKnowledge();
    return `
      <div class="teach-card">
        <span class="teach-card__kicker">Faculty Presentation Guide</span>
        <h3>10-Step Live Demo Script</h3>
        <p>Follow these 10 steps in order during the teacher evaluation. Click <strong>Jump Here</strong> to open that screen, then switch to <strong>Use Site</strong> to rehearse it live.</p>
      </div>
      ${DEMO_SCRIPT.map(
        (step, idx) => `
          <div class="teach-card teach-card--white" style="${state.activeScriptStep === idx ? 'border-color:var(--color-forest);' : ''}">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
              <h3>${escapeHtml(step.title)}</h3>
              <button type="button" class="btn btn-secondary btn-sm" data-script-jump="${idx}">Jump Here</button>
            </div>
            <p>${escapeHtml(step.say)}</p>
          </div>
        `
      ).join('')}
    `;
  }

  function renderPanel() {
    const body = document.getElementById('studio-panel-body');
    if (!body) return;

    if (state.activeTab === 'animations') body.innerHTML = renderAnimationsTab();
    else if (state.activeTab === 'livedata') body.innerHTML = renderLiveDataTab();
    else if (state.activeTab === 'script') body.innerHTML = renderDemoScriptTab();
    else body.innerHTML = renderInspectorTab();

    // Bind hotspot buttons
    body.querySelectorAll('[data-hotspot-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const entry = getKnowledge().ELEMENTS.find((e) => e.id === btn.getAttribute('data-hotspot-id'));
        if (!entry) return;
        await waitForIframeReady();
        state.selectedElement = entry;
        renderPanel();
        body.scrollTo({ top: 0, behavior: 'smooth' });
        if (state.iframeDoc) {
          const target = state.iframeDoc.querySelector(entry.selector);
          if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => highlightNodeInIframe(target, entry.title), 280);
          }
        }
      });
    });

    // Bind animation Show Me buttons
    body.querySelectorAll('[data-show-anim]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const anim = getKnowledge().ANIMATIONS[Number(btn.getAttribute('data-show-anim'))];
        if (!anim) return;
        const email = anim.route.startsWith('#/donor/') ? 'arush@revogue.demo' : null;
        await jumpIframeTo(anim.route, email);
        setTimeout(() => {
          if (!state.iframeDoc) return;
          const node = state.iframeDoc.querySelector(anim.selector);
          if (node) {
            node.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(() => highlightNodeInIframe(node, anim.name), 320);
          }
        }, 260);
      });
    });

    // Bind Live Data refresh
    const refreshBtn = body.querySelector('#refresh-livedata-btn');
    if (refreshBtn) refreshBtn.addEventListener('click', renderPanel);

    // Bind Demo Script Jump Here buttons
    body.querySelectorAll('[data-script-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-script-jump'));
        const step = getKnowledge().DEMO_SCRIPT[idx];
        if (!step) return;
        state.activeScriptStep = idx;
        if (step.openUrl) {
          window.open(step.openUrl, '_blank', 'noopener');
          return;
        }
        jumpIframeTo(step.route, step.email);
      });
    });
  }

  function attachIframeListeners() {
    const iframe = document.getElementById('revogue-preview');
    if (!iframe) return false;

    try {
      const win = iframe.contentWindow;
      const doc = iframe.contentDocument || (win && win.document);
      if (!win || !doc || !doc.body) return false;

      // Wait until the real Revogue app scripts inside iframe finish booting
      if (!win.Revogue || !win.Revogue.Router) return false;

      state.iframeWin = win;
      state.iframeDoc = doc;

      ensureXrayOverlay(doc);
      wrapIframeApi(win);
      updateRoutePill();

      if (!win.__revogueHashBound) {
        win.__revogueHashBound = true;
        win.addEventListener('hashchange', () => {
          setTimeout(() => {
            ensureXrayOverlay(doc);
            hideXrayOverlay();
            updateRoutePill();
            if (state.activeTab === 'inspector' || state.activeTab === 'livedata') renderPanel();
          }, 120);
        });
        win.addEventListener(
          'scroll',
          () => {
            if (state.highlightedNode) hideXrayOverlay();
          },
          { passive: true }
        );
      }

      if (!doc.__revogueXrayBound) {
        doc.__revogueXrayBound = true;

        doc.addEventListener('mousemove', (e) => {
          if (state.mode !== 'inspect') return;
          const match = findElementMatch(e.target);
          if (match) {
            highlightNodeInIframe(match.node, match.entry.title);
          } else if (e.target && e.target !== doc.body && e.target !== doc.documentElement) {
            highlightNodeInIframe(e.target, `<${e.target.tagName.toLowerCase()}>`);
          }
        });

        doc.addEventListener(
          'click',
          (e) => {
            if (state.mode !== 'inspect') return;
            e.preventDefault();
            e.stopPropagation();

            const match = findElementMatch(e.target);
            if (match) {
              state.selectedElement = match.entry;
              highlightNodeInIframe(match.node, match.entry.title);
            } else {
              state.selectedElement = buildFallbackEntry(e.target);
              highlightNodeInIframe(e.target, state.selectedElement.title);
            }

            state.activeTab = 'inspector';
            document.querySelectorAll('.studio-tab').forEach((t) => {
              const active = t.getAttribute('data-teacher-tab') === 'inspector';
              t.classList.toggle('is-active', active);
              t.setAttribute('aria-selected', String(active));
            });
            document.getElementById('teacher-panel').classList.add('is-open');
            renderPanel();
            const panelBody = document.getElementById('studio-panel-body');
            if (panelBody) panelBody.scrollTo({ top: 0, behavior: 'smooth' });
          },
          true
        );
      }

      renderPanel();
      return true;
    } catch (err) {
      const warn = document.getElementById('file-protocol-warning');
      if (warn) warn.style.display = 'block';
      return false;
    }
  }

  function init() {
    if (global.Revogue && global.Revogue.Icons) {
      const brandEl = document.getElementById('studio-brand-link');
      if (brandEl) brandEl.innerHTML = global.Revogue.Icons.brandLogo(true);
    }

    if (window.location.protocol === 'file:') {
      const warn = document.getElementById('file-protocol-warning');
      if (warn) warn.style.display = 'block';
    }

    // Mode toggle (X-Ray Inspect vs Use Site)
    document.querySelectorAll('[data-studio-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.getAttribute('data-studio-mode');
        document.querySelectorAll('[data-studio-mode]').forEach((b) => {
          b.classList.toggle('is-active', b.getAttribute('data-studio-mode') === state.mode);
        });
        if (state.iframeDoc && state.iframeDoc.body) {
          state.iframeDoc.body.classList.toggle('revogue-xray-active', state.mode === 'inspect');
        }
        if (state.mode === 'interact') hideXrayOverlay();
        updateRoutePill();
      });
    });

    // Quick Screen Jumper
    document.querySelectorAll('[data-jump-route]').forEach((btn) => {
      btn.addEventListener('click', () => {
        jumpIframeTo(btn.getAttribute('data-jump-route'), btn.getAttribute('data-jump-email'));
      });
    });

    // Teacher Panel Tabs
    document.querySelectorAll('.studio-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.activeTab = tab.getAttribute('data-teacher-tab');
        document.querySelectorAll('.studio-tab').forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        renderPanel();
      });
    });

    // Mobile drawer toggle
    const mobileBtn = document.getElementById('toggle-teacher-panel');
    const panel = document.getElementById('teacher-panel');
    if (mobileBtn && panel) {
      mobileBtn.addEventListener('click', () => panel.classList.toggle('is-open'));
    }

    // Attach to iframe reliably whether load already fired or fires later
    const iframe = document.getElementById('revogue-preview');
    if (iframe) {
      iframe.addEventListener('load', () => {
        attachIframeListeners();
        waitForIframeReady();
      });
      if (!attachIframeListeners()) {
        waitForIframeReady();
      }
    }

    renderPanel();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
