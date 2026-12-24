// Preserve a little view-dependent parallax while keeping the paper readable.
let xrActive = false
const floating = (() => {
  let lastTime = 0,
    x = 0,
    y = 0,
    width = 0,
    turn = 0
  function clear() {
    for (const el of [cards, book]) {
      el.style.transform = ''
      el.style.visibility = ''
      el.style.removeProperty('--depth')
    }
    turn = lastTime = 0
  }
  function update(matrix, span, t) {
    const el = stage === 'fan' ? cards : book
    const w = el.offsetWidth
    if (!w) return
    // Keep the cards within thumb reach. Position uses a soft limit independent of
    // distance to the tree. Depth and angle still drive the two paper layers.
    const d = Math.max(0.1, matrix[15])
    const dx = matrix[12] / d,
      dy = -matrix[13] / d
    const sx = Math.tanh(dx * 1.3),
      sy = Math.tanh(dy * 1.2)
    const inBook = stage === 'open'
    const maxWidth = Math.min(W * (inBook ? 0.83 : 0.875), H * (inBook ? 0.47 : 0.68))
    const projected = (Math.abs(matrix[0]) * span * W) / (2 * d)
    const desired = maxWidth * (0.965 + 0.035 * Math.tanh(projected / maxWidth - 1))
    const targetX = W * (0.5 + 0.046 * sx)
    const targetY = H * ((inBook ? 0.49 : 0.51) + sy * (inBook ? 0.028 : 0.045)) + 2.3 * sin(t * 1.55)
    const targetTurn = 0.21 * sx + 0.14 * Math.tanh(-matrix[3]) + 0.042 * sin(t * 0.85)
    const step = lastTime ? 1 - Math.exp(-Math.min(0.12, Math.max(0, t - lastTime)) * 10) : 1
    lastTime = t
    x += (targetX - x) * step
    y += (targetY - y) * step
    width += (desired - width) * step
    turn += (targetTurn - turn) * step
    const tilt = -sy * 0.14 + 0.025 * cos(t)
    el.style.transform =
      'translate3d(' +
      (x - W * 0.5) +
      'px,' +
      (y - H * 0.5) +
      'px,0) perspective(' +
      Math.max(640, w * 2.4) +
      'px) rotateY(' +
      turn +
      'rad) rotateX(' +
      tilt +
      'rad) scale(' +
      width / w +
      ')'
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
