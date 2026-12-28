import { describe, expect, it } from 'vitest'
import { dayLight, horizonLight } from '@/utils/skyLight'

const luma = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b

describe('horizon light', () => {
  it('gets lighter from night to day and never bright enough to lose the moon’s line', () => {
    const steps = [-40, -18, -10, -4, 2, 12, 60].map((alt) => luma(horizonLight(alt)))
    for (let i = 1; i < 6; i++) expect(steps[i]).toBeGreaterThanOrEqual(steps[i - 1])
    expect(Math.max(...steps)).toBeLessThan(110)
  })

  it('makes one stop per point of the day, from edge to edge', () => {
    const css = dayLight([[-30], [0], [40], [-30]])
    expect(css.match(/rgb\(/g)).toHaveLength(4)
    expect(css).toMatch(/^linear-gradient\(90deg, rgb\(9 14 28\) 0\.00%/)
    expect(css).toMatch(/100\.00%\)$/)
  })
})
