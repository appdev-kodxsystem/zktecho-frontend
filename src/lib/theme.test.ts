import { describe, expect, it } from 'vitest'
import { cleanTheme, contrast, defaultTheme, mix, presets, themeProblems } from './theme'

describe('theme', () => {
  it('every built-in colour set is readable', () => {
    for (const p of presets) expect(themeProblems(p.theme), p.name).toEqual({})
  })
  it('measures contrast like WCAG', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 0)
    expect(contrast('#777777', '#ffffff')).toBeGreaterThan(4.4)
  })
  it('refuses colours that would make white text unreadable', () => {
    expect(themeProblems({ ...defaultTheme, brand: '#f2f2f2' }).brand).toMatch(/Too light/)
    expect(themeProblems({ ...defaultTheme, accent: '#ffe066' }).accent).toMatch(/Too light/)
    expect(themeProblems({ ...defaultTheme, morning: '#f0f0a0' }).morning).toMatch(/Too light/)
  })
  it('refuses two shift colours that look the same, and malformed colours', () => {
    expect(themeProblems({ ...defaultTheme, evening: '#1b8a6c' }).evening).toMatch(/too much like/)
    expect(themeProblems({ ...defaultTheme, brand: 'green' }).brand).toMatch(/Enter a colour/)
  })
  it('falls back to the default for anything missing or unreadable', () => {
    expect(cleanTheme(undefined)).toEqual(defaultTheme)
    expect(cleanTheme({ accent: '#0b5fa5' }).accent).toBe('#0b5fa5')
    expect(cleanTheme({ brand: '#ffffff' })).toEqual(defaultTheme)
  })
  it('mixes colours', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mix('#12372d', '#ffffff', 1)).toBe('#12372d')
  })
})
