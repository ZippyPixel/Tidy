// 24 × 24 stroke icons for the share composer (design/TidyShare), drawn round-capped.
export const SHARE_ICONS = {
  wind: 'M12 3 L19 21 L12 16.5 L5 21 Z',
  visibility: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6z',
  uv: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 2v2 M12 20v2 M4.9 4.9l1.4 1.4 M17.7 17.7l1.4 1.4 M2 12h2 M20 12h2 M4.9 19.1l1.4-1.4 M17.7 6.3l1.4-1.4',
  aqi: 'M5 20c0-8.5 5.5-14 15-16-.8 9.6-6.4 15.4-14.6 16 M5 20l7.5-7.5',
  sun: 'M2 19h20 M4.5 19a7.5 7.5 0 0 1 15 0 M12 7.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
  moon: 'M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z',
  rain: 'M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9z M12 12v6.5a2 2 0 0 0 4 0',
  humidity:
    'M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97',
  cloud: 'M17.5 19H9a7 7 0 1 1 6.7-9h1.8a4.5 4.5 0 1 1 0 9z',
  golden: 'M4 7.5h3l2-3h6l2 3h3V20H4z M12 10a4 4 0 1 0 0 8a4 4 0 1 0 0-8z',
  tide: 'M2 9c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2 M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2',
  wear: 'M8.5 3 3 6l2 4.5 3-1.2V21h8V9.3l3 1.2L21 6l-5.5-3a3.5 3.5 0 0 1-7 0z',
  place: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z M12 7.2a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 1 0 0-4.8z',
  date: 'M12 7v5l3 2 M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z',
  temp: 'M14 14.76V4a2 2 0 1 0-4 0v10.76a4 4 0 1 0 4 0z',
  summary: 'M4 6h16 M4 12h16 M4 18h10',
  hilo: 'M8 20V4 M4.5 7.5 8 4l3.5 3.5 M16 4v16 M12.5 16.5 16 20l3.5-3.5',
  feels: 'M12 4a2 2 0 1 0 0 4a2 2 0 1 0 0-4z M8 21l1.5-7.5L7 11l5-2 5 2-2.5 2.5L16 21',
  condition: 'M12 2v2 M4.93 4.93l1.41 1.41 M20 12h2 M19.07 4.93l-1.41 1.41 M15.95 12.65a4 4 0 0 0-5.93-4.13 M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z',
  today: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M12 2v2 M12 20v2 M2 12h2 M20 12h2',
  share: 'M12 3v12 M8 7l4-4 4 4 M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6',
  save: 'M12 4v11 M7 10l5 5 5-5 M5 20h14',
  copy: 'M9 9h10v12H9z M5 15V3h10',
  check: 'M20 6 9 17l-5-5',
  back: 'm15 18-6-6 6-6',
  close: 'M18 6 6 18 M6 6l12 12',
  guides: 'M3 7V5a2 2 0 0 1 2-2h2 M17 3h2a2 2 0 0 1 2 2v2 M21 17v2a2 2 0 0 1-2 2h-2 M7 21H5a2 2 0 0 1-2-2v-2',
  shield: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z M9 12l2 2 4-4'
}

// the Condition widget: one line glyph per weather kind (utils/share/skyPalette conditionKind),
// day or night, so it takes the card's ink like every other widget
export const CONDITION_GLYPHS = {
  clear: 'M12 7.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9z M12 2v2 M12 20v2 M4.93 4.93l1.41 1.41 M17.66 17.66l1.41 1.41 M2 12h2 M20 12h2 M6.34 17.66l-1.41 1.41 M19.07 4.93l-1.41 1.41',
  partly: 'M12 2v2 M4.93 4.93l1.41 1.41 M20 12h2 M19.07 4.93l-1.41 1.41 M15.95 12.65a4 4 0 0 0-5.93-4.13 M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z',
  cloudy: 'M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z',
  fog: 'M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24 M16 17H7 M17 21H9',
  rain: 'M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24 M16 14v6 M8 14v6 M12 16v6',
  storm: 'M6 16.33A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.97 M13 12l-3 5h4l-3 5',
  snow: 'M4 14.9A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.24 M8 15h.01 M8 19h.01 M12 17h.01 M12 21h.01 M16 15h.01 M16 19h.01',
  night: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z',
  nightPartly: 'M13 16a3 3 0 1 1 0 6H7a5 5 0 1 1 4.9-6Z M10.1 9A6 6 0 0 1 16 4a4 4 0 0 0 6 6 6 6 0 0 1-3 5.2'
}

export const MOMENT_ICONS = { today: SHARE_ICONS.today, beach: SHARE_ICONS.tide, sky: SHARE_ICONS.moon, outfit: SHARE_ICONS.wear }
