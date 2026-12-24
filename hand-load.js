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
  async function download(signal, heartbeat) {
    let cache
    try {
      cache = await window.caches?.open(key)
    } catch {
      /* private mode */
    }
    const mirror =
      canUnpack && crypto.subtle && location.hostname === 'louyuanly16-max.github.io'
        ? 'https://cdn.jsdelivr.net/gh/louyuanly16-max/Christmas-Tree@053a186/hands/parts/'
        : null
    let preferMirror = false
    const queue = files
      .flatMap((file, i) => {
        const info = handParts[file]
        return (canUnpack ? info.parts : [[file, info.length]]).map(([name, length, digest], order) => ({
          url: new URL('hands/' + (canUnpack ? 'parts/' : '') + name, location.href).href,
          file,
          name,
          digest,
          length,
          received: 0,
          rank: order * 2 + i,
        }))
      })
      .sort((a, b) => a.rank - b.rank)
    const total = queue.reduce((n, item) => n + item.length, 0)
    function update(item, received) {
      heartbeat()
      item.received = Math.max(item.received, received)
      const value = Math.floor((98 * queue.reduce((n, part) => n + part.received, 0)) / total)
      if (value > percent) {
        percent = value
        if (stream && loadingHands) handStatus()
      }
    }
    async function verified(bytes, item) {
      if (bytes.byteLength !== item.length) throw Error('Invalid size')
      if (item.digest && crypto.subtle) {
        const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
        const id = Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('')
        if (id !== item.digest) throw Error('Invalid model data')
      }
      return bytes
    }
    async function transfer(item, viaMirror, request, retry) {
      const abort = new AbortController()
      const cancel = () => abort.abort()
      const source = viaMirror ? mirror + item.name : item.url
      let timer
      function bump() {
        clearTimeout(timer)
        timer = setTimeout(cancel, 65000)
      }
      request.addEventListener('abort', cancel)
      try {
        bump()
        const res = await fetch(source, {
          signal: abort.signal,
          referrerPolicy: 'no-referrer',
          credentials: 'omit',
          cache: retry ? 'reload' : 'default',
        })
        if (!res.ok) throw Error('HTTP ' + res.status)
        const reader = res.body?.getReader()
        if (!reader) return verified(await res.arrayBuffer(), item)
        const bytes = new Uint8Array(item.length)
        let n = 0
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          bytes.set(value, n)
          n += value.length
          bump()
          update(item, n)
        }
        if (n !== item.length) throw Error('Incomplete file')
        return await verified(bytes.buffer, item)
      } finally {
        clearTimeout(timer)
        request.removeEventListener('abort', cancel)
      }
    }
    // Only binary chunks may come from the public mirror. Compare every byte stream
    // to the local manifest before using or caching it. Never send camera data.
    async function fetchPart(item) {
      const cached = await cache?.match(item.url).catch(() => null)
      if (cached) {
        try {
          return await verified(await cached.arrayBuffer(), item)
        } catch {
          await cache.delete(item.url).catch(() => {})
        }
      }
      for (let attempt = 0; attempt < 3; attempt++) {
        if (signal.aborted) throw Error('Cancelled')
        const request = new AbortController()
        const cancel = () => request.abort()
        signal.addEventListener('abort', cancel)
        let delay
        try {
          const first = preferMirror
          const get = async (via) => {
            const data = await transfer(item, via, request.signal, attempt > 0)
            if (!request.signal.aborted) preferMirror = via
            return data
          }
          const primary = get(first)
          let data
          if (mirror && item.digest && Promise.any) {
            const backup = new Promise((resolve, reject) => {
              let started = false
              const run = () => {
                if (started || request.signal.aborted) return
                started = true
                get(!first).then(resolve, reject)
              }
              primary.catch((e) => {
                if (request.signal.aborted) reject(e)
                else run()
              })
              delay = setTimeout(
                () => {
                  if (item.received < item.length * 0.3) run()
                },
                first ? 18000 : 7000,
              )
            })
            data = await Promise.any([primary, backup])
          } else data = await primary
          cancel()
          await cache?.put(item.url, new Response(data)).catch(() => {})
          return data
        } catch (error) {
          if (attempt === 2 || signal.aborted) throw error
        } finally {
          clearTimeout(delay)
          signal.removeEventListener('abort', cancel)
          cancel()
        }
      }
    }
    let next = 0
    await Promise.all(
      Array.from({ length: Math.min(4, queue.length) }, async () => {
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
  async function build(signal, heartbeat) {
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
        : download(signal, heartbeat),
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
    let timeout, expire
    const limit = new Promise((_, reject) => {
      expire = reject
    })
    // A slow but advancing transfer should never be restarted from the beginning.
    function heartbeat() {
      clearTimeout(timeout)
      timeout = setTimeout(() => {
        job.abort()
        expire(Error('Hand detection timeout'))
      }, 150000)
    }
    heartbeat()
    const loading = build(job.signal, heartbeat).then((detector) => {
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
