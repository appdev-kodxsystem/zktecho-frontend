import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { auth, setSignedOutHandler, type SessionUser } from './api'
import { ChangePasswordScreen } from './pages/ChangePassword'
import { LoginScreen } from './pages/Login'

interface Auth {
  user: SessionUser
  signOut: () => Promise<void>
  changePassword: (current: string, next: string) => Promise<void>
}

const Context = createContext<Auth | null>(null)

type State = { phase: 'loading' } | { phase: 'out' } | { phase: 'in'; user: SessionUser } | { phase: 'down' }

/** Shows the sign-in screen until someone is signed in, then the app. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ phase: 'loading' })

  const start = useCallback(async () => {
    setState({ phase: 'loading' })
    try {
      const user = await auth.restore()
      setState(user ? { phase: 'in', user } : { phase: 'out' })
    } catch {
      setState({ phase: 'down' })
    }
  }, [])

  useEffect(() => {
    setSignedOutHandler(() => setState({ phase: 'out' }))
    start()
  }, [start])

  const value = useMemo<Auth | null>(() => {
    if (state.phase !== 'in') return null
    return {
      user: state.user,
      signOut: async () => {
        await auth.logout()
        setState({ phase: 'out' })
      },
      changePassword: async (current, next) => {
        const user = await auth.changePassword(current, next)
        setState({ phase: 'in', user })
      },
    }
  }, [state])

  if (state.phase === 'loading') return <p className="boot" role="status">Loading…</p>
  if (state.phase === 'down')
    return (
      <div className="boot">
        <p>Cannot reach the server.</p>
        <button type="button" className="btn primary" onClick={start}>Try again</button>
      </div>
    )
  if (state.phase === 'out')
    return <LoginScreen onSignedIn={(user) => setState({ phase: 'in', user })} />
  if (state.user.mustChangePassword && value) return <ChangePasswordScreen forced onChange={value.changePassword} onSignOut={value.signOut} name={state.user.name} />
  return <Context.Provider value={value}>{children}</Context.Provider>
}

/** For screens that also run without a backend, where there is no sign-in. */
export const useAuthOptional = () => useContext(Context)

export function useAuth() {
  const a = useContext(Context)
  if (!a) throw new Error('useAuth must be used inside AuthGate')
  return a
}
