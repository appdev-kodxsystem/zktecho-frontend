import { Trash2, Upload } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useAuthOptional } from '../auth'
import { Avatar } from '../components/Avatar'
import { PageHead } from '../components/ui'
import { logoTypes, readLogo } from '../lib/logo'
import { demoPasswordHint, useProfile } from '../lib/profile'
import { roleText, useStore } from '../store'
import { passwordHint, PasswordField } from './Login'

const passwordOk = (p: string) => p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p)

/** My account: for every role. Picture, name and password. */
export function ProfilePage() {
  const { role, userName, notify, connected, org } = useStore()
  const auth = useAuthOptional()
  const key = auth ? `user-${auth.user.id}` : `demo-${role}`
  const [profile, update] = useProfile(key)
  const name = profile.name || userName
  const email = auth?.user.email ?? `${role === 'superadmin' ? 'owner' : role}@demo.test`
  const file = useRef<HTMLInputElement>(null)
  const [pictureError, setPictureError] = useState('')
  const [draft, setDraft] = useState(name)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [busy, setBusy] = useState(false)

  async function pick(f: File | undefined) {
    if (!f) return
    setPictureError('')
    try {
      update({ avatar: await readLogo(f) })
      notify('Your picture was changed.')
    } catch (e) {
      setPictureError(e instanceof Error ? e.message : 'Could not use that picture.')
    }
    if (file.current) file.current.value = ''
  }

  async function savePassword(e: FormEvent) {
    e.preventDefault()
    setPasswordError('')
    if (!passwordOk(next)) return setPasswordError(`The new password needs ${passwordHint.toLowerCase()}`)
    if (next !== again) return setPasswordError('The two new passwords are not the same.')
    if (next === current) return setPasswordError('Choose a password you have not used just now.')
    setBusy(true)
    try {
      if (auth) await auth.changePassword(current, next)
      else {
        if (current !== profile.demoPassword) throw new Error('The current password is not right.')
        update({ demoPassword: next })
      }
      setCurrent(''); setNext(''); setAgain('')
      notify('Your password was changed.')
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHead title="My account" sub={`${roleText[role]}${role === 'superadmin' ? '' : ` at ${org.name}`}`} />
      <div className="stack">
        <section className="card">
          <h2>Profile</h2>
          <div className="logo-row">
            <Avatar name={name} src={profile.avatar} size={72} />
            <div>
              <strong>Profile picture</strong>
              <p className="hint">PNG, JPG, WebP or SVG, up to 15 MB. Only you see it on this device.</p>
              <div className="actions-row">
                <input ref={file} type="file" accept={logoTypes.join(',')} className="sr" aria-label="Upload picture" onChange={(e) => pick(e.target.files?.[0])} />
                <button type="button" className="btn slim" onClick={() => file.current?.click()}><Upload size={14} aria-hidden /> {profile.avatar ? 'Change picture' : 'Upload picture'}</button>
                {profile.avatar && <button type="button" className="btn slim danger-text" onClick={() => update({ avatar: null })}><Trash2 size={14} aria-hidden /> Remove</button>}
              </div>
              {pictureError && <p className="problem" role="alert">{pictureError}</p>}
            </div>
          </div>
          <form className="fields" onSubmit={(e) => { e.preventDefault(); update({ name: draft.trim() }); notify('Your name was saved.') }}>
            <label className="field">Name
              <input required maxLength={60} value={draft} disabled={connected} onChange={(e) => setDraft(e.target.value)} autoComplete="name" />
              {connected && <small>Ask your admin to change the name on your account.</small>}
            </label>
            <label className="field">Email (used to sign in)
              <input value={email} disabled readOnly />
            </label>
            {!connected && <div className="wide"><button className="btn primary" disabled={!draft.trim() || draft.trim() === name}>Save name</button></div>}
          </form>
        </section>

        <section className="card">
          <h2>Password</h2>
          <form className="fields one" onSubmit={savePassword}>
            <PasswordField label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
            <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" hint={passwordHint} />
            <PasswordField label="Repeat new password" value={again} onChange={setAgain} autoComplete="new-password" />
            {passwordError && <p className="problem" role="alert">{passwordError}</p>}
            {!connected && <p className="hint">Demo mode: the starting password is {demoPasswordHint}. It is kept in this browser only.</p>}
            <div><button className="btn primary" disabled={busy || !current || !next}>{busy ? 'Please wait…' : 'Change password'}</button></div>
          </form>
          <p className="hint">{role === 'employee' ? 'If you forget it, ask your admin to reset it.' : role === 'admin' ? 'If you forget it, the super admin can reset it for you.' : 'You are the platform owner. Keep this password safe.'}</p>
        </section>
      </div>
    </>
  )
}
