import { Eye, EyeOff } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { ApiError, auth, type SessionUser } from '../api'

export const passwordHint = 'At least 8 characters, with letters and a number.'

export function PasswordField({ label, value, onChange, autoComplete, hint }: {
  label: string; value: string; onChange: (v: string) => void; autoComplete: string; hint?: string
}) {
  const [shown, setShown] = useState(false)
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <span className="password">
        <input id={id} required type={shown ? 'text' : 'password'} value={value} maxLength={128} autoComplete={autoComplete}
          aria-describedby={hint ? `${id}-hint` : undefined} onChange={(e) => onChange(e.target.value)} />
        <button type="button" className="icon-btn" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  )
}

/** Sign in, or start a new business and become its owner. Admins and employees are added by the people above them. */
export function LoginScreen({ onSignedIn }: { onSignedIn: (u: SessionUser) => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [signingUp, setSigningUp] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      onSignedIn(await auth.login(email, password))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      setBusy(false)
    }
  }

  if (signingUp) return <SignupScreen onSignedIn={onSignedIn} onBack={() => setSigningUp(false)} />

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <img src="/icon.svg" alt="" width="44" height="44" />
        <h1>Sign in</h1>
        <p className="sub">Staff attendance and payroll.</p>
        <label className="field">Email
          <input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus />
        </label>
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
        {error && <p className="problem" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Sign in'}</button>
        <p className="auth-note">New here? <button type="button" className="link" onClick={() => setSigningUp(true)}>Start your business</button></p>
        <details className="auth-help">
          <summary>Forgot your password?</summary>
          <ul>
            <li><strong>Employee:</strong> ask your manager (admin). They reset it and give you a temporary password.</li>
            <li><strong>Admin:</strong> ask the owner of your business to reset it.</li>
            <li><strong>Owner:</strong> ask whoever runs the server. They can reset it from the terminal.</li>
          </ul>
          <p>Sign in with the temporary password. You will then choose your own.</p>
        </details>
      </form>
    </main>
  )
}

function SignupScreen({ onSignedIn, onBack }: { onSignedIn: (u: SessionUser) => void; onBack: () => void }) {
  const [businessName, setBusinessName] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (password !== again) return setError('The two passwords are not the same.')
    setBusy(true)
    try {
      onSignedIn(await auth.signup({ businessName, name, email, password }))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <img src="/icon.svg" alt="" width="44" height="44" />
        <h1>Start your business</h1>
        <p className="sub">You own this business. You add its admins and staff after.</p>
        <label className="field">Business name
          <input required maxLength={80} value={businessName} onChange={(e) => setBusinessName(e.target.value)} autoComplete="organization" autoFocus />
        </label>
        <label className="field">Your name
          <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label className="field">Email (you sign in with this)
          <input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
        </label>
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="new-password" hint={passwordHint} />
        <PasswordField label="Repeat password" value={again} onChange={setAgain} autoComplete="new-password" />
        {error && <p className="problem" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Create my business'}</button>
        <p className="auth-note">Already have an account? <button type="button" className="link" onClick={onBack}>Sign in</button></p>
      </form>
    </main>
  )
}
