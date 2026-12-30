import { KeyRound, Plus, Power, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Avatar } from '../components/Avatar'
import { Modal } from '../components/Modal'
import { Empty, PageHead } from '../components/ui'
import { mediumDate } from '../lib/time'
import { useStore } from '../store'
import { CopyablePassword, temporaryPassword } from './Users'

/** The owner's page: who can run this business, with adding, password reset, turning off and removing. */
export function AdminsPage() {
  const { org, admins, addAdmin, setAdminActive, removeAdmin, resetAdminPassword, notify } = useStore()
  const [dialog, setDialog] = useState<'admin' | { reset: string } | { remove: string } | null>(null)
  return (
    <>
      <PageHead title="Admins" sub={`Who can run ${org.name}. They see everything except your owner settings.`} />
      <div className="stack wide">
        <section className="card flush">
          <div className="card-head">
            <div><h2>Admins</h2><p>They run its employees, attendance and pay. They cannot change pay rules or delete the business.</p></div>
            <button type="button" className="btn slim" onClick={() => setDialog('admin')}><Plus size={15} aria-hidden /> Add admin</button>
          </div>
          {admins.length === 0 ? <Empty>No admin yet. Add one if someone else should help run this business.</Empty> : (
            <div className="scroll">
              <table className="admin-table">
                <thead><tr><th>Admin</th><th>Status</th><th>Added</th><th><span className="sr">Actions</span></th></tr></thead>
                <tbody>
                  {admins.map((a) => (
                    <tr key={a.id} className={a.active ? '' : 'is-off'}>
                      <td>
                        <span className="org-cell"><Avatar name={a.name} src={null} size={40} />
                          <span className="person"><strong>{a.name}</strong><span>{a.email}</span></span>
                        </span>
                      </td>
                      <td>{a.active ? <span className="status s-ontime">Active</span> : <span className="status s-absent">Turned off</span>}</td>
                      <td className="nowrap">{mediumDate(a.addedOn)}</td>
                      <td className="num"><div className="row-actions">
                        <button type="button" className="btn slim" onClick={() => setDialog({ reset: a.id })}><KeyRound size={15} aria-hidden /> Reset password</button>
                        <button type="button" className="btn slim" onClick={async () => {
                          await setAdminActive!(a.id, !a.active)
                          notify(`${a.name}'s account was turned ${a.active ? 'off' : 'on'}.`)
                        }}><Power size={15} aria-hidden /> {a.active ? 'Turn off' : 'Turn on'}</button>
                        <button type="button" className="icon-btn danger" aria-label={`Remove ${a.name}`} onClick={() => setDialog({ remove: a.id })}><Trash2 size={17} /></button>
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {dialog === 'admin' && <AddAdmin onClose={() => setDialog(null)} onAdd={async (i) => { await addAdmin!(i); notify(`${i.name.trim()} was added as an admin.`) }} />}
      {dialog && typeof dialog === 'object' && 'remove' in dialog && (
        <Modal small danger title={`Remove ${admins.find((a) => a.id === dialog.remove)?.name ?? 'this admin'}?`} action="Remove admin" onClose={() => setDialog(null)}
          onConfirm={async () => { const a = admins.find((x) => x.id === dialog.remove); await removeAdmin!(dialog.remove); notify(`${a?.name ?? 'The admin'} was removed.`) }}>
          <p>They can no longer sign in. Everything they entered stays.</p>
        </Modal>
      )}
      {dialog && typeof dialog === 'object' && 'reset' in dialog && (
        <ResetAdmin name={admins.find((a) => a.id === dialog.reset)?.name ?? ''} onClose={() => setDialog(null)}
          onReset={async (pw) => { await resetAdminPassword!(dialog.reset, pw); notify('Password reset. Share the new one privately.') }} />
      )}
    </>
  )
}




function AddAdmin({ onAdd, onClose }: { onAdd: (i: { name: string; email: string; password: string }) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState(temporaryPassword)
  return (
    <Modal title="Add admin" action="Add admin" onClose={onClose} onConfirm={() => onAdd({ name, email, password })}>
      <div className="fields">
        <label className="field">Name<input required autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" /></label>
        <label className="field">Email (used to sign in)<input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" /></label>
        <div className="wide"><CopyablePassword value={password} onChange={setPassword} /></div>
      </div>
    </Modal>
  )
}

function ResetAdmin({ name, onReset, onClose }: { name: string; onReset: (pw: string) => Promise<void>; onClose: () => void }) {
  const [password, setPassword] = useState(temporaryPassword)
  return (
    <Modal small title={`Reset password for ${name}`} sub="They must choose a new password when they sign in." action="Reset password" onClose={onClose} onConfirm={() => onReset(password)}>
      <CopyablePassword value={password} onChange={setPassword} />
    </Modal>
  )
}
