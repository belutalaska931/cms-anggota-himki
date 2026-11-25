import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import LoginPage from './pages/LoginPage'
import DashboardPage from './pages/DashboardPage'
import MembersPage from './pages/MembersPage'
import AdminDpdPage from './pages/AdminDpdPage'
import SettingsPage from './pages/SettingsPage'
import HelpPage from './pages/HelpPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/anggota" element={<MembersPage />} />
          <Route path="/pengaturan" element={<SettingsPage />} />
          <Route path="/petunjuk" element={<HelpPage />} />
          <Route element={<ProtectedRoute allowedRoles={['superadmin_dpp']} />}>
            <Route path="/admin-dpd" element={<AdminDpdPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
