// Animation Studio: the standalone page at phone and laptop size, P1 editor features, and the Art page hook with a fake backend.
// Run: node tests/animation.test.js   (SHOTS=/dir saves screenshots)
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright')

const root = path.join(__dirname, '..')
const url = p => 'file://' + path.join(root, p)
const SHOTS = process.env.SHOTS
let passed = 0
const ok = name => { passed++; console.log('ok', name) }

;(async () => {
  const browser = await chromium.launch()
  for (const [w, h] of [[390, 844], [1366, 768]]) {
    const phone = w < 500
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : {}) })
    const p = await ctx.newPage()
    const errors = []
    p.on('pageerror', e => errors.push(String(e)))
    p.setDefaultTimeout(4000)
    await p.goto(url('animation/index.html'))
    await p.evaluate(() => localStorage.clear())
    const tap = sel => phone ? p.tap(sel) : p.click(sel)
    const txt = sel => p.locator(sel).innerText()
    const doc = () => p.evaluate(() => window.studio.doc)
    const tab = name => tap(`[data-tab="${name}"]`)
    const tag = `(${w})`

    // --- prototype features still work
    await tap('#demo')
    await p.locator('#view').waitFor()
    const [cw, sw] = await p.locator('dialog').evaluate(d => [d.clientWidth, d.scrollWidth])
    assert.strictEqual(cw, sw, 'editor fits the width with no sideways scroll')
    assert.strictEqual(await txt('#count'), '1 / 8')
    assert.match(await txt('#from'), /Local file · demo-bounce\.png/)
    await tap('#prev'); assert.strictEqual(await txt('#count'), '8 / 8')
    await tap('#next'); await tap('#next')
    await tab('points'); await tap('#view')
    await tab('frame'); await tap('#release')
    await p.fill('#ms', '275'); await p.press('#ms', 'Tab')
    await tab('align'); await tap('#onion')
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `studio_${w}.png`) })
    const [dl] = await Promise.all([p.waitForEvent('download'), tap('#export')])
    let d = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
    assert.strictEqual(d.version, 2)
    assert.strictEqual(d.sequences[0].releaseFrame, 1)
    assert.strictEqual(d.sequences[0].frames[1].ms, 275)
    assert.ok(Math.abs(d.sequences[0].frames[1].points.held_object.x - 64) <= 1, 'tap lands in the middle of the frame')
    assert.strictEqual(d.sha256.length, 64)
    ok('prototype features + export v2 ' + tag)

    // the fallback SHA-256 (for pages without crypto.subtle) gives the same answer as the browser
    const same = await p.evaluate(async () => { const b = new TextEncoder().encode('spitz.dev'.repeat(40)).buffer
      const f = window.animationStudio.sha256, s = window.crypto.subtle; const a = await f(b)
      Object.defineProperty(window.crypto, 'subtle', { value: undefined, configurable: true })
      const z = await f(b); Object.defineProperty(window.crypto, 'subtle', { value: s, configurable: true }); return a === z })
    assert.ok(same, 'SHA-256 fallback matches')

    // reopening the same sheet brings the draft back
    await tap('#close'); await tap('#demo'); await tap('#next')
    await tab('frame')
    assert.strictEqual(await p.locator('#ms').inputValue(), '275')
    assert.strictEqual(await p.locator('#release').getAttribute('aria-pressed'), 'true')
    await tap('#toggle'); await p.waitForTimeout(420); await tap('#toggle')
    assert.notStrictEqual(await txt('#count'), '2 / 8', 'playback moves frames')
    ok('draft restore + playback ' + tag)

    // --- timeline: duplicate, exclude, move, undo/redo
    await p.evaluate(() => window.studio.go(1))
    await tap('#dup'); assert.strictEqual(await txt('#count'), '3 / 9')
    d = await doc(); assert.strictEqual(d.sequences[0].frames[2].cell, 1); assert.strictEqual(d.sequences[0].frames[2].ms, 275)
    await tap('#excl'); d = await doc(); assert.strictEqual(d.sequences[0].frames[2].excluded, true)
    assert.match(await txt('#stats'), /8 of 9 frames play/)
    await tap('#excl'); await tap('#mright'); assert.strictEqual(await txt('#count'), '4 / 9')
    d = await doc(); assert.strictEqual(d.sequences[0].frames[3].cell, 1)
    await tap('#undo'); d = await doc(); assert.strictEqual(d.sequences[0].frames[2].cell, 1, 'undo puts the frame back')
    await tap('#redo'); d = await doc(); assert.strictEqual(d.sequences[0].frames[3].cell, 1, 'redo moves it again')
    await tap('#undo'); await tap('#undo'); await tap('#undo'); await tap('#undo')
    d = await doc(); assert.strictEqual(d.sequences[0].frames.length, 8, 'undo all the way back to 8 frames')
    ok('duplicate, exclude, move, undo, redo ' + tag)

    // drag to reorder: mouse drag on the laptop, hold-then-drag with real touch events on the phone
    if (!phone) {
      const b0 = await p.locator('#strip button').nth(0).boundingBox(), b3 = await p.locator('#strip button').nth(3).boundingBox()
      await p.mouse.move(b0.x + b0.width / 2, b0.y + b0.height / 2); await p.mouse.down()
      await p.mouse.move(b0.x + 30, b0.y + 10, { steps: 3 }); await p.mouse.move(b3.x + b3.width - 4, b3.y + 10, { steps: 6 }); await p.mouse.up()
      d = await doc(); assert.deepStrictEqual(d.sequences[0].frames.slice(0, 4).map(f => f.cell), [1, 2, 3, 0], 'frame 1 dragged after frame 4')
      assert.strictEqual(await txt('#count'), '4 / 8')
      await tap('#undo')
      ok('drag reorder ' + tag)
    } else {
      const cdp = await ctx.newCDPSession(p)
      const b0 = await p.locator('#strip button').nth(0).boundingBox(), b2 = await p.locator('#strip button').nth(2).boundingBox()
      const pt = (x, y) => [{ x, y }]
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(b0.x + 20, b0.y + 20) })
      await p.waitForTimeout(450)
      for (const x of [b0.x + 40, b2.x, b2.x + b2.width - 6]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(x, b0.y + 20) })
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      d = await doc(); assert.deepStrictEqual(d.sequences[0].frames.slice(0, 3).map(f => f.cell), [1, 2, 0], 'held frame dragged after frame 3')
      await tap('#undo')
      ok('hold-and-drag reorder on touch ' + tag)
    }

    // --- playback modes and loop markers
    await p.evaluate(() => window.studio.go(0))
    await p.fill('#ms', '10'); await tap('#all')
    await p.evaluate(() => window.studio.go(2)); await tap('#lstart')
    await p.evaluate(() => window.studio.go(4)); await tap('#lend')
    assert.match(await txt('#stats'), /Loop 3–5/)
    await p.evaluate(() => window.studio.go(0))
    await tap('#toggle'); await p.waitForTimeout(300)
    const seen = new Set(); for (let k = 0; k < 12; k++) { seen.add(await p.evaluate(() => window.studio.index)); await p.waitForTimeout(13) }
    await tap('#toggle')
    assert.ok([...seen].every(i => i >= 2 && i <= 4), 'after the intro, playback stays inside the loop markers: ' + [...seen])
    await p.selectOption('#mode', 'pingpong'); await tap('#toggle'); await p.waitForTimeout(250)
    const ping = new Set(); for (let k = 0; k < 12; k++) { ping.add(await p.evaluate(() => window.studio.index)); await p.waitForTimeout(9) }
    await tap('#toggle')
    assert.ok([...ping].every(i => i >= 2 && i <= 4) && ping.size >= 2, 'ping-pong bounces inside the loop: ' + [...ping])
    await p.selectOption('#mode', 'reverse'); d = await doc(); assert.strictEqual(d.sequences[0].mode, 'reverse')
    ok('loop markers, ping-pong, reverse ' + tag)

    // --- named sequences
    await tap('#seqmenu'); await p.fill('#seqname', 'bounce_back'); await p.fill('#seqfrom', '8'); await p.fill('#seqto', '5'); await tap('#seqnew')
    d = await doc(); assert.strictEqual(d.sequences.length, 2)
    assert.deepStrictEqual(d.sequences[1].frames.map(f => f.cell), [7, 6, 5, 4]); assert.strictEqual(d.sequences[1].name, 'bounce_back')
    assert.strictEqual(await txt('#count'), '1 / 4')
    await p.selectOption('#seq', '0'); assert.strictEqual(await txt('#count'), '1 / 8')
    ok('named sequences ' + tag)

    // --- events + custom points
    await tab('frame'); await p.selectOption('#evpick', 'foot_contact'); await tap('#evadd')
    await p.selectOption('#evpick', '*'); await p.fill('#evname', 'Dust Puff'); await tap('#evadd')
    d = await doc(); assert.deepStrictEqual(d.sequences[0].frames[0].events, ['foot_contact', 'dust_puff'])
    await tab('points'); await p.fill('#ptname', 'Helmet'); await tap('#ptadd')
    assert.strictEqual(await p.locator('#anchor').inputValue(), 'helmet')
    await tap('#view'); d = await doc(); assert.ok(d.cells[0].points.helmet, 'custom point placed')
    const ex = await p.evaluate(() => window.studio.exported())
    assert.deepStrictEqual(ex.sequences[0].frames[0].events, ['foot_contact', 'dust_puff'])
    assert.ok(ex.pointTypes.some(t => t.id === 'helmet' && t.custom))
    ok('events + custom points in export ' + tag)

    // --- alignment: offsets, ground, zoom keeps the centre
    await tab('align')
    await tap('[data-nudge="1,0"]'); await tap('[data-nudge="1,0"]'); await tap('[data-nudge="0,-1"]')
    d = await doc(); assert.deepStrictEqual(d.cells[0].offset, { x: 2, y: -1 })
    await p.fill('#ground', '110'); await p.press('#ground', 'Tab'); await tap('#snap')
    d = await doc(); assert.strictEqual(d.groundY, 110); assert.notStrictEqual(d.cells[0].offset.y, -1, 'feet snapped to the ground line')
    await tap('#zin'); await tap('#zin')
    await p.selectOption('#tap', 'pivot'); await tap('#view')
    d = await doc(); assert.ok(Math.abs(d.pivot.x - 64) <= 1 && Math.abs(d.pivot.y - 64) <= 1, 'zoom keeps the centre under the centre: ' + JSON.stringify(d.pivot))
    await p.selectOption('#tap', 'point'); await tap('#zfit')
    ok('offsets, ground snap, pivot, zoom ' + tag)

    // --- re-slice is two taps, and undo brings the old grid back
    await tab('sheet')
    await p.fill('#cols', '3'); await tap('#slice'); assert.match(await txt('#notice'), /evenly/)
    await p.fill('#cols', '4'); await tap('#slice'); assert.match(await txt('#notice'), /Tap Slice again/)
    assert.match(await txt('#count'), / \/ 8$/, 'first tap only warns')
    await tap('#slice'); assert.strictEqual(await txt('#count'), '1 / 4')
    await tap('#undo'); assert.match(await txt('#count'), / \/ 8$/, 'undo brings the old grid back')
    assert.strictEqual(await p.evaluate(() => document.body.style.overflow), 'hidden')
    await tap('#close')
    await p.waitForFunction(() => document.body.style.overflow === '')
    ok('two-tap re-slice + undo + scroll lock ' + tag)

    // --- the jump shot demo: separate ball image on the right hand, leaves on the release frame
    await tap('#shot'); await p.locator('#view').waitFor(); await p.waitForTimeout(150)
    d = await doc(); const ball = d.attachments[0]
    assert.strictEqual(ball.name, 'basketball'); assert.strictEqual(d.sequences[0].name, 'jump_shot')
    const at = async i => { await p.evaluate(i => window.studio.go(i), i); return p.evaluate(id => window.studio.attPos(id), ball.id) }
    const p0 = await at(0); assert.deepStrictEqual([p0.x, p0.y], [80, 76], 'ball sits on the hand at frame 1')
    const p3 = await at(3); assert.ok(!p3.flying && p3.y === 34, 'still in the hand before release')
    const p4 = await at(4); assert.ok(p4.flying && p4.x === 76 && p4.y === 18, 'release frame: leaves from the hand')
    const p6 = await at(6); assert.ok(p6.flying && p6.y < 18 - 20 && p6.x > 76 + 20, 'after release it flies up and out: ' + JSON.stringify(p6))
    await at(0); await tab('attach'); await p.locator('.att').first().click()
    const snap0 = await p.locator('#view').screenshot()
    await tap('#attshow'); const snap1 = await p.locator('#view').screenshot()
    assert.ok(!snap0.equals(snap1), 'the ball is drawn on the preview'); await tap('#attshow')
    if (SHOTS) { await at(5); await p.screenshot({ path: path.join(SHOTS, `shot_${w}.png`) }) }
    await tab('points'); await tap('#feet')
    d = await doc(); assert.ok(d.cells[0].points.left_foot && d.cells[0].points.right_foot, 'feet found on idle')
    assert.ok(d.cells[0].points.left_foot.x < d.cells[0].points.right_foot.x)
    ok('jump shot demo: attachment follows hand, flies after release, feet ' + tag)

    await tab('attach'); await p.selectOption('#attpoint', 'left_hand')
    assert.strictEqual(await p.evaluate(id => window.studio.attPos(id), ball.id), null, 'no left hand points yet: ball hidden, not misplaced')
    await p.selectOption('#attpoint', 'right_hand')
    await tap('#attauto'); d = await doc()
    assert.deepStrictEqual([d.attachments[0].launch.vx, d.attachments[0].launch.vy], [Math.round(2 / 0.09), Math.round(-16 / 0.09)])
    ok('attachment point switch + launch from hand motion ' + tag)

    if (!phone) {
      const png = await p.evaluate(async () => { const c = document.createElement('canvas'); c.width = 20; c.height = 10; const g = c.getContext('2d'); g.fillStyle = '#5de4a1'; g.fillRect(0, 0, 20, 10)
        return Array.from(new Uint8Array(await (await new Promise(r => c.toBlob(r))).arrayBuffer())) })
      await p.setInputFiles('#attfile', { name: 'Green Cape.png', mimeType: 'image/png', buffer: Buffer.from(png) })
      await p.waitForFunction(() => window.studio.doc.attachments.length === 2)
      d = await doc(); assert.strictEqual(d.attachments[1].name, 'green_cape'); assert.strictEqual(d.attachments[1].point, 'held_object')
      const out = JSON.stringify(await p.evaluate(() => window.studio.exported()))
      await tab('frame'); await tap('#dup')
      await tab('sheet'); await p.setInputFiles('#import', { name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(out) })
      await p.waitForFunction(() => window.studio.doc.sequences[0].frames.length === 8)
      d = await doc(); assert.strictEqual(d.attachments.length, 2); assert.strictEqual(d.sequences[0].frames[4].id, d.sequences[0].release)
      const wrong = JSON.parse(out); wrong.sha256 = 'f'.repeat(64)
      await p.setInputFiles('#import', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(wrong)) })
      assert.match(await txt('#notice'), /different sheet/)
      ok('attachment from file, export → import round trip, wrong sheet refused ' + tag)
    }
    await tap('#close')

    await p.goto(url('animation/index.html?demo'))
    await p.locator('#view').waitFor()
    if (phone) {
      for (const sel of ['#close', '#toggle', '#undo', '[data-tab="attach"]']) assert.ok((await p.locator(sel).boundingBox()).height >= 44, sel + ' is a full phone tap target')
      const [a, b] = await p.locator('dialog').evaluate(d => [d.clientWidth, d.scrollWidth]); assert.strictEqual(a, b)
    }
    assert.deepStrictEqual(errors, [])
    ok('no page errors ' + tag)
    await ctx.close()
  }

  // Art page: the button only shows for verified bytes; the editor never touches approval
  const p = await browser.newPage()
  await p.route('https://**', r => r.abort())
  const errors = []
  p.on('pageerror', e => errors.push(String(e)))
  await p.goto(url('approve/index.html'))
  await p.evaluate(async () => {
    const assets = {}, files = {}
    for (const id of ['source', 'current', 'broken']) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 64
      const g = c.getContext('2d'); g.fillStyle = id === 'current' ? 'red' : 'blue'; g.fillRect(0, 0, 20, 20)
      const file = files[id] = await new Promise(r => c.toBlob(r))
      assets[id] = { id, path: id, original_name: id + '.png', width: 128, height: 64, anim: { frame_w: 64, frame_h: 64, frame_ms: 150 },
        parent_id: id === 'current' ? 'source' : null, status: id === 'source' ? 'approved' : 'held', size_bytes: file.size, mime_type: 'image/png',
        sha256: id === 'broken' ? 'bad' : hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())) }
    }
    sb = { storage: { from: () => ({ download: id => ({ data: files[id] }) }) },
      from: () => ({ select: () => ({ eq: (k, id) => ({ maybeSingle: () => ({ data: assets[id] }), order: () => ({ data: [], limit: () => ({ data: [] }) }) }) }) }) }
    await review('current')
  })
  p.setDefaultTimeout(3000)
  const edit = p.getByText('Open Animation Studio')
  await edit.click()
  assert.match(await p.locator('#from').innerText(), /Sprite Drop · current\.png/)
  assert.strictEqual(await p.locator('#count').innerText(), '1 / 2', 'sliced from the stored frame size')
  await p.click('[data-tab="sheet"]')
  await p.selectOption('#source', '0')
  assert.match(await p.locator('#notice').innerText(), /1 empty/)
  await p.click('#close')
  await p.locator('dialog').waitFor({ state: 'detached' })
  assert.ok(await p.locator('[data-v=approved]').isVisible(), 'approval buttons are still there and unchanged')
  await p.click('#chain button:first-child')
  assert.ok(await p.locator('#decide').isHidden())
  await p.evaluate("review('broken')")
  assert.strictEqual(await edit.count(), 0, 'no editor for a file that failed its checksum')
  assert.strictEqual(await p.locator('[data-v=approved]').count(), 0)
  assert.deepStrictEqual(errors, [])
  ok('Art page hook (verified bytes only, approval untouched)')
  await browser.close()
  console.log(passed + ' checks passed')
})().catch(e => { console.error(e); process.exit(1) })
