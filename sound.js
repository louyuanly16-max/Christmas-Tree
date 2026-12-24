// Music box arrangement of J. L. Pierpont's Jingle Bells, 150 bpm.
const musicBox = (() => {
  let ac,
    master,
    band,
    noise,
    epoch = 0,
    next = 0,
    playing = false,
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
  function unlock() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)()
        master = ac.createGain()
        master.gain.value = muted ? 0 : 0.58
        master.connect(ac.destination)
        noise = ac.createBuffer(1, ac.sampleRate * 0.42, ac.sampleRate)
        const samples = noise.getChannelData(0)
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      }
      if (ac.state !== 'running') ac.resume().catch(() => {})
    } catch {
      ac = null
    }
  }
  function tone(freq, at, dur, vol, out = master, to = 0) {
    if (!ac) return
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
    if (!ac) return
    const f = 523.251 * Math.pow(2, n / 12),
      at = ac.currentTime + delay
    tone(f, at, length, vol, out)
    tone(f * 2.01, at, length * 0.63, vol * 0.35, out)
    tone(f * 3.97, at, 0.22, vol * 0.09, out)
  }
  function hush(len = 0.24, vol = 0.13, f = 2700) {
    if (!ac) return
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
  function stop() {
    playing = false
    if (band) {
      band.gain.setTargetAtTime(0, ac.currentTime, 0.05)
      band = null
    }
  }
  function start() {
    stop()
    if (!ac) return
    band = ac.createGain()
    band.connect(master)
    epoch = ac.currentTime
    next = 0
    playing = true
    soft = false
    band.gain.setValueAtTime(0.03, epoch)
    band.gain.linearRampToValueAtTime(0.88, epoch + 3.2)
    ;[0, 4, 7, 12, 16, 19, 24].forEach((n, i) => chime(n, i * 0.09, 0.14))
    tick()
  }
  function tick() {
    if (!ac || !playing) return
    const now = ac.currentTime - epoch
    while (next * beat < now + 0.15) {
      const delay = next * beat - now,
        k = (next - 8) % 64
      if (delay >= -0.06) {
        const time = Math.max(delay, 0)
        const n = k < 0 ? [0, 4, 7, 12, 11, 7, 2, 7][next] : melody[k]
        const bass = k < 0 ? 0 : [0, 0, 5, 7, 0, 0, 5, k < 60 ? 7 : 0][Math.floor(k / 8)]
        if (n !== null) chime(n + (soft ? 12 : 0), time, soft ? 0.092 : 0.18, band, soft ? 1.84 : 1.05)
        if (next % 2 === 0) chime(bass - 24, time, 0.104, band, 1.2)
        else chime(bass - 5, time, 0.047, band, 0.55)
        if (k >= 0 && next < 24) chime(31, time, 0.018, band, 0.16)
      }
      next++
    }
  }
  return {
    unlock,
    tick,
    start,
    stop,
    chime,
    hush,
    get time() {
      return ac?.state === 'running' ? ac.currentTime : null
    },
    pause() {
      ac?.suspend().catch(() => {})
    },
    toggle() {
      muted = !muted
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.58, ac.currentTime, 0.03)
      return muted
    },
    gentle(v) {
      soft = v
    },
    bell() {
      chime(19, 0, 0.13)
      chime(24, 0.12, 0.1)
      chime(28, 0.22, 0.08)
    },
    pop() {
      if (ac) tone(170, ac.currentTime, 0.29, 0.42, master, 610)
      hush(0.31, 0.27, 4100)
    },
  }
})()
