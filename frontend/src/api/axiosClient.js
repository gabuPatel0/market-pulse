import axios from 'axios';

const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const apiBaseUrl = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

const axiosClient = axios.create({
  baseURL: apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

const AUTH_CREDENTIAL_ROUTES = ['/auth/login', '/auth/change-password'];

axiosClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status || 0;
    const url = error.config?.url || '';
    const isCredentialCheck = AUTH_CREDENTIAL_ROUTES.some((route) => url.includes(route));

    if (status === 401 && !isCredentialCheck && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      window.dispatchEvent(new CustomEvent('mp:unauthorized'));
    }

    const normalized = {
      status,
      message: error.response?.data?.message || error.message || 'Request failed',
      errors: error.response?.data?.errors || [],
    };
    return Promise.reject(normalized);
  }
);

export default axiosClient;
