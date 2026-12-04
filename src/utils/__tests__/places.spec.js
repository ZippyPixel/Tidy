import { describe, expect, it } from 'vitest'
import { placeIndex, regionAt, withRegion } from '../../../server/utils/places.js'
import fixture from './fixtures/places.json'

describe('places index', () => {
  const index = placeIndex()

  it('matches the design fixture', () => {
    expect(index.count).toBe(fixture.count)
    expect(index.countries).toHaveLength(fixture.countries.length)
    expect(index.countries.map((c) => c.code)).toEqual(fixture.countries.map((c) => c.code))
  })

  it('places Dhaka Division at Dhaka with its zone', () => {
    const bd = index.countries.find((c) => c.code === 'BD')
    const dhaka = bd.s.find((s) => s[0] === 'Dhaka Division')
    expect(dhaka[1]).toBeCloseTo(23.71, 1)
    expect(dhaka[2]).toBeCloseTo(90.41, 1)
    expect(index.zones[dhaka[3]]).toBe('Asia/Dhaka')
  })

  it('credits GeoNames and is built once', () => {
    expect(index.credit).toBe('GeoNames (CC BY 4.0)')
    expect(placeIndex()).toBe(index)
  })
})

describe('regionAt (the approximate place)', () => {
  it('finds the division a point is in, at its seat', () => {
    // Badda, Dhaka
    expect(regionAt(23.78, 90.43)).toEqual({
      name: 'Dhaka Division',
      country: 'BD',
      lat: 23.71,
      lon: 90.41
    })
    // Chattogram city is in its own division, not Dhaka's
    expect(regionAt(22.34, 91.83).name).toBe('Chittagong')
    expect(regionAt(51.5, -0.12)).toMatchObject({ name: 'England', country: 'GB' })
  })

  it('crosses the antimeridian and gives up at sea', () => {
    expect(regionAt(-17.8, 179.9)?.country).toBe('FJ')
    expect(regionAt(0, -140)).toBeNull()
  })

  it('names the forecast after the region', () => {
    const data = { location: { name: 'Badda', region: 'Dhaka', country: 'Bangladesh', lat: 23.7 } }
    expect(withRegion(data, { name: 'Dhaka Division' }).location).toEqual({
      name: 'Dhaka Division',
      region: 'Dhaka Division',
      country: 'Bangladesh',
      lat: 23.7
    })
  })
})
