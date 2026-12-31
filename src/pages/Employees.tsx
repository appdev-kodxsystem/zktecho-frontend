import { Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { DeleteForeverDialog, RemoveDialog, RestoreDialog } from '../components/actions'
import { EmployeeDialog } from '../components/EmployeeDialog'
import { Modal } from '../components/Modal'
import { Pager, ResultBar, SearchBox, usePaging } from '../components/filters'
import { Select } from '../components/Select'
import { Empty, MonthPicker, PageHead, Person, Segmented, ShiftName, ViewLink } from '../components/ui'
import { monthReport, punchKey, scheduleOn } from '../lib/attendance'
import { clock, mediumDate, monthName, rupees, WEEKDAYS } from '../lib/time'
import { roleText, useStore } from '../store'
import type { Employee } from '../types'

export function EmployeesPage() {
  const { employees, pending, removed, records, settings, now, months, addEmployee, notify } = useStore()
  const [adding, setAdding] = useState(false)
  const [newId, setNewId] = useState('')
  const [editing, setEditing] = useState<Employee | null>(null)
  const [removing, setRemoving] = useState<Employee | null>(null)
  const [restoring, setRestoring] = useState<Employee | null>(null)
  const [deleting, setDeleting] = useState<Employee | null>(null)
  const [search, setSearch] = useState('')
  const [shift, setShift] = useState('all')
  const [month, setMonth] = useState(months[0])
  const [show, setShow] = useState('all')
  const [sort, setSort] = useState('name')

  const needle = search.trim().toLowerCase()
  const all = employees.map((e) => ({ e, schedule: scheduleOn(e, now.date), report: monthReport(e, month, records, settings, now) }))
  const rows = all
    .filter(({ e, schedule, report }) =>
      (shift === 'all' || schedule.shift === shift) &&
      (show === 'all' || (show === 'late' ? report.lateDays > 0 : report.absentDays > 0)) &&
      (!needle || e.name.toLowerCase().includes(needle) || e.role.toLowerCase().includes(needle) || e.id === needle))
    .sort((a, b) => sort === 'late' ? b.report.lateDays - a.report.lateDays : sort === 'absent' ? b.report.absentDays - a.report.absentDays
      : sort === 'salary' ? b.e.salary! - a.e.salary! : a.e.name.localeCompare(b.e.name))
  const filtered = !!needle || shift !== 'all' || show !== 'all'
  const paging = usePaging(rows, 50, `${needle}|${shift}|${show}|${sort}|${month}`)
  const monthLabel = month === months[0] ? 'this month' : monthName(month)
  const removedRows = removed.filter((e) => !needle || e.name.toLowerCase().includes(needle) || e.id === needle)

  return (
    <>
      <PageHead title="Employees" sub="People appear here after they are enrolled on the machine.">
        <button type="button" className="btn" onClick={() => { setNewId(''); setAdding(true) }}><Plus size={16} aria-hidden /> Add by machine ID</button>
      </PageHead>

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

      <div className="month-bar">
        <MonthPicker month={month} months={months} onChange={setMonth} />
        <p>Late and absent counts follow this month.</p>
      </div>
      <div className="filters">
        <SearchBox label="Search employees" placeholder="Name, job or ID" value={search} onChange={setSearch} />
        <Segmented label="Shift" value={shift} onChange={setShift}
          options={[{ value: 'all', label: 'Both shifts' }, ...Object.values(settings.shifts).map((s) => ({ value: s.id as string, label: s.name }))]} />
        <Segmented label="Show" value={show} onChange={setShow}
          options={[{ value: 'all', label: 'Everyone' }, { value: 'late', label: 'Had late days' }, { value: 'absent', label: 'Had absences' }]} />
        <Select label="Sort by" value={sort} onChange={setSort}
          options={[{ value: 'name', label: 'Name' }, { value: 'late', label: 'Most late' }, { value: 'absent', label: 'Most absent' }, { value: 'salary', label: 'Salary' }]} />
      </div>
      <ResultBar shown={rows.length} total={all.length} noun="employees" filtered={filtered}
        onClear={() => { setSearch(''); setShift('all'); setShow('all') }} />

      <section className="card flush">
        {rows.length === 0 ? <Empty>No employee matches this search.</Empty> : (
          <div className="scroll">
            <table>
              <thead>
                <tr><th>Employee</th><th>Shift</th><th>Day off</th><th className="num">Monthly salary</th><th className="num">Late {monthLabel}</th><th className="num">Absent {monthLabel}</th><th><span className="sr">Actions</span></th></tr>
              </thead>
              <tbody>
                {paging.rows.map(({ e, schedule, report }) => (
                  <tr key={e.id}>
                    <td><Person employee={e} /></td>
                    <td><ShiftName id={schedule.shift} /></td>
                    <td>{schedule.weeklyOff === null ? 'None' : WEEKDAYS[schedule.weeklyOff]}</td>
                    <td className="num">{rupees(e.salary!)}</td>
                    <td className="num">{report.lateDays}</td>
                    <td className="num">{report.absentDays}</td>
                    <td className="num actions-cell">
                      <ViewLink employee={e} search={`?month=${month}`} />
                      <button type="button" className="icon-btn" aria-label={`Edit ${e.name}`} onClick={() => setEditing(e)}><Pencil size={17} /></button>
                      <button type="button" className="icon-btn danger" aria-label={`Remove ${e.name}`} onClick={() => setRemoving(e)}><Trash2 size={17} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager {...paging} setPage={paging.setPage} />
      </section>

      {removedRows.length > 0 && (
        <section className="card removed">
          <h2>Removed</h2>
          <p className="muted">Removed people are deleted for good after 30 days. Restore them before then if it was a mistake.</p>
          <ul className="people">
            {removedRows.map((e) => (
              <li key={e.id}>
                {e.name ? <Person employee={e} /> : <span className="person"><strong>User ID {e.id}</strong><span>No details were added</span></span>}
                <span className="muted">Last day {mediumDate(e.removed!.lastDay)}, by {roleText[e.removed!.by]}</span>
                <button type="button" className="btn slim" onClick={() => setRestoring(e)}><RotateCcw size={15} aria-hidden /> Restore</button>
                <button type="button" className="btn slim danger-text" onClick={() => setDeleting(e)}><Trash2 size={15} aria-hidden /> Delete for good</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {adding && (
        <Modal small title="Add by machine ID" sub="Use this when the machine is not connected yet, or someone has not punched in."
          action="Add" onClose={() => setAdding(false)}
          onConfirm={async () => {
            const id = newId.trim()
            await addEmployee(id)
            notify(`User ID ${id} was added. Add their details next.`)
          }}>
          <label className="field">Machine user ID
            <input required autoFocus pattern="[A-Za-z0-9_\-]{1,24}" title="Letters, numbers, - or _" value={newId} onChange={(e) => setNewId(e.target.value)} autoComplete="off" inputMode="numeric" />
            <small>The number the person uses on the machine. They then appear under “New from the machine”.</small>
          </label>
        </Modal>
      )}
      {removing && <RemoveDialog employee={removing} onClose={() => setRemoving(null)} />}
      {deleting && <DeleteForeverDialog employee={deleting} onClose={() => setDeleting(null)} />}
      {restoring && <RestoreDialog employee={restoring} onClose={() => setRestoring(null)} />}
      {editing && <EmployeeDialog key={editing.id} employee={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
