/* ==========================================================================
   Revogue Landing Page View
   ========================================================================== */

(function (global) {
  'use strict';

  const Revogue = (global.Revogue = global.Revogue || {});
  Revogue.Views = Revogue.Views || {};

  const RIBBON_PHRASES = [
    'Give clothes a second life',
    'Verified good-condition garments',
    'Zero cost to recipients',
    'Tracked community handovers',
    'Privacy-first donations',
    'Circular fashion in action'
  ];

  function openFeaturedDrawer(item, session) {
    const { Icons, UI, Router } = Revogue;
    const isRecipient = session && session.role === 'RECIPIENT';
    const ctaId = isRecipient ? 'drawer-go-market' : 'drawer-go-login';
    const ctaText = isRecipient ? 'Request in Marketplace' : 'Log in as Recipient to Request';

    UI.openDrawer({
      title: item.title,
      subtitle: `${item.category} · Size ${item.size} · ${item.fit}`,
      bodyHtml: `
        <div class="drawer-photo">
          <img src="${UI.escapeHtml(item.image_url)}" alt="${UI.escapeHtml(item.title)}" />
        </div>
        <div class="drawer-badges">
          ${UI.statusPill(item.availability_status)}
          <span class="free-tag">Free (Donated · ₹0)</span>
          <span class="status-pill status-pill--approved">Condition: ${UI.escapeHtml(item.condition)}</span>
        </div>
        ${UI.renderPublicItemMeta(item)}
        <p class="drawer-desc">${UI.escapeHtml(item.description)}</p>
        <div class="notice-banner" style="margin-bottom:1.25rem;">
          ${Icons.icon('shield')}
          <span>Donor contact details remain private. Requests are reviewed by Revogue administrators.</span>
        </div>
        <button type="button" class="btn btn-primary btn-lg" style="width:100%;" id="${ctaId}">${ctaText}</button>
      `,
      onMount: (panel) => {
        panel.querySelector(`#${ctaId}`).addEventListener('click', () => {
          UI.closeModal();
          Router.navigate(isRecipient ? '#/recipient/marketplace' : '#/login');
        });
      }
    });
  }

  function bindLandingEvents(app, session, featured) {
    const { UI, API, Router } = Revogue;

    app.querySelectorAll('[data-scroll-target]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = document.getElementById(link.getAttribute('data-scroll-target'));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    app.querySelectorAll('[data-scroll-top]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });

    app.querySelector('[data-hero-donate]').addEventListener('click', () => {
      if (session && session.role === 'DONOR') Router.navigate('#/donor/add');
      else if (session) Router.navigate(Router.getHomeRouteForRole(session.role));
      else Router.navigate('#/register');
    });

    app.querySelector('[data-hero-browse]').addEventListener('click', () => {
      if (session && session.role === 'RECIPIENT') Router.navigate('#/recipient/marketplace');
      else {
        const el = document.getElementById('featured-clothing');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }
    });

    app.querySelectorAll('[data-toggle-save]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const saved = API.clothing.toggleSaved(btn.getAttribute('data-toggle-save'));
        btn.classList.toggle('is-saved', saved);
        UI.showToast(saved ? 'Saved to your shortlist.' : 'Removed from saved items.');
      });
    });

    app.querySelectorAll('[data-open-item]').forEach((el) => {
      el.addEventListener('click', () => {
        const item = featured.find((c) => c.cloth_id === el.getAttribute('data-open-item'));
        if (item) openFeaturedDrawer(item, session);
      });
    });

    app.querySelectorAll('[data-quick-login]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const user = await API.auth.login(btn.getAttribute('data-quick-login'), 'demo123');
        UI.showToast(`Signed in as ${user.name}.`, 'success');
        Router.navigate(Router.getHomeRouteForRole(user.role));
      });
    });
  }

  async function render(app, session) {
    const { Icons, UI, API, Router } = Revogue;
    const [stats, marketplace] = await Promise.all([
      API.stats.getPublic(),
      API.clothing.getMarketplace()
    ]);
    const savedIds = API.clothing.getSavedIds();
    const featured = marketplace.slice(0, 4);

    const dashboardRoute = session ? Router.getHomeRouteForRole(session.role) : '#/login';
    const donateRoute = session && session.role === 'DONOR' ? '#/donor/add' : '#/register';
    const browseRoute = session && session.role === 'RECIPIENT' ? '#/recipient/marketplace' : '#featured-clothing';
    const ribbonItems = [...RIBBON_PHRASES, ...RIBBON_PHRASES];

    app.innerHTML = `
      <header class="site-header">
        <div class="container site-nav">
          <a href="#/" aria-label="Revogue Home">${Icons.brandLogo(false)}</a>

          <nav class="site-nav__links" aria-label="Primary Navigation">
            <a href="#hero" class="site-nav__link is-active" data-scroll-top data-scroll-spy="hero">Home</a>
            <a href="#how-it-works" class="site-nav__link" data-scroll-target="how-it-works" data-scroll-spy="how-it-works">Donate</a>
            <a href="#featured-clothing" class="site-nav__link" data-scroll-target="featured-clothing" data-scroll-spy="featured-clothing">Browse</a>
            <a href="#about-revogue" class="site-nav__link" data-scroll-target="about-revogue" data-scroll-spy="about-revogue">About</a>
            <a href="#credits" class="site-nav__link" data-scroll-target="credits" data-scroll-spy="credits">Credits</a>
          </nav>

          <div class="site-nav__actions">
            ${
              session
                ? `
                  <a href="${dashboardRoute}" class="btn btn-primary">
                    ${Icons.icon('layoutGrid')}
                    <span>${UI.escapeHtml(session.name.split(' ')[0])}'s Dashboard</span>
                  </a>
                `
                : `
                  <a href="#/login" class="btn btn-secondary">Log in</a>
                  <a href="#/register" class="btn btn-primary">Register</a>
                `
            }
          </div>
        </div>
        <div id="scroll-progress-bar" class="scroll-thread" aria-hidden="true"></div>
      </header>

      <main id="main-content" class="view-enter">
        <section id="hero" class="hero-section">
          <div class="container">
            <div class="hero-frame">
              <div class="hero-copy">
                <h1 class="hero-title">
                  Give clothes a<br />
                  <em>second life.</em>
                </h1>
                <p class="hero-subtitle">
                  Donate your pre-loved clothes or find what you need. A simple, transparent and sustainable way to redistribute clothing.
                </p>
                <div class="hero-actions">
                  <button type="button" class="btn btn-primary btn-lg" data-hero-donate>
                    <span>Donate Clothes</span>
                    ${Icons.icon('arrowRight')}
                  </button>
                  <button type="button" class="btn btn-secondary btn-lg" data-hero-browse>
                    <span>Find Clothing</span>
                  </button>
                </div>

                <div class="hero-stats">
                  <div class="hero-stat">
                    <span class="hero-stat__icon">${Icons.icon('shirt')}</span>
                    <div>
                      <div class="hero-stat__val tnum" data-count-to="${stats.itemsDonated}">0</div>
                      <div class="hero-stat__label">Items Donated</div>
                    </div>
                  </div>
                  <div class="hero-stat">
                    <span class="hero-stat__icon">${Icons.icon('users')}</span>
                    <div>
                      <div class="hero-stat__val tnum" data-count-to="${stats.peopleHelped}">0</div>
                      <div class="hero-stat__label">People Helped</div>
                    </div>
                  </div>
                  <div class="hero-stat">
                    <span class="hero-stat__icon">${Icons.icon('leaf')}</span>
                    <div>
                      <div class="hero-stat__val tnum" data-count-to="${stats.wasteSavedTons}" data-decimals="1" data-suffix=" tons">0</div>
                      <div class="hero-stat__label">Textile Waste Saved</div>
                    </div>
                  </div>
                </div>
              </div>

              <div class="hero-visual">
                <div class="hero-visual__arch">
                  <img src="assets/images/hero-rack.jpg" alt="Curated earth-tone garments hanging on a wooden rack beside green vines" />
                </div>
                <div class="hero-visual__sage-orb" aria-hidden="true"></div>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" class="landing-section">
          <div class="container">
            <div class="how-card" data-scroll-reveal="curtain">
              <div class="section-header" style="margin-bottom:0;">
                <div>
                  <h2 class="section-header__title">How It Works</h2>
                  <p class="section-header__sub">A simple 3-step process from closet to community.</p>
                </div>
              </div>

              <div class="how-steps">
                <div class="how-step" data-scroll-reveal="medallion">
                  <div class="how-step__medallion how-step__medallion--sage">${Icons.icon('shirt')}</div>
                  <h3>Donate</h3>
                  <p>List your good-condition clothes with clear details and a photograph for verification.</p>
                </div>

                <div class="how-arrow" data-scroll-reveal="arrow-draw" aria-hidden="true">${Icons.icon('arrowRight')}</div>

                <div class="how-step" data-scroll-reveal="medallion">
                  <div class="how-step__medallion how-step__medallion--terracotta">${Icons.icon('search')}</div>
                  <h3>Request</h3>
                  <p>Verified recipients browse approved garments and submit a request with pickup or delivery preference.</p>
                </div>

                <div class="how-arrow" data-scroll-reveal="arrow-draw" aria-hidden="true">${Icons.icon('arrowRight')}</div>

                <div class="how-step" data-scroll-reveal="medallion">
                  <div class="how-step__medallion how-step__medallion--linen">${Icons.icon('box')}</div>
                  <h3>Receive</h3>
                  <p>Administrators review requests and coordinate safe handover until distribution is completed.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="featured-clothing" class="landing-section">
          <div class="container">
            <div class="section-header" data-scroll-reveal="slide-right">
              <div>
                <h2 class="section-header__title">Featured Clothing</h2>
                <p class="section-header__sub">Approved, good-condition garments currently available for redistribution.</p>
              </div>
              <a href="${session && session.role === 'RECIPIENT' ? '#/recipient/marketplace' : '#/login'}" class="section-link">
                <span>View All</span>
                ${Icons.icon('arrowRight')}
              </a>
            </div>

            ${
              featured.length
                ? `
                  <div class="featured-grid">
                    ${featured
                      .map((item) =>
                        UI.renderGarmentCard(item, {
                          savedIds,
                          showSave: true,
                          overlayPill: true,
                          footerHtml: `
                            <span class="free-tag">Free · Good</span>
                            <button type="button" class="btn btn-secondary btn-sm" data-open-item="${UI.escapeHtml(item.cloth_id)}">Inspect</button>
                          `
                        })
                      )
                      .join('')}
                  </div>
                `
                : `
                  <div class="empty-state">
                    <span class="empty-state__icon">${Icons.icon('shirt')}</span>
                    <h3>All current garments are reserved</h3>
                    <p>Check back soon or donate items from your wardrobe to help replenish the collection.</p>
                  </div>
                `
            }
          </div>
        </section>

        <div class="editorial-ribbon" aria-hidden="true">
          <div class="editorial-ribbon__track">
            ${ribbonItems
              .map(
                (phrase) => `
                  <span class="editorial-ribbon__item">
                    ${Icons.icon('leaf')}
                    <span>${phrase}</span>
                  </span>
                `
              )
              .join('')}
          </div>
        </div>

        <section id="about-revogue" class="landing-section">
          <div class="container">
            <div class="about-spread">
              <div class="about-media" data-scroll-reveal="curtain">
                <img src="assets/images/brand-tag.jpg" alt="Revogue forest green hangtag resting on folded natural knitwear" />
              </div>

              <div class="about-copy" data-scroll-reveal="slide-left">
                <h2>About Revogue</h2>
                <p>
                  Every year, wearable garments sit unused in closets while individuals and community shelters search for everyday essentials. Revogue bridges that gap with dignity, curation, and full accountability.
                </p>
                <p>
                  Every listing is reviewed by our administrators before entering the marketplace, donor contact information stays private, and every handover is tracked from approval to final delivery.
                </p>

                <div class="about-pillars reveal-stagger">
                  <div class="about-pillar">
                    ${Icons.icon('shield')}
                    <div>
                      <strong>Verified Quality</strong>
                      <span>Only clean, good-condition garments are approved.</span>
                    </div>
                  </div>
                  <div class="about-pillar">
                    ${Icons.icon('recycle')}
                    <div>
                      <strong>Zero-Waste Loop</strong>
                      <span>Extends garment life and reduces landfill textiles.</span>
                    </div>
                  </div>
                  <div class="about-pillar">
                    ${Icons.icon('truck')}
                    <div>
                      <strong>Tracked Handovers</strong>
                      <span>Scheduled pickup or delivery with completion logs.</span>
                    </div>
                  </div>
                  <div class="about-pillar">
                    ${Icons.icon('heart')}
                    <div>
                      <strong>Privacy First</strong>
                      <span>Donor phone and address are never publicly exposed.</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid" data-scroll-reveal="curtain">
            <div>
              ${Icons.brandLogo(true)}
              <p class="footer-tagline">
                A transparent, human-centric clothing donation and redistribution platform giving quality garments a second life.
              </p>
            </div>
            <div class="footer-col">
              <h4>Platform</h4>
              <ul>
                <li><a href="#/" data-scroll-top>Home</a></li>
                <li><a href="#how-it-works" data-scroll-target="how-it-works">How It Works</a></li>
                <li><a href="#featured-clothing" data-scroll-target="featured-clothing">Featured Clothing</a></li>
                <li><a href="#about-revogue" data-scroll-target="about-revogue">About Revogue</a></li>
                <li><a href="nodejs/">Node.js Architecture</a></li>
                <li><a href="github/">GitHub Repository</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Get Started</h4>
              <ul>
                <li><a href="${donateRoute}">Donate Clothes</a></li>
                <li><a href="${browseRoute}" ${browseRoute === '#featured-clothing' ? 'data-scroll-target="featured-clothing"' : ''}>Find Clothing</a></li>
                <li><a href="#/login">Log in</a></li>
                <li><a href="#/register">Create Account</a></li>
              </ul>
            </div>
            <div class="footer-col">
              <h4>Demo Access</h4>
              <ul>
                <li><button type="button" data-quick-login="arush@revogue.demo">Demo as Donor</button></li>
                <li><button type="button" data-quick-login="maya@revogue.demo">Demo as Recipient</button></li>
                <li><button type="button" data-quick-login="admin@revogue.demo">Demo as Admin</button></li>
              </ul>
            </div>
          </div>

          <div id="credits" class="footer-credits" data-scroll-reveal="curtain">
            <div class="footer-credits__heading">Engineering &amp; Design Credits</div>
            <div class="footer-credits__grid">
              <article class="credit-card credit-card--lead">
                <div class="credit-card__top">
                  <span class="credit-card__name">Amruta Biradar</span>
                  <span class="credit-badge">Project Mastermind</span>
                </div>
                <div class="credit-card__role">Project Lead &amp; Systems Architect</div>
                <p class="credit-card__desc">
                  Conceived Revogue and architected the full platform—role-based access control, core data &amp; state engine, backend-ready API layer, Node.js/MySQL integration plan, and visual design system.
                </p>
                <div class="credit-tags">
                  <span class="credit-tag">System Architecture</span>
                  <span class="credit-tag">Role Security</span>
                  <span class="credit-tag">API &amp; State Engine</span>
                  <span class="credit-tag">Node.js Blueprint</span>
                </div>
              </article>

              <article class="credit-card">
                <div class="credit-card__top">
                  <span class="credit-card__name">Prisha Patil</span>
                </div>
                <div class="credit-card__role">Frontend &amp; Interactive Experience Engineer</div>
                <p class="credit-card__desc">
                  Built the clothing marketplace, real-time search &amp; size/category filters, client-side photo upload &amp; optimization, and smooth scroll interactions.
                </p>
                <div class="credit-tags">
                  <span class="credit-tag">Marketplace UI</span>
                  <span class="credit-tag">Live Search &amp; Filters</span>
                  <span class="credit-tag">Image Upload</span>
                  <span class="credit-tag">Scroll Motion</span>
                </div>
              </article>

              <article class="credit-card">
                <div class="credit-card__top">
                  <span class="credit-card__name">Shraddha</span>
                </div>
                <div class="credit-card__role">Workflow &amp; Data Integrity Engineer</div>
                <p class="credit-card__desc">
                  Implemented admin approval checks, duplicate-request &amp; double-allocation protection, distribution handover tracking, and end-to-end testing.
                </p>
                <div class="credit-tags">
                  <span class="credit-tag">Approval Rules</span>
                  <span class="credit-tag">Stock Protection</span>
                  <span class="credit-tag">Handover Tracking</span>
                  <span class="credit-tag">QA</span>
                </div>
              </article>
            </div>
          </div>

          <div class="footer-bottom">
            <span>© 2026 Revogue — Sustainable Clothing Redistribution</span>
            <span>Built with care for circular communities</span>
          </div>
        </div>
      </footer>
    `;

    UI.animateCounters(app);
    app.querySelectorAll('.featured-grid .garment-card').forEach((card) => {
      card.setAttribute('data-scroll-reveal', 'hanger');
    });
    UI.initScrollAnimations(app, { isLanding: true });
    bindLandingEvents(app, session, featured);
  }

  Revogue.Views.Landing = { render };
})(window);
