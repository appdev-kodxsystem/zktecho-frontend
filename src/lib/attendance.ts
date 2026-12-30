import type { DayRecord, Employee, Leave, MonthReport, Now, Punch, Settings, Shift } from '../types'
import { DAY, datesOfMonth, daysInMonth, monthOf, weekday } from './time'

/** A shift left open this long after its end counts as a missed check-out. */
const CHECKOUT_WINDOW = 60

export const punchKey = (userId: string, date: string) => `${userId}|${date}`
export type PunchIndex = Map<string, Punch>

/** What is known about each person and day. Both are keyed by `punchKey`. */
export interface Records {
  punches: PunchIndex
  leaves: Record<string, Leave>
}

export const shiftEnd = (s: Shift) => (s.end <= s.start ? s.end + DAY : s.end)
export const shiftLength = (s: Shift) => shiftEnd(s) - s.start

export const needsSetup = (e: Employee) => !e.name || e.salary === null || e.schedules.length === 0

export function scheduleOn(e: Employee, date: string) {
  return e.schedules.findLast((s) => s.from <= date) ?? e.schedules[0]
}

/** Minutes from the start of `date` until now. Negative if `date` is ahead. */
function elapsed(date: string, now: Now) {
  const days = Math.round((Date.parse(now.date) - Date.parse(date)) / 86_400_000)
  return days * DAY + now.minutes
}

/** Attendance for one day. Pay is added by `monthReport`. */
export function dayRecord(e: Employee, date: string, records: Records, settings: Settings, now: Now): DayRecord {
  const key = punchKey(e.id, date)
  const rec: DayRecord = {
    date,
    shift: null,
    status: 'none',
    in: null,
    out: null,
    lateMinutes: 0,
    workedMinutes: null,
    missingOut: false,
    deduction: 0,
  }
  const schedule = scheduleOn(e, date)
  if (!schedule || date < e.joined) return rec
  if (e.removed && date > e.removed.lastDay) return { ...rec, status: 'left' }

  const punch = records.punches.get(key)
  rec.in = punch?.in ?? null
  rec.out = punch?.out ?? null

  const shift = settings.shifts[schedule.shift]
  const at = elapsed(date, now)
  rec.shift = shift.id

  if (rec.in !== null) {
    const late = rec.in - shift.start
    rec.status = late > settings.graceMinutes ? 'late' : 'ontime'
    rec.lateMinutes = rec.status === 'late' ? late : 0
    if (rec.out !== null) rec.workedMinutes = rec.out - rec.in
    else rec.missingOut = at > shiftEnd(shift) + CHECKOUT_WINDOW
  } else if (schedule.weeklyOff === weekday(date)) {
    rec.status = 'off'
  } else if (records.leaves[key]) {
    rec.status = 'leave'
  } else if (at <= shift.start + settings.graceMinutes) {
    rec.status = 'upcoming'
  } else {
    rec.status = at < shiftEnd(shift) ? 'notin' : 'absent'
  }
  return rec
}

/** A month of attendance with its pay. Each day is rounded, so rows add up to the totals. */
export function monthReport(
  e: Employee,
  month: string,
  records: Records,
  settings: Settings,
  now: Now,
): MonthReport {
  const salary = e.salary ?? 0
  const perDay = salary / (settings.dayBasis === 'thirty' ? 30 : daysInMonth(month))
  const days = datesOfMonth(month).map((d) => dayRecord(e, d, records, settings, now))

  let lateSoFar = 0
  for (const d of days) {
    if (d.status === 'absent') d.deduction = Math.round(perDay)
    if (d.status === 'late' && d.shift) {
      lateSoFar++
      if (settings.lateRule === 'minute') {
        const length = shiftLength(settings.shifts[d.shift])
        d.deduction = Math.round((perDay / length) * Math.min(d.lateMinutes, length))
      } else if (settings.lateRule === 'fixed') {
        d.deduction = settings.lateFixedAmount
      } else if (lateSoFar % settings.lateCount === 0) {
        d.deduction = Math.round(perDay * settings.lateCountDays)
      }
    }
  }

  const count = (s: DayRecord['status']) => days.filter((d) => d.status === s).length
  const deducted = (s: DayRecord['status']) =>
    days.reduce((sum, d) => (d.status === s ? sum + d.deduction : sum), 0)

  const notEmployedDays = count('none') + count('left')
  const notEmployedDeduction = Math.min(salary, Math.round(perDay * notEmployedDays))
  const lateDeduction = deducted('late')
  const absentDeduction = deducted('absent')

  return {
    employee: e,
    month,
    days,
    presentDays: count('ontime') + count('late'),
    lateDays: count('late'),
    lateMinutes: days.reduce((s, d) => s + d.lateMinutes, 0),
    absentDays: count('absent'),
    offDays: count('off'),
    leaveDays: count('leave'),
    missingOuts: days.filter((d) => d.missingOut).length,
    salary,
    perDay,
    notEmployedDays,
    notEmployedDeduction,
    lateDeduction,
    absentDeduction,
    net: Math.max(0, salary - notEmployedDeduction - lateDeduction - absentDeduction),
    complete: month < monthOf(now.date),
  }
}

export function lateRuleText(s: Settings) {
  if (s.lateRule === 'fixed') return `Rs ${s.lateFixedAmount.toLocaleString('en-US')} for each late day`
  if (s.lateRule === 'count')
    return `Every ${s.lateCount} late days cost ${s.lateCountDays === 1 ? 'one day' : 'half a day'} of pay`
  return 'Late minutes are deducted, counted from the shift start'
}
