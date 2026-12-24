// Fold-out paper theatres. Y is up, +Z is the front. Geometry is built once per
// card and context. Only joint matrices change when the characters move.
const theatre = (() => {
  const { mul, move, scale, turn } = spatial
  const X = (a) => turn(a, 1, 2),
    Y = (a) => turn(a, 2, 0),
    Z = (a) => turn(a, 0, 1)
  const compose = (...list) => list.reduce(mul)
  function stretch(x, y, z) {
    const m = scale(1)
    m[0] = x
    m[5] = y
    m[10] = z
    return m
  }
  const sub = (a, b) => a.map((q, i) => q - b[i])

  const normal = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a]
  function unit(v) {
    const length = Math.hypot(...v) || 1
    return v.map((x) => x / length)
  }
  const cream = 'fff2da',
    ice = 'e6f7ff',
    snow = 'fffaff',
    mint = '69d9ce',
    pine = '196474',
    fir = '214867',
    gold = 'ffcb72',
    honey = 'd28648',
    rose = 'ed6578',
    berry = 'b42b55',
    ink = '33244e',
    pink = 'ffa9c8',
    lilac = 'a698dc'
  function build(item) {
    const theme = item.theme,
      [, tint, accent] = themes[theme]
    const groups = []
    let current
    function group(anim, build, transparent = false) {
      const parent = current
      const node = { anim, parent, transparent, vertices: [] }
      groups.push(node)
      current = node
      build()
      current = parent
    }
    const palette = new Map()
    function color(c) {
      if (!palette.has(c)) {
        const hex = c.replace('#', '')
        palette.set(
          c,
          [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255),
        )
      }
      return palette.get(c)
    }
    function tri(c, a, b, d, opacity = 1, uv) {
      const [nx, ny, nz] = unit(normal(sub(b, a), sub(d, a)))
      const light = uv ? 1 : 0.73 + 0.34 * Math.abs(nx * -0.47 + ny * 0.75 + nz * 0.46)
      const [r, g, blue] = color(c)
      for (const [i, q] of [a, b, d].entries())
        current.vertices.push(
          ...q,
          r * light,
          g * light,
          blue * (light * 0.83 + 0.17),
          opacity,
          ...(uv ? uv[i] : [-1, 0]),
        )
    }
    function quad(c, a, b, d, e, alpha = 1) {
      tri(c, a, b, d, alpha)
      tri(c, a, d, e, alpha)
    }
    function tile(x, y, z, w, d, u, v, du, dv) {
      const a = [x - w / 2, y, z - d / 2],
        b = [x + w / 2, y, z - d / 2],
        f = [x + w / 2, y, z + d / 2],
        g = [x - w / 2, y, z + d / 2]
      const uv = [
        [u, v],
        [u + du, v],
        [u + du, v + dv],
        [u, v + dv],
      ]

      tri('ffffff', a, b, f, 1, uv.slice(0, 3))
      tri('ffffff', a, f, g, 1, [uv[0], uv[2], uv[3]])
    }
    function box(c, x, y, z, w, h, d) {
      const p = Array.from({ length: 8 }, (_, i) => [
        x + (i & 1 ? w : -w) / 2,
        y + (i & 2 ? h : -h) / 2,
        z + (i & 4 ? d : -d) / 2,
      ])
      for (const [a, b, f, g] of [
        [0, 1, 3, 2],
        [4, 5, 7, 6],
        [1, 5, 7, 3],
        [0, 4, 6, 2],
        [0, 1, 5, 4],
        [2, 3, 7, 6],
      ])
        quad(c, p[a], p[b], p[f], p[g])
    }
    function profile(c, x, y, z, sections, n = 16, depth = 1, alpha = 1) {
      const vertex = (k, i) => {
        const [v, r] = sections[k],
          a = (tau * i) / n
        return [x + r * cos(a), y + v, z + r * sin(a) * depth]
      }
      for (let k = 1; k < sections.length; k++)
        for (let i = 0; i < n; i++) {
          const col = sections[k][2] || c
          const a = vertex(k - 1, i),
            b = vertex(k - 1, i + 1),
            d = vertex(k, i + 1),
            e = vertex(k, i)
          if (sections[k - 1][1]) tri(col, a, b, d, alpha)
          if (sections[k][1]) tri(col, a, d, e, alpha)
        }
    }
    function disc(c, x, y, z, r, h, n = 24) {
      profile(
        c,
        x,
        y,
        z,
        [
          [0, 0],
          [0, r],
          [h, r],
          [h, 0],
        ],
        n,
      )
    }
    function orb(c, x, y, z, r, h = r, d = r, n = 10, alpha = 1) {
      const layers = []
      for (let i = 0; i <= n / 2; i++) {
        const a = (tau * i) / n
        layers.push([-h * cos(a), i === n / 2 ? 0 : r * sin(a)])
      }
      profile(c, x, y, z, layers, n, d / r, alpha)
    }
    function rod(c, a, b, r, s = r, n = 8) {
      const axis = unit(sub(b, a)),
        u = unit(normal(axis, Math.abs(axis[1]) > 0.85 ? [1, 0, 0] : [0, 1, 0])),
        v = normal(axis, u)
      const point = (p, k, i) =>
        p.map((q, j) => q + k * (cos((i * tau) / n) * u[j] + sin((i * tau) / n) * v[j]))
      for (let i = 0; i < n; i++) {
        const p = point(a, r, i),
          q = point(a, r, i + 1),
          f = point(b, s, i + 1),
          g = point(b, s, i)
        quad(c, p, q, f, g)
        tri(c, a, p, q)
        tri(c, b, f, g)
      }
    }
    function wire(c, r, ...p) {
      for (let i = 1; i < p.length; i++) rod(c, p[i - 1], p[i], r, r, 6)
    }
    function star(x, y, z, r, c = gold) {
      const point = (i) => [
        x + sin((i * PI) / 5) * r * (i % 2 ? 0.46 : 1),
        y + cos((i * PI) / 5) * r * (i % 2 ? 0.46 : 1),
        z,
      ]
      for (let i = 0; i < 10; i++)
        for (const s of [-1, 1]) tri(i % 2 ? c : cream, point(i), point(i + 1), [x, y, z + s * r * 0.32])
    }
    function softShadow(x, y, z, w, d, alpha) {
      for (let i = 0; i < 36; i++) {
        const p = (j) => [x + w * cos((j * tau) / 36), y, z + d * sin((j * tau) / 36)]
        const base = current.vertices.length
        tri('281837', [x, y, z], p(i), p(i + 1), alpha)
        current.vertices[base + 9 + 6] = current.vertices[base + 18 + 6] = 0
      }
    }
    function spruce(x, y, z, h, main = false) {
      const tip = y + h
      disc(honey, x, y, z, 0.053 * h, 0.32 * h, 8)
      for (let k = 0; k < (main ? 5 : 3); k++) {
        const q = k / (main ? 5 : 3),
          r = h * (0.31 - 0.23 * q),
          base = y + h * (0.13 + 0.74 * q)
        const cap = Math.min(tip, base + h * (main ? 0.31 : 0.39))
        const n = main ? 24 : 12
        const pt = (i, t, high = 0) => {
          const a = (tau * i) / n + k * 0.71,
            rad = r * (1 - t) * (i % 2 ? 0.72 : 1)
          return [
            x + cos(a) * rad,
            base + (cap - base) * t + h * (i % 2 ? 0.052 : 0) * (1 - t) + high,
            z + sin(a) * rad,
          ]
        }
        for (let i = 0; i < n; i++) {
          tri([pine, '238882', fir, '47b1ac'][(i + k) % 4], pt(i, 0), pt(i + 1, 0), [x, cap, z])
          tri(
            i % 2 ? ice : snow,
            pt(i, 0.37 + (i % 3) * 0.07, h * 0.006),
            pt(i + 1, 0.37 + ((i + 1) % 3) * 0.07, h * 0.006),
            [x, cap + 0.006, z],
          )
          if (main && i % 2 === 0) orb([gold, rose, pink, mint][(k + i / 2) % 4], ...pt(i, 0.07), h * 0.033)
        }
      }
      if (main) star(x, tip + 0.033, z, 0.08)
    }
    function parcel(x, y, z, size, c) {
      box(c, x, y + size * 0.44, z, size, size * 0.88, size)
      box(cream, x, y + size * 0.77, z, size * 1.06, size * 0.18, size * 1.06)
      box(gold, x, y + size * 0.46, z, size * 1.09, size * 0.92, size * 0.12)
      box(gold, x, y + size * 0.46, z, size * 0.12, size * 0.92, size * 1.09)
      for (const s of [-1, 1])
        orb(rose, x + s * size * 0.16, y + size, z, size * 0.17, size * 0.095, size * 0.11)
    }
    function cottage(x, y, z, k, c, ginger = false) {
      const roof = ginger ? berry : c
      const wall = ginger ? 'be6339' : cream
      group(
        () => compose(move(x, y, z), scale(k)),
        () => {
          box(wall, 0, 0.127, 0, 0.39, 0.254, 0.314)
          for (const s of [-1, 1]) {
            tri(wall, [-0.195, 0.25, s * 0.157], [0.195, 0.25, s * 0.157], [0, 0.453, s * 0.157])
            group(
              () => mul(move(s * 0.112, 0.35, 0), Z(-s * 0.75)),
              () => {
                box(roof, 0, 0, 0, 0.331, 0.049, 0.394)
                box(snow, 0, 0.034, 0, 0.34, 0.024, 0.398)
                if (ginger) {
                  for (let j = -1; j <= 1; j++)
                    for (let i = -1; i <= 1; i++) {
                      if (i === 0 && j === 0) continue
                      const u = 0.096 * i,
                        v = 0.109 * j
                      disc(j === 0 ? mint : i === 0 ? rose : gold, u, 0.046, v, 0.018, 0.009, 8)
                    }
                  for (let j = 0; j < 6; j++) {
                    const a = (j * PI) / 3
                    rod('98d4e3', [0, 0.049, 0], [0.067 * cos(a), 0.049, 0.067 * sin(a)], 0.005)
                  }
                }
                for (let i = 0; i < 7; i++) orb(ice, s * 0.158, 0.017, i * 0.058 - 0.174, 0.023, 0.035, 0.031)
                for (const a of [-1, 1])
                  for (let j = 0; j < 6; j++)
                    orb(j % 2 ? pink : cream, j * 0.054 - 0.14, 0.004, a * 0.196, 0.02)
              },
            )
            for (let j = 0; j < 4; j++)
              orb(j % 2 ? mint : rose, s * 0.104, 0.086 + j * 0.04, s * 0.159, 0.014)
            box(ink, s * 0.195, 0.146, 0, 0.012, 0.135, 0.17)
            for (const v of [-1, 1])
              for (const u of [-1, 1]) box(gold, s * 0.202, 0.144 + v * 0.028, u * 0.035, 0.008, 0.048, 0.056)
            box(ice, s * 0.206, 0.075, 0, 0.03, 0.018, 0.2)
            for (const q of [-1, 1]) {
              rod(cream, [s * 0.187, 0.012, q * 0.15], [s * 0.187, 0.245, q * 0.15], 0.015)
              for (let j = 0; j < 4; j++)
                rod(
                  rose,
                  [s * 0.187, 0.03 + j * 0.056, q * 0.15],
                  [s * 0.187, 0.05 + j * 0.056, q * 0.15],
                  0.016,
                )
            }
          }
          for (const q of [-1, 1]) {
            box(berry, 0, 0.077, q * 0.16, 0.1, 0.154, 0.021)
            orb(gold, 0.027, 0.072, q * 0.178, 0.01)
            orb(mint, 0, 0.112, q * 0.177, 0.026, 0.026, 0.009)
            for (const s of [-1, 1]) {
              box(cream, s * 0.121, 0.151, q * 0.16, 0.074, 0.083, 0.019)
              box(gold, s * 0.121, 0.151, q * 0.173, 0.06, 0.067, 0.008)
              box(honey, s * 0.121, 0.151, q * 0.18, 0.006, 0.068, 0.005)
            }
            star(0, 0.312, q * 0.173, 0.06)
            for (let j = 0; j < 9; j++)
              orb(
                [rose, cream, mint][j % 3],
                j * 0.042 - 0.168,
                0.217 + 0.018 * Math.abs(cos(j * 0.78)),
                q * 0.169,
                0.015,
              )
          }
          box(berry, 0.11, 0.392, -0.073, 0.067, 0.169, 0.068)
          box(cream, 0.11, 0.48, -0.073, 0.084, 0.027, 0.085)
        },
      )
    }
    function dancer() {
      const dough = 'd98340',
        cake = 'aa512e'
      // Bodies share a hip pivot. One planted leg bears the weight as the other kicks.
      group(
        (t) => {
          const phase = t * 5.3
          const twirl = ease(((t % 7) - 5.45) / 1.45) * tau
          return compose(
            move(0.062 * sin(phase), 0.138 + 0.018 * (1 - cos(phase * 2)), 0.231),
            Y(0.28 * sin(phase) + twirl),
            Z(-0.13 * sin(phase)),
          )
        },
        () => {
          orb(cake, 0, 0.067, 0, 0.084, 0.106, 0.045, 16)
          orb(dough, 0, 0.071, 0.008, 0.081, 0.103, 0.046, 16)
          for (let j = 0; j < 3; j++) orb([gold, mint, rose][j], 0, 0.037 + j * 0.036, 0.055, 0.011)
          for (const s of [-1, 1]) {
            group(
              (t) =>
                compose(
                  move(s * 0.055, 0.125, 0),
                  Z(s * (0.94 + 0.67 * sin(t * 5.3 * s + 0.32))),
                  X(0.31 * cos(t * 5.3)),
                ),
              () => {
                rod(dough, [0, 0, 0], [0, -0.113, 0], 0.034, 0.031)
                orb(dough, 0, -0.111, 0, 0.033)
                disc(cream, 0, -0.095, 0, 0.034, 0.014, 12)
              },
            )
            group(
              (t) =>
                compose(
                  move(s * 0.034, 0.011, 0),
                  X(-0.73 * Math.max(0, s * sin(t * 5.3))),
                  Z(s * (0.24 + 0.24 * Math.max(0, s * sin(t * 5.3)))),
                ),
              () => {
                rod(dough, [0, 0, 0], [0, -0.107, 0], 0.038, 0.034)
                orb(dough, 0, -0.108, 0.008, 0.039, 0.034, 0.047)
                disc(cream, 0, -0.094, 0, 0.036, 0.016, 12)
              },
            )
            orb(berry, s * 0.031, 0.147, 0.055, 0.039, 0.022, 0.014)
          }
          orb(rose, 0, 0.147, 0.069, 0.017)
          group(
            (t) => mul(move(0, 0.233, 0), Z(0.16 * sin(t * 5.3 + 0.7))),
            () => {
              orb(dough, 0, 0, 0, 0.105, 0.102, 0.062, 20)
              for (const s of [-1, 1]) {
                orb(ink, s * 0.038, 0.014, 0.058, 0.011, 0.014, 0.006)
                orb(cream, s * 0.038 - 0.002, 0.018, 0.064, 0.003)
                orb(rose, s * 0.06, -0.013, 0.05, 0.015, 0.009, 0.005)
              }
              const grin = []
              for (let j = -4; j <= 4; j++) grin.push([j * 0.009, -0.04 + j * j * 0.0012, 0.059])
              wire(cream, 0.004, ...grin)
              for (let i = 0; i < 14; i++) {
                const a = (i * PI) / 13
                orb(cream, 0.082 * cos(a), 0.081 * sin(a), 0.037, 0.013)
              }
              disc(berry, 0, 0.09, 0, 0.078, 0.033)
              disc(ink, 0, 0.093, 0, 0.088, 0.011)
              star(0.012, 0.114, 0.079, 0.022)
            },
          )
        },
      )
    }
    function globe() {
      disc(berry, 0, 0, 0, 0.246, 0.063)
      disc(gold, 0, 0.04, 0, 0.254, 0.014)
      disc(ice, 0, 0.061, 0, 0.237, 0.015)
      const mid = 0.324
      orb(ice, 0, 0.211, 0.025, 0.146, 0.15, 0.139, 16)
      orb(snow, 0, 0.403, 0.025, 0.118, 0.116, 0.118, 16)
      for (const s of [-1, 1]) {
        orb(ink, 0.045 * s, 0.42, 0.131, 0.012)
        orb(pink, 0.066 * s, 0.389, 0.126, 0.02, 0.013, 0.008)
        wire(honey, 0.011, [s * 0.102, 0.24, 0.022], [s * 0.19, 0.318, 0.011], [s * 0.222, 0.365, 0.013])
        wire(honey, 0.008, [s * 0.19, 0.318, 0.011], [s * 0.23, 0.324, 0.011])
      }
      rod('ef873c', [0, 0.396, 0.136], [0, 0.395, 0.215], 0.021, 0.003)
      disc(berry, 0, 0.294, 0.025, 0.126, 0.044)
      box(rose, 0.064, 0.257, 0.15, 0.043, 0.124, 0.022)
      for (let j = 0; j < 3; j++) orb(ink, 0, 0.164 + 0.044 * j, 0.164, 0.012)
      disc(ink, 0, 0.493, 0.025, 0.143, 0.021)
      disc(fir, 0, 0.51, 0.025, 0.088, 0.088)
      disc(rose, 0, 0.51, 0.025, 0.092, 0.026)
      for (const s of [-1, 1]) spruce(s * 0.157, 0.067, -0.088, 0.21)
      for (let i = 0; i < 12; i++) {
        group(
          (t) => mul(Y(t * 0.45 + i * 0.48), move(0.209, mid + 0.132 * sin(i * 8.4 + t * 1.53), 0)),
          () => {
            orb(snow, 0, 0, 0, 0.009)
            orb(cream, 0.014, 0.04, 0.03, 0.006)
          },
        )
      }
      group(
        () => scale(1),
        () => {
          orb('bcefff', 0, mid, 0, 0.313, 0.313, 0.313, 32, 0.13)
          for (let i = 0; i < 3; i++) {
            const a = 0.32 + i * 0.17
            orb(snow, -0.205, mid + 0.236 * sin(a), 0.236 * cos(a), 0.016, 0.026, 0.009, 8, 0.75)
          }
        },
        true,
      )
    }
    function forest() {
      spruce(0, 0, 0, 0.727, true)
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8 + 0.24
        parcel(0.245 * cos(a), 0.001, 0.245 * sin(a), 0.061 + (i % 3) * 0.023, [rose, lilac, mint][i % 3])
      }
      for (let i = 0; i < 7; i++)
        group(
          (t) =>
            mul(Y(t * 0.93 + i * 0.92), move(0.34 - i * 0.031, 0.13 + i * 0.076 + sin(t * 2 + i) * 0.042, 0)),
          () => {
            star(0, 0, 0, 0.022, i % 2 ? gold : pink)
          },
        )
    }
    function deer() {
      // A crescent cut from two curved strips; the gap remains open from both sides.
      for (let i = 0; i < 24; i++) {
        const arc = (j, k, z) => {
          const a = (j * PI) / 24
          return [-0.123 - 0.151 * sin(a) + k * 0.094 * sin(a), 0.5 + 0.168 * cos(a), z - 0.21]
        }
        for (const s of [-0.014, 0.014])
          quad(gold, arc(i, 0, s), arc(i + 1, 0, s), arc(i + 1, 1, s), arc(i, 1, s))
        for (const k of [0, 1])
          quad(cream, arc(i, k, -0.014), arc(i + 1, k, -0.014), arc(i + 1, k, 0.014), arc(i, k, 0.014))
      }
      star(-0.079, 0.527, -0.2, 0.044)
      spruce(-0.248, 0, 0.14, 0.29)
      spruce(0.251, 0, -0.15, 0.35)
      group(
        () => Y(-0.36),
        () => {
          for (const s of [-1, 1])
            for (const v of [-1, 1]) {
              const foot = [s * 0.124, 0.003, v * 0.065]
              rod('ad5736', foot, [s * 0.1, 0.229, v * 0.044], 0.017, 0.031)
              disc(ink, foot[0], 0, foot[2], 0.022, 0.034, 8)
            }
          orb('c3763c', 0, 0.226, 0, 0.177, 0.096, 0.088, 14)
          orb(cream, -0.172, 0.269, 0, 0.043, 0.044, 0.038)
          for (let i = 0; i < 8; i++)
            for (const s of [-1, 1])
              orb(cream, -0.111 + i * 0.024, 0.253 + 0.018 * sin(i * 2), s * 0.075, 0.009)
          group(
            (t) => compose(move(0.112, 0.26, 0), Z(0.095 * sin(t * 1.8)), Y(0.4 * sin(t * 1.17) - 0.55)),
            () => {
              rod('c3763c', [0, 0, 0], [0.035, 0.153, 0], 0.078, 0.049)
              disc(berry, 0.017, 0.079, 0, 0.068, 0.025)
              orb(gold, 0.068, 0.073, 0.046, 0.024)
              orb('d6884a', 0.042, 0.159, 0, 0.086, 0.09, 0.075, 14)
              orb(cream, 0.108, 0.14, 0, 0.062, 0.041, 0.055)
              orb(rose, 0.164, 0.151, 0, 0.023)
              for (const s of [-1, 1]) {
                orb(ink, 0.085, 0.176, s * 0.061, 0.013)
                rod('bd6c36', [0.002, 0.2, s * 0.04], [-0.039, 0.24, s * 0.117], 0.032, 0.009)
                wire(
                  gold,
                  0.012,
                  [0.027, 0.2, s * 0.027],
                  [0.02, 0.288, s * 0.074],
                  [-0.036, 0.373, s * 0.092],
                )
                wire(
                  gold,
                  0.01,
                  [0.02, 0.28, s * 0.066],
                  [0.079, 0.338, s * 0.103],
                  [0.062, 0.372, s * 0.104],
                )
                wire(
                  gold,
                  0.009,
                  [-0.012, 0.332, s * 0.082],
                  [-0.069, 0.324, s * 0.11],
                  [-0.097, 0.359, s * 0.112],
                )
              }
            },
          )
        },
      )
    }
    function bells() {
      const arc = []
      for (let i = 0; i <= 24; i++)
        arc.push([0.306 * cos((i * PI) / 24), 0.352 + 0.294 * sin((i * PI) / 24), 0])
      wire(gold, 0.015, [-0.306, 0, 0], ...arc.reverse(), [0.306, 0, 0])
      for (const s of [-1, 1]) {
        spruce(0.25 * s, 0, -0.139, 0.25)
        parcel(0.217 * s, 0, 0.149, 0.101, s > 0 ? mint : rose)
        group(
          (t) => mul(move(s * 0.137, 0.579, 0), mul(Z(-s * 0.18), X(0.61 * sin(t * 2.7 + s * 0.54)))),
          () => {
            rod(berry, [0, 0, 0], [0, -0.112, 0], 0.009)
            profile(
              gold,
              0,
              -0.32,
              0,
              [
                [0, 0.14],
                [0.021, 0.143, cream],
                [0.041, 0.117, honey],
                [0.079, 0.098],
                [0.159, 0.09],
                [0.202, 0.058],
                [0.211, 0],
              ],
              20,
            )
            disc(berry, 0, -0.267, 0, 0.116, 0.018)
            for (const side of [-1, 1]) star(0, -0.189, 0.097 * side, 0.041, rose)
            group(
              (t) => mul(move(0, -0.121, 0), X(-0.36 * sin(t * 2.7 + s * 0.54 - 0.67))),
              () => {
                rod(honey, [0, 0, 0], [0, -0.218, 0], 0.009)
                orb(gold, 0, -0.226, 0, 0.039)
              },
            )
          },
        )
        for (const v of [-1, 1]) {
          rod(pine, [0, 0.62, v * 0.009], [s * 0.195, 0.712, v * 0.029], 0.046, 0.004)
          orb(berry, s * 0.083, 0.634, v * 0.053, 0.069, 0.05, 0.036)
          orb(rose, s * 0.086, 0.632, v * 0.079, 0.043, 0.026, 0.012)
        }
      }
      orb(rose, 0, 0.629, 0, 0.058)
      for (const s of [-1, 1]) star(0, 0.633, s * 0.055, 0.039)
    }
    function village() {
      box('8b405a', 0, 0.048, 0, 0.614, 0.095, 0.551)
      box(gold, 0, 0.097, 0, 0.628, 0.024, 0.568)
      box('562442', 0, 0.12, 0, 0.614, 0.028, 0.562)
      for (const s of [-1, 1]) {
        for (let i = -2; i <= 2; i++) box(gold, i * 0.061, 0.048, 0.278 * s, 0.039, 0.034, 0.007)
        orb(gold, 0.31 * s, 0.06, 0, 0.014, 0.027, 0.029)
      }
      group(
        (t) => mul(move(-0.04, 0.136, 0.015), Y(t * 0.56)),
        () => {
          disc('282449', 0, 0, 0, 0.247, 0.024, 48)
          for (let j = 0; j < 4; j++)
            disc(j === 3 ? rose : '574264', 0, 0.024 + 0.002 * j, 0, 0.226 - j * 0.047, 0.002, 40)
          disc(ice, 0, 0.033, 0, 0.198, 0.014, 36)
          spruce(0, 0.041, 0, 0.398, true)
          for (let j = 0; j < 6; j++) {
            group(
              () => Y((j * PI) / 3),
              () => {
                if (j % 2) cottage(0, 0.043, 0.144, 0.264, [berry, pine, lilac][(j - 1) / 2])
                else spruce(0, 0.042, 0.159, 0.145)
              },
            )
          }
        },
      )
      disc(honey, 0.214, 0.131, -0.186, 0.049, 0.232)
      wire(gold, 0.027, [0.214, 0.266, -0.186], [0.291, 0.319, -0.21], [0.253, 0.435, -0.21])
      group(
        () => compose(move(0.252, 0.439, -0.21), Y(-0.75), X(0.84)),
        () => {
          profile(
            gold,
            0,
            0,
            0,
            [
              [0, 0.027],
              [0.061, 0.04],
              [0.11, 0.088],
              [0.166, 0.18],
              [0.176, 0.179, cream],
              [0.156, 0.172, honey],
              [0.104, 0.081, honey],
              [0.048, 0.031, honey],
              [0.04, 0, ink],
            ],
            14,
          )
        },
      )
      wire(cream, 0.012, [0.214, 0.24, -0.186], [0.286, 0.237, 0.086], [0.176, 0.174, 0.136])
      box(rose, 0.169, 0.174, 0.139, 0.051, 0.029, 0.037)
    }
    function house() {
      group(
        (t) => move(0.062 * sin(t * 5.3), 0, 0),
        () => softShadow(0, 0.003, 0.225, 0.152, 0.082, 0.44),
        true,
      )
      cottage(0, 0, -0.111, 1.21, berry, true)
      spruce(-0.273, 0, -0.258, 0.314)
      spruce(0.244, 0, 0.068, 0.238)
      for (const s of [-1, 1]) {
        const pt = (i) => [
          s * (0.277 - 0.046 + 0.046 * cos((PI * i) / 12)),
          0.252 + 0.05 * sin((PI * i) / 12),
          0.172,
        ]
        for (let i = 0; i < 8; i++)
          rod(i % 2 ? cream : rose, [s * 0.277, i * 0.032, 0.172], [s * 0.277, (i + 1) * 0.032, 0.172], 0.015)
        for (let i = 0; i < 12; i++) rod(i % 2 ? cream : rose, pt(i), pt(i + 1), 0.015)
        parcel(s * 0.21, 0, 0.223, 0.08, s === 1 ? mint : rose)
      }
      for (let i = 0; i < 3; i++)
        group(
          (t) => {
            const f = (t * 0.48 + i / 3) % 1
            return compose(
              move(0.133 + 0.053 * sin(f * 4), 0.574 + f * 0.22, -0.192),
              scale(0.4 + sin(f * PI) * 0.72),
            )
          },
          () => orb(ice, 0, 0, 0, 0.026),
        )
      dancer()
    }
    // The foundation never moves. Two paper covers swing about their long edges.
    group(
      () => scale(1),
      () => {
        box(accent, 0, 0.023, 0, 0.743, 0.039, 0.918)
        box(gold, 0, 0.043, 0, 0.747, 0.008, 0.919)
        box(cream, 0, 0.052, 0, 0.738, 0.01, 0.912)
        box(tint, 0, 0.06, 0, 0.724, 0.008, 0.901)
        disc(ice, 0, 0.064, 0, 0.345, 0.007, 36)
        for (const s of [-1, 1]) {
          box(gold, 0, 0.025, s * 0.461, 0.698, 0.005, 0.005)
          for (let i = -4; i <= 4; i++) orb(cream, i * 0.076, 0.025, s * 0.464, 0.005)
          box(cream, 0, 0.065, s * 0.39, 0.674, 0.006, 0.096)
          tile(0, 0.069, s * 0.39, 0.652, 0.087, s > 0 ? 0 : 1, s > 0 ? 0.75 : 1, s, 0.25 * s)
        }
      },
    )
    for (const s of [-1, 1]) {
      group(
        (t, o) => {
          const angle = 1 - ease((o - 0.15) / 0.85)
          return mul(move(s * 0.37, 0.069 + 0.023 * angle, 0), Z(s * PI * angle))
        },
        () => {
          const x = s * 0.181
          box(accent, x, 0, 0, 0.362, 0.027, 0.918)
          for (const side of [-1, 1]) {
            box(gold, x, 0.014 * side, 0, 0.35, 0.004, 0.896)
            box(tint, x, 0.017 * side, 0, 0.342, 0.003, 0.882)
            // The underside becomes the printed front when the covers close.
            tile(x, 0.019 * side, 0, 0.338, 0.877, side > 0 ? 0 : 1, 0, side > 0 ? 1 : -1, 0.747)
          }
          for (let i = -4; i <= 4; i++)
            rod(i % 2 ? gold : honey, [0, 0, i * 0.1 - 0.045], [0, 0, i * 0.1 + 0.045], 0.016)
        },
      )
    }
    group(
      (t, o) =>
        compose(
          move(0, 0.072, 0),
          stretch(ease((o - 0.71) / 0.46), ease((o - 0.73) / 0.86), ease((o - 0.71) / 0.46)),
        ),
      () => {
        group(
          () => scale(1),
          () => {
            softShadow(0, 0.001, theme === 5 ? -0.084 : 0, 0.336, theme === 5 ? 0.23 : 0.316, 0.28)
            if (theme === 2)
              for (const s of [-1, 1])
                for (const v of [-1, 1])
                  softShadow(0.116 * s - 0.023 * v, 0.002, 0.045 * s + 0.06 * v, 0.061, 0.053, 0.34)
            if (theme === 3) for (const s of [-1, 1]) softShadow(0.155 * s, 0.002, 0, 0.149, 0.124, 0.24)
          },
          true,
        )
        ;[globe, forest, deer, bells, village, house][theme]()
      },
    )
    group(
      (t, o) => stretch(0.51 + 0.49 * ease(o / 0.88), 1, 1),
      () => {
        softShadow(0, 0.001, 0, 0.98, 0.686, 0.73)
      },
      true,
    )
    return groups
  }
  // One atlas for the gold-edged covers and the narrow ribbon on both ends.
  function print(theme) {
    const cv = document.createElement('canvas')
    cv.width = 512
    cv.height = 1024
    const c = cv.getContext('2d')
    const [, tint, accent] = themes[theme]
    const gradient = c.createLinearGradient(0, 0, 180, 765)
    gradient.addColorStop(0, accent)
    gradient.addColorStop(0.5, tint)
    gradient.addColorStop(1, accent)
    c.fillStyle = gradient
    c.fillRect(0, 0, 512, 1024)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.strokeStyle = '#ffdea2'
    for (const inset of [10, 24]) {
      c.lineWidth = inset === 10 ? 6 : 2
      c.strokeRect(inset, inset, 512 - inset * 2, 765 - inset * 2)
    }
    c.fillStyle = '#fff1cc'
    c.scale(1, 0.6)
    for (let i = 0; i < 110; i++) {
      c.font = (i % 5 ? 9 : 30) + 'px Georgia,serif'
      c.fillText('✦', 42 + ((i * 211) % 428), 70 + ((i * i * 137) % 1110))
    }
    c.font = '56px Georgia,serif'
    c.fillText('✧  ❄  ✧', 256, 157)
    const stamp = stamps[theme]
    if (stamp.naturalWidth && (location.protocol !== 'file:' || window.embedded)) {
      c.drawImage(stamp, 63, 355, 386, 534)
    } else {
      c.font = '220px Georgia,serif'
      c.fillText('❄', 256, 625)
    }
    c.font = 'italic 53px Georgia,serif'
    c.fillText('Christmas', 256, 1070)
    c.setTransform(1, 0, 0, 1, 0, 768)
    c.fillStyle = '#fff1d7'
    c.fillRect(0, 0, 512, 256)
    c.fillStyle = accent
    c.scale(1, 3.74)
    c.font = 'italic bold 46px Georgia,serif'
    c.fillText('✦   Merry Christmas   ✦', 256, 36, 480)
    return cv
  }
  const contexts = new WeakMap()
  function create(gl) {
    const program = gl.createProgram()
    function shader(type, source) {
      const s = gl.createShader(type)
      gl.shaderSource(s, source)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
      gl.attachShader(program, s)
      gl.deleteShader(s)
    }
    shader(
      gl.VERTEX_SHADER,
      `
      uniform mat4 mvp;
      attribute vec3 position;
      attribute vec4 color;
      attribute vec2 uv;
      varying mediump vec4 tint;
      varying mediump vec2 coord;
      void main(){
        gl_Position=mvp*vec4(position,1.);
        tint=color;
        coord=uv;
      }`,
    )
    shader(
      gl.FRAGMENT_SHADER,
      `
      precision mediump float;
      varying vec4 tint;
      varying vec2 coord;
      uniform sampler2D atlas;
      void main(){
        vec4 col=coord.x<0.?tint:texture2D(atlas,coord);
        gl_FragColor=vec4(col.rgb*col.a,col.a);
      }`,
    )
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    const matrix = gl.getUniformLocation(program, 'mvp')
    const attributes = ['position', 'color', 'uv'].map((k) => gl.getAttribLocation(program, k))
    const buffer = gl.createBuffer(),
      texture = gl.createTexture()
    const filter = gl.getExtension('EXT_texture_filter_anisotropic')
    if (filter) {
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameterf(
        gl.TEXTURE_2D,
        filter.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(8, gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      )
    }
    let theme = -1,
      nodes,
      hasStamp
    function render(mvp, t, o, item) {
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      const stampReady = !!stamps[item.theme].naturalWidth
      if (theme !== item.theme || hasStamp !== stampReady) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, print(item.theme))
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
        gl.generateMipmap(gl.TEXTURE_2D)
        hasStamp = stampReady
      }
      if (theme !== item.theme) {
        nodes = build(item)
        const data = new Float32Array(nodes.reduce((count, node) => count + node.vertices.length, 0))
        let offset = 0
        for (const n of nodes) {
          n.first = offset / 9
          n.count = n.vertices.length / 9
          data.set(n.vertices, offset)
          offset += n.vertices.length
          n.vertices = null
        }
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
        theme = item.theme
      }
      attributes.forEach((id, i) => {
        gl.enableVertexAttribArray(id)
        gl.vertexAttribPointer(id, [3, 4, 2][i], gl.FLOAT, false, 36, [0, 12, 28][i])
      })
      gl.enable(gl.DEPTH_TEST)
      gl.disable(gl.CULL_FACE)
      function paint(n) {
        if (!n.count) return
        gl.uniformMatrix4fv(matrix, false, n.matrix)
        gl.drawArrays(gl.TRIANGLES, n.first, n.count)
      }
      for (const n of nodes) {
        n.matrix = mul(n.parent?.matrix || mvp, n.anim(t, o))
        if (!n.transparent) paint(n)
      }
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.depthMask(false)
      for (const n of nodes) if (n.transparent) paint(n)
      gl.depthMask(true)
      gl.disable(gl.BLEND)
      for (const id of attributes) gl.disableVertexAttribArray(id)
    }
    return render
  }
  function draw(gl, mvp, t, o, item) {
    if (!contexts.has(gl)) contexts.set(gl, create(gl))
    contexts.get(gl)(mvp, t, o, item)
  }
  return { draw }
})()
