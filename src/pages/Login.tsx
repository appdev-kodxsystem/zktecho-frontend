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
  const [mode, setMode] = useState<'signin' | 'forgot' | 'reset'>(() => (resetToken() ? 'reset' : 'signin'))
  const [notice, setNotice] = useState('')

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

  if (mode === 'forgot') return <ForgotScreen start={email} onBack={() => setMode('signin')} />
  if (mode === 'reset')
    return <ResetScreen token={resetToken()} onDone={() => { history.replaceState(null, '', '/'); setNotice('Your password was changed. Sign in with the new one.'); setMode('signin') }}
      onAskAgain={() => { history.replaceState(null, '', '/'); setMode('forgot') }} />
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
        {notice && <p className="notice" role="status">{notice}</p>}
        {error && <p className="problem" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Sign in'}</button>
        <p className="auth-note">New here? <button type="button" className="link" onClick={() => setSigningUp(true)}>Start your business</button></p>
        <p className="auth-note"><button type="button" className="link" onClick={() => setMode('forgot')}>Forgot your password?</button></p>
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

const resetToken = () => (location.pathname === '/reset-password' ? new URLSearchParams(location.search).get('token') ?? '' : '')

function ForgotScreen({ start, onBack }: { start: string; onBack: () => void }) {
  const [email, setEmail] = useState(start)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await auth.forgotPassword(email)
      setSent(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Try again.')
    }
    setBusy(false)
  }

  return (
    <main className="auth">
      <form className="auth-card" onSubmit={submit}>
        <img src="/icon.svg" alt="" width="44" height="44" />
        <h1>Reset your password</h1>
        {sent ? (
          <>
            <p className="sub">If that email has an account, we sent a link to it. It works once and lasts an hour. Check your spam folder too.</p>
            <button type="button" className="btn primary" onClick={onBack}>Back to sign in</button>
          </>
        ) : (
          <>
            <p className="sub">Enter the email you sign in with. We will send you a link to choose a new password.</p>
            <label className="field">Email
              <input required type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" autoFocus />
            </label>
            {error && <p className="problem" role="alert">{error}</p>}
            <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Send the link'}</button>
            <p className="auth-note"><button type="button" className="link" onClick={onBack}>Back to sign in</button></p>
          </>
        )}
      </form>
    </main>
  )
}

function ResetScreen({ token, onDone, onAskAgain }: { token: string; onDone: () => void; onAskAgain: () => void }) {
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
      await auth.resetPassword(token, password)
      onDone()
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
        <PasswordField label="New password" value={password} onChange={setPassword} autoComplete="new-password" hint={passwordHint} />
        <PasswordField label="Repeat new password" value={again} onChange={setAgain} autoComplete="new-password" />
        {error && <p className="problem" role="alert">{error} <button type="button" className="link" onClick={onAskAgain}>Get a new link</button></p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Save new password'}</button>
      </form>
    </main>
  )
}
