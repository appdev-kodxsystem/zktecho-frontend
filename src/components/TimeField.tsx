import { useRef, useState, type KeyboardEvent } from 'react'
import { DAY } from '../lib/time'

const pad = (n: number) => String(n).padStart(2, '0')

interface Props {
  label: string
  /** Minutes after midnight. */
  value: number
  onChange: (minutes: number) => void
}

/** Typed time: hour, minutes, AM or PM. Up and down arrows also change it. */
export function TimeField({ label, value, onChange }: Props) {
  const pm = value >= DAY / 2
  const hour = Math.floor(value / 60) % 12 || 12
  const minute = value % 60
  // What is being typed, until it is left. Anything unfinished returns to the last valid time.
  const [draft, setDraft] = useState<{ part: 'hour' | 'minute'; text: string } | null>(null)
  const minuteRef = useRef<HTMLInputElement>(null)

  const set = (h12: number, m: number, isPm: boolean) => onChange((h12 % 12) * 60 + m + (isPm ? DAY / 2 : 0))

  function typeHour(raw: string) {
    const text = raw.replace(/\D/g, '').slice(0, 2)
    setDraft({ part: 'hour', text })
    const n = Number(text)
    if (text === '' || n > 23 || text === '0') return
    // 13 to 23 and 00 are 24-hour times.
    if (n > 12) set(n - 12, minute, true)
    else if (n === 0) set(12, minute, false)
    else set(n, minute, pm)
    if (text.length === 2 || n > 2) minuteRef.current?.focus()
  }

  function typeMinute(raw: string) {
    const text = raw.replace(/\D/g, '').slice(0, 2)
    if (Number(text) > 59) return
    setDraft({ part: 'minute', text })
    if (text !== '') set(hour, Number(text), pm)
  }

  const arrows = (step: number) => (e: KeyboardEvent) => {
    const change = { ArrowUp: step, ArrowDown: -step }[e.key]
    if (!change) return
    e.preventDefault()
    setDraft(null)
    onChange((value + change + DAY) % DAY)
  }

  const shared = {
    type: 'text',
    inputMode: 'numeric' as const,
    autoComplete: 'off',
    onFocus: (e: { currentTarget: HTMLInputElement }) => e.currentTarget.select(),
    onBlur: () => setDraft(null),
  }

  return (
    <div className="time-field" role="group" aria-label={label}>
      <input {...shared} aria-label="Hour" value={draft?.part === 'hour' ? draft.text : hour}
        onChange={(e) => typeHour(e.target.value)} onKeyDown={arrows(60)}
        onBeforeInput={(e) => {
          // Typing 9 over a selected 9 is no change to the browser, so move on from here.
          const { value: text, selectionStart, selectionEnd } = e.currentTarget
          const typed = (e as unknown as { data: string }).data
          if (typed === text && Number(typed) > 2 && selectionStart === 0 && selectionEnd === text.length) {
            e.preventDefault()
            typeHour(typed)
          }
        }} />
      <span aria-hidden>:</span>
      <input {...shared} ref={minuteRef} aria-label="Minutes" value={draft?.part === 'minute' ? draft.text : pad(minute)}
        onChange={(e) => typeMinute(e.target.value)} onKeyDown={arrows(1)} />
      <div className="segmented">
        <button type="button" aria-pressed={!pm} onClick={() => set(hour, minute, false)}>AM</button>
        <button type="button" aria-pressed={pm} onClick={() => set(hour, minute, true)}>PM</button>
      </div>
    </div>
  )
}
