import api from './api';

export const searchWorkers = async (params) => {
  const { data } = await api.get('/workers/search', { params });
  return data; // Returns object with data (array) and pagination metadata
};

export const getWorkerById = async (id) => {
  const { data } = await api.get(`/workers/${id}`);
  return data.data; // Returns single worker profile
};
