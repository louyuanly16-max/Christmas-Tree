// Metres, Y up. This geometry also builds the iOS Quick Look asset.
function buildFir() {
  const { cos, sin, PI } = Math,
    tau = PI * 2
  const faces = [],
    lights = []
  let seed = 3248
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  function tri(color, ...points) {
    faces.push({ color, points })
  }
  const radial = (r, y, a) => [cos(a) * r, y, sin(a) * r]
  function ball(color, [x, y, z], r) {
    for (let j = 0; j < 5; j++) {
      const p = (i) => [x + r * cos((i * tau) / 5), y, z + r * sin((i * tau) / 5)]
      tri(color, p(j), [x, y + r, z], p(j + 1))
      tri(color, p(j + 1), [x, y - r, z], p(j))
    }
  }
  function box(color, [x, y, z], w, h, d, a = 0) {
    const p = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const u = i & 1 ? w / 2 : -w / 2,
        v = i & 4 ? d / 2 : -d / 2
      return [x + u * cos(a) - v * sin(a), y + (i & 2 ? h / 2 : -h / 2), z + v * cos(a) + u * sin(a)]
    })
    for (const [i, j, k, l] of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
      [0, 4, 6, 2],
      [1, 3, 7, 5],
    ]) {
      tri(color, p[i], p[j], p[k])
      tri(color, p[i], p[k], p[l])
    }
  }
  box('573a54', [0, 0.115, 0], 0.1, 0.23, 0.1)
  box('75476f', [0, 0.04, 0], 0.225, 0.08, 0.225)
  box('ffc888', [0, 0.076, 0], 0.233, 0.014, 0.233)
  const lamp = ['ffe8b1', 'ffb0d4', 'a7fff0', 'fff4ca', 'f6c7ff']
  const tips = ['1a5570', '19616d', '2f7582', '385177', '276475']
  for (let layer = 0; layer < 14; layer++) {
    const f = (layer + 1) / 14,
      y = 1.362 - 1.18 * f,
      rad = 0.024 + 0.44 * f,
      n = 9 + layer
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n + layer * 2.39
      const r = rad * (0.92 + rand() * 0.14)
      const point = (l, v, b = 0) => radial(l * r, y + v, a + (b * tau) / n)
      const root = point(0.08, 0.17),
        left = point(0.69, 0.03, -0.61),
        right = point(0.69, 0.03, 0.61),
        tip = point(1, rand() * 0.059),
        mid = point(0.69, 0.093)
      tri('173252', root, left, right)
      tri(tips[(layer + i) % 5], root, mid, left)
      tri(tips[(i + 2) % 5], root, right, mid)
      tri('337688', mid, tip, left)
      tri('22526a', mid, right, tip)
      for (let j = 0; j < 7; j++) {
        const b = (j - 3) * 0.14,
          l = 0.82 + rand() * 0.28 - Math.abs(b) * 0.25
        const v = rand() * 0.042
        tri(
          j % 4 === 0 ? '9eced8' : tips[Math.floor(rand() * 5)],
          point(0.5, 0.12, b),
          point(l, v, b),
          point(0.78, 0.045, b + 0.18),
        )
        if (j % 3 === 0)
          tri(
            j % 2 ? 'd9edf8' : 'abcedd',
            point(0.7, 0.08, b),
            point(l, v + 0.005, b),
            point(0.85, 0.053, b + 0.11),
          )
      }
      for (let j = 0; j < 12; j++) {
        const p = point(0.72 + rand() * 0.42, rand() * 0.107, (rand() - 0.5) * 1.22)
        lights.push([p, lamp[(i + j) % 5], rand() * 0.009 + 0.002])
      }
      if (i % 2 === 0) ball(lamp[i % 5], tip, 0.009 + rand() * 0.007)
    }
  }
  for (let i = 0; i < 408; i++) {
    const u = i / 407,
      a = u * 3.75 * tau + 0.44
    const p = radial(0.062 + u * 0.44, 1.28 - u * 1.094 + 0.026 * sin(a * 2), a)
    const color = i % 4 === 0 ? 'ff9ed9' : 'ffe5aa'
    ball(color, p, i % 7 === 0 ? 0.014 : 0.006)
    lights.push([p, color, i % 7 === 0 ? 0.02 : 0.009])
  }
  const gifts = [
    [0.25, 2.42],
    [0.32, 5.35],
    [0.4, 0.61],
    [0.49, 3.62],
    [0.55, 2.08],
    [0.61, 5.74],
    [0.69, 4.17],
    [0.73, 0.94],
    [0.81, 2.73],
    [0.87, 5.12],
    [0.91, 0.03],
  ]
  gifts.forEach(([v, a], j) => {
    const r = 0.06 + 0.46 * v,
      y = 1.33 - v * 1.19,
      w = 0.062 + v * 0.045,
      center = radial(r, y, a)
    const color = ['ec81aa', '96cced', 'eab3da'][j % 3]
    box(color, center, w, w * 0.87, w, a)
    box('ffe0e4', radial(r, y + w * 0.32, a), w * 1.07, w * 0.21, w * 1.07, a)
    box('ffd399', center, w * 1.1, w * 0.92, w * 0.14, a)
    box('ffcb83', center, w * 0.14, w * 0.92, w * 1.1, a)
    for (const s of [-1, 1]) {
      const p = radial(r, y + w * 0.44, a)
      for (let k = 0; k < 10; k++) {
        const u = (k * tau) / 10
        const d = s * w * (0.18 + 0.18 * cos(u))
        ball('ffbed5', [p[0] - d * sin(a), p[1] + w * (0.12 + 0.13 * sin(u)), p[2] + d * cos(a)], w * 0.053)
      }
    }
  })
  function star(i) {
    const r = i % 2 ? 0.053 : 0.12
    return [r * sin((i * PI) / 5), 1.407 + r * cos((i * PI) / 5), 0]
  }
  for (let i = 0; i < 10; i++)
    for (const s of [-1, 1]) {
      tri(i % 2 ? 'ffbd79' : 'fff4b3', [0, 1.407, s * 0.046], star(i), star(i + 1))
    }
  lights.push([[0, 1.407, 0.05], 'ffd99a', 0.09], [[0, 1.407, -0.05], 'ffd99a', 0.09])
  return { faces, lights }
}
if (typeof module !== 'undefined' && module.exports) module.exports = buildFir
