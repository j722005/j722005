import api from './api';

export const userManagementService = {
  async listUsers(params = {}) {
    const response = await api.get('/admin/users/', { params });
    return response.data;
  },

  async createUser(payload) {
    const response = await api.post('/admin/users/', payload);
    return response.data;
  },

  async updateUser(userId, payload) {
    const response = await api.patch(`/admin/users/${userId}/`, payload);
    return response.data;
  },
};

export default userManagementService;
