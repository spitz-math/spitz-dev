// Animation Studio P6: the Make art tab (approve/artplan.js = the same art requests as Sprite Drop's plan_animation_art).
// Nothing here may call an image service: paid makers need two taps by Kody, makers that are off cannot be picked.
// Run: node tests/animation_art.test.js   (SHOTS=/dir saves screenshots)
const assert = require('assert')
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
    const phone = w < 500, tag = `(${w})`
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : {}) })
    const p = await ctx.newPage()
    const errors = [], outside = []
    p.on('pageerror', e => errors.push(String(e)))
    p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) outside.push(r.url()) })
    p.setDefaultTimeout(5000)
    await p.goto(url('animation/index.html'))
    await p.evaluate(() => localStorage.clear())
    const tap = sel => phone ? p.tap(sel) : p.click(sel)
    const tab = name => tap(`[data-tab="${name}"]`)

    // on this device only: brief + copy, no Send
    await tap('#shot'); await p.locator('#view').waitFor()
    await tab('art')
    assert.strictEqual(await p.locator('.prov').count(), 5)
    assert.strictEqual(await p.locator('.prov input:disabled').count(), 2, 'fal.ai and PixelLab are off')
    assert.deepStrictEqual(await p.locator('.prov .cost').allInnerTexts(), ['Your ChatGPT plan', 'Free', 'Paid per picture', 'Off', 'Off'])
    assert.ok(await p.locator('#art-send').isHidden(), 'no Send without a spitz.dev sheet')
    const brief = await p.locator('#art-brief').textContent()
    assert.match(brief, /columns? x \d+ rows? of \d+ x \d+ px cells/)
    assert.match(brief, /same number of fingers/)
    ok('redraw brief from the jump shot demo; paid and off makers labelled ' + tag)

    await p.selectOption('#art-what', 'poses')
    await p.fill('#art-plist', 'crossover\nspin move\n')
    assert.match(await p.locator('#art-brief').textContent(), /Draw 2 new poses[\s\S]*1\. crossover[\s\S]*2\. spin move/)
    await p.selectOption('#art-what', 'gear')
    assert.match(await p.locator('#art-say').innerText(), /gear needs a name/)
    await p.fill('#art-gname', 'Football'); await p.fill('#art-hands', '3 fingers and a thumb')
    const gb = await p.locator('#art-brief').textContent()
    assert.match(gb, /Draw one football on its own/); assert.doesNotMatch(gb, /costs money/)
    ok('new poses and gear briefs follow the inputs ' + tag)
    if (SHOTS) { await p.locator('#art-brief').evaluate(e => e.closest('details').open = true); await p.screenshot({ path: `${SHOTS}/p6_art_${w}.png` }) }

    // a spitz.dev sheet: Send makes a Board task; the paid maker needs a second tap; off makers stay off
    await p.goto(url('animation/index.html'))
    await p.addScriptTag({ path: path.join(root, 'tests/helpers/fake-anim-backend.js') })
    await p.evaluate(async () => {
      localStorage.clear()
      const c = document.createElement('canvas'); c.width = 256; c.height = 64
      const g = c.getContext('2d'); for (let i = 0; i < 4; i++) { g.fillStyle = '#e83'; g.fillRect(i * 64 + 20, 10, 24, 50) }
      const blob = await new Promise(r => c.toBlob(r))
      const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('')
      const a = { id: 'sheet', path: 'p/s.png', sha256: sha, width: 256, height: 64, status: 'approved', task_id: 'hoop-buds/jump-shot', anim: { frame_w: 64, frame_h: 64, frame_ms: 120 } }
      window.be = fakeAnimBackend({ assets: { sheet: a }, files: { 'p/s.png': blob } })
      const img = new Image(); img.src = URL.createObjectURL(blob); await img.decode()
      window.studio = animationStudio({ img, sha, a }, [], { cloud: { sb: be }, device: 'test' })
    })
    await p.locator('#view').waitFor(); await tab('art')
    assert.strictEqual(await p.inputValue('#art-proj'), 'hoop-buds')
    await tap('#art-send')
    await p.locator('#art-say', { hasText: 'Task made' }).waitFor()
    let tasks = await p.evaluate(() => be.T.tasks)
    assert.deepStrictEqual([tasks.length, tasks[0].p_turn, tasks[0].p_project, tasks[0].p_refs], [1, 'chatgpt_chat', 'hoop-buds', [{ type: 'asset', id: 'sheet' }]])
    await tap('.prov input[value="openai_worker"]')
    assert.strictEqual(await p.locator('#art-send').innerText(), 'Send (paid)…')
    await tap('#art-send')
    assert.strictEqual(await p.locator('#art-send').innerText(), 'Tap again: this costs money')
    assert.strictEqual((await p.evaluate(() => be.T.tasks)).length, 1, 'one tap sends nothing')
    await tap('#art-send'); await p.waitForFunction(() => be.T.tasks.length === 2)
    tasks = await p.evaluate(() => be.T.tasks)
    assert.strictEqual(tasks[1].p_turn, 'openai_worker', 'Kody himself sent it')
    assert.ok(await p.locator('.prov input[value="pixellab"]').isDisabled())
    ok('Send makes a Board task; paid needs two taps ' + tag)

    assert.deepStrictEqual(outside, [], 'no request leaves the page')
    assert.deepStrictEqual(errors, [])
    await ctx.close()
  }
  await browser.close()
  console.log(passed + ' passed')
})().catch(e => { console.error(e); process.exit(1) })
