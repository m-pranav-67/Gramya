const API_BASE = import.meta?.env?.VITE_API_BASE_URL || 'http://localhost:5000';

async function requestJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      'x-user-id': options.userId || 'manager-1',
      'x-user-role': options.role || 'MANAGER',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || `API error: ${res.status}`);
  }
  return data.data;
}

export const kalai360Api = {
  // Prompt 1
  calculateBom: (payload) =>
    requestJson('/api/ai/calculate-bom', { method: 'POST', body: JSON.stringify(payload) }),
  calculateCost: (payload) =>
    requestJson('/api/ai/calculate-cost', { method: 'POST', body: JSON.stringify(payload) }),
  analyzeFeasibility: (payload) =>
    requestJson('/api/ai/analyze-feasibility', { method: 'POST', body: JSON.stringify(payload) }),

  // Prompt 2
  allocateProduction: (payload) =>
    requestJson('/api/optimization/allocate', { method: 'POST', body: JSON.stringify(payload) }),
  generateSchedule: (payload) =>
    requestJson('/api/optimization/schedule', { method: 'POST', body: JSON.stringify(payload) }),
  comparePlans: (payload) =>
    requestJson('/api/optimization/compare-plans', { method: 'POST', body: JSON.stringify(payload) }),

  // Prompt 3
  queryCopilot: (question, context = {}, history = []) =>
    requestJson('/api/ai/copilot/query', {
      method: 'POST',
      body: JSON.stringify({ question, context, history }),
    }),
  getDelayRisks: () => requestJson('/api/ai/delay-risks', { method: 'GET' }),
  analyzeDelayRisk: (payload) =>
    requestJson('/api/ai/analyze-delay-risk', { method: 'POST', body: JSON.stringify(payload) }),
  getRecommendations: (orderId) =>
    requestJson(`/api/ai/recommendations${orderId ? `?orderId=${orderId}` : ''}`, {
      method: 'GET',
    }),
  approveRecommendation: (id, decision = 'APPROVED') =>
    requestJson(`/api/ai/recommendations/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    }),
};
