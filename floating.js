// Convert a world-space card frame into CSS homogeneous coordinates. Buttons retain
// native hit testing and keyboard access while sharing the tree's camera projection.
let xrActive = false
const floating = (() => {
  let x = 0,
    y = 0,
    width = 0,
    turn = 0
  function clear() {
    for (const el of [cards, book]) {
      el.style.transform = ''
      el.style.visibility = ''
      el.style.removeProperty('--depth')
    }
    turn = 0
  }
  function update(matrix, span, t) {
    const el = stage === 'fan' ? cards : book
    const w = el.offsetWidth
    if (!w) return
    const unit = (span / w) * (stage === 'open' ? 0.94 : 1)
    const tilt = spatial.turn(0.085 * sin(t * 0.85) + turn * 0.19, 2, 0)
    const m = spatial.mul(matrix, spatial.mul(spatial.move(0, 0.022 * sin(t * 1.62), 0), tilt))
    const depth = m[15]
    const hidden = depth < 0.07
    el.style.visibility = hidden ? 'hidden' : ''
    if (hidden) return
    const out = []
    for (let i = 0; i < 4; i++) {
      const k = i * 4
      const scale = (i === 3 ? 1 : i === 1 ? -unit : unit) / depth
      out.push(m[k] * W * 0.5 * scale, -m[k + 1] * H * 0.5 * scale, i === 2 ? 1 : 0, m[k + 3] * scale)
    }
    x = W / 2 + out[12]
    y = H / 2 + out[13]
    width = Math.hypot(out[0], out[1]) * w
    turn = Math.max(-0.42, Math.min(0.42, -matrix[3] * 0.55 + (x / W - 0.5) * 0.3))
    el.style.transform = 'matrix3d(' + out.join(',') + ')'
    el.style.setProperty('--depth', w * 0.055 + 'px')
  }
  return {
    update,
    clear,
    get x() {
      return x
    },
    get y() {
      return y
    },
    get width() {
      return width
    },
    get turn() {
      return turn
    },
  }
})()
function cardUnder(p, last = -1) {
  const centers = Array.from(cards.children, (node) => {
    const b = node.getBoundingClientRect()
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height }
  })
  let best = Infinity,
    selected = -1
  centers.forEach((c, i) => {
    if (c.w < 2 || Math.abs(p.y - c.y) > c.h * 1.22) return
    const d = Math.abs(p.x - c.x) / c.w + (i === last ? -0.09 : 0)
    if (d < 0.62 && d < best) {
      best = d
      selected = i
    }
  })
  return selected
}
