import { describe, expect, it } from 'vitest'
import * as A from 'astronomy-engine'
import { createSky, moonTilt, parseT } from '@/utils/sky'
import { dot, moonView } from '@/utils/moonView'

const DEG = 180 / Math.PI
const PLACES = {
  dhaka: { lat: 23.817, lon: 90.417, tz: 'Asia/Dhaka' },
  sydney: { lat: -33.87, lon: 151.21, tz: 'Australia/Sydney' },
  tromso: { lat: 69.65, lon: 18.96, tz: 'Europe/Oslo' }
}
const TIMES = [
  '2026-11-16T15:48',
  '2026-12-24T03:00',
  '2026-12-28T16:00',
  '2026-12-28T23:30',
  '2027-01-08T12:00',
  '2027-03-15T20:15',
  '2027-06-19T05:40'
]
const cases = Object.entries(PLACES).flatMap(([name, place]) =>
  TIMES.map((time) => [name, time, place, parseT(time, place.tz)])
)
const observer = (p) => new A.Observer(p.lat, p.lon, 0)
/** a signed difference between two bearings */
const turn = (a, b) => ((a - b + 540) % 360) - 180

describe('moonView', () => {
  it.each(cases)('is lit as much as Astronomy Engine says: %s %s', (_, __, place, t) => {
    const view = moonView(A, observer(place), t)
    // the lit fraction of a sphere follows from the sun's direction alone
    const lit = (1 + view.sun[2]) / 2
    // seen from the ground rather than the Earth's centre, so up to about 1% apart
    expect(Math.abs(lit - A.Illumination('Moon', new Date(t)).phase_fraction)).toBeLessThan(0.012)
  })

  it.each(cases)('leans its lit side towards the sun: %s %s', (_, __, place, t) => {
    const sky = createSky(A, place)
    const now = sky.instant(t)
    // at new and full moon the bearing to the sun is ill-defined
    if (now.elongation < 12 || now.elongation > 168) return
    const view = moonView(A, observer(place), t)
    const bearing = Math.atan2(view.sun[0], view.sun[1]) * DEG
    expect(Math.abs(turn(bearing, moonTilt(now.sun, now.moon)))).toBeLessThan(1.5)
  })

  it.each(cases)('turns the face that libration turns towards us: %s %s', (_, __, place, t) => {
    const view = moonView(A, observer(place), t)
    const lib = A.Libration(new Date(t))
    const wrap = (x) => ((x + 540) % 360) - 180
    // the point facing the viewer, in selenographic degrees; standing on the ground instead of at
    // the Earth's centre moves it by up to a degree
    expect(Math.abs(wrap(view.facing.lon - lib.elon))).toBeLessThan(1.1)
    expect(Math.abs(view.facing.lat - lib.elat)).toBeLessThan(1.1)
  })

  it('is a proper rotation: right-handed unit axes', () => {
    const { pole, prime, east } = moonView(A, observer(PLACES.dhaka), cases[0][3])
    for (const v of [pole, prime, east]) expect(dot(v, v)).toBeCloseTo(1, 10)
    expect(dot(pole, prime)).toBeCloseTo(0, 10)
    expect(dot(pole, east)).toBeCloseTo(0, 10)
    expect(dot(prime, east)).toBeCloseTo(0, 10)
  })

  it('stands the other way up in the south', () => {
    // one instant, seen from both sides of the equator
    const t = Date.UTC(2027, 0, 22, 15)
    const north = moonView(A, observer(PLACES.dhaka), t).pole[1]
    const south = moonView(A, observer(PLACES.sydney), t).pole[1]
    expect(north * south).toBeLessThan(0)
  })

  it('measures the moon against its average size', () => {
    const near = A.SearchLunarApsis(new Date(Date.UTC(2027, 0, 15)))
    const view = moonView(A, observer(PLACES.dhaka), near.time.date.getTime())
    expect(near.kind).toBe(0)
    expect(view.size).toBeGreaterThan(1.05)
    expect(view.size).toBeLessThan(1.1)
  })

  it('gives the stars’ frame as a rotation with the moon in the middle', () => {
    const place = PLACES.dhaka
    const t = cases[0][3]
    const view = moonView(A, observer(place), t)
    const eq = A.Equator('Moon', new Date(t), observer(place), false, false)
    const v = eq.vec
    const r = Math.hypot(v.x, v.y, v.z)
    const [x, y, z] = view.stars.map((row) => (row[0] * v.x + row[1] * v.y + row[2] * v.z) / r)
    expect(x).toBeCloseTo(0, 3)
    expect(y).toBeCloseTo(0, 3)
    expect(z).toBeCloseTo(-1, 3)
  })
})
