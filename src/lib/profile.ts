import { useCallback, useEffect, useState } from 'react'
import { isLogo } from './logo'

/** What a person changes about themselves. Kept in this browser (the backend has no profile picture yet). */
export interface Profile {
  name: string
  avatar: string | null
  /** Demo mode only: the password this browser pretends to check. */
  demoPassword: string
}

const DEMO_PASSWORD = 'Demo1234'
const read = (key: string): Profile => {
  try {
    const raw = JSON.parse(localStorage.getItem(`attendance-profile-${key}`) ?? '{}')
    return {
      name: typeof raw.name === 'string' ? raw.name : '',
      avatar: isLogo(raw.avatar) ? raw.avatar : null,
      demoPassword: typeof raw.demoPassword === 'string' ? raw.demoPassword : DEMO_PASSWORD,
    }
  } catch {
    return { name: '', avatar: null, demoPassword: DEMO_PASSWORD }
  }
}
export const demoPasswordHint = DEMO_PASSWORD

/** The saved profile for one person (`key`), shared by every component that shows it. */
export function useProfile(key: string) {
  const [profile, setProfile] = useState(() => read(key))
  useEffect(() => {
    setProfile(read(key))
    const again = () => setProfile(read(key))
    window.addEventListener('attendance-profile', again)
    return () => window.removeEventListener('attendance-profile', again)
  }, [key])
  const update = useCallback((change: Partial<Profile>) => {
    const next = { ...read(key), ...change }
    localStorage.setItem(`attendance-profile-${key}`, JSON.stringify(next))
    window.dispatchEvent(new Event('attendance-profile'))
  }, [key])
  return [profile, update] as const
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'
