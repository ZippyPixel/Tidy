// What the share card is made of, apart from its grid (utils/share/shareGrid): the moments,
// looks and sizes, and the export's pixels. Pure.

/** the moments (each has a preset layout per size in shareGrid PRESETS) */
export const MOMENT_IDS = ['today', 'beach', 'sky', 'outfit']

/** where Share was opened → the moment it starts on */
export const ORIGINS = { dashboard: 'today', tides: 'beach', sky: 'sky', wear: 'outfit' }

/** widgets that need the weather at that moment (their cells stay empty for an old photo) */
export const WEATHER_DETAILS = [
  'temp',
  'condition',
  'summary',
  'hilo',
  'feels',
  'wind',
  'visibility',
  'uv',
  'aqi',
  'rain',
  'humidity',
  'cloud',
  'wear'
]

export const LOOKS = ['sky', 'photo', 'sticker']
export const FORMATS = ['story', 'post', 'square']

/** the card's height / width; the sticker's height is the rows it uses */
export const RATIOS = { story: 16 / 9, post: 1.25, square: 1 }

/** export pixels: 1080 wide, height from the format (the sticker's is auto) */
export const EXPORT_WIDTH = 1080
export const exportHeight = (format) => Math.round(EXPORT_WIDTH * RATIOS[format])
