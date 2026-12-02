
import api from "./axios";

// Retrieve all reminders
export async function getReminders() {
  const response = await api.get("/reminders");

  return response.data;
}

// Retrieve reminder for a specific habit
export async function getHabitReminder(habitId) {
  const response = await api.get(
    `/reminders/habit/${habitId}`
  );

  return response.data;
}

// Create a reminder
export async function createReminder(data) {
  const response = await api.post(
    "/reminders",
    data
  );

  return response.data;
}

// Update an existing reminder
export async function updateReminder(
  reminderId,
  data
) {
  const response = await api.put(
    `/reminders/${reminderId}`,
    data
  );

  return response.data;
}

// Enable or disable a reminder
export async function toggleReminder(
  reminderId,
  enabled
) {
  const response = await api.patch(
    `/reminders/${reminderId}/toggle`,
    { enabled }
  );

  return response.data;
}

// Delete a reminder
export async function deleteReminder(reminderId) {
  const response = await api.delete(
    `/reminders/${reminderId}`
  );

  return response.data;
}
