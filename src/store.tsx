import { CircleCheck } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, getOrgChoice, setOrgChoice } from './api'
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
  org: Payload['org']
  orgs: NonNullable<Payload['orgs']>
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
  org: { id: number; name: string } | null
  orgs?: { id: number; name: string; logo: string | null; theme: { brand?: string } | null; employees: number; admins: number }[]
}

interface AdminDto { id: number; name: string; email: string; active: boolean; createdAt: string }
const toAdmin = (a: AdminDto): OrgAdmin => ({ id: String(a.id), name: a.name, email: a.email, active: a.active, addedOn: a.createdAt.slice(0, 10) })

function shape(p: Payload): Loaded {
  return {
    now: p.now,
    months: p.months,
    settings: p.settings,
    all: p.employees,
    punches: new Map(p.punches.map((x) => [punchKey(x.userId, x.date), x])),
    leaves: Object.fromEntries(p.leaves.map((l) => [punchKey(l.employeeId, l.date), { by: l.by, markedOn: l.markedOn, reason: l.reason }])),
    org: p.org,
    orgs: p.orgs ?? [],
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState('')
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const latest = useRef(0)
  const [admins, setAdmins] = useState<Record<string, OrgAdmin[]>>({})
  const asked = useRef(new Set<string>())

  const refresh = useCallback(async () => {
    const ticket = ++latest.current
    let payload: Payload
    try {
      payload = await api<Payload>('GET', '/data')
    } catch (e) {
      // The business that was open was deleted: fall back to the first one.
      if (!(e instanceof ApiError && e.status === 404 && getOrgChoice())) throw e
      setOrgChoice(null)
      payload = await api<Payload>('GET', '/data')
    }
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

  const loadAdmins = useCallback(async (orgId: string) => {
    const r = await api<{ admins: AdminDto[] }>('GET', `/organizations/${orgId}/admins`)
    setAdmins((a) => ({ ...a, [orgId]: r.admins.map(toAdmin) }))
  }, [])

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
      multiOrg: user.role === 'superadmin',
      org: { id: String(data.org?.id ?? 0), name: data.org?.name ?? 'No business yet' },
      orgs: data.orgs.map((o) => ({ id: String(o.id), name: o.name, logo: o.logo, brand: o.theme?.brand ?? '#12372d', employees: o.employees, admins: o.admins })),
      adminsOf: (orgId) => {
        // Fetched the first time a business's admins are asked for.
        if (!asked.current.has(orgId)) {
          asked.current.add(orgId)
          queueMicrotask(() => loadAdmins(orgId).catch(() => asked.current.delete(orgId)))
        }
        return admins[orgId] ?? []
      },
      switchOrg: user.role !== 'superadmin' ? undefined : (id) => {
        setOrgChoice(id)
        refresh().catch(() => {})
      },
      createOrg: user.role !== 'superadmin' ? undefined : async ({ name, adminName, adminEmail, adminPassword }) => {
        const r = await api<{ organization: { id: number } }>('POST', '/organizations', { name, admin: { name: adminName, email: adminEmail, password: adminPassword } })
        await refresh().catch(() => {})
        return String(r.organization.id)
      },
      deleteOrg: user.role !== 'superadmin' ? undefined : async (id) => {
        await api('DELETE', `/organizations/${id}`)
        if (getOrgChoice() === id) setOrgChoice(null)
        asked.current.delete(id)
        await refresh().catch(() => {})
      },
      saveBranding: async (orgId, b) => {
        const body = { name: b.restaurant, logo: b.logo, theme: b.theme }
        if (user.role === 'superadmin') await api('PUT', `/organizations/${orgId}/branding`, body)
        else await api('PUT', '/settings/branding', body)
        await refresh()
      },
      addAdmin: user.role !== 'superadmin' ? undefined : async (orgId, i) => {
        await api('POST', `/organizations/${orgId}/admins`, i)
        await Promise.all([loadAdmins(orgId), refresh().catch(() => {})])
      },
      setAdminActive: user.role !== 'superadmin' ? undefined : async (orgId, adminId, active) => {
        await api('PATCH', `/organizations/${orgId}/admins/${adminId}`, { active })
        await loadAdmins(orgId)
      },
      removeAdmin: user.role !== 'superadmin' ? undefined : async (orgId, adminId) => {
        await api('DELETE', `/organizations/${orgId}/admins/${adminId}`)
        await Promise.all([loadAdmins(orgId), refresh().catch(() => {})])
      },
      resetAdminPassword: user.role !== 'superadmin' ? undefined : async (orgId, adminId, password) => {
        await api('POST', `/organizations/${orgId}/admins/${adminId}/reset-password`, { password })
      },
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
  }, [data, user, admins, refresh, loadAdmins, notify])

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
