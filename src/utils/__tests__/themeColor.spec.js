import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { THEME_COLOR, themeColorMeta } from '@/utils/preferences'

const css = readFileSync(resolve(process.cwd(), 'src/assets/style.css'), 'utf8')

// the --background triplet declared in the first block that opens with `selector {`
function background(selector) {
  const start = css.indexOf(`${selector} {`)
  const match = css.slice(start).match(/--background:\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/)
  return match.slice(1).map(Number)
}

function hslToHex([h, s, l]) {
  s /= 100
  l /= 100
  const k = (n) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
  return `#${[0, 8, 4]
    .map((n) =>
      Math.round(f(n) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

describe('theme-color', () => {
  it('matches --background in both themes, so the browser bar runs into the header', () => {
    expect(THEME_COLOR.light).toBe(hslToHex(background(':root')))
    expect(THEME_COLOR.dark).toBe(hslToHex(background('.dark')))
  })

  it('gives one tag for a known theme', () => {
    expect(themeColorMeta(true)).toEqual([
      { key: 'theme-color', name: 'theme-color', content: THEME_COLOR.dark }
    ])
    expect(themeColorMeta(false)[0].content).toBe(THEME_COLOR.light)
  })

  it('lets the browser choose by media query when the theme is not known yet', () => {
    const tags = themeColorMeta(null)
    expect(tags.map((t) => t.media)).toEqual([
      '(prefers-color-scheme: light)',
      '(prefers-color-scheme: dark)'
    ])
    expect(new Set(tags.map((t) => t.key)).size).toBe(2)
  })
})
