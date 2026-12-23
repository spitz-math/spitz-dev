// Which game a task or note is about, and the names the board teaches. Run: node --test tests/games.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const { games } = require('../office/model.js')
const studioScene = require('../office/scene.js')

const about = (g, text) => g.flatMap((x, i) => x.about(text) ? [i] : [])
const worlds = studioScene({ getContext: () => ({}) }, () => ({})).worlds

test('each planet answers to its own public name and no other', () => {
  worlds.forEach(([, , name], i) => assert.deepEqual(about(games([]), name + ' v2'), [i], name))
})

test('ordinary words are not mistaken for a game', () => {
  for (const s of ['Dashboard polish', 'The Dash board', 'dash through the hall', 'learn to skate', 'Office and Galaxy']) assert.deepEqual(about(games([]), s), [], s)
})

test('one task can belong to several games', () => {
  assert.deepEqual(about(games([]), 'Locker • Snake Arena, Burger Blaster, Fit Check'), [6, 7, 13])
})

test('a new name comes from the newest board task named after the game', () => {
  const g = games([
    { id: 'a', project: 'x', title: 'Moon Base Pinball V2 • balance', at: 5 },
    { id: 'b', project: 'x', title: 'Locker • Pinball hookup', at: 9 }
  ])
  assert.equal(g[12].name, 'Moon Base Pinball')
  assert.deepEqual(about(g, 'Moon Base scoring was approved'), [12])
  assert.deepEqual(about(games([]), 'Moon Base scoring was approved'), [])
})

test('a title that says what to do never renames a planet or teaches an alias', () => {
  const titles = ['Moon Base Pinball v2 • tuning', 'Fix audio in Pinball', 'Fix audio in Dash', 'Fix audio in menu', 'Fix Pinball Audio • now', 'Pinball Audio • mix',
    'Tune Dash • jumps', 'Dash Hookup', 'Pinball And Dash • both', 'Locker • Pinball']
  const g = games(titles.map((title, at) => ({ title, at })))
  assert.equal(g[12].name, 'Moon Base Pinball')
  assert.equal(g[11].name, '')
  assert.deepEqual(titles.slice(0, 4).map(t => about(g, t)), [[12], [12], [11], []])
})

test('game names and learned names match whole words only', () => {
  const g = games([{ title: 'Moon Base Pinball V2 • balance', at: 1 }])
  for (const s of ['Fit Checklist', 'Hill Climber', 'pinballs', 'Moon Basement plans', 'xmoon base']) assert.deepEqual(about(g, s), [], s)
  assert.deepEqual(about(g, '(moon base) and Fit Check.'), [12, 13])
})

test('every public name works as an incoming heading, and so do odd marks', () => {
  worlds.forEach(([, , name], i) => {
    for (const title of [name + ' v4 • tests', name, name + ' • tests']) {
      const g = games([{ title, at: 1 }])
      assert.deepEqual(about(g, name), [i], title)
      assert.deepEqual(about(g, 'rook & roll, nothing else'), [], title)
    }
  })
  for (const name of ['Hills-End Pinball', 'A.B Pinball', 'Two+Two Pinball', 'M*sh Pinball', 'O’Hara Pinball', "O'Hara Pinball", 'C\\D Pinball', 'X^$ Pinball', 'Éclair Pinball'])
    assert.ok(about(games([{ title: name + ' v2 • tests', at: 1 }]), name).includes(12), name)
  assert.deepEqual(about(games([{ title: 'Hills-End Pinball • tests', at: 1 }]), 'hills-end pinball rules'), [12])
})
