import { describe, expect, it } from 'vitest'
import type { Employee, Leave, Punch, Settings } from '../types'
import { dayRecord, monthReport, punchKey } from './attendance'

const defaultSettings: Settings = {
  restaurant: 'Test',
  shifts: {
    morning: { id: 'morning', name: 'Morning', start: 9 * 60, end: 17 * 60 },
    evening: { id: 'evening', name: 'Evening', start: 17 * 60, end: 1 * 60 },
  },
  graceMinutes: 15, dayBasis: 'calendar', lateRule: 'minute', lateFixedAmount: 200, lateCount: 3, lateCountDays: 0.5,
  deviceIp: '', devicePort: '4370',
  theme: { brand: '#12372d', accent: '#126b52', morning: '#1b8a6b', evening: '#6a4ce2' },
  logo: null,
}
const now = { date: '2026-05-20', minutes: 720 }
const emp: Employee = {
  id: '1', name: 'A', role: '', salary: 30000, joined: '2026-01-01',
  schedules: [{ from: '2026-01-01', shift: 'morning', weeklyOff: null }],
}
const index = (...p: Omit<Punch, 'userId'>[]) =>
  new Map(p.map((x) => [punchKey('1', x.date), { ...x, userId: '1' }]))
/** Full April attendance, 9:00 to 17:00, with chosen check-ins replaced. */
const april = (change: Record<number, number | null> = {}) =>
  index(...Array.from({ length: 30 }, (_, i) => {
    const arrival = i + 1 in change ? change[i + 1] : 540
    return { date: `2026-04-${String(i + 1).padStart(2, '0')}`, in: arrival, out: arrival === null ? null : 1020 }
  }))
const set = (s: Partial<Settings> = {}): Settings => ({ ...defaultSettings, ...s })
const status = (e: Employee, date: string, p = index(), n = now) => dayRecord(e, date, { punches: p, leaves: {} }, set(), n)

describe('day status', () => {
  it('allows the grace period, then counts from shift start', () => {
    expect(status(emp, '2026-05-04', index({ date: '2026-05-04', in: 555, out: 1020 })).status).toBe('ontime')
    const late = status(emp, '2026-05-04', index({ date: '2026-05-04', in: 556, out: 1020 }))
    expect(late).toMatchObject({ status: 'late', lateMinutes: 16 })
  })
  it('does not call someone absent until the shift is over', () => {
    expect(status(emp, '2026-05-20').status).toBe('notin')
    expect(status(emp, '2026-05-20', index(), { ...now, minutes: 1030 }).status).toBe('absent')
    expect(status(emp, '2026-05-21').status).toBe('upcoming')
  })
  it('keeps an evening shift with the day it began', () => {
    const eve = { ...emp, schedules: [{ from: '2026-01-01', shift: 'evening' as const, weeklyOff: null }] }
    const d = status(eve, '2026-05-19', index({ date: '2026-05-19', in: 1020, out: 1505 }))
    expect(d).toMatchObject({ status: 'ontime', workedMinutes: 485 })
    expect(status(eve, '2026-05-19', index(), { date: '2026-05-20', minutes: 30 }).status).toBe('notin')
  })
  it('judges past days by the shift in force then', () => {
    const moved = { ...emp, schedules: [
      { from: '2026-01-01', shift: 'evening' as const, weeklyOff: null },
      { from: '2026-05-10', shift: 'morning' as const, weeklyOff: null },
    ] }
    expect(status(moved, '2026-05-09', index({ date: '2026-05-09', in: 1020, out: 1500 })).status).toBe('ontime')
  })
  it('flags a missing check-out', () => {
    expect(status(emp, '2026-05-19', index({ date: '2026-05-19', in: 540, out: null })).missingOut).toBe(true)
    expect(status(emp, '2026-05-20', index({ date: '2026-05-20', in: 540, out: null })).missingOut).toBe(false)
  })
})

describe('monthly pay', () => {
  const pay = (p: Map<string, Punch>, s: Partial<Settings> = {}, e = emp, leaves: Record<string, Leave> = {}) =>
    monthReport(e, '2026-04', { punches: p, leaves }, set(s), now)
  it('pays in full for a clean month', () => expect(pay(april()).net).toBe(30000))
  it('takes a day of pay for an absence', () => expect(pay(april({ 3: null })).net).toBe(29000))
  it('deducts by the minute', () => expect(pay(april({ 3: 600 })).lateDeduction).toBe(125)) // 60 of 480 min
  it('deducts a fixed amount', () =>
    expect(pay(april({ 3: 600, 4: 600 }), { lateRule: 'fixed', lateFixedAmount: 200 }).net).toBe(29600))
  it('deducts on every third late', () => {
    const p = april({ 3: 600, 4: 600, 5: 600, 6: 600 })
    expect(pay(p, { lateRule: 'count', lateCount: 3, lateCountDays: 0.5 }).lateDeduction).toBe(500)
  })
  it('does not pay for days before joining', () =>
    expect(pay(april(), {}, { ...emp, joined: '2026-04-16' }).net).toBe(15000))
  it('pays in full for a paid leave', () => {
    const leave: Leave = { by: 'admin', markedOn: '2026-04-03', reason: '' }
    const r = pay(april({ 3: null, 4: null }), {}, emp, { [punchKey('1', '2026-04-03')]: leave })
    expect(r).toMatchObject({ leaveDays: 1, absentDays: 1, net: 29000 })
  })
  it('counts a check-in over a leave', () => {
    const leave: Leave = { by: 'admin', markedOn: '2026-04-03', reason: '' }
    expect(pay(april(), {}, emp, { [punchKey('1', '2026-04-03')]: leave })).toMatchObject({ leaveDays: 0, presentDays: 30 })
  })
  it('pays a removed employee up to the last working day', () => {
    const r = pay(april(), {}, { ...emp, removed: { lastDay: '2026-04-20', by: 'admin' } })
    expect(r).toMatchObject({ presentDays: 20, absentDays: 0, net: 20000 })
  })
  it('never goes below zero', () => {
    expect(monthReport(emp, '2026-03', { punches: index(), leaves: {} }, set({ dayBasis: 'thirty' }), now).net).toBe(0)
  })
})
