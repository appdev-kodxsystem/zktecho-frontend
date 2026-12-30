import { Building2, CircleUser, CalendarDays, Clock, LogOut, Settings, ShieldCheck, UserCog, Users, Wallet } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthOptional } from '../auth'
import { Avatar } from './Avatar'
import { Select } from './Select'
import { useProfile } from '../lib/profile'
import { roleText, useStore } from '../store'
import type { Role } from '../types'

const managerLinks = [
  { to: '/', label: 'Today', icon: Clock },
  { to: '/attendance', label: 'Attendance', icon: CalendarDays },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/payroll', label: 'Payroll', icon: Wallet },
  { to: '/organizations', label: 'Businesses', icon: Building2 },
  { to: '/admins', label: 'Admins', icon: ShieldCheck },
  { to: '/accounts', label: 'Accounts', icon: UserCog },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/account', label: 'My account', icon: CircleUser },
]
const employeeLinks = [{ to: '/me', label: 'My attendance', icon: CalendarDays }, { to: '/account', label: 'My account', icon: CircleUser }]

export function Layout() {
  const { settings, pending, isManager, role, userName, connected, setDemoRole, multiOrg, orgs, org, switchOrg } = useStore()
  const navigate = useNavigate()
  const auth = useAuthOptional()
  const [profile] = useProfile(auth ? `user-${auth.user.id}` : `demo-${role}`)
  const shownName = profile.name || userName
  const { pathname } = useLocation()
  const links = isManager ? managerLinks.filter((l) => (l.to !== '/accounts' || connected) && (l.to !== '/organizations' || (multiOrg && role === 'superadmin')) && (l.to !== '/admins' || (multiOrg && role === 'superadmin'))) : employeeLinks
  // Braces matter: newer browsers return a Promise from scrollTo, which React would treat as a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  useEffect(() => {
    document.title = `${settings.restaurant} · Staff attendance`
  }, [settings.restaurant])

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <span className="brand-tile"><img src={settings.logo ?? '/icon.svg'} alt="" /></span>
          <div>
            <strong title={settings.restaurant}>{settings.restaurant}</strong>
            <span>Staff attendance</span>
          </div>
        </div>
        {multiOrg && role === 'superadmin' && orgs.length > 1 && (
          <div className="org-switch"><span id="org-switch-label">Business</span>
            <Select label="Business" value={org.id} onChange={(id) => { switchOrg?.(id); navigate('/') }}
              options={orgs.map((o) => ({ value: o.id, label: o.name }))} />
          </div>
        )}
        <nav aria-label="Main" style={{ '--n': links.length } as React.CSSProperties}>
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
          {auth ? (
            <>
              <NavLink to="/account" className="side-me">
                <Avatar name={shownName} src={profile.avatar} size={34} />
                <span><strong title={shownName}>{shownName}</strong>{roleText[role]}</span>
              </NavLink>
              <div className="side-actions">
                <button type="button" onClick={auth.signOut}><LogOut size={15} aria-hidden /> Sign out</button>
              </div>
            </>
          ) : (
            <>
              <NavLink to="/account" className="side-me">
                <Avatar name={shownName} src={profile.avatar} size={34} />
                <span><strong title={shownName}>{shownName}</strong>{roleText[role]} · demo data</span>
              </NavLink>
              <div className="demo-role"><span>View as</span>
                <Select label="View as" value={role} onChange={(r) => setDemoRole?.(r as Role)}
                  options={[{ value: 'superadmin', label: 'Super admin' }, { value: 'admin', label: 'Admin' }, { value: 'employee', label: 'Employee' }]} />
              </div>
            </>
          )}
        </div>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  )
}
