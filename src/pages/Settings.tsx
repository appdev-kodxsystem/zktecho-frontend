import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../api'
import { BrandingEditor } from '../components/Branding'
import { Modal } from '../components/Modal'
import { Select } from '../components/Select'
import { TimePicker } from '../components/TimePicker'
import { PageHead } from '../components/ui'
import { shiftLength } from '../lib/attendance'
import { endAllowed, endProblem, startAllowed, startProblem, withStart } from '../lib/shiftRules'
import { applyTheme, themeOk } from '../lib/theme'
import { duration } from '../lib/time'
import { useStore } from '../store'
import type { Branding, LateRule, Settings, Shift } from '../types'

const lateRules: { value: LateRule; title: string; text: string }[] = [
  { value: 'minute', title: 'By the minute', text: 'Deduct pay for the minutes late, counted from the shift start.' },
  { value: 'fixed', title: 'Fixed amount', text: 'Deduct the same amount for each late day.' },
  { value: 'count', title: 'After several late days', text: 'Deduct half a day or a full day of pay each time the count is reached.' },
]

interface DeviceStatus {
  configured: boolean
  pushEnabled?: boolean
  autoSyncMinutes: number
  lastSync: { at: string; ok: boolean; fetched: number; inserted: number; error: string | null } | null
  lastSuccessAt: string | null
}

const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const h = Math.round(mins / 60)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} days ago`
}

export function SettingsPage() {
  const { settings, saveSettings, refresh, notify, role, connected, org, saveBranding, deleteBusiness } = useStore()
  const canEdit = role === 'superadmin' || (!connected && role === 'admin')
  const canBrand = role === 'superadmin' || role === 'admin'
  const own: Branding = { restaurant: settings.restaurant, logo: settings.logo, theme: settings.theme }
  const [look, setLook] = useState<Branding>(own)
  const lookChanged = JSON.stringify(look) !== JSON.stringify(own)
  // Colours show as you pick them. Leaving the page, or undoing, brings back the saved ones.
  useEffect(() => {
    applyTheme(themeOk(look.theme) ? look.theme : settings.theme)
    return () => applyTheme(settings.theme)
  }, [look.theme, settings.theme])
  const [form, setForm] = useState(settings)
  const [ask, setAsk] = useState<'save' | 'delete' | null>(null)
  const [device, setDevice] = useState<DeviceStatus | null>(null)
  const [busy, setBusy] = useState<'sync' | 'test' | null>(null)
  const [bridgeKey, setBridgeKey] = useState('')
  const [deviceMessage, setDeviceMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const loadDevice = useCallback(() => api<DeviceStatus>('GET', '/device/status').then(setDevice).catch(() => {}), [])
  useEffect(() => { if (connected) loadDevice() }, [loadDevice, connected])

  async function runDevice(kind: 'sync' | 'test') {
    setBusy(kind)
    setDeviceMessage(null)
    try {
      if (kind === 'test') {
        const r = await api<{ users: number | null; logs: number | null }>('POST', '/device/test')
        setDeviceMessage({ ok: true, text: `Connected.${r.users !== null ? ` ${r.users} people and ${r.logs} scans on the machine.` : ''}` })
      } else {
        const r = await api<{ fetched: number; inserted: number; newPeople: number }>('POST', '/device/sync')
        await refresh()
        setDeviceMessage({ ok: true, text: `Read ${r.fetched} scans, ${r.inserted} new${r.newPeople ? `, ${r.newPeople} new ${r.newPeople === 1 ? 'person' : 'people'} to add details for` : ''}.` })
      }
    } catch (e) {
      setDeviceMessage({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong.' })
    } finally {
      setBusy(null)
      loadDevice()
    }
  }
  const changed = JSON.stringify(form) !== JSON.stringify(settings)

  const set = (change: Partial<Settings>) => setForm((f) => ({ ...f, ...change }))
  const setShift = (s: Shift) => set({ shifts: { ...form.shifts, [s.id]: s } })
  const badShift = Object.values(form.shifts).some((s) => startProblem(s) || endProblem(s))
  const number = (key: 'graceMinutes' | 'lateFixedAmount' | 'lateCount', min: number, max?: number) => (
    <input type="number" required min={min} max={max} step="1" inputMode="numeric"
      value={Number.isNaN(form[key]) ? '' : form[key]} onChange={(e) => set({ [key]: e.target.valueAsNumber })} />
  )

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!badShift) setAsk('save')
  }

  return (
    <>
    <form onSubmit={submit} className="settings">
      <PageHead title="Settings" sub="Changes apply to every month shown, including past ones." />
      {canBrand && (
        <section className="card">
          <h2>Name, logo and colours</h2>
          <p className="hint">Shown on the sidebar, the sign-in page and printed slips. Only {org.name}'s people see them.</p>
          <BrandingEditor value={look} onChange={setLook} />
          <div className="save-bar">
            <button type="button" className="btn primary" disabled={!lookChanged || !themeOk(look.theme) || !look.restaurant.trim()}
              onClick={async () => {
                try {
                  const next = { ...look, restaurant: look.restaurant.trim() }
                  if (saveBranding) await saveBranding(next)
                  else await saveSettings({ ...settings, ...next })
                  setLook(next)
                  notify('The look was saved.')
                } catch (e) {
                  notify(e instanceof Error ? e.message : 'Could not save.')
                }
              }}>Save look</button>
            {lookChanged && <button type="button" className="btn" onClick={() => setLook(own)}>Undo changes</button>}
          </div>
        </section>
      )}
      {!canEdit && <p className="notice gone">Only the owner can change the settings below.{connected ? ' You can still sync the machine.' : ''}</p>}
      <fieldset className="plain" disabled={!canEdit}>

      <section className="card">
        <h2>Shifts</h2>
        {Object.values(form.shifts).map((s) => (
          <div className="fields shift-fields" key={s.id}>
            <h3><i className={`dot ${s.id}`} />{s.name}</h3>
            <div className="field">Starts<TimePicker label={`${s.name} shift starts`} value={s.start} allowed={(m) => startAllowed(s.id, m)} onChange={(v) => setShift(withStart(s, v))} />
              {startProblem(s) && <small className="problem">{startProblem(s)}</small>}</div>
            <div className="field">Ends<TimePicker label={`${s.name} shift ends`} value={s.end} allowed={(m) => endAllowed(s, m)} onChange={(end) => setShift({ ...s, end })} />
              {endProblem(s) ? <small className="problem">{endProblem(s)}</small> : <small>{duration(shiftLength(s))}{s.end <= s.start && ', ends the next day'}</small>}</div>
          </div>
        ))}
        <div className="fields">
          <label className="field">Grace period (minutes){number('graceMinutes', 0, 120)}<small>Arriving within this time is still on time.</small></label>
        </div>
      </section>

      <section className="card">
        <h2>Salary deductions</h2>
        <fieldset>
          <legend>When someone is late</legend>
          <div className="choices stacked">
            {lateRules.map((r) => (
              <label key={r.value}>
                <input type="radio" name="lateRule" checked={form.lateRule === r.value} onChange={() => set({ lateRule: r.value })} />
                <span><strong>{r.title}</strong>{r.text}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="fields">
          {form.lateRule === 'fixed' && <label className="field">Amount per late day (Rs){number('lateFixedAmount', 0)}</label>}
          {form.lateRule === 'count' && (
            <>
              <label className="field">Number of late days{number('lateCount', 1, 31)}</label>
              <div className="field">Costs
                <Select label="Costs" value={String(form.lateCountDays)} onChange={(v) => set({ lateCountDays: Number(v) })}
                  options={[{ value: '0.5', label: 'Half a day of pay' }, { value: '1', label: 'One day of pay' }]} />
              </div>
            </>
          )}
          <div className="field wide">One day of pay is
            <Select label="One day of pay is" value={form.dayBasis} onChange={(dayBasis) => set({ dayBasis })}
              options={[{ value: 'calendar', label: 'Monthly salary ÷ days in that month' }, { value: 'thirty', label: 'Monthly salary ÷ 30' }]} />
            <small>An absence costs one day of pay. Weekly days off and paid leave are paid.</small>
          </div>
        </div>
      </section>

      {connected && <section className="card">
        <div className="card-head">
          <h2>ZKTeco machine</h2>
          {device && (
            <span className={`status ${!device.configured ? 's-off' : device.lastSync && !device.lastSync.ok ? 's-absent' : device.lastSuccessAt ? 's-ontime' : 's-off'}`}>
              {!device.configured ? 'Not set up' : device.lastSync && !device.lastSync.ok ? 'Last sync failed' : device.lastSuccessAt ? `Synced ${ago(device.lastSuccessAt)}` : 'Not synced yet'}
            </span>
          )}
        </div>
        <div className="fields">
          <label className="field">IP address<input value={form.deviceIp} onChange={(e) => set({ deviceIp: e.target.value })} inputMode="decimal" placeholder="192.168.1.201" maxLength={253} /></label>
          <label className="field">Port<input required pattern="\d+" title="Numbers only" value={form.devicePort} onChange={(e) => set({ devicePort: e.target.value })} inputMode="numeric" /></label>
        </div>
      </section>}
      </fieldset>

      {connected && <section className="card">
        <h2>Sync with the machine</h2>
        <p className="hint">
          {device && device.autoSyncMinutes > 0 ? `New punches are read automatically every ${device.autoSyncMinutes} minutes. ` : 'Automatic reading is off on the server. '}
          Save the address above first if you changed it.
        </p>
        {device?.lastSync && !device.lastSync.ok && <p className="problem" role="status">Last attempt failed: {device.lastSync.error}</p>}
        <div className="actions-row">
          <button type="button" className="btn" disabled={busy !== null || changed || !settings.deviceIp} onClick={() => runDevice('test')}>{busy === 'test' ? 'Testing…' : 'Test connection'}</button>
          <button type="button" className="btn primary" disabled={busy !== null || changed || !settings.deviceIp} onClick={() => runDevice('sync')}>{busy === 'sync' ? 'Reading punches…' : 'Sync now'}</button>
        </div>
        <h3>Machine on another network?</h3>
        <p className="hint">If this server cannot reach the machine, a small bridge on your network can send the punches instead. It needs this business's key. Making a new key stops the old one working.</p>
        <div className="actions-row">
          <button type="button" className="btn" onClick={async () => {
            try { setBridgeKey((await api<{ key: string }>('POST', '/device/key')).key); loadDevice() }
            catch (e) { setDeviceMessage({ ok: false, text: e instanceof Error ? e.message : 'Could not make a key.' }) }
          }}>{device?.pushEnabled ? 'Make a new key' : 'Make a key'}</button>
        </div>
        {bridgeKey && <p className="hint">Copy this now, it is shown only once: <code>{bridgeKey}</code></p>}
        {deviceMessage && <p className={deviceMessage.ok ? 'hint' : 'problem'} role="status">{deviceMessage.text}</p>}
      </section>}
      {!connected && <p className="notice">Demo mode: the machine connection appears here once the backend is connected.</p>}

      {deleteBusiness && (
        <section className="card">
          <h2>Delete this business</h2>
          <p className="hint">Removes {org.name} for good: its employees, attendance records and every account. This cannot be undone.</p>
          <button type="button" className="btn danger" onClick={() => setAsk('delete')}>Delete {org.name}</button>
        </section>
      )}

      {canEdit && (
        <div className="save-bar">
          <button className="btn primary" disabled={!changed || badShift}>Save settings</button>
          {badShift && <span className="problem" role="status">Fix the shift times to save.</span>}
          {changed && <button type="button" className="btn" onClick={() => setForm(settings)}>Undo changes</button>}
        </div>
      )}
    </form>
    {ask === 'delete' && deleteBusiness && <DeleteBusiness name={org.name} onDelete={deleteBusiness} onClose={() => setAsk(null)} />}
    {ask === 'save' && (
      <Modal small title="Save these settings?" action="Save settings" onClose={() => setAsk(null)}
        onConfirm={async () => {
          const next = form
          await saveSettings(next)
          setForm(next)
          notify('Settings were saved.')
          if (connected) loadDevice()
        }}>
        <p>Changes to shifts, grace period or deductions recalculate late days and pay in every month, including past ones.</p>
      </Modal>
    )}
    </>
  )
}

function DeleteBusiness({ name, onDelete, onClose }: { name: string; onDelete: () => Promise<void>; onClose: () => void }) {
  const [typed, setTyped] = useState('')
  return (
    <Modal small danger title={`Delete ${name}?`} action="Delete business" onClose={onClose}
      onConfirm={async () => {
        if (typed.trim() !== name) throw new Error('Type the business name exactly to confirm.')
        await onDelete()
      }}>
      <p>All of its employees, attendance records and admin accounts are removed for good.</p>
      <label className="field">Type <strong>{name}</strong> to confirm
        <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
      </label>
    </Modal>
  )
}
