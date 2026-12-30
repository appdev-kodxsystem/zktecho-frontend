import { CircleCheck } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultSettings, demoEmployees, demoNow, demoPunches } from './data/mock'
import { needsSetup, punchKey, type PunchIndex, type Records } from './lib/attendance'
import type { Employee, Leave, Now, Role, Settings } from './types'

interface Saved {
  all: Employee[]
  settings: Settings
  leaves: Record<string, Leave>
  role: Role
}

interface Store {
  now: Now
  records: Records
  /** Current employees with a name, shift and salary. */
  employees: Employee[]
  /** The same, plus removed ones. Use it for past days and payroll. */
  everyone: Employee[]
  removed: Employee[]
  /** Enrolled on the machine, still waiting for details. */
  pending: Employee[]
  settings: Settings
  role: Role
  setRole: (r: Role) => void
  saveEmployee: (e: Employee) => void
  removeEmployee: (id: string, lastDay: string) => void
  restoreEmployee: (id: string) => void
  markLeave: (id: string, date: string, reason: string) => void
  cancelLeave: (id: string, date: string) => void
  saveSettings: (s: Settings) => void
  resetDemo: () => void
  /** Shows a short confirmation at the bottom of the screen. */
  notify: (message: string) => void
}

export const roleText: Record<Role, string> = { admin: 'Admin', superadmin: 'Super admin' }

const KEY = 'attendance-demo-v1'
const Context = createContext<Store | null>(null)
const fresh = (): Saved => ({ all: demoEmployees, settings: defaultSettings, leaves: {}, role: 'admin' })

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '')
    if (saved.all && saved.settings) return { ...fresh(), ...saved, role: 'admin' } // until there is a login
  } catch {
    // Nothing saved yet, or storage is blocked.
  }
  return fresh()
}

const punches: PunchIndex = new Map(demoPunches.map((p) => [punchKey(p.userId, p.date), p]))

export function StoreProvider({ children }: { children: ReactNode }) {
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
    const change = (id: string, f: (e: Employee) => Employee) =>
      setData((d) => ({ ...d, all: d.all.map((e) => (e.id === id ? f(e) : e)) }))
    const everyone = data.all.filter((e) => !needsSetup(e))
    return {
      now: demoNow,
      records: { punches, leaves: data.leaves },
      everyone,
      employees: everyone.filter((e) => !e.removed),
      removed: data.all.filter((e) => e.removed),
      pending: data.all.filter((e) => needsSetup(e) && !e.removed),
      settings: data.settings,
      role: data.role,
      setRole: (role) => setData((d) => ({ ...d, role })),
      saveEmployee: (e) => change(e.id, () => e),
      removeEmployee: (id, lastDay) => change(id, (e) => ({ ...e, removed: { lastDay, by: data.role } })),
      restoreEmployee: (id) => change(id, (e) => ({ ...e, removed: undefined })),
      markLeave: (id, date, reason) =>
        setData((d) => ({
          ...d,
          leaves: { ...d.leaves, [punchKey(id, date)]: { by: d.role, markedOn: demoNow.date, reason } },
        })),
      cancelLeave: (id, date) =>
        setData((d) => {
          const { [punchKey(id, date)]: _, ...leaves } = d.leaves
          return { ...d, leaves }
        }),
      saveSettings: (settings) => setData((d) => ({ ...d, settings })),
      resetDemo: () => setData((d) => ({ ...fresh(), role: d.role })),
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

export function useStore() {
  const store = useContext(Context)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}
