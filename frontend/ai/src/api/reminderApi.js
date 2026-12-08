import api from "./axios";

function notifyReminderChanged() {
  window.dispatchEvent(
    new Event("habit-reminders-changed")
  );
}

export async function getReminders() {
  const response = await api.get("/reminders");
  return response.data;
}

export async function getHabitReminder(habitId) {
  const response = await api.get(
    `/reminders/habit/${habitId}`
  );

  return response.data;
}

export async function createReminder(data) {
  const response = await api.post("/reminders", data);

  notifyReminderChanged();

  return response.data;
}

export async function updateReminder(reminderId, data) {
  const response = await api.put(
    `/reminders/${reminderId}`,
    data
  );

  notifyReminderChanged();

  return response.data;
}

export async function toggleReminder(reminderId, enabled) {
  const response = await api.patch(
    `/reminders/${reminderId}/toggle`,
    { enabled }
  );

  notifyReminderChanged();

  return response.data;
}

export async function deleteReminder(reminderId) {
  const response = await api.delete(
    `/reminders/${reminderId}`
  );

  notifyReminderChanged();

  return response.data;
}