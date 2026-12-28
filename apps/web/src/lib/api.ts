import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api'
});

// Intercept request to add Authorization header (Staff vs Customer aware)
api.interceptors.request.use((config) => {
  const isPortalPath =
    window.location.pathname.startsWith('/portal') ||
    config.url?.startsWith('/portal');

  const token = isPortalPath
    ? localStorage.getItem('isp_customer_token')
    : localStorage.getItem('isp_staff_token') || localStorage.getItem('isp_auth_token');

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
      const currentPath = window.location.pathname;

      if (currentPath.startsWith('/portal')) {
        localStorage.removeItem('isp_customer_token');
        localStorage.removeItem('isp_customer_data');
        localStorage.removeItem('isp_customer_last_activity');
        if (currentPath !== '/login') {
          window.location.href = '/login?reason=expired&tab=customer';
        }
      } else {
        localStorage.removeItem('isp_staff_token');
        localStorage.removeItem('isp_staff_data');
        localStorage.removeItem('isp_auth_token');
        localStorage.removeItem('isp_staff_last_activity');
        if (!currentPath.includes('/login')) {
          window.location.href = '/login?reason=expired';
        }
      }
    }
    return Promise.reject(error);
  }
);
