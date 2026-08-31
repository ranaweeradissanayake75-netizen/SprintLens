/**
 * api.js
 * ------
 * One axios instance for the whole app. It attaches the JWT to every request
 * and turns backend error responses into plain Error objects carrying the
 * message the backend sent, so components can show something useful.
 */
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
  // The AI service runs SHAP on every prediction, which is not instant.
  timeout: 30000,
});

/** Attach the token stored at login to every outgoing request. */
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    // An expired or invalid token means the session is over — clear it and
    // send the user back to the login screen.
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') window.location.href = '/login';
    }

    const message =
      error.response?.data?.error ||
      (error.code === 'ECONNABORTED'
        ? 'The request timed out. The AI service may still be starting up.'
        : error.message === 'Network Error'
        ? 'Cannot reach the backend. Is it running on port 5000?'
        : error.message);

    return Promise.reject(new Error(message));
  }
);

/* ------------------------------------------------------------------ *
 * Endpoint helpers — one function per backend route, so components never
 * build URLs themselves.
 * ------------------------------------------------------------------ */
export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
};

export const dataApi = {
  health: () => api.get('/health').then((r) => r.data),

  // projects
  projects: () => api.get('/projects').then((r) => r.data),
  project: (id) => api.get(`/projects/${id}`).then((r) => r.data),
  createProject: (payload) => api.post('/projects', payload).then((r) => r.data),
  updateProject: (id, payload) => api.put(`/projects/${id}`, payload).then((r) => r.data),
  deleteProject: (id) => api.delete(`/projects/${id}`).then((r) => r.data),

  // sprints
  sprints: (params) => api.get('/sprints', { params }).then((r) => r.data),
  sprint: (id) => api.get(`/sprints/${id}`).then((r) => r.data),
  createSprint: (payload) => api.post('/sprints', payload).then((r) => r.data),
  updateSprint: (id, payload) => api.put(`/sprints/${id}`, payload).then((r) => r.data),
  deleteSprint: (id) => api.delete(`/sprints/${id}`).then((r) => r.data),

  // tasks
  tasks: (params) => api.get('/tasks', { params }).then((r) => r.data),
  myTasks: () => api.get('/tasks/my').then((r) => r.data),
  createTask: (payload) => api.post('/tasks', payload).then((r) => r.data),
  updateTask: (id, payload) => api.put(`/tasks/${id}`, payload).then((r) => r.data),
  deleteTask: (id) => api.delete(`/tasks/${id}`).then((r) => r.data),

  // teams and people
  teams: () => api.get('/teams').then((r) => r.data),
  team: (id) => api.get(`/teams/${id}`).then((r) => r.data),
  createTeam: (payload) => api.post('/teams', payload).then((r) => r.data),
  addTeamMember: (teamId, userId) => api.post(`/teams/${teamId}/members`, { user_id: userId }).then((r) => r.data),
  removeTeamMember: (teamId, userId) => api.delete(`/teams/${teamId}/members/${userId}`).then((r) => r.data),
  users: (params) => api.get('/users', { params }).then((r) => r.data),
  createUser: (payload) => api.post('/users', payload).then((r) => r.data),
  updateUser: (id, payload) => api.put(`/users/${id}`, payload).then((r) => r.data),
};

/** The five AI features — every one of these returns an explanation. */
export const aiApi = {
  dashboard: (refresh = false) => api.get('/dashboard', { params: refresh ? { refresh: true } : {} }).then((r) => r.data),
  sprintRisk: (sprintId) => api.get(`/sprints/${sprintId}/risk`).then((r) => r.data),
  sprintRiskHistory: (sprintId) => api.get(`/sprints/${sprintId}/risk/history`).then((r) => r.data),
  priorities: (sprintId) => api.get(`/sprints/${sprintId}/priorities`).then((r) => r.data),
  taskPriority: (taskId) => api.get(`/tasks/${taskId}/priority`).then((r) => r.data),
  assignments: (sprintId, all = false) =>
    api.get(`/sprints/${sprintId}/assignments`, { params: all ? { all: true } : {} }).then((r) => r.data),
  approveAssignment: (payload) => api.post('/assignments/approve', payload).then((r) => r.data),
  workload: (teamId, sprintId) =>
    api.get(`/teams/${teamId}/workload`, { params: sprintId ? { sprint_id: sprintId } : {} }).then((r) => r.data),
  burnout: (teamId) => api.get(`/teams/${teamId}/burnout`).then((r) => r.data),
  myWorkload: () => api.get('/me/workload').then((r) => r.data),
};

export default api;
