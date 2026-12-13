import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import {
  GuestOnly,
  RequireAuth,
  RoleHomeRedirect,
} from './components/RouteGuards'
import { AuthProvider } from './context/AuthContext'
import { SchedulingProvider } from './context/SchedulingContext'
import { CancelConfirmPage } from './pages/CancelConfirmPage'
import { CancelSuccessPage } from './pages/CancelSuccessPage'
import { DashboardPage } from './pages/DashboardPage'
import { GuidePage } from './pages/GuidePage'
import { LoginPage } from './pages/LoginPage'
import { MasterDataPage } from './pages/admin/MasterDataPage'
import { StaffManagementPage } from './pages/admin/StaffManagementPage'
import { OwnerChangeLogsPage } from './pages/owner/OwnerChangeLogsPage'
import { OwnerDashboardPage } from './pages/owner/OwnerDashboardPage'
import { OwnerHistoryPage } from './pages/owner/OwnerHistoryPage'
import { OwnerScheduleCalendarPage } from './pages/owner/OwnerScheduleCalendarPage'
import { PsychologistAvailabilityPage } from './pages/PsychologistAvailabilityPage'
import { RegisterPage } from './pages/RegisterPage'
import { ScheduleCalendarPage } from './pages/ScheduleCalendarPage'
import { ScheduleFormPage } from './pages/ScheduleFormPage'
import { ServiceHistoryPage } from './pages/ServiceHistoryPage'
import { SettingsPage } from './pages/SettingsPage'
import { StaffAvailabilityPage } from './pages/staff/StaffAvailabilityPage'
import { StaffDashboardPage } from './pages/staff/StaffDashboardPage'
import { StaffHistoryPage } from './pages/staff/StaffHistoryPage'
import { StaffScheduleCalendarPage } from './pages/staff/StaffScheduleCalendarPage'
import { UserDataPage } from './pages/UserDataPage'
import { Role } from './types/scheduling'

const queryClient = new QueryClient()

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SchedulingProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<RoleHomeRedirect />} />

              {/* Public guest-only auth routes */}
              <Route element={<GuestOnly />}>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
              </Route>

              {/* ADMIN protected routes */}
              <Route element={<RequireAuth allowedRoles={[Role.ADMIN]} />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/schedules" element={<ScheduleCalendarPage />} />
                <Route path="/schedule/new" element={<ScheduleFormPage />} />
                <Route
                  path="/schedule/:id/edit"
                  element={<ScheduleFormPage />}
                />
                <Route
                  path="/schedule/:id/cancel"
                  element={<CancelConfirmPage />}
                />
                <Route
                  path="/schedule/cancelled"
                  element={<CancelSuccessPage />}
                />
                <Route
                  path="/availability"
                  element={<PsychologistAvailabilityPage />}
                />
                <Route path="/history" element={<ServiceHistoryPage />} />
                <Route path="/admin/master-data" element={<MasterDataPage />} />
                <Route path="/admin/staff" element={<StaffManagementPage />} />
                <Route path="/user-data" element={<UserDataPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/guide" element={<GuidePage />} />
              </Route>

              {/* STAFF protected routes */}
              <Route element={<RequireAuth allowedRoles={[Role.STAFF]} />}>
                <Route path="/staff" element={<StaffDashboardPage />} />
                <Route
                  path="/staff/schedules"
                  element={<StaffScheduleCalendarPage />}
                />
                <Route
                  path="/staff/availability"
                  element={<StaffAvailabilityPage />}
                />
                <Route path="/staff/history" element={<StaffHistoryPage />} />
                <Route path="/staff/user-data" element={<UserDataPage />} />
                <Route path="/staff/settings" element={<SettingsPage />} />
                <Route path="/staff/guide" element={<GuidePage />} />
              </Route>

              {/* OWNER protected routes */}
              <Route element={<RequireAuth allowedRoles={[Role.OWNER]} />}>
                <Route path="/owner" element={<OwnerDashboardPage />} />
                <Route
                  path="/owner/schedules"
                  element={<OwnerScheduleCalendarPage />}
                />
                <Route
                  path="/owner/availability"
                  element={<PsychologistAvailabilityPage />}
                />
                <Route
                  path="/owner/change-logs"
                  element={<OwnerChangeLogsPage />}
                />
                <Route path="/owner/history" element={<OwnerHistoryPage />} />
                <Route path="/owner/user-data" element={<UserDataPage />} />
                <Route path="/owner/settings" element={<SettingsPage />} />
                <Route path="/owner/guide" element={<GuidePage />} />
              </Route>

              <Route path="*" element={<RoleHomeRedirect />} />
            </Routes>
          </BrowserRouter>
        </SchedulingProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}

export default App

