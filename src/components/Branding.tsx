import { ImagePlus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { readLogo, logoTypes } from '../lib/logo'
import { defaultTheme, isHex, presets, themeProblems, type Theme } from '../lib/theme'
import type { Branding } from '../types'

const fields: { key: keyof Theme; label: string; hint: string }[] = [
  { key: 'brand', label: 'Sidebar', hint: 'The dark bar down the side.' },
  { key: 'accent', label: 'Buttons and highlights', hint: 'Buttons, links and selected items.' },
  { key: 'morning', label: 'Morning shift', hint: 'Used in charts and lists.' },
  { key: 'evening', label: 'Evening shift', hint: 'Used in charts and lists.' },
]

/** Name, logo and colours of one business, with the effect shown as you change it. */
export function BrandingEditor({ value, onChange, disabled }: { value: Branding; onChange: (b: Branding) => void; disabled?: boolean }) {
  const file = useRef<HTMLInputElement>(null)
  const [logoError, setLogoError] = useState('')
  const problems = themeProblems(value.theme)
  const setTheme = (t: Partial<Theme>) => onChange({ ...value, theme: { ...value.theme, ...t } })

  async function pick(f: File | undefined) {
    if (!f) return
    setLogoError('')
    try {
      onChange({ ...value, logo: await readLogo(f) })
    } catch (e) {
      setLogoError(e instanceof Error ? e.message : 'Could not use that picture.')
    }
    if (file.current) file.current.value = ''
  }

  return (
    <div className="branding">
      <div className="fields">
        <label className="field wide">Business name
          <input required pattern=".*\S.*" title="Enter a name" maxLength={80} value={value.restaurant} disabled={disabled}
            onChange={(e) => onChange({ ...value, restaurant: e.target.value })} />
          <small>Shown in the sidebar and printed on salary slips.</small>
        </label>
      </div>

      <div className="logo-row">
        <span className="logo-tile" aria-hidden>{value.logo ? <img src={value.logo} alt="" /> : <ImagePlus size={22} />}</span>
        <div>
          <strong>Logo</strong>
          <p className="hint">PNG, JPG, WebP or SVG, up to 15 MB. A square picture works best.</p>
          <div className="actions-row">
            <input ref={file} type="file" accept={logoTypes.join(',')} className="sr" aria-label="Upload logo" disabled={disabled}
              onChange={(e) => pick(e.target.files?.[0])} />
            <button type="button" className="btn slim" disabled={disabled} onClick={() => file.current?.click()}>{value.logo ? 'Change logo' : 'Upload logo'}</button>
            {value.logo && (
              <button type="button" className="btn slim danger-text" disabled={disabled} onClick={() => onChange({ ...value, logo: null })}>
                <Trash2 size={14} aria-hidden /> Remove
              </button>
            )}
          </div>
          {logoError && <p className="problem" role="alert">{logoError}</p>}
        </div>
      </div>

      <fieldset disabled={disabled}>
        <legend>Colour set</legend>
        <div className="presets">
          {presets.map((p) => {
            const on = (Object.keys(p.theme) as (keyof Theme)[]).every((k) => p.theme[k] === value.theme[k])
            return (
              <button key={p.name} type="button" className="preset" aria-pressed={on} onClick={() => onChange({ ...value, theme: p.theme })}>
                <span className="chips" aria-hidden>
                  {(['brand', 'accent', 'morning', 'evening'] as const).map((k) => <i key={k} style={{ background: p.theme[k] }} />)}
                </span>
                {p.name}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div className="fields color-fields">
        {fields.map(({ key, label, hint }) => (
          <div className="field" key={key}>
            <label htmlFor={`color-${key}`}>{label}</label>
            <span className="color-input">
              <input type="color" aria-label={`${label} colour picker`} value={isHex(value.theme[key]) ? value.theme[key] : defaultTheme[key]} disabled={disabled}
                onChange={(e) => setTheme({ [key]: e.target.value })} />
              <input id={`color-${key}`} value={value.theme[key]} maxLength={7} spellCheck={false} disabled={disabled}
                aria-invalid={!!problems[key]} onChange={(e) => setTheme({ [key]: e.target.value.trim() })} />
            </span>
            {problems[key] ? <small className="problem">{problems[key]}</small> : <small>{hint}</small>}
          </div>
        ))}
      </div>

      <div className="brand-preview" aria-hidden style={{ '--brand': value.theme.brand, '--accent': value.theme.accent, '--morning': value.theme.morning, '--evening': value.theme.evening } as React.CSSProperties}>
        <span className="bp-side">{value.logo ? <img src={value.logo} alt="" /> : <i />}<b>{value.restaurant || 'Your business'}</b></span>
        <span className="bp-body">
          <span className="btn primary slim">Save</span>
          <span><i className="dot morning" />Morning</span>
          <span><i className="dot evening" />Evening</span>
        </span>
      </div>
      <button type="button" className="link" disabled={disabled} onClick={() => onChange({ ...value, theme: defaultTheme })}>Use the default colours</button>
    </div>
  )
}
