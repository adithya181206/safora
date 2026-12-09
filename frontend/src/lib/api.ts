import axios from 'axios';
import { signOut } from 'firebase/auth';
import { firebaseAuth } from './firebase';

const api = axios.create({
  baseURL: '/',
  withCredentials: true,
  timeout: 15000,
});

// Attach current Firebase ID token on every request
api.interceptors.request.use(async (config) => {
  const user = firebaseAuth?.currentUser;
  if (user) {
    const token = await user.getIdToken();
    config.headers = config.headers ?? {};
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  return config;
});

// On 401, force-refresh Firebase ID token once and retry
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/api/auth/sync')
    ) {
      originalRequest._retry = true;
      const user = firebaseAuth?.currentUser;
      if (user) {
        try {
          const freshToken = await user.getIdToken(true);
          originalRequest.headers = originalRequest.headers ?? {};
          originalRequest.headers['Authorization'] = `Bearer ${freshToken}`;
          return api(originalRequest);
        } catch {
          await signOut(firebaseAuth!);
        }
      }
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
