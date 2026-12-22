import axios from 'axios';

// In dev the Vite proxy forwards /api to the backend. In production set VITE_API_URL
// (e.g. https://libflow-api.onrender.com/api) in the hosting provider's env settings
// and REBUILD the frontend, because Vite bakes these values in at build time.
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
});

const clearAuth = () => {
  localStorage.removeItem('lf_token');
  localStorage.removeItem('lf_user');
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('lf_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use((response) => response, (error) => {
  if (error.response?.status === 401 && localStorage.getItem('lf_token')) {
    clearAuth();
    if (!['/login', '/register'].includes(location.pathname)) location.assign('/login');
  }
  return Promise.reject(error);
});

export const errMsg = (error) => error.response?.data?.message || 'Could not reach the server. Is the backend running?';
