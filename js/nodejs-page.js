/* ==========================================================================
   Revogue /nodejs Interactive Architecture Page Controller
   ========================================================================== */

(function (global) {
  'use strict';

  const TRACE_STEPS = [
    {
      frontend: `await Revogue.API.clothing.createListing({\n  title: 'Olive Utility Denim Jacket',\n  category: 'Outerwear', size: 'M',\n  condition: 'GOOD', image_url: fileOrUrl\n});`,
      http: `POST /api/clothing\nAuthorization: Bearer <donor_jwt>\nContent-Type: multipart/form-data\n\n{ category: "Outerwear", size: "M", condition: "GOOD" }`,
      express: `1. verifyJWT + requireRole('DONOR')\n2. Validate condition === 'GOOD' (reject FAIR/DAMAGED)\n3. Multer saves photo to /uploads/garments/\n4. Force approval_status='PENDING', availability='UNAVAILABLE'`,
      sql: `INSERT INTO clothing (\n  donor_user_id, category, size, condition,\n  description, image_url, approval_status, availability_status\n) VALUES (\$1, \$2, \$3, 'GOOD', \$4, \$5, 'PENDING', 'UNAVAILABLE');`
    },
    {
      frontend: `await Revogue.API.clothing.reviewListing(\n  'CL-105', 'APPROVED', 'Clean condition verified.'\n);`,
      http: `PATCH /api/clothing/CL-105/review\nAuthorization: Bearer <admin_jwt>\nContent-Type: application/json\n\n{ "decision": "APPROVED", "remarks": "Clean condition verified." }`,
      express: `1. verifyJWT + requireRole('ADMIN')\n2. Require non-empty remarks if decision === 'REJECTED'\n3. Look up admin_id for current user\n4. APPROVED sets availability_status = 'AVAILABLE'`,
      sql: `UPDATE clothing\nSET approval_status = 'APPROVED',\n    availability_status = 'AVAILABLE',\n    reviewed_by_admin_id = \$1, review_remarks = \$2\nWHERE cloth_id = \$3 AND approval_status = 'PENDING';`
    },
    {
      frontend: `await Revogue.API.requests.create({\n  cloth_id: 'CL-105',\n  distribution_preference: 'PICKUP',\n  message: 'Needed for college commute'\n});`,
      http: `POST /api/requests\nAuthorization: Bearer <recipient_jwt>\nContent-Type: application/json\n\n{ "cloth_id": "CL-105", "distribution_preference": "PICKUP" }`,
      express: `1. verifyJWT + requireRole('RECIPIENT')\n2. Check garment is APPROVED and AVAILABLE\n3. Block duplicate active (PENDING/APPROVED) requests\n4. Strip donor contact info from all recipient responses`,
      sql: `INSERT INTO requests (\n  recipient_user_id, cloth_id, status,\n  distribution_preference, message\n) VALUES (\$1, \$2, 'PENDING', \$3, \$4);`
    },
    {
      frontend: `await Revogue.API.distributions.updateStatus(\n  'DST-301', 'COMPLETED', 'Handover signed.'\n);`,
      http: `PATCH /api/distributions/DST-301/status\nAuthorization: Bearer <admin_jwt>\nContent-Type: application/json\n\n{ "status": "COMPLETED", "remarks": "Handover signed." }`,
      express: `1. verifyJWT + requireRole('ADMIN')\n2. Open a PostgreSQL TRANSACTION for atomic handover\n3. Update distribution -> COMPLETED\n4. Sync request -> FULFILLED & clothing -> DISTRIBUTED`,
      sql: `BEGIN;\nUPDATE distributions SET status='COMPLETED', remarks=\$1 WHERE dist_id=\$2;\nUPDATE requests SET status='FULFILLED' WHERE request_id=\$1;\nUPDATE clothing SET availability_status='DISTRIBUTED' WHERE cloth_id=\$1;\nCOMMIT;`
    }
  ];

  const API_ENDPOINTS = [
    { cat: 'Auth', method: 'POST', path: '/api/auth/register', role: 'Public', desc: 'Validate unique email, hash password with bcrypt, create DONOR/RECIPIENT account.' },
    { cat: 'Auth', method: 'POST', path: '/api/auth/login', role: 'Public', desc: 'Verify password hash and issue signed JWT cookie/token.' },
    { cat: 'Auth', method: 'POST', path: '/api/auth/logout', role: 'Authenticated', desc: 'Clear active HTTP-only session cookie.' },
    { cat: 'Auth', method: 'PATCH', path: '/api/auth/profile', role: 'Authenticated', desc: 'Update own name, phone, address, or recipient_type.' },
    { cat: 'Clothing', method: 'GET', path: '/api/clothing', role: 'Public / Recipient', desc: 'Return strictly APPROVED + AVAILABLE garments with donor PII stripped.' },
    { cat: 'Clothing', method: 'GET', path: '/api/donor/clothing', role: 'DONOR', desc: 'Return only listings owned by the authenticated donor.' },
    { cat: 'Clothing', method: 'POST', path: '/api/clothing', role: 'DONOR', desc: 'Enforce condition = GOOD, store image via Multer, insert as PENDING.' },
    { cat: 'Clothing', method: 'PATCH', path: '/api/clothing/:id/review', role: 'ADMIN', desc: 'Approve (sets AVAILABLE) or Reject (requires remarks).' },
    { cat: 'Requests', method: 'GET', path: '/api/recipient/requests', role: 'RECIPIENT', desc: 'Return authenticated recipient requests joined with distribution status.' },
    { cat: 'Requests', method: 'POST', path: '/api/requests', role: 'RECIPIENT', desc: 'Verify item availability and prevent duplicate active requests.' },
    { cat: 'Requests', method: 'PATCH', path: '/api/requests/:id/cancel', role: 'RECIPIENT', desc: 'Allow recipient to cancel their own PENDING request.' },
    { cat: 'Requests', method: 'PATCH', path: '/api/requests/:id/review', role: 'ADMIN', desc: 'Approve (locks clothing as RESERVED) or Reject with remarks.' },
    { cat: 'Distributions', method: 'POST', path: '/api/distributions', role: 'ADMIN', desc: 'Create 1:1 distribution record for an APPROVED request.' },
    { cat: 'Distributions', method: 'PATCH', path: '/api/distributions/:id/status', role: 'ADMIN', desc: 'Atomic SQL transaction for IN_PROGRESS, COMPLETED, FAILED, or CANCELLED.' },
    { cat: 'Admin', method: 'GET', path: '/api/admin/overview', role: 'ADMIN', desc: 'Fetch listings, requests, distributions, and users for Admin dashboard.' },
    { cat: 'Admin', method: 'GET', path: '/api/stats/public', role: 'Public', desc: 'Aggregated donation & waste-saved impact counters for the landing page.' }
  ];

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function initBrands() {
    if (!global.Revogue || !global.Revogue.Icons) return;
    const { brandLogo } = global.Revogue.Icons;
    const headerBrand = document.getElementById('nodejs-brand-link');
    const footerBrand = document.getElementById('nodejs-footer-logo');
    if (headerBrand) headerBrand.innerHTML = brandLogo(false);
    if (footerBrand) footerBrand.innerHTML = brandLogo(true);
  }

  function initArchModeToggle() {
    const buttons = document.querySelectorAll('[data-arch-mode]');
    const demoNode = document.querySelector('[data-node="demo"]');
    const nodeBackend = document.querySelector('[data-node="node"]');
    const summaryEl = document.getElementById('arch-mode-summary');

    const applyMode = (mode) => {
      buttons.forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-arch-mode') === mode));
      if (demoNode && nodeBackend) {
        demoNode.classList.toggle('is-active', mode === 'demo');
        demoNode.classList.toggle('is-dim', mode !== 'demo');
        nodeBackend.classList.toggle('is-active', mode === 'node');
        nodeBackend.classList.toggle('is-dim', mode !== 'node');
      }
      if (summaryEl) {
        summaryEl.textContent =
          mode === 'demo'
            ? 'Active now (USE_MOCK_API = true): Browser views call Revogue.API, which executes business rules locally in StorageService + localStorage.'
            : 'Future production mode (USE_MOCK_API = false): Browser views stay 100% unchanged; Revogue.API sends REST JSON requests to Express + PostgreSQL.';
      }
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => applyMode(btn.getAttribute('data-arch-mode')));
    });
    applyMode('demo');
  }

  function initTraceSimulator() {
    const tabs = document.querySelectorAll('[data-trace-step]');
    const output = document.getElementById('trace-output');
    if (!output) return;

    const renderStep = (idx) => {
      const step = TRACE_STEPS[idx] || TRACE_STEPS[0];
      tabs.forEach((t) => t.classList.toggle('is-active', Number(t.getAttribute('data-trace-step')) === idx));
      output.innerHTML = `
        <div class="trace-card">
          <h3>1. Frontend Call (Unchanged)</h3>
          <pre class="code-box"><code>${escapeHtml(step.frontend)}</code></pre>
        </div>
        <div class="trace-card">
          <h3>2. HTTP Request to Express</h3>
          <pre class="code-box"><code>${escapeHtml(step.http)}</code></pre>
        </div>
        <div class="trace-card">
          <h3>3. Node.js Middleware &amp; Business Rules</h3>
          <pre class="code-box"><code>${escapeHtml(step.express)}</code></pre>
        </div>
        <div class="trace-card">
          <h3>4. Parameterized PostgreSQL Query</h3>
          <pre class="code-box"><code>${escapeHtml(step.sql)}</code></pre>
        </div>
      `;
    };

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => renderStep(Number(tab.getAttribute('data-trace-step'))));
    });
    renderStep(0);
  }

  function initApiTable() {
    const tbody = document.getElementById('api-contract-body');
    const chips = document.querySelectorAll('#api-filter-chips .filter-chip');
    if (!tbody) return;

    const renderRows = (cat) => {
      const list = cat === 'ALL' ? API_ENDPOINTS : API_ENDPOINTS.filter((e) => e.cat === cat);
      tbody.innerHTML = list
        .map(
          (ep) => `
            <tr>
              <td><span class="method-pill method-pill--${ep.method.toLowerCase()}">${ep.method}</span></td>
              <td><code>${escapeHtml(ep.path)}</code></td>
              <td><strong>${escapeHtml(ep.role)}</strong></td>
              <td>${escapeHtml(ep.desc)}</td>
            </tr>
          `
        )
        .join('');
    };

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        renderRows(chip.getAttribute('data-api-cat'));
      });
    });
    renderRows('ALL');
  }

  function initScrollEffects() {
    const progressBar = document.getElementById('scroll-progress-bar');
    const revealEls = Array.from(document.querySelectorAll('[data-scroll-reveal]'));
    const navLinks = Array.from(document.querySelectorAll('[data-scroll-spy]'));
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    document.querySelectorAll('[data-scroll-target]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById(link.getAttribute('data-scroll-target'));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    } else {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1 }
      );
      revealEls.forEach((el) => obs.observe(el));
    }

    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        const scrollY = window.scrollY || 0;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (progressBar && docHeight > 0) {
          progressBar.style.transform = `scaleX(${Math.min(Math.max(scrollY / docHeight, 0), 1).toFixed(4)})`;
        }
        if (navLinks.length) {
          let activeId = navLinks[0].getAttribute('data-scroll-spy');
          navLinks.forEach((link) => {
            const sec = document.getElementById(link.getAttribute('data-scroll-spy'));
            if (sec && sec.getBoundingClientRect().top <= 180) activeId = link.getAttribute('data-scroll-spy');
          });
          navLinks.forEach((link) => {
            link.classList.toggle('is-active', link.getAttribute('data-scroll-spy') === activeId);
          });
        }
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function init() {
    initBrands();
    initArchModeToggle();
    initTraceSimulator();
    initApiTable();
    initScrollEffects();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
