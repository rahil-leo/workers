import api from './api';

export const fetchHomepageStats = async () => {
  const { data } = await api.get('/stats/homepage');
  return data.data;
};
