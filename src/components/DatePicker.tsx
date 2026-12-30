import { CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { addDays, addMonths, datesOfMonth, daysInMonth, longDate, mediumDate, monthName, monthOf, weekday } from '../lib/time'
import { usePopover } from '../lib/usePopover'

interface Props {
  label: string
  value: string // YYYY-MM-DD
  min?: string
  max?: string
  onChange: (date: string) => void
}

const clamp = (d: string, min = '', max = '9999') => (d < min ? min : d > max ? max : d)

/** The same day in another month, or that month's last day. */
function shift(date: string, months: number) {
  const month = addMonths(monthOf(date), months)
  return `${month}-${String(Math.min(Number(date.slice(8)), daysInMonth(month))).padStart(2, '0')}`
}

export function DatePicker({ label, value, min, max, onChange }: Props) {
  const pop = usePopover(372)
  const [cursor, setCursor] = useState(value)
  const grid = useRef<HTMLDivElement>(null)
  const followFocus = useRef(false)
  const month = monthOf(cursor)

  useEffect(() => {
    if (!pop.open) return
    setCursor(value)
    followFocus.current = true
  }, [pop.open, value])

  useEffect(() => {
    if (!pop.open || !followFocus.current) return
    followFocus.current = false
    grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus()
  }, [pop.open, cursor])

  function onKeyDown(e: KeyboardEvent) {
    const moves: Record<string, () => string> = {
      ArrowLeft: () => addDays(cursor, -1),
      ArrowRight: () => addDays(cursor, 1),
      ArrowUp: () => addDays(cursor, -7),
      ArrowDown: () => addDays(cursor, 7),
      PageUp: () => shift(cursor, -1),
      PageDown: () => shift(cursor, 1),
    }
    const next = moves[e.key]?.()
    if (!next) return
    e.preventDefault()
    followFocus.current = true
    setCursor(clamp(next, min, max))
  }

  const step = (months: number, text: string, Icon: typeof ChevronLeft) => {
    const target = addMonths(month, months)
    const blocked = (!!min && target < monthOf(min)) || (!!max && target > monthOf(max))
    return (
      <button type="button" className="icon-btn" aria-label={text} disabled={blocked} onClick={() => setCursor(clamp(shift(cursor, months), min, max))}>
        <Icon size={18} />
      </button>
    )
  }

  return (
    <div className="select date">
      <button {...pop.trigger} className="control" aria-label={`${label}: ${longDate(value)}`} aria-haspopup="dialog" aria-expanded={pop.open}>
        <span>{mediumDate(value)}</span>
        <CalendarDays size={17} aria-hidden />
      </button>
      <div {...pop.panel} className="popover calendar" role="dialog" aria-label={label}>
        <div className="cal-head">
          {step(-12, 'Previous year', ChevronsLeft)}
          {step(-1, 'Previous month', ChevronLeft)}
          <strong aria-live="polite">{monthName(month)}</strong>
          {step(1, 'Next month', ChevronRight)}
          {step(12, 'Next year', ChevronsRight)}
        </div>
        <div className="cal-grid" ref={grid} onKeyDown={onKeyDown}>
          {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => <small key={d} aria-hidden>{d}</small>)}
          {datesOfMonth(month).map((d, i) => (
            <button
              key={d}
              type="button"
              style={i === 0 ? { gridColumnStart: ((weekday(d) + 6) % 7) + 1 } : undefined}
              tabIndex={d === cursor ? 0 : -1}
              aria-label={longDate(d)}
              aria-pressed={d === value}
              disabled={(!!min && d < min) || (!!max && d > max)}
              onClick={() => {
                onChange(d)
                pop.close()
              }}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
