import api from "./axios.js";

export const getChallenges = async () => {
  const response = await api.get("/challenges");
  return response.data;
};

export const getChallenge = async (id) => {
  const response = await api.get(`/challenges/${id}`);
  return response.data;
};

export const createChallenge = async (data) => {
  const response = await api.post("/challenges", data);
  return response.data;
};

export const inviteFriend = async (id, userId) => {
  const response = await api.post(
    `/challenges/${id}/invite`,
    { userId }
  );

  return response.data;
};

export const joinChallenge = async (id, habitId) => {
  const response = await api.post(
    `/challenges/${id}/join`,
    { habitId }
  );

  return response.data;
};

export const declineInvitation = async (id) => {
  const response = await api.post(
    `/challenges/${id}/decline`
  );

  return response.data;
};

export const leaveChallenge = async (id) => {
  const response = await api.post(
    `/challenges/${id}/leave`
  );

  return response.data;
};

export const getChallengeLeaderboard = async (id) => {
  const response = await api.get(
    `/challenges/${id}/leaderboard`
  );

  return response.data;
};

export const cancelChallenge = async (id) => {
  const response = await api.patch(
    `/challenges/${id}/cancel`
  );

  return response.data;
};