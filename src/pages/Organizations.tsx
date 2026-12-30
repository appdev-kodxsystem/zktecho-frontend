import { ArrowLeft, Building2, KeyRound, Plus, Power, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { BrandingEditor } from '../components/Branding'
import { ResultBar, SearchBox } from '../components/filters'
import { Modal } from '../components/Modal'
import { Empty, PageHead } from '../components/ui'
import { themeOk } from '../lib/theme'
import { mediumDate } from '../lib/time'
import { useStore } from '../store'
import type { Branding } from '../types'
import { CopyablePassword, temporaryPassword } from './Users'
import { NotFound } from './NotFound'

export function Logo({ logo, name }: { logo: string | null; name: string }) {
  return <span className="brand-tile logo-cell" title={name}>{logo ? <img src={logo} alt="" /> : <Building2 size={18} aria-hidden />}</span>
}

/** All businesses. Only the super admin sees this. */
export function OrganizationsPage() {
  const { orgs, org, createOrg, switchOrg, notify } = useStore()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')
  const needle = search.trim().toLowerCase()
  const rows = orgs.filter((o) => !needle || o.name.toLowerCase().includes(needle))

  return (
    <>
      <PageHead title="Businesses" sub="Each business has its own employees, attendance, admins, name, logo and colours.">
        <button type="button" className="btn primary" onClick={() => setAdding(true)}><Plus size={16} aria-hidden /> Add business</button>
      </PageHead>
      <div className="filters">
        <SearchBox value={search} onChange={setSearch} label="Search businesses" placeholder="Business name" />
      </div>
      <ResultBar shown={rows.length} total={orgs.length} noun="businesses" filtered={!!needle} onClear={() => setSearch('')} />
      <section className="card flush">
        {rows.length === 0 ? <Empty>No business matches this search.</Empty> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Business</th><th className="num">Employees</th><th className="num">Admins</th><th><span className="sr">Actions</span></th></tr></thead>
              <tbody>
                {rows.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <span className="org-cell"><Logo logo={o.logo} name={o.name} />
                        <span className="person"><strong>{o.name}</strong>{o.id === org.id && <span>Open now</span>}</span>
                      </span>
                    </td>
                    <td className="num">{o.employees}</td>
                    <td className="num">{o.admins}</td>
                    <td className="num">
                      <Link className="btn slim" to={`/organizations/${o.id}`}>Manage</Link>{' '}
                      <button type="button" className="btn slim" onClick={() => { switchOrg?.(o.id); navigate('/') }}>Open</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {adding && (
        <NewBusiness onClose={() => setAdding(false)}
          onCreate={async (input) => {
            const id = await createOrg!(input)
            notify(`${input.name.trim()} was created. Set its logo and colours next.`)
            navigate(`/organizations/${id}`)
          }} />
      )}
    </>
  )
}

function NewBusiness({ onCreate, onClose }: {
  onCreate: (i: { name: string; adminName: string; adminEmail: string; adminPassword: string }) => Promise<void>; onClose: () => void
}) {
  const [name, setName] = useState('')
  const [adminName, setAdminName] = useState('')
  const [adminEmail, setAdminEmail] = useState('')
  const [adminPassword, setAdminPassword] = useState(temporaryPassword)
  return (
    <Modal title="Add business" sub="You create the business, then add the admin who will run it." action="Create business" onClose={onClose}
      onConfirm={() => onCreate({ name, adminName, adminEmail, adminPassword })}>
      <div className="fields">
        <label className="field wide">Business name
          <input required autoFocus maxLength={80} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" />
        </label>
        <h3 className="wide">First admin</h3>
        <label className="field">Name<input required maxLength={60} value={adminName} onChange={(e) => setAdminName(e.target.value)} autoComplete="off" /></label>
        <label className="field">Email (used to sign in)<input required type="email" maxLength={254} value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} autoComplete="off" /></label>
        <div className="wide"><CopyablePassword value={adminPassword} onChange={setAdminPassword} /></div>
      </div>
    </Modal>
  )
}


/** The admins of one business, with adding, password reset, turning off and removing. */
export function AdminsSection({ id }: { id: string }) {
  const { adminsOf, addAdmin, setAdminActive, removeAdmin, resetAdminPassword, notify } = useStore()
  const [dialog, setDialog] = useState<'admin' | { reset: string } | { remove: string } | null>(null)
  const admins = adminsOf(id)
  return (
    <>
        <section className="card flush">
          <div className="card-head">
            <div><h2>Admins</h2><p>They sign in to this business only and run its employees, attendance and pay.</p></div>
            <button type="button" className="btn slim" onClick={() => setDialog('admin')}><Plus size={15} aria-hidden /> Add admin</button>
          </div>
          {admins.length === 0 ? <Empty>No admin yet. Add one so someone can run this business.</Empty> : (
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
                          await setAdminActive!(id, a.id, !a.active)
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

      {dialog === 'admin' && <AddAdmin onClose={() => setDialog(null)} onAdd={async (i) => { await addAdmin!(id, i); notify(`${i.name.trim()} was added as an admin.`) }} />}
      {dialog && typeof dialog === 'object' && 'remove' in dialog && (
        <Modal small danger title={`Remove ${admins.find((a) => a.id === dialog.remove)?.name ?? 'this admin'}?`} action="Remove admin" onClose={() => setDialog(null)}
          onConfirm={async () => { const a = admins.find((x) => x.id === dialog.remove); await removeAdmin!(id, dialog.remove); notify(`${a?.name ?? 'The admin'} was removed.`) }}>
          <p>They can no longer sign in. Everything they entered stays.</p>
        </Modal>
      )}
      {dialog && typeof dialog === 'object' && 'reset' in dialog && (
        <ResetAdmin name={admins.find((a) => a.id === dialog.reset)?.name ?? ''} onClose={() => setDialog(null)}
          onReset={async (pw) => { await resetAdminPassword!(id, dialog.reset, pw); notify('Password reset. Share the new one privately.') }} />
      )}
    </>
  )
}

/** Super admin: the admins of the business that is open now. */
export function AdminsPage() {
  const { org, orgs } = useStore()
  return (
    <>
      <PageHead title="Admins" sub={orgs.length > 1 ? `Who can run ${org.name}. Switch business in the sidebar to manage another.` : `Who can run ${org.name}.`} />
      <div className="stack wide"><AdminsSection id={org.id} /></div>
    </>
  )
}

/** One business: its look, its admins, and removing it. */
export function OrganizationPage() {
  const { id = '' } = useParams()
  const { orgs, adminsOf, settings, org, saveBranding, deleteOrg, notify, switchOrg } = useStore()
  const navigate = useNavigate()
  const summary = orgs.find((o) => o.id === id)
  const [form, setForm] = useState<Branding | null>(null)
  const [dialog, setDialog] = useState<'delete' | null>(null)

  // Editing a business makes it the open one, so its current look is at hand.
  useEffect(() => {
    if (summary && org.id !== id) switchOrg?.(id)
  }, [id, summary, org.id, switchOrg])
  const current: Branding = { restaurant: settings.restaurant, logo: settings.logo, theme: settings.theme }
  useEffect(() => {
    if (org.id === id && form === null) setForm(current)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  if (!summary) return <NotFound what="business" />
  const changed = !!form && JSON.stringify(form) !== JSON.stringify(current)

  return (
    <>
      <Link to="/organizations" className="back"><ArrowLeft size={16} aria-hidden /> Businesses</Link>
      <PageHead title={summary.name} sub={`${summary.employees} employees · ${adminsOf(id).length} ${adminsOf(id).length === 1 ? 'admin' : 'admins'}`}>
        <button type="button" className="btn" onClick={() => navigate('/')}>Open this business</button>
      </PageHead>

      <div className="stack wide">
        <section className="card">
          <h2>Name, logo and colours</h2>
          {form ? (
            <form onSubmit={async (e) => {
              e.preventDefault()
              try {
                await saveBranding!(id, form)
                setForm(null)
                notify('The look was saved.')
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Could not save.')
              }
            }}>
              <BrandingEditor value={form} onChange={setForm} />
              <div className="save-bar">
                <button className="btn primary" disabled={!changed || !themeOk(form.theme) || !form.restaurant.trim()}>Save</button>
                {changed && <button type="button" className="btn" onClick={() => setForm(null)}>Undo changes</button>}
              </div>
            </form>
          ) : <p className="muted">Loading…</p>}
        </section>

        <AdminsSection id={id} />

        <section className="card danger-zone">
          <h2>Delete this business</h2>
          <p className="hint">Removes the business with its employees, attendance, leave and admins. This cannot be undone.</p>
          <button type="button" className="btn danger" disabled={orgs.length <= 1} onClick={() => setDialog('delete')}>Delete {summary.name}</button>
          {orgs.length <= 1 && <p className="hint">You need at least one business.</p>}
        </section>
      </div>

      {dialog === 'delete' && <DeleteBusiness name={summary.name} onClose={() => setDialog(null)}
        onDelete={async () => { await deleteOrg!(id); notify(`${summary.name} was deleted.`); navigate('/organizations') }} />}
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

function DeleteBusiness({ name, onDelete, onClose }: { name: string; onDelete: () => Promise<void>; onClose: () => void }) {
  const [typed, setTyped] = useState('')
  return (
    <Modal small danger title={`Delete ${name}?`} action="Delete business" onClose={onClose}
      onConfirm={async () => {
        if (typed.trim() !== name) throw new Error('Type the business name exactly to confirm.')
        await onDelete()
      }}>
      <p>All of its employees, attendance records and admin accounts are removed for good.</p>
      <label className="field">Type <strong>{name}</strong> to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      </label>
    </Modal>
  )
}
