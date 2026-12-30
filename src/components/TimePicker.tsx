import { Clock } from 'lucide-react'
import { useEffect, type KeyboardEvent } from 'react'
import { clock, DAY } from '../lib/time'
import { closest } from '../lib/shiftRules'
import { usePopover } from '../lib/usePopover'

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)

interface Props {
  label: string
  /** Minutes after midnight. */
  value: number
  /** Times that may be picked. The rest are greyed out. */
  allowed: (minutes: number) => boolean
  onChange: (minutes: number) => void
}

/** Opens three columns: hour, minutes, AM or PM. Each click applies at once. */
export function TimePicker({ label, value, allowed, onChange }: Props) {
  const pop = usePopover(320)
  const pm = value >= DAY / 2 ? 1 : 0
  const hour = Math.floor(value / 60) % 12 || 12
  const minute = value % 60
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort((a, b) => a - b)
  const at = (h: number, m: number, half: number) => (h % 12) * 60 + m + half * (DAY / 2)

  // What each click would choose; null when that column has nothing allowed there.
  const byHour = (h: number) => closest(at(h, minute, pm), at(h, 0, pm), at(h, 0, pm) + 60, allowed)
  const byMinute = (m: number) => (allowed(at(hour, m, pm)) ? at(hour, m, pm) : null)
  const byHalf = (half: number) => closest(at(hour, minute, half), half * (DAY / 2), (half + 1) * (DAY / 2), allowed)

  // Bring the chosen time to the middle of each column.
  useEffect(() => {
    if (!pop.open) return
    const chosen = pop.panel.ref.current?.querySelectorAll<HTMLButtonElement>('[aria-pressed="true"]')
    chosen?.forEach((b) => {
      const column = b.parentElement!
      column.scrollTop = b.offsetTop - (column.clientHeight - b.offsetHeight) / 2
    })
    chosen?.[0]?.focus({ preventScroll: true })
  }, [pop.open])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const current = document.activeElement
    const column = current?.closest('.time-col')
    if (!current || !column) return
    const enabled = [...column.querySelectorAll('button:not(:disabled)')]
    const i = enabled.indexOf(current)
    let next: Element | null | undefined
    if (e.key === 'ArrowDown') next = enabled[(i + 1) % enabled.length]
    else if (e.key === 'ArrowUp') next = enabled.at(i - 1)
    else if (e.key === 'ArrowRight') next = column.nextElementSibling?.querySelector('[aria-pressed="true"]')
    else if (e.key === 'ArrowLeft') next = column.previousElementSibling?.querySelector('[aria-pressed="true"]')
    else return
    e.preventDefault()
    if (next instanceof HTMLElement) next.focus()
  }

  const column = (name: string, items: { value: number; text: string }[], chosen: number, result: (v: number) => number | null) => (
    <div className="time-col" role="group" aria-label={name}>
      {items.map((i) => {
        const time = result(i.value)
        return (
        <button
          key={i.value}
          type="button"
          aria-pressed={i.value === chosen}
          tabIndex={i.value === chosen ? 0 : -1}
          disabled={time === null}
          onClick={() => time !== null && onChange(time)}
        >
          {i.text}
        </button>
        )
      })}
    </div>
  )

  return (
    <div className="select">
      <button {...pop.trigger} className="control" aria-label={`${label}: ${clock(value)}`} aria-haspopup="dialog" aria-expanded={pop.open}>
        <span>{clock(value)}</span>
        <Clock size={17} aria-hidden />
      </button>
      <div {...pop.panel} className="popover time-picker" role="dialog" aria-label={label}>
        <div className="time-head" aria-hidden>
          <span>Hour</span>
          <span>Minute</span>
          <span>AM / PM</span>
        </div>
        <div className="time-cols" onKeyDown={onKeyDown}>
          {column('Hour', HOURS.map((h) => ({ value: h, text: String(h) })), hour, byHour)}
          {column('Minute', minutes.map((m) => ({ value: m, text: String(m).padStart(2, '0') })), minute, byMinute)}
          {column('AM or PM', [{ value: 0, text: 'AM' }, { value: 1, text: 'PM' }], pm, byHalf)}
        </div>
        <button type="button" className="btn primary" onClick={pop.close}>Done</button>
      </div>
    </div>
  )
}
