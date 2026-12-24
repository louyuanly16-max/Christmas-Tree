// Snapshot once. Gesture inference, occlusion and the visible background all use this frame.
const capture = (() => {
  const image = document.createElement('canvas'),
    source = image.getContext('2d', { alpha: false })
  let stamp = -1,
    lastChange = 0,
    retry = false,
    ready = false
  function clear() {
    ready = false
    stamp = -1
    lastChange = performance.now()
    retry = false
    image.width = image.height = 1
  }
  function read() {
    if (
      !stream ||
      camera.srcObject !== stream ||
      camera.readyState < 2 ||
      !camera.videoWidth ||
      !camera.videoHeight
    )
      return false
    if (ready && camera.currentTime === stamp) return true
    const k = Math.min(1, 960 / Math.max(camera.videoWidth, camera.videoHeight))
    const w = Math.round(camera.videoWidth * k),
      h = Math.round(camera.videoHeight * k)
    if (image.width !== w || image.height !== h) {
      image.width = w
      image.height = h
    }
    try {
      source.drawImage(camera, 0, 0, w, h)
    } catch {
      return false
    }
    stamp = camera.currentTime
    lastChange = performance.now()
    ready = true
    retry = false
    return true
  }
  async function play(feed) {
    clear()
    camera.muted = camera.defaultMuted = camera.playsInline = true
    camera.srcObject = feed
    const start = performance.now()
    let error
    camera.play().catch((e) => {
      error = e
    })
    while (stream === feed) {
      if (error) throw error
      if (!camera.paused && read()) return
      if (performance.now() - start > 7500) throw Error('Camera frame timeout')
      await new Promise((resolve) => setTimeout(resolve, 45))
    }
  }
  function layout() {
    const scale = Math.max(W / image.width, H / image.height)
    return [image.width * scale, image.height * scale]
  }
  function sync() {
    if (!stream || !world.classList.contains('live') || document.hidden) return
    read()
    const stall = performance.now() - lastChange
    if (stall > 1600 && !retry) {
      retry = true
      camera.play().catch(() => {})
    }
    if (stall > 5000) {
      stopStream()
      notify('镜头没有返回画面，请点顶部「开启手势」重连', 5000)
    }
  }
  function veil() {
    if (!ready || !stream || !world.classList.contains('live')) return
    const opacity = Number(frost.style.opacity)
    if (opacity > 0) {
      ctx.save()
      ctx.globalAlpha = opacity * 0.93
      ctx.drawImage(frost, 0, 0, W, H)
      ctx.restore()
    }
  }
  function compose() {
    if (!ready || !stream || !world.classList.contains('live')) return
    ctx.save()
    ctx.globalCompositeOperation = 'destination-over'
    const drawingCards = stage === 'fan' || stage === 'open'
    if (drawingCards) {
      const shade = ctx.createRadialGradient(W * 0.54, H * 0.48, 0, W * 0.54, H * 0.48, Math.max(W, H) * 0.65)
      shade.addColorStop(0, '#43235e09')
      shade.addColorStop(0.56, '#18133b1a')
      shade.addColorStop(1, '#0c12315a')
      ctx.fillStyle = shade
    } else ctx.fillStyle = stage === 'wipe' ? '#1715360c' : '#08071a0a'
    ctx.fillRect(0, 0, W, H)
    const [vw, vh] = layout()
    ctx.translate(W / 2, H / 2)
    ctx.scale(front ? -1 : 1, 1)
    ctx.drawImage(image, -vw / 2, -vh / 2, vw, vh)
    ctx.restore()
  }
  camera.addEventListener('webkitbeginfullscreen', () => camera.webkitExitFullscreen?.())
  return {
    image,
    play,
    sync,
    veil,
    compose,
    layout,
    clear,
    get stamp() {
      return stamp
    },
  }
})()
