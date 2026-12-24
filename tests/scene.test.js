// Office scene: a tap lands on what the person can see, labels first. Run: node --test tests/scene.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const studioScene = require('../office/scene.js')

const gradient = { addColorStop() {} }
const canvas = () => {
  const el = {}
  const ctx = new Proxy({ canvas: el, measureText: s => ({ width: String(s).length * 12.6 }) }, {
    get: (o, k) => k in o ? o[k] : /^create/.test(String(k)) ? () => gradient : () => {},
    set: (o, k, v) => (o[k] = v, true)
  })
  el.getContext = () => ctx
  return el
}
const labels = { 'star:12': 'Art', claude: 'Claude', gpt: 'ChatGPT', decisions: 'Spitz', projects: 'Files', mail: 'Mail' }

function room(o) {
  const drawn = [], el = canvas(), ctx = el.getContext()
  let from = [0, 0]
  ctx.translate = (x, y) => { from = [x, y] }
  ctx.restore = () => { from = [0, 0] }
  ctx.fillText = (s, x, y) => drawn.push([String(s), from[0] + x, from[1] + y])
  const scene = studioScene(el, canvas, { room: { width: 1586, height: 992 }, cast: { width: 1680, height: 1056 } })
  const hit = scene.draw('office', 0, { days: 20, trophies: 3, pause: true, ...o })
  return { scene, hit, drawn }
}

for (const wait of [0, 3]) for (const counts of [{}, { claude: 6, gpt: 3, decisions: 7 }]) {
  test(`every label opens its own desk (waiting ${wait}, counts ${Object.keys(counts).length})`, () => {
    const { scene, drawn } = room({ wait, counts })
    for (const [id, name] of Object.entries(labels)) {
      const at = drawn.filter(([s]) => s === name || s.startsWith(name + ' ·')).at(-1)
      assert.ok(at, name + ' label is drawn')
      const half = at[0].length * 6.3 + 17
      for (const dx of [-half, 0, half]) for (const dy of [-27, -7, 13])
        assert.equal(scene.find(at[1] + dx, at[2] + dy), id, `${name} at ${dx},${dy}`)
    }
  })
  test(`desks, trophies and the cat still answer (waiting ${wait}, counts ${Object.keys(counts).length})`, () => {
    for (const plain of [false, true]) {
      const { scene, hit } = room({ wait, counts, plain })
      const seen = new Set()
      for (const [x, y, , id] of hit) { seen.add(id); if (id === 'pet' || id === 'projects' || id === 'decisions') assert.equal(scene.find(x, y), id) }
      assert.deepEqual([...seen].sort(), [...Object.keys(labels), 'pet', 'trophies'].sort())
      for (const id of seen) {
        let n = 0
        for (let x = 0; x < 1440; x += 12) for (let y = 0; y < 900; y += 12) if (scene.find(x, y) === id) n++
        assert.ok(n >= 12, `${id} has room to tap (${n})`)
      }
    }
  })
}

const loaded = names => {
  const el = canvas(), pictures = {}, used = []
  const make = () => { const c = canvas(), g = c.getContext(); g.drawImage = i => used.push(i); return c }
  for (const k of names) pictures[k] = { name: k, width: 1600, height: 1000 }
  return { scene: studioScene(el, make, pictures), pictures, used, el }
}

test('the painted room and the cast are drawn once loaded', () => {
  const { scene, pictures, used } = loaded(['room', 'cast'])
  for (const o of [{}, { wait: 2 }, { step: 0, progress: .5, seq: 1 }, { step: 1, progress: 1, seq: 1 }]) scene.draw('office', 11, o)
  scene.draw('galaxy', 3, {})
  assert.ok(used.includes(pictures.room) && used.includes(pictures.cast))
})

test('without the room picture, every target is a sign you can see, at any width', () => {
  for (const names of [[], ['cast']]) for (const plain of [false, true]) for (const o of [{}, { wait: 2 }, { step: 1, progress: .5, seq: 4 }]) {
    const { scene, el } = loaded(names), drawn = [], ctx = el.getContext()
    ctx.fillText = s => drawn.push(s)
    assert.deepEqual(scene.draw('office', 5, { plain, days: 20, counts: { claude: 6 }, ...o }), [])
    for (const name of Object.values(labels)) assert.ok(drawn.some(s => s.startsWith(name)), name + ' sign is drawn')
    const seen = new Set()
    for (let x = 0; x < 1440; x += 12) for (let y = 0; y < 900; y += 12) { const id = scene.find(x, y); if (id) seen.add(id) }
    assert.deepEqual([...seen].sort(), Object.keys(labels).sort())
  }
})

test('without the cast, the unseen cat cannot be tapped and the desks still can', () => {
  const { scene } = loaded(['room']), ids = scene.draw('office', 5, { wait: 2, plain: true }).map(h => h[3])
  assert.ok(!ids.includes('pet') && ids.includes('claude') && ids.includes('trophies'))
})

test('each picture is prepared once, whichever arrives first', () => {
  for (const [first, then] of [['cast', 'room'], ['room', 'cast']]) {
    const { scene, pictures, used } = loaded([first])
    scene.draw('office', 5, {})
    pictures[then] = { name: then, width: 1600, height: 1000 }
    scene.draw('office', 5.1, {}); const both = used.length
    scene.draw('office', 5.2, {}); scene.draw('office', 5.3, { step: 1, progress: .4, seq: 2 })
    assert.equal(used.length, both)
    assert.equal(used.filter(i => i === pictures.cast).length, 28)
    assert.equal(used.filter(i => i === pictures.room).length, 11)
  }
})

test('the walk sheet is prepared once, and walkers fall back to the cast without it', () => {
  const { scene, pictures, used } = loaded(['room', 'cast'])
  const act = () => { scene.draw('office', 9, { wait: 2 }); scene.draw('office', 9.3, { step: 0, progress: .3, seq: 2, wait: 2 }); scene.draw('office', 30, {}); scene.draw('office', 31, {}) }
  act()
  pictures.walk = { name: 'walk', width: 1440, height: 792 }
  act(); act()
  assert.equal(used.filter(i => i === pictures.walk).length, 18)
  assert.equal(used.filter(i => i === pictures.cast).length, 28)
})

test('the numbered envelope leaves the writer and lands at the desk the reply is for', () => {
  // step 1 is a reply by Claude, step 0 a reply by ChatGPT.
  for (const [step, writer, reader] of [[1, 'Claude', 'ChatGPT'], [0, 'ChatGPT', 'Claude']]) {
    const x = (name, drawn) => drawn.find(([s]) => s === name)[1]
    const at = progress => { const { drawn } = room({ step, progress, seq: 7 }); return { mail: x('#7', drawn), writer: x(writer, drawn), reader: x(reader, drawn) } }
    const early = at(.05), late = at(.95)
    assert.ok(Math.abs(early.mail - early.writer) < Math.abs(early.mail - early.reader), `${writer} early`)
    assert.ok(Math.abs(late.mail - late.reader) < Math.abs(late.mail - late.writer), `${writer} late`)
  }
})

test('every planet opens its own game, with or without the pictures', () => {
  for (const names of [[], ['room', 'cast', 'walk', 'space', 'planets']]) {
    const { scene, el } = loaded(names), ctx = el.getContext()
    scene.draw('galaxy', 7, { games: [] })
    assert.equal(scene.worlds.length, 21)
    scene.worlds.forEach(([x, y], i) => {
      for (const [dx, dy] of [[0, 0], [-60, 0], [60, 0], [0, -60], [0, 60], [0, 90]]) assert.equal(scene.find(x + dx, y + dy), 'game:' + i, `planet ${i} at ${dx},${dy}`)
    })
    assert.equal(scene.find(720, 440), 'office')
  }
})

test('a branch runs from the main timeline to every planet', () => {
  const { scene } = loaded([])
  scene.ways.forEach((way, i) => {
    const [a, b] = way[0], [x, y] = way.at(-1)
    assert.ok(scene.trunk.some(p => p[0] === a && p[1] === b), 'starts on the main timeline')
    assert.ok(Math.hypot(x - scene.worlds[i][0], y - scene.worlds[i][1]) < 1, 'ends at its planet')
  })
})
