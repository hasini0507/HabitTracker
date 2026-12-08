import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { Capacitor } from "@capacitor/core";
import api from "../api/axios.js";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const raw = localStorage.getItem("user");

    try {
      return localStorage.getItem("token") && raw
        ? JSON.parse(raw)
        : null;
    } catch {
      localStorage.removeItem("user");
      return null;
    }
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const token = localStorage.getItem("token");

    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    api
      .get("/auth/me", { timeout: 15000 })
      .then((res) => {
        if (cancelled) return;

        if (localStorage.getItem("token") !== token) {
          return;
        }

        setUser(res.data.user);

        localStorage.setItem(
          "user",
          JSON.stringify(res.data.user)
        );
      })
      .catch((error) => {
        if (cancelled) return;

        if (localStorage.getItem("token") !== token) {
          return;
        }

        // Preserve the cached Android session
        // during temporary network failures.
        const temporaryFailure =
          !error.response ||
          error.response.status >= 500;

        if (
          Capacitor.isNativePlatform() &&
          temporaryFailure
        ) {
          return;
        }

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        setUser(null);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (email, password) => {
    const res = await api.post("/auth/login", {
      email,
      password,
    });

    localStorage.setItem("token", res.data.token);

    localStorage.setItem(
      "user",
      JSON.stringify(res.data.user)
    );

    setUser(res.data.user);

    return res.data.user;
  };

  const register = async (name, email, password) => {
    const res = await api.post(
      "/auth/register",
      JSON.stringify({ name, email, password }),
      {
        headers: {
          "Content-Type": "application/json",
        },
      }
    );

    localStorage.setItem("token", res.data.token);

    localStorage.setItem(
      "user",
      JSON.stringify(res.data.user)
    );

    setUser(res.data.user);

    return res.data.user;
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    setUser(null);
  };

  const updateUser = (u) => {
    setUser(u);

    localStorage.setItem(
      "user",
      JSON.stringify(u)
    );
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};