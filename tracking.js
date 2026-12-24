// Low-resolution local flow. Keep no camera data beyond the two working frames.
// This estimates image motion; it does not claim metric depth or plane detection.
const flow = (() => {
  const canvas = document.createElement('canvas')
  const c = canvas.getContext('2d', { willReadFrequently: true })
  let w,
    h,
    last,
    then = 0,
    stamp,
    wave,
    hoverSince = 0,
    waveStart
  const median = (values) => values.sort((a, b) => a - b)[values.length >> 1]
  function reset() {
    last = wave = waveStart = null
    then = hoverSince = 0
    canvas.width = canvas.height = 1
    stamp = -1
  }
  function movement(a, b) {
    // Match high-contrast background patches. Reject ambiguous and foreground motion.
    const hits = []
    for (let y = 11; y < h - 10; y += 11)
      for (let x = 11; x < w - 10; x += 11) {
        const p = y * w + x
        if (Math.abs(a[p - 2] - a[p + 2]) + Math.abs(a[p - w * 2] - a[p + w * 2]) < 31) continue
        let best = 510,
          second = 510,
          dx = 0,
          dy = 0
        for (let j = -7; j <= 7; j++)
          for (let i = -7; i <= 7; i++) {
            const q = p + i + j * w
            let err = 0
            for (let row = -2 * w; row <= 2 * w && err < second; row += w)
              for (let k = row - 2; k <= row + 2; k++) err += Math.abs(a[p + k] - b[q + k])
            if (err < best) {
              second = best
              best = err
              dx = i
              dy = j
            } else if (err < second) second = err
          }
        if (best < 350 && best < second * 0.86) hits.push({ x: x - w / 2, y: y - h / 2, dx, dy })
      }
    if (hits.length < 6) return null
    const dx = median(hits.map((m) => m.dx)),
      dy = median(hits.map((m) => m.dy))
    const bg = hits.filter((m) => Math.hypot(m.dx - dx, m.dy - dy) < 2.8)
    if (bg.length < 6 || bg.length < hits.length * 0.54) return null
    const xs = bg.map((m) => m.x),
      ys = bg.map((m) => m.y)
    if (Math.max(...xs) - Math.min(...xs) < w * 0.38 || Math.max(...ys) - Math.min(...ys) < h * 0.34)
      return null
    const mean = (fn) => bg.reduce((sum, m) => sum + fn(m), 0) / bg.length
    const u = mean((m) => m.x),
      v = mean((m) => m.y)
    const z = mean((m) => (m.x - u) ** 2 + (m.y - v) ** 2)
    const growth = mean((m) => (m.x - u) * m.dx + (m.y - v) * m.dy) / z
    const zoom = Math.abs(growth) > 0.005 && Math.abs(growth) < 0.07 ? growth : 0
    return { dx: mean((m) => m.dx) - u * zoom, dy: mean((m) => m.dy) - v * zoom, zoom }
  }
  function localWave(a, b, motion) {
    const ox = Math.round(motion?.dx || 0),
      oy = Math.round(motion?.dy || 0)
    let n = 0,
      x = 0,
      y = 0,
      x2 = 0,
      y2 = 0,
      border = 0
    for (let j = 2; j < h - 2; j += 2)
      for (let i = 2; i < w - 2; i += 2) {
        if (i < ox || j < oy || i - ox >= w || j - oy >= h) continue
        if (Math.abs(a[(j - oy) * w + i - ox] - b[j * w + i]) < 36) continue
        if (i < 5 || j < 5 || i > w - 6 || j > h - 6) border++
        n++
        x += i
        y += j
        x2 += i * i
        y2 += j * j
      }
    const area = (n * 4) / (w * h)
    if (area < 0.008 || area > 0.25 || border > n * 0.28) return
    x /= n
    y /= n
    if ((x2 / n - x * x) / w ** 2 + (y2 / n - y * y) / h ** 2 > 0.056) return
    return { x: (x * W) / w, y: (y * H) / h }
  }
  function simple(p, now) {
    const pointer = $('pointer')
    if (!p) {
      if (wave && now - wave.time > 400) {
        pointer.hidden = true
        if (stage === 'open') turnTarget = 0
        wave = waveStart = null
        hoverSince = 0
      }
      return
    }
    const prev = wave
    wave = { ...p, time: now }
    if (!prev || now - prev.time > 330 || Math.hypot(p.x - prev.x, p.y - prev.y) > W * 0.45) {
      waveStart = wave
      hoverSince = 0
      return
    }
    pointer.hidden = stage !== 'fan'
    pointer.classList.add('palm')
    pointer.style.left = p.x + 'px'
    pointer.style.top = p.y + 'px'
    pointer.style.setProperty('--wait', '0%')
    if (stage === 'wipe') {
      if (!waveStart.brushing) {
        const dy = Math.abs(p.y - waveStart.y)
        if (now - waveStart.time > 950) {
          waveStart = wave
          return
        }
        if (now - waveStart.time < 135 || dy < H * 0.085 || dy < Math.abs(p.x - waveStart.x)) return
        waveStart.brushing = true
      }
      snowBrush.move(p, now)
    } else if (stage === 'fan' && !drawing && fanTime > 1.2) {
      const i = cardUnder(p)
      if (i !== picked || !hoverSince) {
        highlight(i)
        cardGuide()
        hoverSince = now
      } else if (i >= 0) {
        const f = clamp((now - hoverSince) / 1250)
        pointer.style.setProperty('--wait', 100 * f + '%')
        if (f === 1) lift(i, p)
      }
    } else if (stage === 'open') turnTarget = (p.x / W - 0.5) * 0.6
    else if (holding) {
      if (now - waveStart.time > 850) waveStart = wave
      if (!table.active && Math.abs(waveStart.x - p.x) > W * 0.38) bringSleigh()
    }
  }
  function tick(now) {
    if (!stream || capture.stamp < 0 || stamp === capture.stamp || now - then < 65 || modal.open) return
    const simpleOn = quickHands && !handOn && touchId === null && clock - lastAction > 0.35
    const follow =
      !front && !palmMode && !table.active && (stage === 'show' || stage === 'fan' || stage === 'open')
    if (!simpleOn && !follow) return
    const ratio = 166 / Math.max(W, H)
    const width = Math.round(W * ratio),
      height = Math.round(H * ratio)
    if (width !== canvas.width || height !== canvas.height || now - then > 480) {
      reset()
      canvas.width = w = width
      canvas.height = h = height
    }
    then = now
    stamp = capture.stamp
    const [vw, vh] = capture.layout()
    c.setTransform(front ? -w / W : w / W, 0, 0, h / H, w / 2, h / 2)
    c.drawImage(capture.image, -vw / 2, -vh / 2, vw, vh)
    const rgba = c.getImageData(0, 0, w, h).data
    const gray = new Uint8Array(w * h)
    for (let i = 0; i < gray.length; i++) gray[i] = (rgba[i * 4] + 2 * rgba[i * 4 + 1] + rgba[i * 4 + 2]) >> 2
    if (last) {
      const m = movement(last, gray)
      if (follow) spatial.observe(m && { x: (m.dx * W) / w, y: (m.dy * H) / h, zoom: m.zoom })
      if (simpleOn && !drawing) {
        const p = localWave(last, gray, m)
        simple(p, now)
      }
    }
    last = gray
  }
  return { tick, reset }
})()
