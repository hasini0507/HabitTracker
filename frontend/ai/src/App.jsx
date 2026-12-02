import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

// Public pages
import Landing from "./pages/Landing.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import ForgotPassword from "./pages/ForgotPassword.jsx";
import ResetPassword from "./pages/ResetPassword.jsx";

// Layout and authentication
import AppLayout from "./components/AppLayout.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";

// Loading and error handling
import PageLoader from "./components/PageLoader.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";

// Lazy-loaded protected pages
const Dashboard = lazy(() =>
  import("./pages/Dashboard.jsx")
);

const Habits = lazy(() =>
  import("./pages/Habits.jsx")
);

const Weekly = lazy(() =>
  import("./pages/Weekly.jsx")
);

const Insights = lazy(() =>
  import("./pages/Insights.jsx")
);

const Stats = lazy(() =>
  import("./pages/Stats.jsx")
);

const Friends = lazy(() =>
  import("./pages/Friends.jsx")
);

const Profile = lazy(() =>
  import("./pages/Profile.jsx")
);

const Achievements = lazy(() =>
  import("./pages/Achievements.jsx")
);

const Notifications = lazy(() =>
  import("./pages/Notifications.jsx")
);

export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>

          {/* Public routes */}
          <Route path="/" element={<Landing />} />

          <Route path="/login" element={<Login />} />

          <Route path="/register" element={<Register />} />

          {/* Password recovery routes */}
          <Route
            path="/forgot-password"
            element={<ForgotPassword />}
          />

          <Route
            path="/reset-password"
            element={<ResetPassword />}
          />

          {/* Protected routes */}
          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/dashboard"
              element={<Dashboard />}
            />

            <Route
              path="/habits"
              element={<Habits />}
            />

            <Route
              path="/weekly"
              element={<Weekly />}
            />

            <Route
              path="/insights"
              element={<Insights />}
            />

            <Route
              path="/stats"
              element={<Stats />}
            />

            <Route
              path="/friends"
              element={<Friends />}
            />

            <Route
              path="/achievements"
              element={<Achievements />}
            />

            <Route
              path="/profile"
              element={<Profile />}
            />

            <Route
              path="/notifications"
              element={<Notifications />}
            />
          </Route>

          {/* Unknown routes */}
          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}