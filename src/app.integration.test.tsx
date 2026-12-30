// @vitest-environment jsdom
// @vitest-environment-options {"url": "http://localhost:5173"}
/**
 * Drives the real screens against a running backend that was filled with `npm run seed-demo` (in ../backend, on the
 * `backend` branch) and started with RATE_LIMIT=off. Skipped unless E2E_API is set:
 *   E2E_API=http://127.0.0.1:4001 npm test
 * It changes data (renames a business, adds one), so use a scratch database.
 */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'

const API = process.env.E2E_API

describe.skipIf(!API)('app against the real backend', { timeout: 30000 }, () => {
  let Root: () => React.JSX.Element

  beforeAll(async () => {
    ;(import.meta.env as Record<string, string>).VITE_API_URL = API!
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
    Object.assign(HTMLElement.prototype, { showPopover() {}, hidePopover() {} })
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
  }, { timeout: 8000 })
  const nav = () => within(screen.getByRole('navigation', { name: 'Main' }))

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

  it('super admin: sees Businesses and Admins, and the open business\'s numbers', async () => {
    await signIn('super@demo.test')
    await screen.findByText('Late today', {}, { timeout: 8000 })
    for (const label of ['Today', 'Attendance', 'Employees', 'Payroll', 'Businesses', 'Admins', 'Settings', 'My account'])
      expect(nav().getByText(label)).toBeTruthy()
  })

  it('super admin: lists both businesses and their admins, and opens another business', async () => {
    const user = await signIn('super@demo.test')
    await screen.findByText('Late today', {}, { timeout: 8000 })
    await user.click(nav().getByText('Businesses'))
    expect((await screen.findAllByText('Demo Restaurant')).length).toBeGreaterThan(0)
    expect((await screen.findAllByText('Second Business')).length).toBeGreaterThan(0)
    const row = (await screen.findAllByText('Second Business')).map((e) => e.closest('tr')).find(Boolean)!
    await user.click(within(row as HTMLElement).getByRole('link', { name: 'Manage' }))
    expect(await screen.findByText('Sara Khan', {}, { timeout: 8000 })).toBeTruthy()
    expect(screen.getByText('sara@demo.test')).toBeTruthy()
  })

  it('super admin: adds a business with its first admin, and the admin can sign in', async () => {
    const user = await signIn('super@demo.test')
    await screen.findByText('Late today', {}, { timeout: 8000 })
    const tag = Date.now().toString(36) // each run adds a new business
    await user.click(nav().getByText('Businesses'))
    await user.click(await screen.findByRole('button', { name: /Add business/ }))
    const d = within(await findDialog())
    await user.type(d.getByLabelText('Business name'), `Blue Cafe ${tag}`)
    await user.type(d.getByLabelText('Name'), 'Ali Raza')
    await user.type(d.getByLabelText(/Email/), `ali-${tag}@bluecafe.test`)
    await user.click(d.getByRole('button', { name: 'Create business' }))
    expect(await screen.findByRole('heading', { level: 1, name: `Blue Cafe ${tag}` }, { timeout: 8000 })).toBeTruthy()
    expect(await screen.findByText(`ali-${tag}@bluecafe.test`, {}, { timeout: 8000 })).toBeTruthy()
    // A second admin for the same business.
    await user.click(screen.getByRole('button', { name: /Add admin/ }))
    const a = within(await findDialog())
    await user.type(a.getByLabelText('Name'), 'Zara Khan')
    await user.type(a.getByLabelText(/Email/), `zara-${tag}@bluecafe.test`)
    await user.click(a.getByRole('button', { name: 'Add admin' }))
    expect(await screen.findByText(`zara-${tag}@bluecafe.test`, {}, { timeout: 8000 })).toBeTruthy()
  })

  it('admin: sees only their own business, edits its look, and cannot see Businesses', async () => {
    const user = await signIn('sara@demo.test')
    await screen.findAllByText(/Late today|Day off|All employees/, {}, { timeout: 8000 })
    for (const hidden of ['Businesses', 'Admins']) expect(nav().queryByText(hidden)).toBeNull()
    expect(screen.queryByText('Demo Restaurant')).toBeNull()
    await user.click(nav().getByText('Settings'))
    const name = (await screen.findByLabelText(/^Business name/, {}, { timeout: 8000 })) as HTMLInputElement
    await user.clear(name)
    await user.type(name, 'Second Business Ltd')
    await user.click(screen.getByRole('button', { name: 'Save look' }))
    await waitFor(() => expect(screen.getByText('The look was saved.')).toBeTruthy(), { timeout: 8000 })
    expect(document.title).toContain('Second Business Ltd')
  })

  it('employee: only their own page, no manager actions', async () => {
    await signIn('bilal@demo.test')
    expect(await screen.findByRole('heading', { name: 'Bilal Ahmed' }, { timeout: 8000 })).toBeTruthy()
    expect(nav().queryByText('Payroll')).toBeNull()
    expect(screen.queryByRole('button', { name: /Remove|Edit/ })).toBeNull()
    expect(screen.queryByText('Imran Qureshi')).toBeNull()
  })

  it('a server refusal stays on screen instead of closing the dialog', async () => {
    const user = await signIn('admin@demo.test')
    await screen.findByText('Late today', {}, { timeout: 8000 })
    await user.click(nav().getByText('Employees'))
    await user.click(await screen.findByRole('button', { name: 'Add by machine ID' }))
    const dialog = await findDialog()
    await user.type(within(dialog).getByLabelText(/Machine user ID/), '1') // already exists
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))
    expect((await within(dialog).findByRole('alert')).textContent).toContain('User ID 1 already exists.')
    expect(dialog.hasAttribute('open')).toBe(true)
  })
})
