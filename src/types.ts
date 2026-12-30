import type { Theme } from './lib/theme'

export type ShiftId = 'morning' | 'evening'

export interface Shift {
  id: ShiftId
  name: string
  /** Minutes after midnight. */
  start: number
  /** Minutes after midnight. An end at or before `start` means the next day. */
  end: number
}

/** A shift and weekly off day, in force from a date until the next entry. */
export interface Schedule {
  from: string // YYYY-MM-DD
  shift: ShiftId
  weeklyOff: number | null // 0 = Sunday
}

/** `id` is the only field the machine provides. Admin enters the rest. */
export interface Employee {
  id: string
  name: string
  role: string
  salary: number | null
  joined: string
  schedules: Schedule[] // oldest first
  /** Set when removed. Records up to the last working day are kept. */
  removed?: { lastDay: string; by: StaffRole }
}

/** Managers. Both can run the day to day; only a super admin changes settings and manager accounts. */
export type StaffRole = 'admin' | 'superadmin'
export type Role = StaffRole | 'employee'

/** An absence that is paid in full. */
export interface Leave {
  by: StaffRole
  markedOn: string
  reason: string
}

/**
 * One working day's punches. Times are minutes after midnight of `date`, so an
 * evening-shift check-out at 1:05 AM is 1505 and stays with the day it began.
 */
export interface Punch {
  userId: string
  date: string
  in: number | null
  out: number | null
}

export type LateRule = 'minute' | 'fixed' | 'count'

export interface Settings {
  restaurant: string
  shifts: Record<ShiftId, Shift>
  graceMinutes: number
  dayBasis: 'calendar' | 'thirty'
  lateRule: LateRule
  /** For 'fixed': rupees taken for each late day. */
  lateFixedAmount: number
  /** For 'count': every Nth late day costs `lateCountDays` days of pay. */
  lateCount: number
  lateCountDays: number
  deviceIp: string
  devicePort: string
  /** Colours chosen for this business. */
  theme: Theme
  /** The business logo as a small image address (data URL), or none. */
  logo: string | null
}

/** What makes a business look like itself: its name, logo and colours. */
export type Branding = Pick<Settings, 'restaurant' | 'logo' | 'theme'>

export interface OrgSummary {
  id: string
  name: string
  logo: string | null
  brand: string
  employees: number
  admins: number
}

/** A person who manages one business. */
export interface OrgAdmin {
  id: string
  name: string
  email: string
  active: boolean
  addedOn: string
}

export type DayStatus =
  | 'ontime'
  | 'late'
  | 'absent'
  | 'notin' // shift running, no check-in yet
  | 'upcoming' // today or later, shift not started
  | 'off'
  | 'leave' // absent, but paid
  | 'none' // before joining
  | 'left' // after the last working day

export interface DayRecord {
  date: string
  shift: ShiftId | null
  status: DayStatus
  in: number | null
  out: number | null
  lateMinutes: number
  workedMinutes: number | null
  missingOut: boolean
  deduction: number
}

export interface MonthReport {
  employee: Employee
  month: string // YYYY-MM
  days: DayRecord[]
  presentDays: number
  lateDays: number
  lateMinutes: number
  absentDays: number
  offDays: number
  leaveDays: number
  missingOuts: number
  salary: number
  perDay: number
  /** Days before joining or after leaving. */
  notEmployedDays: number
  notEmployedDeduction: number
  lateDeduction: number
  absentDeduction: number
  net: number
  /** False while the month is still running. */
  complete: boolean
}

export interface Now {
  date: string
  minutes: number
}
