// J. L. Pierpont, Jingle Bells (The One Horse Open Sleigh, 1857). Public-domain chorus.
const musicBox = (() => {
  let ac,
    master,
    band,
    noise,
    epoch = 0,
    next = 0,
    requested = false,
    pending = false,
    nativePlaying = false,
    attempt = 0,
    timer,
    soft = false,
    muted = false
  const beat = 0.4,
    melody = [
      4,
      4,
      4,
      null,
      4,
      4,
      4,
      null,
      4,
      7,
      0,
      2,
      4,
      null,
      null,
      null,
      5,
      5,
      5,
      5,
      5,
      4,
      4,
      4,
      4,
      2,
      2,
      4,
      2,
      null,
      7,
      null,
      4,
      4,
      4,
      null,
      4,
      4,
      4,
      null,
      4,
      7,
      0,
      2,
      4,
      null,
      null,
      null,
      5,
      5,
      5,
      5,
      5,
      4,
      4,
      4,
      7,
      7,
      5,
      2,
      0,
      null,
      null,
      null,
    ]
  // Native media can use the phone's media channel even when Web Audio
  // is interrupted by the camera, the silent switch or a browser policy.
  const carol = document.getElementById('carol')
  function audible() {
    return (
      requested &&
      !muted &&
      !document.hidden &&
      ((nativePlaying && !carol.paused) || (!!band && ac?.state === 'running'))
    )
  }
  function update() {
    const on = audible()
    const retry = requested && !on && !muted && !pending && !document.hidden
    const button = document.getElementById('sound')
    button.classList.toggle('off', muted || retry)
    button.setAttribute('aria-pressed', String(on))
    button.setAttribute('aria-label', on ? '关闭音乐' : retry ? '重试播放音乐' : '播放 Jingle Bells')
    document.getElementById('audioHint').textContent = retry
      ? '点按恢复音乐'
      : pending && !on
        ? '音乐加载中'
        : !requested && !muted
          ? '点按听音乐'
          : ''
    document.getElementById('xrSound').textContent = on ? '关闭音乐' : retry ? '重试音乐' : '开启音乐'
  }
  // Safari exposes the audio category separately from the Web Audio context.
  // Release the playback category on mute, backgrounding or exit.
  function mediaSession(active) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = active ? 'playback' : 'auto'
    } catch {}
  }
  function unlock() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)()
        ac.onstatechange = update
        master = ac.createGain()
        master.gain.value = muted ? 0 : 0.58
        master.connect(ac.destination)
        noise = ac.createBuffer(1, ac.sampleRate * 0.42, ac.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      if (ac.state !== 'running') ac.resume().catch(update)
    } catch {
      ac = null
    }
  }
  function tone(freq, at, dur, vol, out = master, to = 0) {
    if (!ac || muted) return
    const o = ac.createOscillator(),
      g = ac.createGain()
    o.frequency.value = freq
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(vol, at + 0.009)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g).connect(out)
    o.start(at)
    o.stop(at + dur + 0.02)
  }
  function chime(n, delay = 0, vol = 0.23, out = master, length = 1.25) {
    if (!ac || muted) return
    const f = 523.251 * Math.pow(2, n / 12),
      at = ac.currentTime + delay
    tone(f, at, length, vol, out)
    tone(f * 2.01, at, length * 0.63, vol * 0.35, out)
    tone(f * 3.97, at, 0.22, vol * 0.09, out)
  }
  function hush(len = 0.24, vol = 0.13, f = 2700) {
    if (!ac || muted) return
    const src = ac.createBufferSource(),
      g = ac.createGain(),
      b = ac.createBiquadFilter()
    src.buffer = noise
    b.type = 'bandpass'
    b.frequency.value = f
    g.gain.value = 0.001
    g.gain.linearRampToValueAtTime(vol, ac.currentTime + 0.024)
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + len)
    src.connect(b).connect(g).connect(master)
    src.start()
    src.stop(ac.currentTime + len)
  }
  function stopBand() {
    if (band) {
      band.gain.setTargetAtTime(0, ac.currentTime, 0.05)
      const previous = band
      setTimeout(() => previous.disconnect(), 500)
      band = null
    }
  }
  function backup(id) {
    if (id !== attempt || !requested || muted || document.hidden || nativePlaying) return
    clearTimeout(timer)
    pending = false
    if (!ac || band) return update()
    band = ac.createGain()
    band.connect(master)
    epoch = ac.currentTime
    next = 0
    update()
    band.gain.setValueAtTime(0.88, epoch)
    tick()
  }
  carol.addEventListener('playing', () => {
    if (!requested || muted || document.hidden) {
      carol.pause()
      return
    }
    if (carol.paused) return
    clearTimeout(timer)
    nativePlaying = true
    pending = false
    stopBand()
    update()
  })
  carol.addEventListener('pause', () => {
    if (!carol.paused) return
    nativePlaying = false
    update()
  })
  carol.addEventListener('waiting', () => {
    if (!nativePlaying) return
    nativePlaying = false
    const id = attempt
    timer = setTimeout(() => backup(id), 2200)
    update()
  })
  carol.addEventListener('error', () => {
    nativePlaying = false
    backup(attempt)
  })
  function resume() {
    if (!requested || muted || document.hidden) return
    mediaSession(true)
    unlock()
    if (pending || (nativePlaying && !carol.paused)) return
    const id = ++attempt
    pending = true
    nativePlaying = false
    clearTimeout(timer)
    timer = setTimeout(() => backup(id), 2200)
    update()
    // Call play synchronously inside the tap, before camera or XR permission dialogs.
    try {
      if (carol.error) carol.load()
      carol.play()?.catch(() => backup(id))
    } catch {
      backup(id)
    }
  }
  function start() {
    if (!requested) soft = false
    requested = true
    resume()
    update()
  }
  function pause() {
    ++attempt
    clearTimeout(timer)
    nativePlaying = pending = false
    carol.pause()
    stopBand()
    ac?.suspend().catch(() => {})
    mediaSession(false)
    update()
  }
  function stop() {
    requested = false
    pause()
    carol.currentTime = 0
    gentle(false)
  }
  function gentle(v) {
    soft = v
    // iOS may leave media volume entirely under hardware control.
    try {
      carol.volume = v ? 0.57 : 0.88
    } catch {}
  }
  function toggle() {
    if (audible() || (pending && !muted)) {
      muted = true
      if (master) master.gain.value = 0
      pause()
    } else {
      muted = false
      if (master) master.gain.value = 0.58
      start()
    }
    return muted
  }
  function tick() {
    if (!band || ac.state !== 'running') return
    const now = ac.currentTime - epoch
    while (next * beat < now + 0.15) {
      const delay = next * beat - now,
        k = next % melody.length
      if (delay >= -0.06) {
        const time = Math.max(delay, 0)
        const n = melody[k]
        const bass = [0, 0, 5, 7, 0, 0, 5, k < 60 ? 7 : 0][Math.floor(k / 8)]
        if (n !== null) chime(n, time, soft ? 0.13 : 0.225, band, 1.22)
        if (next % 2 === 0) chime(bass - 24, time, 0.104, band, 1.2)
        else chime(bass - 5, time, 0.047, band, 0.55)
        if (k >= 0 && next < 24) chime(31, time, 0.018, band, 0.16)
      }
      next++
    }
  }
  // Recover on the next real interaction if the browser blocked both paths.
  function retry(e) {
    if (!requested || muted || pending || audible() || e.target.closest?.('#sound,#xrSound')) return
    resume()
  }
  document.addEventListener('touchend', retry, { passive: true })
  document.addEventListener('click', retry, true)
  document.addEventListener('WeixinJSBridgeReady', resume)
  window.addEventListener('focus', resume)
  gentle(false)
  return {
    tick,
    start,
    stop,
    chime,
    hush,
    get playing() {
      return audible()
    },
    get muted() {
      return muted
    },
    get time() {
      return ac?.state === 'running' ? ac.currentTime : nativePlaying ? carol.currentTime : null
    },
    pause,
    resume,
    toggle,
    gentle,
    bell() {
      chime(19, 0, 0.13)
      chime(24, 0.12, 0.1)
      chime(28, 0.22, 0.08)
    },
    pop() {
      if (ac && !muted) tone(170, ac.currentTime, 0.29, 0.42, master, 610)
      hush(0.31, 0.27, 4100)
    },
  }
})()
