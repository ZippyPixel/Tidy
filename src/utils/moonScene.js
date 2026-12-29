// The 3D moon and the stars behind it. Loaded on demand (three.js comes with it) and only in the
// browser. Everything astronomical arrives from utils/moonView as directions; nothing here turns,
// lights or tilts the moon on its own.
//
// It draws on demand: a frame is rendered when the moon has somewhere to go (a new time, a resize,
// a sharper map) and the loop stops once it has arrived, or while the hero is off screen.
import {
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NoColorSpace,
  OrthographicCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  Vector3,
  WebGLRenderer
} from 'three'

/** how fast the moon settles on a new time (time constant, ms) */
const SETTLE_MS = 150
/** the opening: sunlight travels round from behind the moon to where it really is */
const DAWN_MS = 1900
/** the disc's share of the canvas at average distance; perigee needs the rest */
const FILL = 0.915
/** half the field of view of the sky behind the moon, across the canvas's half diagonal */
const STAR_HALF_FOV = (36 * Math.PI) / 180
const SLOW_FRAME_MS = 30
const MAPS = {
  small: ['/moon/color-sm.webp', '/moon/relief-sm.webp'],
  large: ['/moon/color.webp', '/moon/relief.webp']
}

const VERTEX = /* glsl */ `
varying vec3 vMoon;
varying vec2 vDisc;
void main() {
  vMoon = position;
  vDisc = (mat3(modelMatrix) * position).xy / length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

// Works in the moon's own frame: x east, y north, z out of the middle of the near side.
// Reflectance is the lunar-Lambert law (McEwen 1991): dust scatters light back the way it came,
// so a full moon is evenly bright to its edge instead of shaded like a ball.
const FRAGMENT = /* glsl */ `
uniform sampler2D uColor;
uniform sampler2D uRelief;
uniform vec3 uSun;
uniform vec3 uEye;
uniform float uLunar;
uniform float uEarthshine;
uniform float uPixel;
uniform float uExposure;
varying vec3 vMoon;
varying vec2 vDisc;

const float PI = 3.14159265;
const float HALF_LON = 100.0 / 180.0 * PI;
const float SLOPE = 1.55;
const float HEIGHT = 19040.0 / 1737400.0 * 1.55;

vec2 mapUv(vec3 n) {
  return vec2(
    clamp(atan(n.x, n.z) / (2.0 * HALF_LON) + 0.5, 0.0, 1.0),
    asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5
  );
}
// the relief map stacks three tiles: slope east, slope north, height
float tile(vec2 uv, float row) {
  return texture2D(uRelief, vec2(uv.x, (clamp(uv.y, 0.002, 0.998) + row) / 3.0)).r;
}
float slope(float v) {
  float s = v * 2.0 - 1.0;
  return sign(s) * s * s;
}

// walk towards the sun over the terrain: is anything in the way?
float castShadow(vec3 n, vec3 toSun, float sunSin, float h0) {
  if (sunSin > 0.5 || sunSin < -0.03) return 1.0;
  float open = 1.0;
  float d = 0.0035;
  for (int i = 0; i < 14; i++) {
    float h = tile(mapUv(normalize(n + toSun * d)), 0.0) * HEIGHT;
    float ray = h0 + d * sunSin + d * d * 0.5;
    open = min(open, 1.0 + (ray - h) / (d * 0.045));
    d *= 1.33;
  }
  return clamp(open, 0.0, 1.0);
}

void main() {
  vec3 n = normalize(vMoon);
  vec2 uv = mapUv(n);
  vec3 east = normalize(vec3(n.z, 0.0, -n.x) + vec3(1e-5, 0.0, 0.0));
  vec3 north = cross(n, east);
  // seen edge-on, terrain hides its own shadows: let the relief go flat towards the limb
  float relief = smoothstep(0.02, 0.3, dot(n, uEye));
  vec3 bumped = normalize(
    n - SLOPE * relief * (slope(tile(uv, 2.0)) * east + slope(tile(uv, 1.0)) * north)
  );
  vec3 albedo = pow(texture2D(uColor, uv).rgb, vec3(2.2));

  float sunSin = dot(n, uSun);
  float mu0 = max(dot(bumped, uSun), 0.0);
  float mu = max(dot(bumped, uEye), 0.04);
  float lit = mix(mu0, 2.0 * mu0 / (mu0 + mu), uLunar);
  // the ground itself has to face the sun; peaks just past the terminator still catch it
  lit *= smoothstep(-0.035, 0.02, sunSin);
  if (lit > 0.0) {
    vec3 along = normalize(uSun - n * sunSin);
    lit *= mix(1.0, castShadow(n, along, max(sunSin, 0.0), tile(uv, 0.0) * HEIGHT), relief);
  }

  // earthshine: sunlight off the Earth, bluish, brightest when the moon is thin
  vec3 shine = vec3(0.62, 0.78, 1.0) * uEarthshine * (0.35 + 0.65 * dot(n, uEye));
  vec3 color = albedo * (lit * uExposure + shine);
  color = color / (1.0 + 0.18 * color);
  float edge = 1.0 - smoothstep(1.0 - 1.6 * uPixel, 1.0, length(vDisc));
  gl_FragColor = vec4(pow(color, vec3(1.0 / 2.2)) * edge, edge);
}`

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

export function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return !!(window.WebGL2RenderingContext && canvas.getContext('webgl2'))
  } catch {
    return false
  }
}

/** turn unit vector `a` a fraction k of the way to `b` along the great circle */
function turnTowards(a, b, k, axis) {
  const angle = a.angleTo(b)
  if (angle < 1e-4 || k >= 1) return a.copy(b)
  axis.crossVectors(a, b)
  if (axis.lengthSq() < 1e-10) axis.set(0, 1, 0)
  return a.applyAxisAngle(axis.normalize(), angle * k).normalize()
}

/**
 * @param moonCanvas  a square canvas for the moon (WebGL)
 * @param starCanvas  the canvas behind it (2D), or null
 * @param stars       flat [ra·20, dec·20, mag·10, (B−V)·10, …] in degrees J2000 (public/sky-stars.json)
 * @param still       reduced motion: jump to every new state
 */
export function createMoonScene({ moonCanvas, starCanvas, stars = [], still = false, onLost }) {
  const renderer = new WebGLRenderer({ canvas: moonCanvas, alpha: true, antialias: false })
  const scene = new Scene()
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 4)
  camera.position.z = 2
  const uniforms = {
    uColor: { value: null },
    uRelief: { value: null },
    uSun: { value: new Vector3(0, 0, 1) },
    uEye: { value: new Vector3(0, 0, 1) },
    uLunar: { value: 1 },
    uEarthshine: { value: 0 },
    uPixel: { value: 0.01 },
    uExposure: { value: 1.9 }
  }
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    premultipliedAlpha: true
  })
  const moon = new Mesh(new SphereGeometry(1, 192, 96), material)
  scene.add(moon)

  // where everything is, and where it is going
  const at = { turn: new Quaternion(), sun: new Vector3(0, 0, -1), sky: new Quaternion(), size: 1 }
  const to = { turn: new Quaternion(), sun: new Vector3(0, 0, 1), sky: new Quaternion(), size: 1 }
  let night = 1
  let placed = false
  let dawnFrom = null
  let dawnStart = 0
  let frame = 0
  let last = 0
  let visible = true
  let dirty = false
  let disposed = false
  let css = { size: 1, width: 1, height: 1, x: 0, y: 0 }
  let ratio = 1
  let slow = 0

  const m4 = new Matrix4()
  const v = [new Vector3(), new Vector3(), new Vector3()]
  const inverse = new Quaternion()
  const axis = new Vector3()
  const sunFrom = new Vector3()

  // star directions once, in J2000
  const field = []
  for (let i = 0; i + 3 < stars.length; i += 4) {
    const ra = (stars[i] / 20) * (Math.PI / 180)
    const dec = (stars[i + 1] / 20) * (Math.PI / 180)
    const mag = stars[i + 2] / 10
    const bv = stars[i + 3] / 10
    field.push({
      dir: new Vector3(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)),
      r: clamp(2 - 0.28 * mag, 0.6, 2.2),
      a: clamp(1.12 - 0.15 * mag, 0.32, 1),
      color: bv < 0.1 ? '196,214,255' : bv > 1.1 ? '255,222,190' : '236,240,250'
    })
  }
  const pen = starCanvas?.getContext('2d') ?? null

  function drawStars() {
    if (!pen) return
    const scale = starCanvas.width / css.width
    pen.setTransform(scale, 0, 0, scale, 0, 0)
    pen.clearRect(0, 0, css.width, css.height)
    const focal = Math.hypot(css.width, css.height) / 2 / Math.tan(STAR_HALF_FOV)
    const p = v[0]
    for (const s of field) {
      p.copy(s.dir).applyQuaternion(at.sky)
      if (p.z > -0.2) continue
      const x = css.x + (focal * p.x) / -p.z
      const y = css.y - (focal * p.y) / -p.z
      if (x < -4 || y < -4 || x > css.width + 4 || y > css.height + 4) continue
      pen.fillStyle = `rgba(${s.color},${(s.a * night).toFixed(3)})`
      pen.beginPath()
      pen.arc(x, y, s.r, 0, 6.2832)
      pen.fill()
    }
  }

  function draw() {
    if (disposed) return
    inverse.copy(at.turn).invert()
    uniforms.uSun.value.copy(at.sun).applyQuaternion(inverse)
    uniforms.uEye.value.set(0, 0, 1).applyQuaternion(inverse)
    // phase angle: 0° full, 180° new
    const phase = (Math.acos(clamp(at.sun.z, -1, 1)) * 180) / Math.PI
    uniforms.uLunar.value = clamp(
      1 - 0.019 * phase + 0.242e-3 * phase ** 2 - 1.46e-6 * phase ** 3,
      0,
      1
    )
    // a full moon is far brighter than a crescent; the eye adapts, so the exposure does too
    uniforms.uExposure.value = 1.2 + 0.72 * clamp(phase / 100, 0, 1)
    uniforms.uEarthshine.value = 0.034 * ((1 - at.sun.z) / 2) ** 1.5
    moon.quaternion.copy(at.turn)
    const scale = FILL * at.size
    moon.scale.setScalar(scale)
    uniforms.uPixel.value = 2 / (css.size * ratio * scale)
    if (uniforms.uColor.value) renderer.render(scene, camera)
    drawStars()
  }

  function tick(now) {
    frame = 0
    if (disposed || !visible) return
    const dt = last ? Math.min(64, now - last) : 16
    last = now
    const k = still ? 1 : 1 - Math.exp(-dt / SETTLE_MS)
    const turnLeft = at.turn.angleTo(to.turn)
    at.turn.slerp(to.turn, turnLeft < 1e-3 ? 1 : k)
    const skyLeft = at.sky.angleTo(to.sky)
    at.sky.slerp(to.sky, skyLeft < 5e-4 ? 1 : k)
    at.size += (to.size - at.size) * (Math.abs(to.size - at.size) < 1e-4 ? 1 : k)
    let sunLeft
    if (dawnFrom) {
      const x = clamp((now - dawnStart) / DAWN_MS, 0, 1)
      const eased = 1 - (1 - x) ** 3
      at.sun.copy(turnTowards(sunFrom.copy(dawnFrom), to.sun, eased, axis))
      sunLeft = 1 - x
      if (x === 1) dawnFrom = null
    } else {
      sunLeft = at.sun.angleTo(to.sun)
      turnTowards(at.sun, to.sun, sunLeft < 1e-3 ? 1 : k, axis)
    }
    const moving = turnLeft > 1e-3 || skyLeft > 5e-4 || sunLeft > 1e-3
    adapt(dt, moving)
    draw()
    if (moving) frame = requestAnimationFrame(tick)
    else last = 0
  }

  // a device that can't keep up gets fewer pixels while things move, and all of them at rest
  function adapt(dt, moving) {
    const full = Math.min(window.devicePixelRatio || 1, 2)
    slow = moving && dt > SLOW_FRAME_MS ? slow + 1 : 0
    let next = ratio
    if (!moving) next = full
    else if (slow > 5 && ratio > 0.75) {
      next = Math.max(0.75, ratio * 0.75)
      slow = 0
    }
    if (next !== ratio) setRatio(next)
  }

  function setRatio(next) {
    ratio = next
    renderer.setPixelRatio(ratio)
    renderer.setSize(css.size, css.size, false)
  }

  function wake() {
    if (!visible) {
      dirty = true
      return
    }
    if (!frame && !disposed) frame = requestAnimationFrame(tick)
  }

  const loader = new TextureLoader()
  const load = (url) =>
    loader.loadAsync(url).then((texture) => {
      texture.colorSpace = NoColorSpace
      texture.generateMipmaps = true
      texture.minFilter = LinearMipmapLinearFilter
      texture.magFilter = LinearFilter
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
      return texture
    })

  async function useMaps(size) {
    const [color, relief] = await Promise.all(MAPS[size].map(load))
    if (disposed) {
      color.dispose()
      relief.dispose()
      return
    }
    uniforms.uColor.value?.dispose()
    uniforms.uRelief.value?.dispose()
    uniforms.uColor.value = color
    uniforms.uRelief.value = relief
    wake()
  }

  const lost = (event) => {
    event.preventDefault()
    onLost?.()
  }
  moonCanvas.addEventListener('webglcontextlost', lost)

  return {
    /** resolves once the small maps are in; the sharp ones follow only where they would show */
    async load() {
      await useMaps('small')
      if (disposed) return
      if (!still) {
        // start from a new moon lit from the same side, so the light arrives the right way round
        dawnFrom = new Vector3(to.sun.x, to.sun.y, 0)
        if (dawnFrom.lengthSq() < 1e-6) dawnFrom.set(1, 0, 0)
        dawnFrom.normalize().multiplyScalar(0.05)
        dawnFrom.z = -1
        dawnFrom.normalize()
        at.sun.copy(dawnFrom)
        dawnStart = performance.now()
      }
      wake()
      const pixels = css.size * Math.min(window.devicePixelRatio || 1, 2)
      const saving = navigator.connection?.saveData
      if (pixels > 700 && !saving && renderer.capabilities.maxTextureSize >= 4096)
        useMaps('large').catch(() => {})
    },
    /** a moonView(), and how dark the sky is (0–1) for the stars */
    set(view, darkness = 1) {
      v[0].fromArray(view.east)
      v[1].fromArray(view.pole)
      v[2].fromArray(view.prime)
      to.turn.setFromRotationMatrix(m4.makeBasis(v[0], v[1], v[2]))
      to.sun.fromArray(view.sun)
      to.size = view.size
      const [r, u, b] = view.stars
      to.sky.setFromRotationMatrix(
        m4.set(r[0], r[1], r[2], 0, u[0], u[1], u[2], 0, b[0], b[1], b[2], 0, 0, 0, 0, 1)
      )
      night = darkness
      if (!placed) {
        placed = true
        at.turn.copy(to.turn)
        at.sky.copy(to.sky)
        at.size = to.size
        at.sun.copy(to.sun)
      }
      wake()
    },
    /** the moon canvas's side, and the backdrop's size with the moon's centre in it (CSS px) */
    resize(next) {
      css = next
      setRatio(Math.min(window.devicePixelRatio || 1, 2))
      if (starCanvas) {
        starCanvas.width = Math.round(css.width * ratio)
        starCanvas.height = Math.round(css.height * ratio)
      }
      // a resize clears both canvases: draw in the same frame so nothing blinks
      draw()
    },
    setVisible(on) {
      visible = on
      if (on && dirty) {
        dirty = false
        wake()
      } else if (on) wake()
      else if (frame) {
        cancelAnimationFrame(frame)
        frame = 0
        last = 0
      }
    },
    dispose() {
      disposed = true
      if (frame) cancelAnimationFrame(frame)
      moonCanvas.removeEventListener('webglcontextlost', lost)
      uniforms.uColor.value?.dispose()
      uniforms.uRelief.value?.dispose()
      moon.geometry.dispose()
      material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }
}
