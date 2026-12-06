import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import SegmentedControl from '@/components/common/SegmentedControl.vue'

const options = [
  { value: 'kmh', label: 'km/h', ariaLabel: 'km/h, kilometres per hour' },
  { value: 'mph', label: 'mph' },
  { value: 'ms', label: 'm/s' },
  { value: 'kn', label: 'knots' }
]

const mountIt = (props = {}) =>
  mount(SegmentedControl, { props: { options, modelValue: 'kmh', kind: 'radio', ...props } })

describe('SegmentedControl', () => {
  it('is primary by default', () => {
    const w = mountIt()
    expect(w.find('.segmented-thumb').classes()).toContain('bg-primary')
    expect(w.find('[aria-checked="true"]').classes()).toContain('text-primary-foreground')
  })

  it('tonal: accent thumb with a primary ring and accent text', () => {
    const w = mountIt({ tone: 'tonal' })
    const thumb = w.find('.segmented-thumb').classes()
    expect(thumb).toContain('bg-accent')
    expect(thumb).toContain('shadow-[inset_0_0_0_1.5px_hsl(var(--primary))]')
    expect(w.find('[aria-checked="true"]').classes()).toEqual(
      expect.arrayContaining(['text-accent-foreground', 'font-semibold'])
    )
  })

  it('gives an option its own accessible name, containing the visible label', () => {
    const [kmh, mph] = mountIt().findAll('[role="radio"]')
    expect(kmh.attributes('aria-label')).toBe('km/h, kilometres per hour')
    expect(kmh.attributes('aria-label')).toContain(kmh.text())
    expect(mph.attributes('aria-label')).toBeUndefined()
  })

  it('passes the delay to the thumb and colours as a variable', () => {
    expect(mountIt({ delay: 90 }).attributes('style')).toContain('--delay: 90ms')
    expect(mountIt().attributes('style')).toContain('--delay: 0ms')
  })

  it('narrow options drop the minimum width', () => {
    const option = mountIt({ narrow: true }).find('[role="radio"]').classes()
    expect(option).toEqual(expect.arrayContaining(['min-w-0', 'px-0.5']))
    expect(option).not.toContain('min-w-14')
  })

  it('passes aria-describedby through to the group', () => {
    const w = mount(SegmentedControl, {
      props: { options, modelValue: 'kmh', kind: 'radio' },
      attrs: { 'aria-describedby': 'help' }
    })
    expect(w.attributes('aria-describedby')).toBe('help')
  })
})
