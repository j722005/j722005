import api from './api';

export const authService = {
  async login(credentials) {
    const response = await api.post('/auth/login/', credentials);
    if (response.data?.token) {
      localStorage.setItem('smart_parking_token', response.data.token);
    }
    if (response.data?.user) {
      localStorage.setItem('smart_parking_user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  async register(userData) {
    const response = await api.post('/auth/register/', userData);
    if (response.data?.token) {
      localStorage.setItem('smart_parking_token', response.data.token);
    }
    if (response.data?.user) {
      localStorage.setItem('smart_parking_user', JSON.stringify(response.data.user));
    }
    return response.data;
  },

  async getCurrentUser() {
    try {
      const response = await api.get('/auth/user/');
      if (response.data) {
        localStorage.setItem('smart_parking_user', JSON.stringify(response.data));
      }
      return response.data;
    } catch (error) {
      const saved = localStorage.getItem('smart_parking_user');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch {}
      }
      throw error;
    }
  },

  logout() {
    api.post('/auth/logout/').catch(() => {});
    localStorage.removeItem('smart_parking_token');
    localStorage.removeItem('smart_parking_user');
  },
};

export default authService;
