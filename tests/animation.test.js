// Animation Studio (P0): the standalone page at phone and laptop size, and the Art page hook with a fake backend.
// Ported from ChatGPT's prototype test (test.py). Run: node tests/animation.test.js   (SHOTS=/dir saves screenshots)
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright')

const root = path.join(__dirname, '..')
const url = p => 'file://' + path.join(root, p)
const SHOTS = process.env.SHOTS

;(async () => {
  const browser = await chromium.launch()
  for (const [w, h] of [[390, 844], [1366, 768]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, acceptDownloads: true, ...(w < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : {}) })
    const p = await ctx.newPage()
    const errors = []
    p.on('pageerror', e => errors.push(String(e)))
    p.setDefaultTimeout(4000)
    await p.goto(url('animation/index.html'))
    const tap = sel => w < 500 ? p.tap(sel) : p.click(sel)
    await tap('#demo')
    await p.locator('#view').waitFor()
    const [cw, sw] = await p.locator('dialog').evaluate(d => [d.clientWidth, d.scrollWidth])
    assert.strictEqual(cw, sw, 'editor fits the width with no sideways scroll')
    const txt = sel => p.locator(sel).innerText()
    assert.strictEqual(await txt('#count'), '1 / 8')
    assert.match(await txt('#from'), /Local file · demo-bounce\.png/)
    await tap('#prev'); assert.strictEqual(await txt('#count'), '8 / 8')
    await tap('#next'); await tap('#next')
    await tap('#view'); await tap('#release')
    await p.fill('#ms', '275'); await p.press('#ms', 'Tab')
    await tap('#onion')
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `studio_${w}.png`) })
    const [dl] = await Promise.all([p.waitForEvent('download'), tap('#export')])
    const d = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
    assert.strictEqual(d.releaseFrameZeroBased, 1)
    assert.strictEqual(d.frames[1].ms, 275)
    assert.ok(Math.abs(d.frames[1].points.ball.x - 64) <= 1, 'tap lands in the middle of the frame')
    // the fallback SHA-256 (for pages without crypto.subtle) gives the same answer as the browser
    const same = await p.evaluate(async () => { const b = new TextEncoder().encode('spitz.dev'.repeat(40)).buffer
      const s = window.crypto.subtle; const a = await sha256(b); Object.defineProperty(window.crypto, 'subtle', { value: undefined, configurable: true })
      const f = await sha256(b); Object.defineProperty(window.crypto, 'subtle', { value: s, configurable: true }); return a === f })
    assert.ok(same, 'SHA-256 fallback matches')
    assert.strictEqual(d.sha256.length, 64)
    // reopening the same sheet brings the draft back
    await tap('#close'); await tap('#demo'); await tap('#next')
    assert.strictEqual(await p.locator('#ms').inputValue(), '275')
    assert.strictEqual(await p.locator('#release').getAttribute('aria-pressed'), 'true')
    await tap('#toggle'); await p.waitForTimeout(370); await tap('#toggle')
    assert.notStrictEqual(await txt('#count'), '2 / 8', 'playback moves frames')
    await p.fill('#cols', '3'); await tap('#slice'); assert.match(await txt('#notice'), /evenly/)
    await p.fill('#cols', '4'); await tap('#slice'); assert.match(await txt('#notice'), /Tap Slice again/)
    assert.match(await txt('#count'), / \/ 8$/, 'first tap only warns')
    await tap('#slice'); assert.strictEqual(await txt('#count'), '1 / 4')
    // page behind is locked while the editor is open, and unlocked after
    assert.strictEqual(await p.evaluate(() => document.body.style.overflow), 'hidden')
    await tap('#close')
    await p.waitForFunction(() => document.body.style.overflow === '')
    // ?demo opens straight away
    await p.goto(url('animation/index.html?demo'))
    await p.locator('#view').waitFor()
    if (w < 500) {
      const box = await p.locator('#close').boundingBox()
      assert.ok(box.height >= 44, 'close button is a full phone tap target')
    }
    assert.deepStrictEqual(errors, [])
    console.log('PASS standalone', w)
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
  await p.selectOption('#source', '0')
  assert.match(await p.locator('#notice').innerText(), /1 empty/)
  await p.click('#close')
  assert.ok(await p.locator('[data-v=approved]').isVisible(), 'approval buttons are still there and unchanged')
  await p.click('#chain button:first-child')
  assert.ok(await p.locator('#decide').isHidden())
  await p.evaluate("review('broken')")
  assert.strictEqual(await edit.count(), 0, 'no editor for a file that failed its checksum')
  assert.strictEqual(await p.locator('[data-v=approved]').count(), 0)
  assert.deepStrictEqual(errors, [])
  console.log('PASS Art page hook (verified bytes only, approval untouched)')
  await browser.close()
})().catch(e => { console.error(e); process.exit(1) })
