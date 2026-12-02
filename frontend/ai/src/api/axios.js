import axios from "axios";

const api = axios.create({
 baseURL: import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD
    ? "https://habit-tracker-backend-blond.vercel.app/api"
    : "http://localhost:8000/api"),
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      if (!["/", "/login", "/register"].includes(window.location.pathname)) window.location.assign("/login");
      
    }
    return Promise.reject(error);
  }
);

export default api;
