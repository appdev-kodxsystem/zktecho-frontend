import type { Shift, ShiftId } from '../types'
import { shiftLength } from './attendance'
import { clock, DAY } from './time'

/** When each shift may start, in minutes after midnight. Both ends are allowed. */
export const START_RANGE: Record<ShiftId, [number, number]> = {
  morning: [4 * 60, 12 * 60 - 5],
  evening: [12 * 60, 24 * 60 - 5],
}
export const MIN_LENGTH = 4 * 60
export const MAX_LENGTH = 12 * 60

export const startAllowed = (id: ShiftId, start: number) => start >= START_RANGE[id][0] && start <= START_RANGE[id][1]

export function endAllowed(shift: Shift, end: number) {
  const length = shiftLength({ ...shift, end })
  return length >= MIN_LENGTH && length <= MAX_LENGTH
}

/** Moves the start. The end stays if it still fits; otherwise the shift keeps its length, or 8 hours. */
export function withStart(shift: Shift, start: number): Shift {
  if (endAllowed({ ...shift, start }, shift.end)) return { ...shift, start }
  const length = endAllowed(shift, shift.end) ? shiftLength(shift) : 8 * 60
  return { ...shift, start, end: (start + length) % DAY }
}

export const startProblem = (s: Shift) =>
  startAllowed(s.id, s.start)
    ? ''
    : `${s.name} must start between ${clock(START_RANGE[s.id][0])} and ${clock(START_RANGE[s.id][1])}.`

export const endProblem = (s: Shift) =>
  endAllowed(s, s.end) ? '' : `A shift must be ${MIN_LENGTH / 60} to ${MAX_LENGTH / 60} hours long.`

/**
 * The time meant by a click in one column of the picker: `wanted` if allowed,
 * otherwise the closest allowed time from `from` up to, not including, `to`.
 */
export function closest(wanted: number, from: number, to: number, allowed: (m: number) => boolean) {
  if (allowed(wanted)) return wanted
  let best: number | null = null
  for (let m = from; m < to; m += 5)
    if (allowed(m) && (best === null || Math.abs(m - wanted) < Math.abs(best - wanted))) best = m
  return best
}
