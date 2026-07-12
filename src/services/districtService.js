import api from './api';

export const fetchDistricts = async () => {
  const { data } = await api.get('/districts');
  return data.data; // Array of districts
};

export const fetchCitiesByDistrict = async (districtSlug) => {
  const { data } = await api.get(`/districts/${districtSlug}/cities`);
  return data.data; // Array of cities
};
