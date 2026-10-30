import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api'
});

// Intercept request to add Authorization header
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('isp_auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Intercept response for unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // If 401 and not already on login page, remove token
      if (!window.location.pathname.includes('/login')) {
        localStorage.removeItem('isp_auth_token');
        localStorage.removeItem('isp_auth_type');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);
