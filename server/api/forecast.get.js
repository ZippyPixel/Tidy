import { REGION_PREFIX, parseRegionQuery } from '../../src/utils/startPlace.js'
import { regionAt, withRegion } from '../utils/places.js'

// GET /api/forecast?q=<query>&lang=<locale>
// Proxies WeatherAPI's forecast.json so the API key stays server-side.
// q = "region:<lat>,<lon>" (utils/startPlace, the approximate place): the forecast is for the
// region the point is in, at its seat, and named after the region (server/utils/places).
export default defineEventHandler(async (event) => {
  const { q, lang } = getQuery(event)

  if (!q) {
    throw createError({ statusCode: 400, statusMessage: 'Missing required query parameter "q".' })
  }

  // resolved outside the try so a missing-config 500 is not remapped to an upstream 502
  const key = weatherApiKey(event)
  const base = weatherApiBase(event)

  const point = parseRegionQuery(q)
  if (!point && String(q).startsWith(REGION_PREFIX)) {
    throw createError({ statusCode: 400, statusMessage: 'Bad region query.' })
  }
  const region = point && regionAt(point.lat, point.lon)
  // at sea (no region) the point itself
  const upstreamQ = region ? `${region.lat},${region.lon}` : point ? `${point.lat},${point.lon}` : q

  try {
    const data = await $fetch(`${base}/forecast.json`, {
      query: {
        key,
        q: upstreamQ,
        days: FORECAST_DAYS,
        aqi: 'yes',
        alerts: 'yes',
        // the API returns English when lang is omitted
        ...(lang && lang !== 'en' ? { lang } : {})
      }
    })
    return region ? withRegion(data, region) : data
  } catch (error) {
    rethrowUpstream(error, 'Weather forecast lookup failed.')
  }
})
