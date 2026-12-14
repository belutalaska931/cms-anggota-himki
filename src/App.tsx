import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import ErrorBoundary from './components/ErrorBoundary'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import LoginPage from './pages/LoginPage'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const MembersPage = lazy(() => import('./pages/MembersPage'))
const DpdGovernancePage = lazy(() => import('./pages/DpdGovernancePage'))
const AdminDpdPage = lazy(() => import('./pages/AdminDpdPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const HelpPage = lazy(() => import('./pages/HelpPage'))
const VerifyMemberPage = lazy(() => import('./pages/VerifyMemberPage'))

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#D4A338]" />
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/verify"
          element={
            <Suspense fallback={<PageFallback />}>
              <VerifyMemberPage />
            </Suspense>
          }
        />
        <Route
          path="/verify/:lookupKey"
          element={
            <Suspense fallback={<PageFallback />}>
              <VerifyMemberPage />
            </Suspense>
          }
        />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route
              path="/dashboard"
              element={
                <Suspense fallback={<PageFallback />}>
                  <DashboardPage />
                </Suspense>
              }
            />
            <Route
              path="/anggota"
              element={
                <Suspense fallback={<PageFallback />}>
                  <MembersPage />
                </Suspense>
              }
            />
            <Route
              path="/members"
              element={
                <Suspense fallback={<PageFallback />}>
                  <MembersPage />
                </Suspense>
              }
            />
            <Route
              path="/dpd-governance"
              element={
                <Suspense fallback={<PageFallback />}>
                  <DpdGovernancePage />
                </Suspense>
              }
            />
            <Route
              path="/profil"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ProfilePage initialTab="profil" />
                </Suspense>
              }
            />
            <Route
              path="/pengaturan"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ProfilePage initialTab="keamanan" />
                </Suspense>
              }
            />
            <Route
              path="/petunjuk"
              element={
                <Suspense fallback={<PageFallback />}>
                  <HelpPage />
                </Suspense>
              }
            />
            <Route element={<ProtectedRoute allowedRoles={['superadmin_dpp']} />}>
              <Route
                path="/admin-dpd"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <AdminDpdPage />
                  </Suspense>
                }
              />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </ErrorBoundary>
  )
}
