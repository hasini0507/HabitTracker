
export function isBrowserNotificationSupported() {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "Notification" in window
  );
}

export function getBrowserNotificationPermission() {
  if (!isBrowserNotificationSupported()) {
    return "unsupported";
  }

  return window.Notification.permission;
}

export async function requestBrowserNotificationPermission() {
  if (!isBrowserNotificationSupported()) {
    return "unsupported";
  }

  try {
    return await window.Notification.requestPermission();
  } catch {
    return "error";
  }
}

export function showBrowserNotification({
  id,
  title,
  message,
  actionUrl = "/habits",
}) {
  if (getBrowserNotificationPermission() !== "granted") {
    return false;
  }

  try {
    const notification = new window.Notification(title, {
      body: message,
      tag: `habit-tracker-${id}`,
      renotify: false,
    });

    notification.onclick = () => {
      window.focus();

      const safePath =
        typeof actionUrl === "string" &&
        /^\/(?![\/\\])[^\\\s]*$/.test(actionUrl)
          ? actionUrl
          : "/habits";

      window.location.assign(safePath);
      notification.close();
    };

    return true;
  } catch (error) {
    console.error(
      "Browser notification failed:",
      error.message
    );

    return false;
  }
}
