import { describe, expect, it } from 'vitest'
import type { Shift } from '../types'
import { closest, endAllowed, endProblem, startProblem, withStart } from './shiftRules'

const h = (n: number) => n * 60
const morning: Shift = { id: 'morning', name: 'Morning', start: h(9), end: h(17) }
const evening: Shift = { id: 'evening', name: 'Evening', start: h(17), end: h(1) }

describe('shift limits', () => {
  it('accepts normal shifts, including one past midnight', () => {
    for (const s of [morning, evening]) expect(startProblem(s) + endProblem(s)).toBe('')
  })
  it('rejects a morning shift at night and an evening shift at dawn', () => {
    expect(startProblem({ ...morning, start: h(21) })).toMatch(/Morning must start/)
    expect(startProblem({ ...evening, start: h(5) })).toMatch(/Evening must start/)
  })
  it('allows 4 to 12 hours', () => {
    expect([12, 13, 21, 22].map((e) => endAllowed(morning, h(e)))).toEqual([false, true, true, false])
    expect(endAllowed(morning, morning.start)).toBe(false)
  })
  it('keeps the end when it fits, else keeps the length', () => {
    expect(withStart(morning, h(10)).end).toBe(h(17))
    expect(withStart(evening, h(23)).end).toBe(h(7))
    expect(withStart({ ...morning, start: h(21), end: h(5) }, h(9)).end).toBe(h(17))
  })
  it('snaps a click to the closest allowed time', () => {
    const ok = (m: number) => endAllowed(evening, m)
    expect(closest(h(13), h(12), h(24), ok)).toBe(h(21))
    expect(closest(h(8), 0, h(12), ok)).toBe(h(5))
    expect(closest(h(15), h(15), h(16), ok)).toBe(null)
  })
})
