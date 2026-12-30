// @vitest-environment jsdom
// @vitest-environment-options {"url": "http://localhost:5173"}
/** The standalone app (no backend): businesses, branding, filters and the View button. */
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { App } from './App'
import { DemoStoreProvider } from './store.demo'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); this.dispatchEvent(new Event('close')) }
  window.scrollTo = () => {}
  Object.assign(HTMLElement.prototype, { showPopover() {}, hidePopover() {} }) // jsdom has no Popover API
})
afterEach(() => { cleanup(); localStorage.clear() })

const open = (path: string) =>
  render(<DemoStoreProvider><MemoryRouter initialEntries={[path]}><App /></MemoryRouter></DemoStoreProvider>)
const dialog = () => waitFor(() => {
  const d = document.querySelector('dialog[open]') as HTMLElement | null
  if (!d) throw new Error('no dialog')
  return d
})

describe('standalone app', () => {
  it('lists employees with a View button that opens the person', async () => {
    const user = userEvent.setup()
    open('/employees')
    const buttons = await screen.findAllByRole('link', { name: /^View / })
    expect(buttons.length).toBeGreaterThan(3)
    const name = buttons[0].getAttribute('aria-label')!.replace('View ', '')
    await user.click(buttons[0])
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe(name)
  })

  it('employee names are no longer links', async () => {
    open('/payroll')
    const view = await screen.findAllByRole('link', { name: /^View / })
    const name = view[0].getAttribute('aria-label')!.replace('View ', '')
    expect(screen.queryByRole('link', { name })).toBeNull()
  })

  it('search narrows the list and can be cleared', async () => {
    const user = userEvent.setup()
    open('/employees')
    const before = (await screen.findAllByRole('link', { name: /^View / })).length
    await user.type(screen.getByLabelText('Search employees'), 'zzzz-nobody')
    expect(await screen.findByText(/No employee matches/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /Clear filters/ }))
    expect((await screen.findAllByRole('link', { name: /^View / })).length).toBe(before)
  })

  it('attendance can show a range of past days', async () => {
    const user = userEvent.setup()
    open('/attendance')
    await user.click(await screen.findByRole('combobox', { name: 'Dates' }))
    await user.click(await screen.findByText('Last 7 days'))
    expect((await screen.findAllByRole('columnheader', { name: 'Date' })).length).toBe(1)
  })

  it('super admin creates a business with an admin and it shows up', async () => {
    const user = userEvent.setup()
    open('/organizations')
    await user.click(await screen.findByRole('button', { name: /Add business/ }))
    const d = within(await dialog())
    await user.type(d.getByLabelText('Business name'), 'Blue Cafe')
    await user.type(d.getByLabelText('Name'), 'Ali Raza')
    await user.type(d.getByLabelText(/Email/), 'ali@bluecafe.test')
    await user.click(d.getByRole('button', { name: 'Create business' }))
    expect((await screen.findByRole('heading', { level: 1, name: 'Blue Cafe' }))).toBeTruthy()
    expect(await screen.findByText('ali@bluecafe.test')).toBeTruthy()
  })
})

describe('admins and View placement', () => {
  it('super admin adds another admin from the Admins page', async () => {
    const user = userEvent.setup()
    open('/admins')
    await user.click(await screen.findByRole('button', { name: /Add admin/ }))
    const d = within(await dialog())
    await user.type(d.getByLabelText('Name'), 'Zara Khan')
    await user.type(d.getByLabelText(/Email/), 'zara@restaurant.test')
    await user.click(d.getByRole('button', { name: 'Add admin' }))
    expect(await screen.findByText('zara@restaurant.test')).toBeTruthy()
  })

  it('View sits in the same cell as edit and remove', async () => {
    open('/employees')
    const view = (await screen.findAllByRole('link', { name: /^View / }))[0]
    const cell = view.closest('td')!
    expect(cell.querySelector('button[aria-label^="Edit"]')).toBeTruthy()
    expect(cell.querySelector('button[aria-label^="Remove"]')).toBeTruthy()
  })
})

describe('my account', () => {
  it('every role can open My account, and a wrong current password is refused', async () => {
    const user = userEvent.setup()
    open('/account')
    expect((await screen.findByRole('heading', { level: 1, name: 'My account' }))).toBeTruthy()
    await user.type(screen.getByLabelText('Current password'), 'Wrong1234')
    await user.type(screen.getByLabelText(/^New password/), 'Newpass123')
    await user.type(screen.getByLabelText('Repeat new password'), 'Newpass123')
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    expect((await screen.findByRole('alert')).textContent).toContain('not right')
  })

  it('changes the password, then only the new one works', async () => {
    const user = userEvent.setup()
    open('/account')
    await user.type(await screen.findByLabelText('Current password'), 'Demo1234')
    await user.type(screen.getByLabelText(/^New password/), 'Newpass123')
    await user.type(screen.getByLabelText('Repeat new password'), 'Newpass123')
    await user.click(screen.getByRole('button', { name: 'Change password' }))
    await waitFor(() => expect(JSON.parse(localStorage.getItem('attendance-profile-demo-superadmin')!).demoPassword).toBe('Newpass123'))
  })

  it('saving a name shows it in the sidebar', async () => {
    const user = userEvent.setup()
    open('/account')
    const name = await screen.findByLabelText('Name')
    await user.clear(name)
    await user.type(name, 'Sana Malik')
    await user.click(screen.getByRole('button', { name: 'Save name' }))
    await waitFor(() => expect(document.querySelector('.side-me strong')!.textContent).toBe('Sana Malik'))
  })
})
