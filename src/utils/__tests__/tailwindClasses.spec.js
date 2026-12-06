import { readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = resolve(process.cwd(), 'src')

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(path)
    return /\.(vue|js)$/.test(entry.name) ? [path] : []
  })
}

describe('Tailwind classes', () => {
  // tailwindcss-animate adds its own duration-*, delay-* and ease-* (for animations) beside the
  // core ones (for transitions). An arbitrary value then matches both, and Tailwind only warns
  // and generates no CSS. Write the property instead: [transition-duration:120ms] or
  // [animation-duration:180ms].
  it('uses no arbitrary duration-, delay- or ease- value', () => {
    const offenders = sourceFiles(SRC).flatMap((file) =>
      (readFileSync(file, 'utf8').match(/(?<![\w-])(?:duration|delay|ease)-\[[^\]]+\]/g) ?? []).map(
        (cls) => `${file.slice(SRC.length + 1)}: ${cls}`
      )
    )
    expect(offenders).toEqual([])
  })
})
