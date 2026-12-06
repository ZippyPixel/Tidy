// Pure view-model behind the hour detail modal. Returns numbers and i18n key
// suffixes (hourly.detail.*); formatting and translation stay in the component.
import { UV_LEVELS } from '@/constants/levelColors'
import { compassPoint } from '@/utils/hourly'
import { toDistance, toPrecip, toPressure, toTemp, toWind } from '@/utils/units'

// Rounded to a tenth so float noise (91.1 - 90.1) cannot move a threshold.
const difference = (a, b) => Math.round((a - b) * 10) / 10

// The bands are whole numbers, so round first: 5.6 reads as 6, and 6 is high.
export function uvLevelOf(uv) {
  const rounded = Math.round(uv)
  return UV_LEVELS.find((level) => rounded < level.max) ?? UV_LEVELS[UV_LEVELS.length - 1]
}

export function uvLevel(uv, isDay) {
  if (!isDay && uv < 0.5) return 'none'
  return uvLevelOf(uv).key
}

export function visibilityLevel(km) {
  if (km >= 10) return 'clear'
  if (km >= 5) return 'good'
  if (km >= 2) return 'hazy'
  return 'poor'
}

// Against the previous hour, always in mb so both unit modes agree.
export function pressureTrend(mb, previousMb) {
  if (typeof previousMb !== 'number') return null
  const change = difference(mb, previousMb)
  if (change >= 1) return 'rising'
  if (change <= -1) return 'falling'
  return 'steady'
}

// `hour` and `previous` are normalizeHour() output; `previous` is null before the
// first hour of the forecast. `units` is the unit store's six codes; values come in
// those units, unrounded (the component rounds with utils/units).
export function hourDetail(hour, previous, units) {
  const f = units.temp
  const temp = toTemp(hour.tempC, hour.tempF, f)
  const heat = toTemp(hour.heatC, hour.heatF, f)
  return {
    temp,
    feels: toTemp(hour.feelsC, hour.feelsF, f),
    condition: hour.conditionText,
    rain: {
      value: hour.rain,
      emphasis: hour.rain >= 30,
      amount: hour.precipMm > 0 ? toPrecip(hour.precipMm, hour.precipIn, units.precip) : null,
      amountUnit: units.precip
    },
    wind: {
      value: toWind(hour.windKph, hour.windMph, units.wind),
      unit: units.wind,
      degree: hour.windDegree,
      from: compassPoint(hour.windDegree),
      gust: toWind(hour.gustKph, hour.gustMph, units.wind)
    },
    humidity: { value: hour.humidity, dewPoint: toTemp(hour.dewC, hour.dewF, f) },
    uv: { value: hour.uv, level: uvLevel(hour.uv, hour.isDay), emphasis: Math.round(hour.uv) >= 6 },
    visibility: {
      value: toDistance(hour.visKm, hour.visMi, units.distance),
      unit: units.distance,
      level: visibilityLevel(hour.visKm)
    },
    pressure: {
      value: toPressure(hour.pressureMb, hour.pressureIn, units.pressure),
      unit: units.pressure,
      trend: pressureTrend(hour.pressureMb, previous?.pressureMb)
    },
    cloud: hour.cloud,
    // compared in the displayed unit, as the design does: the same hour can clear
    // 1° in °F and not in °C
    heatIndex: difference(heat, temp) >= 1 ? heat : null
  }
}
