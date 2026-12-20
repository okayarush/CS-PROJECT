/* ==========================================================================
   Revogue Shared UI Helpers (Toasts, Drawers, Modals, Timelines, Uploader)
   ========================================================================== */

(function (global) {
  'use strict';

  const Revogue = (global.Revogue = global.Revogue || {});
  const { Config, Icons } = Revogue;

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(iso);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  function statusPill(status) {
    const code = String(status || 'PENDING').toUpperCase();
    const label = Config.STATUS_LABELS[code] || code;
    let iconName = 'clock';
    if (['APPROVED', 'COMPLETED', 'AVAILABLE', 'FULFILLED'].includes(code)) iconName = 'check';
    else if (['REJECTED', 'FAILED', 'CANCELLED', 'UNAVAILABLE'].includes(code)) iconName = 'x';
    else if (['IN_PROGRESS', 'RESERVED'].includes(code)) iconName = 'truck';
    else if (code === 'DISTRIBUTED') iconName = 'box';

    return `<span class="status-pill status-pill--${code.toLowerCase()}">${Icons.icon(iconName)}<span>${escapeHtml(label)}</span></span>`;
  }

  function showToast(message, type) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const tone = type || 'success';
    const toast = document.createElement('div');
    toast.className = `toast toast--${tone}`;
    const iconName = tone === 'error' ? 'alertCircle' : tone === 'warn' ? 'clock' : 'check';
    toast.innerHTML = `${Icons.icon(iconName)}<span>${escapeHtml(message)}</span>`;
    root.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      toast.style.transition = 'opacity 180ms ease, transform 180ms ease';
      setTimeout(() => toast.remove(), 200);
    }, 3400);
  }

  function closeModal() {
    const root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    document.body.style.overflow = '';
  }

  function openDrawer({ title, subtitle, bodyHtml, onMount }) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML = `
      <div class="overlay-backdrop overlay-backdrop--drawer" data-close-overlay>
        <aside class="drawer-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
          <div class="drawer-header">
            <div>
              <h2>${escapeHtml(title)}</h2>
              ${subtitle ? `<p class="form-hint" style="margin-top:0.25rem;">${escapeHtml(subtitle)}</p>` : ''}
            </div>
            <button type="button" class="icon-btn" data-close-modal aria-label="Close panel">
              ${Icons.icon('x')}
            </button>
          </div>
          <div class="drawer-body">${bodyHtml}</div>
        </aside>
      </div>
    `;
    document.body.style.overflow = 'hidden';

    const closeBtn = root.querySelector('[data-close-modal]');
    const backdrop = root.querySelector('[data-close-overlay]');
    closeBtn.addEventListener('click', closeModal);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    if (typeof onMount === 'function') onMount(root.querySelector('.drawer-panel'));
  }

  function confirmAction({ title, message, confirmLabel, tone }) {
    return new Promise((resolve) => {
      const root = document.getElementById('modal-root');
      if (!root) return resolve(false);
      const btnClass = tone === 'danger' ? 'btn-terracotta' : 'btn-primary';
      root.innerHTML = `
        <div class="overlay-backdrop" data-close-overlay>
          <div class="modal-card" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
            <h2>${escapeHtml(title)}</h2>
            <p style="margin-top:0.75rem; color:var(--color-ink-secondary); font-size:var(--text-sm);">${escapeHtml(message)}</p>
            <div style="display:flex; justify-content:flex-end; gap:0.65rem; margin-top:1.5rem;">
              <button type="button" class="btn btn-secondary" data-confirm-cancel>Cancel</button>
              <button type="button" class="btn ${btnClass}" data-confirm-ok>${escapeHtml(confirmLabel || 'Confirm')}</button>
            </div>
          </div>
        </div>
      `;
      document.body.style.overflow = 'hidden';

      const finish = (result) => {
        closeModal();
        resolve(result);
      };

      root.querySelector('[data-confirm-cancel]').addEventListener('click', () => finish(false));
      root.querySelector('[data-confirm-ok]').addEventListener('click', () => finish(true));
      root.querySelector('[data-close-overlay]').addEventListener('click', (e) => {
        if (e.target.hasAttribute('data-close-overlay')) finish(false);
      });
    });
  }

  /* Timeline Renderer */
  function renderTimeline(steps) {
    return `
      <div class="timeline">
        ${steps
          .map((step) => {
            const stateClass =
              step.state === 'done'
                ? 'is-done'
                : step.state === 'current'
                ? 'is-current'
                : step.state === 'rejected'
                ? 'is-rejected'
                : 'is-upcoming';
            const dotIcon =
              step.state === 'done'
                ? Icons.icon('check')
                : step.state === 'rejected'
                ? Icons.icon('x')
                : step.state === 'current'
                ? Icons.icon('clock')
                : '';
            return `
              <div class="timeline-step ${stateClass}">
                <span class="timeline-step__dot">${dotIcon}</span>
                <div class="timeline-step__title">${escapeHtml(step.title)}</div>
                ${step.meta ? `<div class="timeline-step__meta">${escapeHtml(step.meta)}</div>` : ''}
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  /* Garment Product Card */
  function renderGarmentCard(item, options) {
    const opts = options || {};
    const savedIds = opts.savedIds || [];
    const isSaved = savedIds.includes(item.cloth_id);
    const badgeLabel = opts.badgeStatus
      ? Config.STATUS_LABELS[opts.badgeStatus] || opts.badgeStatus
      : 'Available';

    return `
      <article class="garment-card" data-cloth-id="${escapeHtml(item.cloth_id)}">
        <div class="garment-card__media" data-open-item="${escapeHtml(item.cloth_id)}">
          <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
          ${
            opts.showSave !== false
              ? `<button type="button" class="garment-card__fav ${isSaved ? 'is-saved' : ''}" data-toggle-save="${escapeHtml(item.cloth_id)}" aria-label="${isSaved ? 'Remove from saved' : 'Save item'}">${Icons.icon('heart')}</button>`
              : ''
          }
          ${
            opts.overlayPill !== false
              ? `<span class="garment-card__overlay-badge">${escapeHtml(badgeLabel)}</span>`
              : ''
          }
        </div>
        <div class="garment-card__body">
          <h3 class="garment-card__title" data-open-item="${escapeHtml(item.cloth_id)}">${escapeHtml(item.title)}</h3>
          <div class="garment-card__meta">Size ${escapeHtml(item.size)} · ${escapeHtml(item.fit || 'Unisex')} · ${escapeHtml(item.category)}</div>
          ${opts.showDesc ? `<p class="garment-card__desc">${escapeHtml(item.description)}</p>` : ''}
          <div class="garment-card__footer">
            ${opts.footerHtml || statusPill(item.approval_status === 'APPROVED' ? item.availability_status : item.approval_status)}
          </div>
        </div>
      </article>
    `;
  }

  /* Client-Side Image Compression for localStorage Safety */
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        return reject(new Error('Please choose a valid image file (JPG, PNG, or WebP).'));
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read the selected image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image data.'));
        img.onload = () => {
          const maxDim = 860;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* Animated Impact Counters */
  function animateCounters(container) {
    const els = (container || document).querySelectorAll('[data-count-to]');
    els.forEach((el) => {
      const target = parseFloat(el.getAttribute('data-count-to'));
      const decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      const suffix = el.getAttribute('data-suffix') || '';
      if (Number.isNaN(target)) return;

      const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) {
        el.textContent = (decimals ? target.toFixed(decimals) : Math.round(target).toLocaleString()) + suffix;
        return;
      }

      const duration = 700;
      const start = performance.now();
      function tick(now) {
        const progress = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = target * eased;
        el.textContent =
          (decimals ? current.toFixed(decimals) : Math.round(current).toLocaleString()) + suffix;
        if (progress < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    });
  }

  /* Shared Dashboard Shell Renderer */
  function renderDashboardShell({ user, navItems, activeRoute, roleLabel, contentHtml, mobileTitle }) {
    return `
      <div class="dash-mobile-bar">
        <a href="#/" aria-label="Revogue Home">${Icons.brandLogo(false)}</a>
        <div style="display:flex; align-items:center; gap:0.5rem;">
          <span class="dash-role-tag">${escapeHtml(mobileTitle || roleLabel)}</span>
          <button type="button" class="icon-btn" data-toggle-sidebar aria-label="Open navigation menu">
            ${Icons.icon('menu')}
          </button>
        </div>
      </div>

      <div class="sidebar-backdrop" data-close-sidebar></div>

      <div class="dash-layout">
        <aside class="dash-sidebar" aria-label="Dashboard Navigation">
          <div class="dash-sidebar__top">
            <a href="#/" aria-label="Revogue Home">${Icons.brandLogo(false)}</a>
            <span class="dash-role-tag">${escapeHtml(roleLabel)}</span>
          </div>

          <nav class="dash-nav">
            ${navItems
              .map((item) => {
                const isActive = activeRoute === item.route;
                return `
                  <button type="button" class="dash-nav__item ${isActive ? 'is-active' : ''}" data-nav="${escapeHtml(item.route)}">
                    <span class="dash-nav__item-main">
                      ${Icons.icon(item.icon)}
                      <span>${escapeHtml(item.label)}</span>
                    </span>
                    ${item.count > 0 ? `<span class="dash-nav__count tnum">${item.count}</span>` : ''}
                  </button>
                `;
              })
              .join('')}
          </nav>

          <div class="dash-sidebar__footer">
            ${
              Revogue.API.isDemoMode()
                ? `
                  <div>
                    <div class="form-hint" style="margin-bottom:0.3rem;">Switch Demo Role</div>
                    <div class="demo-switcher" role="group" aria-label="Demo Role Switcher">
                      <button type="button" class="demo-switcher__btn ${user.role === 'DONOR' ? 'is-active' : ''}" data-switch-role="arush@revogue.demo">Donor</button>
                      <button type="button" class="demo-switcher__btn ${user.role === 'RECIPIENT' ? 'is-active' : ''}" data-switch-role="maya@revogue.demo">Recipient</button>
                      <button type="button" class="demo-switcher__btn ${user.role === 'ADMIN' ? 'is-active' : ''}" data-switch-role="admin@revogue.demo">Admin</button>
                    </div>
                  </div>
                `
                : ''
            }
            <div class="demo-mode-badge">
              <span>${Revogue.API.isDemoMode() ? 'Demo Mode (Local)' : 'Live Backend'}</span>
              <button type="button" class="btn btn-ghost btn-sm" style="padding:0.2rem 0.45rem; font-size:0.7rem;" data-reset-demo title="Restore initial demo dataset">
                ${Icons.icon('refresh')} Reset
              </button>
            </div>
            <button type="button" class="dash-nav__item" data-nav="#/">
              <span class="dash-nav__item-main">${Icons.icon('leaf')}<span>Public Site</span></span>
            </button>
            <button type="button" class="dash-nav__item" data-logout>
              <span class="dash-nav__item-main">${Icons.icon('logOut')}<span>Log out (${escapeHtml(user.name.split(' ')[0])})</span></span>
            </button>
          </div>
        </aside>

        <main id="main-content" class="dash-main view-enter">
          ${contentHtml}
        </main>
      </div>
    `;
  }

  function bindDashboardShellEvents(container) {
    const sidebar = container.querySelector('.dash-sidebar');
    const backdrop = container.querySelector('[data-close-sidebar]');
    const toggleBtn = container.querySelector('[data-toggle-sidebar]');

    const closeSidebar = () => {
      if (sidebar) sidebar.classList.remove('is-open');
      if (backdrop) backdrop.classList.remove('is-open');
    };

    if (toggleBtn && sidebar && backdrop) {
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('is-open');
        backdrop.classList.toggle('is-open');
      });
      backdrop.addEventListener('click', closeSidebar);
    }

    container.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeSidebar();
        Revogue.Router.navigate(btn.getAttribute('data-nav'));
      });
    });

    const logoutBtn = container.querySelector('[data-logout]');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await Revogue.API.auth.logout();
        showToast('You have been logged out.', 'success');
        Revogue.Router.navigate('#/');
      });
    }

    const resetBtn = container.querySelector('[data-reset-demo]');
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        const ok = await confirmAction({
          title: 'Reset Demo Data?',
          message: 'This restores the initial seeded listings, requests, and distributions so you can run the demonstration from scratch.',
          confirmLabel: 'Reset Demo Data'
        });
        if (ok) {
          try {
            await Revogue.API.resetDemoData();
            showToast('Demo data restored to initial state.', 'success');
            Revogue.Router.renderCurrent();
          } catch (err) {
            showToast(err.message, 'error');
          }
        }
      });
    }

    container.querySelectorAll('[data-switch-role]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const email = btn.getAttribute('data-switch-role');
        try {
          const switched = await Revogue.API.auth.login(email, 'demo123');
          showToast(`Switched to ${switched.name} (${switched.role.toLowerCase()}).`, 'success');
          Revogue.Router.navigate(Revogue.Router.getHomeRouteForRole(switched.role));
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  }

  /* Cute Botanical Celebration Burst */
  function triggerLeafBurst(anchorEl) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = anchorEl && anchorEl.getBoundingClientRect
      ? anchorEl.getBoundingClientRect()
      : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 };
    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    const colors = ['#1B3A2F', '#A8B89A', '#C56A4A', '#4C7A5B'];

    for (let i = 0; i < 8; i += 1) {
      const dot = document.createElement('span');
      dot.className = 'leaf-burst-dot';
      const angle = (Math.PI * 2 * i) / 8 + (Math.random() * 0.4 - 0.2);
      const dist = 28 + Math.random() * 26;
      dot.style.left = `${originX}px`;
      dot.style.top = `${originY}px`;
      dot.style.backgroundColor = colors[i % colors.length];
      dot.style.setProperty('--bx', `${Math.round(Math.cos(angle) * dist)}px`);
      dot.style.setProperty('--by', `${Math.round(Math.sin(angle) * dist - 14)}px`);
      dot.style.setProperty('--br', `${Math.round(Math.random() * 140 - 70)}deg`);
      document.body.appendChild(dot);
      setTimeout(() => dot.remove(), 720);
    }
  }

  let activeScrollObserver = null;
  let activeScrollHandler = null;
  let activeScrollSafetyTimer = null;

  function cleanupScrollAnimations() {
    if (activeScrollObserver) {
      activeScrollObserver.disconnect();
      activeScrollObserver = null;
    }
    if (activeScrollHandler) {
      window.removeEventListener('scroll', activeScrollHandler);
      activeScrollHandler = null;
    }
    if (activeScrollSafetyTimer) {
      clearTimeout(activeScrollSafetyTimer);
      activeScrollSafetyTimer = null;
    }
  }

  function initScrollAnimations(root, options) {
    cleanupScrollAnimations();
    const container = root || document;
    const opts = options || {};
    const revealEls = Array.from(container.querySelectorAll('[data-scroll-reveal], .reveal-stagger'));
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    // Immediately reveal elements already in the initial viewport
    const revealVisibleNow = () => {
      const vh = window.innerHeight || 800;
      revealEls.forEach((el) => {
        if (el.classList.contains('is-visible')) return;
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.96) {
          el.classList.add('is-visible');
        }
      });
    };
    revealVisibleNow();

    activeScrollObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            if (activeScrollObserver) activeScrollObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' }
    );

    revealEls.forEach((el) => {
      if (!el.classList.contains('is-visible')) {
        activeScrollObserver.observe(el);
      }
    });

    // Safety net in case a section is taller than viewport on mobile
    activeScrollSafetyTimer = setTimeout(revealVisibleNow, 900);

    // Scrubbed 60fps scroll progress, parallax & nav scroll-spy
    const progressBar = container.querySelector('#scroll-progress-bar');
    const heroFrame = opts.isLanding ? container.querySelector('.hero-frame') : null;
    const aboutMedia = opts.isLanding ? container.querySelector('.about-media') : null;
    const navLinks = opts.isLanding ? Array.from(container.querySelectorAll('[data-scroll-spy]')) : [];
    const spySections = navLinks
      .map((link) => ({
        link,
        section: document.getElementById(link.getAttribute('data-scroll-spy'))
      }))
      .filter((item) => item.section);

    let ticking = false;
    const updateScrollEffects = () => {
      ticking = false;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;

      if (progressBar && docHeight > 0) {
        const progress = Math.min(Math.max(scrollY / docHeight, 0), 1);
        progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      if (heroFrame) {
        const heroProgress = Math.min(Math.max(scrollY / 560, 0), 1);
        heroFrame.style.setProperty('--hero-p', heroProgress.toFixed(4));
      }

      if (aboutMedia) {
        const rect = aboutMedia.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const centerOffset = (rect.top + rect.height / 2 - vh / 2) / (vh / 2);
        const clamped = Math.min(Math.max(centerOffset, -1), 1);
        aboutMedia.style.setProperty('--about-p', clamped.toFixed(4));
      }

      if (spySections.length) {
        let activeId = spySections[0].link.getAttribute('data-scroll-spy');
        const triggerLine = 180;
        spySections.forEach(({ link, section }) => {
          const top = section.getBoundingClientRect().top;
          if (top <= triggerLine) {
            activeId = link.getAttribute('data-scroll-spy');
          }
        });
        spySections.forEach(({ link }) => {
          link.classList.toggle('is-active', link.getAttribute('data-scroll-spy') === activeId);
        });
      }
    };

    activeScrollHandler = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateScrollEffects);
      }
    };

    window.addEventListener('scroll', activeScrollHandler, { passive: true });
    updateScrollEffects();
  }

  /* Shared Form Validation Helpers */
  function clearFormErrors(form) {
    form.querySelectorAll('.is-invalid').forEach((el) => el.classList.remove('is-invalid'));
    form.querySelectorAll('.form-error').forEach((el) => el.remove());
  }

  function showFieldError(form, selector, message) {
    const input = form.querySelector(selector);
    if (!input) return;
    input.classList.add('is-invalid');
    const err = document.createElement('span');
    err.className = 'form-error';
    err.textContent = message;
    input.parentElement.appendChild(err);
  }

  function bindClearErrorsOnInput(form) {
    form.querySelectorAll('input, select, textarea').forEach((el) => {
      el.addEventListener('input', () => {
        el.classList.remove('is-invalid');
        const err = el.parentElement.querySelector('.form-error');
        if (err) err.remove();
      });
    });
  }

  /* Shared Filter Chip Bar Helper */
  function bindFilterChips(container, selector, attrName, onChange) {
    const chips = container.querySelectorAll(selector);
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.classList.remove('is-active'));
        chip.classList.add('is-active');
        onChange(chip.getAttribute(attrName));
      });
    });
  }

  /* Shared KPI Card & Public Garment Metadata Grid */
  function renderKpiCard({ icon, value, label, tone }) {
    return `
      <div class="kpi-card kpi-card--${tone || 'linen'}">
        <span class="kpi-card__icon">${Icons.icon(icon)}</span>
        <div>
          <div class="kpi-card__value tnum" data-count-to="${value}">${value}</div>
          <div class="kpi-card__label">${escapeHtml(label)}</div>
        </div>
      </div>
    `;
  }

  function renderPublicItemMeta(item) {
    return `
      <div class="drawer-meta-grid">
        <div><span>Cost</span><strong>Free · Community Donation</strong></div>
        <div><span>Handover</span><strong>Self Pickup / Delivery</strong></div>
        <div><span>Quality</span><strong>Good · Admin Verified</strong></div>
        <div><span>Listed On</span><strong>${formatDate(item.created_at)}</strong></div>
      </div>
    `;
  }

  Revogue.UI = {
    escapeHtml,
    formatDate,
    statusPill,
    showToast,
    closeModal,
    openDrawer,
    confirmAction,
    renderTimeline,
    renderGarmentCard,
    compressImageFile,
    animateCounters,
    triggerLeafBurst,
    initScrollAnimations,
    cleanupScrollAnimations,
    clearFormErrors,
    showFieldError,
    bindClearErrorsOnInput,
    bindFilterChips,
    renderKpiCard,
    renderPublicItemMeta,
    renderDashboardShell,
    bindDashboardShellEvents
  };
})(window);
