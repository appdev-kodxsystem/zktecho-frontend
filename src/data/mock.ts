/**
 * Demo data standing in for the backend and the ZKTeco machine.
 * Replace what this file exports with API calls; nothing else knows it is fake.
 */
import { addDays, addMonths, monthOf, toISO, weekday } from '../lib/time'
import { defaultTheme } from '../lib/theme'
import type { Employee, Now, Punch, Settings, ShiftId } from '../types'

/** Today's real date, held at 6:40 PM so both shifts always have arrivals to show. */
export const demoNow: Now = { date: toISO(new Date()), minutes: 18 * 60 + 40 }

const thisMonth = monthOf(demoNow.date)
/** Months with data, newest first. */
export const months = [thisMonth, addMonths(thisMonth, -1), addMonths(thisMonth, -2)]
const firstDay = `${months[2]}-01`

export const defaultSettings: Settings = {
  restaurant: 'Your Restaurant',
  shifts: {
    morning: { id: 'morning', name: 'Morning', start: 9 * 60, end: 17 * 60 },
    evening: { id: 'evening', name: 'Evening', start: 17 * 60, end: 1 * 60 },
  },
  graceMinutes: 15,
  dayBasis: 'calendar',
  lateRule: 'minute',
  lateFixedAmount: 200,
  lateCount: 3,
  lateCountDays: 0.5,
  deviceIp: '192.168.1.201',
  devicePort: '4370',
  theme: defaultTheme,
  logo: null,
}

/** name, role, shift, salary, weekly off, how often late (0 to 1) */
const staff: [string, string, ShiftId, number, number, number][] = [
  ['Imran Qureshi', 'Head chef', 'morning', 95000, 1, 0.05],
  ['Bilal Ahmed', 'Line cook', 'morning', 52000, 2, 0.35],
  ['Sana Tariq', 'Cashier', 'morning', 45000, 0, 0.08],
  ['Usman Ghani', 'Waiter', 'morning', 38000, 2, 0.22],
  ['Kashif Mehmood', 'Waiter', 'morning', 38000, 4, 0.12],
  ['Nadia Aslam', 'Floor manager', 'morning', 70000, 5, 0.03],
  ['Waqas Hussain', 'Kitchen helper', 'morning', 34000, 1, 0.28],
  ['Tahir Mahmood', 'Dishwasher', 'morning', 32000, 6, 0.1],
  ['Rizwan Shah', 'Tandoor chef', 'morning', 60000, 2, 0.15],
  ['Faisal Iqbal', 'Sous chef', 'evening', 78000, 1, 0.06],
  ['Hamza Yousaf', 'Line cook', 'evening', 52000, 2, 0.18],
  ['Ayesha Siddiqui', 'Cashier', 'evening', 46000, 1, 0.04],
  ['Danish Raza', 'Waiter', 'evening', 38000, 4, 0.4],
  ['Zubair Khan', 'Waiter', 'evening', 38000, 2, 0.16],
  ['Adeel Nawaz', 'Waiter', 'evening', 38000, 0, 0.1],
  ['Shahid Anwar', 'Grill chef', 'evening', 65000, 6, 0.09],
  ['Junaid Malik', 'Kitchen helper', 'evening', 34000, 1, 0.25],
  ['Omar Farooq', 'Delivery rider', 'evening', 40000, 5, 0.2],
]
const LATE_JOINER = '18'

/** Today is set by hand so the dashboard always has something to show. */
const lateToday: Record<string, number> = { 2: 34, 4: 17, 7: 52, 13: 41, 17: 22 }
const missingToday = '16'

export const demoEmployees: Employee[] = [
  ...staff.map(([name, role, shift, salary, weeklyOff], i): Employee => {
    const id = String(i + 1)
    const joined = id === LATE_JOINER ? `${months[1]}-12` : addDays(firstDay, -200 + i * 9)
    return { id, name, role, salary, joined, schedules: [{ from: joined, shift, weeklyOff }] }
  }),
  // Enrolled on the machine today. Only an ID arrives until admin fills in the rest.
  ...['19', '20'].map((id): Employee => ({ id, name: '', role: '', salary: null, joined: demoNow.date, schedules: [] })),
]

/** Small seeded generator, so the demo looks the same on every load. */
function random(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}

function buildPunches(): Punch[] {
  const list: Punch[] = []
  staff.forEach(([, , shift, , off, lateness], i) => {
    const { id, joined } = demoEmployees[i]
    const { start } = defaultSettings.shifts[shift]
    for (let date = joined > firstDay ? joined : firstDay; date <= demoNow.date; date = addDays(date, 1)) {
      if (weekday(date) === off) continue
      const today = date === demoNow.date
      const r = random(`${id}:${date}`)
      const absent = r() < 0.035
      if (today ? id === missingToday : absent) continue
      const late = r() < lateness
      const lateBy = 17 + Math.floor(r() ** 2 * 60)
      const early = Math.floor(r() * 26) - 16
      const arrive = start + (today ? (lateToday[id] ?? early) : late ? lateBy : early)
      const leave = r() < 0.02 ? null : start + 480 + Math.floor(r() * 22) - 2
      if (today && arrive > demoNow.minutes) continue
      list.push({ userId: id, date, in: arrive, out: today && leave && leave > demoNow.minutes ? null : leave })
    }
  })
  list.push({ userId: '19', date: demoNow.date, in: 532, out: 1024 })
  list.push({ userId: '20', date: demoNow.date, in: 1041, out: null })
  return list
}

export const demoPunches = buildPunches()
