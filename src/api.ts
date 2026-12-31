import axios, { AxiosError, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios'

/** Talks to the backend. Signs in, keeps the session, renews it when it runs out, and turns failures into readable errors. */
const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const REFRESH_KEY = 'attendance-refresh-token'

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) {
    super(message)
  }
}

/** The business an owner has open. Sent with every request as X-Org-Id. Anyone else only has one, so it is ignored. */
const ORG_KEY = 'attendance-org'
let orgChoice: string | null = (() => { try { return localStorage.getItem(ORG_KEY) } catch { return null } })()
export const getOrgChoice = () => orgChoice
export function setOrgChoice(id: string | null) {
  orgChoice = id
  try { id ? localStorage.setItem(ORG_KEY, id) : localStorage.removeItem(ORG_KEY) } catch { /* storage blocked */ }
}

let accessToken: string | null = null
let refreshing: Promise<boolean> | null = null
let onSignedOut: () => void = () => {}

export const setSignedOutHandler = (f: () => void) => {
  onSignedOut = f
}

const storage = {
  get: () => {
    try { return localStorage.getItem(REFRESH_KEY) } catch { return null }
  },
  set: (v: string | null) => {
    try { v ? localStorage.setItem(REFRESH_KEY, v) : localStorage.removeItem(REFRESH_KEY) } catch { /* storage blocked: the session lasts until reload */ }
  },
}

interface Options extends AxiosRequestConfig {
  /** Do not send the access token, and do not try to renew it on a 401 (sign-in, refresh). */
  public?: boolean
  retried?: boolean
}
type Config = InternalAxiosRequestConfig & Options

/** One axios instance for the whole app: `${VITE_API_URL}/api/...`. Empty VITE_API_URL means "same site" (the dev proxy). */
export const http = axios.create({ baseURL: `${BASE}/api`, timeout: 30_000, headers: { 'Content-Type': 'application/json' } })

http.interceptors.request.use((config: Config) => {
  if (!config.public && accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  if (!config.public && orgChoice) config.headers['X-Org-Id'] = orgChoice
  return config
})

/** An expired access token is renewed once and the request is repeated. */
http.interceptors.response.use(undefined, async (error: AxiosError) => {
  const config = error.config as Config | undefined
  if (config && error.response?.status === 401 && !config.public && !config.retried && accessToken !== null) {
    if (await refresh()) return http.request({ ...config, retried: true } as Config)
    accessToken = null
    onSignedOut()
  }
  throw error
})

function fallbackMessage(status: number) {
  if (status === 429) return 'Too many tries. Wait a few minutes and try again.'
  if (status === 403) return 'You are not allowed to do that.'
  if (status === 404) return 'That could not be found.'
  if (status >= 500) return 'Something went wrong on our side. Try again in a moment.'
  return 'That did not work. Please check what you entered and try again.'
}

function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e
  if (axios.isAxiosError(e)) {
    if (!e.response) return new ApiError('Cannot reach the server. Check your connection and try again.', 0, 'NETWORK')
    const body = e.response.data as { error?: string; code?: string } | undefined
    return new ApiError(body?.error ?? fallbackMessage(e.response.status), e.response.status, body?.code)
  }
  return new ApiError(e instanceof Error ? e.message : 'Something went wrong.', 0)
}

async function request<T>(method: string, url: string, data?: unknown, options: Options = {}): Promise<T> {
  try {
    const res = await http.request({ method, url, data, ...options })
    return (res.status === 204 ? undefined : res.data) as T
  } catch (e) {
    throw toApiError(e)
  }
}

export interface SessionUser {
  id: number
  email: string
  name: string
  role: 'employee' | 'admin' | 'superadmin'
  employeeId: string | null
  mustChangePassword: boolean
  orgId?: number | null
  orgName?: string | null
}
export interface Session {
  accessToken: string
  refreshToken: string
  user: SessionUser
}

function keep(s: Session) {
  accessToken = s.accessToken
  storage.set(s.refreshToken)
  return s.user
}

/** Swaps the saved refresh token for a new session. Many calls at once share one attempt. */
async function refresh(): Promise<boolean> {
  const token = storage.get()
  if (!token) return false
  refreshing ??= request<Session>('POST', '/auth/refresh', { refreshToken: token }, { public: true })
    .then((s) => (keep(s), true))
    .catch((e: ApiError) => {
      // A dead session is final; a dropped connection is not.
      if (e.status !== 0) storage.set(null)
      return false
    })
    .finally(() => { refreshing = null })
  return refreshing
}

/** A request with the saved session. */
export const api = <T = unknown>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown) =>
  request<T>(method, path, body)

export const auth = {
  /** Picks up the session from the last visit, if there is one. */
  async restore(): Promise<SessionUser | null> {
    if (!(await refresh())) return null
    return (await request<{ user: SessionUser }>('GET', '/auth/me')).user
  },
  async login(email: string, password: string) {
    setOrgChoice(null) // a different person may sign in than last time
    return keep(await request<Session>('POST', '/auth/login', { email, password }, { public: true }))
  },
  async signup(input: { businessName: string; name: string; email: string; password: string }) {
    setOrgChoice(null)
    return keep(await request<Session>('POST', '/auth/signup', input, { public: true }))
  },
  async forgotPassword(email: string) {
    await request('POST', '/auth/forgot-password', { email }, { public: true })
  },
  async resetPassword(token: string, password: string) {
    await request('POST', '/auth/reset-password', { token, password }, { public: true })
  },
  async changePassword(currentPassword: string, newPassword: string) {
    return keep(await request<Session>('POST', '/auth/change-password', { currentPassword, newPassword }))
  },
  async me() {
    return (await request<{ user: SessionUser }>('GET', '/auth/me')).user
  },
  async logout() {
    const token = storage.get()
    accessToken = null
    storage.set(null)
    setOrgChoice(null)
    if (token) await request('POST', '/auth/logout', { refreshToken: token }, { public: true }).catch(() => {})
  },
}
