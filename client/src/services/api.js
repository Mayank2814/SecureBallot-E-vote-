import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  timeout: 5000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedHandler = null;

export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = error.config?.url || '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/me');

    if (status === 401 && !isAuthEndpoint && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

/**
 * Extracts a safe, user-friendly error message from an Axios error.
 */
export function extractApiErrorMessage(err, fallback = 'An unexpected error occurred.') {
  if (!err?.response) {
    return 'Unable to reach the SecureBallot server. Please verify the backend is running.';
  }
  return err.response?.data?.message || fallback;
}

/**
 * Fetches backend API and MongoDB connection health from GET /api/health.
 */
export async function fetchSystemHealth() {
  const response = await api.get('/health');
  return response.data;
}

export async function registerUser(payload) {
  const response = await api.post('/auth/register', payload);
  return response.data;
}

export async function loginUser(payload) {
  const response = await api.post('/auth/login', payload);
  return response.data;
}

export async function logoutUser() {
  const response = await api.post('/auth/logout');
  return response.data;
}

export async function fetchCurrentUser() {
  const response = await api.get('/auth/me');
  return response.data;
}

// Admin Dashboard & Election Management APIs
export async function fetchAdminDashboard() {
  const response = await api.get('/admin/dashboard');
  return response.data;
}

export async function fetchElections(params = {}) {
  const response = await api.get('/elections', { params });
  return response.data;
}

export async function fetchElectionById(id) {
  const response = await api.get(`/elections/${id}`);
  return response.data;
}

export async function createElection(payload) {
  const response = await api.post('/elections', payload);
  return response.data;
}

export async function updateElection(id, payload) {
  const response = await api.put(`/elections/${id}`, payload);
  return response.data;
}

export async function transitionElectionStatus(id, status) {
  const response = await api.patch(`/elections/${id}/status`, { status });
  return response.data;
}

export async function fetchElectionCandidates(electionId) {
  const response = await api.get(`/elections/${electionId}/candidates`);
  return response.data;
}

export async function addElectionCandidate(electionId, payload) {
  const response = await api.post(`/elections/${electionId}/candidates`, payload);
  return response.data;
}

export async function updateCandidate(candidateId, payload) {
  const response = await api.put(`/candidates/${candidateId}`, payload);
  return response.data;
}

export async function deleteCandidate(candidateId) {
  const response = await api.delete(`/candidates/${candidateId}`);
  return response.data;
}

export async function fetchElectionEligibility(electionId) {
  const response = await api.get(`/elections/${electionId}/eligibility`);
  return response.data;
}

export async function updateVoterEligibility(electionId, payload) {
  const response = await api.put(`/elections/${electionId}/eligibility`, payload);
  return response.data;
}

// Voter Dashboard & Election Discovery APIs
export async function fetchVoterDashboard() {
  const response = await api.get('/voter/dashboard');
  return response.data;
}

export async function fetchVoterElections(params = {}) {
  const response = await api.get('/voter/elections', { params });
  return response.data;
}

export async function fetchVoterElectionDetails(id) {
  const response = await api.get(`/voter/elections/${id}`);
  return response.data;
}

export async function submitVote({ electionId, candidateId }) {
  const response = await api.post('/votes/submit', { electionId, candidateId });
  return response.data;
}

// Election Results & Finalization APIs
export async function finalizeElectionResults(id) {
  const response = await api.post(`/elections/${id}/finalize-results`);
  return response.data;
}

export async function fetchResultsSummary() {
  const response = await api.get('/results/summary');
  return response.data;
}

export async function fetchElectionResults(electionId) {
  const response = await api.get(`/results/${electionId}`);
  return response.data;
}

export default api;
