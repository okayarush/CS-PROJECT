/* ==========================================================================
   Revogue Demo Storage & Business-Rule Engine (localStorage)
   Clearly separated from backend integration (see js/api-client.js)
   ========================================================================== */

(function (global) {
  'use strict';

  const Revogue = (global.Revogue = global.Revogue || {});
  const { Config, SeedData } = Revogue;

  function loadState() {
    try {
      const raw = localStorage.getItem(Config.STORAGE_KEY);
      if (!raw) {
        const initial = SeedData.createSeedState();
        saveState(initial);
        return initial;
      }
      return JSON.parse(raw);
    } catch (err) {
      const fallback = SeedData.createSeedState();
      saveState(fallback);
      return fallback;
    }
  }

  function saveState(state) {
    localStorage.setItem(Config.STORAGE_KEY, JSON.stringify(state));
  }

  function getSession() {
    try {
      const raw = localStorage.getItem(Config.SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(user) {
    if (!user) {
      localStorage.removeItem(Config.SESSION_KEY);
      return;
    }
    const safeUser = {
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      role: user.role,
      recipient_type: user.recipient_type || null
    };
    localStorage.setItem(Config.SESSION_KEY, JSON.stringify(safeUser));
  }

  function readSavedIds(userId) {
    try {
      const raw = localStorage.getItem(Config.SAVED_KEY);
      const map = raw ? JSON.parse(raw) : {};
      return Array.isArray(map[userId || 'guest']) ? map[userId || 'guest'] : [];
    } catch (e) {
      return [];
    }
  }

  function writeSavedToggle(userId, clothId) {
    const key = userId || 'guest';
    let map = {};
    try {
      map = JSON.parse(localStorage.getItem(Config.SAVED_KEY) || '{}');
    } catch (e) {
      map = {};
    }
    const list = Array.isArray(map[key]) ? map[key] : [];
    const exists = list.includes(clothId);
    map[key] = exists ? list.filter((id) => id !== clothId) : [...list, clothId];
    localStorage.setItem(Config.SAVED_KEY, JSON.stringify(map));
    return !exists;
  }

  function nextId(prefix, existingIds) {
    let maxNum = 100;
    existingIds.forEach((id) => {
      const num = parseInt(String(id).replace(/\D/g, ''), 10);
      if (!Number.isNaN(num) && num >= maxNum) maxNum = num;
    });
    return `${prefix}${maxNum + 1}`;
  }

  function getAdminIdForUser(state, userId) {
    const admin = state.admins.find((a) => a.user_id === userId);
    return admin ? admin.admin_id : 'ADM-01';
  }

  /* Strip donor contact details for public/recipient responses */
  function sanitizeClothingForMarketplace(item) {
    return {
      cloth_id: item.cloth_id,
      title: item.title,
      category: item.category,
      size: item.size,
      fit: item.fit,
      condition: item.condition,
      description: item.description,
      image_url: item.image_url,
      approval_status: item.approval_status,
      availability_status: item.availability_status,
      created_at: item.created_at
    };
  }

  function requireRole(expectedRole) {
    const session = getSession();
    if (!session) throw new Error('Please log in to continue.');
    if (expectedRole && session.role !== expectedRole) {
      throw new Error(`This action is restricted to ${expectedRole.toLowerCase()} accounts.`);
    }
    return session;
  }

  const StorageService = {
    resetDemoData() {
      const fresh = SeedData.createSeedState();
      saveState(fresh);
      localStorage.removeItem(Config.SAVED_KEY);
      const current = getSession();
      if (current) {
        const matched = fresh.users.find((u) => u.user_id === current.user_id);
        setSession(matched || null);
      }
      return fresh;
    },

    getSession,
    setSession,

    login(email, password) {
      const state = loadState();
      const normalized = String(email || '').trim().toLowerCase();
      const user = state.users.find((u) => u.email.toLowerCase() === normalized);
      if (!user || user.password_hash !== password) {
        throw new Error('Invalid email or password.');
      }
      setSession(user);
      return getSession();
    },

    register(payload) {
      const state = loadState();
      const email = String(payload.email || '').trim().toLowerCase();
      if (!payload.name || !email || !payload.password || !payload.phone || !payload.address) {
        throw new Error('Please fill in all required registration fields.');
      }
      if (state.users.some((u) => u.email.toLowerCase() === email)) {
        throw new Error('An account with this email already exists.');
      }
      const role = payload.role === 'RECIPIENT' ? 'RECIPIENT' : 'DONOR';
      const newUser = {
        user_id: nextId('U', state.users.map((u) => u.user_id)),
        name: payload.name.trim(),
        email,
        password_hash: payload.password,
        phone: payload.phone.trim(),
        address: payload.address.trim(),
        role,
        recipient_type: role === 'RECIPIENT' ? (payload.recipient_type || 'INDIVIDUAL') : null,
        created_at: new Date().toISOString()
      };
      state.users.push(newUser);
      saveState(state);
      setSession(newUser);
      return getSession();
    },

    logout() {
      setSession(null);
    },

    updateProfile(updates) {
      const session = requireRole();
      const state = loadState();
      const user = state.users.find((u) => u.user_id === session.user_id);
      if (!user) throw new Error('Account not found.');
      if (updates.name) user.name = updates.name.trim();
      if (updates.phone) user.phone = updates.phone.trim();
      if (updates.address) user.address = updates.address.trim();
      if (user.role === 'RECIPIENT' && updates.recipient_type) {
        user.recipient_type = updates.recipient_type;
      }
      saveState(state);
      setSession(user);
      return getSession();
    },

    /* Public & Recipient Marketplace: strictly APPROVED + AVAILABLE, no donor PII */
    getMarketplaceClothing() {
      const state = loadState();
      return state.clothing
        .filter((c) => c.approval_status === 'APPROVED' && c.availability_status === 'AVAILABLE')
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map(sanitizeClothingForMarketplace);
    },

    getPublicStats() {
      const state = loadState();
      const approvedCount = state.clothing.filter((c) => c.approval_status === 'APPROVED').length;
      const fulfilledCount = state.distributions.filter((d) => d.status === 'COMPLETED').length;
      return {
        itemsDonated: 1240 + state.clothing.length,
        peopleHelped: 890 + fulfilledCount,
        wasteSavedTons: Number((3.1 + approvedCount * 0.02).toFixed(1))
      };
    },

    /* Donor: only own listings */
    getDonorListings() {
      const session = requireRole('DONOR');
      const state = loadState();
      return state.clothing
        .filter((c) => c.donor_user_id === session.user_id)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .map((item) => {
          const linkedReq = state.requests.find(
            (r) => r.cloth_id === item.cloth_id && ['PENDING', 'APPROVED', 'FULFILLED'].includes(r.status)
          );
          const linkedDist = linkedReq
            ? state.distributions.find((d) => d.request_id === linkedReq.request_id)
            : null;
          return {
            ...item,
            active_request_status: linkedReq ? linkedReq.status : null,
            distribution_status: linkedDist ? linkedDist.status : null,
            distribution_mode: linkedDist ? linkedDist.delivery_mode : null,
            distribution_date: linkedDist ? linkedDist.distribution_date : null
          };
        });
    },

    createClothingListing(payload) {
      const session = requireRole('DONOR');
      if (payload.condition !== 'GOOD') {
        throw new Error('Only clothing in GOOD condition can be submitted to Revogue.');
      }
      if (!payload.title || !payload.category || !payload.size || !payload.description || !payload.image_url) {
        throw new Error('Please complete all required fields and upload a garment photograph.');
      }
      const state = loadState();
      const item = {
        cloth_id: nextId('CL-', state.clothing.map((c) => c.cloth_id)),
        donor_user_id: session.user_id,
        title: payload.title.trim(),
        category: payload.category,
        size: payload.size,
        fit: payload.fit || 'Unisex',
        condition: 'GOOD',
        description: payload.description.trim(),
        image_url: payload.image_url,
        approval_status: 'PENDING',
        availability_status: 'UNAVAILABLE',
        reviewed_by_admin_id: null,
        reviewed_at: null,
        review_remarks: '',
        created_at: new Date().toISOString()
      };
      state.clothing.unshift(item);
      saveState(state);
      return item;
    },

    /* Recipient: Saved & Requests */
    getSavedIds() {
      const session = getSession();
      return readSavedIds(session ? session.user_id : 'guest');
    },

    toggleSaved(clothId) {
      const session = getSession();
      return writeSavedToggle(session ? session.user_id : 'guest', clothId);
    },

    getRecipientRequests() {
      const session = requireRole('RECIPIENT');
      const state = loadState();
      return state.requests
        .filter((r) => r.recipient_user_id === session.user_id)
        .sort((a, b) => new Date(b.request_date) - new Date(a.request_date))
        .map((req) => {
          const item = state.clothing.find((c) => c.cloth_id === req.cloth_id);
          const dist = state.distributions.find((d) => d.request_id === req.request_id) || null;
          return {
            ...req,
            clothing: item ? sanitizeClothingForMarketplace(item) : null,
            distribution: dist
          };
        });
    },

    createRequest(payload) {
      const session = requireRole('RECIPIENT');
      const state = loadState();
      const item = state.clothing.find((c) => c.cloth_id === payload.cloth_id);
      if (!item) throw new Error('Clothing item not found.');
      if (item.approval_status !== 'APPROVED' || item.availability_status !== 'AVAILABLE') {
        throw new Error('This garment is no longer available for requests.');
      }
      const duplicate = state.requests.find(
        (r) =>
          r.recipient_user_id === session.user_id &&
          r.cloth_id === payload.cloth_id &&
          ['PENDING', 'APPROVED'].includes(r.status)
      );
      if (duplicate) {
        throw new Error('You already have an active request for this garment.');
      }
      const req = {
        request_id: nextId('REQ-', state.requests.map((r) => r.request_id)),
        recipient_user_id: session.user_id,
        cloth_id: payload.cloth_id,
        request_date: new Date().toISOString(),
        status: 'PENDING',
        message: String(payload.message || '').trim(),
        distribution_preference: payload.distribution_preference === 'DELIVERY' ? 'DELIVERY' : 'PICKUP',
        reviewed_by_admin_id: null,
        reviewed_at: null,
        review_remarks: ''
      };
      state.requests.unshift(req);
      saveState(state);
      return req;
    },

    cancelRecipientRequest(requestId) {
      const session = requireRole('RECIPIENT');
      const state = loadState();
      const req = state.requests.find(
        (r) => r.request_id === requestId && r.recipient_user_id === session.user_id
      );
      if (!req) throw new Error('Request not found.');
      if (req.status !== 'PENDING') {
        throw new Error('Only pending requests can be cancelled directly.');
      }
      req.status = 'CANCELLED';
      req.review_remarks = 'Cancelled by recipient before review.';
      saveState(state);
      return req;
    },

    /* Admin Endpoints */
    getAdminOverview() {
      requireRole('ADMIN');
      const state = loadState();
      const enrichClothing = (c) => {
        const donor = state.users.find((u) => u.user_id === c.donor_user_id);
        return {
          ...c,
          donor_name: donor ? donor.name : 'Unknown Donor',
          donor_code: c.donor_user_id
        };
      };

      const enrichRequest = (r) => {
        const recipient = state.users.find((u) => u.user_id === r.recipient_user_id);
        const clothing = state.clothing.find((c) => c.cloth_id === r.cloth_id);
        const dist = state.distributions.find((d) => d.request_id === r.request_id) || null;
        return {
          ...r,
          recipient_name: recipient ? recipient.name : 'Unknown Recipient',
          recipient_type: recipient ? recipient.recipient_type : 'INDIVIDUAL',
          clothing: clothing || null,
          distribution: dist
        };
      };

      const enrichDist = (d) => {
        const req = state.requests.find((r) => r.request_id === d.request_id);
        const clothing = req ? state.clothing.find((c) => c.cloth_id === req.cloth_id) : null;
        const recipient = req ? state.users.find((u) => u.user_id === req.recipient_user_id) : null;
        return {
          ...d,
          request: req || null,
          clothing: clothing || null,
          recipient_name: recipient ? recipient.name : 'Unknown Recipient',
          recipient_address: recipient ? recipient.address : ''
        };
      };

      return {
        listings: state.clothing
          .slice()
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map(enrichClothing),
        requests: state.requests
          .slice()
          .sort((a, b) => new Date(b.request_date) - new Date(a.request_date))
          .map(enrichRequest),
        distributions: state.distributions
          .slice()
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
          .map(enrichDist),
        users: state.users.map((u) => ({
          user_id: u.user_id,
          name: u.name,
          email: u.email,
          role: u.role,
          recipient_type: u.recipient_type,
          created_at: u.created_at,
          listingsCount: state.clothing.filter((c) => c.donor_user_id === u.user_id).length,
          requestsCount: state.requests.filter((r) => r.recipient_user_id === u.user_id).length
        }))
      };
    },

    reviewClothing(clothId, decision, remarks) {
      const session = requireRole('ADMIN');
      const state = loadState();
      const item = state.clothing.find((c) => c.cloth_id === clothId);
      if (!item) throw new Error('Listing not found.');
      if (item.approval_status !== 'PENDING') {
        throw new Error('This listing has already been reviewed.');
      }
      const cleanRemarks = String(remarks || '').trim();
      if (decision === 'REJECTED' && !cleanRemarks) {
        throw new Error('Please provide a rejection remark so the donor knows why.');
      }
      item.approval_status = decision === 'APPROVED' ? 'APPROVED' : 'REJECTED';
      item.availability_status = decision === 'APPROVED' ? 'AVAILABLE' : 'UNAVAILABLE';
      item.reviewed_by_admin_id = getAdminIdForUser(state, session.user_id);
      item.reviewed_at = new Date().toISOString();
      item.review_remarks = cleanRemarks || 'Approved for marketplace listing.';
      saveState(state);
      return item;
    },

    reviewRequest(requestId, decision, remarks) {
      const session = requireRole('ADMIN');
      const state = loadState();
      const req = state.requests.find((r) => r.request_id === requestId);
      if (!req) throw new Error('Request not found.');
      if (req.status !== 'PENDING') {
        throw new Error('This request has already been reviewed.');
      }
      const item = state.clothing.find((c) => c.cloth_id === req.cloth_id);
      const cleanRemarks = String(remarks || '').trim();

      if (decision === 'APPROVED') {
        if (!item || item.approval_status !== 'APPROVED' || item.availability_status !== 'AVAILABLE') {
          throw new Error('Cannot approve: this garment is already reserved or distributed.');
        }
        req.status = 'APPROVED';
        item.availability_status = 'RESERVED';
      } else {
        if (!cleanRemarks) {
          throw new Error('Please add remarks explaining why the request is rejected.');
        }
        req.status = 'REJECTED';
      }

      req.reviewed_by_admin_id = getAdminIdForUser(state, session.user_id);
      req.reviewed_at = new Date().toISOString();
      req.review_remarks = cleanRemarks || 'Approved — ready for distribution scheduling.';
      saveState(state);
      return req;
    },

    createDistribution(payload) {
      const session = requireRole('ADMIN');
      const state = loadState();
      const req = state.requests.find((r) => r.request_id === payload.request_id);
      if (!req) throw new Error('Approved request not found.');
      if (req.status !== 'APPROVED') {
        throw new Error('Only approved requests can be scheduled for distribution.');
      }
      if (state.distributions.some((d) => d.request_id === req.request_id)) {
        throw new Error('A distribution record already exists for this request.');
      }
      if (!payload.distribution_date) {
        throw new Error('Please select a distribution date.');
      }

      const dist = {
        dist_id: nextId('DST-', state.distributions.map((d) => d.dist_id)),
        request_id: req.request_id,
        handled_by_admin_id: getAdminIdForUser(state, session.user_id),
        distribution_date: payload.distribution_date,
        quantity: 1,
        delivery_mode: payload.delivery_mode === 'DELIVERY' ? 'DELIVERY' : 'PICKUP',
        status: 'SCHEDULED',
        remarks: String(payload.remarks || '').trim() || 'Distribution scheduled.',
        created_at: new Date().toISOString(),
        completed_at: null
      };
      state.distributions.unshift(dist);
      saveState(state);
      return dist;
    },

    updateDistributionStatus(distId, newStatus, remarks) {
      requireRole('ADMIN');
      const state = loadState();
      const dist = state.distributions.find((d) => d.dist_id === distId);
      if (!dist) throw new Error('Distribution record not found.');
      const terminal = ['COMPLETED', 'FAILED', 'CANCELLED'];
      if (terminal.includes(dist.status)) {
        throw new Error('This distribution is already in a final state.');
      }

      const req = state.requests.find((r) => r.request_id === dist.request_id);
      const item = req ? state.clothing.find((c) => c.cloth_id === req.cloth_id) : null;

      dist.status = newStatus;
      if (remarks && String(remarks).trim()) {
        dist.remarks = String(remarks).trim();
      }

      if (newStatus === 'COMPLETED') {
        dist.completed_at = new Date().toISOString();
        if (req) req.status = 'FULFILLED';
        if (item) item.availability_status = 'DISTRIBUTED';
      } else if (newStatus === 'FAILED' || newStatus === 'CANCELLED') {
        if (req) req.status = 'CANCELLED';
        if (item && item.availability_status === 'RESERVED') {
          item.availability_status = 'AVAILABLE';
        }
      }

      saveState(state);
      return dist;
    }
  };

  Revogue.Storage = StorageService;
})(window);
