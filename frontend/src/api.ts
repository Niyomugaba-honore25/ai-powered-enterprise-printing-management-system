import axios from 'axios';

const API_BASE_URL =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL || '').trim() || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const raw = localStorage.getItem('print_audit_auth');
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { token?: string };
      if (parsed?.token) {
        config.headers = config.headers ?? {};
        config.headers.Authorization = `Bearer ${parsed.token}`;
      }
    } catch {
      // Ignore invalid stored auth payload.
    }
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err?.response?.status;
    const url = String(err?.config?.url ?? '');
    const isLoginRequest = url.includes('/auth/login');
    if (status === 401 && !isLoginRequest) {
      localStorage.removeItem('print_audit_auth');
      window.dispatchEvent(new Event('auth-expired'));
    }
    return Promise.reject(err);
  }
);

export const formatRwf = (value: number | string | undefined | null) => {
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat('en-RW', { maximumFractionDigits: 0 }).format(safe) + ' RWF';
};

export default api;
