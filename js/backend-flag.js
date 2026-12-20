/* Decides whether Revogue talks to the Node.js API (live mode) or keeps demo data in this browser.
   - Deployed site (e.g. revogue.vercel.app): the API runs on the same domain, so always live.
   - Local Live Server (localhost / 127.0.0.1): demo mode unless /backendsetup turns live mode on.
   - Served by `npm start`: the server replaces this file with `window.REVOGUE_BACKEND = true;`. */
(function () {
  var host = window.location.hostname;
  var isLocal = window.location.protocol === 'file:' || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(host);
  if (!isLocal) window.REVOGUE_BACKEND = true;
})();
