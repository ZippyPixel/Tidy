import { describe, it, expect } from 'vitest'
import {
  DEFAULT_PLACE,
  fallbackPlace,
  formatCoordsCookie,
  formatPreciseCookie,
  parseCoordsCookie,
  parseIpCoords,
  parsePreciseCookie,
  parseRegionQuery,
  placeQuery,
  resolveStartPlace,
  roundTo2,
  validCoords
} from '@/utils/startPlace'

const headers = (lat, lon, extra = {}) => ({
  'x-vercel-ip-latitude': lat,
  'x-vercel-ip-longitude': lon,
  ...extra
})

describe('parseIpCoords', () => {
  it('reads the two coordinate headers as numbers', () => {
    expect(parseIpCoords(headers('51.5074', '-0.1278'))).toEqual({ lat: 51.5074, lon: -0.1278 })
  })

  it('ignores the city and region headers', () => {
    expect(parseIpCoords({ 'x-vercel-ip-city': 'London', 'x-vercel-ip-country-region': 'ENG' })).toBeNull()
    expect(
      parseIpCoords(headers('1', '2', { 'x-vercel-ip-city': 'Elsewhere' }))
    ).toEqual({ lat: 1, lon: 2 })
  })

  it('treats missing, empty or junk values as absent', () => {
    expect(parseIpCoords({})).toBeNull()
    expect(parseIpCoords(undefined)).toBeNull()
    expect(parseIpCoords(headers('51.5', undefined))).toBeNull()
    expect(parseIpCoords(headers('', ''))).toBeNull()
    expect(parseIpCoords(headers('  ', '10'))).toBeNull()
    expect(parseIpCoords(headers('abc', '10'))).toBeNull()
    expect(parseIpCoords(headers('NaN', '10'))).toBeNull()
    expect(parseIpCoords(headers('Infinity', '10'))).toBeNull()
  })

  it('checks the range, edges included', () => {
    expect(parseIpCoords(headers('90', '180'))).toEqual({ lat: 90, lon: 180 })
    expect(parseIpCoords(headers('-90', '-180'))).toEqual({ lat: -90, lon: -180 })
    expect(parseIpCoords(headers('90.01', '0'))).toBeNull()
    expect(parseIpCoords(headers('-90.5', '0'))).toBeNull()
    expect(parseIpCoords(headers('0', '180.1'))).toBeNull()
    expect(parseIpCoords(headers('0', '-181'))).toBeNull()
  })

  it('takes the first value of a repeated header', () => {
    expect(parseIpCoords(headers(['10', '20'], ['30', '40']))).toEqual({ lat: 10, lon: 30 })
  })
})

describe('validCoords', () => {
  it('accepts numbers and numeric strings', () => {
    expect(validCoords(1.5, '2.5')).toEqual({ lat: 1.5, lon: 2.5 })
    expect(validCoords(0, 0)).toEqual({ lat: 0, lon: 0 })
  })
  it('rejects null and non-finite numbers', () => {
    expect(validCoords(null, 1)).toBeNull()
    expect(validCoords(NaN, 1)).toBeNull()
  })
})

describe('precise cookie', () => {
  it("is on only for '1'", () => {
    expect(parsePreciseCookie('1')).toBe(true)
    expect(parsePreciseCookie('0')).toBe(false)
    expect(parsePreciseCookie(undefined)).toBe(false)
    expect(parsePreciseCookie('true')).toBe(false)
  })
  it('round-trips', () => {
    expect(parsePreciseCookie(formatPreciseCookie(true))).toBe(true)
    expect(parsePreciseCookie(formatPreciseCookie(false))).toBe(false)
  })
})

describe('coords cookie', () => {
  it('rounds to 2 decimals (about 1 km)', () => {
    expect(formatCoordsCookie({ lat: 23.81034, lon: 90.41256 })).toBe('23.81,90.41')
    expect(formatCoordsCookie({ lat: -0.001, lon: 0.004 })).toBe('0,0')
  })
  it('parses back', () => {
    expect(parseCoordsCookie('23.81,90.41')).toEqual({ lat: 23.81, lon: 90.41 })
    expect(parseCoordsCookie(formatCoordsCookie({ lat: -33.8688, lon: 151.2093 }))).toEqual({
      lat: -33.87,
      lon: 151.21
    })
  })
  it('rejects broken values', () => {
    expect(parseCoordsCookie(undefined)).toBeNull()
    expect(parseCoordsCookie('')).toBeNull()
    expect(parseCoordsCookie('23.81')).toBeNull()
    expect(parseCoordsCookie('1,2,3')).toBeNull()
    expect(parseCoordsCookie('a,b')).toBeNull()
    expect(parseCoordsCookie('91,0')).toBeNull()
  })
  it('roundTo2 never gives -0', () => {
    expect(Object.is(roundTo2(-0.001), 0)).toBe(true)
  })
})

describe('resolveStartPlace', () => {
  const share = { lat: 35.68, lon: 139.69, name: 'Tokyo' }
  const saved = { lat: 40.71, lon: -74.01 }
  const ip = { lat: 51.51, lon: -0.13 }

  it('a share link wins over everything', () => {
    expect(resolveStartPlace({ share, precise: true, saved, ip })).toEqual({
      lat: 35.68,
      lon: 139.69,
      source: 'share'
    })
  })

  it('then precise location with saved coordinates', () => {
    expect(resolveStartPlace({ precise: true, saved, ip })).toEqual({ ...saved, source: 'precise' })
  })

  it('skips saved coordinates when precise is off', () => {
    expect(resolveStartPlace({ precise: false, saved, ip })).toEqual({ ...ip, source: 'ip' })
  })

  it('skips precise when nothing is saved', () => {
    expect(resolveStartPlace({ precise: true, saved: null, ip })).toEqual({ ...ip, source: 'ip' })
  })

  it('then the IP position', () => {
    expect(resolveStartPlace({ ip })).toEqual({ ...ip, source: 'ip' })
  })

  it('then Dhaka', () => {
    expect(resolveStartPlace({})).toEqual({ ...DEFAULT_PLACE, source: 'default' })
    expect(resolveStartPlace()).toEqual({ ...DEFAULT_PLACE, source: 'default' })
    expect(DEFAULT_PLACE).toEqual({ lat: 23.8103, lon: 90.4125 })
  })

  it('ignores an invalid share place', () => {
    expect(resolveStartPlace({ share: { lat: 'x', lon: 1 }, ip })).toEqual({ ...ip, source: 'ip' })
  })
})

describe('fallbackPlace / placeQuery', () => {
  it('is the IP position or Dhaka', () => {
    expect(fallbackPlace({ lat: 1, lon: 2 })).toEqual({ lat: 1, lon: 2, source: 'ip' })
    expect(fallbackPlace(null)).toEqual({ ...DEFAULT_PLACE, source: 'default' })
  })
  it('formats the forecast query', () => {
    expect(placeQuery({ lat: 23.81, lon: 90.41 })).toBe('23.81,90.41')
  })
  it('asks for the region when the place is a guess, the exact point otherwise', () => {
    expect(placeQuery({ lat: 51.51, lon: -0.13, source: 'ip' })).toBe('region:51.51,-0.13')
    expect(placeQuery({ ...DEFAULT_PLACE, source: 'default' })).toBe('region:23.8103,90.4125')
    for (const source of ['precise', 'share']) {
      expect(placeQuery({ lat: 1, lon: 2, source })).toBe('1,2')
    }
  })
})

describe('parseRegionQuery', () => {
  it('reads a region query back', () => {
    expect(parseRegionQuery('region:51.51,-0.13')).toEqual({ lat: 51.51, lon: -0.13 })
  })
  it('ignores every other query, and junk', () => {
    for (const q of [
      '51.51,-0.13',
      'London',
      'id:123',
      'region:',
      'region:1,2,3',
      'region:x,1',
      'region:91,0',
      null
    ]) {
      expect(parseRegionQuery(q)).toBeNull()
    }
  })
})
