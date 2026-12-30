import { useState, type FormEvent } from 'react'
import { ApiError } from '../api'
import { Modal } from '../components/Modal'
import { passwordHint, PasswordField } from './Login'

/** The full-screen version, shown when a manager gave someone a temporary password. */
export function ChangePasswordScreen({ forced, name, onChange, onSignOut }: {
  forced: boolean; name: string; onChange: (current: string, next: string) => Promise<void>; onSignOut: () => void
}) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (next !== again) return setError('The two new passwords are not the same.')
    setBusy(true)
    try {
      await onChange(current, next)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <img src="/icon.svg" alt="" width="44" height="44" />
        <h1>Choose a new password</h1>
        <p className="sub">{forced ? `Welcome, ${name}. The password you were given is temporary. Pick your own to continue.` : ''}</p>
        <PasswordField label={forced ? 'Temporary password' : 'Current password'} value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" hint={passwordHint} />
        <PasswordField label="Repeat new password" value={again} onChange={setAgain} autoComplete="new-password" />
        {error && <p className="problem" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Save password'}</button>
        <button type="button" className="link" onClick={onSignOut}>Sign out</button>
      </form>
    </main>
  )
}

/** The same thing from the account menu, as a dialog. */
export function ChangePasswordDialog({ onChange, onClose }: { onChange: (current: string, next: string) => Promise<void>; onClose: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  return (
    <Modal small title="Change password" sub="Other devices you are signed in on will be signed out." action="Change password" onClose={onClose}
      onConfirm={async () => {
        if (next !== again) throw new Error('The two new passwords are not the same.')
        await onChange(current, next)
      }}>
      <div className="fields one">
        <PasswordField label="Current password" value={current} onChange={setCurrent} autoComplete="current-password" />
        <PasswordField label="New password" value={next} onChange={setNext} autoComplete="new-password" hint={passwordHint} />
        <PasswordField label="Repeat new password" value={again} onChange={setAgain} autoComplete="new-password" />
      </div>
    </Modal>
  )
}
