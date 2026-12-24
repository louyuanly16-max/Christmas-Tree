// A hinged record case. Local coordinates on the platter use x, depth, height.
const recordBook = (() => {
  const paper = '#fff1f6',
    gold = '#ffd2bb',
    green = '#2d3664',
    red = '#a04d86'
  let c, angle, fold
  function poly(points, color, outline, width = 1) {
    c.beginPath()
    for (let [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fillStyle = color
    c.fill()
    if (outline) {
      c.strokeStyle = outline
      c.lineWidth = width
      c.stroke()
    }
  }
  function oval(x, y, w, h, color, outline, width = 1) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, tau)
    c.fill()
    if (outline) {
      c.lineWidth = width
      c.strokeStyle = outline
      c.stroke()
    }
  }
  function box(x, y, w, h, color, outline, width = 1) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
    if (outline) {
      c.lineWidth = width
      c.strokeStyle = outline
      c.strokeRect(x, y, w, h)
    }
  }
  function wire(points, color, width) {
    c.beginPath()
    for (const pt of points) c.lineTo(...pt)
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
  function label(str, x, y, font, ink) {
    c.font = font
    c.fillStyle = ink
    c.textAlign = 'center'
    c.fillText(str, x, y)
  }
  function snowStar(x, y, r) {
    poly(
      Array.from({ length: 8 }, (_, i) => [
        x + cos((i * PI) / 4) * r * (i % 2 ? 0.24 : 0.81),
        y + sin((i * PI) / 4) * r * (i % 2 ? 0.24 : 1),
      ]),
      paper,
    )
  }
  function sky(t, theme) {
    const grad = c.createLinearGradient(0, 0, 0, 340)
    grad.addColorStop(0, themes[theme][2])
    grad.addColorStop(1, ['#79c8e8', '#bd8cdb', '#47bcad', '#e192a7', '#d285be', '#ef947f'][theme])
    box(-400, 0, 800, 350, grad)
    if (theme !== 2) {
      c.beginPath()
      c.arc(275, 102, 44, -1.17, 2.52)
      c.quadraticCurveTo(299, 137, 275 + 44 * cos(-1.17), 102 + 44 * sin(-1.17))
      c.fillStyle = '#ffe4a4'
      c.fill()
    }
    for (let i = 0; i < 78; i++) {
      const x = -387 + ((i * 173) % 775),
        y = ((i * i * 37 + t * ((i % 3) + 6)) % 264) + 13
      if (i % 7 === 0) snowStar(x, y, 6)
      else oval(x, y, 1 + (i % 2), 1 + (i % 2), '#ffeeccbc')
    }
    for (let j = 0; j < 3; j++) {
      const ridge = []
      for (let k = -50; k <= 50; k++)
        ridge.push([k * 8, 208 + 41 * j + sin(k * 0.21 + j) * 19 + sin(k * 0.54) * 8 + cos(k * 1.4) * 3])
      poly([...ridge, [400, 350], [-400, 350]], ['#8271b5', '#42628e', '#202649'][j])
      if (j > 0)
        for (let [x, y] of ridge) {
          let h = (22 + 15 * cos(x) + 9 * sin(x * 7)) * j * 0.74
          poly(
            [
              [x - 12, y + 7],
              [x, y - h],
              [x + 12, y + 7],
            ],
            j === 1 ? '#42628e' : '#202649',
          )
        }
    }
    const cable = []
    for (let i = 0; i < 19; i++) {
      const x = i * 44 - 396,
        y = 24 + sin((i * PI) / 18) * 37
      cable.push([x, y])
      oval(x, y + 6, 5, 6, '#ffdb83')
      oval(x, y + 6, 2.9, 4, '#fff7d8')
    }
    wire(cable, '#1b2020', 2.6)
    label('Merry Christmas', 0, theme === 4 ? 143 : 103, 'italic 50px Georgia,serif', paper)
    if (theme === 4) label('✦    N O R T H    P O L E    P O S T    ✦', 0, 181, '17px Georgia,serif', gold)
  }
  function lid(progress, t, theme) {
    const a = progress * PI * 0.56
    const pitch = 0.93 * sin(a) - 0.66 * cos(a)
    c.save()
    c.transform(1, 0, -sin(angle) * 0.2 * sin(a), pitch, 500, 397)
    c.translate(0, -368)
    if (Math.abs(pitch) > 0.002) {
      if (pitch > 0) {
        box(-419, -14, 838, 385, red, '#35254b', 8)
        box(-411, -5, 822, 365, '#643968', gold, 4)
        sky(t, theme)
        box(-400, 0, 800, 350, 'transparent', gold, 3)
        wire(
          [
            [-407, 349],
            [407, 349],
          ],
          '#211a40',
          8,
        )
      } else {
        c.translate(0, 368)
        c.scale(1, -1)
        box(-420, 0, 840, 368, red, gold, 6)
        box(-400, 15, 800, 336, '#653563', gold, 3)
        if (stamps[theme].naturalWidth) c.drawImage(stamps[theme], -111, 28, 222, 308)
        for (const x of [-260, 260]) snowStar(x, 190, 39)
      }
    }
    c.restore()
  }
  function deck(turn, t) {
    poly(
      [
        [47, 636],
        [952, 636],
        [951, 674],
        [49, 674],
      ],
      '#693961',
      gold,
      5,
    )
    poly(
      [
        [82, 396],
        [918, 396],
        [953, 639],
        [47, 639],
      ],
      green,
      gold,
      6,
    )
    poly(
      [
        [95, 406],
        [905, 406],
        [939, 630],
        [61, 630],
      ],
      '#3b6381',
      '#d798c4',
      2,
    )
    for (const x of [150, 777]) {
      box(x, 386, 74, 28, '#c779a3', '#481d4a', 2)
      box(x, 392, 74, 7, '#ffe3a5')
    }
    oval(465, 519, 318, 118, '#051923', gold, 4)
    oval(465, 505, 317, 117, '#17162f', '#f3abd3', 3)
    for (let j = 0; j < 36; j++) {
      const r = 305 - j * 6
      oval(465, 505, r, r * 0.36, 'transparent', j % 4 ? '#343260' : '#765487', 1.5)
    }
    for (let i = 0; i < 8; i++) {
      const a = turn + (i * PI) / 4
      poly(
        [
          [465, 505],
          [465 + cos(a) * 307, 505 + sin(a) * 112],
          [465 + cos(a + 0.15) * 308, 505 + sin(a + 0.15) * 112],
        ],
        '#b4ddff16',
      )
    }
    oval(465, 504, 215, 79, '#c99cc8', '#75593b', 3)
    oval(465, 499, 215, 79, '#f6edff')
    oval(465, 499, 94, 35, red, gold, 3)
    for (let [x, y, r] of [
      [836, 467, 39],
      [875, 590, 28],
    ]) {
      oval(x, y, r, r * 0.62, '#8b593e', gold, 2)
      oval(x, y - 11, r, r * 0.62, gold, '#fff2be', 2)
      oval(x, y - 14, r * 0.86, r * 0.47, '#30335c')
    }
    const arm = [
      [835, 447],
      [801, 465],
      [766, 524],
      [716, 551],
    ]
    wire(arm, '#654027', 18)
    wire(arm, '#ffc5be', 14)
    wire(arm, '#ffe3a3', 4)
    poly(
      [
        [696, 546],
        [735, 532],
        [750, 551],
        [711, 569],
      ],
      '#27191b',
      gold,
      3,
    )
    for (let x of [98, 862]) box(x, 641, 42, 31, gold, '#896147', 4)
  }
  // Folded paper models use the moving tangent and radial axes of the record.
  function model(x, d, a, k, kind, t) {
    const project = (u, v, h) => {
      const depth = (u * sin(a) + v * cos(a)) * k - h * (1 - fold) * k
      return [x + (u * cos(a) - v * sin(a)) * k + angle * h * fold * k, d + depth * 0.365 - h * fold * k]
    }
    const side = (pts, fill, edge, width) =>
      poly(
        pts.map((p) => project(...p)),
        fill,
        edge,
        width,
      )
    const shadow = k * fold
    oval(x + 9, d + 4, 62 * shadow, 15 * shadow, '#42292044')
    if (kind === 'pine') {
      for (let j = 0; j < 3; j++) {
        const z = j * 44,
          r = 55 - j * 12
        let faces = []
        for (let m = 0; m < 8; m++) {
          const u = (m * PI) / 4,
            v = ((m + 1) * PI) / 4
          const edge = [r * cos(u), r * sin(u), z],
            next = [r * cos(v), r * sin(v), z]
          faces.push({
            pts: [edge, next, [0, 0, z + 106 - j * 6]],
            depth: sin(a + (u + v) / 2),
            color: ['#18355b', '#267c8a', '#91e1cf', '#376192'][m % 4],
          })
        }
        for (const face of faces.sort((l, r) => l.depth - r.depth)) {
          side(face.pts, face.color)
          const [q, r, top] = face.pts
          side(
            [top, r.map((v, i) => v * 0.34 + top[i] * 0.66), q.map((v, i) => v * 0.34 + top[i] * 0.66)],
            '#e0fcff',
          )
        }
      }
      snowStar(...project(0, 0, 188), 8 * fold)
    } else if (kind === 'house') {
      const light = sin(t * 2) > 0.5 ? '#fff7bf' : '#ffd378'
      const sy = cos(a) > 0 ? 1 : -1,
        sx = sin(a) > 0 ? 1 : -1
      side(
        [
          [sx * 62, -51, 0],
          [sx * 62, 51, 0],
          [sx * 62, 51, 97],
          [sx * 62, -51, 97],
        ],
        '#913d77',
        '#5c245b',
        2,
      )
      const face = (u, h) => [u, sy * 51, h]
      side([face(-62, 0), face(62, 0), face(62, 96), face(0, 157), face(-62, 96)], '#ea8ba2', '#642d5d', 2.4)
      for (let u of [-41, 21]) {
        side([face(u, 40), face(u + 20, 40), face(u + 20, 70), face(u, 70)], light, '#632f1f', 2)
      }
      side([face(-12, 1), face(12, 1), face(12, 49), face(-12, 49)], '#68372a')
      side(
        [
          [sx * 62, -19, 36],
          [sx * 62, 6, 36],
          [sx * 62, 6, 69],
          [sx * 62, -19, 69],
        ],
        light,
        '#642d5d',
        2,
      )
      wire([project(sx * 62, -6, 36), project(sx * 62, -6, 69)], '#884320', 2)
      for (let m of [-sx, sx]) {
        side(
          [
            [0, -64, 164],
            [0, 64, 164],
            [m * 74, 64, 93],
            [m * 74, -64, 93],
          ],
          m < 0 ? '#c6c1ed' : '#fff8fc',
          '#b5926b',
          2,
        )
        if (m === sx)
          for (let z = -45; z < 55; z += 18)
            wire([project(0, z, 164), project(m * 74, z, 93)], '#b38e624f', 1.15)
      }
    } else {
      const p = (x, h) => [x, 0, h]
      side([p(-106, 0), p(106, 0), p(106, 119), p(-106, 119)], '#ffc9dc', '#955b8e', 3)
      side([p(-106, 0), p(0, 72), p(106, 0)], paper, '#b28f5e', 1.5)
      side([p(-106, 119), p(106, 119), p(0, 48)], '#ffe3f0', '#cba675', 2)
      oval(...project(0, 0, 51), 15 * k * fold, 15 * k * fold, '#af3572', gold, 2)
      snowStar(...project(0, 0, 51), 7 * k * fold)
      const cycle = (t - 2.62) % 7.8
      if (cycle > 0 && cycle < 4) {
        const f = ease(cycle / 1.32),
          rise = 113 + f * 72 + sin(t * 3) * 5
        c.save()
        c.globalAlpha *= ease(cycle / 0.5) * (1 - ease((cycle - 3.25) / 0.75))
        side(
          [p(-39, rise), p(-28, rise + 23), p(-13, rise + 28), p(0, rise + 14), p(0, rise - 34)],
          '#de458e',
          gold,
          1,
        )
        side(
          [p(39, rise), p(28, rise + 23), p(13, rise + 28), p(0, rise + 14), p(0, rise - 34)],
          '#ff91b0',
          gold,
          1,
        )
        side([p(-39, rise), p(0, rise - 34), p(0, rise - 5)], '#903975')
        c.restore()
      }
    }
  }
  function village(t) {
    const turn = t * 0.235 + angle * 0.8
    const pieces = [
      [-127, -57, 0.89, 'house'],
      [112, -91, 0.93, 'pine'],
      [158, 47, 0.73, 'house'],
      [-105, 118, 0.69, 'pine'],
      [37, 160, 0.46, 'pine'],
      [-183, 3, 0.72, 'pine'],
      [0, 0, 0.92, 'letter'],
    ]
    const queue = pieces.map(([x, z, k, type]) => {
      const d = x * sin(turn) + z * cos(turn)
      return { x: 465 + x * cos(turn) - z * sin(turn), d: 492 + d * 0.365, k, type }
    })
    for (let obj of queue.sort((l, r) => l.d - r.d)) {
      model(obj.x, obj.d, obj.type === 'letter' ? angle : turn + 0.32, obj.k, obj.type, t)
    }
  }
  // Each paper cutout rotates around a hinge on the page. Its height projects
  // into the page when flat, and into the viewer's plane as it stands up.
  function hinge(x, y, k, delay, draw) {
    const f = ease((fold - delay) / (1 - delay)),
      a = (f * PI) / 2
    if (!f) return
    c.save()
    c.globalAlpha *= ease(f * 4)
    c.transform(k, 0, -angle * sin(a) * k, (sin(a) + 0.28 * cos(a)) * k, x + (y - 480) * angle, y)
    draw(f)
    c.restore()
  }
  function star(x, y, r, light = paper, shade = gold) {
    for (let i = 0; i < 10; i++) {
      const tip = (j) => [
        x + sin((j * PI) / 5) * r * (j % 2 ? 0.45 : 1),
        y - cos((j * PI) / 5) * r * (j % 2 ? 0.45 : 1),
      ]
      poly([[x, y], tip(i), tip(i + 1)], i % 2 ? light : shade)
    }
  }
  function faceted(x, y, w, h, colors, n = 12) {
    const p = (j) => [x + w * sin((j * tau) / n), y - h * cos((j * tau) / n)]
    for (let j = 0; j < n; j++)
      poly(
        [[x - w * 0.18, y - h * 0.09], p(j), p(j + 1)],
        colors[Math.floor((j * colors.length) / n)],
        colors[Math.floor((j * colors.length) / n)],
        0.9,
      )
  }
  function landscape(theme, t, popup) {
    const [, tint, ink] = themes[theme]
    poly(
      [
        [47, 634],
        [953, 634],
        [951, 674],
        [49, 674],
      ],
      ink,
      gold,
      5,
    )
    poly(
      [
        [82, 395],
        [918, 395],
        [953, 639],
        [47, 639],
      ],
      tint,
      gold,
      5,
    )
    poly(
      [
        [97, 407],
        [903, 407],
        [937, 625],
        [63, 625],
      ],
      ink,
      '#f2c3df',
      2,
    )
    for (let i = 0; i < 19; i++) {
      const x = 104 + i * 44
      if (i % 3 === 0) snowStar(x, 652, 7)
      else oval(x, 652, 2, 2, gold)
    }
    oval(500, 520, 389, 102, tint, gold, 3)
    oval(500, 503, 389, 101, '#bfbce7', paper, 3)
    oval(500, 496, 384, 97, theme === 2 ? '#94dddc' : '#fff6fc')
    for (let i = 0; i < 24; i++) {
      const a = (tau * i) / 24
      oval(500 + 361 * cos(a), 496 + 88 * sin(a), 5 + 3 * sin(i + t), 2.8, '#958fce88')
    }
    if (!fold) return
    if (popup) c = popup
    if (theme !== 3)
      for (const [x, y, k] of [
        [217, 470, 0.88],
        [776, 474, 0.78],
        [160, 515, 0.52],
        [847, 512, 0.59],
      ]) {
        model(x + angle * (y - 480), y, 0.3 + angle, k, 'pine', t)
      }
    oval(500, 539, 238, 30, '#50448436')
    if (theme === 0) snowGlobe(t)
    else if (theme === 1) lightTree(t)
    else if (theme === 2) moonDeer(t)
    else if (theme === 3) ringBells(t)
    else if (theme === 5) cookieHouse(t)
    for (const [x, y, r] of [
      [277, 571, 15],
      [683, 578, 11],
      [810, 536, 12],
      [185, 541, 10],
    ]) {
      hinge(x, y, 1, 0.48, () => star(0, -r, r * (1 + 0.1 * sin(t * 2 + x)), paper, '#d596c8'))
    }
  }
  function snowGlobe(t) {
    hinge(500, 556, 1, 0.02, () => {
      oval(0, -200, 177, 177, '#8bcdea', paper, 8)
      oval(0, -200, 166, 166, '#3767a4', '#caedfc', 3)
      c.save()
      c.beginPath()
      c.arc(0, -200, 163, 0, tau)
      c.clip()
      for (const x of [-130, -86, 90, 135]) {
        const y = -103 + 13 * sin(x)
        poly(
          [
            [x - 58, y],
            [x, y - 134],
            [x + 58, y],
          ],
          '#233863',
        )
        poly(
          [
            [x, y - 134],
            [x + 58, y],
            [x, y - 16],
          ],
          '#5ac0c5',
        )
      }
      oval(0, -48, 207, 100, '#d6ebff')
      for (const side of [-1, 1]) {
        wire(
          [
            [side * 46, -168],
            [side * 100, -199],
            [side * 111, -225],
          ],
          '#653552',
          6,
        )
        wire(
          [
            [side * 100, -199],
            [side * 123, -198],
          ],
          '#653552',
          5,
        )
      }
      const snow = ['#e2eaff', '#b0d1f9', '#e1efff', '#fffaff', '#ffffff', '#fff6fd']
      faceted(0, -154, 70, 66, snow, 12)
      faceted(0, -244, 56, 50, snow, 12)
      poly(
        [
          [-55, -207],
          [44, -214],
          [53, -190],
          [-51, -184],
        ],
        '#d33576',
      )
      poly(
        [
          [17, -202],
          [46, -200],
          [78, -148],
          [46, -157],
        ],
        '#ff85a8',
      )
      for (const x of [-20, 19]) {
        oval(x, -251, 5, 6, '#30294c')
        oval(x * 1.7, -235, 10, 6, '#f6a5c4')
      }
      poly(
        [
          [-5, -245],
          [28, -238],
          [-5, -232],
        ],
        '#f5843e',
      )
      for (const y of [-166, -143, -120]) oval(0, y, 5, 5, '#49315d')
      c.save()
      c.translate(0, -281)
      c.rotate(-0.13)
      box(-40, -49, 80, 50, '#241d48')
      box(-40, -17, 80, 15, '#ef6f93')
      box(-62, -3, 124, 10, '#423462')
      c.restore()
      for (let i = 0; i < 53; i++) {
        const x = sin(i * 61) * 149 + 12 * sin(i + t * 1.6),
          y = -369 + ((i * 73 + t * (15 + (i % 5) * 5)) % 323)
        if (i % 7 === 0) snowStar(x, y, 10)
        else oval(x, y, 2.9, 2.9, '#fffaffce')
      }
      c.restore()
      c.beginPath()
      c.arc(0, -200, 150, 0.99 * PI, 1.31 * PI)
      c.lineWidth = 9
      c.strokeStyle = '#ffffffb5'
      c.stroke()
      snowStar(119, -283, 23)
      poly(
        [
          [-114, -72],
          [114, -72],
          [142, 0],
          [-142, 0],
        ],
        '#5e5295',
        gold,
        5,
      )
      poly(
        [
          [-114, -72],
          [-80, -72],
          [-96, 0],
          [-142, 0],
        ],
        '#837bd0',
      )
      box(-148, -8, 296, 13, gold)
      for (let j = -2; j <= 2; j++) star(j * 41, -37, j === 0 ? 23 : 12)
    })
  }
  function parcel(x, y, k, ink, side) {
    hinge(x, y, k, 0.45, () => {
      box(-45, -71, 90, 71, ink)
      poly(
        [
          [45, 0],
          [66, -11],
          [66, -82],
          [45, -71],
        ],
        side,
      )
      poly(
        [
          [-45, -71],
          [-21, -82],
          [66, -82],
          [45, -71],
        ],
        '#fcd1e5',
      )
      box(-50, -73, 99, 15, side)
      box(-8, -73, 17, 73, gold)
      for (const s of [-1, 1])
        poly(
          [
            [0, -74],
            [s * 32, -101],
            [s * 38, -81],
          ],
          gold,
          paper,
          2,
        )
    })
  }
  function lightTree(t) {
    for (let j = 0; j < 4; j++) {
      hinge(500, 533 - j * 9, 1, 0.1 * j, (f) => {
        const y = -j * 66,
          w = (178 - j * 31) * (0.34 + 0.66 * f),
          h = 147 - j * 5
        const colors = ['#207978', '#4cb9ac', '#8de0c7', '#388b9e', '#245882', '#1e486c']
        for (let i = 0; i < 6; i++) {
          const end = (n) => [((n - 3) * w) / 3, y + (n % 2 ? 13 : -7)]
          poly([[0, y - h], end(i), end(i + 1)], colors[i], colors[i], 1)
          wire([end(i), end(i + 1)], '#d7fff3', 4)
        }
        const points = []
        for (let i = 0; i <= 10; i++) {
          const x = (i - 5) * w * 0.143,
            b = y - 41 + 16 * sin((PI * i) / 10)
          points.push([x, b])
          if (i % 2 === 0) oval(x, b, 9, 9, ['#ffe1a3', '#ff8abd', '#cbb4ff'][(i / 2 + j) % 3], paper, 2)
        }
        wire(points, gold, 2.5)
        for (let i = 0; i < 4; i++)
          snowStar((i - 1.5) * w * 0.28, y - 59 + 6 * cos(i * 4), 5 + 4 * sin(t * 3 + i + j))
      })
    }
    hinge(500, 540, 1, 0.56, () => star(0, -370, 37 + 4 * sin(t * 2), '#fffaca', '#ffb154'))
    parcel(320, 539, 0.94, '#ed7199', '#a53876')
    parcel(675, 540, 0.82, '#9377c6', '#635392')
    parcel(590, 568, 0.62, '#ffa684', '#cd6177')
    parcel(405, 571, 0.63, '#9796de', '#72459a')
  }
  function moonDeer(t) {
    hinge(469, 515, 1, 0, () => {
      // A crescent cut from a folded sheet of warm ivory.
      c.beginPath()
      c.arc(-75, -183, 140, 1.18, tau - 1.18)
      c.bezierCurveTo(-178, -258, -178, -108, -75 + 140 * cos(1.18), -183 + 140 * sin(1.18))
      c.fillStyle = '#ffdf98'
      c.fill()
      c.strokeStyle = paper
      c.lineWidth = 4
      c.stroke()
      star(-35, -274, 21 + 3 * sin(t * 2))
    })
    hinge(500, 550, 1, 0.16, () => {
      const cream = '#fff0d8',
        pink = '#f89fb6',
        shade = '#b05c8b'
      for (const [x, d, col] of [
        [-79, -55, shade],
        [56, 57, shade],
        [-89, 12, pink],
        [63, 0, pink],
      ]) {
        poly(
          [
            [x - 14, -119],
            [x + d - 14, -64],
            [x + d, -6],
            [x + d + 11, -6],
            [x + d + 2, -62],
            [x + 20, -117],
          ],
          col,
          '#7b4176',
          2,
        )
        box(x + d - 2, -10, 17, 9, '#5c3663')
      }
      poly(
        [
          [-96, -123],
          [-147, -169],
          [-122, -174],
          [-74, -151],
        ],
        cream,
      )
      poly(
        [
          [-113, -149],
          [-62, -181],
          [44, -169],
          [98, -233],
          [122, -215],
          [83, -117],
          [43, -89],
          [-45, -97],
          [-94, -83],
        ],
        pink,
        cream,
        3,
      )
      poly(
        [
          [-113, -149],
          [-62, -181],
          [44, -169],
          [-40, -133],
        ],
        '#ffc3b9',
      )
      poly(
        [
          [-94, -83],
          [-40, -133],
          [83, -117],
          [43, -89],
          [-45, -97],
        ],
        shade,
      )
      poly(
        [
          [44, -169],
          [98, -233],
          [83, -117],
        ],
        '#e57299',
      )
      poly(
        [
          [98, -233],
          [122, -215],
          [83, -117],
        ],
        cream,
      )
      for (let i = 0; i < 8; i++) oval(-89 + 18 * i, -148 + sin(i * 2) * 9, 3.9, 3.9, cream)
      c.save()
      c.translate(98, -221)
      c.rotate(0.065 * sin(t * 1.9))
      for (const s of [-1, 1]) {
        const a = s < 0 ? 1 : 0.8
        wire(
          [
            [0, -19],
            [s * 20, -57],
            [s * 62, -80 * a],
            [s * 74, -127 * a],
          ],
          cream,
          8,
        )
        wire(
          [
            [s * 40, -68],
            [s * 35, -98],
            [s * 43, -118],
          ],
          cream,
          6,
        )
        wire(
          [
            [s * 65, -97 * a],
            [s * 94, -119 * a],
          ],
          cream,
          6,
        )
      }
      poly(
        [
          [0, -22],
          [-66, -63],
          [-44, -18],
        ],
        pink,
        cream,
        3,
      )
      poly(
        [
          [-19, -34],
          [29, -43],
          [57, -12],
          [94, -7],
          [81, 16],
          [30, 19],
          [4, 38],
          [-13, 10],
        ],
        pink,
        cream,
        3,
      )
      poly(
        [
          [29, -43],
          [57, -12],
          [4, 38],
        ],
        '#ffc5bf',
      )
      poly(
        [
          [57, -12],
          [94, -7],
          [81, 16],
          [30, 19],
        ],
        cream,
      )
      oval(88, -4, 11, 9, '#c33264')
      oval(39, -14, 5, 6, '#3c224b')
      c.restore()
      wire(
        [
          [67, -192],
          [108, -175],
        ],
        '#bf3464',
        13,
      )
      oval(84, -173, 12, 12, '#ffbb57', cream, 2)
    })
    for (let i = 0; i < 5; i++)
      hinge(324 + i * 78, 550, 1, 0.36, () =>
        star(0, -102 - 16 * sin(i + t) - i * 20, 8 + 3 * sin(t * 2 + i)),
      )
  }
  function ringBells(t) {
    for (const s of [-1, 1])
      hinge(500 + s * 260, 520, 0.93, 0.2, () => {
        c.scale(s, 1)
        for (const a of [-0.29, 0.44, 1.14]) {
          c.save()
          c.rotate(a)
          for (const d of [-1, 1]) {
            poly(
              [
                [0, 0],
                [d * 39, -48],
                [d * 23, -53],
                [d * 35, -92],
                [d * 18, -88],
                [0, -148],
              ],
              d > 0 ? '#24707b' : '#54b4a4',
              '#ceecce',
              2,
            )
          }
          c.restore()
        }
        for (const [x, y] of [
          [-15, -18],
          [18, -24],
          [6, 2],
        ]) {
          faceted(x, y, 20, 20, ['#ff8c99', '#ac2655', '#e74865', '#fa7083'], 8)
          oval(x - 5, y - 7, 4, 4, paper)
        }
      })
    hinge(500, 553, 1, 0.04, () => {
      for (const s of [-1, 1]) {
        c.save()
        c.translate(s * 50, -251)
        c.rotate(-s * 0.42 + 0.18 * sin(3.5 * t + s * 0.56))
        const edge = (i) => [(i - 3) * 35, 186 - 12 * Math.abs(i - 3)]
        const neck = (i) => [(i - 3) * 22, 54 - 42 * cos((i - 3) * 0.49)]
        const hues = ['#c56742', '#ffc35b', '#fff0af', '#ffcf69', '#ee934a', '#ac4b50']
        for (let i = 0; i < 6; i++) poly([neck(i), neck(i + 1), edge(i + 1), edge(i)], hues[i], hues[i], 1.4)
        oval(0, 172, 111, 29, '#8b4056', '#ffe49a', 9)
        oval(-14 * sin(3.5 * t), 189, 24, 24, '#ffb351', '#ffe9af', 5)
        wire(
          [
            [-90, 132],
            [0, 149],
            [90, 132],
          ],
          paper,
          6,
        )
        star(0, 96, 29, paper, '#f29e4d')
        c.restore()
      }
      for (const s of [-1, 1]) {
        poly(
          [
            [0, -250],
            [s * 128, -348],
            [s * 156, -280],
            [s * 119, -229],
          ],
          '#f875a5',
          paper,
          3,
        )
        poly(
          [
            [0, -250],
            [s * 156, -280],
            [s * 119, -229],
          ],
          '#b73a74',
        )
        poly(
          [
            [0, -266],
            [s * 82, -189],
            [s * 57, -193],
            [s * 44, -161],
          ],
          '#d1346c',
          '#ffb8c9',
          2,
        )
      }
      faceted(0, -257, 34, 31, ['#fcc4c5', '#dd4676', '#b82b67', '#fe8a99'], 8)
      for (const s of [-1, 1])
        for (let j = 0; j < 2; j++) {
          const x = 248 * s + j * 26 * s,
            y = -184 - j * 43
          wire(
            [
              [x, y],
              [x + s * (18 + sin(t * 4) * 6), y - 18],
            ],
            gold,
            6,
          )
        }
    })
  }
  function cookieHouse(t) {
    hinge(500, 538, 1, 0.02, () => {
      const cream = '#fff4dc',
        icing = '#ff9eb8'
      poly(
        [
          [-155, 0],
          [103, 0],
          [103, -166],
          [-27, -293],
          [-155, -166],
        ],
        '#c26847',
        '#803251',
        5,
      )
      poly(
        [
          [103, 0],
          [177, -34],
          [177, -193],
          [103, -166],
        ],
        '#8c4050',
        cream,
        3,
      )
      poly(
        [
          [-27, -293],
          [51, -309],
          [202, -195],
          [106, -151],
        ],
        '#e67086',
        cream,
        4,
      )
      for (let i = 0; i < 5; i++)
        wire(
          [
            [i * 17 - 23, -290 - i * 3],
            [117 + i * 18, -162 - i * 7],
          ],
          '#ffb7c5',
          6,
        )
      box(100, -306, 43, 62, '#ac5153', cream, 3)
      box(94, -315, 54, 18, cream)
      for (let i = 0; i < 3; i++) {
        const p = (i / 3 + t * 0.32) % 1
        oval(120 + 19 * sin(p * 5), -320 - p * 60, 5 + 11 * p, 7 + 9 * p, 'rgba(255,245,240,' + (1 - p) + ')')
      }
      wire(
        [
          [-179, -151],
          [-27, -307],
          [113, -151],
          [198, -188],
        ],
        cream,
        16,
      )
      for (let i = 0; i <= 12; i++) {
        const x = -169 + i * 23.4,
          y = -154 - Math.min(i, 12 - i) * 24
        oval(x, y, 10, 11, cream)
        oval(x, y, 6, 6, ['#fa7d97', '#61c6b5', '#ffc24e'][i % 3])
      }
      for (const x of [-110, 56, 141]) {
        box(x - 20, -118, 40, 52, '#ffe486', cream, 7)
        wire(
          [
            [x, -118],
            [x, -66],
          ],
          '#ae5547',
          4,
        )
        wire(
          [
            [x - 20, -91],
            [x + 20, -91],
          ],
          '#ae5547',
          4,
        )
      }
      oval(-27, -183, 33, 33, '#7f4054', cream, 7)
      star(-27, -183, 26)
      oval(-27, -86, 36, 36, '#753454', cream, 6)
      box(-63, -85, 72, 85, '#753454')
      for (const x of [-63, 9])
        wire(
          [
            [x, -85],
            [x, 0],
          ],
          cream,
          6,
        )
      oval(-41, -44, 5, 5, gold)
      wire(
        [
          [-157, -3],
          [102, -3],
          [176, -35],
        ],
        cream,
        10,
      )
    })
    for (const s of [-1, 1])
      hinge(500 + s * 226, 555, 0.85, 0.34, () => {
        c.save()
        c.translate(0, -63)
        c.rotate(s * 0.11 * sin(t * 3))
        const crust = '#994744',
          biscuit = '#e29458'
        for (const col of [crust, biscuit]) {
          const w = col === crust ? 43 : 35
          wire(
            [
              [-28, 48],
              [0, 5],
              [30, 48],
            ],
            col,
            w,
          )
          wire(
            [
              [-53, -38],
              [0, -10],
              [52, -47],
            ],
            col,
            w,
          )
          wire(
            [
              [0, -28],
              [0, 12],
            ],
            col,
            w + 11,
          )
        }
        oval(0, -71, 47, 44, biscuit, crust, 4)
        for (const x of [-17, 17]) oval(x, -78, 5, 6, paper)
        wire(
          [
            [-15, -60],
            [0, -53],
            [15, -60],
          ],
          paper,
          5,
        )
        for (const y of [-10, 9]) oval(0, y, 6, 6, y > 0 ? '#a23965' : '#38b9b2')
        c.restore()
      })
  }
  function page(lines, progress, ink) {
    c.save()
    c.translate(500, 665)
    c.scale(1, progress)
    box(-446, 0, 892, 367, '#81427c', '#f8b1cf', 5)
    box(-434, 0, 868, 351, paper, '#99497b', 4)
    box(-417, 16, 834, 318, 'transparent', '#c487b4', 2)
    box(-413, 20, 826, 310, 'transparent', '#ecbdd7', 1)
    for (let x of [-375, 375]) {
      oval(x, 61, 19, 19, ink)
      snowStar(x, 61, 11)
      wire(
        [
          [x, 103],
          [x, 257],
        ],
        '#be7caa',
        1,
      )
      oval(x, 285, 4, 4, ink)
    }
    for (let j = 0; j < 3; j++) label(lines[j], 0, 81 + j * 53, '600 41px "Songti SC",serif', ink)
    wire(
      [
        [-108, 211],
        [108, 211],
      ],
      '#be7caa',
      2,
    )
    const rows = ['']
    c.font = 'italic 31px Georgia,serif'
    for (let word of lines[3].split(' ')) {
      let i = rows.length - 1,
        part = (rows[i] + ' ' + word).trim()
      if (c.measureText(part).width > 690) rows.push(word)
      else rows[i] = part
    }
    rows.forEach((r, j) => label(r, 0, 256 + j * 35 - (rows.length - 2) * 16, c.font, ink))
    c.restore()
  }
  function draw(context, t, item, yaw = 0, popup = null) {
    angle = yaw
    const opening = ease((t - 0.33) / 1.08)
    fold = ease((t - 1.01) / 0.91)
    const sheet = ease((t - 1.27) / 0.82)
    // Separate planes only during live viewing. Export remains a single complete canvas.
    for (const layer of popup ? [context, popup] : [context]) {
      layer.save()
      layer.lineJoin = layer.lineCap = 'round'
      layer.translate(500, 510)
      layer.transform(1, yaw * 0.13, -yaw * 0.12, 1, 0, 0)
      layer.translate(-500, -510)
    }
    c = context
    if (sheet > 0) page(wishes[item.id], sheet, themes[item.theme][2])
    if (opening > 0.353) lid(opening, t, item.theme)
    if (item.theme === 4) {
      deck(t * 0.235 + angle, t)
      if (popup) c = popup
      if (fold > 0) village(t)
    } else landscape(item.theme, t, popup)
    c = context
    if (opening <= 0.353) lid(opening, t, item.theme)
    c.restore()
    popup?.restore()
  }
  return { draw }
})()
