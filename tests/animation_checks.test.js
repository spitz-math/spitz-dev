// Animation Studio P4: the Checks tab (approve/animcheck.js = the same checks as Sprite Drop's validate_animation).
// Run: node tests/animation_checks.test.js   (SHOTS=/dir saves screenshots)
const assert = require('assert')
const path = require('path')
const { chromium } = require('playwright')

const url = p => 'file://' + path.join(__dirname, '..', p)
const SHOTS = process.env.SHOTS
let passed = 0
const ok = name => { passed++; console.log('ok', name) }

;(async () => {
  const browser = await chromium.launch()
  for (const [w, h] of [[390, 844], [1366, 768]]) {
    const phone = w < 500, tag = `(${w})`
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : {}) })
    const p = await ctx.newPage()
    const errors = []
    p.on('pageerror', e => errors.push(String(e)))
    p.setDefaultTimeout(4000)
    await p.goto(url('animation/index.html'))
    await p.evaluate(() => localStorage.clear())
    const tap = sel => phone ? p.tap(sel) : p.click(sel)
    const tab = name => tap(`[data-tab="${name}"]`)
    const report = () => p.evaluate(() => window.studio.checkNow())

    // the jump shot demo is clean apart from the local-only ball picture
    await tap('#shot'); await p.locator('#view').waitFor()
    let r = await report()
    assert.deepStrictEqual(r.failures, [])
    assert.deepStrictEqual(r.warnings.map(x => x.code), ['attachment_not_stored'])
    await tab('checks')
    assert.match(await p.locator('#ck-sum').innerText(), /No failures\. 1 warning/)
    assert.strictEqual(await p.locator('[data-tab="checks"]').innerText(), 'Checks 1')
    ok('jump shot demo: no failures, one warning, tab shows the count ' + tag)

    // a needed event that no frame has is a failure, shown in red with a Show button and an outline on no frame
    await tap('#seqmenu'); await p.fill('#seqreq', 'jump_start, land, Ball Bounce'); await tap('#seqreqset')
    const seqDoc = await p.evaluate(() => window.studio.doc.sequences[0].requiredEvents)
    assert.deepStrictEqual(seqDoc, ['jump_start', 'land', 'ball_bounce'])
    await p.waitForTimeout(500)
    r = await report()
    assert.deepStrictEqual(r.failures.map(x => x.code), ['missing_required_event'])
    assert.match(r.failures[0].message, /"ball_bounce"/)
    assert.strictEqual(await p.locator('#ck-list .ck.bad').count(), 1)
    assert.strictEqual(await p.locator('#ck-sum').getAttribute('class'), 'bad')
    assert.strictEqual(await p.locator('[data-tab="checks"]').innerText(), 'Checks 1!')
    ok('requiredEvents: a missing one is a failure ' + tag)
    await p.evaluate(() => window.studio.doc) // keep
    await p.fill('#seqreq', 'jump_start, land'); await tap('#seqreqset'); await p.waitForTimeout(450)
    assert.deepStrictEqual((await report()).failures, [])

    // a body jump is a warning; Show goes to the frame; Intended moves it to its own list; undo brings it back
    await p.evaluate(() => window.studio.go(2))
    await tab('align'); await p.fill('#ox', '30'); await p.press('#ox', 'Tab')
    await tab('checks'); await p.waitForTimeout(450)
    r = await report()
    const jumps = r.warnings.filter(x => x.code === 'body_jump')
    assert.ok(jumps.length >= 1, JSON.stringify(r.warnings))
    assert.ok(await p.locator('#strip button.ckwarn').count() >= 1, 'frames with a warning are outlined')
    await p.evaluate(() => window.studio.go(0))
    const card = p.locator('#ck-list .ck.warn', { hasText: 'Body jumps sideways' }).first()
    await card.locator('button', { hasText: /^Show frame/ }).click()
    assert.strictEqual(await p.evaluate(() => window.studio.index), +(/frames? (\d+)/.exec(jumps[0].where)[1]) - 1)
    const before = r.warnings.length
    await card.locator('button', { hasText: 'Intended' }).click(); await p.waitForTimeout(450)
    r = await report()
    assert.strictEqual(r.warnings.length, before - 1)
    assert.strictEqual(r.acknowledged.length, 1)
    assert.ok(!(await p.locator('#ck-ackbox').isHidden()))
    assert.match(r.summary, /1 marked as intended/)
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `checks_${w}.png`) })
    const ex = await p.evaluate(() => window.studio.exported())
    assert.strictEqual(ex.ackWarnings.length, 1)
    assert.deepStrictEqual(ex.sequences[0].requiredEvents, ['jump_start', 'land'])
    await tap('#undo'); await p.waitForTimeout(450)
    assert.strictEqual((await report()).acknowledged.length, 0)
    ok('body jump warning, Show, Intended, export, undo ' + tag)

    // reload keeps requiredEvents (the editor's own normalize must not drop them)
    await p.evaluate(() => window.studio.close())
    await p.reload(); await tap('#shot'); await p.locator('#view').waitFor()
    assert.deepStrictEqual(await p.evaluate(() => window.studio.doc.sequences[0].requiredEvents), ['jump_start', 'land'])
    ok('draft keeps requiredEvents after a reload ' + tag)

    assert.deepStrictEqual(errors, [])
    await ctx.close()
  }
  await browser.close()
  console.log(`\n${passed} checks passed`)
})().catch(e => { console.error(e); process.exit(1) })
