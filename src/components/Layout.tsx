import { CircleUser, CalendarDays, Clock, LogOut, Settings, ShieldCheck, UserCog, Users, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuthOptional } from '../auth'
import { Avatar } from './Avatar'
import { Modal } from './Modal'
import { Select } from './Select'
import { useProfile } from '../lib/profile'
import { roleText, useStore } from '../store'
import type { Role } from '../types'

const managerLinks = [
  { to: '/', label: 'Today', icon: Clock },
  { to: '/attendance', label: 'Attendance', icon: CalendarDays },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/payroll', label: 'Payroll', icon: Wallet },
  { to: '/admins', label: 'Admins', icon: ShieldCheck },
  { to: '/accounts', label: 'Accounts', icon: UserCog },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/account', label: 'My account', icon: CircleUser },
]
const employeeLinks = [{ to: '/me', label: 'My attendance', icon: CalendarDays }, { to: '/account', label: 'My account', icon: CircleUser }]

const ADD = '__add'

export function Layout() {
  const { settings, pending, isManager, role, userName, connected, setDemoRole, org, businesses, switchBusiness, addBusiness, notify } = useStore()
  const [adding, setAdding] = useState(false)
  const navigate = useNavigate()
  const auth = useAuthOptional()
  const [profile] = useProfile(auth ? `user-${auth.user.id}` : `demo-${role}`)
  const shownName = profile.name || userName
  const { pathname } = useLocation()
  const links = isManager ? managerLinks.filter((l) => (l.to !== '/accounts' || connected) && l.to !== '/admins' || role === 'superadmin') : employeeLinks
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
        {businesses && addBusiness && (
          <div className="org-switch"><span id="org-switch-label">Business</span>
            <Select label="Business" value={org.id}
              onChange={(id) => { if (id === ADD) setAdding(true); else { switchBusiness?.(id); navigate('/') } }}
              options={[...businesses.map((b) => ({ value: b.id, label: b.name })), { value: ADD, label: '+ Add another business' }]} />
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
                  options={[{ value: 'superadmin', label: 'Owner' }, { value: 'admin', label: 'Admin' }, { value: 'employee', label: 'Employee' }]} />
              </div>
            </>
          )}
        </div>
      </aside>
      {adding && addBusiness && (
        <AddBusiness onClose={() => setAdding(false)}
          onAdd={async (name) => { await addBusiness(name); notify(`${name.trim()} was added. You are in it now.`); navigate('/') }} />
      )}
      <main>
        <Outlet />
      </main>
    </div>
  )
}

function AddBusiness({ onAdd, onClose }: { onAdd: (name: string) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState('')
  return (
    <Modal small title="Add another business" sub="You will own it too. Its employees, attendance and admins are kept apart from your other businesses." action="Add business" onClose={onClose}
      onConfirm={() => onAdd(name)}>
      <label className="field">Business name
        <input required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
      </label>
    </Modal>
  )
}
