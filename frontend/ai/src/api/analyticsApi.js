import api from "./axios.js";

export async function getAnalytics({
  days = 30,
  start,
  end,
  signal,
} = {}) {
  const params = { days };

  if (start) params.start = start;
  if (end) params.end = end;

  const response = await api.get("/analytics", {
    params,
    signal,
  });

  return response.data;
}