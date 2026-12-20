/* ==========================================================================
   Revogue API Client Facade
   Separates Demo localStorage mode (USE_MOCK_API = true) from REST API calls
   ========================================================================== */

(function (global) {
  'use strict';

  const Revogue = (global.Revogue = global.Revogue || {});
  const { Config, Storage } = Revogue;

  /* When the API is on another origin (Live Server + :3000), uploaded photo paths such as
     'uploads/garments/x.jpg' must point at the API server, not the page's own server. */
  const API_ORIGIN = /^https?:\/\//.test(Config.API_BASE_URL) ? new URL(Config.API_BASE_URL).origin : '';
  function absolutizeUploads(value) {
    if (!API_ORIGIN || !value || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(absolutizeUploads);
    Object.keys(value).forEach((key) => {
      const v = value[key];
      if (key === 'image_url' && typeof v === 'string' && v.startsWith('uploads/')) {
        value[key] = `${API_ORIGIN}/${v}`;
      } else if (v && typeof v === 'object') {
        absolutizeUploads(v);
      }
    });
    return value;
  }

  async function requestJson(path, options) {
    let res;
    try {
      res = await fetch(`${Config.API_BASE_URL}${path}`, {
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include', // send the login cookie, also to a backend on another port
        ...options
      });
    } catch (err) {
      throw new Error('Cannot reach the Revogue server. Is it running? See /backendsetup for help.');
    }
    const data = absolutizeUploads(await res.json().catch(() => ({})));
    // Server says the login cookie is missing or expired: drop the stale local session.
    if (res.status === 401) Storage.setSession(null);
    if (!res.ok) throw new Error(data.message || 'Server request failed.');
    return data;
  }

  /* Live mode: the server returns the user; keep it as the local session the views read. */
  async function withSession(promise) {
    const user = await promise;
    if (!Config.USE_MOCK_API) Storage.setSession(user);
    return Storage.getSession();
  }

  function mockCall(fn) {
    return new Promise((resolve, reject) => {
      try {
        resolve(fn());
      } catch (err) {
        reject(err);
      }
    });
  }

  function dispatch(mockFn, path, options) {
    return Config.USE_MOCK_API ? mockCall(mockFn) : requestJson(path, options);
  }

  function jsonBody(method, body) {
    return { method, body: JSON.stringify(body) };
  }

  Revogue.API = {
    isDemoMode: () => Boolean(Config.USE_MOCK_API),

    auth: {
      getSession: () => Storage.getSession(),
      login: (email, password) =>
        withSession(
          dispatch(() => Storage.login(email, password), '/auth/login', jsonBody('POST', { email, password }))
        ),
      register: (payload) =>
        withSession(dispatch(() => Storage.register(payload), '/auth/register', jsonBody('POST', payload))),
      logout: () =>
        dispatch(() => Storage.logout(), '/auth/logout', { method: 'POST' })
          .catch(() => {}) // always log out locally, even if the server can't be reached
          .then(() => Storage.setSession(null)),
      updateProfile: (updates) =>
        withSession(dispatch(() => Storage.updateProfile(updates), '/auth/profile', jsonBody('PATCH', updates)))
    },

    clothing: {
      getMarketplace: () =>
        dispatch(() => Storage.getMarketplaceClothing(), '/clothing'),
      getDonorListings: () =>
        dispatch(() => Storage.getDonorListings(), '/donor/clothing'),
      createListing: (payload) =>
        dispatch(() => Storage.createClothingListing(payload), '/clothing', jsonBody('POST', payload)),
      reviewListing: (clothId, decision, remarks) =>
        dispatch(
          () => Storage.reviewClothing(clothId, decision, remarks),
          `/clothing/${clothId}/review`,
          jsonBody('PATCH', { decision, remarks })
        ),
      getSavedIds: () => Storage.getSavedIds(),
      toggleSaved: (clothId) => Storage.toggleSaved(clothId)
    },

    requests: {
      getMine: () =>
        dispatch(() => Storage.getRecipientRequests(), '/recipient/requests'),
      create: (payload) =>
        dispatch(() => Storage.createRequest(payload), '/requests', jsonBody('POST', payload)),
      cancel: (requestId) =>
        dispatch(() => Storage.cancelRecipientRequest(requestId), `/requests/${requestId}/cancel`, { method: 'PATCH' }),
      review: (requestId, decision, remarks) =>
        dispatch(
          () => Storage.reviewRequest(requestId, decision, remarks),
          `/requests/${requestId}/review`,
          jsonBody('PATCH', { decision, remarks })
        )
    },

    distributions: {
      create: (payload) =>
        dispatch(() => Storage.createDistribution(payload), '/distributions', jsonBody('POST', payload)),
      updateStatus: (distId, status, remarks) =>
        dispatch(
          () => Storage.updateDistributionStatus(distId, status, remarks),
          `/distributions/${distId}/status`,
          jsonBody('PATCH', { status, remarks })
        )
    },

    admin: {
      getOverview: () => dispatch(() => Storage.getAdminOverview(), '/admin/overview')
    },

    stats: {
      getPublic: () => dispatch(() => Storage.getPublicStats(), '/stats/public')
    },

    resetDemoData: () => dispatch(() => Storage.resetDemoData(), '/admin/reset', { method: 'POST' })
  };
})(window);
