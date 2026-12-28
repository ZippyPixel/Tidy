// How the moon looks from one place at one instant, as directions instead of a phase name:
// which way it is turned (libration included) and where its sunlight comes from. The 3D moon
// (utils/moonScene) only has to apply them, so its phase, its lean and the face it shows are
// Astronomy Engine's, never drawn in.
//
// The view frame is the observer's, facing the moon: x to the right, y up towards the zenith,
// z out of the moon towards the observer. Everything here is a unit vector or a rotation in it.

const RAD = Math.PI / 180
const MEAN_KM = 384400

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
]
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const blend = (a, p, b, q) => [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q]
const unit = (a) => {
  const r = Math.hypot(...a)
  return [a[0] / r, a[1] / r, a[2] / r]
}
const xyz = (v) => [v.x, v.y, v.z]

/**
 * A = astronomy-engine, observer = A.Observer, t = epoch ms. Returns
 *   pole, prime, east   the moon's own axes in the view frame: its north pole, the middle of the
 *                       near side (0° longitude) and 90° east of it
 *   sun                 direction from the moon to the sun
 *   facing              { lat, lon } of the point that faces the observer, in degrees
 *   north               bearing of lunar north, clockwise from up, in degrees
 *   size                apparent size against the average (1.07 = 7% bigger)
 *   stars               3 × 3 rotation from J2000 equatorial directions to the view frame
 */
export function moonView(A, observer, t) {
  const time = A.MakeTime(new Date(t))
  // everything in J2000 equatorial coordinates (EQJ), in au
  const moonGeo = xyz(A.GeoMoon(time))
  const moon = minus(moonGeo, xyz(A.ObserverVector(time, observer, false)))
  const toSun = unit(minus(xyz(A.GeoVector(A.Body.Sun, time, true)), moonGeo))

  const back = unit(moon.map((c) => -c))
  const zenith = xyz(
    A.RotateVector(A.Rotation_HOR_EQJ(time, observer), new A.Vector(0, 0, 1, time))
  )
  // straight overhead has no "up"; any fixed direction will do there
  const lean = blend(zenith, 1, back, -dot(zenith, back))
  const up = unit(Math.hypot(...lean) > 1e-6 ? lean : cross(back, [1, 0, 0]))
  const right = cross(up, back)
  const stars = [right, up, back]
  const toView = (v) => [dot(right, v), dot(up, v), dot(back, v)]

  // the moon's axes from its IAU rotation: the prime meridian is `spin` degrees round from
  // where the lunar equator crosses the J2000 one
  const axis = A.RotationAxis(A.Body.Moon, time)
  const pole = unit(xyz(axis.north))
  const node = (axis.ra * 15 + 90) * RAD
  const from = [Math.cos(node), Math.sin(node), 0]
  const spin = axis.spin * RAD
  const prime = blend(from, Math.cos(spin), cross(pole, from), Math.sin(spin))
  const east = cross(pole, prime)

  const poleView = toView(pole)
  return {
    pole: poleView,
    prime: toView(prime),
    east: toView(east),
    sun: toView(toSun),
    facing: {
      lat: Math.asin(dot(back, pole)) / RAD,
      lon: Math.atan2(dot(back, east), dot(back, prime)) / RAD
    },
    north: Math.atan2(poleView[0], poleView[1]) / RAD,
    size: MEAN_KM / (Math.hypot(...moon) * A.KM_PER_AU),
    stars
  }
}
