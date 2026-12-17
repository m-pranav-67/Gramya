const API_BASE = import.meta?.env?.VITE_API_BASE_URL || (import.meta?.env?.PROD ? "" : "http://localhost:5000");

async function requestV1(path, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      credentials: "include",
      headers,
    });
  } catch {
    throw new Error(`Unable to reach the backend server at ${API_BASE}. Please ensure the backend is running.`);
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Non-JSON response
  }

  if (!res.ok || (data && data.success === false)) {
    const message = data?.message || `Request failed with status ${res.status}`;
    const error = new Error(message);
    error.status = res.status;
    throw error;
  }

  return data?.data ?? data;
}

export const v1Api = {
  login: ({ email, password }) =>
    requestV1("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: ({ name, email, password, role }) =>
    requestV1("/api/v1/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password, role }),
    }),

  getCurrentUser: () => requestV1("/api/v1/auth/me"),

  logout: () =>
    requestV1("/api/v1/auth/logout", {
      method: "POST",
    }),
  changePassword: (payload) =>
    requestV1("/api/v1/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  createManagedUser: (payload) =>
    requestV1("/api/v1/auth/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listOrders: ({ page = 1, limit = 20, status } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    if (status && status !== "All statuses") {
      params.set("status", status);
    }
    return requestV1(`/api/v1/orders?${params.toString()}`);
  },

  createOrder: (payload) =>
    requestV1("/api/v1/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  approveOrderAllocation: (id, payload = {}) =>
    requestV1(`/api/v1/orders/${id}/approve-allocation`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listProducts: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/products?${params.toString()}`);
  },

  createProduct: (payload) =>
    requestV1("/api/v1/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProduct: (id, payload) =>
    requestV1(`/api/v1/products/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listArtisans: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/artisans?${params.toString()}`);
  },

  createArtisan: (payload) =>
    requestV1("/api/v1/artisans", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateArtisan: (id, payload) =>
    requestV1(`/api/v1/artisans/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listClusters: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/clusters?${params.toString()}`);
  },

  createCluster: (payload) =>
    requestV1("/api/v1/clusters", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateCluster: (id, payload) =>
    requestV1(`/api/v1/clusters/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listInventory: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/inventory?${params.toString()}`);
  },

  createInventory: (payload) =>
    requestV1("/api/v1/inventory", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateInventory: (id, payload) =>
    requestV1(`/api/v1/inventory/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listProcurement: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/procurement?${params.toString()}`);
  },

  createProcurement: (payload) =>
    requestV1("/api/v1/procurement", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateProcurement: (id, payload) =>
    requestV1(`/api/v1/procurement/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  approveProcurement: (id) =>
    requestV1(`/api/v1/procurement/${id}/approve`, { method: "POST" }),

  rejectProcurement: (id, payload = {}) =>
    requestV1(`/api/v1/procurement/${id}/reject`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  confirmProcurement: (id) =>
    requestV1(`/api/v1/procurement/${id}/confirm`, { method: "POST" }),

  receiveProcurement: (id, payload = {}) =>
    requestV1(`/api/v1/procurement/${id}/receive`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listProduction: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/production?${params.toString()}`);
  },

  createProduction: (payload) =>
    requestV1("/api/v1/production", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  approveProduction: (id) =>
    requestV1(`/api/v1/production/${id}/approve`, { method: "POST" }),

  rejectProduction: (id, payload = {}) =>
    requestV1(`/api/v1/production/${id}/reject`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  recordProductionProgress: (id, payload) =>
    requestV1(`/api/v1/production/${id}/progress`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listBom: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/bom?${params.toString()}`);
  },

  createBom: (payload) =>
    requestV1("/api/v1/bom", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateBom: (id, payload) =>
    requestV1(`/api/v1/bom/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listQuality: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/quality?${params.toString()}`);
  },

  createQuality: (payload) =>
    requestV1("/api/v1/quality", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listBatches: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/batches?${params.toString()}`);
  },
  createBatch: (payload) =>
    requestV1("/api/v1/batches", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  queryVoiceAgent: (payload) =>
    requestV1("/api/v1/voice-agent/query", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  queryVoiceAudio: (payload) =>
    requestV1("/api/v1/voice-agent/audio", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  synthesizeVoiceTts: (payload) =>
    requestV1("/api/v1/voice-agent/tts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getPublicArtisanReviewInfo: (token) =>
    requestV1(`/api/v1/reviews/public/${encodeURIComponent(token)}`),
  submitPublicReview: (token, payload) =>
    requestV1(`/api/v1/reviews/public/${encodeURIComponent(token)}`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getMyReviews: () => requestV1("/api/v1/reviews/my"),
  getClusterReviews: () => requestV1("/api/v1/reviews/cluster"),
  getWhatsappRecipients: () => requestV1("/api/v1/whatsapp/recipients"),
  getWhatsappTemplates: () => requestV1("/api/v1/whatsapp/templates"),
  translateTexts: (payload) =>
    requestV1("/api/v1/translate", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateVoiceLanguage: (language) =>
    requestV1("/api/v1/voice-agent/language", {
      method: "PATCH",
      body: JSON.stringify({ language }),
    }),

  listAttendance: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/attendance?${params.toString()}`);
  },

  createAttendance: (payload) =>
    requestV1("/api/v1/attendance", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateAttendance: (id, payload) =>
    requestV1(`/api/v1/attendance/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  listEarnings: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/earnings?${params.toString()}`);
  },

  approveEarning: (id) =>
    requestV1(`/api/v1/earnings/${id}/approve`, { method: "POST" }),

  rejectEarning: (id, payload = {}) =>
    requestV1(`/api/v1/earnings/${id}/reject`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  markEarningPaid: (id, payload = {}) =>
    requestV1(`/api/v1/earnings/${id}/mark-paid`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listDispatch: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/dispatch?${params.toString()}`);
  },

  createDispatch: (payload) =>
    requestV1("/api/v1/dispatch", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateDispatchStatus: (id, payload) =>
    requestV1(`/api/v1/dispatch/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};
