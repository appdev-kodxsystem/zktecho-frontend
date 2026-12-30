// @vitest-environment jsdom
// @vitest-environment-options {"url": "http://localhost:5173"}
/**
 * Drives the real screens against a running backend that was filled with `npm run seed-demo`.
 * Skipped unless E2E_API is set:  E2E_API=http://127.0.0.1:4000 npm test
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const API = process.env.E2E_API

describe.skipIf(!API)('app against the real backend', () => {
  let Root: () => React.JSX.Element

  beforeAll(async () => {
    ;(import.meta.env as Record<string, string>).VITE_API_URL = API!
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
    window.scrollTo = () => {}
    const [{ AuthGate }, { StoreProvider }, { App }, { MemoryRouter }] = await Promise.all([
      import('./auth'), import('./store'), import('./App'), import('react-router-dom'),
    ])
    Root = () => (
      <AuthGate><StoreProvider><MemoryRouter><App /></MemoryRouter></StoreProvider></AuthGate>
    )
  })
  afterEach(() => { cleanup(); localStorage.clear() })

  const findDialog = () => waitFor(() => {
    const d = document.querySelector('dialog[open]') as HTMLElement | null
    if (!d) throw new Error('no dialog')
    return d
  })

  async function signIn(email: string, password = 'Demo1234') {
    const user = userEvent.setup()
    render(<Root />)
    await user.type(await screen.findByLabelText('Email'), email)
    await user.type(screen.getByLabelText('Password'), password)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    return user
  }

  it('rejects a wrong password with a clear message', async () => {
    await signIn('super@demo.test', 'Wrong1234')
    expect((await screen.findByRole('alert')).textContent).toContain('Incorrect email or password.')
  })

  it('super admin: sees every page in the menu and the day\'s numbers', async () => {
    await signIn('super@demo.test')
    const nav = await screen.findByRole('navigation', { name: 'Main' })
    for (const label of ['Today', 'Attendance', 'Employees', 'Payroll', 'Accounts', 'Settings'])
      expect(within(nav).getByText(label)).toBeTruthy()
    expect(await screen.findByText('Late today')).toBeTruthy()
    expect(screen.getByText(/Late arrivals, last \d+ days/)).toBeTruthy()
    expect(screen.getByText('Demo Super Admin')).toBeTruthy()
  })

  it('employee: only their own page, no manager actions', async () => {
    await signIn('bilal@demo.test')
    expect(await screen.findByRole('heading', { name: 'Bilal Ahmed' })).toBeTruthy()
    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(within(nav).getAllByRole('link')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: /Remove|Edit/ })).toBeNull()
    expect(screen.queryByText('Imran Qureshi')).toBeNull()
    expect(screen.getByText(/Salary (this month|for the month)/)).toBeTruthy()
  })

  it('admin: settings are read-only, accounts page only offers employee accounts', async () => {
    const user = await signIn('admin@demo.test')
    await screen.findByText('Late today')
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByText('Settings'))
    expect(await screen.findByText(/Only a super admin can change these settings/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Save settings' })).toBeNull()
    expect((screen.getByLabelText(/Name printed on salary slips/) as HTMLInputElement).matches(':disabled')).toBe(true)
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByText('Accounts'))
    expect(await screen.findByText('Bilal Ahmed')).toBeTruthy()
    expect(screen.queryByText('Demo Super Admin')).toBeNull()
  })

  it('editing an employee\'s shift is saved on the server and shows right away', async () => {
    const user = await signIn('super@demo.test')
    await screen.findByText('Late today')
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByText('Employees'))
    await user.click(await screen.findByRole('button', { name: 'Edit Kashif Mehmood' }))
    const dialog = await findDialog()
    await user.click(within(dialog).getByRole('radio', { name: /Evening/ }))
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))
    await waitFor(() => expect(screen.getByText('Changes to Kashif Mehmood were saved.')).toBeTruthy())
    // The server holds it: a brand new session sees the same.
    cleanup()
    const res = await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'super@demo.test', password: 'Demo1234' }) })
    const { accessToken } = await res.json()
    const data = await (await fetch(`${API}/api/data`, { headers: { authorization: `Bearer ${accessToken}` } })).json()
    const kashif = data.employees.find((e: { name: string }) => e.name === 'Kashif Mehmood')
    expect(kashif.schedules.at(-1).shift).toBe('evening')
  })

  it('a server refusal stays on screen instead of closing the dialog', async () => {
    const user = await signIn('super@demo.test')
    await screen.findByText('Late today')
    await user.click(within(screen.getByRole('navigation', { name: 'Main' })).getByText('Employees'))
    await user.click(await screen.findByRole('button', { name: 'Add by machine ID' }))
    const dialog = await findDialog()
    await user.type(within(dialog).getByLabelText(/Machine user ID/), '1') // already exists
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))
    expect((await within(dialog).findByRole('alert')).textContent).toContain('User ID 1 already exists.')
    expect(dialog.hasAttribute('open')).toBe(true)
  })
})

/** Needs a database with only the super admin: create it with `npm run create-superadmin`. E2E_API_EMPTY=http://127.0.0.1:4002 npm test */
describe.skipIf(!process.env.E2E_API_EMPTY)('no sign-up, and temporary passwords', () => {
  const API = process.env.E2E_API_EMPTY!
  afterEach(() => { cleanup(); localStorage.clear() })

  it('offers only sign-in, then makes someone choose their own password', { timeout: 30000 }, async () => {
    ;(import.meta.env as Record<string, string>).VITE_API_URL = API
    window.scrollTo = () => {}
    const [{ AuthGate }, { StoreProvider }, { App }, { MemoryRouter }] = await Promise.all([
      import('./auth'), import('./store'), import('./App'), import('react-router-dom'),
    ])
    const Root = () => <AuthGate><StoreProvider><MemoryRouter><App /></MemoryRouter></StoreProvider></AuthGate>
    const user = userEvent.setup()
    render(<Root />)
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
    for (const text of [/sign up/i, /register/i, /create account/i, /set up your account/i]) expect(screen.queryByText(text)).toBeNull()
    await user.type(screen.getByLabelText('Email'), 'owner@example.com')
    await user.type(screen.getByLabelText('Password'), 'Owner1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Super admin', {}, { timeout: 8000 })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /Sign out/ }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()

    // Someone is given a temporary password and must choose their own.
    const t = await (await fetch(`${API}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'owner@example.com', password: 'Owner1234' }) })).json()
    const made = await fetch(`${API}/api/users`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${t.accessToken}` }, body: JSON.stringify({ name: 'Sam', email: 'sam@example.com', password: 'Temp1234', role: 'admin' }) })
    expect(made.status).toBe(201)
    await user.type(screen.getByLabelText('Email'), 'sam@example.com')
    await user.type(screen.getByLabelText('Password'), 'Temp1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { name: 'Choose a new password' }, { timeout: 8000 })).toBeTruthy()
    await user.type(screen.getByLabelText('Temporary password'), 'Temp1234')
    await user.type(screen.getByLabelText('New password'), 'Mine12345')
    await user.type(screen.getByLabelText('Repeat new password'), 'Mine12345')
    await user.click(screen.getByRole('button', { name: 'Save password' }))
    expect(await screen.findByText('Sam', { selector: 'strong' }, { timeout: 8000 })).toBeTruthy()
    expect(screen.getByText('Admin')).toBeTruthy()
    // The admin's Accounts page offers employees only; a second admin is refused by the server.
    const again = await fetch(`${API}/api/users`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${t.accessToken}` }, body: JSON.stringify({ name: 'Two', email: 'two@example.com', password: 'Temp1234', role: 'admin' }) })
    expect(again.status).toBe(409)
  })
})
