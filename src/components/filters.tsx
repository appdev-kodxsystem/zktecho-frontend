import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { addDays, addMonths, daysInMonth, monthOf } from '../lib/time'
import { DatePicker } from './DatePicker'
import { Select } from './Select'

interface Preset {
  id: string
  label: string
  from: string
  to: string
}

/** Ready-made ranges, counted back from `today` and kept inside [min, max]. Ones that fall outside are left out. */
export function presetRanges(today: string, min: string, max: string, allLabel: string): Preset[] {
  const month = monthOf(today)
  const last = addMonths(month, -1)
  const raw: Preset[] = [
    { id: 'today', label: 'Today', from: today, to: today },
    { id: 'yesterday', label: 'Yesterday', from: addDays(today, -1), to: addDays(today, -1) },
    { id: 'week', label: 'Last 7 days', from: addDays(today, -6), to: today },
    { id: 'month30', label: 'Last 30 days', from: addDays(today, -29), to: today },
    { id: 'thisMonth', label: 'This month', from: `${month}-01`, to: today },
    { id: 'lastMonth', label: 'Last month', from: `${last}-01`, to: `${last}-${String(daysInMonth(last)).padStart(2, '0')}` },
    { id: 'all', label: allLabel, from: min, to: max },
  ]
  const seen = new Set<string>()
  return raw
    .map((p) => ({ ...p, from: p.from < min ? min : p.from, to: p.to > max ? max : p.to }))
    .filter((p) => {
      const key = `${p.from}|${p.to}`
      if (p.from > p.to || (seen.has(key) && p.id !== 'all')) return false
      seen.add(key)
      return true
    })
}

/** Pick a range of days: a ready-made one, or any two dates. */
export function DateRange({ label = 'Dates', from, to, today, min, max, allLabel = 'All available days', onChange }: {
  label?: string
  from: string
  to: string
  today: string
  min: string
  max: string
  allLabel?: string
  onChange: (from: string, to: string) => void
}) {
  const presets = useMemo(() => presetRanges(today, min, max, allLabel), [today, min, max, allLabel])
  const match = presets.find((p) => p.from === from && p.to === to)
  const [custom, setCustom] = useState(false)
  const showCustom = custom || !match
  return (
    <div className="date-range">
      <Select
        label={label}
        value={showCustom ? 'custom' : match!.id}
        onChange={(id) => {
          if (id === 'custom') return setCustom(true)
          setCustom(false)
          const p = presets.find((x) => x.id === id)
          if (p) onChange(p.from, p.to)
        }}
        options={[...presets.map((p) => ({ value: p.id, label: p.label })), { value: 'custom', label: 'Choose dates…' }]}
      />
      {showCustom && (
        <span className="range-dates">
          <DatePicker label="From" value={from} min={min} max={to} onChange={(d) => onChange(d, to)} />
          <span aria-hidden>to</span>
          <DatePicker label="To" value={to} min={from} max={max} onChange={(d) => onChange(from, d)} />
        </span>
      )}
    </div>
  )
}

export function SearchBox({ value, onChange, label, placeholder }: { value: string; onChange: (v: string) => void; label: string; placeholder: string }) {
  return (
    <label className="search">
      <Search size={17} aria-hidden />
      <input type="search" aria-label={label} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}

/** "12 results" plus a way back to the unfiltered view. Shown only while something is filtered. */
export function ResultBar({ shown, total, noun, filtered, onClear, quiet }: { shown: number; total: number; noun: string; filtered: boolean; onClear: () => void; quiet?: boolean }) {
  if (quiet && !filtered) return null
  return (
    <div className="result-bar" role="status">
      <span>
        {filtered ? `${shown} of ${total} ${noun}` : `${total} ${noun}`}
      </span>
      {filtered && (
        <button type="button" className="link" onClick={onClear}><X size={14} aria-hidden /> Clear filters</button>
      )}
    </div>
  )
}

/** Long lists are cut into pages. The page goes back to the first whenever `resetKey` changes (the filters). */
export function usePaging<T>(rows: T[], size: number, resetKey: string) {
  const [page, setPage] = useState(0)
  useEffect(() => setPage(0), [resetKey])
  const pages = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(page, pages - 1)
  return { page: current, pages, setPage, size, total: rows.length, rows: rows.slice(current * size, (current + 1) * size) }
}

export function Pager({ page, pages, size, total, setPage }: { page: number; pages: number; size: number; total: number; setPage: (p: number) => void }) {
  if (pages <= 1) return null
  const first = page * size + 1
  const last = Math.min(total, (page + 1) * size)
  return (
    <nav className="pager" aria-label="Pages">
      <span>{first}–{last} of {total}</span>
      <button type="button" className="icon-btn" aria-label="Previous page" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft size={18} /></button>
      <span>Page {page + 1} of {pages}</span>
      <button type="button" className="icon-btn" aria-label="Next page" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></button>
    </nav>
  )
}
