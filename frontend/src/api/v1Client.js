const API_BASE = import.meta?.env?.VITE_API_BASE_URL || "http://localhost:5000";

function getAuthToken() {
  try {
    return localStorage.getItem("gramya.token") || "";
  } catch {
    return "";
  }
}

async function requestV1(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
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

  listProducts: ({ page = 1, limit = 100 } = {}) => {
    const params = new URLSearchParams();
    params.set("page", String(page));
    params.set("limit", String(limit));
    return requestV1(`/api/v1/products?${params.toString()}`);
  },
};
