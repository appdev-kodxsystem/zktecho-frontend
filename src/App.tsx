import { Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { Layout } from './components/Layout'
import { AttendancePage } from './pages/Attendance'
import { EmployeePage } from './pages/Employee'
import { EmployeesPage } from './pages/Employees'
import { NotFound } from './pages/NotFound'
import { PayrollPage } from './pages/Payroll'
import { SettingsPage } from './pages/Settings'
import { SlipsPage } from './pages/Slips'
import { TodayPage } from './pages/Today'
import { ProfilePage } from './pages/Profile'
import { AdminsPage, OrganizationPage, OrganizationsPage } from './pages/Organizations'
import { UsersPage } from './pages/Users'
import { useEffect } from 'react'
import { applyTheme } from './lib/theme'
import { useStore } from './store'

/** Managers see the whole app. An employee sees only their own page. */
function Managers({ children }: { children: ReactNode }) {
  const { isManager } = useStore()
  return isManager ? children : <Navigate to="/me" replace />
}

/** Only the super admin looks after several businesses. */
function SuperOnly({ children }: { children: ReactNode }) {
  const { role, multiOrg } = useStore()
  return role === 'superadmin' && multiOrg ? children : <Navigate to="/" replace />
}

function OwnPage() {
  const { isManager, ownEmployeeId } = useStore()
  if (isManager) return <Navigate to="/" replace />
  return <EmployeePage id={ownEmployeeId ?? ''} />
}

/** Puts the admin's chosen colours on the page whenever they change. */
function ThemeSync() {
  const { settings } = useStore()
  useEffect(() => {
    applyTheme(settings.theme)
  }, [settings.theme])
  return null
}

export function App() {
  return (
    <>
    <ThemeSync />
    <Routes>
      <Route path="slips" element={<SlipsPage />} />
      <Route element={<Layout />}>
        <Route path="account" element={<ProfilePage />} />
        <Route path="me" element={<OwnPage />} />
        <Route index element={<Managers><TodayPage /></Managers>} />
        <Route path="attendance" element={<Managers><AttendancePage /></Managers>} />
        <Route path="employees" element={<Managers><EmployeesPage /></Managers>} />
        <Route path="employees/:id" element={<Managers><EmployeePage /></Managers>} />
        <Route path="payroll" element={<Managers><PayrollPage /></Managers>} />
        <Route path="admins" element={<SuperOnly><AdminsPage /></SuperOnly>} />
        <Route path="organizations" element={<SuperOnly><OrganizationsPage /></SuperOnly>} />
        <Route path="organizations/:id" element={<SuperOnly><OrganizationPage /></SuperOnly>} />
        <Route path="accounts" element={<Managers><UsersPage /></Managers>} />
        <Route path="settings" element={<Managers><SettingsPage /></Managers>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  )
}
