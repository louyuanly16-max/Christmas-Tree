// A shared 3D tree for the inline camera and immersive WebXR. Column-major matrices.
const spatial = (() => {
  const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  const mul = (a, b) =>
    b.map((_, i) => {
      const j = i % 4,
        k = i - j
      return a[j] * b[k] + a[j + 4] * b[k + 1] + a[j + 8] * b[k + 2] + a[j + 12] * b[k + 3]
    })
  function move(x, y, z) {
    const m = I()
    m[12] = x
    m[13] = y
    m[14] = z
    return m
  }
  function turn(a, i, j) {
    const m = I()
    m[i * 5] = m[j * 5] = cos(a)
    m[i * 4 + j] = sin(a)
    m[j * 4 + i] = -sin(a)
    return m
  }
  const clampTo = (v, b) => Math.max(-b, Math.min(b, v))
  const signed = (a) => Math.atan2(sin(a), cos(a))
  let geometry,
    renderer,
    failed = false
  function createRenderer() {
    const canvas = document.createElement('canvas')
    const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true })
    if (!gl) throw Error('WebGL unavailable')
    const program = gl.createProgram()
    function shader(type, source) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
      gl.attachShader(program, shader)
    }
    shader(
      gl.VERTEX_SHADER,
      `
    attribute vec3 position, tint;
    attribute float radius;
    uniform mat4 mvp;
    uniform float time, focal, grow;
    varying vec3 rgb;
    varying float light;
    void main(){
      vec3 p=position;
      p.y *= grow;
      p.xz *= 0.28 + 0.72 * grow;
      gl_Position=mvp*vec4(p,1.);
      rgb=tint;
      light=0.8+0.2*sin(time*2.3+position.x*98.+position.z*153.+position.y*11.);
      gl_PointSize=clamp(radius*focal*7.2/max(0.05,gl_Position.w),2.,160.);
    }`,
    )
    shader(
      gl.FRAGMENT_SHADER,
      `
    precision mediump float;
    uniform float mode;
    varying vec3 rgb;
    varying float light;
    void main(){
      if(mode<0.5) gl_FragColor=vec4(rgb,1.);
      else if(mode<1.5){
        float d=length(gl_PointCoord-vec2(.5))*2.;
        float a=light*(1.-smoothstep(0.,.22,d)+.38*pow(max(0.,1.-d),2.8));
        gl_FragColor=vec4(rgb*a,a);
      }else{
        float a=rgb.r;
        gl_FragColor=vec4(vec3(.047,.042,.105)*a+vec3(1.,.62,.36)*rgb.g,a+rgb.g);
      }
    }`,
    )
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    const loc = (k) => gl.getUniformLocation(program, k)
    const matrix = loc('mvp'),
      time = loc('time'),
      mode = loc('mode'),
      focal = loc('focal'),
      grow = loc('grow')
    const attributes = ['position', 'tint', 'radius'].map((k) => gl.getAttribLocation(program, k))
    const data = [],
      rgb = (color) => [0, 2, 4].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
    if (!geometry) geometry = buildFir()
    const disk = (i, r) => [r * cos((i * tau) / 64), 0.002, r * sin((i * tau) / 64)]
    // Feathered contact shadow with a subtle pool of warm reflected light.
    const rings = [
      [0, 0.78, 0],
      [0.105, 0.66, 0.04],
      [0.24, 0.43, 0.09],
      [0.43, 0.2, 0.13],
      [0.54, 0.09, 0.065],
      [0.72, 0, 0],
    ]
    function shadePoint(i, k) {
      const [r, alpha, gold] = rings[k]
      const p = disk(i, r)
      data.push(...p, alpha, gold, 0, 0)
    }
    for (let i = 0; i < 64; i++)
      for (let k = 1; k < rings.length; k++) {
        shadePoint(i, k - 1)
        shadePoint(i, k)
        shadePoint(i + 1, k)
        shadePoint(i, k - 1)
        shadePoint(i + 1, k)
        shadePoint(i + 1, k - 1)
      }
    const base = data.length / 7
    for (const { points, color } of geometry.faces) {
      const [a, b, c] = points
      const [x, y, z] = b.map((v, i) => v - a[i]),
        [u, v, w] = c.map((v, i) => v - a[i])
      const nx = y * w - z * v,
        ny = z * u - x * w,
        nz = x * v - y * u
      const shade =
        0.74 + 0.31 * Math.abs((-0.35 * nx + 0.8 * ny + 0.46 * nz) / (Math.hypot(nx, ny, nz) || 1))
      const color3 = rgb(color).map((v) => v * shade)
      for (const p of points) data.push(...p, ...color3, 0)
    }
    const sparkle = data.length / 7
    for (const [p, color, r] of geometry.lights) data.push(...p, ...rgb(color), r)
    const end = data.length / 7
    for (let i = 0; i < 64; i++)
      for (const p of [
        disk(i, 0.16),
        disk(i + 1, 0.16),
        disk(i, 0.171),
        disk(i, 0.171),
        disk(i + 1, 0.16),
        disk(i + 1, 0.171),
      ])
        data.push(...p, 0.64, 1, 0.86, 0)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    function draw(mvp, t, height, progress, reticle = false) {
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      attributes.forEach((id, i) => {
        gl.enableVertexAttribArray(id)
        gl.vertexAttribPointer(id, i === 2 ? 1 : 3, gl.FLOAT, false, 28, i * 12)
      })
      gl.uniformMatrix4fv(matrix, false, mvp)
      gl.uniform1f(time, t)
      gl.uniform1f(focal, height)
      gl.uniform1f(grow, progress)
      gl.enable(gl.DEPTH_TEST)
      if (reticle) {
        gl.uniform1f(mode, 0)
        gl.drawArrays(gl.TRIANGLES, end, data.length / 7 - end)
        return
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform1f(mode, 2)
      gl.drawArrays(gl.TRIANGLES, 0, base)
      gl.disable(gl.BLEND)
      gl.uniform1f(mode, 0)
      gl.drawArrays(gl.TRIANGLES, base, sparkle - base)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.depthMask(false)
      gl.uniform1f(mode, 1)
      gl.drawArrays(gl.POINTS, sparkle, end - sparkle)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
    }
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault()
      renderer = null
    })
    return { gl, canvas, draw }
  }
  let zero = null,
    reading = null,
    listening = false,
    granted = false
  const orient = (e) => {
    if (e.beta == null || e.gamma == null) return
    const unit = PI / 180,
      a = (e.alpha || 0) * unit,
      b = e.beta * unit,
      g = e.gamma * unit
    const screenAngle = (window.screen.orientation?.angle ?? window.orientation ?? 0) * unit
    const yaw = a + Math.atan2(sin(g), sin(b) * cos(g))
    const pitch = Math.asin(clampTo(-cos(b) * cos(g), 1))
    const roll = signed(Math.atan2(-cos(b) * sin(g), sin(b)) - screenAngle)
    if (Math.abs(pitch) > 1.43) return
    reading = { yaw, pitch, roll, screenAngle }
    if (!zero || zero.screenAngle !== screenAngle) reset()
    if (!$('motion').hidden) $('motion').hidden = true
  }
  function reset() {
    zero = reading
    offset.x = offset.y = parallax = 0
    zoom = 1
    lastReading = null
    flow.reset()
  }
  function stop() {
    window.removeEventListener('deviceorientation', orient)
    zero = reading = null
    reset()
    listening = false
    $('motion').hidden = true
  }
  function listen() {
    if (listening || !window.DeviceOrientationEvent) return
    window.addEventListener('deviceorientation', orient)
    listening = true
  }
  function start() {
    stop()
    if (front) return
    if (granted || typeof window.DeviceOrientationEvent?.requestPermission !== 'function') listen()
  }
  $('motion').onclick = async () => {
    try {
      if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') throw Error('denied')
      granted = true
      if (stream && !front) {
        listen()
        notify('已允许转向，缓慢左右转动手机查看树的侧面')
      }
    } catch {
      notify('未获得方向权限，仍可拖动转动圣诞树')
    }
  }
  function ready() {
    $('motion').hidden =
      front || granted || !!reading || typeof window.DeviceOrientationEvent?.requestPermission !== 'function'
  }
  const offset = { x: 0, y: 0 }
  let zoom = 1,
    lastReading = null,
    parallax = 0
  function angles() {
    if (!reading || front || !zero || palmMode) return { yaw: 0, pitch: 0, roll: 0 }
    return {
      yaw: signed(reading.yaw - zero.yaw),
      pitch: reading.pitch - zero.pitch,
      roll: signed(reading.roll - zero.roll),
    }
  }
  function focus() {
    const [vw, vh] = capture.layout()
    return Math.max(vw, vh) * 0.82
  }
  function observe(m) {
    if (front || palmMode || stage === 'wipe') return
    const a = angles(),
      prev = lastReading
    lastReading = a
    if (!m || !prev) return
    const focal = focus()
    const dx = focal * signed(a.yaw - prev.yaw),
      dy = focal * (a.pitch - prev.pitch)
    // Translation left over after device rotation supplies small lateral parallax.
    // On devices with no gyro the image itself drives the full displacement.
    const residual = (pixel, gyro) => {
      if (!reading) return pixel
      if (Math.abs(gyro) > Math.max(5, Math.abs(pixel) * 1.6)) return 0
      return (pixel - gyro) * (Math.abs(gyro) < 1 ? 0.95 : 0.36)
    }
    const tx = residual(m.x, dx),
      ty = residual(m.y, dy)
    offset.x = clampTo(offset.x + tx, W * 1.45)
    offset.y = clampTo(offset.y + ty, H * 1.35)
    parallax = clampTo(parallax + tx / focal, 1)
    zoom = Math.max(0.6, Math.min(1.7, zoom * (1 + m.zoom * 0.8)))
  }
  function scale(k) {
    const mat = I()
    mat[0] = mat[5] = mat[10] = k
    return mat
  }
  function frame() {
    const focal = focus()
    const fy = (2 * focal) / H
    const size = Math.min(H * 0.335, W * 0.707) * pose.scale * zoom
    const depth = (focal * 1.52) / size
    const a = angles()
    const projection = [(fy * H) / W, 0, 0, 0, 0, fy, 0, 0, 0, 0, -1.001, -1, 0, 0, -0.06, 0]
    const base = move(
      (((pose.x - 0.5) * W + offset.x) * depth) / focal,
      (((0.5 - pose.y) * H - offset.y) * depth) / focal,
      -depth,
    )
    const rotation = mul(turn(a.roll, 0, 1), mul(turn(a.pitch, 1, 2), turn(-a.yaw, 2, 0)))
    const camera = mul(projection, rotation)
    const pitch = palmMode ? 0.24 : Math.max(0.06, Math.min(0.83, zero ? -zero.pitch : 0.21))
    const floor = mul(mul(camera, base), turn(pitch, 1, 2))
    const tree = mul(floor, turn(spin + parallax, 2, 0))
    const paper = mul(mul(camera, base), mul(move(0, 0.56, depth * 0.22), turn(parallax * 0.75, 2, 0)))
    const span = (Math.min(W, H * 0.81) * 0.87 * (depth * 0.78)) / (focal * zoom)
    return { tree, paper, span, focal }
  }
  function drawView(t, progress, away) {
    if (progress <= 0) return false
    const { tree, paper, span, focal } = frame()
    const dealing = stage === 'fan' || stage === 'open'
    if (dealing) floating.update(paper, span, t)
    if (failed) return false
    try {
      if (!renderer) renderer = createRenderer()
      const { canvas, gl, draw } = renderer
      const dpr = Math.min(D, 1330 / Math.max(H, W))
      const width = Math.round(W * dpr),
        height = Math.round(H * dpr)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      draw(tree, t, focal * dpr, ease(progress))
      ctx.save()
      ctx.globalAlpha *= ease(progress * 4) * (1 - away * 0.3)
      ctx.drawImage(canvas, 0, 0, W, H)
      ctx.restore()
      return true
    } catch (err) {
      console.warn('3D renderer unavailable', err)
      failed = true
      return false
    }
  }
  return { drawView, reset, start, stop, ready, createRenderer, mul, move, turn, scale, observe }
})()
