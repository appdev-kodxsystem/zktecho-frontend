import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { usePopover } from '../lib/usePopover'

interface Props<T extends string> {
  label: string
  value: T
  options: { value: T; label: string; hint?: string }[]
  onChange: (value: T) => void
  className?: string
}

export function Select<T extends string>({ label, value, options, onChange, className = '' }: Props<T>) {
  const pop = usePopover(330)
  const selected = options.findIndex((o) => o.value === value)
  const [active, setActive] = useState(selected)
  const typed = useRef({ text: '', at: 0 })
  /** Where to start when opened by typing a letter. */
  const startAt = useRef<number | null>(null)
  const optionId = (i: number) => `${pop.panel.id}-${i}`

  useEffect(() => {
    if (!pop.open) return
    setActive(startAt.current ?? Math.max(0, selected))
    startAt.current = null
  }, [pop.open, selected])
  useEffect(() => {
    if (pop.open) document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' })
  }, [pop.open, active])

  function choose(i: number) {
    if (options[i]) onChange(options[i].value)
    pop.close()
  }

  function onKeyDown(e: KeyboardEvent) {
    const last = options.length - 1
    const move = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[e.key]
    if (move !== undefined) {
      e.preventDefault()
      if (pop.open) setActive(move)
      else pop.show()
    } else if (pop.open && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      choose(active)
    } else if (e.key === 'Tab') {
      pop.close()
    } else if (e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey) {
      const t = typed.current
      t.text = (e.timeStamp - t.at < 700 ? t.text : '') + e.key.toLowerCase()
      t.at = e.timeStamp
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text))
      if (hit >= 0) {
        if (pop.open) setActive(hit)
        else {
          startAt.current = hit
          pop.show()
        }
      }
    }
  }

  return (
    <div className={`select ${className}`}>
      <button
        {...pop.trigger}
        className="control"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={pop.open}
        aria-controls={pop.panel.id}
        aria-activedescendant={pop.open ? optionId(active) : undefined}
        onKeyDown={onKeyDown}
      >
        <span>{options[selected]?.label ?? 'Choose'}</span>
        <ChevronDown size={17} aria-hidden />
      </button>
      <div {...pop.panel} className="popover options" role="listbox" aria-label={label}>
        {options.map((o, i) => (
          <div
            key={o.value}
            id={optionId(i)}
            role="option"
            aria-selected={i === selected}
            className={i === active ? 'active' : ''}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(i)}
          >
            <span>{o.label}</span>
            {o.hint && <small>{o.hint}</small>}
            {i === selected && <Check size={16} aria-hidden />}
          </div>
        ))}
      </div>
    </div>
  )
}
