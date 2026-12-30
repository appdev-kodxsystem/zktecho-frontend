import { CircleCheck } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultSettings, demoEmployees, demoNow, demoPunches, months } from './data/mock'
import { needsSetup, punchKey, type PunchIndex } from './lib/attendance'
import { cleanTheme, presets } from './lib/theme'
import { Context, type Store } from './store'
import type { Branding, Employee, Leave, OrgAdmin, Role, Settings } from './types'

/**
 * The standalone app: sample data kept in this browser, no server. It behaves like the real thing would for a
 * platform with several businesses: the super admin creates a business, adds its admins, and sets its look.
 */
interface OrgData {
  id: string
  all: Employee[]
  settings: Settings
  leaves: Record<string, Leave>
  admins: OrgAdmin[]
}
interface Saved {
  orgs: OrgData[]
  currentOrgId: string
  role: Role
}

const KEY = 'attendance-demo-v3'
const OWN_ID = '2'
const none: PunchIndex = new Map()
const demoPunchIndex: PunchIndex = new Map(demoPunches.map((p) => [punchKey(p.userId, p.date), p]))
const today = demoNow.date

const fresh = (): Saved => ({
  currentOrgId: 'o1',
  role: 'superadmin',
  orgs: [
    {
      id: 'o1', all: demoEmployees, settings: defaultSettings, leaves: {},
      admins: [{ id: 'a1', name: 'Demo Admin', email: 'admin@yourrestaurant.test', active: true, addedOn: today }],
    },
    {
      id: 'o2', all: [], leaves: {},
      settings: { ...defaultSettings, restaurant: 'Second Business', deviceIp: '', theme: presets[1].theme },
      admins: [{ id: 'a2', name: 'Sara Khan', email: 'sara@second.test', active: true, addedOn: today }],
    },
  ],
})

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (Array.isArray(saved.orgs) && saved.orgs.length) return { ...fresh(), ...saved }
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
    const org = data.orgs.find((o) => o.id === data.currentOrgId) ?? data.orgs[0]
    const edit = (id: string, f: (o: OrgData) => OrgData) =>
      setData((d) => ({ ...d, orgs: d.orgs.map((o) => (o.id === id ? f(o) : o)) }))
    const here = (f: (o: OrgData) => OrgData) => edit(org.id, f)
    const change = (id: string, f: (e: Employee) => Employee) => here((o) => ({ ...o, all: o.all.map((e) => (e.id === id ? f(e) : e)) }))
    const by = data.role === 'employee' ? 'admin' : data.role
    const everyone = org.all.filter((e) => !needsSetup(e))
    const theme = (s: Settings) => ({ ...s, theme: cleanTheme(s.theme), logo: s.logo ?? null })
    const orgOf = (id: string) => {
      const o = data.orgs.find((x) => x.id === id)
      if (!o) throw new Error('That business no longer exists.')
      return o
    }
    const superOnly = () => {
      if (data.role !== 'superadmin') throw new Error('Only the super admin can do that.')
    }
    return {
      connected: false,
      multiOrg: true,
      org: { id: org.id, name: org.settings.restaurant },
      orgs: (data.role === 'superadmin' ? data.orgs : [org]).map((o) => ({
        id: o.id, name: o.settings.restaurant, logo: o.settings.logo ?? null, brand: cleanTheme(o.settings.theme).brand,
        employees: o.all.filter((e) => !needsSetup(e) && !e.removed).length, admins: o.admins.length,
      })),
      adminsOf: (id) => data.orgs.find((o) => o.id === id)?.admins ?? [],
      now: demoNow,
      months,
      records: { punches: org.id === 'o1' ? demoPunchIndex : none, leaves: org.leaves },
      everyone,
      employees: everyone.filter((e) => !e.removed),
      removed: org.all.filter((e) => e.removed),
      pending: org.all.filter((e) => needsSetup(e) && !e.removed),
      settings: theme(org.settings),
      role: data.role,
      userName: 'Demo user',
      ownEmployeeId: data.role === 'employee' && org.id === 'o1' ? OWN_ID : null,
      isManager: data.role !== 'employee',
      saveEmployee: async (e) => change(e.id, () => e),
      addEmployee: async (id) => {
        if (!/^[A-Za-z0-9_-]{1,24}$/.test(id)) throw new Error('A machine user ID is letters, numbers, - or _ (up to 24).')
        if (org.all.some((e) => e.id === id)) throw new Error(`User ID ${id} already exists.`)
        here((o) => ({ ...o, all: [...o.all, { id, name: '', role: '', salary: null, joined: today, schedules: [] }] }))
      },
      removeEmployee: async (id, lastDay) => change(id, (e) => ({ ...e, removed: { lastDay, by } })),
      restoreEmployee: async (id) => change(id, (e) => ({ ...e, removed: undefined })),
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
      switchOrg: (id) => setData((d) => (d.orgs.some((o) => o.id === id) ? { ...d, currentOrgId: id } : d)),
      createOrg: async ({ name, adminName, adminEmail, adminPassword }) => {
        superOnly()
        if (!name.trim()) throw new Error('Enter the business name.')
        if (!adminName.trim()) throw new Error("Enter the admin's name.")
        checkEmail(adminEmail)
        checkPassword(adminPassword)
        if (data.orgs.some((o) => o.settings.restaurant.trim().toLowerCase() === name.trim().toLowerCase()))
          throw new Error('There is already a business with that name.')
        const id = newId('o')
        const created: OrgData = {
          id, all: [], leaves: {},
          settings: { ...defaultSettings, restaurant: name.trim(), deviceIp: '' },
          admins: [{ id: newId('a'), name: adminName.trim(), email: adminEmail.trim().toLowerCase(), active: true, addedOn: today }],
        }
        setData((d) => ({ ...d, orgs: [...d.orgs, created] }))
        return id
      },
      deleteOrg: async (id) => {
        superOnly()
        if (data.orgs.length <= 1) throw new Error('You need at least one business.')
        orgOf(id)
        setData((d) => {
          const orgs = d.orgs.filter((o) => o.id !== id)
          return { ...d, orgs, currentOrgId: d.currentOrgId === id ? orgs[0].id : d.currentOrgId }
        })
      },
      saveBranding: async (id, b: Branding) => {
        if (data.role === 'employee') throw new Error('You cannot change this.')
        if (!b.restaurant.trim()) throw new Error('Enter the business name.')
        orgOf(id)
        edit(id, (o) => ({ ...o, settings: { ...o.settings, restaurant: b.restaurant.trim(), logo: b.logo, theme: b.theme } }))
      },
      addAdmin: async (id, { name, email, password }) => {
        superOnly()
        const o = orgOf(id)
        if (!name.trim()) throw new Error("Enter the admin's name.")
        checkEmail(email)
        checkPassword(password)
        if (data.orgs.some((x) => x.admins.some((a) => a.email === email.trim().toLowerCase())))
          throw new Error('An account with this email already exists.')
        edit(o.id, (x) => ({ ...x, admins: [...x.admins, { id: newId('a'), name: name.trim(), email: email.trim().toLowerCase(), active: true, addedOn: today }] }))
      },
      setAdminActive: async (id, adminId, active) => {
        superOnly()
        edit(id, (o) => ({ ...o, admins: o.admins.map((a) => (a.id === adminId ? { ...a, active } : a)) }))
      },
      removeAdmin: async (id, adminId) => {
        superOnly()
        edit(id, (o) => ({ ...o, admins: o.admins.filter((a) => a.id !== adminId) }))
      },
      resetAdminPassword: async (_id, _adminId, password) => {
        superOnly()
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
