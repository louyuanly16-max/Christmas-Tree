// Track in the same cropped, mirrored image shown by object-fit:cover.
let palmRoll = 0,
  palmYaw = 0,
  palmPitch = 0.18,
  palmSeen = 0
let shape = '',
  shapeAt = 0
function wipeGuide(text) {
  if (stage !== 'wipe') return
  const message = $('wipeTip')
  message.hidden = !(stream && (handOn || quickHands))
  const hint = text || '手离镜头远一点，掌心居中，上下挥动'
  if (message.textContent !== hint) message.textContent = hint
}
function cursorAt(p, brush = false) {
  const el = $('pointer')
  el.hidden = false
  el.classList.toggle('palm', brush)
  el.style.left = p.x + 'px'
  el.style.top = p.y + 'px'
  return el
}
// Map a comfortable vertical sweep to the height of the frosted window.
// Each full reversal peels away another strip, even when the hand stays centered.
const snowBrush = (() => {
  let prev,
    at,
    extreme,
    direction = 0,
    passes = 0
  function reset() {
    prev = null
    direction = 0
    passes = 0
  }
  function move(p, now, span = 0) {
    const side = Math.min(W, H)
    if (span > side * 0.37) wipeGuide('手再离远一点，让整个手掌进入画面')
    else if (p.x < W * 0.18 || p.x > W * 0.82) wipeGuide('把手移到画面中间，再上下挥动')
    else wipeGuide('掌心上下挥动 · 也可滑动屏幕')
    if (!prev || now - at > 400 || Math.hypot(p.x - prev.x, p.y - prev.y) > H * 0.43) {
      prev = p
      at = now
      extreme = p.y
      direction = 0
      return
    }
    const map = (q) => ({ x: W * (0.5 + 0.9 * (q.x / W - 0.5)), y: H * clamp(0.5 + 1.95 * (q.y / H - 0.52)) })
    const d = Math.hypot(p.x - prev.x, p.y - prev.y)
    at = now
    const target = map(p)
    cursorAt(target, true)
    if (d < Math.max(3, side * 0.012)) return
    if (!direction && Math.abs(p.y - extreme) > H * 0.04) direction = Math.sign(p.y - extreme)
    if (direction * (p.y - extreme) > 0) extreme = p.y
    if (direction * (extreme - p.y) > H * 0.095) {
      passes = Math.min(4, passes + 1)
      direction *= -1
      extreme = p.y
    }
    const radius = Math.min(Math.max(side * 0.19, H * 0.125) + passes * side * 0.092, side * 0.56)
    const start = map(prev)
    prev = p
    wipeAt(target, start, radius)
  }
  return { move, reset }
})()
let quickHands = false,
  handJob = 0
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
        ? '挥手 · ' + handLoader.label
        : quickHands
          ? '挥手 · 重试'
          : '开启手势'
  if ($('handStatus').textContent !== label) $('handStatus').textContent = label
  $('gesture').classList.toggle('tracked', tracked)
}
let anchor = { x: 0.5, y: 0.681, scale: 1 },
  pose = { ...anchor },
  palmMode = false,
  holding = false
function resetHand() {
  flow.reset()
  handPoint = null
  hover = -1
  pinchStart = 0
  armed = false
  samples = []
  lastPointAt = 0
  noHandSince = 0
  if (!$('gesture').disabled) handStatus()
  shape = ''
  snowBrush.reset()
  wipeGuide()
  $('pointer').hidden = true
}
function enterPalmView() {
  holding = true
  spatial.ready()
  $('recenter').hidden = !stream
  $('summon').hidden = false
  palmGuide()
}
function palmGuide() {
  if (!holding) return
  $('palmHint').hidden = false
  $('palm').hidden = !handOn
  $('distance').hidden = palmMode
  $('marker').hidden = front || !stream || palmMode
  $('marker').textContent = table.active ? '退出定位' : '桌面定位'
  if (table.active) {
    $('palmHint').textContent = table.hint
    return
  }
  $('palm').textContent = palmMode ? '放回地面' : '掌上托树'
  $('palmHint').textContent = palmMode
    ? '掌心朝上，放在画面下半部 · 慢慢转手'
    : '点按树脚位置 · 滑动旋转' + (handOn ? ' · 捏合召唤' : quickHands ? ' · 挥手召唤' : '')
}
function placeTree(x = 0.5, y = 0.681) {
  table.stop()
  spatial.reset()
  palmMode = false
  anchor = { x, y, scale: Number($('depth').value) / 100 }
  palmGuide()
}
$('depth').oninput = () => {
  anchor.scale = Number($('depth').value) / 100
}
$('palm').onclick = () => {
  if (palmMode) placeTree()
  else {
    spatial.reset()
    table.stop()
    palmRoll = palmYaw = palmSeen = 0
    palmPitch = 0.18
    spatial.floatTree(false)
    palmMode = true
    anchor = { x: 0.5, y: 0.65, scale: 0.62 }
    palmGuide()
  }
}
function bringSleigh() {
  if (!holding) return
  if (palmMode) placeTree()
  holding = false
  $('motion').hidden = $('recenter').hidden = true
  $('marker').hidden = $('distance').hidden = $('palm').hidden = true
  $('summon').hidden = $('palmHint').hidden = true
  musicBox.bell()
  resetHand()
}
$('summon').onclick = bringSleigh
$('recenter').onclick = () => {
  if (stage === 'open') return spatial.centerCard()
  spin = 0
  placeTree()
  pose = { ...anchor }
}
function drawTrackedTree(dt, away) {
  const f = 1 - Math.exp(-dt * (palmMode ? 18 : 10))
  for (let key of ['x', 'y', 'scale']) pose[key] += (anchor[key] - pose[key]) * f
  const progress =
    stage === 'wipe'
      ? 0.76 + 0.15 * clamp(cleared / (coverage.length * wipeTarget))
      : 0.91 + 0.09 * ease(elapsed / 2.2)
  if (stream && spatial.drawView(clock, progress, away)) return
  const baseY = 0.681 * H
  ctx.save()
  ctx.translate(pose.x * W, pose.y * H)
  const k = pose.scale * (stream ? 0.66 : 1)
  ctx.scale(k, k)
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
function stopHands() {
  handJob++
  handLoader.cancel()
  quickHands = loadingHands = handOn = false
  $('gesture').classList.remove('loading')
  setHandUI()
}
async function enableHand() {
  if (loadingHands) return
  const job = ++handJob
  quickHands = true
  try {
    if (!handModel) {
      loadingHands = true
      $('gesture').classList.add('loading')
      const task = handLoader.start()
      setHandUI()
      const detector = await task
      if (job !== handJob) {
        detector.close()
        return
      }
      handModel = detector
    }
    handOn = true
    quickHands = false
    if (stream) notify('指尖识别已就绪 · 让镜头看到完整手掌')
  } catch (error) {
    if (job !== handJob) return
    console.warn('Hand tracking unavailable', error)
    if (stream) notify('可继续挥手或触屏 · 点顶部重试指尖识别', 4200)
  } finally {
    if (job === handJob) {
      loadingHands = false
      $('gesture').classList.remove('loading')
      setHandUI()
    }
  }
}
function setHandUI() {
  $('gesture').classList.toggle('active', handOn || quickHands)
  $('gesture').setAttribute('aria-pressed', String(handOn || quickHands))
  $('gesture').setAttribute(
    'aria-label',
    handOn || loadingHands ? '关闭隔空手势' : quickHands ? '重试指尖识别' : '开启隔空手势',
  )
  $('guide').querySelector('span').textContent = handOn
    ? '挥动手掌，或在屏幕上来回滑动'
    : quickHands
      ? '稳住手机，挥手或滑动屏幕擦雪'
      : '在屏幕上来回滑动，拂去积雪'
  resetHand()
  handStatus()
  if (!handOn) {
    foldFan(false)
    foldBook(false)
  }
  if (!handOn && palmMode) placeTree()
  cardGuide()
  palmGuide()
}
$('gesture').onclick = () => {
  if (!stream) return useCamera()
  if (!loadingHands && !handOn) return enableHand()
  stopHands()
  notify('已关闭隔空手势')
}
// Landmarks drive controls only. The full camera frame is always behind the tree.
function supportTree(pts, palm, span, now) {
  const across = pts[5].x - pts[17].x
  const rise = pts[5].y - pts[17].y
  const depth = (pts[5].z || 0) - (pts[17].z || 0)
  const estimate = Math.hypot(across, rise, depth * 0.65)
  const size = Math.min(W * 0.52, H * 0.32, Math.max(Math.min(W, H) * 0.19, Math.max(estimate, span) * 1.85))
  const scale = size / Math.min(H * 0.335, W * 0.707)
  const x = Math.max(size * 0.42, Math.min(W - size * 0.42, palm.x))
  const y = Math.max(H * 0.16 + size, Math.min(H * 0.82, palm.y - span * 0.08))
  const smooth = palmSeen && now - palmSeen < 300 ? 0.52 : 1
  const follow = (current, goal) => current + (goal - current) * smooth
  palmRoll = follow(
    palmRoll,
    Math.max(-0.29, Math.min(0.29, -Math.atan2(rise * Math.sign(across), Math.abs(across)) * 0.52)),
  )
  palmYaw = follow(palmYaw, Math.atan2(depth, Math.max(span * 0.28, Math.abs(across))) * 1.35)
  palmPitch = follow(palmPitch, 0.22 + 0.24 * Math.min(1, Math.abs(pts[9].y - pts[0].y) / span))
  palmSeen = now
  anchor = { x: follow(anchor.x, x / W), y: follow(anchor.y, y / H), scale: follow(anchor.scale, scale) }
  $('palmHint').textContent =
    span > W * 0.37
      ? '手稍微放远，让树和手都入镜'
      : palm.y < H * 0.46
        ? '手放低一点，给树顶留出空间'
        : '慢慢转动手掌 · 捏合召唤小鹿'
}
function gestureFrame(pts, now) {
  const dist = (i, j) => Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)
  const span = Math.max(dist(5, 17), dist(0, 9) * 0.8, 12)
  const fingers = [8, 12, 16, 20].filter(
    (i) => dist(0, i) > dist(0, i - 2) * 1.13 && dist(i, i - 3) > span * 0.43,
  )
  const open = fingers.length >= 3
  const pointing = fingers.includes(8) && fingers.length < 3
  const pinch = dist(4, 8) / span
  const palm = { x: 0, y: 0 }
  for (const i of [0, 5, 9, 13, 17]) {
    const weight = i === 0 ? 0.4 : 0.15
    palm.x += pts[i].x * weight
    palm.y += pts[i].y * weight
  }
  const fist =
    !fingers.length &&
    [8, 12, 16, 20].filter((i) => Math.hypot(pts[i].x - palm.x, pts[i].y - palm.y) < span * 0.87).length >= 3
  const p = stage === 'wipe' || holding || (!pointing && pinch > 0.45) ? palm : pts[8]
  if (p.x < 0 || p.x > W || p.y < 0 || p.y > H) {
    resetHand()
    return
  }
  const prev = handPoint
  if (!prev) handStatus(true)
  const mix = prev && Math.hypot(p.x - prev.x, p.y - prev.y) < span * 0.11 ? 0.36 : 0.72
  handPoint = prev ? { x: prev.x + (p.x - prev.x) * mix, y: prev.y + (p.y - prev.y) * mix } : p
  if (stage === 'wipe') {
    if (!prev) snowBrush.reset()
    snowBrush.move(handPoint, now, span)
    return
  }
  if (drawing) return
  const cursor = $('pointer')
  cursor.hidden = true
  const closing = !fist && hover >= 0 && now - lastPointAt < 420 && pinch < 0.43
  const nextShape = open && pinch > 0.43 ? 'open' : fist && !closing ? 'closed' : ''
  if (fist) {
    armed = false
    pinchStart = 0
  }
  if (shape !== nextShape) {
    shape = nextShape
    shapeAt = now
  }
  if (shape && now - shapeAt >= 145) {
    if (stage === 'fan' && fanTime > 1.02) foldFan(shape === 'closed')
    if (stage === 'open' && openTime > 2.1) foldBook(shape === 'closed')
  }
  if (pinch > 0.56 && !fist) {
    armed = true
    pinchStart = 0
  }
  if (pinch < 0.34 && armed && !fist) {
    if (!pinchStart) pinchStart = now
    if (now - pinchStart >= 115) {
      armed = false
      if (holding) return bringSleigh()
      if (stage === 'fan' && hover >= 0 && !fanFolded) return lift(hover)
    }
  } else if (pinch > 0.42 || (fist && !closing)) pinchStart = 0
  if (holding) {
    if (palmMode && !fist && pinch > 0.4) supportTree(pts, palm, span, now)
    return
  }
  if (stage === 'open') {
    turnTarget = (handPoint.x / W - 0.5) * 0.42
    return
  }
  if (stage !== 'fan' || fanTime < 1.04 || fanFolded) return
  if (open && pinch > 0.45) {
    samples = samples.filter((s) => now - s.time < 400)
    samples.push({ x: palm.x, time: now })
    if (samples.some((s) => Math.abs(s.x - palm.x) > Math.min(W * 0.43, H * 0.34))) return reshuffle()
  } else samples = []
  if (!pointing && !closing) {
    if (hover !== -1 && now - lastPointAt > 275) {
      hover = -1
      highlight(-1)
      cardGuide()
    }
    return
  }
  if (pointing && pinch > 0.45) lastPointAt = now
  const i = closing ? hover : cardUnder(handPoint, hover)
  if (i !== hover) {
    hover = i
    hoverAt = now
    highlight(i)
    cardGuide()
    if (i >= 0) musicBox.chime(10 + i, 0, 0.075)
  }
  const hold = i >= 0 && pointing && pinch >= 0.45 ? clamp((now - hoverAt) / 1150) : 0
  cursorAt(handPoint).style.setProperty('--wait', hold * 100 + '%')
  if (hold === 1) {
    cursor.hidden = true
    lift(i)
  }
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
      if (!handPoint) return
      if (!noHandSince) noHandSince = now
      if (now - noHandSince < 210) return
      if (hover >= 0 && !drawing) {
        highlight(-1)
        cardGuide()
      }
      resetHand()
      if (stage === 'open') turnTarget = 0
      if (palmMode) palmGuide()
      return
    }
    noHandSince = 0
    const [vw, vh] = capture.layout()
    const pts = points.map((p) => ({
      x: W * 0.5 + (front ? 0.5 - p.x : p.x - 0.5) * vw,
      y: H * 0.5 + (p.y - 0.5) * vh,
      z: (p.z || 0) * vw * (front ? -1 : 1),
    }))
    gestureFrame(pts, now)
  } catch (err) {
    console.warn('Gesture paused', err)
    quickHands = true
    handOn = false
    const failed = handModel
    handModel = null
    try {
      failed?.close()
    } catch (closeError) {
      console.warn('Could not close hand detector', closeError)
    }
    setHandUI()
    notify('已切换到挥手 · 点顶部重试指尖识别')
  }
}
