import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import ErrorBoundary from './components/ErrorBoundary'
import ProtectedRoute, { FullScreenLoader } from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import LoginPage from './pages/LoginPage'
import { useAuth } from './context/AuthContext'
import { STAFF_ROLES } from './types'

const DashboardPage = lazy(() => import('./pages/DashboardPage'))
const MembersPage = lazy(() => import('./pages/MembersPage'))
const YouthPage = lazy(() => import('./pages/YouthPage'))
const DpdGovernancePage = lazy(() => import('./pages/DpdGovernancePage'))
const HelpdeskPage = lazy(() => import('./pages/HelpdeskPage'))
const AdminDpdPage = lazy(() => import('./pages/AdminDpdPage'))
const ProfilePage = lazy(() => import('./pages/ProfilePage'))
const HelpPage = lazy(() => import('./pages/HelpPage'))
const VerifyMemberPage = lazy(() => import('./pages/VerifyMemberPage'))
const MemberClaimPage = lazy(() => import('./pages/MemberClaimPage'))
const MemberPortalPage = lazy(() => import('./pages/MemberPortalPage'))
const MemberHelpdeskPage = lazy(() => import('./pages/MemberHelpdeskPage'))

function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="h-7 w-7 animate-spin text-[#D4A338]" />
    </div>
  )
}

function RoleHomeRedirect() {
  const { session, profile, loading } = useAuth()
  if (loading) return <FullScreenLoader />
  if (!session) return <Navigate to="/login" replace />
  return <Navigate to={profile?.role === 'member' ? '/my-company' : '/dashboard'} replace />
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/activate-member"
          element={
            <Suspense fallback={<FullScreenLoader />}>
              <MemberClaimPage />
            </Suspense>
          }
        />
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
            <Route index element={<RoleHomeRedirect />} />

            {/* Rute khusus Anggota (Self-Service Member Portal) */}
            <Route element={<ProtectedRoute allowedRoles={['member']} />}>
              <Route
                path="/my-company"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <MemberPortalPage />
                  </Suspense>
                }
              />
              <Route
                path="/member-helpdesk"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <MemberHelpdeskPage />
                  </Suspense>
                }
              />
            </Route>

            {/* Panduan & Pengaturan Akun/Tampilan untuk Pengurus & Anggota */}
            <Route
              path="/help"
              element={
                <Suspense fallback={<PageFallback />}>
                  <HelpPage />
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
              path="/settings"
              element={
                <Suspense fallback={<PageFallback />}>
                  <ProfilePage initialTab="keamanan" />
                </Suspense>
              }
            />

            {/* Rute internal khusus Pengurus DPP & 18 DPD */}
            <Route element={<ProtectedRoute allowedRoles={STAFF_ROLES} />}>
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
                path="/youth"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <YouthPage />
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
                path="/helpdesk"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <HelpdeskPage />
                  </Suspense>
                }
              />
            </Route>

            {/* Rute eksklusif Superadmin IT */}
            <Route element={<ProtectedRoute allowedRoles={['superadmin_dpp']} />}>
              <Route
                path="/admin-dpd"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <AdminDpdPage />
                  </Suspense>
                }
              />
              <Route
                path="/users"
                element={
                  <Suspense fallback={<PageFallback />}>
                    <AdminDpdPage />
                  </Suspense>
                }
              />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<RoleHomeRedirect />} />
      </Routes>
    </ErrorBoundary>
  )
}
