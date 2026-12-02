
import api from "./axios";

// Get notifications with pagination and filters
export async function getNotifications({
  page = 1,
  limit = 20,
  filter = "all",
  type,
  signal,
} = {}) {
  const params = {
    page,
    limit,
    filter,
  };

  if (type && type !== "all") {
    params.type = type;
  }

  const response = await api.get(
    "/notifications",
    {
      params,
      signal,
    }
  );

  return response.data;
}

// Get unread notification count
export async function getUnreadCount({
  signal,
} = {}) {
  const response = await api.get(
    "/notifications/unread-count",
    { signal }
  );

  return response.data;
}

// Get a specific notification
export async function getNotificationById(
  notificationId
) {
  const response = await api.get(
    `/notifications/${notificationId}`
  );

  return response.data;
}

// Mark a notification as read
export async function markAsRead(
  notificationId
) {
  const response = await api.patch(
    `/notifications/${notificationId}/read`
  );

  return response.data;
}

// Mark a notification as unread
export async function markAsUnread(
  notificationId
) {
  const response = await api.patch(
    `/notifications/${notificationId}/unread`
  );

  return response.data;
}

// Mark all notifications as read
export async function markAllAsRead() {
  const response = await api.patch(
    "/notifications/read-all"
  );

  return response.data;
}

// Delete a specific notification
export async function deleteNotification(
  notificationId
) {
  const response = await api.delete(
    `/notifications/${notificationId}`
  );

  return response.data;
}

// Delete all read notifications
export async function clearReadNotifications() {
  const response = await api.delete(
    "/notifications/clear-read"
  );

  return response.data;
}

// Delete all notifications
export async function clearAllNotifications() {
  const response = await api.delete(
    "/notifications/clear-all"
  );

  return response.data;
}
