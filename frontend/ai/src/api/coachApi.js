import api from "./axios.js";

export async function getPersonalCoaching() {
  const response = await api.post("/ai/coach");
  return response.data;
}

export async function createHabitPlan(data) {
  const response = await api.post("/ai/habit-plan", data);
  return response.data;
}

export async function sendCoachMessage(question) {
  const response = await api.post("/ai/coach/chat", {
    question,
  });

  return response.data;
}

export async function getCoachHistory({
  saved = false,
  type,
} = {}) {
  const response = await api.get("/ai/coach/history", {
    params: { saved, type },
  });

  return response.data;
}

export async function saveCoachHistory(id, isSaved) {
  const response = await api.patch(
    `/ai/coach/history/${id}/save`,
    { isSaved }
  );

  return response.data;
}

export async function deleteCoachHistory(id) {
  const response = await api.delete(
    `/ai/coach/history/${id}`
  );

  return response.data;
}