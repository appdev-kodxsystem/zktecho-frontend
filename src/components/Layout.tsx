import { CalendarDays, Clock, Settings, Users, Wallet } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useStore } from '../store'

const links = [
  { to: '/', label: 'Today', icon: Clock },
  { to: '/attendance', label: 'Attendance', icon: CalendarDays },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/payroll', label: 'Payroll', icon: Wallet },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function Layout() {
  const { settings, pending } = useStore()
  const { pathname } = useLocation()
  // Braces matter: newer browsers return a Promise from scrollTo, which React would treat as a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <img src="/icon.svg" alt="" width="32" height="32" />
          <div>
            <strong title={settings.restaurant}>{settings.restaurant}</strong>
            <span>Staff attendance</span>
          </div>
        </div>
        <nav aria-label="Main">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'}>
              <Icon size={19} aria-hidden />
              <span>{label}</span>
              {to === '/employees' && pending.length > 0 && (
                <b className="count" aria-label={`${pending.length} need details`}>
                  {pending.length}
                </b>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <p className="side-note">
            <strong>Demo data</strong>
            The ZKTeco machine is not connected yet.
          </p>
        </div>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
