import { CalendarCheck, ChevronLeft, Eye, ChevronRight, CircleAlert, CircleCheck, CircleX, Clock, Hourglass, Minus, Moon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { clock, DAY, monthName } from '../lib/time'
import type { DayRecord, DayStatus, Employee, ShiftId } from '../types'
import { useStore } from '../store'

export const statusText: Record<DayStatus, string> = {
  ontime: 'On time',
  late: 'Late',
  absent: 'Absent',
  notin: 'Not in yet',
  upcoming: 'Upcoming',
  off: 'Day off',
  leave: 'Paid leave',
  none: 'Not joined',
  left: 'Left',
}
const statusIcon = {
  ontime: CircleCheck,
  late: Clock,
  absent: CircleX,
  notin: Hourglass,
  upcoming: Minus,
  off: Moon,
  leave: CalendarCheck,
  none: Minus,
  left: Minus,
}

export function Status({ status }: { status: DayStatus }) {
  const Icon = statusIcon[status]
  return (
    <span className={`status s-${status}`}>
      <Icon size={14} aria-hidden />
      {statusText[status]}
    </span>
  )
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </header>
  )
}

/** Time of a punch. A check-out after midnight says so. */
export function Time({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">–</span>
  return (
    <span className="time">
      {clock(value)}
      {value >= DAY && <small> next day</small>}
    </span>
  )
}

export function CheckOut({ day }: { day: DayRecord }) {
  if (day.missingOut)
    return (
      <span className="missing">
        <CircleAlert size={14} aria-hidden /> No check-out
      </span>
    )
  if (day.in !== null && day.out === null) return <span className="muted">Still working</span>
  return <Time value={day.out} />
}

export function ShiftName({ id }: { id: ShiftId | null | undefined }) {
  const { settings } = useStore()
  if (!id) return <span className="muted">–</span>
  return (
    <span className="shift-name">
      <i className={`dot ${id}`} />
      {settings.shifts[id].name}
    </span>
  )
}

/** Name and details. Not a link: use `ViewLink` next to it to open the employee. */
export function Person({ employee }: { employee: Employee }) {
  return (
    <span className="person">
      <strong>{employee.name || `User ID ${employee.id}`}</strong>
      <span>
        ID {employee.id}
        {employee.role && ` · ${employee.role}`}
      </span>
    </span>
  )
}

/** The button that opens an employee's page. `search` carries a month or range along. */
export function ViewLink({ employee, search = '' }: { employee: Employee; search?: string }) {
  const name = employee.name || `user ${employee.id}`
  return (
    <Link className="icon-btn" to={`/employees/${employee.id}${search}`} aria-label={`View ${name}`} title="View">
      <Eye size={17} aria-hidden />
    </Link>
  )
}

export function Segmented<T extends string>(props: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="group" aria-label={props.label}>
      {props.options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === props.value} onClick={() => props.onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function MonthPicker({ month, months, onChange }: { month: string; months: string[]; onChange: (m: string) => void }) {
  const i = months.indexOf(month) // newest first
  return (
    <div className="stepper">
      <button type="button" aria-label="Previous month" disabled={i >= months.length - 1} onClick={() => onChange(months[i + 1])}>
        <ChevronLeft size={18} />
      </button>
      <span aria-live="polite">{monthName(month)}</span>
      <button type="button" aria-label="Next month" disabled={i <= 0} onClick={() => onChange(months[i - 1])}>
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}
