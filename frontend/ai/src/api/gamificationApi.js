import api from "./axios.js";

export async function getGamification(signal) {
  const response = await api.get(
    "/gamification",
    { signal }
  );

  return response.data;
}