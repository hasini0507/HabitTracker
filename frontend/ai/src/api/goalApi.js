import api from "./axios.js";

export async function activateGoal(historyId) {
  const response = await api.post(
    "/goals/activate",
    { historyId }
  );

  return response.data;
}

export async function getGoals(status) {
  const response = await api.get("/goals", {
    params: status ? { status } : {},
  });

  return response.data;
}

export async function getGoal(id) {
  const response = await api.get(
    `/goals/${id}`
  );

  return response.data;
}

export async function updateGoalStatus(id, status) {
  const response = await api.patch(
    `/goals/${id}/status`,
    { status }
  );

  return response.data;
}

export async function deleteGoal(id) {
  const response = await api.delete(
    `/goals/${id}`
  );

  return response.data;
}

export async function reviewGoal(
  id,
  force = false
) {
  const response = await api.post(
    `/goals/${id}/review`,
    { force }
  );

  return response.data;
}

export async function getGoalReviews(id) {
  const response = await api.get(
    `/goals/${id}/reviews`
  );

  return response.data;
}