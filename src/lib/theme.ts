/** The colours an admin can choose. Everything else (soft backgrounds, hover, text on tints) is worked out from these. */
export interface Theme {
  /** Sidebar and header. White text sits on it. */
  brand: string
  /** Buttons, links and highlights. White text sits on it. */
  accent: string
  morning: string
  evening: string
}

export const defaultTheme: Theme = { brand: '#12372d', accent: '#126b52', morning: '#1b8a6b', evening: '#6a4ce2' }

export const presets: { name: string; theme: Theme }[] = [
  { name: 'Forest', theme: defaultTheme },
  { name: 'Ocean', theme: { brand: '#0f2f4a', accent: '#0b5fa5', morning: '#0a7d7d', evening: '#7a4fd6' } },
  { name: 'Plum', theme: { brand: '#35183f', accent: '#7b2d8e', morning: '#a8531a', evening: '#2563b8' } },
  { name: 'Brick', theme: { brand: '#4a2318', accent: '#a3401f', morning: '#8a6a00', evening: '#3f5fc4' } },
  { name: 'Slate', theme: { brand: '#23262b', accent: '#3b57c9', morning: '#0f8a6a', evening: '#b0399b' } },
  { name: 'Teal', theme: { brand: '#0d3b3f', accent: '#0e7c86', morning: '#6a8a00', evening: '#8a47d1' } },
]

export const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v)

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]
const toHex = (c: number[]) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio, 1 to 21. */
export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** `amount` of `color` mixed into `into`. */
export function mix(color: string, into: string, amount: number) {
  const a = rgb(color)
  const b = rgb(into)
  return toHex(a.map((v, i) => b[i] + (v - b[i]) * amount))
}

const distance = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]))

export type ThemeProblems = Partial<Record<keyof Theme, string>>

/** Why a colour would make the app hard to read, or nothing if it is fine. */
export function themeProblems(t: Theme): ThemeProblems {
  const p: ThemeProblems = {}
  for (const k of Object.keys(t) as (keyof Theme)[]) if (!isHex(t[k])) p[k] = 'Enter a colour like #12372d.'
  if (!p.brand && contrast(t.brand, '#ffffff') < 4.5) p.brand = 'Too light. The white text in the sidebar would be hard to read.'
  if (!p.accent && contrast(t.accent, '#ffffff') < 4.5) p.accent = 'Too light. White text on buttons would be hard to read.'
  if (!p.morning && contrast(t.morning, '#ffffff') < 3) p.morning = 'Too light to see on a white chart.'
  if (!p.evening && contrast(t.evening, '#ffffff') < 3) p.evening = 'Too light to see on a white chart.'
  if (!p.morning && !p.evening && distance(t.morning, t.evening) < 90) p.evening = 'Looks too much like the morning colour.'
  return p
}

export const themeOk = (t: Theme) => Object.keys(themeProblems(t)).length === 0

/** The theme with anything missing or invalid replaced by the default. */
export function cleanTheme(t?: Partial<Theme> | null): Theme {
  const out = { ...defaultTheme }
  for (const k of Object.keys(out) as (keyof Theme)[]) if (t?.[k] && isHex(t[k]!)) out[k] = t[k]!.toLowerCase()
  return themeOk(out) ? out : defaultTheme
}

const CACHE = 'attendance-theme'

/** Sets the colours on the page. Also remembered, so the sign-in screen and first paint use them. */
export function applyTheme(t: Theme, remember = true) {
  const root = document.documentElement.style
  root.setProperty('--brand', t.brand)
  root.setProperty('--accent', t.accent)
  root.setProperty('--accent-strong', mix(t.accent, '#000000', 0.82))
  root.setProperty('--accent-ink', mix(t.accent, '#000000', 0.62))
  root.setProperty('--accent-soft', mix(t.accent, '#ffffff', 0.12))
  root.setProperty('--accent-tint', mix(t.accent, '#ffffff', 0.25))
  root.setProperty('--accent-line', mix(t.accent, '#ffffff', 0.45))
  root.setProperty('--morning', t.morning)
  root.setProperty('--evening', t.evening)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t.brand)
  if (remember) {
    try { localStorage.setItem(CACHE, JSON.stringify(t)) } catch { /* private mode */ }
  }
}

export function applyCachedTheme() {
  try {
    applyTheme(cleanTheme(JSON.parse(localStorage.getItem(CACHE) ?? 'null')), false)
  } catch { /* nothing saved yet */ }
}
