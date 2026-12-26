// Optional physical anchor. One black square is 0.68 tree-model units.
// Only the cropped camera frame is sampled. No per-frame pixel data leaves this page.
const table = (() => {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  let detector,
    POS,
    enabled = false,
    pending = null,
    lastFrame = -1,
    next = 0,
    seen = -Infinity,
    model = null,
    hint = ''
  function status(text) {
    if (hint === text) return
    hint = text
    if (holding && enabled) palmGuide()
    if (stage === 'open') cardInstructions()
  }
  function stop() {
    pending = null
    $('marker').removeAttribute('aria-busy')
    enabled = false
    lastFrame = -1
    next = 0
    seen = -Infinity
    model = null
    hint = ''
    detector = null
    canvas.width = canvas.height = 1
    $('marker').setAttribute('aria-pressed', 'false')
  }
  async function start() {
    if ((!holding && stage !== 'open') || front || !stream) return
    const job = (pending = { stage, stream })
    $('marker').setAttribute('aria-busy', 'true')
    notify('正在加载桌面定位…', 3000)
    try {
      const lib = await import('./assets/aruco.mjs')
      if (pending !== job || job.stage !== stage || job.stream !== stream || (!holding && stage !== 'open'))
        return
      POS = lib.POS
      detector = new lib.AR.Detector()
      spatial.reset()
      enabled = true
      palmMode = false
      spin = 0
      $('marker').setAttribute('aria-pressed', 'true')
      $('motion').hidden = true
      status('将黑白定位图放平，对准完整方框')
      $('toast').hidden = true
    } catch {
      if (pending !== job) return
      stop()
      notify('定位组件未加载，仍可点按摆放')
    } finally {
      if (pending === job) {
        pending = null
        $('marker').removeAttribute('aria-busy')
      }
    }
  }
  $('marker').onclick = () => {
    if (pending) {
      stop()
      notify('已取消定位')
      return
    }
    if (enabled) {
      if (stage === 'open') {
        stop()
        spatial.centerCard()
        spatial.ready()
        cardInstructions()
        return
      }
      placeTree()
      spatial.ready()
      return
    }
    panel(
      '桌面定位',
      '<p>把<a href="assets/table.png" target="_blank" rel="noopener">这张定位图</a>打印出来，或用另一块屏幕显示，平放在桌上。</p><img class="target" src="assets/table.png" alt="桌面定位图"><p>用后置镜头斜向下拍，让黑框占画面宽度的三分之一，放在画面下半部。慢慢绕桌走动，保持四个角可见。</p>',
      [['开始定位', start], ['返回']],
    )
  }
  function solve(corners, focal) {
    const points = corners.map((p) => ({
      x: (p.x * W) / canvas.width - W * 0.5,
      y: H * 0.5 - (p.y * H) / canvas.height,
    }))
    const result = new POS.Posit(0.68, focal).pose(points)
    // ArUco returns two candidate plane normals. Prefer a tabletop facing up.
    let best = null,
      score = Infinity
    for (const name of ['best', 'alternative']) {
      const r = result[name + 'Rotation'],
        t = result[name + 'Translation']
      if (!r || !t || t[2] < 0.7 || t[2] > 24 || r[2][2] < 0.04 || r[1][2] > 0.06) continue
      const m = [
        r[0][0],
        r[1][0],
        -r[2][0],
        0,
        -r[0][2],
        -r[1][2],
        r[2][2],
        0,
        -r[0][1],
        -r[1][1],
        r[2][1],
        0,
        t[0],
        t[1],
        -t[2],
        1,
      ]
      if (!m.every(Number.isFinite)) continue
      // Refit the camera translation to all four corners. POSIT's raw origin
      // uses the first corner, which can make the tree rise as the marker turns.
      let sumX = 0,
        sumY = 0,
        n = 0,
        den = 0
      const corners3d = points.map(({ x, y }, i) => {
        const u = i === 0 || i === 3 ? -0.34 : 0.34,
          v = i < 2 ? -0.34 : 0.34
        const dz = -(u * m[2] + v * m[10])
        const sx = (u * m[0] + v * m[8]) * focal - x * dz
        const sy = (u * m[1] + v * m[9]) * focal - y * dz
        sumX += x
        sumY += y
        return { x, y, sx, sy }
      })
      for (const { x, y, sx, sy } of corners3d) {
        const dx = x - sumX / 4,
          dy = y - sumY / 4
        n += dx * sx + dy * sy
        den += dx * dx + dy * dy
      }
      const depth = n / den
      if (!(depth > 0.7 && depth < 24)) continue
      m[12] = corners3d.reduce((sum, p) => sum + p.x * depth - p.sx, 0) / (4 * focal)
      m[13] = corners3d.reduce((sum, p) => sum + p.y * depth - p.sy, 0) / (4 * focal)
      m[14] = -depth
      const change = model ? Math.hypot(m[4] - model[4], m[5] - model[5], m[6] - model[6]) : 0
      const error = result[name + 'Error'] + change * 2
      if (error < score) {
        score = error
        best = m
      }
    }
    return score < 12 ? best : null
  }
  function read(focal, now) {
    if (!enabled) return null
    if (now >= next && capture.stamp !== lastFrame && !modal.open) {
      lastFrame = capture.stamp
      next = now + 65
      const k = Math.min(1, 528 / Math.max(W, H))
      const w = Math.round(W * k),
        h = Math.round(H * k)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
      }
      const [vw, vh] = capture.layout()
      ctx.drawImage(capture.image, (W - vw) * k * 0.5, (H - vh) * k * 0.5, vw * k, vh * k)
      let frame
      try {
        const detected = detector.detect(ctx.getImageData(0, 0, w, h)).find((item) => item.id === 617)
        if (detected) frame = solve(detected.corners, focal)
      } catch {
        /* Ignore degenerate quadrilaterals. */
      }
      if (frame) {
        const old = model
        // Smoothing matrix components can squash a rotating card. Use lighter
        // smoothing during large turns, then restore a rigid orthogonal frame.
        const change = old ? Math.hypot(frame[0] - old[0], frame[1] - old[1], frame[2] - old[2]) : 1
        const amount = old && now - seen < 380 ? Math.min(1, 0.54 + change) : 1
        model = frame.map((v, i) => (old ? old[i] + (v - old[i]) * amount : v))
        const unit = (axis) => {
          const length = Math.hypot(...axis)
          return axis.map((v) => v / length)
        }
        const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x]
        const x = unit(model.slice(0, 3))
        const z = unit(cross(x, model.slice(4, 7)))
        model.splice(0, 3, ...x)
        model.splice(4, 3, ...cross(z, x))
        model.splice(8, 3, ...z)
        seen = now
        status('已定位 · 保持黑框入镜，慢慢绕桌走动')
      }
    }
    if (now - seen > 420) {
      if (model) status('定位图暂时丢失 · 请将完整黑框移回画面')
      return null
    }
    return model
  }
  // A snow skirt is projected onto the same plane as the printed target.
  function skirt(c, m, focal) {
    function point(r, a) {
      const u = r * Math.cos(a),
        v = r * Math.sin(a)
      const z = -(m[14] + m[2] * u + m[10] * v)
      return [
        W / 2 + ((m[12] + m[0] * u + m[8] * v) * focal) / z,
        H / 2 - ((m[13] + m[1] * u + m[9] * v) * focal) / z,
      ]
    }
    c.save()
    c.shadowColor = '#23193e66'
    c.shadowBlur = 14
    c.shadowOffsetY = 6
    for (const [r, col] of [
      [0.65, '#b7bbd9'],
      [0.635, '#fffaff'],
      [0.59, '#e3e8f8'],
    ]) {
      c.beginPath()
      for (let i = 0; i < 96; i++) {
        const a = (i * Math.PI) / 48
        c.lineTo(...point(r + 0.017 * Math.cos(12 * a) + 0.009 * Math.sin(7 * a), a))
      }
      c.closePath()
      c.fillStyle = col
      c.fill()
      c.shadowColor = 'transparent'
    }
    for (let i = 0; i < 100; i++) {
      const a = i * 2.4
      const [x, y] = point(0.43 + 0.15 * Math.sin(i * 1.74), a)
      circle(x, y, ((0.003 + 0.003 * (i % 3)) * focal) / -m[14], i % 5 ? '#ffffff' : '#f7c88d', c)
    }
    c.restore()
  }
  return {
    stop,
    read,
    skirt,
    get loading() {
      return !!pending
    },
    get active() {
      return enabled
    },
    get hint() {
      return hint
    },
  }
})()
