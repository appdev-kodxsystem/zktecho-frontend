import { CircleCheck } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, getOrgChoice, setOrgChoice } from './api'
import { useAuth } from './auth'
import { needsSetup, punchKey, type PunchIndex, type Records } from './lib/attendance'
import { cleanTheme } from './lib/theme'
import type { Branding, Employee, Leave, Now, OrgAdmin, Punch, Role, Settings } from './types'

interface Loaded {
  now: Now
  months: string[]
  settings: Settings
  all: Employee[]
  punches: PunchIndex
  leaves: Record<string, Leave>
  org: Payload['org']
  businesses: { id: number; name: string }[]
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
  /** Admins and owners. */
  isManager: boolean
  /** Every change below is saved on the server. Each throws a readable error if it fails. */
  saveEmployee: (e: Employee) => Promise<void>
  /** Adds a person by their machine user ID, for when the machine is not connected. */
  addEmployee: (id: string) => Promise<void>
  removeEmployee: (id: string, lastDay: string) => Promise<void>
  restoreEmployee: (id: string) => Promise<void>
  /** Deletes a removed person and all their records for good. */
  deleteEmployeeForever: (id: string) => Promise<void>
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
  /** The business. */
  org: { id: string; name: string }
  /** An owner's businesses, for the switcher. Only owners get these. */
  businesses?: { id: string; name: string }[]
  switchBusiness?: (id: string) => void
  addBusiness?: (name: string) => Promise<void>
  /** The business's admins. Only the owner gets any. */
  admins: OrgAdmin[]
  /** Owner only. These throw a readable message if they fail. */
  deleteBusiness?: () => Promise<void>
  /** Owner and admins: the business's name, logo and colours. */
  saveBranding?: (b: Branding) => Promise<void>
  addAdmin?: (input: { name: string; email: string; password: string }) => Promise<void>
  setAdminActive?: (adminId: string, active: boolean) => Promise<void>
  removeAdmin?: (adminId: string) => Promise<void>
  resetAdminPassword?: (adminId: string, password: string) => Promise<void>
}

export const roleText: Record<Role, string> = { admin: 'Admin', superadmin: 'Owner', employee: 'Employee' }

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
  businesses?: { id: number; name: string }[]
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
    businesses: p.businesses ?? [],
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user, signOut } = useAuth()
  const [data, setData] = useState<Loaded | null>(null)
  const [failed, setFailed] = useState('')
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const latest = useRef(0)
  const [admins, setAdmins] = useState<OrgAdmin[]>([])

  const refresh = useCallback(async () => {
    const ticket = ++latest.current
    let payload: Payload
    try {
      payload = await api<Payload>('GET', '/data')
    } catch (e) {
      // The business that was open is gone: fall back to the one they land in.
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

  const isOwner = user.role === 'superadmin'
  const loadAdmins = useCallback(async () => {
    if (!isOwner) return
    const r = await api<{ admins: AdminDto[] }>('GET', '/business/admins')
    setAdmins(r.admins.map(toAdmin))
  }, [isOwner])
  const openId = data?.org?.id
  useEffect(() => {
    loadAdmins().catch(() => {})
  }, [loadAdmins, openId])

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
      org: { id: String(data.org?.id ?? 0), name: data.org?.name ?? '' },
      admins,
      businesses: !isOwner ? undefined : data.businesses.map((b) => ({ id: String(b.id), name: b.name })),
      switchBusiness: !isOwner ? undefined : (id) => {
        setOrgChoice(id)
        refresh().catch(() => {})
      },
      addBusiness: !isOwner ? undefined : async (name) => {
        const r = await api<{ business: { id: number } }>('POST', '/business', { name })
        setOrgChoice(String(r.business.id))
        await refresh()
      },
      deleteBusiness: !isOwner ? undefined : async () => {
        await api('DELETE', '/business')
        setOrgChoice(null)
        // With another business left, go to it; with none, the account went too.
        if (data.businesses.length > 1) await refresh()
        else await signOut()
      },
      saveBranding: async (b) => {
        await api('PUT', '/settings/branding', { name: b.restaurant, logo: b.logo, theme: b.theme })
        await refresh()
      },
      addAdmin: !isOwner ? undefined : async (i) => {
        await api('POST', '/business/admins', i)
        await loadAdmins()
      },
      setAdminActive: !isOwner ? undefined : async (adminId, active) => {
        await api('PATCH', `/business/admins/${adminId}`, { active })
        await loadAdmins()
      },
      removeAdmin: !isOwner ? undefined : async (adminId) => {
        await api('DELETE', `/business/admins/${adminId}`)
        await loadAdmins()
      },
      resetAdminPassword: !isOwner ? undefined : async (adminId, password) => {
        await api('POST', `/business/admins/${adminId}/reset-password`, { password })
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
      deleteEmployeeForever: (id) => save('DELETE', `/employees/${encodeURIComponent(id)}`),
      markLeave: (id, date, reason) => save('PUT', `/employees/${encodeURIComponent(id)}/leaves/${date}`, { reason }),
      cancelLeave: (id, date) => save('DELETE', `/employees/${encodeURIComponent(id)}/leaves/${date}`),
      saveSettings: (s) => save('PUT', '/settings', s),
      refresh,
      notify,
    }
  }, [data, user, isOwner, admins, refresh, loadAdmins, signOut, notify])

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
