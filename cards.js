const themes = [
  ['水晶球', '#457895', '#202347', '雪人水晶球'],
  ['雪松', '#7c5a9a', '#352650', '星光许愿树'],
  ['麋鹿', '#33798c', '#1c3053', '月下麋鹿'],
  ['金铃', '#a5588a', '#462553', '冬青双铃'],
  ['驯鹿', '#775b99', '#2d234d', '小镇唱片机'],
  ['姜饼人', '#964977', '#411e48', '糖霜姜饼屋'],
]
const wishes = [
  [
    '愿这个冬天，',
    '有人陪你看雪，',
    '也有人祝你快乐。',
    'May you have someone to watch the snow with and wish you joy.',
  ],
  [
    '愿你眼里有光，',
    '口袋里有糖，',
    '心里有盼头。',
    'May your eyes sparkle, your pockets hold sweets, and your heart hold hope.',
  ],
  [
    '愿你许下的心愿，',
    '都在来年春天，',
    '悄悄发芽。',
    'May every wish you make take root and bloom in spring.',
  ],
  [
    '愿你走过的长夜，',
    '尽头都有一盏灯，',
    '在等你回家。',
    'May a light be waiting to welcome you home at the end of every long night.',
  ],
  [
    '愿你喜欢的人，',
    '也正对着星星，',
    '许下关于你的愿。',
    'May the one you love be making a wish about you under these same stars.',
  ],
  [
    '把烦恼交给雪花，',
    '把好运装进袜子，',
    '明早记得拆开。',
    'Let the snow take your worries and fill your stocking with luck.',
  ],
  [
    '愿平凡的日子，',
    '也有热腾腾的饭，',
    '和暖洋洋的陪伴。',
    'May even ordinary days bring you warm meals and good company.',
  ],
  [
    '愿你忙碌之余，',
    '还有时间停下来，',
    '接住一片雪花。',
    'May you always find a moment to stop and catch a snowflake.',
  ],
  [
    '愿你一路向前，',
    '有踏雪的勇气，',
    '也有慢走的自由。',
    'May you have the courage to step into the snow and the freedom to walk slowly.',
  ],
  [
    '愿今夜的铃声，',
    '把你等了很久的',
    '好消息带来。',
    'May the bells tonight bring the good news you have been waiting for.',
  ],
]
function shuffle(list) {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const stamps = sprites('stamp', 6)
let pack = [],
  picked = -1,
  active = null,
  previous = -1,
  drawing = false,
  drawTime = 0,
  bookYaw = 0,
  turnTarget = 0
let sheetContext,
  popContext,
  lastStamp = null
function deal() {
  picked = -1
  drawing = false
  cards.className = ''
  fanFolded = false
  const lines = shuffle(wishes.map((_, i) => i).filter((i) => i !== previous))
  let order = shuffle(themes.map((_, i) => i))
  if (order.every((v, i) => v === pack[i]?.theme)) order.push(order.shift())
  pack = order.map((theme, i) => ({ theme, id: lines[i] }))
  cards.replaceChildren()
  pack.forEach(({ theme }, i) => {
    const node = document.createElement('button'),
      offset = i - 2.5
    node.className = 'card'
    node.setAttribute('aria-label', themes[theme][0] + '贺卡')
    node.setAttribute('aria-pressed', 'false')
    node.style.cssText = `--a:${offset * 11}deg;--x:${offset * 12.4}%;--y:${offset ** 2 * 1.42}%;--i:${i};--layer:${6 - Math.floor(Math.abs(offset))}`
    const img = stamps[theme].cloneNode()
    img.draggable = false
    img.alt = ''
    const paper = document.createElement('span')
    paper.append(img)
    node.append(paper)
    node.onclick = () => choose(i)
    cards.append(node)
  })
  cards.hidden = false
}
function highlight(i) {
  if (i === picked || drawing) return
  picked = i
  musicBox.hush(0.14, 0.061)
  cards.classList.toggle('focused', i >= 0)
  Array.from(cards.children).forEach((node, j) => node.setAttribute('aria-pressed', String(i === j)))
}
function lift(i, from) {
  if (drawing || stage !== 'fan' || fanTime < 1.02) return
  if (i !== picked) highlight(i)
  active = pack[i]
  drawing = true
  drawTime = 0
  const node = cards.children[i]
  const b = node.getBoundingClientRect()
  const origin = from || { x: b.left + b.width / 2, y: b.top + b.height / 2 }
  lastStamp = { ...origin }
  cards.classList.add('drawing')
  const card = stamps[active.theme].cloneNode()
  card.id = 'chosen'
  card.alt = themes[active.theme][0] + '贺卡'
  ;(xrActive ? $('xrControls') : world).append(card)
  $('message').innerHTML = ''
  $('shuffle').hidden = true
  musicBox.chime(19)
  musicBox.hush(0.35, 0.13)
  flyCard()
}
function flyCard() {
  const node = $('chosen')
  if (!node) return
  if (handPoint && drawTime < 0.32 && !stream) lastStamp = { ...handPoint }
  const f = ease((drawTime - 0.14) / 0.64)
  const space = stream || xrActive
  const x = lastStamp.x * (1 - f) + (space ? floating.x : W * 0.5) * f,
    y = lastStamp.y * (1 - f) + (space ? floating.y : H * 0.466) * f
  node.style.left = x + 'px'
  node.style.top = y + 'px'
  node.style.transform =
    'translate(-50%,-50%) perspective(900px) rotateY(' +
    -19 * sin(f * PI) +
    'deg) rotate(' +
    (-7 + 7 * f) +
    'deg) scale(' +
    (0.57 + f * 0.53) +
    ')'
  node.style.opacity = 1 - ease((drawTime - 0.85) / 0.31)
  if (drawTime >= 1.14) {
    node.remove()
    drawing = false
    openBook()
  }
}
function reveal() {
  bookFolded = false
  foldTime = 2.2
  previous = active.id
  book.hidden = true
  book.replaceChildren()
  sheetContext = popContext = null
  $('fold').textContent = '合起'
}
function foldProgress() {
  return openTime > 2.1 ? foldTime : openTime
}
function createFlatBook() {
  if (table.active) table.stop()
  const sheet = document.createElement('canvas')
  sheet.width = 1100
  sheet.height = 1155
  sheet.setAttribute('aria-label', themes[active.theme][3] + ' · ' + wishes[active.id].join(' '))
  book.replaceChildren(sheet)
  sheetContext = sheet.getContext('2d')
  sheetContext.setTransform(1.1, 0, 0, 1.1, 0, 0)
  popContext = null
  bookYaw = turnTarget = 0
  book.hidden = false
  cardInstructions()
}
function drawBook() {
  if (!sheetContext) createFlatBook()
  bookYaw += (turnTarget + (stream || xrActive ? floating.turn : 0) - bookYaw) * 0.14
  const layered = stream || xrActive
  if (layered && !popContext) {
    const relief = document.createElement('canvas')
    relief.width = 800
    relief.height = 840
    relief.className = 'relief'
    relief.setAttribute('aria-hidden', 'true')
    book.append(relief)
    popContext = relief.getContext('2d')
    popContext.setTransform(0.8, 0, 0, 0.8, 0, 0)
  }
  if (popContext) {
    popContext.canvas.hidden = !layered
    popContext.clearRect(0, 0, 1000, 1050)
  }
  sheetContext.clearRect(0, 0, 1000, 1050)
  recordBook.draw(sheetContext, foldProgress(), active, bookYaw, layered ? popContext : null)
}
async function postcard(item) {
  const cv = document.createElement('canvas')
  cv.width = 1080
  cv.height = 1620
  const c = cv.getContext('2d'),
    [, a, b] = themes[item.theme]
  const g = c.createLinearGradient(0, 0, 1080, 1620)
  g.addColorStop(0, b)
  g.addColorStop(1, a)
  c.fillStyle = g
  c.fillRect(0, 0, 1080, 1620)
  c.strokeStyle = '#faccea'
  c.lineWidth = 3
  c.strokeRect(37, 37, 1006, 1546)
  c.lineWidth = 1
  c.strokeRect(49, 49, 982, 1522)
  for (let i = 0; i < 800; i++)
    circle((i * 461) % 1080, (i * i * 673) % 1620, 0.55 + (i % 4) * 0.54, '#cefaff9c', c)
  c.fillStyle = '#ffe9ed'
  c.font = 'italic 66px Georgia,serif'
  c.textAlign = 'center'
  c.fillText('A Christmas Wish', 540, 177)
  c.save()
  c.translate(40, 245)
  recordBook.draw(c, 2.55, item)
  c.restore()
  c.save()
  c.translate(540, 1425)
  c.rotate(0.08)
  if (location.protocol !== 'file:' || window.embedded) c.drawImage(stamps[item.theme], -61, -84, 122, 168)
  else {
    c.font = '72px Georgia'
    c.fillText('✦', 0, 17)
  }
  c.restore()
  c.font = '23px Georgia,serif'
  c.fillText('D E C E M B E R', 286, 1437)
  c.fillText('T W E N T Y  F I V E', 808, 1437)
  return cv.toDataURL('image/png')
}

// Hold the last deliberate hand state through brief tracking gaps.
let fanFolded = false,
  bookFolded = false,
  foldTime = 2.2
function foldFan(closed) {
  if (fanFolded === closed || drawing) return
  fanFolded = closed
  hover = -1
  samples = []
  armed = false
  highlight(-1)
  cards.classList.toggle('stacked', closed)
  $('pointer').hidden = true
  cardGuide()
}
function foldBook(closed) {
  if (bookFolded === closed) return
  bookFolded = closed
  $('fold').textContent = closed ? '展开' : '合起'
  if (stage === 'open')
    $('message').querySelector('strong').textContent = closed ? '张掌或轻点打开' : '圣诞快乐'
}
function animateFold(dt) {
  if (openTime <= 2.1) return
  foldTime = Math.max(0.15, Math.min(2.2, foldTime + dt * (bookFolded ? -3.6 : 2.9)))
}
