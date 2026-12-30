import { Pencil, RotateCcw, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { RemoveDialog, RestoreDialog } from '../components/actions'
import { EmployeeDialog } from '../components/EmployeeDialog'
import { Empty, PageHead, Person, Segmented, ShiftName } from '../components/ui'
import { months } from '../data/mock'
import { monthReport, punchKey, scheduleOn } from '../lib/attendance'
import { clock, mediumDate, rupees, WEEKDAYS } from '../lib/time'
import { roleText, useStore } from '../store'
import type { Employee } from '../types'

export function EmployeesPage() {
  const { employees, pending, removed, records, settings, now } = useStore()
  const [editing, setEditing] = useState<Employee | null>(null)
  const [removing, setRemoving] = useState<Employee | null>(null)
  const [restoring, setRestoring] = useState<Employee | null>(null)
  const [search, setSearch] = useState('')
  const [shift, setShift] = useState('all')

  const needle = search.trim().toLowerCase()
  const rows = employees
    .map((e) => ({ e, schedule: scheduleOn(e, now.date), report: monthReport(e, months[0], records, settings, now) }))
    .filter(({ e, schedule }) =>
      (shift === 'all' || schedule.shift === shift) &&
      (!needle || e.name.toLowerCase().includes(needle) || e.role.toLowerCase().includes(needle) || e.id === needle))

  return (
    <>
      <PageHead title="Employees" sub="People appear here after they are enrolled on the machine." />

      {pending.length > 0 && (
        <section className="card pending">
          <div className="card-head">
            <div>
              <h2>New from the machine</h2>
              <p>The machine sends only an ID and punch times. Add the rest here.</p>
            </div>
          </div>
          <ul className="people">
            {pending.map((e) => {
              const p = records.punches.get(punchKey(e.id, now.date))
              return (
                <li key={e.id}>
                  <span className="person"><strong>User ID {e.id}</strong>
                    <span>{p?.in != null ? `First check-in today at ${clock(p.in)}` : 'No punches today'}</span>
                  </span>
                  <button type="button" className="btn primary" onClick={() => setEditing(e)}>Add details</button>
                  <button type="button" className="icon-btn danger" aria-label={`Remove user ID ${e.id}`} onClick={() => setRemoving(e)}><Trash2 size={17} /></button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="filters">
        <label className="search">
          <Search size={17} aria-hidden />
          <input type="search" aria-label="Search employees" placeholder="Name, job or ID" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <Segmented label="Shift" value={shift} onChange={setShift}
          options={[{ value: 'all', label: 'Both shifts' }, ...Object.values(settings.shifts).map((s) => ({ value: s.id as string, label: s.name }))]} />
      </div>

      <section className="card flush">
        {rows.length === 0 ? <Empty>No employee matches this search.</Empty> : (
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Employee</th><th>Shift</th><th>Day off</th><th className="num">Monthly salary</th><th className="num">Late this month</th><th className="num">Absent this month</th><th><span className="sr">Actions</span></th></tr>
              </thead>
              <tbody>
                {rows.map(({ e, schedule, report }) => (
                  <tr key={e.id}>
                    <td><Person employee={e} /></td>
                    <td><ShiftName id={schedule.shift} /></td>
                    <td>{schedule.weeklyOff === null ? 'None' : WEEKDAYS[schedule.weeklyOff]}</td>
                    <td className="num">{rupees(e.salary!)}</td>
                    <td className="num">{report.lateDays}</td>
                    <td className="num">{report.absentDays}</td>
                    <td className="num">
                      <button type="button" className="icon-btn" aria-label={`Edit ${e.name}`} onClick={() => setEditing(e)}><Pencil size={17} /></button>
                      <button type="button" className="icon-btn danger" aria-label={`Remove ${e.name}`} onClick={() => setRemoving(e)}><Trash2 size={17} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {removed.length > 0 && (
        <section className="card removed">
          <h2>Removed</h2>
          <ul className="people">
            {removed.map((e) => (
              <li key={e.id}>
                {e.name ? <Person employee={e} /> : <span className="person"><strong>User ID {e.id}</strong><span>No details were added</span></span>}
                <span className="muted">Last day {mediumDate(e.removed!.lastDay)}, by {roleText[e.removed!.by]}</span>
                <button type="button" className="btn slim" onClick={() => setRestoring(e)}><RotateCcw size={15} aria-hidden /> Restore</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {removing && <RemoveDialog employee={removing} onClose={() => setRemoving(null)} />}
      {restoring && <RestoreDialog employee={restoring} onClose={() => setRestoring(null)} />}
      {editing && <EmployeeDialog key={editing.id} employee={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
