import { CalendarCheck, Undo2 } from 'lucide-react'
import { useState } from 'react'
import { monthReport, punchKey } from '../lib/attendance'
import { longDate, mediumDate, monthOf, rupees } from '../lib/time'
import { roleText, useStore } from '../store'
import type { DayRecord, Employee } from '../types'
import { DatePicker } from './DatePicker'
import { Modal } from './Modal'

/** Marks an absence as paid leave, or takes that back. Renders nothing on other days. */
export function LeaveAction({ employee, day }: { employee: Employee; day: DayRecord }) {
  const { records, settings, now, markLeave, cancelLeave, notify, isManager } = useStore()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const absent = day.status === 'absent'
  const onLeave = day.status === 'leave'
  if (!isManager || (!absent && !onLeave && day.status !== 'notin')) return null

  const dayPay = rupees(monthReport(employee, monthOf(day.date), records, settings, now).perDay)
  const leave = records.leaves[punchKey(employee.id, day.date)]
  const close = () => {
    setOpen(false)
    setReason('')
  }

  return (
    <>
      <button type="button" className="btn slim" onClick={() => setOpen(true)}
        aria-label={`${onLeave ? 'Cancel paid leave' : 'Mark paid leave'} for ${employee.name}, ${mediumDate(day.date)}`}>
        {onLeave ? <Undo2 size={15} aria-hidden /> : <CalendarCheck size={15} aria-hidden />}
        {onLeave ? 'Cancel leave' : 'Paid leave'}
      </button>
      {open && onLeave && (
        <Modal small danger title="Cancel this paid leave?" sub={`${employee.name}, ${longDate(day.date)}`}
          action="Cancel leave" cancel="Keep leave" onClose={close}
          onConfirm={async () => {
            await cancelLeave(employee.id, day.date)
            notify(`Paid leave cancelled for ${employee.name}.`)
          }}>
          <p>Without a check-in, the day counts as absent and one day of pay ({dayPay}) is deducted.</p>
          {leave && <p className="hint">Marked by {roleText[leave.by]} on {mediumDate(leave.markedOn)}{leave.reason && `. Reason: ${leave.reason}`}</p>}
        </Modal>
      )}
      {open && !onLeave && (
        <Modal small title="Mark as paid leave?" sub={`${employee.name}, ${longDate(day.date)}`}
          action="Mark paid leave" onClose={close}
          onConfirm={async () => {
            await markLeave(employee.id, day.date, reason.trim())
            notify(`${employee.name} is on paid leave for ${mediumDate(day.date)}.`)
          }}>
          <p>
            {absent
              ? `The ${dayPay} deduction for this day is removed.`
              : `No pay is deducted for this day. If ${employee.name} checks in later, the check-in counts instead.`}
          </p>
          <label className="field">Reason (optional)
            <input value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} placeholder="Sick, family, travel" autoComplete="off" />
          </label>
        </Modal>
      )}
    </>
  )
}

export function RemoveDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const { now, removeEmployee, notify } = useStore()
  const [lastDay, setLastDay] = useState(now.date)
  const name = employee.name || `User ID ${employee.id}`
  return (
    <Modal small danger title={`Remove ${name}?`} sub={employee.name && `Machine user ID ${employee.id}`}
      action="Remove employee" onClose={onClose}
      onConfirm={async () => {
        await removeEmployee(employee.id, lastDay)
        notify(`${name} was removed.`)
      }}>
      {employee.name ? (
        <>
          <p>They leave the employee list. Past attendance and salary slips are kept, and pay stops after the last working day.</p>
          <div className="field">Last working day
            <DatePicker label="Last working day" value={lastDay} min={employee.joined} max={now.date} onChange={setLastDay} />
          </div>
        </>
      ) : (
        <p>This ID will no longer ask for details.</p>
      )}
      <p className="hint">Also delete their fingerprint or face on the ZKTeco machine, or they can still check in there.</p>
    </Modal>
  )
}

export function RestoreDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const { restoreEmployee, notify } = useStore()
  const name = employee.name || `User ID ${employee.id}`
  return (
    <Modal small title={`Restore ${name}?`} action="Restore employee" onClose={onClose}
      onConfirm={async () => {
        await restoreEmployee(employee.id)
        notify(`${name} was restored.`)
      }}>
      <p>They return to the employee list with the same details. Working days missed since {mediumDate(employee.removed!.lastDay)} count as absent.</p>
    </Modal>
  )
}

export function DeleteForeverDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const { deleteEmployeeForever, notify } = useStore()
  const name = employee.name || `User ID ${employee.id}`
  return (
    <Modal small title={`Delete ${name} for good?`} action="Delete for good" onClose={onClose}
      onConfirm={async () => {
        await deleteEmployeeForever(employee.id)
        notify(`${name} was deleted for good.`)
      }}>
      <p>Their details, shifts, leaves and attendance records are erased, and past payroll no longer includes them. This cannot be undone.</p>
      <p className="muted">If they still have a record on the machine, delete them there too, or they will show up again as new.</p>
    </Modal>
  )
}
