import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 20_000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const RETRYABLE_METHODS = new Set(['get', 'head', 'options']);
const RETRY_DELAYS_MS = [350, 900];

api.interceptors.response.use(
  (r) => r,
  async (err) => {
    const config = err.config;
    const status = err.response?.status;
    const method = String(config?.method || 'get').toLowerCase();
    const transientFailure = !err.response || status === 408 || status === 429 || status >= 500;
    const retryCount = Number(config?.__safeRetryCount || 0);

    // Mobile connections briefly change towers/transports. Retry read-only
    // requests only; payment/auth mutations are deliberately never replayed.
    if (config && RETRYABLE_METHODS.has(method) && transientFailure && retryCount < RETRY_DELAYS_MS.length) {
      config.__safeRetryCount = retryCount + 1;
      await new Promise((resolve) => window.setTimeout(resolve, RETRY_DELAYS_MS[retryCount]));
      return api(config);
    }

    const url = err.config?.url || '';
    const prerequisiteCode = err.response?.data?.code;
    if (status === 403 && prerequisiteCode === 'LMS_SUBSCRIPTION_REQUIRED') {
      window.dispatchEvent(new Event('lms:access-changed'));
    }

    if (status === 428 && ['PROFILE_INCOMPLETE', 'WHATSAPP_VERIFICATION_REQUIRED'].includes(prerequisiteCode)) {
      window.dispatchEvent(new CustomEvent('student:onboarding-required', {
        detail: { code: prerequisiteCode },
      }));
    }

    // Only force logout if the token-verification endpoint (/auth/me) returns 401
    // or if the session has expired / logged out from another device.
    const isAuthEndpoint = url.includes('/auth/me') || url.includes('/auth/verify');
    const isSessionExpired = err.response?.data?.message?.includes('Session has expired') || 
                            err.response?.data?.message?.includes('logged out from another device');

    if (status === 401 && (isAuthEndpoint || isSessionExpired) && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.dispatchEvent(new Event('auth:logout'));
      
      // Redirect to login with session expired reason if not already on the login page
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login?reason=session_expired';
      }
    }

    const msg = err.response?.data?.message || err.message;
    const e = new Error(err.code === 'ECONNABORTED' ? 'The server took too long to respond. Please retry.' : msg);
    e.response = err.response;
    e.status = status;
    e.code = err.code;
    e.config = err.config;
    return Promise.reject(e);
  }
);

export default api;
