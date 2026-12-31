import { CircleCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultSettings, demoEmployees, demoNow, demoPunches, months } from './data/mock'
import { needsSetup, punchKey, type PunchIndex } from './lib/attendance'
import { cleanTheme } from './lib/theme'
import { Context, type Store } from './store'
import type { Branding, Employee, Leave, OrgAdmin, Role, Settings } from './types'

/**
 * The standalone app: sample data kept in this browser, no server. You are the owner of one sample business
 * and can look at it as an admin or an employee too.
 */
interface BusinessData {
  all: Employee[]
  settings: Settings
  leaves: Record<string, Leave>
  admins: OrgAdmin[]
}
interface Saved {
  business: BusinessData
  role: Role
}

const KEY = 'attendance-demo-v4'
const OWN_ID = '2'
const demoPunchIndex: PunchIndex = new Map(demoPunches.map((p) => [punchKey(p.userId, p.date), p]))
const today = demoNow.date

const fresh = (): Saved => ({
  role: 'superadmin',
  business: {
    all: demoEmployees, settings: defaultSettings, leaves: {},
    admins: [{ id: 'a1', name: 'Demo Admin', email: 'admin@yourrestaurant.test', active: true, addedOn: today }],
  },
})

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (saved.business && Array.isArray(saved.business.all)) return { ...fresh(), ...saved }
  } catch {
    // Nothing saved yet, or storage is blocked.
  }
  return fresh()
}

const newId = (p: string) => p + Math.random().toString(36).slice(2, 8)
const checkEmail = (email: string) => {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error('Enter a valid email address.')
}
const checkPassword = (p: string) => {
  if (p.length < 8 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) throw new Error('A password needs at least 8 characters, with letters and a number.')
}

export function DemoStoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(load)
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data))
    } catch {
      // Changes last until the page is reloaded.
    }
  }, [data])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  const notify = useCallback((message: string) => setToast({ id: Date.now(), message }), [])

  const value = useMemo<Store>(() => {
    const org = data.business
    const here = (f: (o: BusinessData) => BusinessData) => setData((d) => ({ ...d, business: f(d.business) }))
    const change = (id: string, f: (e: Employee) => Employee) => here((o) => ({ ...o, all: o.all.map((e) => (e.id === id ? f(e) : e)) }))
    const by = data.role === 'employee' ? 'admin' : data.role
    const everyone = org.all.filter((e) => !needsSetup(e))
    const theme = (s: Settings) => ({ ...s, theme: cleanTheme(s.theme), logo: s.logo ?? null })
    const ownerOnly = () => {
      if (data.role !== 'superadmin') throw new Error('Only the owner can do that.')
    }
    return {
      connected: false,
      org: { id: 'o1', name: org.settings.restaurant },
      admins: org.admins,
      now: demoNow,
      months,
      records: { punches: demoPunchIndex, leaves: org.leaves },
      everyone,
      employees: everyone.filter((e) => !e.removed),
      removed: org.all.filter((e) => e.removed),
      pending: org.all.filter((e) => needsSetup(e) && !e.removed),
      settings: theme(org.settings),
      role: data.role,
      userName: 'Demo user',
      ownEmployeeId: data.role === 'employee' ? OWN_ID : null,
      isManager: data.role !== 'employee',
      saveEmployee: async (e) => change(e.id, () => e),
      addEmployee: async (id) => {
        if (!/^[A-Za-z0-9_-]{1,24}$/.test(id)) throw new Error('A machine user ID is letters, numbers, - or _ (up to 24).')
        if (org.all.some((e) => e.id === id)) throw new Error(`User ID ${id} already exists.`)
        here((o) => ({ ...o, all: [...o.all, { id, name: '', role: '', salary: null, joined: today, schedules: [] }] }))
      },
      removeEmployee: async (id, lastDay) => change(id, (e) => ({ ...e, removed: { lastDay, by } })),
      restoreEmployee: async (id) => change(id, (e) => ({ ...e, removed: undefined })),
      deleteEmployeeForever: async (id) =>
        here((o) => ({
          ...o,
          all: o.all.filter((e) => e.id !== id),
          leaves: Object.fromEntries(Object.entries(o.leaves).filter(([k]) => !k.startsWith(`${id}|`))),
        })),
      markLeave: async (id, date, reason) =>
        here((o) => ({ ...o, leaves: { ...o.leaves, [punchKey(id, date)]: { by, markedOn: today, reason } } })),
      cancelLeave: async (id, date) =>
        here((o) => {
          const { [punchKey(id, date)]: _, ...leaves } = o.leaves
          return { ...o, leaves }
        }),
      saveSettings: async (settings) => here((o) => ({ ...o, settings })),
      refresh: async () => {},
      setDemoRole: (role) => setData((d) => ({ ...d, role })),
      resetDemo: () => setData((d) => ({ ...fresh(), role: d.role })),
      saveBranding: async (b: Branding) => {
        if (data.role === 'employee') throw new Error('You cannot change this.')
        if (!b.restaurant.trim()) throw new Error('Enter the business name.')
        here((o) => ({ ...o, settings: { ...o.settings, restaurant: b.restaurant.trim(), logo: b.logo, theme: b.theme } }))
      },
      addAdmin: async ({ name, email, password }) => {
        ownerOnly()
        if (!name.trim()) throw new Error("Enter the admin's name.")
        checkEmail(email)
        checkPassword(password)
        if (org.admins.some((a) => a.email === email.trim().toLowerCase())) throw new Error('An account with this email already exists.')
        here((o) => ({ ...o, admins: [...o.admins, { id: newId('a'), name: name.trim(), email: email.trim().toLowerCase(), active: true, addedOn: today }] }))
      },
      setAdminActive: async (adminId, active) => {
        ownerOnly()
        here((o) => ({ ...o, admins: o.admins.map((a) => (a.id === adminId ? { ...a, active } : a)) }))
      },
      removeAdmin: async (adminId) => {
        ownerOnly()
        here((o) => ({ ...o, admins: o.admins.filter((a) => a.id !== adminId) }))
      },
      resetAdminPassword: async (_adminId, password) => {
        ownerOnly()
        checkPassword(password)
      },
      notify,
    }
  }, [data, notify])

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
