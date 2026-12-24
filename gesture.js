// Track in the same cropped, mirrored image shown by object-fit:cover.
const fg = $('foreground'),
  mask = fg.getContext('2d')
let samples = [],
  pinchStart = 0,
  armed = false,
  lastPointAt = 0,
  noHandSince = 0
function handStatus(tracked = false) {
  const label = !stream
    ? '开启手势'
    : handOn
      ? tracked
        ? '已识别'
        : '等待手掌'
      : loadingHands
        ? '加载中'
        : '开启手势'
  if ($('handStatus').textContent !== label) $('handStatus').textContent = label
  $('gesture').classList.toggle('tracked', tracked)
}
let anchor = { x: 0.5, y: 0.681, scale: 1 },
  pose = { ...anchor },
  holding = false
function resetHand() {
  handPoint = null
  hover = -1
  pinchStart = 0
  armed = false
  samples = []
  lastPointAt = 0
  noHandSince = 0
  if (!$('gesture').disabled) handStatus()
  fg.hidden = true
  $('pointer').hidden = true
}
function enterPalmView() {
  holding = true
  spatial.ready()
  $('recenter').hidden = front || !stream
  $('summon').hidden = false
  palmGuide()
}
function palmGuide() {
  if (!holding) return
  $('palmHint').hidden = false
  $('palmHint').textContent =
    !front && stream
      ? handOn
        ? '转动手机或拖动看树 · 张掌托树 · 捏合召唤'
        : '转动手机或拖动看树 · 轻点放置'
      : handOn
        ? '摊开手掌托住树 · 捏合拇指和食指召唤小鹿'
        : '轻点放置圣诞树 · 左右滑动旋转'
}
function bringSleigh() {
  if (!holding) return
  holding = false
  $('motion').hidden = $('recenter').hidden = true
  $('summon').hidden = $('palmHint').hidden = true
  musicBox.bell()
  anchor = { x: 0.5, y: 0.681, scale: 1 }
  resetHand()
}
$('summon').onclick = bringSleigh
$('recenter').onclick = () => {
  spatial.reset()
  spin = 0
  anchor = { x: 0.5, y: 0.681, scale: 1 }
}
function drawTrackedTree(dt, away) {
  const f = 1 - Math.exp(-dt * 10)
  for (let key of ['x', 'y', 'scale']) pose[key] += (anchor[key] - pose[key]) * f
  const progress =
    stage === 'wipe'
      ? 0.76 + 0.15 * clamp(cleared / (coverage.length * 0.7))
      : 0.91 + 0.09 * ease(elapsed / 2.2)
  if (stream && spatial.drawView(clock, progress, away)) return
  const baseY = 0.681 * H
  ctx.save()
  ctx.translate(pose.x * W, pose.y * H)
  ctx.scale(pose.scale, pose.scale)
  if (stream) {
    const w = Math.min(W * 0.42, H * 0.21)
    halo(0, 0, w * 1.6, w * 0.24, dark)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.67 * ease(elapsed / 2.2)
    halo(0, -5, w * 1.1, w * 0.154, amber)
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.ellipse(0, 0, w * (0.64 + 0.1 * i), w * (0.08 + 0.01 * i), 0, 0, tau)
      ctx.lineWidth = 1
      ctx.strokeStyle = '#ffda9d77'
      ctx.stroke()
    }
    ctx.restore()
  }
  ctx.translate(-W * 0.5, -baseY)
  tree(clock, stream ? progress : clamp(elapsed / 2.2), away, false)
  ctx.restore()
}
const handFiles = new Map()
function localFile(name, type) {
  const file = 'hands/' + name
  if (!window.embedded?.[file]) return new URL(file, location.href).href
  if (handFiles.has(name)) return handFiles.get(name)
  const raw = atob(window.embedded[file].split(',')[1]),
    bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  const url = URL.createObjectURL(new Blob([bytes], { type }))
  handFiles.set(name, url)
  return url
}
async function enableHand() {
  if (loadingHands) return
  if (location.protocol === 'file:' && !window.embedded) {
    handStatus()
    notify('请用 Chrome 打开独立版 winter-post.html 启用手势', 6000)
    return
  }
  try {
    if (!handModel) {
      loadingHands = true
      handStatus()
      $('gesture').classList.add('loading')
      notify('正在准备手势识别，可先用触屏或鼠标', 5500)
      const { HandLandmarker } = await import(localFile('vision_bundle.mjs', 'text/javascript'))
      const model = localFile('hand_landmarker.task', 'application/octet-stream')
      const data = await fetch(model)
      if (!data.ok) throw Error('Model unavailable')
      handModel = await HandLandmarker.createFromOptions(
        {
          wasmLoaderPath: localFile('vision_wasm_internal.js', 'text/javascript'),
          wasmBinaryPath: localFile('vision_wasm_internal.wasm', 'application/wasm'),
        },
        {
          baseOptions: { modelAssetBuffer: new Uint8Array(await data.arrayBuffer()) },
          numHands: 1,
          minHandDetectionConfidence: 0.42,
          minHandPresenceConfidence: 0.42,
          minTrackingConfidence: 0.42,
          runningMode: 'VIDEO',
        },
      )
    }
    if (stream) {
      handOn = true
      setHandUI()
      notify('手势已开启 · 请让镜头看到完整手掌')
    }
  } catch (error) {
    console.warn('Hand tracking unavailable', error)
    if (stream) notify('手势加载失败 · 点顶部重试，或用 Chrome 打开独立版', 5500)
  } finally {
    loadingHands = false
    if (stream) handStatus()
    $('gesture').classList.remove('loading')
  }
}
function setHandUI() {
  $('gesture').classList.toggle('active', handOn)
  $('gesture').setAttribute('aria-pressed', String(handOn))
  $('gesture').setAttribute('aria-label', handOn ? '关闭隔空手势' : '开启隔空手势')
  $('guide').querySelector('span').textContent = handOn
    ? '挥动手掌，或在屏幕上来回滑动'
    : '在屏幕上来回滑动，拂去积雪'
  resetHand()
  handStatus()
  cardGuide()
  palmGuide()
}
$('gesture').onclick = () => {
  if (!stream) return useCamera()
  if (loadingHands) return notify('手势识别准备中')
  if (!handOn) return enableHand()
  handOn = false
  setHandUI()
  notify('已关闭隔空手势')
}
// Composite narrow strips of the live frame over the virtual object. The mask
// follows the knuckles, with tapered finger segments rather than a hand rectangle.
function occlude(points, span, vw, vh) {
  const size = Math.min(1, 920 / Math.max(W, H))
  if (fg.width !== Math.round(W * size) || fg.height !== Math.round(H * size)) {
    fg.width = Math.round(W * size)
    fg.height = Math.round(H * size)
  }
  fg.hidden = false
  mask.setTransform(size, 0, 0, size, 0, 0)
  mask.clearRect(0, 0, W, H)
  mask.save()
  mask.lineCap = mask.lineJoin = 'round'
  mask.shadowColor = '#ffffffe6'
  mask.shadowBlur = Math.max(1.7, span * size * 0.042)
  mask.fillStyle = mask.strokeStyle = '#fff'
  mask.beginPath()
  for (let i of [0, 1, 2, 5, 9, 13, 17]) mask.lineTo(points[i].x, points[i].y)
  mask.closePath()
  mask.fill()
  mask.lineWidth = span * 0.14
  mask.stroke()
  for (let i of [1, 5, 9, 13, 17]) {
    for (let k = 0; k < 3; k++) {
      const a = points[i + k],
        b = points[i + k + 1]
      mask.lineWidth = span * (i === 1 ? 0.19 : 0.155) * (1 - 0.13 * k)
      mask.beginPath()
      mask.moveTo(a.x, a.y)
      mask.lineTo(b.x, b.y)
      mask.stroke()
    }
  }
  mask.shadowBlur = 0
  mask.shadowColor = 'transparent'
  mask.globalCompositeOperation = 'source-in'
  mask.translate(W / 2, H / 2)
  mask.scale(front ? -1 : 1, 1)
  mask.drawImage(capture.image, -vw / 2, -vh / 2, vw, vh)
  mask.restore()
}
function gestureFrame(pts, now, vw, vh) {
  const dist = (i, j) => Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)
  const span = Math.max(dist(5, 17), dist(0, 9) * 0.8, 12)
  const fingers = [8, 12, 16, 20].filter((i) => dist(0, i) > dist(0, i - 2) * 1.16)
  const open = fingers.length >= 3,
    pointing = fingers.includes(8) && fingers.length < 3
  const pinch = dist(4, 8) / span
  const palm = { x: (pts[0].x + pts[9].x) * 0.5, y: (pts[0].y + pts[9].y) * 0.5 }
  let p = stage === 'wipe' || holding || open ? palm : pts[8]
  if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
    resetHand()
    return
  }
  if (stage !== 'open') occlude(pts, span, vw, vh)
  const prev = handPoint
  if (!prev) handStatus(true)
  handPoint = prev ? { x: prev.x * 0.26 + p.x * 0.74, y: prev.y * 0.26 + p.y * 0.74 } : p
  if (stage === 'wipe') {
    if (prev && Math.hypot(handPoint.x - prev.x, handPoint.y - prev.y) > 2) wipeAt(handPoint, prev)
    if (stage !== 'wipe') return
  }
  if (pinch > 0.5) {
    armed = true
    pinchStart = 0
  }
  if (pinch < 0.38 && armed) {
    if (!pinchStart) pinchStart = now
    if (now - pinchStart >= 95) {
      armed = false
      if (holding) return bringSleigh()
      if (stage === 'fan' && hover >= 0 && !drawing) {
        $('pointer').hidden = true
        return lift(hover, handPoint)
      }
    }
  } else if (pinch > 0.42) pinchStart = 0
  if (holding) {
    if (open && pinch > 0.46) {
      const scale = Math.max(0.42, Math.min(1.05, (span * 2.38) / Math.min(H * 0.53, W * 1.09)))
      const topMargin = H * 0.13 + scale * Math.min(H * 0.53, W * 1.09)
      anchor = {
        x: Math.min(0.85, Math.max(0.15, palm.x / W)),
        y: Math.min(0.91, Math.max(topMargin / H, palm.y / H)),
        scale,
      }
      if (prev) spin += ((handPoint.x - prev.x) / W) * 0.72
    }
    return
  }
  if (stage === 'open') {
    turnTarget = (handPoint.x / W - 0.5) * 0.64
    return
  }
  const cursor = $('pointer')
  cursor.hidden = stage === 'show' || drawing
  cursor.classList.toggle('palm', stage === 'fan' && open)
  cursor.style.left = handPoint.x + 'px'
  cursor.style.top = handPoint.y + 'px'
  let hold = 0
  if (stage === 'fan' && fanTime > 1.04 && !drawing) {
    // Finger landmarks can briefly change from pointing to a fist during a pinch.
    const closing = hover >= 0 && now - lastPointAt < 360 && !pointing && !open
    if (open && pinch > 0.45 && !closing) {
      samples = samples.filter((s) => now - s.time < 510)
      samples.push({ x: palm.x, time: now })
      if (hover !== -1) {
        hover = -1
        highlight(-1)
        cardGuide()
      }
      if (samples.some((s) => Math.abs(s.x - palm.x) > Math.min(W * 0.245, H * 0.22))) return reshuffle()
    } else if (pointing || pinch < 0.45 || closing) {
      if (pointing && pinch > 0.45) lastPointAt = now
      samples = []
      const bounds = cards.getBoundingClientRect()
      const u = (handPoint.x - bounds.left) / bounds.width
      let i = Math.max(0, Math.min(5, Math.round((u - 0.5) / 0.124 + 2.5)))
      if (hover >= 0 && Math.abs(u - (0.5 + (hover - 2.5) * 0.124)) < 0.084) i = hover
      if (u < 0.015 || u > 0.985 || handPoint.y < 0.255 * H || handPoint.y > 0.78 * H) i = -1
      if ((pinch < 0.45 || closing) && hover >= 0) i = hover
      if (i !== hover) {
        hover = i
        hoverAt = now
        highlight(i)
        cardGuide()
        if (i >= 0) musicBox.chime(10 + i, 0, 0.075)
      }
      if (i >= 0 && pointing && pinch >= 0.45) {
        hold = clamp((now - hoverAt) / 1150)
        if (hold === 1) lift(i, handPoint)
      }
    } else {
      if (hover !== -1) {
        hover = -1
        highlight(-1)
        cardGuide()
      }
      samples = []
    }
  }
  cursor.style.setProperty('--wait', hold * 100 + '%')
}
function trackHand(now) {
  if (!handOn || !stream || modal.open || stage === 'home' || touchId !== null || clock - lastAction < 0.27) {
    if (handPoint) resetHand()
    return
  }
  if (capture.stamp < 0 || capture.stamp === videoTime) {
    if (now - handAt > 280 && handPoint) resetHand()
    return
  }
  if (now - handAt < 62) return
  videoTime = capture.stamp
  handAt = now
  try {
    const points = handModel.detectForVideo(capture.image, now).landmarks[0]
    if (!points) {
      if (!noHandSince) noHandSince = now
      if (now - noHandSince < 210) return
      if (hover >= 0 && !drawing) {
        highlight(-1)
        cardGuide()
      }
      resetHand()
      if (stage === 'open') turnTarget = 0
      return
    }
    noHandSince = 0
    const [vw, vh] = capture.layout()
    const pts = points.map((p) => ({
      x: W * 0.5 + (front ? 0.5 - p.x : p.x - 0.5) * vw,
      y: H * 0.5 + (p.y - 0.5) * vh,
    }))
    gestureFrame(pts, now, vw, vh)
  } catch (err) {
    console.warn('Gesture paused', err)
    handOn = false
    const failed = handModel
    handModel = null
    try {
      failed?.close()
    } catch (closeError) {
      console.warn('Could not close hand detector', closeError)
    }
    setHandUI()
    notify('手势已暂停 · 点顶部「开启手势」重新加载')
  }
}
