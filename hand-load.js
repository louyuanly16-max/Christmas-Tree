// Decode locally. A stalled part can be retried without fetching the whole detector again.
const handLoader = (() => {
  let pending,
    controller,
    percent = 0,
    initializing = false
  const memory = new Map()
  const files = Object.keys(handParts)
  const canUnpack = typeof DecompressionStream === 'function' && !window.embedded
  const key = 'christmas-tree-hands-v1'
  async function download(signal) {
    let cache
    try {
      cache = await window.caches?.open(key)
    } catch {
      /* private mode */
    }
    const queue = files
      .flatMap((file, i) => {
        const info = handParts[file]
        return (canUnpack ? info.parts : [[file, info.length]]).map(([name, length], order) => ({
          url: new URL('hands/' + (canUnpack ? 'parts/' : '') + name, location.href).href,
          file,
          order,
          length,
          received: 0,
          rank: order * 2 + i,
        }))
      })
      .sort((a, b) => a.rank - b.rank)
    const total = queue.reduce((n, item) => n + item.length, 0)
    function update(item, received) {
      item.received = received
      const value = Math.floor((98 * queue.reduce((n, part) => n + part.received, 0)) / total)
      if (value > percent) {
        percent = value
        if (stream && loadingHands) handStatus()
      }
    }
    async function fetchPart(item) {
      const { url, length } = item
      const cached = await cache?.match(url).catch(() => null)
      if (cached) {
        const bytes = await cached.arrayBuffer()
        if (bytes.byteLength === length) return bytes
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        if (signal.aborted) throw Error('Cancelled')
        const abort = new AbortController()
        let timer
        const cancel = () => abort.abort()
        const bump = () => {
          clearTimeout(timer)
          timer = setTimeout(cancel, 14000)
        }
        signal.addEventListener('abort', cancel)
        try {
          bump()
          const res = await fetch(url, { signal: abort.signal, cache: attempt ? 'reload' : 'default' })
          if (!res.ok) throw Error('HTTP ' + res.status)
          const reader = res.body?.getReader()
          let bytes
          if (reader) {
            const array = new Uint8Array(length)
            let n = 0
            for (;;) {
              const { done, value } = await reader.read()
              if (done) break
              array.set(value, n)
              n += value.length
              bump()
              update(item, n)
            }
            if (n !== length) throw Error('Incomplete file')
            bytes = array.buffer
          } else bytes = await res.arrayBuffer()
          if (bytes.byteLength !== length) throw Error('Invalid size')
          if (canUnpack && crypto.subtle) {
            const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
            const id = Array.from(hash.slice(0, 10), (b) => b.toString(16).padStart(2, '0')).join('')
            if (!url.endsWith('/' + id + '.bin')) throw Error('Invalid model data')
          }
          await cache?.put(url, new Response(bytes)).catch(() => {})
          return bytes
        } catch (e) {
          if (attempt === 2 || signal.aborted) throw e
        } finally {
          clearTimeout(timer)
          signal.removeEventListener('abort', cancel)
        }
      }
    }
    let next = 0
    await Promise.all(
      Array.from({ length: Math.min(5, queue.length) }, async () => {
        while (next < queue.length) {
          const item = queue[next++]
          if (!memory.has(item.url)) memory.set(item.url, await fetchPart(item))
          update(item, item.length)
        }
      }),
    )
    return Promise.all(
      files.map(async (file) => {
        const chunks = queue.filter((x) => x.file === file).map((x) => memory.get(x.url))
        if (!canUnpack) return chunks[0]
        const data = await new Response(
          new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip')),
        ).arrayBuffer()
        if (data.byteLength !== handParts[file].length) throw Error('Decompression failed')
        return data
      }),
    )
  }
  async function build(signal) {
    percent = 0
    initializing = false
    const bundle = localFile('vision_bundle.mjs', 'text/javascript')
    const loader = localFile('vision_wasm_internal.js', 'text/javascript')
    const [{ HandLandmarker }, [model, wasm], script] = await Promise.all([
      import(bundle),
      window.embedded
        ? Promise.all(
            files.map((file) =>
              fetch(localFile(file, 'application/octet-stream')).then((r) => r.arrayBuffer()),
            ),
          )
        : download(signal),
      fetch(loader, { signal }).then((r) => {
        if (!r.ok) throw Error('Loader unavailable')
        return r.blob()
      }),
    ])
    if (signal.aborted) throw Error('Cancelled')
    initializing = true
    if (stream) handStatus()
    const jsURL = URL.createObjectURL(new Blob([script], { type: 'text/javascript' }))
    const wasmURL = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }))
    try {
      return await HandLandmarker.createFromOptions(
        { wasmLoaderPath: jsURL, wasmBinaryPath: wasmURL },
        {
          baseOptions: { modelAssetBuffer: new Uint8Array(model) },
          numHands: 1,
          minHandDetectionConfidence: 0.42,
          minHandPresenceConfidence: 0.42,
          minTrackingConfidence: 0.42,
          runningMode: 'VIDEO',
        },
      )
    } finally {
      URL.revokeObjectURL(jsURL)
      URL.revokeObjectURL(wasmURL)
      memory.clear()
    }
  }
  function start() {
    if (pending) return pending
    const job = (controller = new AbortController())
    let timeout
    const limit = new Promise((_, reject) => {
      timeout = setTimeout(() => {
        job.abort()
        reject(Error('Hand detection timeout'))
      }, 180000)
    })
    const loading = build(job.signal).then((detector) => {
      if (job.signal.aborted) {
        detector.close()
        throw Error('Cancelled')
      }
      return detector
    })
    pending = Promise.race([loading, limit]).finally(() => {
      clearTimeout(timeout)
      job.abort()
      if (controller === job) pending = null
    })
    return pending
  }
  return {
    start,
    cancel() {
      controller?.abort()
      pending = null
    },
    get label() {
      return initializing ? '启动中' : percent + '%'
    },
  }
})()
