const $ = (id) => document.getElementById(id)
const world = $('world'),
  camera = $('camera'),
  cards = $('cards'),
  book = $('book'),
  modal = $('modal')
let stage = 'home',
  stream = null,
  front = true,
  requestId = 0,
  toastTimer
let elapsed = 0,
  fanTime = 0,
  openTime = 0,
  frameTime = 0,
  audioTime = null,
  clock = 0,
  lowFrames = 0
let lastTouch = null,
  touchId = null,
  trail = [],
  lastRustle = 0,
  firstDraw = true,
  lastAction = 0
let handModel,
  handOn = false,
  loadingHands = false,
  handPoint = null,
  handAt = 0,
  hover = -1,
  hoverAt = 0,
  videoTime = -1
function notify(text, ms = 2400) {
  clearTimeout(toastTimer)
  $('toast').textContent = text
  $('toast').hidden = false
  toastTimer = setTimeout(() => ($('toast').hidden = true), ms)
}
function panel(title, body, buttons) {
  $('heading').textContent = title
  $('detail').innerHTML = body
  $('choices').replaceChildren()
  buttons.forEach(([label, fn], i) => {
    const b = document.createElement(typeof fn === 'string' ? 'a' : 'button')
    b.className = i ? 'link' : 'primary'
    b.textContent = label
    if (typeof fn === 'string') {
      b.download = '圣诞祝福·' + themes[active.theme][3] + '.png'
      b.href = fn
    } else
      b.onclick = () => {
        modal.close()
        fn?.()
      }
    $('choices').append(b)
  })
  if (!modal.open) modal.showModal()
}
modal.querySelector('.close').onclick = () => modal.close()
modal.onclose = () => {
  if (stage === 'waiting' && !modal.open) home()
}
$('about').onclick = () => {
  let options = [['知道了']]
  if (location.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    options.push([
      '扫码分享',
      () => {
        const code = qrcode(0, 'M')
        code.addData(location.origin + location.pathname)
        code.make()
        const uri = code.createDataURL(9, 36)
        panel(
          '扫码打开圣诞树',
          '<img alt="页面二维码" src="' + uri + '"><p style="text-align:center">长按二维码可保存图片</p>',
          [['返回']],
        )
      },
    ])
  }
  if (stage !== 'home') options.push(['返回首页', home])
  panel(
    '圣诞树',
    ($('place').hidden
      ? ''
      : '<p>想绕树走动，选「地面放置 · 空间贺卡」。对准地面，看到圆环再放置。这个模式用触屏抽卡。</p>') +
      '<p>① 相机模式下，先稳住手机，手放远，掌心居中上下挥动，也可滑动屏幕擦雪。顶部百分比是指尖识别下载进度，显示「等待手掌」后可用捏合手势。</p>' +
      '<p>② 用后置镜头对准地面，点一下放树，滑动调远近。需要绕桌展示时点「桌面定位」，用另一块屏幕或打印的定位图对准后置镜头。按「开启转向」允许方向访问。普通相机根据画面与方向估算位置，漂移时点「居中」。点「掌上托树」可用手托起。</p>' +
      '<p>③ 捏合或点「召唤小鹿」。握拳收拢，张掌展开，快速横挥洗牌。食指选卡，捏合或停留约一秒抽出。也可以点同一张卡两次。</p>' +
      '<p>④ 贺卡展开后，使用桌面定位或空间放置，可以绕着原来的树脚位置看纸景。普通模式左右拖动看背面，上下拖动改变俯角。握拳合起，张掌重新打开。</p>' +
      '<p>相机画面只在本机处理，保存的贺卡不含相机画面。</p>',
    options,
  )
}
$('sound').onclick = () => {
  musicBox.unlock()
  if (!musicBox.playing && !musicBox.muted) {
    musicBox.start()
    $('sound').setAttribute('aria-label', '关闭音乐')
    notify('正在播放 · Jingle Bells', 1600)
    return
  }
  const off = musicBox.toggle()
  if (!off) musicBox.start()
  $('sound').classList.toggle('off', off)
  $('sound').setAttribute('aria-label', off ? '开启音乐' : '关闭音乐')

  notify(off ? '已静音' : '正在播放 · Jingle Bells', 1200)
}
function setStage(next) {
  stage = next
  holding = false
  $('marker').hidden = $('palm').hidden = $('distance').hidden = true
  $('motion').hidden = $('recenter').hidden = true
  drawing = false
  $('chosen')?.remove()
  $('shuffle').hidden = stage !== 'fan'
  $('summon').hidden = $('palmHint').hidden = true
  if (stage === 'wipe' || stage === 'home') {
    table.stop()
    book.replaceChildren()
    sheetContext = popContext = null
    spatial.reset()
    palmMode = false
    spatial.floatTree(false)
    $('depth').value = 100
    anchor = { x: 0.5, y: 0.681, scale: 1 }
    pose = { ...anchor }
  }
  if (next === 'fan' || next === 'open') {
    if (stream) {
      $('recenter').hidden = table.active
      if (!table.active) spatial.ready()
    }
  } else floating.clear()
  world.dataset.stage = next
  $('message').innerHTML = ''
  $('home').hidden = !['home', 'waiting'].includes(stage)
  $('wipe').hidden = stage !== 'wipe'
  $('finish').hidden = true
  cards.hidden = stage !== 'fan'
  book.hidden = stage !== 'open'
  $('tools').hidden = stage === 'home' || stage === 'waiting'
  $('switch').hidden = !stream
  $('toast').hidden = true
  touchId = null
  lastTouch = null
  resetHand()
}
function stopStream() {
  requestId++
  const old = stream
  stream = null
  old?.getTracks().forEach((t) => t.stop())
  camera.srcObject = null
  capture.clear()
  table.stop()
  spatial.stop()
  floating.clear()
  $('motion').hidden = $('recenter').hidden = true
  world.classList.remove('live')
  $('switch').hidden = true
  $('switch').disabled = false
  $('gesture').disabled = false
  stopHands()
  if (stage === 'open') cardInstructions()
}
function home() {
  stopStream()
  musicBox.stop()
  $('sound').setAttribute('aria-label', '播放 Jingle Bells')
  spin = 0
  bursts = []
  snow.clearRect(0, 0, W, H)
  frost.style.opacity = 0
  setStage('home')
}
function demo() {
  musicBox.unlock()
  stopStream()
  beginWipe()
}
async function useCamera(user = !matchMedia('(pointer: coarse)').matches) {
  musicBox.unlock()
  musicBox.start()
  const switching = !!stream
  const resume = !switching && stage !== 'home' && stage !== 'waiting'
  $('gesture').disabled = true
  if (switching) {
    const old = stream
    stream = null
    old.getTracks().forEach((t) => t.stop())
    camera.srcObject = null
    capture.clear()
    table.stop()
    spatial.stop()
    resetHand()
    world.classList.remove('live')
    $('switch').disabled = true
  } else if (resume) {
    $('handStatus').textContent = '等待授权'
    notify('请允许摄像头访问 · 画面只在本机处理', 4500)
  } else {
    setStage('waiting')
    panel(
      '开启摄像头',
      '<p>请在浏览器提示中允许访问摄像头。画面只用于本机实时预览和可选的手势识别，不会上传。</p>',
      [['暂用触屏 · 免相机', demo]],
    )
  }
  const token = ++requestId
  let restored = false
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Error('unavailable')
    const request = (facingMode) =>
      navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 960 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      })
    let feed
    const side = user ? 'user' : 'environment'
    try {
      feed = await request(switching ? { exact: side } : { ideal: side })
    } catch (err) {
      if (!switching || token !== requestId || err.name === 'NotAllowedError') throw err
      // Mobile browsers may require stopping the old stream before opening another.
      user = front
      restored = true
      feed = await request({ ideal: front ? 'user' : 'environment' })
    }
    if (token !== requestId) {
      feed.getTracks().forEach((t) => t.stop())
      return
    }
    stream = feed
    const track = feed.getVideoTracks()[0],
      direction = track.getSettings?.().facingMode
    front = direction ? direction === 'user' : user
    await capture.play(feed)
    if (token !== requestId) return
    track.onended = () => {
      if (stream === feed) {
        stopStream()
        notify('摄像头已断开，已切换至星空模式')
      }
    }
    spatial.start()
    world.classList.add('live')
    if (holding || stage === 'fan' || stage === 'open') {
      spatial.ready()
      $('recenter').hidden = table.active
    }
    $('switch').hidden = false
    if (stage === 'open') cardInstructions()
    videoTime = -1
    if (!switching) {
      if (!resume) {
        beginWipe()
        modal.close()
      } else if (stage === 'show' && elapsed >= 2.55 && elapsed < 3.2) {
        enterPalmView()
      }
      enableHand()
    } else {
      resetHand()
      handStatus()
      palmGuide()
      notify(restored ? '没有可切换的镜头，已恢复原镜头' : front ? '已切换前置镜头' : '已切换后置镜头')
    }
  } catch (e) {
    if (token !== requestId) return
    stopStream()
    if (switching) {
      notify('无法切换镜头，已改用星空模式')
      return
    }
    if (!resume) setStage('home')
    panel(
      '暂时无法使用摄像头',
      '<p>' +
        (!window.isSecureContext
          ? '请使用 HTTPS 或 localhost 打开本页。'
          : e.name === 'NotAllowedError'
            ? '请允许摄像头访问。手机请用 Safari 或 Chrome 打开 HTTPS 页面，应用内预览可能不支持相机。'
            : '请用 Safari 或 Chrome 打开 HTTPS 页面，确认相机可用且未被其他应用占用。') +
        ' 免相机模式仅支持触屏和鼠标。</p>',
      [resume ? ['继续触屏操作'] : ['进入星空模式', demo], ['重新申请', () => useCamera()]],
    )
  } finally {
    if (token === requestId) {
      $('switch').disabled = false
      $('gesture').disabled = false
    }
  }
}
$('start').onclick = () => useCamera()
$('demo').onclick = demo
$('switch').onclick = () => useCamera(!front)
// A normalized coverage map counts overlapping strokes only once.
const wipeTarget = 0.52
const cols = 72,
  rows = 108,
  coverage = new Uint8Array(cols * rows)
let cleared = 0
function progress() {
  const percent = cleared / coverage.length
  $('percent').textContent = '已擦开 ' + Math.floor(percent * 100) + '%  /  目标 52%'
  $('bar').style.width = Math.min(100, (percent * 100) / wipeTarget) + '%'
}
function beginWipe() {
  elapsed = 0
  fanTime = 0
  spin = 0
  bursts = []
  shake = -10
  trail = []
  firstDraw = true
  musicBox.gentle(false)
  musicBox.start()
  $('sound').setAttribute('aria-label', musicBox.muted ? '开启音乐' : '关闭音乐')
  setStage('wipe')
  paintSnow()
  frost.style.opacity = 1
  coverage.fill(0)
  cleared = 0
  progress()
  $('guide').style.opacity = 1
  $('guide').querySelector('span').textContent = handOn
    ? '挥动手掌，或在屏幕上来回滑动'
    : quickHands
      ? '稳住手机，挥手或滑动屏幕擦雪'
      : '在屏幕上来回滑动，拂去积雪'
}
function wipeAt(p, from, radius) {
  if (stage !== 'wipe') return
  if (firstDraw) {
    firstDraw = false
    $('guide').style.opacity = 0
  }
  const r = radius || Math.min(Math.min(W, H) * 0.26, Math.max(52, Math.sqrt(W * H) * 0.139))
  const count = from ? Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / (r * 0.28)) : 1
  for (let n = 1; n <= count; n++) {
    const x = from ? from.x + ((p.x - from.x) * n) / count : p.x,
      y = from ? from.y + ((p.y - from.y) * n) / count : p.y
    const u = x / W,
      v = y / H
    erase(x, y, r)
    trail.push([u, v, r / Math.sqrt(W * H)])
    const dx = (r * 0.87) / W,
      dy = (r * 0.87) / H
    for (let j = Math.max(0, Math.floor((v - dy) * rows)); j < Math.min(rows, (v + dy) * rows); j++) {
      for (let i = Math.max(0, Math.floor((u - dx) * cols)); i < Math.min(cols, (u + dx) * cols); i++) {
        const id = j * cols + i
        if (!coverage[id] && (((i + 0.5) / cols - u) / dx) ** 2 + (((j + 0.5) / rows - v) / dy) ** 2 <= 1) {
          coverage[id] = 1
          cleared++
        }
      }
    }
  }
  burst(p.x, p.y + r * 0.6, 8, 145)
  progress()
  if (clock - lastRustle > 0.108) {
    musicBox.hush(0.2, 0.058, 4200)
    lastRustle = clock
  }
  if (cleared >= coverage.length * wipeTarget) {
    burst(p.x, p.y, 65, 235)
    setStage('show')
    if (stream) spatial.reset()
    elapsed = 0
    audioTime = musicBox.time
    musicBox.start()
  }
}
function fan() {
  setStage('fan')
  fanTime = 0
  musicBox.gentle(false)
  musicBox.hush(0.4, 0.24)
  deal()
  cardGuide()
}
function reshuffle() {
  if (drawing || stage !== 'fan' || fanTime < 1.05) return
  fan()
  musicBox.bell()
}
$('shuffle').onclick = reshuffle
function cardGuide() {
  if (stage !== 'fan' || drawing) return
  $('message').innerHTML =
    '选一张圣诞贺卡<small>' +
    (fanFolded
      ? '张开手掌或轻点牌叠展开'
      : handOn
        ? hover >= 0
          ? '捏合拇指与食指，或保持指向约一秒'
          : '握拳收拢 · 张掌展开 · 食指选卡'
        : quickHands
          ? '挥手选卡 · 在卡前轻晃一秒或轻点两次'
          : picked < 0
            ? '轻点两次抽卡 · 顶部可开启手势'
            : '再点一次翻开，或换一张') +
    '</small>'
}
function choose(i) {
  if (drawing) return
  if (stage !== 'fan' || fanTime < 0.98) return
  if (fanFolded) {
    foldFan(false)
    return
  }
  if (picked !== i) {
    highlight(i)
    cardGuide()
    musicBox.chime(15, 0, 0.07)
    return
  }
  lift(i)
}
function openBook() {
  musicBox.chime(19)
  musicBox.gentle(true)
  setStage('open')
  $('message').innerHTML =
    '<div class="kicker"><i></i>A WISH FOR YOU<i></i></div><strong>圣诞快乐</strong><small></small>'
  openTime = 0
  floating.clear()
  spatial.centerCard()
  reveal()
  cardInstructions()
}
function cardInstructions() {
  if (stage !== 'open' || xrActive) return
  $('marker').hidden = !stream || front || !book.hidden
  $('marker').textContent = table.active ? '退出定位' : '桌面定位'
  $('recenter').hidden = table.active || !stream
  if (table.active) $('motion').hidden = true
  $('message').querySelector('small').textContent = !book.hidden
    ? '当前设备使用平面贺卡'
    : table.active
      ? table.hint
      : '左右拖动环看 · 上下调整俯角'
}
$('fold').onclick = () => foldBook(!bookFolded)
$('readWish').onclick = () => {
  const lines = wishes[active.id]
  panel(
    themes[active.theme][3],
    '<div class="letter">' + lines.slice(0, 3).join('<br>') + '<p>' + lines[3] + '</p></div>',
    [['回到贺卡']],
  )
}
$('again').onclick = fan
$('replay').onclick = beginWipe
$('save').onclick = async () => {
  $('save').disabled = true
  try {
    const data = await postcard(active)
    if (stage !== 'open') return
    panel(
      themes[active.theme][3],
      '<img alt="圣诞贺卡" src="' +
        data +
        '"><p style="text-align:center">可长按图片保存，或下载高清原图</p>',
      [['下载贺卡', data], ['返回贺卡']],
    )
  } catch {
    notify('图片生成失败，请截图保存')
  } finally {
    $('save').disabled = false
  }
}
let groundTap
world.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.card')) {
    lastAction = clock + 0.85
    resetHand()
  }
  if (e.target.closest('button,a,label,input,#distance') || touchId !== null) return
  if (stage === 'open' && bookFolded) foldBook(false)
  touchId = e.pointerId
  world.setPointerCapture(touchId)
  lastTouch = { x: e.clientX, y: e.clientY }
  lastAction = clock
  if (stage === 'wipe') {
    snowBrush.reset()
    wipeAt(lastTouch, null)
  }
  if (quickHands) $('pointer').hidden = true
  groundTap = holding && !table.active && !palmMode ? lastTouch : null
  if (stage === 'show' && elapsed >= 3.2) {
    musicBox.bell()
    shake = elapsed
  }
})
world.addEventListener('pointermove', (e) => {
  if (e.pointerId !== touchId) return
  const p = { x: e.clientX, y: e.clientY }
  if (groundTap && Math.hypot(p.x - groundTap.x, p.y - groundTap.y) > 8) groundTap = null
  if (stage === 'wipe') wipeAt(p, lastTouch)
  else if (stage === 'show') spin += (p.x - lastTouch.x) * 0.008
  if (stage === 'open') spatial.orbit(p.x - lastTouch.x, p.y - lastTouch.y)
  lastTouch = p
  lastAction = clock
})
function release(e) {
  if (e.pointerId !== touchId) return
  if (holding && groundTap && e.type === 'pointerup') {
    placeTree(
      Math.max(0.08, Math.min(0.92, groundTap.x / W)),
      Math.max(0.35, Math.min(0.88, groundTap.y / H)),
    )
  }
  groundTap = null
  touchId = null
  lastTouch = null
  turnTarget = 0
}
world.addEventListener('pointerup', release)
world.addEventListener('pointercancel', release)
world.addEventListener('lostpointercapture', release)
function resize() {
  resizeScene()
  if (stream) spatial.reset()
  if (stage === 'wipe') {
    paintSnow()
    for (const [x, y, r] of trail) erase(x * W, y * H, r * Math.sqrt(W * H))
  }
}
window.addEventListener('resize', resize)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) musicBox.pause()
  else if (stage !== 'home' || musicBox.playing) {
    musicBox.unlock()
    frameTime = 0
    audioTime = musicBox.time
    resetHand()
    if (stream && camera.paused)
      camera.play().catch(() => {
        stopStream()
        notify('摄像头已暂停，点击顶部「开启手势」重新连接')
      })
  }
})
window.addEventListener('pagehide', home)
function render(now) {
  const delta = frameTime ? (now - frameTime) / 1000 : 0
  const dt = Math.min(0.08, delta)
  frameTime = now
  clock += dt
  if (delta > 0.038) lowFrames++
  else lowFrames = Math.max(0, lowFrames - 1)
  if (lowFrames > 22) {
    quality = 0.58
    lowFrames = 0
  }
  if (xrActive) {
    requestAnimationFrame(render)
    return
  }
  musicBox.tick()
  capture.sync()
  if (stream) flow.tick(now)
  ctx.clearRect(0, 0, W, H)
  if (stage === 'home' || stage === 'waiting') {
    openingSky(clock)
    tree(clock, 1, 0, true)
  } else if (stage === 'wipe' && stream && world.classList.contains('live')) {
    // Reveal the same 3D tree beneath the erasable snow.
    drawTrackedTree(dt, 0)
  } else if (stage !== 'wipe') {
    const time = musicBox.time,
      old = elapsed
    if (!holding) {
      const step = time !== null && audioTime !== null ? time - audioTime : dt
      elapsed += step > 0 && step < 0.4 ? step : dt
    }
    if (stage === 'show' && stream && old < 2.55 && elapsed >= 2.55) enterPalmView()
    audioTime = time
    frost.style.opacity = 1 - ease(elapsed / 1.35)
    if (elapsed >= 3.2 && elapsed < 9.6 && Math.floor((elapsed - 3.2) * 5) > Math.floor((old - 3.2) * 5))
      musicBox.hush(0.12, 0.047, 390)
    if (old < 9.63 && elapsed >= 9.63) {
      shake = elapsed
      musicBox.bell()
    }
    if (old < 11.2 && elapsed >= 11.2) {
      musicBox.pop()
      burst(W * 0.5 + Math.min(W / 365, H / 702) * 78, H * 0.68, 108, Math.min(H * 0.69, 570), true)
    }
    if (stage === 'show' && elapsed >= 11.56) fan()
    const away = ease((elapsed - 11.35) / 1.06),
      opening = ease((elapsed - 11.2) / 0.48)
    const sky = stage === 'fan' || stage === 'open' ? ease((elapsed - 11.56) / 0.95) : 0
    if (stage !== 'open' && (sky < 1 || stream)) {
      if (sky < 1) parade(elapsed, dt, away, false, opening)
      drawTrackedTree(dt, away)
      if (sky < 1) parade(elapsed, dt, away, true, opening)
    }
    if (sky > 0) cardSky(clock, sky)
    if (stage === 'fan') {
      if (drawing) {
        drawTime += dt
        flyCard()
      }
      const prev = fanTime
      fanTime += dt
      if (prev < 0.3 && fanTime >= 0.3) musicBox.hush(0.31, 0.19)
    }
    if (stage === 'open') {
      const prev = openTime
      openTime += dt
      if (prev < 0.37 && openTime >= 0.37) musicBox.hush(0.41, 0.21, 1450)
      if (prev < 1.4 && openTime >= 1.4) {
        musicBox.chime(12)
        musicBox.chime(19, 0.17)
        musicBox.chime(24, 0.3)
      }
      animateFold(dt)
      if (!spatial.drawCard(clock, foldProgress(), active)) drawBook()
      if (openTime >= 2.15) $('finish').hidden = false
    }
  }
  capture.veil()
  weather(clock, dt)
  capture.compose()
  trackHand(now)
  requestAnimationFrame(render)
}
