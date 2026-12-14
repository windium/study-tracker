// The single place that talks to the API. Every URL is relative (/api/...):
// no host name, no port. Vite (development) or nginx (production) forwards it.
const API_PREFIX = '/api';

export async function request(path, { method = 'GET', body, signal } = {}) {
  const options = { method, signal, headers: { Accept: 'application/json' } };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  const response = await fetch(`${API_PREFIX}${path}`, options);

  // 204 No Content (DELETE) has no body
  if (response.status === 204) return null;

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    // Carry the server's own message (error.message) to the UI
    const error = new Error(data?.error?.message ?? `Request failed with status ${response.status}`);
    error.status = response.status;
    error.details = data?.error?.details ?? [];
    throw error;
  }

  return data;
}

export function toQueryString(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}
