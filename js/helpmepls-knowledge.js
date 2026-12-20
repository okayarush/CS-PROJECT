/* ==========================================================================
   Revogue Teacher X-Ray Knowledge Base (/helpmepls)
   Maps every live UI selector, screen, animation, and demo step to exact code.
   ========================================================================== */

(function (global) {
  'use strict';

  const ELEMENTS = [
    {
      id: 'brand-mark',
      selector: '.brand-mark',
      title: 'Revogue Botanical Wordmark',
      category: 'Brand & SVG',
      summary: 'Custom inline SVG leaf paired with Playfair Display lettering.',
      howItWorks: 'Icons.brandLogo() returns a <span> with Playfair Display text and a two-path inline SVG leaf. On load and hover, CSS @keyframes leafSway rotates it gently from its stem origin.',
      files: ['js/icons.js -> brandLogo()', 'css/components.css -> .brand-mark__leaf'],
      code: `.brand-mark__leaf {\n  transform-origin: bottom left;\n  animation: leafSway 2.4s var(--ease-out-expo) 1;\n}`,
      vivaAnswer: 'We drew the botanical leaf as an inline SVG instead of an image file so it stays razor-sharp at any zoom and animates directly with CSS.'
    },
    {
      id: 'scroll-thread',
      selector: '#scroll-progress-bar',
      title: 'Botanical Scroll Progress Thread',
      category: 'Scroll Animation',
      summary: 'A 2.5px Forest-to-Terracotta progress bar along the bottom of the header.',
      howItWorks: 'UI.initScrollAnimations() attaches a requestAnimationFrame-throttled scroll listener that calculates scrollY / maxScroll and updates transform: scaleX(progress) at 60fps.',
      files: ['js/ui.js -> initScrollAnimations()', 'css/landing.css -> .scroll-thread'],
      code: `const progress = scrollY / (scrollHeight - innerHeight);\nprogressBar.style.transform = \`scaleX(\${progress})\`;`,
      vivaAnswer: 'Using CSS transform: scaleX() instead of width avoids browser layout recalculations, keeping scrolling smooth at 60fps.'
    },
    {
      id: 'top-nav',
      selector: '.site-nav__links',
      title: 'Scroll-Spy Navigation Links',
      category: 'Navigation',
      summary: 'Smooth-scrolling section links that highlight automatically as you scroll.',
      howItWorks: 'Click handlers call target.scrollIntoView({ behavior: "smooth" }) without changing the URL hash (so hash routing stays clean). The scroll listener checks each section’s getBoundingClientRect().top to toggle .is-active.',
      files: ['js/views/landing.js -> bindLandingEvents()', 'js/ui.js -> initScrollAnimations()'],
      code: `if (section.getBoundingClientRect().top <= 180) {\n  activeId = link.getAttribute('data-scroll-spy');\n}`,
      vivaAnswer: 'Because the app uses hash routing (#/donor/dashboard), section links use scrollIntoView() instead of #anchor hashes so they never trigger a route change.'
    },
    {
      id: 'hero-title',
      selector: '.hero-title',
      title: 'Editorial Hero Headline',
      category: 'Typography & Motion',
      summary: 'Upright Playfair Display headline with a terracotta accent ("second life.") and staggered entrance.',
      howItWorks: 'Uses fluid clamp() sizing (--text-hero) in tokens.css so it scales smoothly from mobile to 4K. Each child of .hero-copy animates in with revogueFadeIn and 70ms stagger delays.',
      files: ['css/tokens.css -> --text-hero', 'css/landing.css -> .hero-copy > *'],
      code: `--text-hero: clamp(2.5rem, 4.6vw, 4.1rem);\n.hero-copy > *:nth-child(2) { animation-delay: 70ms; }`,
      vivaAnswer: 'clamp() gives us responsive typography across mobile and desktop with a single CSS rule instead of multiple media queries.'
    },
    {
      id: 'hero-actions',
      selector: '.hero-actions',
      title: 'Role-Aware Hero Action Buttons',
      category: 'Routing & UX',
      summary: 'Donate Clothes and Find Clothing buttons adapt to the logged-in user.',
      howItWorks: 'If logged in as Donor, Donate Clothes goes straight to #/donor/add; if Recipient, Find Clothing goes to #/recipient/marketplace; if guest, they guide to registration or Featured Clothing.',
      files: ['js/views/landing.js -> bindLandingEvents()', 'js/router.js -> navigate()'],
      code: `if (session && session.role === 'DONOR') Router.navigate('#/donor/add');\nelse Router.navigate('#/register');`,
      vivaAnswer: 'The landing page checks Revogue.API.auth.getSession() so logged-in users jump straight to their workflow.'
    },
    {
      id: 'hero-stats',
      selector: '.hero-stats',
      title: 'Animated Live Impact Counters',
      category: 'Data + Animation',
      summary: 'Items Donated, People Helped, and Textile Waste Saved roll up smoothly on load.',
      howItWorks: 'API.stats.getPublic() computes live counts from stored clothing and completed distributions. UI.animateCounters() uses requestAnimationFrame with cubic ease-out to count from 0 to data-count-to.',
      files: ['js/storage-service.js -> getPublicStats()', 'js/ui.js -> animateCounters()'],
      code: `const eased = 1 - Math.pow(1 - progress, 3);\nel.textContent = Math.round(target * eased).toLocaleString();`,
      vivaAnswer: 'These numbers are not static—when an admin completes a distribution or a donor adds clothing, the stats update dynamically.'
    },
    {
      id: 'hero-visual',
      selector: '.hero-visual',
      title: 'Arched Garment Photo & Scrubbed Parallax',
      category: 'Scroll Parallax',
      summary: 'Curved-arch mask holding hero-rack.jpg with counter-moving sage orb.',
      howItWorks: 'CSS border-top-left-radius: 340px and border-bottom-left-radius: 260px create the editorial arch. On scroll, ui.js sets --hero-p (0 to 1) on .hero-frame, moving the image down and the sage orb up.',
      files: ['css/landing.css -> .hero-visual__arch', 'js/ui.js -> updateScrollEffects()'],
      code: `transform: translateY(calc(var(--hero-p, 0) * 28px))\n  scale(calc(1 + var(--hero-p, 0) * 0.04));`,
      vivaAnswer: 'JavaScript only writes one CSS variable (--hero-p) per frame; CSS calc() handles all the parallax math.'
    },
    {
      id: 'how-card',
      selector: '.how-card',
      title: 'How It Works (Curtain Reveal + Medallions)',
      category: 'Scroll Choreography',
      summary: '3-step lifecycle card (Donate -> Request -> Receive) with clip-path unveil.',
      howItWorks: 'IntersectionObserver watches [data-scroll-reveal="curtain"], "medallion", and "arrow-draw". When scrolled into view, .is-visible triggers the clip-path curtain, medallion scale-in, and arrow wipe.',
      files: ['css/base.css -> [data-scroll-reveal]', 'js/ui.js -> initScrollAnimations()'],
      code: `[data-scroll-reveal="curtain"] {\n  clip-path: inset(12% 0 0 0 round 18px);\n}`,
      vivaAnswer: 'We use IntersectionObserver instead of heavy scroll math for reveals because it fires only once when an element enters the screen.'
    },
    {
      id: 'featured-card',
      selector: '.featured-grid .garment-card',
      title: 'Featured Garment Card (Hanger Tilt Reveal)',
      category: 'Marketplace Card',
      summary: 'Displays approved, available clothing with Free · Good pill and quick-inspect drawer.',
      howItWorks: 'Only items with approval_status === "APPROVED" and availability_status === "AVAILABLE" are fetched. Cards enter with [data-scroll-reveal="hanger"] (±1.3deg tilt settling to 0deg).',
      files: ['js/ui.js -> renderGarmentCard()', 'js/storage-service.js -> getMarketplaceClothing()'],
      code: `[data-scroll-reveal="hanger"] {\n  transform: translateY(22px) rotate(-1.3deg);\n}`,
      vivaAnswer: 'Pending, rejected, reserved, or distributed clothes are filtered out in StorageService before reaching the UI.'
    },
    {
      id: 'fav-heart',
      selector: '.garment-card__fav',
      title: 'Wishlist Heart Pop & Ring Pulse',
      category: 'Micro-Interaction',
      summary: 'Saves or removes a garment in localStorage with a spring pop animation.',
      howItWorks: 'Clicking calls API.clothing.toggleSaved(clothId), stores the ID per user in localStorage, toggles .is-saved (triggering @keyframes heartPop + ::after heartRing), and updates the sidebar badge.',
      files: ['js/storage-service.js -> writeSavedToggle()', 'css/components.css -> .garment-card__fav.is-saved'],
      code: `.garment-card__fav.is-saved {\n  animation: heartPop 360ms var(--ease-out-expo);\n}`,
      vivaAnswer: 'Each user’s saved items are stored under their own user_id key inside revogue_frontend_saved_v1.'
    },
    {
      id: 'free-tag',
      selector: '.free-tag',
      title: 'Free · Good Donation Indicator',
      category: 'Business Clarity',
      summary: 'Clarifies that garments cost ₹0 and are verified Good condition.',
      howItWorks: 'Since Revogue is a non-monetary redistribution platform, cards and drawers explicitly display Free · Good and a 2x2 transparency grid without exposing any donor contact details.',
      files: ['js/ui.js -> renderPublicItemMeta()', 'js/views/recipient.js'],
      code: `<span class="free-tag">Free · Good</span>`,
      vivaAnswer: 'Fact-checking showed users might wonder why there is no price, so we explicitly label every item as Free (Donated · ₹0).'
    },
    {
      id: 'editorial-ribbon',
      selector: '.editorial-ribbon',
      title: 'Sustainability Ribbon',
      category: 'Layout',
      summary: 'Static editorial band that shows every sustainability phrase at once.',
      howItWorks: 'Renders RIBBON_PHRASES once in a wrapping flex row (flex-wrap: wrap; justify-content: center), so all phrases stay readable on any screen width without motion.',
      files: ['js/views/landing.js -> RIBBON_PHRASES', 'css/landing.css -> .editorial-ribbon'],
      code: `.editorial-ribbon__track {\n  display: flex;\n  flex-wrap: wrap;\n  justify-content: center;\n}`,
      vivaAnswer: 'We replaced the auto-scrolling marquee with a static band: readers see every phrase at their own pace, and nothing moves that does not need to.'
    },
    {
      id: 'about-media',
      selector: '.about-media',
      title: 'About Revogue Portrait Parallax',
      category: 'Scroll Parallax',
      summary: 'Tactile hangtag photo that glides smoothly inside its frame while scrolling.',
      howItWorks: 'UI.initScrollAnimations() computes how far .about-media is from the viewport center (--about-p from -1 to 1) and shifts the 112%-tall image vertically inside overflow: hidden.',
      files: ['js/ui.js -> updateScrollEffects()', 'css/landing.css -> .about-media img'],
      code: `.about-media img {\n  height: 112%;\n  transform: translateY(calc(var(--about-p, 0) * -18px));\n}`,
      vivaAnswer: 'Making the image 112% tall inside an overflow-hidden container prevents blank gaps during parallax movement.'
    },
    {
      id: 'demo-pills',
      selector: '.demo-pills',
      title: 'One-Click Demo Account Login',
      category: 'Authentication',
      summary: 'Logs straight into Donor, Recipient, or Admin accounts for fast presentations.',
      howItWorks: 'Clicking a pill fills email/password and calls API.auth.login(email, "demo123"), storing a sanitized session object (without password_hash) in localStorage and routing to that role’s home.',
      files: ['js/views/auth.js -> bindLoginForm()', 'js/storage-service.js -> setSession()'],
      code: `const user = await API.auth.login(email, 'demo123');\nRouter.navigate(Router.getHomeRouteForRole(user.role));`,
      vivaAnswer: 'The session object strips password_hash before saving to localStorage, simulating how a real backend returns a safe user profile.'
    },
    {
      id: 'login-form',
      selector: '#login-form',
      title: 'Login Form',
      category: 'Authentication',
      summary: 'Validates credentials against registered users in StorageService.',
      howItWorks: 'Submits email and password to API.auth.login(). In Demo Mode it checks SeedData/localStorage users; with Node.js it POSTs to /api/auth/login.',
      files: ['js/views/auth.js -> bindLoginForm()', 'js/api-client.js -> API.auth.login'],
      code: `login: (email, password) => dispatch(\n  () => Storage.login(email, password),\n  '/auth/login', jsonBody('POST', { email, password })\n)`,
      vivaAnswer: 'Every view calls Revogue.API instead of localStorage directly, which is how we can swap in Node.js later with one flag.'
    },
    {
      id: 'register-form',
      selector: '#register-form',
      title: 'Role-Based Registration Form',
      category: 'Authentication',
      summary: 'Registers new Donors or Recipients (Individual or Organization/NGO) with inline validation.',
      howItWorks: 'Selecting Recipient reveals the Individual / Organization-NGO selector. On submit, UI.showFieldError() highlights invalid fields inline before calling API.auth.register().',
      files: ['js/views/auth.js -> bindRegisterForm()', 'js/ui.js -> showFieldError()'],
      code: `if (payload.password.length < 6) {\n  UI.showFieldError(form, '#reg-password', 'Minimum 6 chars');\n}`,
      vivaAnswer: 'Registration enforces unique emails and supports both Individual and NGO recipients as specified in the handoff document.'
    },
    {
      id: 'dash-sidebar',
      selector: '.dash-sidebar',
      title: 'Role-Protected Dashboard Sidebar',
      category: 'Navigation & RBAC',
      summary: 'Shared shell with live pending counts, Demo Role Switcher, and Reset Demo Data.',
      howItWorks: 'UI.renderDashboardShell() renders role-specific nav items. Router.guardRole() blocks Donors, Recipients, or Admins from opening each other’s routes.',
      files: ['js/ui.js -> renderDashboardShell()', 'js/router.js -> guardRole()'],
      code: `if (session.role !== requiredRole) {\n  navigate(getHomeRouteForRole(session.role));\n}`,
      vivaAnswer: 'Even if someone manually edits the URL hash to #/admin/dashboard while logged in as a Donor, guardRole() immediately redirects them back.'
    },
    {
      id: 'demo-switcher',
      selector: '.demo-switcher',
      title: '1-Click Demo Role Switcher',
      category: 'Demo Helper',
      summary: 'Lets you jump between Donor, Recipient, and Admin during a live demo.',
      howItWorks: 'Only renders when API.isDemoMode() is true. Clicking a role logs in as that demo user and navigates to their dashboard.',
      files: ['js/ui.js -> bindDashboardShellEvents()'],
      code: `const switched = await Revogue.API.auth.login(email, 'demo123');\nRouter.navigate(Router.getHomeRouteForRole(switched.role));`,
      vivaAnswer: 'In production (USE_MOCK_API = false), this demo switcher hides automatically.'
    },
    {
      id: 'kpi-card',
      selector: '.kpi-card',
      title: 'Tinted KPI Summary Cards',
      category: 'Dashboard UI',
      summary: 'Displays live counts (Total, Approved, Pending, Rejected) with roll-up counters.',
      howItWorks: 'UI.renderKpiCard() builds each card with data-count-to, and UI.animateCounters() rolls the numbers up using tabular numerals (.tnum) so digits don’t jitter.',
      files: ['js/ui.js -> renderKpiCard()', 'css/base.css -> .tnum'],
      code: `.tnum { font-variant-numeric: tabular-nums; }`,
      vivaAnswer: 'tabular-nums keeps all numbers equal width while counting up so the card layout never shifts.'
    },
    {
      id: 'add-clothing-form',
      selector: '#add-clothing-form',
      title: 'Donor Add Clothing Form & Leaf Burst',
      category: 'Donor Workflow',
      summary: 'Validates all fields, enforces Good condition, compresses image, and submits as PENDING.',
      howItWorks: 'Checks title, category, size, description (>=10 chars), Good condition, and image. On success, UI.triggerLeafBurst() spawns floating botanical dots and saves the item with approval_status = PENDING.',
      files: ['js/views/donor.js -> bindAddClothingForm()', 'js/storage-service.js -> createClothingListing()'],
      code: `approval_status: 'PENDING',\navailability_status: 'UNAVAILABLE'`,
      vivaAnswer: 'New donations always start as PENDING and UNAVAILABLE so unverified clothes never appear in the public marketplace.'
    },
    {
      id: 'condition-guard',
      selector: '#cloth-condition',
      title: 'Good-Condition Business Rule Guard',
      category: 'Business Rule',
      summary: 'Blocks Fair or Damaged clothing both in the UI and StorageService.',
      howItWorks: 'Changing the dropdown to FAIR or DAMAGED displays #condition-warning and disables the Submit button. StorageService.createClothingListing() also throws an error if condition !== "GOOD".',
      files: ['js/views/donor.js', 'js/storage-service.js -> createClothingListing()'],
      code: `if (payload.condition !== 'GOOD') {\n  throw new Error('Only clothing in GOOD condition...');\n}`,
      vivaAnswer: 'We enforce the rule in both the UI and the data layer (defense in depth), just like frontend + backend validation.'
    },
    {
      id: 'photo-dropzone',
      selector: '#photo-dropzone',
      title: 'Drag-and-Drop Photo Uploader & Compressor',
      category: 'Media Handling',
      summary: 'Reads uploaded photos with FileReader and downscales them on an HTML5 <canvas>.',
      howItWorks: 'UI.compressImageFile() resizes uploaded images to max 860px JPEG (0.82 quality) so base64 previews fit comfortably inside localStorage without hitting quota limits.',
      files: ['js/ui.js -> compressImageFile()', 'js/views/donor.js -> bindAddClothingForm()'],
      code: `const ratio = Math.min(860 / width, 860 / height);\nresolve(canvas.toDataURL('image/jpeg', 0.82));`,
      vivaAnswer: 'Compressing images on a hidden <canvas> prevents large phone photos from crashing localStorage.'
    },
    {
      id: 'sample-picker',
      selector: '.sample-picker',
      title: 'Studio Sample Photo Quick-Picker',
      category: 'Demo Helper',
      summary: 'Lets presenters test garment uploads in one click without browsing local files.',
      howItWorks: 'Reads Config.SAMPLE_GARMENTS and sets selectedImageData to the chosen local asset path while displaying the live preview card.',
      files: ['js/config.js -> SAMPLE_GARMENTS', 'js/views/donor.js'],
      code: `setPreview(btn.getAttribute('data-sample-url'), title);`,
      vivaAnswer: 'This makes live classroom demos fast and reliable even if no sample photos are on the desktop.'
    },
    {
      id: 'market-filters',
      selector: '.filter-bar',
      title: 'Live Search, Category, Size & Sort Controls',
      category: 'Recipient Marketplace',
      summary: 'Filters approved/available garments instantaneously in memory.',
      howItWorks: 'Listens to input/change/chip clicks and filters marketplace items by search query, category, and size, then sorts by Newest, Title A-Z, or Category.',
      files: ['js/views/recipient.js -> bindMarketplaceFilters()'],
      code: `const matchCat = selectedCat === 'ALL' || item.category === selectedCat;\nconst matchSize = size === 'ALL' || item.size === size;`,
      vivaAnswer: 'Filtering runs live on every keystroke with a one-click Clear All Filters fallback if nothing matches.'
    },
    {
      id: 'request-form',
      selector: '#request-item-form',
      title: 'Recipient Request Form & Duplicate Guard',
      category: 'Recipient Workflow',
      summary: 'Submits a Pickup or Delivery request and blocks duplicate active requests.',
      howItWorks: 'StorageService.createRequest() checks that the item is APPROVED + AVAILABLE and verifies the same recipient has no existing PENDING or APPROVED request for that cloth_id.',
      files: ['js/views/recipient.js -> openMarketplaceItemDrawer()', 'js/storage-service.js -> createRequest()'],
      code: `if (duplicate) {\n  throw new Error('You already have an active request...');\n}`,
      vivaAnswer: 'Once requested, the button changes to "Requested" and re-opening the drawer prevents duplicate submissions.'
    },
    {
      id: 'admin-table',
      selector: '.data-table',
      title: 'Admin Review Table & Quick Actions',
      category: 'Admin Workflow',
      summary: 'Displays pending submissions with Inspect, Approve, and Reject actions.',
      howItWorks: 'Admin can Approve in one click from the table or open Inspect to read full details and enter mandatory rejection remarks.',
      files: ['js/views/admin.js -> bindListingActions()', 'js/storage-service.js -> reviewClothing()'],
      code: `if (decision === 'REJECTED' && !cleanRemarks) {\n  throw new Error('Please provide a rejection remark...');\n}`,
      vivaAnswer: 'Approval and availability are separate fields: approving sets approval_status = APPROVED and availability_status = AVAILABLE.'
    },
    {
      id: 'approve-req',
      selector: '[data-approve-req]',
      title: 'Request Approval & Over-Allocation Guard',
      category: 'Business Rule',
      summary: 'Reserves the garment on approval and disables competing requests.',
      howItWorks: 'reviewRequest() verifies availability_status === "AVAILABLE", marks the request APPROVED, and atomically flips the garment to RESERVED so no second recipient can claim it.',
      files: ['js/storage-service.js -> reviewRequest()', 'js/views/admin.js -> bindRequestsTab()'],
      code: `req.status = 'APPROVED';\nitem.availability_status = 'RESERVED';`,
      vivaAnswer: 'Flipping the garment to RESERVED immediately prevents double-allocation of the same piece of clothing.'
    },
    {
      id: 'dist-action',
      selector: '[data-dist-action]',
      title: 'Distribution Lifecycle & Handover Sync',
      category: 'Distribution',
      summary: 'Advances SCHEDULED -> IN_PROGRESS -> COMPLETED (or FAILED / CANCELLED).',
      howItWorks: 'Marking COMPLETED triggers a confirmation modal, spawns a leaf burst, and atomically updates Distribution (COMPLETED), Request (FULFILLED), and Clothing (DISTRIBUTED). Marking FAILED/CANCELLED releases RESERVED clothing back to AVAILABLE.',
      files: ['js/storage-service.js -> updateDistributionStatus()', 'js/views/admin.js -> bindDistributionsTab()'],
      code: `if (newStatus === 'COMPLETED') {\n  req.status = 'FULFILLED';\n  item.availability_status = 'DISTRIBUTED';\n}`,
      vivaAnswer: 'One function synchronizes all three entities—Distribution, Request, and Clothing—so Donor, Recipient, and Admin timelines always match.'
    },
    {
      id: 'status-pill',
      selector: '.status-pill',
      title: 'Semantic Status Pill Badge',
      category: 'Design System',
      summary: 'Color-coded pill with matching outline icon for every lifecycle state.',
      howItWorks: 'UI.statusPill(status) maps statuses (APPROVED, PENDING, REJECTED, RESERVED, DISTRIBUTED, COMPLETED) to moodboard-matched CSS classes and SVG icons.',
      files: ['js/ui.js -> statusPill()', 'css/components.css -> .status-pill'],
      code: `<span class="status-pill status-pill--\${code.toLowerCase()}">`,
      vivaAnswer: 'Centralizing status badges in UI.statusPill() guarantees consistent colors and icons across all three dashboards.'
    },
    {
      id: 'timeline',
      selector: '.timeline',
      title: 'Approval & Handover Timeline',
      category: 'Tracking UI',
      summary: 'Visual step-by-step tracker shared by Donors and Recipients.',
      howItWorks: 'buildDonorTimeline() and buildRequestTimeline() convert entity statuses into { title, meta, state } objects rendered by UI.renderTimeline().',
      files: ['js/ui.js -> renderTimeline()', 'js/views/donor.js', 'js/views/recipient.js'],
      code: `UI.renderTimeline(steps) // states: done | current | rejected | upcoming`,
      vivaAnswer: 'Both Donor and Recipient timelines read from the same underlying records, so updates appear live on both sides.'
    }
  ];

  const SCREEN_GUIDES = {
    '#/': {
      title: 'Public Landing Page',
      file: 'js/views/landing.js',
      summary: 'Introduces Revogue, loads live public impact stats and 4 featured garments, and initializes scroll animations.',
      hotspots: ['brand-mark', 'scroll-thread', 'hero-title', 'hero-stats', 'hero-visual', 'how-card', 'featured-card', 'editorial-ribbon', 'about-media']
    },
    '#/login': {
      title: 'Login & Quick Demo Access',
      file: 'js/views/auth.js',
      summary: 'Authenticates users via Revogue.API.auth.login() and provides 1-click Demo Role cards for Donor, Recipient, and Admin.',
      hotspots: ['demo-pills', 'login-form']
    },
    '#/register': {
      title: 'User Registration',
      file: 'js/views/auth.js',
      summary: 'Creates new Donor or Recipient (Individual / NGO) accounts with inline field validation and unique-email checks.',
      hotspots: ['register-form']
    },
    '#/donor/dashboard': {
      title: 'Donor Overview Dashboard',
      file: 'js/views/donor.js',
      summary: 'Fetches only the logged-in donor’s listings, animates 4 KPI counters, and opens detail/timeline drawers.',
      hotspots: ['dash-sidebar', 'demo-switcher', 'kpi-card', 'status-pill']
    },
    '#/donor/add': {
      title: 'Add Clothing Form',
      file: 'js/views/donor.js',
      summary: 'Enforces GOOD condition, compresses uploaded photos on <canvas>, validates inputs, and creates PENDING listings.',
      hotspots: ['add-clothing-form', 'condition-guard', 'photo-dropzone', 'sample-picker']
    },
    '#/donor/donations': {
      title: 'My Donations & Status Tracker',
      file: 'js/views/donor.js',
      summary: 'Filterable grid of personal donations (All, Approved, Pending, Distributed, Rejected) with admin remarks.',
      hotspots: ['status-pill', 'timeline']
    },
    '#/recipient/marketplace': {
      title: 'Recipient Clothing Marketplace',
      file: 'js/views/recipient.js',
      summary: 'Displays strictly APPROVED + AVAILABLE garments (donor PII stripped), with search, category, size, sort, and wishlist.',
      hotspots: ['market-filters', 'free-tag', 'fav-heart', 'request-form']
    },
    '#/recipient/requests': {
      title: 'My Requests & Distribution Tracker',
      file: 'js/views/recipient.js',
      summary: 'Tracks each request through Admin approval, scheduled pickup/delivery, and Completed handover.',
      hotspots: ['status-pill', 'timeline']
    },
    '#/admin/dashboard': {
      title: 'Admin Overview Dashboard',
      file: 'js/views/admin.js',
      summary: 'Shows platform KPIs, Pending Listings quick-approve table, Pending Requests, and Active Distributions.',
      hotspots: ['kpi-card', 'admin-table', 'dash-sidebar']
    },
    '#/admin/listings': {
      title: 'Admin Listings Review',
      file: 'js/views/admin.js',
      summary: 'Inspects submitted garments and approves or rejects them (requiring remarks on rejection).',
      hotspots: ['admin-table', 'status-pill']
    },
    '#/admin/requests': {
      title: 'Admin Requests Review',
      file: 'js/views/admin.js',
      summary: 'Approves requests (reserving stock and disabling competing requests) or rejects with remarks.',
      hotspots: ['approve-req', 'status-pill']
    },
    '#/admin/distributions': {
      title: 'Distribution Management',
      file: 'js/views/admin.js',
      summary: 'Creates 1:1 distribution records for approved requests and advances status to COMPLETED, FAILED, or CANCELLED.',
      hotspots: ['dist-action', 'status-pill']
    }
  };

  const ANIMATIONS = [
    {
      name: '1. Botanical Leaf Sway',
      route: '#/',
      selector: '.brand-mark',
      trigger: 'Runs once on page load and replays whenever hovering .brand-mark.',
      code: `@keyframes leafSway {\n  0%, 100% { transform: translateY(-4px) rotate(0deg); }\n  35% { transform: translateY(-5px) rotate(-8deg); }\n}`
    },
    {
      name: '2. Botanical Scroll Thread',
      route: '#/',
      selector: '#scroll-progress-bar',
      trigger: 'Scrubbed 1:1 with page scroll via requestAnimationFrame in ui.js.',
      code: `progressBar.style.transform = \`scaleX(\${progress.toFixed(4)})\`;`
    },
    {
      name: '3. Scrubbed Hero & Orb Parallax',
      route: '#/',
      selector: '.hero-visual',
      trigger: 'Updates --hero-p (0 -> 1) over the first 560px of scroll.',
      code: `transform: translateY(calc(var(--hero-p, 0) * 28px));`
    },
    {
      name: '4. Hero Staggered Entrance',
      route: '#/',
      selector: '.hero-copy',
      trigger: 'Runs automatically on Landing mount with 70ms delays per child.',
      code: `.hero-copy > *:nth-child(2) { animation-delay: 70ms; }`
    },
    {
      name: '5. Animated Impact & KPI Counters',
      route: '#/',
      selector: '.hero-stats',
      trigger: 'UI.animateCounters() eases numbers from 0 using cubic ease-out.',
      code: `const eased = 1 - Math.pow(1 - progress, 3);`
    },
    {
      name: '6. How It Works Curtain + Medallions',
      route: '#/',
      selector: '.how-card',
      trigger: 'IntersectionObserver adds .is-visible when scrolled into view.',
      code: `[data-scroll-reveal="curtain"] {\n  clip-path: inset(12% 0 0 0 round 18px);\n}`
    },
    {
      name: '7. Arrow Wipe Between Steps',
      route: '#/',
      selector: '.how-arrow',
      trigger: 'Wipes in via clip-path on scroll, then gently nudges horizontally.',
      code: `[data-scroll-reveal="arrow-draw"] { clip-path: inset(0 100% 0 0); }`
    },
    {
      name: '8. Garment Hanger Tilt Reveal',
      route: '#/',
      selector: '.featured-grid .garment-card',
      trigger: 'Cards enter tilted ±1.3deg from top center and settle upright.',
      code: `[data-scroll-reveal="hanger"] { transform: translateY(22px) rotate(-1.3deg); }`
    },
    {
      name: '9. Wishlist Heart Pop + Ring',
      route: '#/',
      selector: '.garment-card__fav',
      trigger: 'Fires on click via .is-saved class + ::after expanding ring.',
      code: `@keyframes heartPop { 40% { transform: scale(1.26); } }`
    },
    {
      name: '10. Editorial Sustainability Marquee',
      route: '#/',
      selector: '.editorial-ribbon',
      trigger: 'Continuous 34s linear loop that pauses on hover.',
      code: `.editorial-ribbon:hover .editorial-ribbon__track {\n  animation-play-state: paused;\n}`
    },
    {
      name: '11. About Portrait Parallax',
      route: '#/',
      selector: '.about-media',
      trigger: 'Scrubs --about-p (-1 to 1) as the About section crosses viewport center.',
      code: `transform: translateY(calc(var(--about-p, 0) * -18px));`
    },
    {
      name: '12. Botanical Leaf Celebration Burst',
      route: '#/donor/add',
      selector: '#submit-clothing-btn',
      trigger: 'UI.triggerLeafBurst() spawns 8 floating dots on Submit/Request/Complete.',
      code: `UI.triggerLeafBurst(submitBtn); // 8 radial CSS-animated dots`
    }
  ];

  const DEMO_SCRIPT = [
    {
      title: '1. Introduce the Landing Page',
      route: '#/',
      email: null,
      say: 'Show the editorial design, live counters, How It Works, and Featured Clothing (only approved & available items appear here).'
    },
    {
      title: '2. Donor Logs In & Submits Clothing',
      route: '#/donor/add',
      email: 'arush@revogue.demo',
      say: 'Demonstrate the Good-condition guard (selecting Fair disables Submit), pick a sample photo, submit, and watch it enter PENDING.'
    },
    {
      title: '3. Verify PENDING Isolation in Marketplace',
      route: '#/recipient/marketplace',
      email: 'maya@revogue.demo',
      say: 'Point out that the newly submitted item is NOT visible to recipients yet, and existing cards show Free · Good with zero donor contact info.'
    },
    {
      title: '4. Admin Reviews & Approves Listing',
      route: '#/admin/listings',
      email: 'admin@revogue.demo',
      say: 'Open the Pending listing, show the donor reference and photo, and click Approve so availability_status becomes AVAILABLE.'
    },
    {
      title: '5. Recipient Searches & Requests Item',
      route: '#/recipient/marketplace',
      email: 'maya@revogue.demo',
      say: 'Filter by category/size, open View & Request, choose Self Pickup, submit, and show that duplicate active requests are blocked.'
    },
    {
      title: '6. Admin Approves Request (Reserves Item)',
      route: '#/admin/requests',
      email: 'admin@revogue.demo',
      say: 'Approve Advika’s request. Explain that the garment immediately transitions to RESERVED to prevent double allocation.'
    },
    {
      title: '7. Admin Schedules & Completes Distribution',
      route: '#/admin/distributions',
      email: 'admin@revogue.demo',
      say: 'Click Create Distribution, advance to Mark In Progress, then Mark Completed to confirm the physical handover.'
    },
    {
      title: '8. Show Synchronized Donor & Recipient Timelines',
      route: '#/recipient/requests',
      email: 'maya@revogue.demo',
      say: 'Open Track Status to show Fulfilled / Handover Completed, then switch to Donor -> My Donations to show Distributed.'
    },
    {
      title: '9. Show Persistence & Reset Demo Data',
      route: '#/donor/dashboard',
      email: 'arush@revogue.demo',
      say: 'Explain that state persists in localStorage across reloads, and click Reset in the sidebar to restore the clean dataset.'
    },
    {
      title: '10. Explain the Node.js + PostgreSQL Backend',
      route: '#/',
      email: null,
      openUrl: '../nodejs/',
      say: 'Open /nodejs to show judges how USE_MOCK_API = false switches Revogue.API to Express + PostgreSQL with zero UI rewrites.'
    }
  ];

  global.RevogueTeacherData = {
    ELEMENTS,
    SCREEN_GUIDES,
    ANIMATIONS,
    DEMO_SCRIPT
  };
})(window);
