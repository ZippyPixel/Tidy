import { describe, expect, it } from 'vitest'
import * as A from 'astronomy-engine'
import { compassPoint } from '@/utils/hourly'
import {
  asrAltitude,
  atMinute,
  createSky,
  dayStart,
  daysBetween,
  durationParts,
  formatT,
  minuteOfDay,
  nextDayStart,
  parseT,
  phaseKey,
  roundToMinute,
  sameClockIn,
  shiftDays
} from '@/utils/sky'

const clock = (t, tz) =>
  t == null
    ? null
    : new Date(roundToMinute(t)).toLocaleTimeString('en-US', {
        timeZone: tz,
        hour: 'numeric',
        minute: '2-digit'
      })

describe('the place clock', () => {
  const tz = 'Asia/Dhaka'

  it('round-trips the URL time in the place’s zone', () => {
    const t = parseT('2026-11-24T21:30', tz)
    expect(t).toBe(Date.UTC(2026, 10, 24, 15, 30))
    expect(formatT(t, tz)).toBe('2026-11-24T21:30')
    expect(parseT('2026-13-01T00:00', tz)).toBeNull()
    expect(parseT('nope', tz)).toBeNull()
  })

  it('sets a minute of the local day and steps days at the same clock time', () => {
    const t = parseT('2026-11-16T15:48', tz)
    expect(minuteOfDay(t, tz)).toBe(15 * 60 + 48)
    expect(formatT(atMinute(t, tz, 0), tz)).toBe('2026-11-16T00:00')
    expect(formatT(atMinute(t, tz, 5000), tz)).toBe('2026-11-16T23:59')
    expect(formatT(shiftDays(t, tz, 1), tz)).toBe('2026-11-17T15:48')
    expect(daysBetween(dayStart(t, tz), shiftDays(t, tz, 5), tz)).toBe(5)
  })

  it('keeps the chosen clock time when the place changes', () => {
    const t = parseT('2026-11-16T21:00', tz)
    expect(formatT(sameClockIn(t, tz, 'Europe/Oslo'), 'Europe/Oslo')).toBe('2026-11-16T21:00')
  })

  it('handles daylight saving days of 23 and 25 hours', () => {
    const la = 'America/Los_Angeles'
    const spring = dayStart(parseT('2026-03-08T12:00', la), la)
    expect((nextDayStart(spring, la) - spring) / 36e5).toBe(23)
    const fall = dayStart(parseT('2026-11-01T12:00', la), la)
    expect((nextDayStart(fall, la) - fall) / 36e5).toBe(25)
    // stepping across the change keeps the wall clock
    expect(formatT(shiftDays(parseT('2026-03-07T09:00', la), la, 1), la)).toBe('2026-03-08T09:00')
    expect(formatT(atMinute(fall, la, 23 * 60), la)).toBe('2026-11-01T23:00')
  })
})

describe('small helpers', () => {
  it('names compass points and phases', () => {
    expect(compassPoint(0)).toBe('N')
    expect(compassPoint(247.5)).toBe('WSW')
    expect(compassPoint(359)).toBe('N')
    expect(phaseKey(78)).toBe('waxingCrescent')
    expect(phaseKey(180)).toBe('fullMoon')
  })

  it('puts Asr at the shadow length', () => {
    // sun overhead at noon: a shadow of 1× the height means 45°
    expect(asrAltitude(90, 1)).toBeCloseTo(45, 6)
    expect(asrAltitude(90, 2)).toBeCloseTo(26.565, 2)
  })

  it('rounds durations to minutes', () => {
    expect(durationParts(658.96 * 6e4)).toEqual({ h: 10, m: 59 })
  })
})

describe('Joar Sahara, 2026-11-16 3:48 PM', () => {
  const tz = 'Asia/Dhaka'
  const sky = createSky(A, { lat: 23.817, lon: 90.417, tz })
  const t = parseT('2026-11-16T15:48', tz)
  const ds = dayStart(t, tz)
  const day = sky.day(ds)
  const now = sky.instant(t)

  it('has the sun’s day', () => {
    expect(clock(day.sun.rise, tz)).toBe('6:13 AM')
    expect(clock(day.sun.noon.t, tz)).toBe('11:43 AM')
    expect(clock(day.sun.set, tz)).toBe('5:12 PM')
    expect(durationParts(day.sun.set - day.sun.rise)).toEqual({ h: 10, m: 59 })
    expect(day.pts).toHaveLength(145)
  })

  it('places the sun and moon', () => {
    expect(Math.round(now.sun.alt)).toBe(17)
    expect(compassPoint(now.sun.az)).toBe('WSW')
    expect(Math.round(now.moon.alt)).toBe(42)
    expect(compassPoint(now.moon.az)).toBe('SSE')
    expect(Math.round(now.lit * 100)).toBe(40)
    expect(phaseKey(now.phase)).toBe('waxingCrescent')
    expect(Math.round(now.elongation)).toBe(78)
  })

  it('has the moon’s day and the next full moon', () => {
    expect(clock(day.moon.rise, tz)).toBe('11:44 AM')
    expect(clock(day.moon.set, tz)).toBe('10:57 PM')
    const full = sky.ahead(ds).quarters.find((q) => q.quarter === 2)
    expect(formatT(full.t, tz).slice(0, 10)).toBe('2026-11-24')
  })

  it('has prayer times (Karachi, Hanafi and Standard)', () => {
    const p = sky.prayer(ds, 0, true)
    expect(clock(p.fajr, tz)).toBe('4:55 AM')
    expect(clock(p.sunrise, tz)).toBe('6:13 AM')
    expect(clock(p.dhuhr, tz)).toBe('11:43 AM')
    expect(clock(p.asr, tz)).toBe('3:37 PM')
    expect(clock(p.maghrib, tz)).toBe('5:12 PM')
    expect(clock(p.isha, tz)).toBe('6:31 PM')
    expect(clock(sky.prayer(ds, 0, false).asr, tz)).toBe('2:50 PM')
  })

  it('has the next moon quarters and a calendar month', () => {
    expect(sky.ahead(ds).quarters.map((q) => q.quarter)).toEqual([1, 2, 3, 0])
    const cells = sky.month(2026, 10)
    expect(cells.length % 7).toBe(0)
    expect(cells.find((c) => c.mo === 10 && c.d === 1)).toBeTruthy()
  })

  it('gives every calendar month six weeks, so the calendar never changes height', () => {
    // Feb 2026 fits in four weeks, Dec 2026 in five, Jan 2027 needs six
    for (const [y, mo] of [
      [2026, 1],
      [2026, 11],
      [2027, 0]
    ]) {
      const cells = sky.month(y, mo)
      expect(cells).toHaveLength(42)
      expect(new Date(cells[0].u).getUTCDay()).toBe(0)
      expect(cells.filter((c) => c.mo === mo)).toHaveLength(
        new Date(Date.UTC(y, mo + 1, 0)).getUTCDate()
      )
    }
  })

  it('caches per day', () => {
    expect(sky.day(ds)).toBe(day)
  })
})

describe('Tromsø polar night, 2026-12-03', () => {
  const tz = 'Europe/Oslo'
  const sky = createSky(A, { lat: 69.65, lon: 18.96, tz })
  const ds = dayStart(parseT('2026-12-03T12:00', tz), tz)

  it('has no sunrise or sunset and shows no Maghrib or Asr', () => {
    const day = sky.day(ds)
    expect(day.sun.rise).toBeNull()
    expect(day.sun.set).toBeNull()
    const p = sky.prayer(ds)
    expect(p.sunrise).toBeNull()
    expect(p.maghrib).toBeNull()
    expect(p.asr).toBeNull()
  })
})

describe('Sydney in daylight saving, 2026-12-21', () => {
  const tz = 'Australia/Sydney'
  const sky = createSky(A, { lat: -33.87, lon: 151.21, tz })
  const ds = dayStart(parseT('2026-12-21T12:00', tz), tz)

  it('reads sunrise and sunset on the summer clock', () => {
    const day = sky.day(ds)
    expect(clock(day.sun.rise, tz)).toBe('5:41 AM')
    expect(clock(day.sun.set, tz)).toBe('8:05 PM')
  })
})

describe('coming-up event feed', () => {
  const tz = 'Asia/Dhaka'
  const ds = dayStart(parseT('2026-11-16T15:48', tz), tz)

  it('gives events a page at a time, in time order', () => {
    const feed = createSky(A, { lat: 23.817, lon: 90.417, tz }).events(ds)
    expect(feed.items).toEqual([])
    const page = feed.more(10)
    expect(page).toHaveLength(10)
    expect(
      page
        .map((e) => `${formatT(e.t, tz).slice(0, 10)} ${e.kind}${e.key ? `:${e.key}` : ''}`)
        .slice(0, 5)
    ).toEqual([
      '2026-11-17 shower:leonids',
      '2026-11-26 perigee',
      '2026-12-11 apogee',
      '2026-12-14 shower:geminids',
      '2026-12-22 season:decemberSolstice'
    ])
    const next = feed.more(10)
    expect(next[0].t).toBeGreaterThanOrEqual(page.at(-1).t)
    expect(feed.items).toHaveLength(20)
    expect(new Set(feed.items.map((e) => e.id)).size).toBe(20)
  })

  it('stops three years after the chosen day', () => {
    const feed = createSky(A, { lat: 23.817, lon: 90.417, tz }).events(ds)
    let pages = 0
    while (!feed.done && pages < 50) {
      feed.more(10)
      pages++
    }
    expect(feed.done).toBe(true)
    expect(formatT(feed.horizon, tz)).toBe('2029-11-16T00:00')
    expect(feed.items.at(-1).t).toBeLessThan(feed.horizon)
    const kinds = new Set(feed.items.map((e) => e.kind))
    for (const k of ['shower', 'perigee', 'apogee', 'season', 'lunar', 'solar'])
      expect(kinds.has(k)).toBe(true)
    expect(feed.more(10)).toEqual([])
  })

  it('is cached per day', () => {
    const sky = createSky(A, { lat: 23.817, lon: 90.417, tz })
    expect(sky.events(ds)).toBe(sky.events(ds))
  })
})

describe('lunation', () => {
  const place = { lat: 23.817, lon: 90.417, tz: 'Asia/Dhaka' }
  const sky = createSky(A, place)
  const on = (s) => dayStart(parseT(`${s}T12:00`, place.tz), place.tz)
  const date = (d) => formatT(d.ds, place.tz).slice(0, 10)

  it('runs from the day of one new moon to the day before the next', () => {
    const days = sky.lunation(on('2026-12-28'))
    expect(date(days[0])).toBe('2026-12-09')
    expect(date(days.at(-1))).toBe('2027-01-07')
    expect(days.filter((d) => d.quarter != null).map((d) => [date(d), d.quarter])).toEqual([
      ['2026-12-09', 0],
      ['2026-12-17', 1],
      ['2026-12-24', 2],
      ['2026-12-31', 3]
    ])
  })

  it('always contains the day it was asked for, the day of the new moon included', () => {
    for (let ds = on('2027-01-01'), i = 0; i < 65; i++, ds = nextDayStart(ds, place.tz)) {
      const days = sky.lunation(ds)
      expect(days.length).toBeGreaterThanOrEqual(29)
      expect(days.length).toBeLessThanOrEqual(30)
      expect(days.some((d) => d.ds === ds)).toBe(true)
    }
  })

  it('finds the nearest time the moon is at a phase, either way', () => {
    const t = parseT('2026-12-28T16:00', place.tz)
    expect(formatT(sky.phaseTime(t, 270), place.tz).slice(0, 10)).toBe('2026-12-31')
    expect(formatT(sky.phaseTime(t, 180), place.tz).slice(0, 10)).toBe('2026-12-24')
  })
})
