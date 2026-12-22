import api from './api';

export const checkBackendHealth = async () => {
  const { data } = await api.get('/health');
  return data;
};

export const registerUser = async (displayName, email, password) => {
  const { data } = await api.post('/auth/register', { displayName, email, password });
  return data;
};

export const loginUser = async (email, password) => {
  const { data } = await api.post('/auth/login', { email, password });
  return data;
};

export const fetchCurrentUser = async () => {
  const { data } = await api.get('/auth/me');
  return data;
};

export const fetchFlowers = async () => {
  const { data } = await api.get('/flowers');
  return data;
};

export const fetchFlowerById = async (id) => {
  const { data } = await api.get(`/flowers/${id}`);
  return data;
};

export const fetchSessions = async () => {
  const { data } = await api.get('/sessions');
  return data;
};

export const fetchSessionById = async (id) => {
  const { data } = await api.get(`/sessions/${id}`);
  return data;
};

export const createSession = async (flowerId, durationMinutes) => {
  const { data } = await api.post('/sessions', { flowerId, durationMinutes });
  return data;
};

export const pauseSession = async (id) => {
  const { data } = await api.patch(`/sessions/${id}/pause`);
  return data;
};

export const resumeSession = async (id) => {
  const { data } = await api.patch(`/sessions/${id}/resume`);
  return data;
};

export const resetSession = async (id) => {
  const { data } = await api.patch(`/sessions/${id}/reset`);
  return data;
};

export const completeSession = async (id) => {
  const { data } = await api.patch(`/sessions/${id}/complete`);
  return data;
};
