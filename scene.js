// Canvas coordinates use CSS pixels. The tree lives in a rotating 3D point cloud.
const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const { PI, sin, cos, random } = Math
const tau = 2 * PI
const scene = document.querySelector('#scene'),
  ctx = scene.getContext('2d')
const frost = document.querySelector('#frost'),
  snow = frost.getContext('2d')
let W,
  H,
  D,
  flakes = [],
  bursts = [],
  spin = 0,
  shake = -10,
  quality = 1
function circle(x, y, r, color, c = ctx) {
  c.fillStyle = color
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}
function stroke(points, col, width) {
  ctx.strokeStyle = col
  ctx.lineWidth = width
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.beginPath()
  points.forEach(([x, y]) => ctx.lineTo(x, y))
  ctx.stroke()
}
function path(data, fill, outline, width = 1) {
  const p = new Path2D(data)
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill(p)
  }
  if (outline) {
    ctx.lineWidth = width
    ctx.strokeStyle = outline
    ctx.stroke(p)
  }
}
function glowSprite(rgb) {
  const s = document.createElement('canvas')
  s.width = s.height = 96
  const c = s.getContext('2d'),
    g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  for (const [r, a] of [
    [0, 1],
    [0.09, 0.84],
    [0.22, 0.37],
    [0.47, 0.115],
    [1, 0],
  ])
    g.addColorStop(r, 'rgba(' + rgb + ',' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 96, 96)
  return s
}
const gold = glowSprite('255,165,206'),
  ice = glowSprite('126,240,225'),
  white = glowSprite('255,255,255'),
  dark = glowSprite('4,13,36')
function halo(x, y, w, h, s = gold) {
  ctx.drawImage(s, x - w, y - h, w * 2, h * 2)
}
function spark(x, y, r, col = '#fff7cf') {
  ctx.fillStyle = col
  ctx.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k * PI) / 4,
      f = k % 2 ? 0.155 : 1
    ctx.lineTo(x + cos(a) * r * f * 0.76, y + sin(a) * r * f)
  }
  ctx.fill()
}
function resizeScene() {
  W = world.clientWidth
  H = world.clientHeight
  D = Math.min(devicePixelRatio, 2, Math.sqrt(3500000 / (W * H)))
  for (const c of [scene, frost]) {
    c.width = Math.round(W * D)
    c.height = Math.round(H * D)
    c.getContext('2d').setTransform(D, 0, 0, D, 0, 0)
  }
  flakes = Array.from({ length: Math.min(260, (W * H) / 2300) }, () => [
    random(),
    random(),
    random() ** 2,
    random() * tau,
  ])
  galaxy = null
}
// Cache the distant dust. Only the nearer stars travel along the filaments each frame.
let galaxy
const violet = glowSprite('174,94,254')
function riverHeight(u, lane) {
  const bend = sin(u * tau)
  const spine = 0.417 - 0.31 * u - 0.036 * bend
  if (lane === 1) return spine + 0.037 * sin(u * 9 + 0.85) + 0.014
  if (lane === 2) return spine - 0.021 * cos(u * 12) - 0.016
  return spine + 0.009 * sin(u * 16)
}
function skyLight(u, v) {
  const title = ease((0.27 - v) / 0.1) * ease((0.4 - Math.abs(u - 0.5)) / 0.22)
  return (1 - 0.92 * title) * ease((0.459 - v) / 0.068)
}
function makeGalaxy() {
  const layer = document.createElement('canvas')
  layer.width = scene.width
  layer.height = Math.ceil(scene.height * 0.5)
  const c = layer.getContext('2d')
  c.setTransform(D, 0, 0, D, 0, 0)
  c.globalCompositeOperation = 'lighter'
  let seed = 2512
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const scatter = () => rand() + rand() + rand() - 1.5
  const density = Math.min(2.8, Math.max(0.86, (W / H) * 1.75))
  const scale = Math.min(1.6, Math.max(0.8, H / 830))
  const colors = ['#89e7ef', '#baa8ff', '#fce5fb', '#ffbbdc', '#c8f5ff']
  for (let i = 0; i < 480 * density; i++) {
    const u = rand() * 1.16 - 0.08,
      lane = i % 3
    const v = riverHeight(u, lane) + scatter() * 0.041
    const r = H * (0.012 + rand() ** 2 * 0.143)
    c.globalAlpha = skyLight(u, v) * (0.032 + 0.043 * rand())
    c.drawImage([violet, blue, blush][lane], u * W - r, v * H - r, r * 2, r * 2)
  }
  for (let i = 0; i < 14400 * density; i++) {
    const u = rand(),
      lane = i % 5 < 3 ? 0 : 1 + (i % 2)
    const spread = 0.012 + 0.125 * rand() ** 2
    const v = i % 7 ? riverHeight(u, lane) + scatter() * spread : rand() * 0.46
    const size = (0.39 + rand() ** 4 * 1.04) * scale
    c.globalAlpha = skyLight(u, v) * (0.09 + rand() * 0.48)
    c.fillStyle = colors[i % 5]
    c.fillRect(W * u, H * v, size, size)
  }
  const lights = Array.from({ length: Math.floor(580 * density) }, (_, i) => ({
    u: rand(),
    offset: scatter() * (i % 4 ? 0.036 : 0.147),
    speed: (0.004 + rand() * 0.024) / density,
    phase: rand() * tau,
    size: (0.6 + rand() ** 2 * 1.35) * scale,
  }))
  return { layer, lights }
}
// Uneven rays and a second, broken pass give the starlight a pencil edge.
function pencilStar(x, y, r, tilt, ink) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(tilt)
  for (let i = 0; i < 4; i++) {
    const l = r * [1, 0.66, 0.83, 0.53][i]
    stroke(
      [
        [-0.91 * l, 0],
        [0, 0.025 * l],
        [0.62 * l, -0.04 * l],
        [l, 0],
      ],
      ink,
      0.115 * r,
    )
    stroke(
      [
        [-l, 0.06 * l],
        [0, 0],
        [l * 0.5, 0.04 * l],
      ],
      ink,
      0.045 * r,
    )
    ctx.rotate(PI / 4 + 0.032 * sin(i + tilt))
  }
  ctx.restore()
}
function openingSky(t, strength = 1) {
  if (!galaxy) galaxy = makeGalaxy()
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = strength
  ctx.drawImage(galaxy.layer, 0, 0, W, H / 2)
  const unit = Math.min(H / 850, W / 390)
  for (const [u, v, r, a] of [
    [0.099, 0.25, 11, 0.21],
    [0.215, 0.32, 5, 0.4],
    [0.821, 0.252, 8, -0.14],
    [0.898, 0.344, 12, 0.21],
    [0.748, 0.303, 4, 0.14],
    [0.103, 0.39, 5, -0.24],
    [0.702, 0.061, 5, 0.3],
  ]) {
    const pulse = 0.72 + 0.22 * sin(t * 1.5 + u * 23)
    ctx.globalAlpha = strength * pulse * (W / H > 1.24 && u < 0.3 && v > 0.3 ? 0.12 : 0.88)
    const size = r * unit * (0.74 + 0.28 * pulse)
    halo(u * W, v * H, size * 1.8, size * 1.8, a < 0 ? blush : violet)
    pencilStar(u * W, v * H, size, a + 0.08 * sin(t + u * 37), a < 0 ? '#ffbdde' : '#bbefec')
  }
  for (let i = 0; i < galaxy.lights.length; i++) {
    const { u, offset, speed, phase, size } = galaxy.lights[i]
    const x = ((u + t * speed) % 1) * 1.08 - 0.04
    const v = riverHeight(x, i % 3) + offset + 0.003 * sin(t * 0.7 + phase)
    const pulse = 0.61 + 0.38 * sin(phase + t * (1.1 + speed * 87))
    const px = x * W,
      py = v * H
    ctx.globalAlpha = strength * skyLight(x, v) * pulse
    if (i % 6 === 0) halo(px, py, size * 6, size * 6, i % 12 ? blue : blush)
    if (i % 19 === 0) spark(px, py, size * (2 + 2.4 * pulse), '#fff8ed')
    else circle(px, py, size * 0.6, i % 4 ? '#cef4ff' : '#ffe5ba')
  }
  ctx.restore()
}
function cardSky(t, fade) {
  // Clear only the virtual tree and sleigh. The camera is a separate layer.
  ctx.save()
  if (fade < 1 && !stream) {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.globalAlpha = fade
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    ctx.globalCompositeOperation = 'source-over'
  }
  const light = fade * (stage === 'open' ? 0.72 : 1) * (stream ? 0.29 : 1)
  openingSky(t, light * 0.89)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.42 * light
  ctx.translate(W, H * 1.04)
  ctx.scale(-1, -0.92)
  ctx.drawImage(galaxy.layer, 0, 0, W, H / 2)
  ctx.restore()
  // A gently inclined orbit frames the cards, leaving the centre clear.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const fanView = stream && stage === 'fan'
  const width = fanView ? floating.width * 0.52 : Math.min(W * 0.48, H * 0.43)
  ctx.translate(fanView ? floating.x : W * 0.5, fanView ? floating.y : H * 0.528)
  ctx.rotate(-0.18)
  for (let i = 0; i < 1050 * quality; i++) {
    const [u, phase, size, seed] = dustField[i]
    const a = phase + t * (0.086 + 0.15 * u)
    const r = 1 + (u - 0.48) * (i % 4 ? 0.12 : 0.56) + 0.037 * sin(3 * a + t * 0.3)
    const x = width * r * cos(a),
      y = width * 0.53 * r * sin(a)
    const pulse = 0.59 + 0.4 * sin(seed + t * 1.64)
    ctx.globalAlpha = pulse * light * (0.68 + 0.31 * sin(a * 2))
    ctx.fillStyle = i % 3 ? '#fbb5e7' : '#aceeff'
    ctx.fillRect(x, y, size, size)
    if (i % 23 === 0) {
      halo(x, y, 10, 10, i % 2 ? blush : ice)
      spark(x, y, 2.2 + 4 * pulse)
    }
  }
  ctx.restore()
}
function paintSnow() {
  snow.clearRect(0, 0, W, H)
  const g = snow.createLinearGradient(0, 0, W * 0.42, H)
  for (const [u, col] of [
    [0, '#8298c5'],
    [0.3, '#cfdef8'],
    [0.55, '#f7f6ff'],
    [0.83, '#c3e9f1'],
    [1, '#86a6d3'],
  ])
    g.addColorStop(u, col)
  snow.fillStyle = g
  snow.fillRect(0, 0, W, H)
  for (let i = 0; i < 440; i++) {
    const r = 20 + random() * 130,
      x = random() * W,
      y = random() * H
    snow.globalAlpha = random() * 0.55
    snow.drawImage([white, white, white, ice, violet][i % 5], x - r, y - r, r * 2, r * 2)
  }
  // Frost crystals, with branching arms in two planes.
  for (let i = 0; i < (W * H) / 3350; i++) {
    snow.save()
    snow.translate(random() * W, random() * H)
    snow.rotate(random() * PI)
    const r = 4 + random() ** 3 * 39
    snow.globalAlpha = 0.24 + random() * 0.58
    snow.strokeStyle = i % 5 ? '#ffffff' : '#99bad9'
    snow.lineWidth = 0.55 + r * 0.033
    snow.lineCap = 'round'
    snow.beginPath()
    for (let j = 0; j < 6; j++) {
      snow.rotate(PI / 3)
      snow.moveTo(0, 0)
      snow.lineTo(0, r)
      for (const f of [0.32, 0.64])
        for (const sign of [-1, 1]) {
          snow.moveTo(0, r * f)
          snow.lineTo(sign * r * 0.18, r * (f + 0.2))
        }
    }
    snow.stroke()
    snow.restore()
  }
  for (let i = 0; i < (W * H) / 18; i++) {
    snow.globalAlpha = random() * 0.75
    circle(random() * W, random() * H, 0.25 + random() ** 6 * 2.6, i % 6 ? '#ffffff' : '#729acb', snow)
  }
  snow.globalAlpha = 1
}
function erase(x, y, r) {
  // Push granules into the rim; source-atop never repaints previously cleared glass.
  snow.save()
  snow.globalCompositeOperation = 'source-atop'
  for (let j = 0; j < 34; j++) {
    const a = random() * tau,
      d = r * (0.88 + random() * 0.15)
    circle(x + d * cos(a), y + d * sin(a), random() * 3 + 0.7, j % 4 ? '#ffffffda' : '#85a9d676', snow)
  }
  snow.globalCompositeOperation = 'destination-out'
  const g = snow.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, 'black')
  g.addColorStop(0.84, 'black')
  g.addColorStop(0.93, '#0007')
  g.addColorStop(1, 'transparent')
  snow.fillStyle = g
  snow.fillRect(x - r, y - r, 2 * r, 2 * r)
  for (let j = 0; j < 23; j++) {
    const a = random() * tau,
      d = r * (0.84 + random() * 0.11)
    circle(x + d * cos(a), y + d * sin(a), random() * 3 + 0.6, '#000b', snow)
  }
  snow.restore()
}
function burst(x, y, n, force, party = false) {
  for (let i = 0; i < n; i++) {
    bursts.push({
      x,
      y,
      dx: (random() - 0.5) * force * 1.46,
      dy: -random() * force,
      r: random() * 3 + 1,
      life: 1,
      col: party ? ['#fff6c4', '#e4a8c4', '#ffdb95', '#84fff7', 'white'][i % 5] : 'white',
      party,
    })
  }
}
// Share a small, softly lit ice crystal between the canvas and the 3D tree.
const crystal = (() => {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const c = tile.getContext('2d')
  c.translate(64, 64)
  c.drawImage(white, -64, -64, 128, 128)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.lineWidth = 5
  c.shadowColor = '#9ce5ff'
  c.shadowBlur = 7
  c.strokeStyle = '#f1fbff'
  c.beginPath()
  for (let i = 0; i < 6; i++) {
    c.moveTo(0, 0)
    c.lineTo(0, 53)
    for (const side of [-1, 1]) {
      c.moveTo(0, 29)
      c.lineTo(side * 12, 41)
      c.moveTo(0, 13)
      c.lineTo(side * 10, 19)
    }
    c.rotate(PI / 3)
  }
  c.stroke()
  return tile
})()
function snowfall(t) {
  const strength = ease((elapsed - 0.12) / 1.5) * (1 - ease((elapsed - 10.1) / 1.4))
  if (!strength) return
  const scale = Math.min(1.4, Math.max(0.8, Math.min(W, H) / 400))
  // Sparse, slow foreground crystals. Keep the brightest ones off the crown.
  const count = Math.min(flakes.length, stream ? 14 : Math.round(25 * scale))
  for (let i = 0; i < count; i++) {
    const [u, v, r, a] = flakes[i]
    const y = ((v * (H + 70) + t * (33 + 32 * r) * scale) % (H + 70)) - 35
    const x = ((u * (W + 88) + t * 9 + sin(a + t * 0.83) * (13 + 15 * r)) % (W + 88)) - 44
    const edge = ease(Math.abs(x / W - 0.5) * 3)
    const size = (6.6 + 8 * r) * scale
    ctx.globalAlpha =
      strength * (0.49 + 0.31 * edge) * (0.82 + 0.18 * cos(a + t * 1.4)) * ease(y / 70) * ease((H - y) / 110)
    if (i % 4 === 3) halo(x, y, size * 1.6, size * 1.6, white)
    else {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(a + t * (0.3 + r * 0.55) * (i % 2 ? 1 : -1))
      ctx.drawImage(crystal, -size, -size, size * 2, size * 2)
      ctx.restore()
    }
  }
}
function weather(t, dt) {
  ctx.save()
  if (stage !== 'wipe') meteor(t)
  for (const [u, v, r, a] of flakes) {
    let x = ((u * W + sin(t * 0.65 + a) * 18 + t * (3 + r * 6)) % (W + 40)) - 20,
      y = ((v * H + t * (6 + r * 22)) % (H + 30)) - 15
    ctx.globalAlpha = (0.58 + 0.32 * sin(a + t)) * (stream && stage !== 'wipe' ? 0.62 : 1)
    if (r > 0.94) halo(x, y, 12, 12, white)
    else if (r > 0.9) spark(x, y, 4.8, 'white')
    else circle(x, y, r * 1.89 + 0.46, 'white')
  }
  if (stage === 'show') snowfall(t)
  for (const b of bursts) {
    b.x += b.dx * dt
    b.y += b.dy * dt
    b.dy += dt * 480
    b.life -= dt * (b.party ? 0.64 : 1.95)
    ctx.globalAlpha = clamp(b.life * 1.8)
    if (b.party) {
      ctx.save()
      ctx.translate(b.x, b.y)
      ctx.rotate(b.life * 14 + b.dx)
      ctx.fillStyle = b.col
      ctx.fillRect(-b.r, -1, b.r * 2.6, 3.1)
      ctx.restore()
    } else circle(b.x, b.y, b.r, b.col)
  }
  bursts = bursts.filter((b) => b.life > 0).slice(-330)
  ctx.restore()
}
// Each branch has its own inclination, azimuth and fine sprays of needles.
// Store cylindrical coordinates so the entire crown can turn under a finger.
const amber = glowSprite('255,179,141'),
  blue = glowSprite('69,139,238')
const grains = ['#e6ffff', '#788eed', '#ee84c6', '#57dcca', '#ffeabd', '#ffa3d7', '#c6a5ff']
function buildCrown() {
  const pts = []
  let seed = 409
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const scatter = () => rand() + rand() + rand() - 1.5
  function add(r, y, a, k, size, kind = 0) {
    pts.push({
      r,
      y,
      a,
      k,
      size,
      kind,
      phase: rand() * tau,
      sourceX: rand() - 0.5,
      sourceY: rand(),
      speed: 0.8 + rand() * 1.8,
    })
  }
  for (let level = 0; level < 14; level++) {
    const scale = (level + 1) / 14
    const branches = 7 + Math.floor(scale * 12)
    for (let arm = 0; arm < branches; arm++) {
      const angle = (arm / branches) * tau + 1.57 * level + scatter() * 0.14
      const breadth = (0.91 + scatter() * 0.12) * Math.pow(scale, 0.96)
      const height = scale * 0.944 + 0.023 + scatter() * 0.024
      const slope = 0.043 + scale * (0.05 + rand() * 0.06)
      const turn = scatter() * 0.39
      for (let n = 0; n < 17 + scale * 30; n++) {
        const u = Math.sqrt(rand()),
          side = scatter()
        const r = breadth * (0.12 + 0.92 * u) + scatter() * 0.026
        const y =
          height -
          slope * (1 - u ** 1.85) -
          Math.max(0, u - 0.89) * 0.46 * scale +
          (0.009 + 0.011 * scale) * scatter() -
          Math.abs(side) * 0.016
        const k = rand() < 0.055 ? 4 : rand() < 0.12 ? 0 : rand() < 0.28 ? 3 : rand() < 0.42 ? 2 : 1
        add(r, y, angle + turn * u + side * (0.105 + 0.19 * (1 - u)), k, 0.44 + rand() ** 3 * 1.49)
      }
      add(breadth, height - 0.038 * scale, angle + turn, rand() > 0.58 ? 4 : 0, 1.25 + rand() * 1.7, 1)
    }
  }
  // Tiny lights scattered between the branches and the outer halo.
  for (let i = 0; i < 1350; i++) {
    const y = rand() ** 0.65
    add(
      (0.55 + rand() * 0.61) * y + 0.035 * rand(),
      y,
      rand() * tau,
      [0, 3, 4, 5, 6][i % 5],
      0.57 + rand() ** 3 * 1.95,
      i % 10 === 0 ? 1 : 0,
    )
  }
  for (let i = 0; i < 610; i++) {
    let y = rand()
    add((y + 0.42) * (0.54 + rand() * 0.74), y, rand() * tau, i % 2 ? 1 : 4, 0.5 + rand() ** 3 * 1.6, 2)
  }
  for (let n = pts.length - 1; n > 0; n--) {
    let k = Math.floor(rand() * (n + 1))
    ;[pts[n], pts[k]] = [pts[k], pts[n]]
  }
  return pts
}
const crown = buildCrown()
const tinsel = Array.from({ length: 3900 }, (_, i) => ({
  u: random(),
  off: (random() + random() + random() - 1.5) * (i % 4 ? 0.009 : 0.039),
  width: (random() - 0.5) * 0.09,
  sz: 0.41 + random() ** 3 * 1.91,
  p: random() * tau,
}))
function sprites(prefix, n) {
  return Array.from({ length: n }, (_, i) => {
    const img = new Image()
    img.src = assetURL('assets/' + prefix + i + '.webp')
    return img
  })
}
function assetURL(file) {
  return window.embedded?.[file] || file
}
const boughs = sprites('bough', 3),
  parcels = sprites('parcel', 3)
function northStar(x, y, s, t) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  const r = 22 + sin(t * 1.8) * 1.1
  const alpha = ctx.globalAlpha
  ctx.globalAlpha = alpha * 0.74
  halo(0, 0, 91, 81, blush)
  for (let i = 0; i < 17; i++) {
    const upward = Math.max(0, -sin(((i + 1) * tau) / 17))
    const len = (31 + 18 * (1 + sin(i * 49 + t * 0.49)) * 0.5) * (1 - 0.44 * upward ** 3)
    ctx.rotate(tau / 17)
    ctx.globalAlpha = alpha * (0.35 + 0.18 * sin(i * 3.4 + t))
    stroke(
      [
        [9, 1],
        [len * 0.63, 1.8 * cos(i)],
        [len, 0],
      ],
      ['#fd93d4', '#ffd487', '#88dbde'][i % 3],
      1.6 + (i % 3),
    )
  }
  ctx.globalAlpha = alpha
  halo(0, 0, 40, 40, amber)
  ctx.globalCompositeOperation = 'source-over'
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = (i * PI) / 5 + 0.07 * sin(t * 0.74),
      d = i % 2 ? r * 0.48 : r
    return [sin(a) * d, -cos(a) * d]
  })
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = ['#ffdfad', '#ffe2eb', '#fff9ed', '#ffb7b0', '#ffead1'][i % 5]
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(...pts[i])
    ctx.lineTo(...pts[(i + 1) % 10])
    ctx.fill()
  }
  stroke([...pts, pts[0]], '#fff4cf', 1.15)
  halo(0, 0, 21, 21, white)
  ctx.restore()
}
function firLayers(cx, top, w, h, rot, t, f) {
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  for (let n = 0; n < 8; n++) {
    const v = (n + 1) / 8
    for (let i = 0; i < 19; i++) {
      const a = rot + i * 2.4 + n * 1.87,
        z = sin(a)
      const x = w * (0.064 + v) * cos(a)
      const y = top + h * (v * 0.86 - 0.014 + 0.062 * z * v + 0.019 * cos(i * 27))
      const sprite = boughs[i % 3 === 0 ? 2 : (n + i) % 2]
      if (!sprite.naturalWidth) continue
      ctx.save()
      ctx.translate(cx, y)
      ctx.globalAlpha = f * (0.55 + 0.19 * z)
      ctx.rotate(Math.atan2(h * (0.043 + 0.017 * z) * Math.sign(x), Math.abs(x) + 4))
      ctx.scale(x < 0 ? -1 : 1, 1)
      ctx.drawImage(sprite, -0.017 * h, -h * 0.051, Math.abs(x) * 1.12, h * (0.125 + v * 0.012))
      ctx.restore()
    }
  }
  ctx.restore()
}
// Fixed branch positions keep the same gifts in place as the tree turns.
// Height from tip, azimuth, reach, size, wrapping, resting tilt.
const hangingGifts = [
  [0.235, 2.42, 0.265, 21, 0, -0.15],
  [0.317, 5.35, 0.36, 24, 2, 0.09],
  [0.399, 0.61, 0.445, 27, 1, 0.14],
  [0.487, 3.62, 0.48, 23, 0, -0.07],
  [0.553, 2.08, 0.603, 26, 2, -0.12],
  [0.614, 5.74, 0.63, 29, 1, 0.16],
  [0.686, 4.17, 0.752, 26, 2, -0.1],
  [0.731, 0.94, 0.735, 32, 0, 0.1],
  [0.807, 2.73, 0.862, 30, 1, -0.19],
  [0.868, 5.12, 0.889, 33, 0, 0.06],
  [0.912, 0.03, 0.95, 26, 2, -0.08],
]
function decorations(cx, top, w, h, rot, t, s, f) {
  ctx.save()
  for (let i = 0; i < 84; i++) {
    const a = i * 2.4 + rot,
      v = Math.sqrt((i + 6) / 90),
      z = sin(a)
    if (z < -0.16) continue
    const x = cx + cos(a) * w * v * 0.95,
      y = top + h * (0.94 * v + 0.038 * z * v)
    const drop = (0.042 + 0.074 * (1 + cos(i * 12)) * 0.5) * h
    ctx.globalAlpha = f * (0.29 + 0.19 * sin(i + t))
    const g = ctx.createLinearGradient(x, y, x, y + drop)
    g.addColorStop(0, '#d5faff')
    g.addColorStop(1, '#ffabdf00')
    stroke(
      [
        [x, y],
        [x, y + drop],
      ],
      g,
      0.7 * s,
    )
    const b = y + drop * (0.5 + 0.5 * sin(i * 15 + t * 0.48))
    circle(x, b, s * 0.72, '#ffbcdd')
    ctx.globalAlpha = f * (0.73 + 0.26 * sin(i * 12 + t * 1.6))
    halo(x, y, 14 * s, 14 * s, i % 3 ? blush : ice)
    circle(x, y, s * (1.79 + sin(i * 29)), '#ffeac3')
  }
  ctx.globalCompositeOperation = 'source-over'
  // Gift boxes turn with their respective branches. Back-facing boxes disappear into the needles.
  for (let j = 0; j < hangingGifts.length; j++) {
    const [v, angle, reach, width, wrap, tilt] = hangingGifts[j]
    const a = rot + angle
    const z = sin(a),
      img = parcels[wrap]
    if (z < -0.14 || !img.naturalWidth) continue
    const x = cx + cos(a) * w * reach,
      y = top + h * (v + z * reach * 0.045)
    const size = (h / 376) * width * (0.93 + z * 0.1)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(tilt + 0.064 * sin(j * 2.7 + t * (1.1 + 0.04 * j)))
    ctx.globalAlpha = f * ease((z + 0.14) / 0.47)
    halo(0, 0, size * 0.94, size * 0.94, blush)
    ctx.drawImage(img, -size * 0.5, -size * 0.56, size, size)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha *= 0.42 + 0.42 * cos(t * 2.1 + j)
    halo(0, -size * 0.15, size * 0.44, size * 0.41, blush)
    spark(size * 0.31, -size * 0.16, size * 0.19, '#fff7f0')
    ctx.restore()
  }
  ctx.restore()
}
// Twin orbiting streams. The back of each arc is faintly visible through the branches.
const blush = glowSprite('252,113,192')
function garland(cx, y, w, h, t, rot, s, f) {
  for (let k = 0; k < 3; k++) {
    let prev
    for (let i = 0; i <= 285; i++) {
      const v = i / 285,
        a = rot - v * tau * 3.46 + 0.1 * k,
        r = v * 1.08 + 0.036
      const pt = [cx + cos(a) * w * r, y + h * (0.02 + 0.917 * v + 0.048 * r * sin(a) + 0.004 * k)]
      if (prev && sin(a) > -0.29) {
        ctx.globalAlpha = f * (0.35 + 0.34 * sin(a))
        stroke([prev, pt], k === 0 ? '#fff0dc' : '#fa9bd7', s * (k === 0 ? 1.6 : 0.63))
      }
      prev = pt
    }
  }
  for (let i = 0; i < tinsel.length * quality; i++) {
    const { u, off, width, sz, p } = tinsel[i]
    const pink = i % 2
    const v = (u + t * 0.006) % 1
    const a = v * tau * 3.36 + rot + (pink ? PI : 0) + 0.24 * sin(v * 9)
    const r = (0.046 + v * 1.033) * (1 + width)
    const z = sin(a)
    const x = cx + w * r * cos(a),
      b = y + h * (0.028 + v * 0.933 + 0.044 * r * z + off)
    const shine = 0.74 + 0.26 * sin(p + t * 2)
    ctx.globalAlpha = f * (0.34 + 0.27 * z) * shine
    if (i % 5 === 0) halo(x, b, s * sz * 3.7, s * sz * 3.7, pink ? blush : ice)
    ctx.fillStyle = pink ? '#ff8ecb' : '#95eada'
    const d = s * sz * (1.03 + 0.2 * z)
    ctx.fillRect(x - d * 0.5, b - d * 0.5, d, d)
    if (i % 41 === 0) spark(x, b, 5.6 * s * shine, pink ? '#fff0fb' : '#ecffff')
  }
}
const dustField = Array.from({ length: 5800 }, () => [
  random() ** 0.7,
  random() * tau,
  0.47 + random() ** 4 * 1.55,
  random() * tau,
])
function lake(t, x, y, w, h, s, f) {
  ctx.globalAlpha = 0.47 * f
  halo(x, y + w * 0.11, w * 1.55, h * 0.165, blush)
  halo(x, y + w * 0.13, w * 1.04, h * 0.058, ice)
  ctx.globalAlpha = f * 0.38
  halo(x, y + h * 0.089, w * 2.15, h * 0.23, blue)
  const reach = Math.min(W * 0.81, w * 3.3)
  // Short arcs break up the reflection like strokes of chalk on the lake.
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1
    const px = x + side * w * [1.03, 1.09, 0.72, 0.91, 1.55, 1.62][i]
    const py = y + h * [0.031, 0.101, 0.096, 0.014, 0.178, 0.23][i]
    for (let k = 0; k < 3; k++) {
      const phase = (t * 0.22 + i * 0.14 + k / 3) % 1
      const r = w * (0.06 + phase * 0.24)
      ctx.globalAlpha = f * 0.63 * sin(PI * phase)
      ctx.strokeStyle = i % 3 ? '#faafe2' : '#91ece4'
      ctx.lineWidth = s * (2.3 - phase)
      ctx.beginPath()
      ctx.ellipse(px, py, r, r * 0.175, 0.04 * cos(i), k + side, k + side + 4.65)
      ctx.stroke()
    }
  }
  for (let j = 0; j < dustField.length * quality * 0.52; j++) {
    const [u, p, size, phase] = dustField[j]
    const a = p + t * (0.06 + 0.09 * (1 - u))
    const r = w * 0.49 + reach * u
    const xx = x + r * cos(a),
      yy = y + h * 0.07 + sin(a) * r * 0.147 + sin(phase + t * 0.48) * s * 8
    const opacity = 0.48 + 0.39 * cos(t * 1.34 + phase * 47)
    ctx.globalAlpha = f * opacity * (1 - u * 0.47) * 0.75
    ctx.fillStyle = j % 4 ? '#e790d6' : '#a6f6de'
    const d = s * size
    ctx.fillRect(xx, yy, 1.25 * d, d)
    if (j % 68 === 0) halo(xx, yy, 6 * s, 5 * s, amber)
  }
}
// Draw the reflected points at the same azimuth and phase as the tree.
function reflection(t, x, y, w, h, s, f, rot) {
  for (let j = 0; j < crown.length * quality; j += 3) {
    const q = crown[j],
      a = rot + q.a
    const d = 1 - q.y - 0.04 * q.r * sin(a)
    const xx = x + w * q.r * cos(a) + sin(d * 138 + t) * s * 2
    const yy = y + h * (0.075 + 0.94 * d)
    const sz = s * q.size
    ctx.globalAlpha = f * clamp(0.57 - d * 1.03) * (0.67 + 0.33 * sin(q.phase + t * q.speed))
    ctx.fillStyle = grains[q.k]
    ctx.fillRect(xx, yy, sz * (2 + sin(t + q.phase)), sz)
    if (q.kind === 1) halo(xx, yy, sz * 6, sz * 5, q.k === 4 ? blush : ice)
  }
}
function tree(t, form, away, home) {
  const h = Math.min(H * (home ? (W / H > 1.24 ? 0.539 : 0.449) : 0.53), W * 1.09) * (1 - away * 0.35)
  const w = Math.min(h * 0.381, W * 0.341),
    cx = W * 0.5
  const foot = H * (home ? (W / H > 1.24 ? 0.69 : 0.659) : 0.681) - H * 0.055 * away
  const top = foot - h,
    rot = t * 0.164 + spin,
    s = Math.max(0.59, h / 376),
    f = ease(form)
  ctx.save()
  if (!home && elapsed < 6.4) {
    ctx.globalAlpha = 0.82 * f * (1 - ease((elapsed - 5.9) / 0.5))
    halo(cx, top + h * 0.72, w * 1.65, h * 0.67, dark)
  }
  ctx.globalCompositeOperation = 'lighter'
  if (!stream) {
    lake(t, cx, foot, w, h, s, f)
    reflection(t, cx, foot, w, h, s, f, rot)
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = f * 0.65
    halo(cx, top + h * 0.59, w * 1.35, h * 0.58, dark)
    ctx.restore()
  }
  firLayers(cx, top, w, h, rot, t, ease((form - 0.48) / 0.52))
  ctx.globalAlpha = 0.25 * f
  halo(cx, top + h * 0.63, w * 1.48, h * 0.68, blue)
  for (let i = 0; i < crown.length * quality; i++) {
    const p = crown[i],
      phase = p.phase + t * p.speed,
      a = rot + p.a + (p.kind === 2 ? t * 0.077 : 0)
    const z = sin(a),
      osc = sin(phase),
      g = form === 1 ? 1 : ease(form * 1.54 - p.speed * 0.2)
    const x =
      cx +
      w * p.r * cos(a) * g +
      (1 - g) * (p.sourceX * W + sin(g * tau + p.phase) * w * 0.36) +
      s * osc * 0.82
    const y =
      (top + h * (p.y + 0.043 * z * p.r)) * g +
      (1 - g) * H * p.sourceY +
      cos(phase) * s * (p.kind === 2 ? 6 : 0.65)
    const flicker = 0.68 + 0.32 * osc
    const d = s * p.size * (1.11 + z * 0.23)
    ctx.globalAlpha = clamp((0.46 + 0.28 * z) * flicker * (p.kind === 1 ? 1.12 : 0.7) + 0.12 * (1 - g))
    if (p.kind === 1 || i % 19 === 0) {
      const radius = d * (p.kind === 1 ? 4.9 : 3.6)
      halo(x, y, radius, radius, p.k >= 4 ? blush : p.k === 1 ? violet : ice)
    }
    ctx.fillStyle = g < 0.6 ? '#d2deff' : grains[p.k]
    if (d > 2.3) circle(x, y, d * 0.49, ctx.fillStyle)
    else ctx.fillRect(x - d / 2, y - d / 2, d, d)
    if (i % 81 === 0 && p.kind !== 2 && z > -0.42) {
      const R = s * (2.4 + 1.6 * p.size)
      ctx.globalAlpha = g * (0.6 + 0.38 * osc)
      halo(x, y, R * 2.7, R * 2.7, i % 2 ? blush : ice)
      ctx.beginPath()
      ctx.arc(x, y, R * 0.76, 0, tau)
      ctx.lineWidth = 0.87 * s
      ctx.strokeStyle = i % 2 ? '#ffd8f4' : '#dbfaff'
      ctx.stroke()
      circle(x, y, R * 0.48, '#fff9ff')
    }
    if (p.kind === 1 && p.size > 2.43 && osc > 0.25)
      spark(x, y, d * 2.65 * osc, p.k === 4 ? '#fff1cd' : '#f6ffff')
  }
  garland(cx, top, w, h, t, rot * 1.16, s, ease((form - 0.47) / 0.53))
  decorations(cx, top, w, h, rot, t, s, ease((form - 0.67) / 0.33))
  ctx.globalAlpha = ease((form - 0.65) / 0.35)
  northStar(cx, top - 1 * s, s, t)
  ctx.restore()
}
function meteor(t) {
  const cycle = (t + 8.23) % 9.7,
    u = cycle / 1.42
  if (u >= 1) return
  const mirror = Math.floor((t + 8.23) / 9.7) % 2 ? -1 : 1
  let x = W * (0.5 + mirror * 0.49) - mirror * u * Math.min(W * 0.34, H * 0.45),
    y = H * (0.065 + 0.24 * u)
  const x2 = x + mirror * Math.min(W * 0.26, H * 0.27),
    y2 = y - H * 0.132
  ctx.save()
  ctx.globalAlpha = 0.74 * sin(PI * u)
  const g = ctx.createLinearGradient(x, y, x2, y2)
  g.addColorStop(0, '#fff9eb')
  g.addColorStop(0.18, '#c4dbffc9')
  g.addColorStop(1, '#6293ff00')
  stroke(
    [
      [x, y],
      [x2, y2],
    ],
    g,
    1.05,
  )
  halo(x, y, 11, 11, ice)
  spark(x, y, 3, '#fff')
  ctx.restore()
}
function gift(x, y, w, c, open) {
  const [body, side, lid, ribbon] = [
    ['#804776', '#482956', '#ed91be', '#ffe4cd'],
    ['#5478a2', '#293361', '#9de5e9', '#d4f8ff'],
    ['#735394', '#472e69', '#d5a9e5', '#ffe2eb'],
  ][c]
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w / 50, w / 50)
  const wrapping = ctx.createLinearGradient(-20, -34, 8, 0)
  wrapping.addColorStop(0, lid)
  wrapping.addColorStop(0.42, body)
  wrapping.addColorStop(1, side)
  ctx.fillStyle = wrapping
  ctx.fillRect(-24, -34, 48, 34)
  ctx.fillStyle = '#ffeba948'
  for (let i = -21; i < 10; i += 7) for (let j = -26; j < -3; j += 7) ctx.fillRect(i, j, 1.25, 1.25)
  ctx.fillStyle = side
  ctx.fillRect(11, -34, 13, 34)
  ctx.fillRect(-24, -34, 48, 5)
  ctx.fillStyle = ribbon
  ctx.fillRect(-10, -34, 8, 34)
  ctx.strokeStyle = '#ecc786'
  ctx.lineWidth = 1.4
  ctx.strokeRect(-24, -34, 48, 34)
  ctx.translate(-25, -34)
  ctx.rotate(-open * 2.26)
  ctx.translate(0, -sin(open * PI) * 21)
  ctx.fillStyle = lid
  ctx.fillRect(-1, -7, 52, 9)
  ctx.fillStyle = ribbon
  ctx.fillRect(14, -7, 10, 9)
  stroke(
    [
      [0, -7],
      [49, -7],
    ],
    '#ffeb9fa8',
    1.5,
  )
  path('M19 -7C-8 -8 5 -30 19 -7C38 -30 46 -10 19 -7Z', null, ribbon, 3.6)
  circle(19, -9, 4, ribbon)
  ctx.restore()
}
// The constellation's joints pivot independently during the gallop.
function deer(t, run) {
  const phase = t * PI * 5,
    breath = sin(t * 2.3)
  const goldLine = '#ffcee6',
    mid = '#b591ce',
    wash = '#36295cc9'
  ctx.save()
  ctx.translate(0, -6 * run * Math.abs(sin(phase)) + breath)
  function limb(x, isFront, far) {
    const a = phase + (far ? 0.87 : 0) + (isFront ? 0 : PI)
    const lift = (1 - cos(a)) * 6.8 * run
    const knee = x + (isFront ? -4 : 9) + sin(a) * 12 * run + (far ? -4 : 3)
    const heel = knee + (isFront ? 6 : -16) + sin(a - 0.95) * run * 11
    const toe = heel + (isFront ? 1 : 6)
    const chain = [
      [x, -48],
      [knee, -27 - lift * 0.54],
      [heel, -10 - lift],
      [toe, -2 - lift],
    ]
    stroke(chain, far ? mid : '#fd9ace', far ? 2.1 : 3)
    stroke(chain, goldLine, 0.9)
    stroke(
      [
        [toe, -2 - lift],
        [toe + 3, -1.6 - lift],
      ],
      goldLine,
      2,
    )
    circle(knee, -27 - lift * 0.54, 1.8, goldLine)
    halo(toe, -3 - lift, 9, 8, amber)
  }
  limb(-21, false, true)
  limb(19, true, true)
  limb(-24, false, false)
  limb(21, true, false)
  path(
    'M-31 -56Q-44 -56 -47 -69Q-36 -61 -27 -63Q-21 -69 -3 -65C19 -60 23 -70 32 -92L45 -87C38 -70 43 -45 23 -39Q10 -37 -3 -43C-19 -48 -25 -29 -31 -39Q-42 -48 -31 -56Z',
    wash,
    goldLine,
    1.6,
  )
  path(
    'M-30 -40Q-18 -55 -2 -48Q26 -35 37 -76M-28 -60L-10 -50L12 -61L20 -43L34 -65L15 -58L-9 -63L-23 -49L-30 -60',
    null,
    '#fa8fd37a',
    0.9,
  )
  for (let j = 0; j < 145; j++) {
    const x = sin(111 * j) * 32,
      y = -54 + cos(j * 34) * 9
    circle(x, y, 0.25 + 0.4 * (1 + sin(j + t * 1.75)), j % 4 ? goldLine : '#fff9da')
  }
  for (const [x, y] of [
    [-27, -58],
    [-10, -50],
    [12, -61],
    [20, -43],
    [34, -66],
    [2, -52],
  ]) {
    halo(x, y, 10, 10, amber)
    spark(x, y, 3.2 + sin(t * 3 + x))
  }
  ctx.translate(37, -88)
  ctx.rotate(
    -0.1 +
      0.1 * breath +
      0.098 * run * sin(phase) +
      0.25 * Math.max(0, 1 - (t - shake)) * sin((t - shake) * 19),
  )
  for (const a of [-1, 1]) {
    ctx.save()
    ctx.translate(a * 6, -11)
    ctx.rotate(a * 0.22)
    path(
      'M0 4Q-10 -4 -12 -19Q-15 -28 -9 -40M-12 -19Q-29 -25 -30 -36M-13 -25Q-4 -27 -4 -37M-8 -7Q-20 -9 -24 -17M-24 -25L-24 -33',
      null,
      goldLine,
      1.65,
    )
    for (let [x, y] of [
      [-30, -36],
      [-9, -40],
      [-24, -17],
      [-4, -37],
    ]) {
      halo(x, y, 11, 12, amber)
      spark(x, y, 3.6 + sin(x * 3 + t * 2))
    }
    ctx.restore()
  }
  path(
    'M-6 1Q-11 -5 -8 -11Q-19 -11 -25 -23Q-11 -22 -4 -16Q9 -23 17 -10L28 -2L25 4Q15 5 8 3L4 9',
    '#40345e',
    goldLine,
    1.5,
  )
  circle(11, -8, 1.7, '#ffffda')
  circle(27, -1, 2.4, '#fff6cc')
  halo(27, -1, 14, 14, amber)
  path('M-11 3Q-4 12 6 11', null, goldLine, 1.8)
  halo(5, 13, 15, 16, amber)
  circle(5, 13, 3, goldLine)
  ctx.restore()
}
function sleigh(t, run, open) {
  ctx.save()
  ctx.translate(0, -3 + sin(t * PI * 10) * run * 1.6)
  stroke(
    [
      [-45, -18],
      [-49, 0],
      [31, 0],
      [31, -16],
    ],
    '#ba76b7',
    5,
  )
  path('M-74 0H48Q72 -2 67 -15Q65 -21 59 -16', null, '#ffaadd', 5)
  path('M-74 -2H48Q72 -4 67 -15', null, '#fff9d8', 2)
  gift(-36, -34, 38, 2, 0)
  gift(39, -30, 35, 1, 0)
  gift(2, -28, 64, 0, open)
  if (open) {
    ctx.globalAlpha *= open
    halo(5, -72, 89, 90)
    halo(5, -72, 40, 47, white)
  }
  path('M-77 -66Q-58 -64 -46 -40Q0 -29 59 -43Q56 -9 20 -10H-50Q-62 -52 -77 -66', '#262049', '#ffd7ee', 4)
  path('M-60 -45Q-32 -21 53 -37Q-11 -13 -52 -30Z', '#8751a2')
  for (let x of [-32, -4, 24]) spark(x, -24, x === -4 ? 10 : 5)
  ctx.restore()
}
function parade(t, dt, away, front, opening) {
  const elapsed = t - 3.2
  if (elapsed < 0 || front !== elapsed >= 3.2) return
  const route = clamp(elapsed / 3.2),
    near = ease((elapsed - 3.2) / 3.2)
  const dir = front ? -1 : 1,
    run = 1 - ease((elapsed - 5.65) / 0.75)
  const unit = Math.min(W / 365, H / 702) * (0.61 + 0.49 * near) * (1 - away * 0.19)
  const y =
    H *
    (front
      ? 0.67 +
        0.128 * near +
        0.028 * sin(near * PI) +
        away * (0.061 - (stage === 'open' ? ease(openTime / 0.55) * 0.063 : 0))
      : 0.67 - 0.086 * sin(route * PI))
  const x = front
    ? (W + 220 * unit) * (1 - near) + near * (W * 0.5 + unit * 74)
    : -250 * unit + (W + 495 * unit) * route
  if (x < -260 * unit || x > W + 260 * unit) return
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(dir * unit, unit)
  halo(0, 0, 127, 20, dark)
  halo(0, 0, 112, 8, amber)
  for (let j = 0; j < 110; j++) {
    const x = -72 + sin(t * 0.45 + j * 91) * 76,
      y = sin(j * 90 + t * 1.23) * 12
    circle(x, y, 0.4 + 0.45 * (1 + sin(j + t)), j % 3 ? '#fff1ce' : '#b1d4ff')
  }
  halo(147, 0, 73, 7, amber)
  path('M39 -42Q84 -27 160 -56M42 -31Q98 -15 161 -56', null, '#a5efed', 2.5)
  sleigh(t, run, opening)
  ctx.translate(144, 0)
  deer(t, run)
  ctx.restore()
  if (run > 0 && random() < dt * 25) burst(x + dir * 140 * unit, y, 2, 68)
}
