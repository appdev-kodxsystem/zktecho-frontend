import { useState, type FormEvent } from 'react'
import { Modal } from '../components/Modal'
import { Select } from '../components/Select'
import { TimePicker } from '../components/TimePicker'
import { PageHead } from '../components/ui'
import { shiftLength } from '../lib/attendance'
import { endAllowed, endProblem, startAllowed, startProblem, withStart } from '../lib/shiftRules'
import { duration } from '../lib/time'
import { defaultSettings } from '../data/mock'
import { useStore } from '../store'
import type { LateRule, Settings, Shift } from '../types'

const lateRules: { value: LateRule; title: string; text: string }[] = [
  { value: 'minute', title: 'By the minute', text: 'Deduct pay for the minutes late, counted from the shift start.' },
  { value: 'fixed', title: 'Fixed amount', text: 'Deduct the same amount for each late day.' },
  { value: 'count', title: 'After several late days', text: 'Deduct half a day or a full day of pay each time the count is reached.' },
]

export function SettingsPage() {
  const { settings, saveSettings, resetDemo, notify } = useStore()
  const [form, setForm] = useState(settings)
  const [ask, setAsk] = useState<'save' | 'reset' | null>(null)
  const changed = JSON.stringify(form) !== JSON.stringify(settings)

  const set = (change: Partial<Settings>) => setForm((f) => ({ ...f, ...change }))
  const setShift = (s: Shift) => set({ shifts: { ...form.shifts, [s.id]: s } })
  const badShift = Object.values(form.shifts).some((s) => startProblem(s) || endProblem(s))
  const number = (key: 'graceMinutes' | 'lateFixedAmount' | 'lateCount', min: number, max?: number) => (
    <input type="number" required min={min} max={max} step="1" inputMode="numeric"
      value={Number.isNaN(form[key]) ? '' : form[key]} onChange={(e) => set({ [key]: e.target.valueAsNumber })} />
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!badShift) setAsk('save')
  }

  return (
    <>
    <form onSubmit={submit} className="settings">
      <PageHead title="Settings" sub="Changes apply to every month shown, including past ones." />

      <section className="card">
        <h2>Restaurant</h2>
        <div className="fields">
          <label className="field wide">Name printed on salary slips
            <input required pattern=".*\S.*" title="Enter a name" maxLength={80} value={form.restaurant} onChange={(e) => set({ restaurant: e.target.value })} />
          </label>
        </div>
      </section>

      <section className="card">
        <h2>Shifts</h2>
        {Object.values(form.shifts).map((s) => (
          <div className="fields shift-fields" key={s.id}>
            <h3><i className={`dot ${s.id}`} />{s.name}</h3>
            <div className="field">Starts<TimePicker label={`${s.name} shift starts`} value={s.start} allowed={(m) => startAllowed(s.id, m)} onChange={(v) => setShift(withStart(s, v))} />
              {startProblem(s) && <small className="problem">{startProblem(s)}</small>}</div>
            <div className="field">Ends<TimePicker label={`${s.name} shift ends`} value={s.end} allowed={(m) => endAllowed(s, m)} onChange={(end) => setShift({ ...s, end })} />
              {endProblem(s) ? <small className="problem">{endProblem(s)}</small> : <small>{duration(shiftLength(s))}{s.end <= s.start && ', ends the next day'}</small>}</div>
          </div>
        ))}
        <div className="fields">
          <label className="field">Grace period (minutes){number('graceMinutes', 0, 120)}<small>Arriving within this time is still on time.</small></label>
        </div>
      </section>

      <section className="card">
        <h2>Salary deductions</h2>
        <fieldset>
          <legend>When someone is late</legend>
          <div className="choices stacked">
            {lateRules.map((r) => (
              <label key={r.value}>
                <input type="radio" name="lateRule" checked={form.lateRule === r.value} onChange={() => set({ lateRule: r.value })} />
                <span><strong>{r.title}</strong>{r.text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="fields">
          {form.lateRule === 'fixed' && <label className="field">Amount per late day (Rs){number('lateFixedAmount', 0)}</label>}
          {form.lateRule === 'count' && (
            <>
              <label className="field">Number of late days{number('lateCount', 1, 31)}</label>
              <div className="field">Costs
                <Select label="Costs" value={String(form.lateCountDays)} onChange={(v) => set({ lateCountDays: Number(v) })}
                  options={[{ value: '0.5', label: 'Half a day of pay' }, { value: '1', label: 'One day of pay' }]} />
              </div>
            </>
          )}
          <div className="field wide">One day of pay is
            <Select label="One day of pay is" value={form.dayBasis} onChange={(dayBasis) => set({ dayBasis })}
              options={[{ value: 'calendar', label: 'Monthly salary ÷ days in that month' }, { value: 'thirty', label: 'Monthly salary ÷ 30' }]} />
            <small>An absence costs one day of pay. Weekly days off and paid leave are paid.</small>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h2>ZKTeco machine</h2><span className="status s-off">Not connected</span></div>
        <div className="fields">
          <label className="field">IP address<input required value={form.deviceIp} onChange={(e) => set({ deviceIp: e.target.value })} inputMode="decimal" /></label>
          <label className="field">Port<input required pattern="\d+" title="Numbers only" value={form.devicePort} onChange={(e) => set({ devicePort: e.target.value })} inputMode="numeric" /></label>
        </div>
        <p className="hint">The connection will work once the backend is built.</p>
      </section>

      <div className="save-bar">
        <button className="btn primary" disabled={!changed || badShift}>Save settings</button>
        {badShift && <span className="problem" role="status">Fix the shift times to save.</span>}
        {changed && <button type="button" className="btn" onClick={() => setForm(settings)}>Undo changes</button>}
        <button type="button" className="link" onClick={() => setAsk('reset')}>Reset demo data</button>
      </div>
    </form>
    {ask === 'save' && (
      <Modal small title="Save these settings?" action="Save settings" onClose={() => setAsk(null)}
        onConfirm={() => {
          const next = { ...form, restaurant: form.restaurant.trim() }
          saveSettings(next)
          setForm(next)
          notify('Settings were saved.')
        }}>
        <p>Changes to shifts, grace period or deductions recalculate late days and pay in every month, including past ones.</p>
      </Modal>
    )}
    {ask === 'reset' && (
      <Modal small danger title="Reset demo data?" action="Reset everything" onClose={() => setAsk(null)}
        onConfirm={() => {
          resetDemo()
          setForm(defaultSettings)
          notify('Demo data was reset.')
        }}>
        <p>All your edits, added and removed employees, paid leaves and settings go back to the start. This cannot be undone.</p>
      </Modal>
    )}
    </>
  )
}
