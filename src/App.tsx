import { Navigate, Route, Routes } from 'react-router-dom'
import { canManageUsers, canViewDashboard } from './auth/permissions'
import { RequireAuth, RequireRole } from './auth/RouteGuards'
import AppShell from './components/AppShell'
import DashboardPage from './pages/dashboard/DashboardPage'
import LoginPage from './pages/LoginPage'
import ShuttlePage from './pages/shuttle/ShuttlePage'
import UsersPage from './pages/users/UsersPage'
import WarehousePage from './pages/warehouse/WarehousePage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/warehouse" replace />} />
          <Route path="/warehouse" element={<WarehousePage />} />
          <Route path="/shuttle" element={<ShuttlePage />} />

          <Route element={<RequireRole allow={canViewDashboard} />}>
            <Route path="/dashboard" element={<DashboardPage />} />
          </Route>

          <Route element={<RequireRole allow={canManageUsers} />}>
            <Route path="/users" element={<UsersPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}