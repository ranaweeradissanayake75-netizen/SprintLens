/**
 * aiClient.js
 * -----------
 * Thin HTTP client for the Python FastAPI service (ai-service/main.py).
 * Every call goes through `post` so timeouts and error translation are
 * handled in one place — the AI service can take a second to respond and the
 * React app must be told clearly when it is simply not running.
 */
const axios = require('axios');
const { ApiError } = require('../middleware/errorHandler');

const BASE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 20000, // SHAP explanations take longer than a plain prediction
  headers: { 'Content-Type': 'application/json' },
});

async function post(path, body) {
  try {
    const { data } = await client.post(path, body);
    return data;
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
      throw new ApiError(503, `AI service is not reachable at ${BASE_URL}. Start it with: uvicorn main:app --port 8000`);
    }
    if (err.code === 'ECONNABORTED') {
      throw new ApiError(504, 'AI service timed out');
    }
    // FastAPI validation errors (422) are useful to surface while developing.
    const detail = err.response?.data?.detail;
    throw new ApiError(err.response?.status || 502, 'AI service error', detail);
  }
}

module.exports = {
  BASE_URL,
  /** GET /health — used by our own /api/health so the UI can show service status. */
  health: async () => {
    const { data } = await client.get('/health', { timeout: 3000 });
    return data;
  },
  predictSprintRisk: (features) => post('/predict/sprint-risk', features),
  predictTaskPriority: (task) => post('/predict/task-priority', task),
  prioritizeTasks: (tasks) => post('/predict/prioritize', tasks),
  analyzeWorkload: (payload) => post('/analyze/workload', payload),
  suggestAssignments: (payload) => post('/suggest/assignments', payload),
  detectBurnout: (payload) => post('/detect/burnout', payload),
};
