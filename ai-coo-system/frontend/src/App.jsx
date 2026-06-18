import { Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';

// Layout
import AppLayout from './components/layout/AppLayout';

// Auth pages
import LoginPage          from './pages/LoginPage';
import RegisterPage       from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage  from './pages/ResetPasswordPage';
import VerifyEmailPage    from './pages/VerifyEmailPage';

// App pages
import DashboardPage      from './pages/DashboardPage';
import DocumentsPage      from './pages/DocumentsPage';
import ChatPage           from './pages/ChatPage';
import TasksPage          from './pages/TasksPage';
import AgentsPage         from './pages/AgentsPage';
import EmailGeneratorPage from './pages/EmailGeneratorPage';
import ReportsPage        from './pages/ReportsPage';
import SearchPage         from './pages/SearchPage';
import NotificationsPage  from './pages/NotificationsPage';
import SettingsPage       from './pages/SettingsPage';
import AdminPage          from './pages/AdminPage';
import NotFoundPage       from './pages/NotFoundPage';

// Stores & hooks
import useAuthStore from './store/authStore';
import useUIStore   from './store/uiStore';
import useTheme     from './hooks/useTheme';
import { authAPI }  from './services/api';

// ── Route guards ──────────────────────────────────────────────────────────────

function PrivateRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-50 dark:bg-surface-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-purple-600 flex items-center justify-center animate-pulse">
            <span className="text-white text-xl font-bold">A</span>
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-primary-400 animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function PublicRoute({ children }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  if (isLoading) return null;
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

function AdminRoute({ children }) {
  const { user } = useAuthStore();
  return user?.role === 'admin' ? children : <Navigate to="/dashboard" replace />;
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const { login, logout, setLoading, isAuthenticated } = useAuthStore();
  const { setTheme } = useUIStore();

  // Apply saved theme immediately
  useTheme();

  // Validate token on first mount
  useEffect(() => {
    if (!isAuthenticated) { setLoading(false); return; }

    authAPI.getMe()
      .then(({ data }) => {
        login(data.data, useAuthStore.getState().accessToken);
        setTheme(data.data?.preferences?.theme || 'system');
      })
      .catch(() => logout())
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Routes>
      {/* ── Public routes ─────────────────────────────── */}
      <Route path="/login"           element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/register"        element={<PublicRoute><RegisterPage /></PublicRoute>} />
      <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
      <Route path="/reset-password"  element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />
      <Route path="/verify-email"    element={<VerifyEmailPage />} />

      {/* ── Protected app routes ──────────────────────── */}
      <Route element={<PrivateRoute><AppLayout /></PrivateRoute>}>
        <Route index                  element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard"      element={<DashboardPage />} />
        <Route path="/documents"      element={<DocumentsPage />} />
        <Route path="/chat"           element={<ChatPage />} />
        <Route path="/tasks"          element={<TasksPage />} />
        <Route path="/agents"         element={<AgentsPage />} />
        <Route path="/email"          element={<EmailGeneratorPage />} />
        <Route path="/reports"        element={<ReportsPage />} />
        <Route path="/search"         element={<SearchPage />} />
        <Route path="/notifications"  element={<NotificationsPage />} />
        <Route path="/settings"       element={<SettingsPage />} />

        {/* Admin-only */}
        <Route path="/admin" element={<AdminRoute><AdminPage /></AdminRoute>} />
      </Route>

      {/* ── 404 ───────────────────────────────────────── */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
