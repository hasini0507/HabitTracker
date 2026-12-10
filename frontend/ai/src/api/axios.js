import axios from "axios";

const api = axios.create({
  baseURL:
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD
      ? "https://habit-tracker-backend-blond.vercel.app/api"
      : "http://localhost:8000/api"),

  timeout: 15000,

  headers: {
    "Content-Type": "application/json",
  },
});

const publicPages = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

const publicAuthEndpoints = [
  "/auth/login",
  "/auth/register",
  "/auth/forgot-password",
  "/auth/reset-password",
];

function isPublicAuthRequest(url = "") {
  const path = "/" + url.split("?")[0].replace(/^\/+/, "");
  return publicAuthEndpoints.includes(path);
}

// Request interceptor
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  // Do not attach authentication tokens
  // to public authentication requests.
  if (token && !isPublicAuthRequest(config.url)) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  // Allow additional time for AI generation.
  if (/^\/?ai(?:\/|$)/.test(config.url || "")) {
    config.timeout = 90000;
  }

  return config;
});

// Response interceptor
api.interceptors.response.use(
  (response) => {
    const method =
      response.config.method?.toLowerCase();

    const url = (
      response.config.url || ""
    ).split("?")[0];

    const isMutation = [
      "post",
      "put",
      "patch",
      "delete",
    ].includes(method);

    // Synchronize local habit notifications.
    if (
      isMutation &&
      (
        /^\/?logs(?:\/|$)/.test(url) ||
        /^\/?habits(?:\/|$)/.test(url)
      )
    ) {
      window.dispatchEvent(
        new Event("habit-logs-changed")
      );
    }

    return response;
  },

  (error) => {
    if (
      error.response?.status === 401 &&
      !isPublicAuthRequest(error.config?.url)
    ) {
      const currentToken =
        localStorage.getItem("token");

      const requestToken =
        error.config?.headers?.Authorization;

      if (
        currentToken &&
        requestToken === `Bearer ${currentToken}`
      ) {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        if (
          !publicPages.includes(
            window.location.pathname
          )
        ) {
          window.location.assign("/login");
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;