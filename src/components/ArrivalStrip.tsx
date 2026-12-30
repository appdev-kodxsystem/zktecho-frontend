import { Link } from 'react-router-dom'
import { clock, duration } from '../lib/time'
import type { DayRecord, Employee, Shift } from '../types'

const BEFORE = 30
const AFTER = 90
const SPAN = BEFORE + AFTER
/** Closest two markers may sit in one lane, as a share of the width. */
const GAP = 7.5
const LANE = 32

const initials = (name: string) => name.split(' ').map((w) => w[0]).slice(0, 2).join('')
const at = (offset: number) => ((offset + BEFORE) / SPAN) * 100

/** Each arrival placed on a line of time around the shift start. */
export function ArrivalStrip({ shift, grace, rows }: { shift: Shift; grace: number; rows: { employee: Employee; day: DayRecord }[] }) {
  const lanes: number[] = []
  const marks = rows
    .filter((r) => r.day.in !== null)
    .map((r) => ({ ...r, x: Math.min(97, Math.max(3, at(r.day.in! - shift.start))) }))
    .sort((a, b) => a.x - b.x)
    .map((m) => {
      let lane = lanes.findIndex((last) => m.x - last >= GAP)
      if (lane === -1) lane = lanes.length
      lanes[lane] = m.x
      return { ...m, lane }
    })
  const height = Math.max(3, lanes.length) * LANE + 8

  return (
    <div className="strip" role="group" aria-label={`${shift.name} shift arrivals by time`}>
      <div className="strip-plot" style={{ height }}>
        <div className="strip-grace" style={{ left: `${at(0)}%`, width: `${(grace / SPAN) * 100}%` }} />
        <div className="strip-start" style={{ left: `${at(0)}%` }} />
        {marks.map(({ employee, day, x, lane }) => (
          <Link
            key={employee.id}
            to={`/employees/${employee.id}`}
            className={`mark ${day.status}`}
            style={{ left: `${x}%`, bottom: 5 + lane * LANE }}
            aria-label={`${employee.name}, ${clock(day.in!)}, ${day.status === 'late' ? `${duration(day.lateMinutes)} late` : 'on time'}`}
          >
            {initials(employee.name)}
            <span className={`tip ${x > 70 ? 'to-left' : x < 30 ? 'to-right' : ''}`}>
              <b>{clock(day.in!)}</b> {employee.name}
              {day.status === 'late' && `, ${duration(day.lateMinutes)} late`}
            </span>
          </Link>
        ))}
      </div>
      <div className="strip-axis" aria-hidden>
        {[-30, 0, 30, 60, 90].map((o) => (
          <span key={o} style={{ left: `${at(o)}%` }} className={o === 0 ? 'start' : ''}>
            {clock(shift.start + o)}
          </span>
        ))}
      </div>
    </div>
  )
}
