import { useState } from 'react'
import { needsSetup, scheduleOn } from '../lib/attendance'
import { addDays, clock, WEEKDAYS } from '../lib/time'
import { useStore } from '../store'
import type { Employee, ShiftId } from '../types'
import { DatePicker } from './DatePicker'
import { Modal } from './Modal'
import { Select } from './Select'

/** Fills in what the machine cannot provide: name, shift, salary, weekly off. */
export function EmployeeDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const { settings, saveEmployee, now, notify } = useStore()
  const isNew = needsSetup(employee)
  const tomorrow = addDays(now.date, 1)
  const latest = employee.schedules.at(-1)
  const current = isNew ? undefined : scheduleOn(employee, tomorrow)

  const [name, setName] = useState(employee.name)
  const [role, setRole] = useState(employee.role)
  const [salary, setSalary] = useState(employee.salary?.toString() ?? '')
  const [joined, setJoined] = useState(employee.joined)
  const [shift, setShift] = useState<ShiftId | ''>(latest?.shift ?? '')
  const [off, setOff] = useState(latest?.weeklyOff?.toString() ?? '')
  const [when, setWhen] = useState<'now' | 'tomorrow' | 'date'>('tomorrow')
  const [picked, setPicked] = useState(tomorrow)
  const from = when === 'now' ? now.date : when === 'tomorrow' ? tomorrow : picked

  const weeklyOff = off === '' ? null : Number(off)
  const moved = !!current && (shift !== latest?.shift || weeklyOff !== latest?.weeklyOff)

  async function save() {
    if (!shift) return
    let schedules = employee.schedules
    if (isNew) schedules = [{ from: joined, shift, weeklyOff }]
    else if (moved) schedules = [...schedules.filter((s) => s.from < from), { from, shift, weeklyOff }]
    await saveEmployee({ ...employee, name: name.trim(), role: role.trim(), salary: Number(salary), joined, schedules })
    notify(isNew ? `${name.trim()} was added.` : `Changes to ${name.trim()} were saved.`)
  }

  return (
    <Modal title={isNew ? 'Add employee details' : 'Edit employee'} sub={`Machine user ID ${employee.id}`}
      action={isNew ? 'Add employee' : 'Save changes'} onConfirm={save} onClose={onClose}>
      <div className="fields">
        <label className="field wide">Full name
          <input required pattern=".*\S.*" title="Enter a name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </label>
        <label className="field">Job
          <input maxLength={40} value={role} onChange={(e) => setRole(e.target.value)} placeholder="Waiter" autoComplete="off" />
        </label>
        <label className="field">Monthly salary (Rs)
          <input required type="number" min="1" step="1" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value)} />
        </label>
        <fieldset className="wide">
          <legend>Shift</legend>
          <div className="choices">
            {Object.values(settings.shifts).map((s) => (
              <label key={s.id}>
                <input type="radio" name="shift" required checked={shift === s.id} onChange={() => setShift(s.id)} />
                <span><strong>{s.name}</strong>{clock(s.start)} – {clock(s.end)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="field">Weekly day off
          <Select label="Weekly day off" value={off} onChange={setOff}
            options={[{ value: '', label: 'None' }, ...WEEKDAYS.map((d, i) => ({ value: String(i), label: d }))]} />
        </div>
        <div className="field">Joined on
          <DatePicker label="Joined on" value={joined} max={now.date} onChange={setJoined} />
        </div>
        {moved && (
          <fieldset className="wide">
            <legend>When should the change start?</legend>
            <div className="choices">
              <label>
                <input type="radio" name="when" checked={when === 'now'} onChange={() => setWhen('now')} />
                <span><strong>Change now</strong>Today already follows the new shift</span>
              </label>
              <label>
                <input type="radio" name="when" checked={when === 'tomorrow'} onChange={() => setWhen('tomorrow')} />
                <span><strong>From tomorrow</strong>Today stays as it is</span>
              </label>
              <label>
                <input type="radio" name="when" checked={when === 'date'} onChange={() => setWhen('date')} />
                <span><strong>From another day</strong>You pick the date</span>
              </label>
            </div>
            {when === 'date' && <DatePicker label="New shift or day off starts on" value={picked} min={joined} onChange={setPicked} />}
            <small>Days before this keep the old shift, so past lateness does not change.</small>
          </fieldset>
        )}
      </div>
    </Modal>
  )
}
