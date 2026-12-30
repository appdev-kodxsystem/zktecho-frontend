import { Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { AttendancePage } from './pages/Attendance'
import { EmployeePage } from './pages/Employee'
import { EmployeesPage } from './pages/Employees'
import { NotFound } from './pages/NotFound'
import { PayrollPage } from './pages/Payroll'
import { SettingsPage } from './pages/Settings'
import { SlipsPage } from './pages/Slips'
import { TodayPage } from './pages/Today'

export function App() {
  return (
    <Routes>
      <Route path="slips" element={<SlipsPage />} />
      <Route element={<Layout />}>
        <Route index element={<TodayPage />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route path="employees" element={<EmployeesPage />} />
        <Route path="employees/:id" element={<EmployeePage />} />
        <Route path="payroll" element={<PayrollPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
