import { KeyRound, Plus, Power, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../api'
import { Modal } from '../components/Modal'
import { Select } from '../components/Select'
import { Empty, PageHead } from '../components/ui'
import { mediumDate } from '../lib/time'
import { roleText, useStore } from '../store'
import type { Role } from '../types'

interface Account {
  id: number
  email: string
  name: string
  role: Role
  employeeId: string | null
  active: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
}

/** A random temporary password that passes the server's rules and avoids look-alike characters. */
export function temporaryPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const pick = (set: string, n: number) =>
    Array.from(crypto.getRandomValues(new Uint32Array(n)), (v) => set[v % set.length]).join('')
  return pick(letters, 6) + pick(digits, 3) + pick(letters + digits, 2)
}

export function UsersPage() {
  const { role, employees, everyone, notify } = useStore()
  const isSuper = role === 'superadmin'
  const [accounts, setAccounts] = useState<Account[] | null>(null)
  const [error, setError] = useState('')
  const [dialog, setDialog] = useState<{ kind: 'add' } | { kind: 'reset'; user: Account } | { kind: 'toggle'; user: Account } | { kind: 'delete'; user: Account } | null>(null)

  const load = useCallback(
    () => api<{ users: Account[] }>('GET', '/users').then((r) => { setAccounts(r.users); setError('') }).catch((e) => setError(e.message)),
    [],
  )
  useEffect(() => { load() }, [load])

  const employeeName = (id: string | null) => everyone.find((e) => e.id === id)?.name ?? (id ? `User ID ${id}` : '')

  return (
    <>
      <PageHead title="Accounts" sub={isSuper ? 'The admin and the employees who can sign in. There is one super admin (you) and at most one admin.' : 'Sign-in accounts for employees, so they can see their own attendance and salary.'}>
        <button type="button" className="btn primary" onClick={() => setDialog({ kind: 'add' })}><Plus size={16} aria-hidden /> Add account</button>
      </PageHead>
      {error && <p className="problem" role="alert">{error}</p>}
      <section className="card flush">
        {!accounts ? <Empty>Loading…</Empty> : accounts.length === 0 ? <Empty>No accounts yet.</Empty> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last sign-in</th><th><span className="sr">Actions</span></th></tr></thead>
              <tbody>
                {accounts.map((u) => (
                  <tr key={u.id}>
                    <td><strong>{u.name}</strong>{u.employeeId && <small className="muted block">Employee: {employeeName(u.employeeId)}</small>}</td>
                    <td>{u.email}</td>
                    <td>{roleText[u.role]}</td>
                    <td>
                      {!u.active ? <span className="status s-absent">Turned off</span>
                        : u.mustChangePassword ? <span className="status s-late">Has not signed in yet</span>
                        : <span className="status s-ontime">Active</span>}
                    </td>
                    <td>{u.lastLoginAt ? mediumDate(u.lastLoginAt.slice(0, 10)) : <span className="muted">Never</span>}</td>
                    <td className="num">
                      <button type="button" className="btn slim" onClick={() => setDialog({ kind: 'reset', user: u })}><KeyRound size={15} aria-hidden /> Reset password</button>{' '}
                      <button type="button" className="btn slim" onClick={() => setDialog({ kind: 'toggle', user: u })}><Power size={15} aria-hidden /> {u.active ? 'Turn off' : 'Turn on'}</button>{' '}
                      <button type="button" className="icon-btn danger" aria-label={`Delete ${u.name}'s account`} onClick={() => setDialog({ kind: 'delete', user: u })}><Trash2 size={17} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {dialog?.kind === 'add' && (
        <AddAccount canAddAdmin={isSuper && !(accounts ?? []).some((a) => a.role === 'admin')} taken={new Set((accounts ?? []).map((a) => a.employeeId))} choices={employees}
          onClose={() => setDialog(null)} onDone={(msg) => { notify(msg); load() }} />
      )}
      {dialog?.kind === 'delete' && (
        <Modal small danger title={`Delete ${dialog.user.name}'s account?`} action="Delete account" onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api('DELETE', `/users/${dialog.user.id}`)
            notify(`${dialog.user.name}'s account was deleted.`)
            load()
          }}>
          <p>They can no longer sign in.{dialog.user.employeeId ? ' Their employee record and attendance are kept.' : ' You can then create a different admin account.'}</p>
        </Modal>
      )}
      {dialog?.kind === 'reset' && <ResetPassword user={dialog.user} onClose={() => setDialog(null)} onDone={(msg) => { notify(msg); load() }} />}
      {dialog?.kind === 'toggle' && (
        <Modal small danger={dialog.user.active} title={`${dialog.user.active ? 'Turn off' : 'Turn on'} ${dialog.user.name}?`} action={dialog.user.active ? 'Turn off account' : 'Turn on account'}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await api('PATCH', `/users/${dialog.user.id}`, { active: !dialog.user.active })
            notify(`${dialog.user.name}'s account was turned ${dialog.user.active ? 'off' : 'on'}.`)
            load()
          }}>
          <p>{dialog.user.active ? 'They are signed out everywhere and cannot sign in until you turn it back on.' : 'They can sign in again with their current password.'}</p>
        </Modal>
      )}
    </>
  )
}

export function CopyablePassword({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="field">Temporary password
      <span className="password">
        <input required minLength={8} maxLength={128} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck={false} />
        <button type="button" className="btn slim" onClick={() => onChange(temporaryPassword())}>New</button>
        <button type="button" className="btn slim" onClick={() => navigator.clipboard?.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }).catch(() => {})}>{copied ? 'Copied' : 'Copy'}</button>
      </span>
      <small>Share it with them privately. They choose their own password the first time they sign in.</small>
    </div>
  )
}

function AddAccount({ canAddAdmin, taken, choices, onClose, onDone }: {
  canAddAdmin: boolean; taken: Set<string | null>; choices: { id: string; name: string }[]; onClose: () => void; onDone: (m: string) => void
}) {
  const free = choices.filter((e) => !taken.has(e.id))
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [kind, setKind] = useState<Role>('employee')
  const [employeeId, setEmployeeId] = useState(free[0]?.id ?? '')
  const [password, setPassword] = useState(temporaryPassword)
  return (
    <Modal title="Add account" action="Create account" onClose={onClose}
      onConfirm={async () => {
        await api('POST', '/users', { name, email, password, role: kind, employeeId: kind === 'employee' ? employeeId : null })
        onDone(`${name.trim()}'s account was created.`)
      }}>
      <div className="fields">
        {canAddAdmin && (
          <div className="field wide">Role
            <Select label="Role" value={kind} onChange={(v) => setKind(v as Role)}
              options={[{ value: 'employee', label: 'Employee: sees only their own attendance and salary' }, { value: 'admin', label: 'Admin: runs attendance, employees and payroll (only one)' }]} />
          </div>
        )}
        {kind === 'employee' && (
          <div className="field wide">Employee
            {free.length === 0 ? <small className="problem">Every employee already has an account.</small> : (
              <Select label="Employee" value={employeeId} onChange={(v) => { setEmployeeId(v); const n = free.find((e) => e.id === v)?.name; if (n && !name) setName(n) }}
                options={free.map((e) => ({ value: e.id, label: `${e.name} (ID ${e.id})` }))} />
            )}
          </div>
        )}
        <label className="field">Name<input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <label className="field">Email (used to sign in)<input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></label>
        <div className="wide"><CopyablePassword value={password} onChange={setPassword} /></div>
      </div>
    </Modal>
  )
}

function ResetPassword({ user, onClose, onDone }: { user: Account; onClose: () => void; onDone: (m: string) => void }) {
  const [password, setPassword] = useState(temporaryPassword)
  return (
    <Modal small title={`Reset password for ${user.name}`} sub="They are signed out everywhere and must choose a new password when they sign in." action="Reset password" onClose={onClose}
      onConfirm={async () => {
        await api('POST', `/users/${user.id}/reset-password`, { password })
        onDone(`Password reset for ${user.name}.`)
      }}>
      <CopyablePassword value={password} onChange={setPassword} />
    </Modal>
  )
}
