/* ==========================================================================
   Revogue Configuration & Domain Constants
   ========================================================================== */

(function (global) {
  'use strict';

  const Revogue = (global.Revogue = global.Revogue || {});

  /*
   * Live mode is on when either:
   *  - the Node.js server serves this page (js/backend-flag.js sets REVOGUE_BACKEND), or
   *  - /backendsetup saved a backend URL in this browser (e.g. app on Live Server :5500,
   *    API on :3000).
   * Otherwise Revogue runs in demo mode on localStorage.
   */
  const BACKEND_URL_KEY = 'revogue_backend_url';
  let savedBackendUrl = null;
  try {
    savedBackendUrl = global.localStorage.getItem(BACKEND_URL_KEY);
  } catch (e) {
    savedBackendUrl = null;
  }
  const servedByBackend = Boolean(global.REVOGUE_BACKEND);

  Revogue.Config = {
    APP_NAME: 'Revogue',
    USE_MOCK_API: !(servedByBackend || savedBackendUrl),
    API_BASE_URL: !servedByBackend && savedBackendUrl ? `${savedBackendUrl.replace(/\/+$/, '')}/api` : '/api',
    BACKEND_URL_KEY,
    SERVED_BY_BACKEND: servedByBackend,
    STORAGE_KEY: 'revogue_frontend_state_v2',
    SESSION_KEY: 'revogue_frontend_session_v2',
    SAVED_KEY: 'revogue_frontend_saved_v2',

    CATEGORIES: [
      'Outerwear',
      'Knitwear',
      'Tops',
      'Bottoms',
      'Dresses & Ethnic',
      'Others'
    ],

    SIZES: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free Size'],

    FITS: ['Unisex', 'Women', 'Men', 'Kids'],

    CONDITIONS: [
      { value: 'GOOD', label: 'Good — Clean, wearable, no tears or major stains', accepted: true },
      { value: 'FAIR', label: 'Fair — Minor visible wear or fading', accepted: false },
      { value: 'DAMAGED', label: 'Damaged — Torn, stained, or missing fasteners', accepted: false }
    ],

    DELIVERY_MODES: [
      { value: 'PICKUP', label: 'Self Pickup (Revogue Hub)' },
      { value: 'DELIVERY', label: 'Doorstep Delivery' }
    ],

    ROLES: {
      DONOR: 'DONOR',
      RECIPIENT: 'RECIPIENT',
      ADMIN: 'ADMIN'
    },

    SAMPLE_GARMENTS: [
      { label: 'Olive Jacket', url: 'assets/images/item-denim-jacket.jpg' },
      { label: 'Oatmeal Sweater', url: 'assets/images/item-knit-sweater.jpg' },
      { label: 'Terracotta Hoodie', url: 'assets/images/item-terracotta-hoodie.jpg' },
      { label: 'Indigo Overshirt', url: 'assets/images/item-denim-shirt.jpg' },
      { label: 'Linen Trousers', url: 'assets/images/item-linen-trousers.jpg' },
      { label: 'Sage Overshirt', url: 'assets/images/item-sage-overshirt.jpg' }
    ],

    STATUS_LABELS: {
      PENDING: 'Pending',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      AVAILABLE: 'Available',
      UNAVAILABLE: 'Unavailable',
      RESERVED: 'Reserved',
      DISTRIBUTED: 'Distributed',
      FULFILLED: 'Fulfilled',
      CANCELLED: 'Cancelled',
      SCHEDULED: 'Scheduled',
      IN_PROGRESS: 'In Progress',
      COMPLETED: 'Completed',
      FAILED: 'Failed'
    }
  };
})(window);
