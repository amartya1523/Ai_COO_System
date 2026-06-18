import axios from 'axios';
import toast from 'react-hot-toast';
import useAuthStore from '../store/authStore';

const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach access token ─────────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken;
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// ── Response interceptor: handle 401 / token refresh ─────────────────────────
let isRefreshing = false;
let pendingQueue = [];

const processQueue = (error, token = null) => {
  pendingQueue.forEach((p) => (error ? p.reject(error) : p.resolve(token)));
  pendingQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;

    if (error.response?.status === 401 && !original._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({ resolve, reject });
        })
          .then((token) => {
            original.headers.Authorization = `Bearer ${token}`;
            return api(original);
          })
          .catch(Promise.reject);
      }

      original._retry = true;
      isRefreshing = true;

      try {
        const { data } = await axios.post('/api/auth/refresh', {}, { withCredentials: true });
        const newToken = data.data?.accessToken;
        useAuthStore.getState().setToken(newToken);
        processQueue(null, newToken);
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch (refreshError) {
        processQueue(refreshError, null);
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // Show error toast for non-401
    const message = error.response?.data?.message || 'Something went wrong';
    if (error.response?.status !== 401) {
      toast.error(message);
    }

    return Promise.reject(error);
  }
);

export default api;

// ── Auth ─────────────────────────────────────────────────────────────────────
export const authAPI = {
  register:      (data) => api.post('/auth/register', data),
  login:         (data) => api.post('/auth/login', data),
  logout:        ()     => api.post('/auth/logout'),
  getMe:         ()     => api.get('/auth/me'),
  verifyEmail:   (token) => api.post('/auth/verify-email', { token }),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }),
  resetPassword: (data)  => api.post('/auth/reset-password', data),
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const dashboardAPI = {
  getData:    () => api.get('/dashboard'),
  getInsights: () => api.get('/dashboard/insights'),
};

// ── Documents ─────────────────────────────────────────────────────────────────
export const documentsAPI = {
  upload:       (formData, onProgress) =>
    api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => onProgress?.(Math.round((e.loaded * 100) / e.total)),
    }),
  getAll:       (params) => api.get('/documents', { params }),
  getById:      (id)     => api.get(`/documents/${id}`),
  download:     (id)     => api.get(`/documents/${id}/download`),
  update:       (id, data) => api.patch(`/documents/${id}`, data),
  delete:       (id)     => api.delete(`/documents/${id}`),
  getFolders:   ()       => api.get('/documents/folders'),
  uploadVersion: (id, formData) =>
    api.post(`/documents/${id}/version`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// ── Chat ──────────────────────────────────────────────────────────────────────
export const chatAPI = {
  createSession:  (data) => api.post('/chat/sessions', data),
  getSessions:    (params) => api.get('/chat/sessions', { params }),
  getSession:     (id)   => api.get(`/chat/sessions/${id}`),
  updateSession:  (id, data) => api.patch(`/chat/sessions/${id}`, data),
  deleteSession:  (id)   => api.delete(`/chat/sessions/${id}`),
  sendMessage:    (sessionId, data) => api.post(`/chat/sessions/${sessionId}/messages`, data),
};

// ── Tasks ─────────────────────────────────────────────────────────────────────
export const tasksAPI = {
  create:      (data)       => api.post('/tasks', data),
  getAll:      (params)     => api.get('/tasks', { params }),
  getById:     (id)         => api.get(`/tasks/${id}`),
  update:      (id, data)   => api.patch(`/tasks/${id}`, data),
  delete:      (id)         => api.delete(`/tasks/${id}`),
  addComment:  (id, data)   => api.post(`/tasks/${id}/comments`, data),
  bulkUpdate:  (data)       => api.patch('/tasks/bulk-update', data),
};

// ── Agents ────────────────────────────────────────────────────────────────────
export const agentsAPI = {
  list:           ()     => api.get('/agents'),
  execute:        (type, data) => api.post(`/agents/${type}/execute`, data),
  generateEmail:  (data) => api.post('/agents/email-generator', data),
  meetingNotes:   (data) => api.post('/agents/meeting-notes', data),
};

// ── Reports ───────────────────────────────────────────────────────────────────
export const reportsAPI = {
  generate:  (data)   => api.post('/reports/generate', data),
  getAll:    (params) => api.get('/reports', { params }),
  getById:   (id)     => api.get(`/reports/${id}`),
  delete:    (id)     => api.delete(`/reports/${id}`),
};

// ── Search ────────────────────────────────────────────────────────────────────
export const searchAPI = {
  global: (params) => api.get('/search', { params }),
};

// ── Notifications ─────────────────────────────────────────────────────────────
export const notificationsAPI = {
  getAll:    (params) => api.get('/notifications', { params }),
  markRead:  (data)   => api.patch('/notifications/mark-read', data),
  delete:    (id)     => api.delete(`/notifications/${id}`),
};

// ── Admin ─────────────────────────────────────────────────────────────────────
export const adminAPI = {
  getUsers:        (params) => api.get('/admin/users', { params }),
  updateUser:      (id, data) => api.patch(`/admin/users/${id}`, data),
  removeUser:      (id)     => api.delete(`/admin/users/${id}`),
  inviteUser:      (data)   => api.post('/admin/invite', data),
  getOrganization: ()       => api.get('/admin/organization'),
  updateOrg:       (data)   => api.patch('/admin/organization', data),
  getAuditLogs:    (params) => api.get('/admin/audit-logs', { params }),
  getUsageStats:   ()       => api.get('/admin/usage-stats'),
};
