import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Segmented } from './ui'
import { dayName, shortDate } from '../lib/time'
import type { Settings } from '../types'

export interface TrendDay {
  date: string
  morning: number
  evening: number
}

export function LateTrend({ days, settings }: { days: TrendDay[]; settings: Settings }) {
  const [table, setTable] = useState(false)
  const [range, setRange] = useState<'7' | '14' | '30'>('14')
  const [which, setWhich] = useState<'all' | 'morning' | 'evening'>('all')
  const { morning, evening } = settings.shifts
  const shown = days.slice(-Number(range)).map((d) => ({
    ...d,
    morning: which === 'evening' ? 0 : d.morning,
    evening: which === 'morning' ? 0 : d.evening,
  }))
  const n = shown.length
  const step = n <= 7 ? 1 : n <= 14 ? 2 : 4
  const most = Math.max(...shown.map((d) => d.morning + d.evening))
  const top = Math.max(4, Math.ceil(most / 2) * 2)
  const total = shown.reduce((s, d) => s + d.morning + d.evening, 0)

  return (
    <section className="card">
      <div className="card-head">
        <h2>Late arrivals, last {range} days</h2>
        <button type="button" className="link" onClick={() => setTable(!table)}>
          {table ? 'Show chart' : 'Show table'}
        </button>
      </div>
      <div className="trend-filters">
        <Segmented label="Period" value={range} onChange={setRange}
          options={[{ value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }]} />
        <Segmented label="Shift" value={which} onChange={setWhich}
          options={[{ value: 'all', label: 'Both shifts' }, { value: 'morning', label: morning.name }, { value: 'evening', label: evening.name }]} />
      </div>
      {table ? (
        <div className="scroll">
          <table>
            <thead>
              <tr><th>Date</th>{which !== 'evening' && <th className="num">{morning.name}</th>}{which !== 'morning' && <th className="num">{evening.name}</th>}</tr>
            </thead>
            <tbody>
              {shown.map((d) => (
                <tr key={d.date}>
                  <td><Link to={`/attendance?date=${d.date}&status=late`}>{dayName(d.date)} {shortDate(d.date)}</Link></td>
                  {which !== 'evening' && <td className="num">{d.morning}</td>}
                  {which !== 'morning' && <td className="num">{d.evening}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="legend">
            {which !== 'evening' && <span><i className="dot morning" />{morning.name}</span>}
            {which !== 'morning' && <span><i className="dot evening" />{evening.name}</span>}
            <span className="muted">{total} late in total</span>
          </div>
          <div className="trend">
            {[0, top / 2, top].map((t) => (
              <div key={t} className="grid" style={{ bottom: `${(t / top) * 100}%` }}><span>{t}</span></div>
            ))}
            {shown.map((d, i) => (
              <Link
                key={d.date}
                className="col"
                to={`/attendance?date=${d.date}&status=late${which === 'all' ? '' : `&shift=${which}`}`}
                aria-label={`${shortDate(d.date)}: ${d.morning} late in ${morning.name}, ${d.evening} in ${evening.name}`}
              >
                {d.evening > 0 && <i className="bar evening" style={{ height: `${(d.evening / top) * 100}%` }} />}
                {d.morning > 0 && <i className="bar morning" style={{ height: `${(d.morning / top) * 100}%` }} />}
                <span className="day">{(n - 1 - i) % step === 0 ? shortDate(d.date) : ''}</span>
                <span className={`tip ${i > n * 0.7 ? 'to-left' : i < n * 0.3 ? 'to-right' : ''}`}>
                  <b>{dayName(d.date)} {shortDate(d.date)}</b>
                  {which !== 'evening' && <><br />{morning.name}: {d.morning}</>}
                  {which !== 'morning' && <><br />{evening.name}: {d.evening}</>}
                </span>
              </Link>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
