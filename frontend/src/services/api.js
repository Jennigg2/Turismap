const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value));
    }
  }
  const qs = searchParams.toString();
  return qs ? `?${qs}` : '';
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {};
  const options = { method, headers };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = data.error || data.message || `Error HTTP ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  getHealth: () => request('/health'),

  // Ciudades, mapa y anfitriones
  getCities: () => request('/api/cities'),
  compareCities: (slugs = []) =>
    request(`/api/cities/compare${slugs.length ? `?slugs=${encodeURIComponent(slugs.join(','))}` : ''}`),
  getCity: (slug) => request(`/api/cities/${encodeURIComponent(slug)}`),
  getCityGeoJson: (slug) => request(`/api/cities/${encodeURIComponent(slug)}/geojson`),
  getCityNeighbourhoods: (slug, params = {}) =>
    request(`/api/cities/${encodeURIComponent(slug)}/neighbourhoods${buildQuery(params)}`),
  getCityHosts: (slug, params = {}) =>
    request(`/api/cities/${encodeURIComponent(slug)}/hosts${buildQuery(params)}`),

  // Barrios, evolución, calculadora y comentarios
  getNeighbourhood: (id) => request(`/api/neighbourhoods/${encodeURIComponent(id)}`),
  getNeighbourhoodSnapshots: (id) =>
    request(`/api/neighbourhoods/${encodeURIComponent(id)}/snapshots`),
  getCalculator: (id, params = {}) =>
    request(`/api/neighbourhoods/${encodeURIComponent(id)}/calculator${buildQuery(params)}`),
  getComments: (id) => request(`/api/neighbourhoods/${encodeURIComponent(id)}/comments`),
  createComment: (id, payload, token) =>
    request(`/api/neighbourhoods/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: payload,
      token,
    }),
  updateComment: (commentId, payload, token) =>
    request(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
  deleteComment: (commentId, token) =>
    request(`/api/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
      token,
    }),

  // Autenticación y favoritos
  register: (payload) =>
    request('/api/users', { method: 'POST', body: payload }),
  signin: (payload) =>
    request('/api/users/signin', { method: 'POST', body: payload }),
  getMe: (token) => request('/api/users/secure', { token }),
  getFavorites: (token) => request('/api/users/favorites', { token }),
  addFavorite: (neighbourhoodId, token) =>
    request(`/api/users/favorites/${encodeURIComponent(neighbourhoodId)}`, {
      method: 'POST',
      token,
    }),
  removeFavorite: (neighbourhoodId, token) =>
    request(`/api/users/favorites/${encodeURIComponent(neighbourhoodId)}`, {
      method: 'DELETE',
      token,
    }),
};