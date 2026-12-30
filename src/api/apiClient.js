import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

// ---------------------------------------------------------------------------
// Token storage helpers
// ---------------------------------------------------------------------------
export const tokenStorage = {
  getAccessToken: () => localStorage.getItem('access_token'),
  getRefreshToken: () => localStorage.getItem('refresh_token'),
  setTokens: (accessToken, refreshToken) => {
    localStorage.setItem('access_token', accessToken);
    if (refreshToken) localStorage.setItem('refresh_token', refreshToken);
  },
  clearTokens: () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
  },
};

// ---------------------------------------------------------------------------
// Axios instance
// ---------------------------------------------------------------------------
export const apiClient = axios.create({
  baseURL: `${BASE_URL}/api/v1`,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: false,
});

// ---------------------------------------------------------------------------
// Request interceptor — attach Bearer token
// ---------------------------------------------------------------------------
apiClient.interceptors.request.use((config) => {
  const token = tokenStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const PUBLIC_PATHS = ['/', '/login', '/register', '/forgot-password', '/reset-password', '/verify'];

function isOnPublicPath() {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname || '/';
  return PUBLIC_PATHS.some((p) => (p === '/' ? path === '/' : path === p || path.startsWith(`${p}/`)));
}

function redirectToLoginIfNeeded() {
  if (typeof window === 'undefined') return;
  if (!isOnPublicPath()) {
    window.location.href = '/login';
  }
}

// ---------------------------------------------------------------------------
// Response interceptor — silent refresh on 401, force logout on replay
// ---------------------------------------------------------------------------
let isRefreshing = false;
let pendingQueue = [];

const processQueue = (error, token = null) => {
  pendingQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  pendingQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Replay-attack detected — force full logout immediately
    if (error.response?.status === 403 && error.response?.data?.code === 'AUTH_REPLAY_DETECTED') {
      tokenStorage.clearTokens();
      redirectToLoginIfNeeded();
      return Promise.reject(error);
    }

    // Silent refresh on 401 (only once per request)
    if (error.response?.status === 401 && !originalRequest._retry) {
      const accessToken = tokenStorage.getAccessToken();
      
      // If we are using a mock token, do not attempt to refresh or logout
      // Let the component handle the mock data display instead.
      if (import.meta.env.DEV && accessToken && accessToken.startsWith('mock-')) {
        return Promise.reject(error);
      }

      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        tokenStorage.clearTokens();
        redirectToLoginIfNeeded();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return apiClient(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post(`${BASE_URL}/api/v1/auth/refresh`, {
          refresh_token: refreshToken,
        });

        const { access_token, refresh_token: new_refresh_token } = data.data;
        tokenStorage.setTokens(access_token, new_refresh_token);
        processQueue(null, access_token);

        originalRequest.headers.Authorization = `Bearer ${access_token}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Only a refusal ends the session, not a server or network failure
        if ([400, 401, 403].includes(refreshError.response?.status)) {
          tokenStorage.clearTokens();
          redirectToLoginIfNeeded();
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
