import axios from 'axios';
import Cookies from 'js-cookie';

function normalizeBaseUrl(url: string): string {
  const trimmed = url.replace(/\/+$/, '');
  return trimmed.endsWith('/api/v1') ? trimmed : `${trimmed}/api/v1`;
}

function shouldAttachCsrf(method?: string): boolean {
  return Boolean(method && !['get', 'head', 'options'].includes(method.toLowerCase()));
}

function getActiveBranchId(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('swadlink-active-branch');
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
    if (csrfToken && shouldAttachCsrf(config.method)) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
    const branchId = getActiveBranchId();
    if (branchId) {
      config.headers['X-Branch-Id'] = branchId;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let refreshPromise: Promise<void> | null = null;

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
      requestUrl.includes('/auth/google') ||
      requestUrl.includes('/auth/logout') ||
      requestUrl.includes('/customers/me/') ||
      requestUrl.includes('/scans/');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRequest) {
      originalRequest._retry = true;

      // Queue concurrent refresh requests so only one is in-flight at a time
      if (!refreshPromise) {
        refreshPromise = axios.post(
          `${api.defaults.baseURL}/auth/refresh`,
          {},
          { withCredentials: true }
        ).then(() => {
          refreshPromise = null;
        }).catch((refreshError) => {
          refreshPromise = null;
          throw refreshError;
        });
      }

      try {
        await refreshPromise;
        const csrfToken = Cookies.get('csrf_token');
        if (csrfToken && shouldAttachCsrf(originalRequest.method)) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers['X-CSRF-Token'] = csrfToken;
        }
        const branchId = getActiveBranchId();
        if (branchId) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers['X-Branch-Id'] = branchId;
        }
        return api(originalRequest);
      } catch (refreshError) {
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
