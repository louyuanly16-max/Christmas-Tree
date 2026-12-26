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
  let airborne = false,
    liftAmount = 0
  function floatTree(value) {
    airborne = value
    for (const id of ['liftTree', 'xrLift']) {
      $(id).setAttribute('aria-pressed', String(value))
      $(id).textContent = value ? '落地' : '悬浮'
    }
  }
  $('liftTree').onclick = $('xrLift').onclick = () => floatTree(!airborne)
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
      if(radius<0.){
        // Snow drifts through the same volume as the branches. tint stores
        // fall speed, phase and flake type for this section of the buffer.
        float phase=mod(position.y-time*tint.x,2.12);
        p.y=phase;
        p.x+=.074*sin(tint.y+time*.92)+.09*(1.-phase);
        p.z+=.058*cos(tint.y+time*.72);
        gl_Position=mvp*vec4(p,1.);
        gl_PointSize=clamp(-radius*focal/max(.1,gl_Position.w),2.,68.);
        float a=tint.y+time*.47;
        rgb=vec3(sin(a),cos(a),tint.z);
        light=smoothstep(.0,.23,phase)*(1.-smoothstep(1.82,2.12,phase));
        return;
      }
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
    uniform sampler2D snowflake;
    varying vec3 rgb;
    varying float light;
    void main(){
      if(mode<0.5) gl_FragColor=vec4(rgb,1.);
      else if(mode<1.5){
        float d=length(gl_PointCoord-vec2(.5))*2.;
        float a=light*(1.-smoothstep(0.,.22,d)+.38*pow(max(0.,1.-d),2.8));
        gl_FragColor=vec4(rgb*a,a);
      }else if(mode>2.5){
        vec2 uv=gl_PointCoord-vec2(.5);
        float a;
        if(rgb.z>.5){
          vec2 q=mat2(rgb.y,-rgb.x,rgb.x,rgb.y)*uv+vec2(.5);
          a=texture2D(snowflake,clamp(q,0.,1.)).a*.86;
        }else{
          float d=length(uv);
          a=.66*(1.-smoothstep(.04,.32,d))+.16*(1.-smoothstep(.05,.5,d));
        }
        a*=light;
        gl_FragColor=vec4(vec3(.89,.96,1.)*a,a);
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
    const snowStart = data.length / 7
    const flakes = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, flakes)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, crystal)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.generateMipmap(gl.TEXTURE_2D)
    for (let i = 0; i < 126; i++) {
      const angle = i * 2.4,
        distance = 0.23 + 0.87 * Math.sqrt(random())
      const crystalFlake = i % 7 === 0
      data.push(
        cos(angle) * distance,
        random() * 2.12,
        sin(angle) * distance,
        0.13 + random() * 0.21,
        random() * tau,
        crystalFlake ? 1 : 0,
        -(crystalFlake ? 0.061 + random() * 0.041 : 0.014 + random() * 0.026),
      )
    }
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    function draw(mvp, t, height, progress, reticle = false, falling = false) {
      gl.useProgram(program)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, flakes)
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
        gl.drawArrays(gl.TRIANGLES, end, snowStart - end)
        return
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.uniform1f(mode, 2)
      gl.drawArrays(gl.TRIANGLES, 0, base)
      gl.disable(gl.BLEND)
      liftAmount += ((airborne && !palmMode ? 1 : 0) - liftAmount) * 0.135
      if (liftAmount > 0.001) {
        const altitude = liftAmount * (0.27 + 0.033 * sin(t * 1.8))
        gl.uniformMatrix4fv(matrix, false, mul(mvp, move(0, altitude, 0)))
      }
      gl.uniform1f(mode, 0)
      gl.drawArrays(gl.TRIANGLES, base, sparkle - base)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.depthMask(false)
      gl.uniform1f(mode, 1)
      gl.drawArrays(gl.POINTS, sparkle, end - sparkle)
      if (falling) {
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
        gl.uniform1f(mode, 3)
        gl.drawArrays(gl.POINTS, snowStart, data.length / 7 - snowStart)
      }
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
    stable.yaw = stable.roll = 0
    flow.reset()
  }
  function stop() {
    window.removeEventListener('deviceorientation', orient)
    zero = reading = null
    floatTree(false)
    liftAmount = 0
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
        notify('已允许转向，缓慢转动手机查看侧面')
      }
    } catch {
      notify('未获得方向权限，仍可拖动查看侧面')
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
    if (front || palmMode || table.active || stage === 'wipe') return
    const a = angles(),
      prev = lastReading
    lastReading = a
    if (!m || !prev) return
    // Match real image displacement. The gyro changes the viewing angle only,
    // so turning the camera can never integrate twice into the same screen offset.
    const x = m.x + (pose.x - 0.5) * W * m.zoom
    const y = m.y + (pose.y - 0.5) * H * m.zoom
    offset.x = clampTo(offset.x + x, W * 0.78)
    offset.y = clampTo(offset.y + y, H * 0.6)
    parallax = clampTo(parallax + x / focus(), 1.3)
    zoom = Math.max(0.72, Math.min(1.32, zoom * (1 + m.zoom * 0.6)))
  }
  function scale(k) {
    const mat = I()
    mat[0] = mat[5] = mat[10] = k
    return mat
  }
  const stable = { x: 0.5, y: 0.681, yaw: 0, pitch: 0.2, roll: 0, size: 0 }
  function perspective(focal) {
    return [(2 * focal) / W, 0, 0, 0, 0, (2 * focal) / H, 0, 0, 0, 0, -1.001, -1, 0, 0, -0.06, 0]
  }
  function frame() {
    const focal = focus(),
      projection = perspective(focal)
    const a = angles()
    const nominal = Math.min(H * 0.335, W * 0.707)
    const size = Math.min(pose.scale * nominal * zoom, W * 0.94, H * 0.465)
    const depth = (focal * 1.52) / size
    const radius = size * 0.4
    const bound = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
    const x = bound(pose.x * W + offset.x, radius, W - radius)
    const y = bound(
      pose.y * H + offset.y,
      H * 0.15 + size * (1 + 0.2 * liftAmount),
      H * (palmMode ? 0.82 : 0.746),
    )
    const yaw = palmMode ? palmYaw : a.yaw + parallax
    const pitch = palmMode ? palmPitch : bound(reading ? -reading.pitch : 0.21, 0.075, 0.88)
    const roll = palmMode ? palmRoll : clampTo(a.roll, 0.38)
    const f = palmMode ? 0.8 : 0.42
    stable.x += (x / W - stable.x) * f
    stable.y += (y / H - stable.y) * f
    stable.yaw += signed(yaw - stable.yaw) * f
    stable.pitch += (pitch - stable.pitch) * f
    stable.roll += signed(roll - stable.roll) * f
    stable.size = size
    const base = move(((stable.x - 0.5) * W * depth) / focal, ((0.5 - stable.y) * H * depth) / focal, -depth)
    const tilt = mul(turn(stable.roll, 0, 1), turn(stable.pitch, 1, 2))
    let tree = mul(projection, mul(base, mul(tilt, turn(spin + stable.yaw, 2, 0))))
    let lens = focal
    if (table.active) {
      const measured = table.read(focal, performance.now())
      if (measured) table.skirt(ctx, measured, focal)
      tree = measured ? mul(projection, mul(measured, mul(scale(pose.scale), turn(spin, 2, 0)))) : null
      lens *= pose.scale
    }
    // Keep the card frame independent from the selected tree foot and palm scale.
    const paper = mul(
      projection,
      mul(
        move(0.31 * sin(a.yaw) + (offset.x / W) * 0.34, -0.04 + clampTo(-a.pitch, 0.4), -2.5),
        turn(clampTo(a.yaw, 0.55), 2, 0),
      ),
    )
    const span = (Math.min(W, H * 0.81) * 0.85 * 2.5) / focal
    return { tree, paper, span, focal: lens }
  }
  function drawView(t, progress, away) {
    if (progress <= 0) return false
    const { tree, paper, span, focal } = frame()
    if (stage === 'fan') floating.update(paper, span, t)
    if (!tree) return true
    return composite(
      (gl, draw, dpr) => draw(tree, t, focal * dpr, ease(progress), false, stage === 'show'),
      ease(progress * 4) * (1 - away * 0.3),
    )
  }
  // A tabletop pose already contains the full camera rotation and translation.
  // Only the untracked preview adds orbit controls and relative phone orientation.
  let azimuth,
    elevation,
    cardFailed = false
  function centerCard() {
    reset()
    azimuth = -0.23
    elevation = 0.48
    bookYaw = turnTarget = 0
  }
  function orbit(dx, dy) {
    if (table.active) return
    azimuth += (dx * tau) / W
    elevation = Math.min(1.48, Math.max(0.07, elevation + (dy * 3) / H))
  }
  function drawCard(t, opening, item) {
    if (failed || cardFailed) return false
    let model
    const f = table.active ? focus() : Math.max(W, H) * 0.94
    if (table.active) {
      const measured = table.read(f, performance.now())
      if (!measured) return true
      table.skirt(ctx, measured, f)
      model = mul(measured, scale(0.88))
    } else {
      const a = angles()
      bookYaw += (turnTarget - bookYaw) * 0.14
      const pitch = Math.min(1.52, Math.max(0.06, elevation - a.pitch))
      const distance = (f * 1.92) / Math.min(W * 0.985, H * 0.82)
      const rot = mul(turn(pitch, 1, 2), turn(azimuth + a.yaw + bookYaw, 2, 0))
      model = mul(move(0, -0.26, -distance), rot)
    }
    const mvp = mul(perspective(f), model)
    return composite((gl) => theatre.draw(gl, mvp, t, opening, item), 1, true)
  }
  function composite(paint, opacity, isCard = false) {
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
      paint(gl, draw, dpr)
      ctx.save()
      ctx.globalAlpha *= opacity
      ctx.drawImage(canvas, 0, 0, W, H)
      ctx.restore()
      return true
    } catch (err) {
      console.warn('3D renderer unavailable', err)
      if (isCard) cardFailed = true
      else failed = true
      return false
    }
  }
  return {
    drawView,
    drawCard,
    centerCard,
    orbit,
    reset,
    start,
    stop,
    ready,
    createRenderer,
    mul,
    move,
    turn,
    scale,
    observe,
    floatTree,
  }
})()
