// The fan is kept within reach. Once opened, the card replaces the tree
// at its world-space anchor, with size and orientation chosen just once.
;(() => {
  const launch = $('place'),
    hud = $('xrControls'),
    place = $('xrPlace'),
    hint = $('xrHint')
  const drawCards = $('xrDraw'),
    size = $('xrSize'),
    back = $('xrBack')
  const { move, mul, scale, turn } = spatial
  if (!navigator.xr?.isSessionSupported || !window.XRWebGLLayer) return
  navigator.xr
    .isSessionSupported('immersive-ar')
    .then((ok) => {
      if (!ok) return
      launch.hidden = false
      $('home').classList.add('has-placement')
      launch.onclick = launchXR
    })
    .catch(() => {})
  async function launchXR() {
    if (launch.getAttribute('aria-busy') === 'true') return
    musicBox.unlock()
    launch.setAttribute('aria-busy', 'true')
    let session,
      source,
      ended = false,
      render3d,
      hit,
      anchor,
      paper,
      lastTime,
      liveAnchor,
      revision = 0
    const elements = [cards, book, $('finish'), $('shuffle'), modal]
    const parents = elements.map((el) => [el.parentElement, el.nextSibling])
    function dropAnchor() {
      revision++
      liveAnchor?.delete?.()
      liveAnchor = anchor = hit = paper = null
    }
    function cleanup() {
      if (ended) return
      ended = true
      dropAnchor()
      source?.cancel()
      hud.hidden = true
      place.onclick = drawCards.onclick = back.onclick = $('xrExit').onclick = null
      launch.removeAttribute('aria-busy')
      window.removeEventListener('pagehide', exit)
      if (xrActive) {
        modal.close()
        for (let i = elements.length - 1; i >= 0; i--) parents[i][0].insertBefore(elements[i], parents[i][1])
        xrActive = false
        home()
        frameTime = 0
      }
      render3d?.gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
    const exit = () => session?.end().catch(cleanup)
    try {
      session = await navigator.xr.requestSession('immersive-ar', {
        requiredFeatures: ['hit-test', 'dom-overlay'],
        optionalFeatures: ['anchors'],
        domOverlay: { root: hud },
      })
      session.addEventListener('end', cleanup, { once: true })
      window.addEventListener('pagehide', exit)
      if (stage !== 'home') return exit()
      xrActive = true
      musicBox.start()
      const audio = $('xrSound')
      audio.textContent = musicBox.muted ? '开启音乐' : '关闭音乐'
      audio.onclick = () => {
        musicBox.unlock()
        audio.textContent = musicBox.toggle() ? '开启音乐' : '关闭音乐'
        $('sound').classList.toggle('off', musicBox.muted)
      }
      hud.append(...elements)
      $('xrExit').onclick = exit
      hud.hidden = false
      size.hidden = back.hidden = drawCards.hidden = true
      place.hidden = hint.hidden = false
      place.disabled = true
      place.textContent = '寻找平面中'
      hint.textContent = '缓慢移动手机，对准地面或桌面'
      render3d = spatial.createRenderer()
      const { gl, draw } = render3d
      await gl.makeXRCompatible()
      if (ended) return
      const layer = new XRWebGLLayer(session, gl, { alpha: true })
      session.updateRenderState({ baseLayer: layer })
      const local = await session.requestReferenceSpace('local')
      const viewer = await session.requestReferenceSpace('viewer')
      source = await session.requestHitTestSource({ space: viewer })
      if (ended) {
        source.cancel()
        return
      }
      let placing = false,
        viewerPosition,
        viewFocal
      const treeSize = () => Number($('xrScale').value) / 100
      place.onclick = () => {
        if (anchor) {
          dropAnchor()
          place.disabled = true
        } else if (hit) placing = true
      }
      back.onclick = () => {
        paper = null
        setStage('show')
        $('chosen')?.remove()
      }
      drawCards.onclick = () => {
        if (!anchor || !viewerPosition) return
        const dx = viewerPosition.x - anchor[12],
          dz = viewerPosition.z - anchor[14]
        const d = Math.max(0.2, Math.hypot(dx, dz))
        const yaw = Math.atan2(dx, dz)
        const h = treeSize() * 1.52
        const front = Math.min(0.68, d * 0.26)
        const y =
          anchor[13] +
          Math.min(h * 0.92, h * 0.52 + (Math.max(0, viewerPosition.y - anchor[13] - h * 0.52) * front) / d)
        const center = move(anchor[12] + (dx / d) * front, y, anchor[14] + (dz / d) * front)
        const pitch = Math.atan2(viewerPosition.y - y, d - front)
        const dist = Math.hypot(d - front, viewerPosition.y - y)
        const range = Math.hypot(d, viewerPosition.y - anchor[13])
        paper = {
          yaw,
          size: Math.min(1.4, (Math.min(W, H * 0.8) * 0.46 * range) / viewFocal),
          matrix: mul(center, mul(turn(yaw, 2, 0), turn(-pitch, 1, 2))),
          span: Math.min(1.35, (Math.min(W, H * 0.81) * 0.83 * dist) / viewFocal),
          origin: [anchor[12], anchor[13], anchor[14]],
        }
        musicBox.unlock()
        fan()
      }
      function placeAt(result, dist) {
        anchor = hit.slice()
        placing = false
        $('xrScale').value = Math.round(
          Math.max(0.19, Math.min(0.85, (dist * Math.min(H * 0.34, W * 0.72)) / (viewFocal * 1.52))) * 100,
        )
        const id = ++revision
        if (result.createAnchor) {
          try {
            result
              .createAnchor()
              .then((a) => {
                if (ended || id !== revision) a.delete()
                else liveAnchor = a
              })
              .catch(() => {})
          } catch {}
        }
      }
      const frame = (ms, f) => {
        if (ended) return
        musicBox.tick()
        session.requestAnimationFrame(frame)
        const vp = f.getViewerPose(local)
        gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        const dt = lastTime ? Math.min(0.08, (ms - lastTime) / 1000) : 0
        lastTime = ms
        const first = vp?.views[0]
        const tracked = liveAnchor && f.getPose(liveAnchor.anchorSpace, local)
        if (!first || (liveAnchor && !tracked)) {
          cards.style.visibility = book.style.visibility = 'hidden'
          hint.hidden = false
          hint.textContent = '请缓慢移回刚才的区域'
          place.disabled = drawCards.disabled = true
          return
        }
        drawCards.disabled = false
        if (tracked) anchor = tracked.transform.matrix
        viewerPosition = first.transform.position || { x: 0, y: 0, z: 0 }
        viewFocal = H * first.projectionMatrix[5] * 0.5
        let d = 0
        hit = null
        if (!anchor) {
          for (const result of f.getHitTestResults(source)) {
            const m = result.getPose(local)?.transform.matrix
            if (!m || m[5] < 0.91) continue
            d = Math.hypot(viewerPosition.x - m[12], viewerPosition.y - m[13], viewerPosition.z - m[14])
            if (d < 0.45 || d > 8) continue
            hit = m
            if (placing) placeAt(result, d)
            break
          }
          placing = false
        }
        const picking = !!paper
        place.disabled = !anchor && !hit
        place.hidden = picking
        size.hidden = drawCards.hidden = picking || !anchor
        back.hidden = !picking
        cards.style.visibility = book.style.visibility = ''
        const opened = picking && stage === 'open'
        hint.hidden = false
        const msg = opened
          ? '贺卡已放在树脚处 · 绕着它走一圈'
          : picking
            ? '轻点同一张卡两次 · 贺卡会在树脚处展开'
            : anchor
              ? '绕树走动，或抽一张立体贺卡'
              : hit
                ? '距镜头 ' + d.toFixed(1) + ' 米 · 轻点放置'
                : '对准地面，缓慢移动手机'
        if (hint.textContent !== msg) hint.textContent = msg
        const action = anchor ? '重新放置' : hit ? '放置圣诞树' : '寻找平面中'
        if (place.textContent !== action) place.textContent = action
        const target = anchor || hit
        if (!target) return
        const model = mul(
          move(target[12], target[13], target[14]),
          opened
            ? mul(turn(paper.yaw, 2, 0), scale(paper.size))
            : scale(anchor ? treeSize() : Math.min(1, d * 0.32)),
        )
        if (opened) {
          openTime += dt
          animateFold(dt)
          if (openTime >= 2.15) $('finish').hidden = false
        }
        for (const view of vp.views) {
          const rect = layer.getViewport(view)
          gl.viewport(rect.x, rect.y, rect.width, rect.height)
          const camera = mul(view.projectionMatrix, view.transform.inverse.matrix)
          const mvp = mul(camera, model)
          if (anchor && (!paper || opened) && view === first) {
            const height = opened ? 0.27 : 0.7
            const cx = mvp[12] + mvp[4] * height,
              cy = mvp[13] + mvp[5] * height
            const depth = mvp[15] + mvp[7] * height
            if (depth < 0 || Math.abs(cx) > depth * 0.76 || Math.abs(cy) > depth * 0.72) {
              const dir = Math.abs(cx) > Math.abs(cy) ? (cx < 0 ? '左' : '右') : cy < 0 ? '下' : '上'
              const subject = opened ? '贺卡' : '圣诞树'
              hint.textContent =
                depth < 0 ? '慢慢转身，找回' + subject : '镜头向' + dir + '移动，' + subject + '在画面外侧'
            }
          }
          if (opened) {
            theatre.draw(gl, mvp, ms / 1000, foldProgress(), active)
            continue
          }
          draw(
            mvp,
            ms / 1000,
            ((rect.height * view.projectionMatrix[5]) / 2) * (anchor ? treeSize() : 1),
            1,
            !anchor,
          )
          if (paper && view === first) {
            const adjust = move(...paper.origin.map((v, i) => anchor[12 + i] - v))
            floating.update(mul(camera, mul(adjust, paper.matrix)), paper.span, ms / 1000)
            if (stage === 'fan') {
              fanTime += dt
              if (drawing) {
                drawTime += dt
                flyCard()
              }
            }
          }
        }
      }
      if (!ended) session.requestAnimationFrame(frame)
    } catch (error) {
      if (session) await session.end().catch(() => {})
      cleanup()
      console.warn('Spatial placement unavailable', error)
      notify('未进入空间放置，请确认 AR 权限，或选择相机手势模式', 5000)
    }
  }
})()
