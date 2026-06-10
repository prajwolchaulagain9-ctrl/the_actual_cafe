import axios from 'axios';
import Cookies from 'js-cookie';

function normalizeBaseUrl(url: string): string {
  const trimmed = url.replace(/\/+$/, '');
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
}

function defaultApiUrl(): string {
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return '/api/v1';
  }
  return 'http://localhost:8000/api/v1';
}

function apiBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return '/api/v1';
  }
  return process.env.NEXT_PUBLIC_API_URL || defaultApiUrl();
}

const api = axios.create({
  baseURL: normalizeBaseUrl(apiBaseUrl()),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const csrfToken = Cookies.get('csrf_token');
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.data?.error && !error.response.data.detail) {
      error.response.data.detail = error.response.data.error;
    }

    const originalRequest = error.config;
    const requestUrl = String(originalRequest?.url || '');
    const isAuthRequest =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register-customer') ||
      requestUrl.includes('/auth/me') ||
      requestUrl.includes('/auth/refresh') ||
      requestUrl.includes('/auth/google');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRequest) {
      originalRequest._retry = true;
      try {
        await axios.post(
          `${api.defaults.baseURL}/auth/refresh`,
          {},
          { withCredentials: true }
        );
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed, user needs to re-login
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('session_expired'));
        }
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
