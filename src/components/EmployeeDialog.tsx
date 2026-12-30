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
  const [from, setFrom] = useState(tomorrow)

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
          <div className="field wide">New shift or day off starts on
            <DatePicker label="New shift or day off starts on" value={from} min={joined} onChange={setFrom} />
            <small>Days before this keep the old shift, so past lateness does not change.</small>
          </div>
        )}
      </div>
    </Modal>
  )
}
