import { CircleCheck } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError } from './api'
import { useAuth } from './auth'
import { needsSetup, punchKey, type PunchIndex, type Records } from './lib/attendance'
import { cleanTheme } from './lib/theme'
import type { Branding, Employee, Leave, Now, OrgAdmin, OrgSummary, Punch, Role, Settings } from './types'

interface Loaded {
  now: Now
  months: string[]
  settings: Settings
  all: Employee[]
  punches: PunchIndex
  leaves: Record<string, Leave>
}

export interface Store extends StoreExtras {
  now: Now
  /** Months with data, newest first. */
  months: string[]
  records: Records
  /** Current employees with a name, shift and salary. */
  employees: Employee[]
  /** The same, plus removed ones. Use it for past days and payroll. */
  everyone: Employee[]
  removed: Employee[]
  /** Enrolled on the machine, still waiting for details. */
  pending: Employee[]
  settings: Settings
  /** Who is signed in. */
  role: Role
  userName: string
  /** The signed-in employee's own record. Managers have none. */
  ownEmployeeId: string | null
  /** Admins and super admins. */
  isManager: boolean
  /** Every change below is saved on the server. Each throws a readable error if it fails. */
  saveEmployee: (e: Employee) => Promise<void>
  /** Adds a person by their machine user ID, for when the machine is not connected. */
  addEmployee: (id: string) => Promise<void>
  removeEmployee: (id: string, lastDay: string) => Promise<void>
  restoreEmployee: (id: string) => Promise<void>
  markLeave: (id: string, date: string, reason: string) => Promise<void>
  cancelLeave: (id: string, date: string) => Promise<void>
  saveSettings: (s: Settings) => Promise<void>
  /** Loads the latest from the server. */
  refresh: () => Promise<void>
  /** Shows a short confirmation at the bottom of the screen. */
  notify: (message: string) => void
}

export interface StoreExtras {
  /** True when signed in to the backend. False in the standalone demo. */
  connected: boolean
  /** Demo only: look at the app as another role. */
  setDemoRole?: (r: Role) => void
  /** Demo only: put the sample data back. */
  resetDemo?: () => void
  /** True when the super admin looks after several businesses. */
  multiOrg: boolean
  /** The business being looked at. */
  org: { id: string; name: string }
  /** Every business. A super admin sees all of them; anyone else just their own. */
  orgs: OrgSummary[]
  adminsOf: (orgId: string) => OrgAdmin[]
  /** Super admin only. These throw a readable message if they fail. */
  switchOrg?: (orgId: string) => void
  createOrg?: (input: { name: string; adminName: string; adminEmail: string; adminPassword: string }) => Promise<string>
  deleteOrg?: (orgId: string) => Promise<void>
  saveBranding?: (orgId: string, b: Branding) => Promise<void>
  addAdmin?: (orgId: string, input: { name: string; email: string; password: string }) => Promise<void>
  setAdminActive?: (orgId: string, adminId: string, active: boolean) => Promise<void>
  removeAdmin?: (orgId: string, adminId: string) => Promise<void>
  resetAdminPassword?: (orgId: string, adminId: string, password: string) => Promise<void>
}

export const roleText: Record<Role, string> = { admin: 'Admin', superadmin: 'Super admin', employee: 'Employee' }

export const Context = createContext<Store | null>(null)
/** New punches arrive from the machine all day, so the screens re-read this often. */
const REFRESH_EVERY = 60_000

interface Payload {
  now: Now
  months: string[]
  settings: Settings
  employees: Employee[]
  punches: Punch[]
  leaves: (Leave & { employeeId: string; date: string })[]
}

function shape(p: Payload): Loaded {
  return {
    now: p.now,
    months: p.months,
    settings: p.settings,
    all: p.employees,
    punches: new Map(p.punches.map((x) => [punchKey(x.userId, x.date), x])),
    leaves: Object.fromEntries(p.leaves.map((l) => [punchKey(l.employeeId, l.date), { by: l.by, markedOn: l.markedOn, reason: l.reason }])),
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState('')
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const ticket = ++latest.current
    const payload = await api<Payload>('GET', '/data')
    if (ticket === latest.current) {
      setData(shape(payload))
      setFailed('')
    }
  }, [])

  useEffect(() => {
    refresh().catch((e) => setFailed(e instanceof ApiError ? e.message : 'Could not load the data.'))
    const timer = setInterval(() => {
      if (!document.hidden) refresh().catch(() => {})
    }, REFRESH_EVERY)
    const onShow = () => !document.hidden && refresh().catch(() => {})
    document.addEventListener('visibilitychange', onShow)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [refresh])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const notify = useCallback((message: string) => setToast({ id: Date.now(), message }), [])

  const value = useMemo<Store | null>(() => {
    if (!data) return null
    /** Saves, then reloads so every screen shows exactly what the server now holds. */
    const save = async (method: 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown) => {
      await api(method, path, body)
      await refresh().catch(() => {})
    }
    const everyone = data.all.filter((e) => !needsSetup(e))
    return {
      now: data.now,
      months: data.months,
      records: { punches: data.punches, leaves: data.leaves },
      everyone,
      employees: everyone.filter((e) => !e.removed),
      removed: data.all.filter((e) => e.removed),
      pending: data.all.filter((e) => needsSetup(e) && !e.removed),
      connected: true,
      multiOrg: false,
      org: { id: '1', name: data.settings.restaurant },
      orgs: [],
      adminsOf: () => [],
      settings: { ...data.settings, theme: cleanTheme(data.settings.theme), logo: data.settings.logo ?? null },
      role: user.role,
      userName: user.name,
      ownEmployeeId: user.employeeId,
      isManager: user.role !== 'employee',
      saveEmployee: (e) =>
        save('PUT', `/employees/${encodeURIComponent(e.id)}`, { name: e.name, role: e.role, salary: e.salary, joined: e.joined, schedules: e.schedules }),
      addEmployee: (id) => save('POST', '/employees', { id }),
      removeEmployee: (id, lastDay) => save('POST', `/employees/${encodeURIComponent(id)}/remove`, { lastDay }),
      restoreEmployee: (id) => save('POST', `/employees/${encodeURIComponent(id)}/restore`),
      markLeave: (id, date, reason) => save('PUT', `/employees/${encodeURIComponent(id)}/leaves/${date}`, { reason }),
      cancelLeave: (id, date) => save('DELETE', `/employees/${encodeURIComponent(id)}/leaves/${date}`),
      saveSettings: (s) => save('PUT', '/settings', s),
      refresh,
      notify,
    }
  }, [data, user, refresh, notify])

  if (!value)
    return failed ? (
      <div className="boot">
        <p>{failed}</p>
        <button type="button" className="btn primary" onClick={() => refresh().catch((e) => setFailed(e.message))}>Try again</button>
        <button type="button" className="link" onClick={signOut}>Sign out</button>
      </div>
    ) : (
      <p className="boot" role="status">Loading…</p>
    )

  return (
    <Context.Provider value={value}>
      {children}
      <div className="toasts" role="status">
        {toast && (
          <p className="toast" key={toast.id}>
            <CircleCheck size={18} aria-hidden /> {toast.message}
          </p>
        )}
      </div>
    </Context.Provider>
  )
}

export function useStore() {
  const store = useContext(Context)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}
