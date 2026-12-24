// WebXR and the inline hand tracker take turns using the camera.
;(() => {
  const launch = $('place'),
    hud = $('xrControls'),
    place = $('xrPlace'),
    hint = $('xrHint')
  const reveal = () => {
    launch.hidden = false
    $('home').classList.add('has-placement')
  }
  if (!navigator.xr?.isSessionSupported || !window.XRWebGLLayer) return
  navigator.xr
    .isSessionSupported('immersive-ar')
    .then((ok) => {
      if (!ok) return
      reveal()
      launch.onclick = async () => {
        if (launch.getAttribute('aria-busy') === 'true') return
        launch.setAttribute('aria-busy', 'true')
        let session,
          source,
          ended = false,
          render3d
        function cleanup() {
          ended = true
          source?.cancel()
          hud.hidden = true
          place.onclick = $('xrExit').onclick = null
          launch.removeAttribute('aria-busy')
          window.removeEventListener('pagehide', exit)
          if (render3d) render3d.gl.getExtension('WEBGL_lose_context')?.loseContext()
        }
        const exit = () => session?.end().catch(() => {})
        try {
          session = await navigator.xr.requestSession('immersive-ar', {
            requiredFeatures: ['hit-test', 'dom-overlay'],
            domOverlay: { root: hud },
          })
          session.addEventListener('end', cleanup, { once: true })
          window.addEventListener('pagehide', exit)
          $('xrExit').onclick = exit
          hud.hidden = false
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
          let hit = null,
            anchor = null
          place.onclick = () => {
            if (anchor) {
              anchor = null
              hit = null
              place.disabled = true
              return
            }
            if (hit) anchor = hit.slice()
          }
          const frame = (ms, f) => {
            if (ended) return
            session.requestAnimationFrame(frame)
            const viewerPose = f.getViewerPose(local)
            gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer)
            gl.clearColor(0, 0, 0, 0)
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
            hit = null
            if (viewerPose && !anchor) {
              for (const result of f.getHitTestResults(source)) {
                const m = result.getPose(local)?.transform.matrix
                if (m && m[5] > 0.9) {
                  hit = m
                  break
                }
              }
            }
            place.disabled = !anchor && !hit
            const msg = anchor
              ? '绕着树走动，自由查看各个角度'
              : hit
                ? '对准圆环，留出约两米距离'
                : '缓慢移动手机，对准地面或桌面'
            if (hint.textContent !== msg) hint.textContent = msg
            const action = anchor ? '重新放置' : hit ? '放置圣诞树' : '寻找平面中'
            if (place.textContent !== action) place.textContent = action
            const target = anchor || hit
            if (!viewerPose || !target) return
            const model = spatial.move(target[12], target[13], target[14])
            for (const view of viewerPose.views) {
              const vp = layer.getViewport(view)
              gl.viewport(vp.x, vp.y, vp.width, vp.height)
              const vpMatrix = spatial.mul(view.projectionMatrix, view.transform.inverse.matrix)
              draw(
                spatial.mul(vpMatrix, model),
                ms / 1000,
                (vp.height * view.projectionMatrix[5]) / 2,
                1,
                !anchor,
              )
            }
          }
          if (!ended) session.requestAnimationFrame(frame)
        } catch (error) {
          if (session) await session.end().catch(() => {})
          if (!ended) cleanup()
          console.warn('Spatial placement unavailable', error)
          notify('未进入空间放置，请确认 AR 权限，或选择相机手势模式', 5000)
        }
      }
    })
    .catch(() => {})
})()
