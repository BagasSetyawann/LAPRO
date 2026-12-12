import { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ActivitiesPage } from './pages/ActivitiesPage';
import { DashboardPage } from './pages/DashboardPage';
import { HonorariumPage } from './pages/HonorariumPage';
import { LoginPage } from './pages/LoginPage';
import { MapPage } from './pages/MapPage';
import { PhotosPage } from './pages/PhotosPage';
import { ReportsPage } from './pages/ReportsPage';
import { ReviewsPage } from './pages/ReviewsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersPage } from './pages/UsersPage';
import { useAuthStore } from './stores/authStore';

function RequireAdmin({ children }: { children: ReactElement }) {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.accessToken);

  if (!user || !token) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== 'admin_kabupaten') {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  const user = useAuthStore((s) => s.user);

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/dashboard"
        element={
          <RequireAdmin>
            <DashboardPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/activities"
        element={
          <RequireAdmin>
            <ActivitiesPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/users"
        element={
          <RequireAdmin>
            <UsersPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/honorarium"
        element={
          <RequireAdmin>
            <HonorariumPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/photos"
        element={
          <RequireAdmin>
            <PhotosPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/reviews"
        element={
          <RequireAdmin>
            <ReviewsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/map"
        element={
          <RequireAdmin>
            <MapPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/reports"
        element={
          <RequireAdmin>
            <ReportsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="/settings"
        element={
          <RequireAdmin>
            <SettingsPage />
          </RequireAdmin>
        }
      />
      <Route
        path="*"
        element={<Navigate to={user ? '/dashboard' : '/login'} replace />}
      />
    </Routes>
  );
}
