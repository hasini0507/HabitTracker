import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import { AuthProvider } from "./context/AuthContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { NotificationProvider } from "./context/NotificationContext.jsx";

import BrowserNotificationBridge from "./components/BrowserNotificationBridge.jsx";

import MobileNotificationBridge from "./components/MobileNotificationBridge.jsx";

import {
  isAndroidApp,
} from "./services/localNotificationService.js";

import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <NotificationProvider>

            {isAndroidApp() ? (
              <MobileNotificationBridge />
            ) : (
              <BrowserNotificationBridge />
            )}

            <App />

          </NotificationProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);