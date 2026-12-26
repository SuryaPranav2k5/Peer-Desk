const API_BASE = import.meta.env.VITE_API_URL || '/api';

export function getToken() {
  return localStorage.getItem('peerdesk_token');
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('peerdesk_token', token);
  } else {
    localStorage.removeItem('peerdesk_token');
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detailText = Array.isArray(data.details)
      ? data.details.map((d) => d.message).join(', ')
      : '';
    const message = detailText ? `${data.error}: ${detailText}` : data.error || 'Request failed';
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }

  return data;
}

export const api = {
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  me: () => request('/auth/me'),

  getPods: (scope = 'mine') => request(`/pods?scope=${encodeURIComponent(scope)}`),
  createPod: (payload) => request('/pods', { method: 'POST', body: JSON.stringify(payload) }),
  getPod: (id) => request(`/pods/${id}`),
  joinPod: (id, inviteCode) =>
    request(`/pods/${id}/join`, { method: 'POST', body: JSON.stringify({ inviteCode }) }),
  joinPodByCode: (inviteCode) =>
    request('/pods/join-by-code', { method: 'POST', body: JSON.stringify({ inviteCode }) }),
  acceptJoinRequest: (podId, userId) =>
    request(`/pods/${podId}/requests/${userId}/accept`, { method: 'POST' }),
  rejectJoinRequest: (podId, userId) =>
    request(`/pods/${podId}/requests/${userId}/reject`, { method: 'POST' }),
  leavePod: (id) => request(`/pods/${id}/leave`, { method: 'POST' }),
  rotateInvite: (id) => request(`/pods/${id}/rotate-invite`, { method: 'POST' }),
  deletePod: (id) => request(`/pods/${id}`, { method: 'DELETE' }),

  getResources: ({ podId, q, tag } = {}) => {
    const params = new URLSearchParams();
    if (podId) params.set('podId', podId);
    if (q) params.set('q', q);
    if (tag) params.set('tag', tag);
    return request(`/resources?${params.toString()}`);
  },
  createResource: (payload) =>
    request('/resources', { method: 'POST', body: JSON.stringify(payload) }),
  getResource: (id) => request(`/resources/${id}`),
  updateResource: (id, payload) =>
    request(`/resources/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteResource: (id) => request(`/resources/${id}`, { method: 'DELETE' }),

  getComments: (resourceId) => request(`/resources/${resourceId}/comments`),
  addComment: (resourceId, text) =>
    request(`/resources/${resourceId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  deleteComment: (resourceId, commentId) =>
    request(`/resources/${resourceId}/comments/${commentId}`, { method: 'DELETE' }),

  getPodAnalytics: (podId) => request(`/analytics/pod/${podId}`),
};
