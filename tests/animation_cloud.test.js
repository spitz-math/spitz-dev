// Animation Studio P2: saving to spitz.dev (projects, autosave, versions, compare, restore, conflicts, review,
// Kody-only decisions, Sprite Drop attachments) against an in-browser fake of the database rules, at phone and laptop size.
// Run: node tests/animation_cloud.test.js   (SHOTS=/dir saves screenshots)
const assert = require('assert')
const path = require('path')
const { chromium } = require('playwright')

const root = path.join(__dirname, '..')
const url = p => 'file://' + path.join(root, p)
const SHOTS = process.env.SHOTS
let passed = 0
const ok = name => { passed++; console.log('ok', name) }

// a 4-frame sheet, a ball picture, and a "ball" whose stored checksum is wrong
async function setup(p, opts = {}) {
  await p.evaluate(async ({ human }) => {
    localStorage.clear()
    const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('')
    const pic = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new Promise(r => c.toBlob(r)) }
    const sheet = await pic(256, 64, g => { for (let i = 0; i < 4; i++) { g.fillStyle = '#e83'; g.fillRect(i * 64 + 20, 10 + i * 4, 24, 50 - i * 4) } })
    const ball = await pic(24, 24, g => { g.fillStyle = '#f80'; g.beginPath(); g.arc(12, 12, 11, 0, 7); g.fill() })
    const files = { 'p/sheet.png': sheet, 'p/ball.png': ball, 'p/bad.png': ball }
    const sha = await hex(await sheet.arrayBuffer()), ballSha = await hex(await ball.arrayBuffer())
    const row = (id, file, s, extra) => ({ id, path: 'p/' + file, original_name: file, file_name: file, sha256: s, mime_type: 'image/png', status: 'approved', created_at: new Date().toISOString(), ...extra })
    const assets = {
      sheet: row('sheet', 'sheet.png', sha, { width: 256, height: 64, anim: { frame_w: 64, frame_h: 64, frame_ms: 120 } }),
      ball: row('ball', 'ball.png', ballSha, { width: 24, height: 24 }),
      bad: row('bad', 'bad.png', 'f'.repeat(64), { width: 24, height: 24 })
    }
    window.be = fakeAnimBackend({ assets, files, human })
    const img = new Image(); img.src = URL.createObjectURL(sheet); await img.decode()
    window.open_ = o => { window.studio = animationStudio({ img, sha, a: assets.sheet }, [], { cloud: { sb: be }, device: 'test', ...o }) }
  }, opts)
}

;(async () => {
  const browser = await chromium.launch()
  for (const [w, h] of [[390, 844], [1366, 768]]) {
    const phone = w < 500, tag = `(${w})`
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(phone ? { isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : {}) })
    const p = await ctx.newPage()
    const errors = []
    p.on('pageerror', e => errors.push(String(e)))
    p.setDefaultTimeout(5000)
    await p.goto(url('animation/index.html'))
    await p.addScriptTag({ path: path.join(root, 'tests/helpers/fake-anim-backend.js') })
    await setup(p)
    const tap = sel => phone ? p.tap(sel) : p.click(sel)
    const txt = sel => p.locator(sel).innerText()
    const tab = name => tap(`[data-tab="${name}"]`)
    const cloud = () => p.evaluate(() => window.studio.cloud)
    const db = t => p.evaluate(t => be.T[t], t)
    const notice = re => p.waitForFunction(src => new RegExp(src).test([...document.querySelectorAll('div')].map(d => d.shadowRoot?.getElementById('notice')?.textContent || '').join('|')), re.source)

    // --- a new animation: nothing stored yet, so the Saves tab offers to create one
    await p.evaluate(() => open_())
    await p.locator('#view').waitFor()
    await tab('cloud')
    await p.locator('#cl-new').waitFor()
    assert.strictEqual(await p.locator('#cl-off').isHidden(), true)
    assert.strictEqual(await p.locator('#cl-char').inputValue(), 'sheet', 'character name guessed from the file name')
    await p.fill('#cl-char', 'Hoop Bud'); await p.fill('#cl-name', 'jump shot')
    await tap('#cl-create')
    await p.locator('#cl-cur').waitFor()
    let projects = await db('studio_anim_projects'), revs = await db('studio_anim_revisions')
    assert.strictEqual(projects.length, 1)
    assert.deepStrictEqual([projects[0].character, projects[0].name, projects[0].head_rev], ['hoop_bud', 'jump_shot', 1])
    assert.strictEqual(revs[0].doc.sha256, projects[0].source_sha256, 'stored document points at the exact sheet')
    assert.match(await txt('#cl-status'), /hoop_bud · jump_shot · revision 1/)
    assert.strictEqual(await p.locator('#cl-hist .h').count(), 1)
    ok('create animation as revision 1 ' + tag)

    // --- autosave: an edit lands in the stored draft (not a new revision)
    await tab('frame')
    await p.fill('#ms', '300'); await p.press('#ms', 'Tab')
    await p.waitForFunction(() => window.studio.cloud.draftVersion === 2, null, { timeout: 4000 })
    projects = await db('studio_anim_projects')
    assert.strictEqual(projects[0].draft.sequences[0].frames[0].ms, 300)
    assert.strictEqual(projects[0].head_rev, 1, 'autosave never makes a revision')
    assert.match(await txt('#save'), /Saved to spitz\.dev/)
    ok('autosave to the draft ' + tag)

    // --- save a version, then compare against revision 1
    await tab('cloud')
    await p.fill('#cl-sum', 'slower first frame'); await tap('#cl-commit')
    await p.waitForFunction(() => window.studio.cloud.project.head_rev === 2)
    revs = await db('studio_anim_revisions')
    assert.deepStrictEqual(revs.map(r => r.summary), ['First version', 'slower first frame'])
    assert.strictEqual((await db('studio_anim_projects'))[0].draft, null)
    await p.locator('#cl-hist .h').nth(1).locator('text=Compare').click()
    await notice(/revision 1: main: 1 timings/)
    ok('save version + compare ' + tag)

    // --- restore revision 1: two taps, nothing deleted, restored as revision 3
    const restore = p.locator('#cl-hist .h').nth(1).locator('button', { hasText: 'Restore' })
    await restore.click()
    assert.strictEqual(await restore.innerText(), 'Tap again to restore')
    assert.strictEqual((await db('studio_anim_revisions')).length, 2, 'first tap does nothing')
    await restore.click()
    await p.waitForFunction(() => window.studio.cloud.project.head_rev === 3)
    revs = await db('studio_anim_revisions')
    assert.strictEqual(revs.length, 3); assert.strictEqual(revs[2].restored_from, 1)
    assert.strictEqual(await p.evaluate(() => window.studio.doc.sequences[0].frames[0].ms), 120, 'the editor shows the restored revision')
    ok('restore makes a new revision ' + tag)

    // --- conflict: another editor saves the draft first; this one stops saving and offers to load the newest
    await p.evaluate(async () => { const c = window.studio.cloud, d = JSON.parse(JSON.stringify(window.studio.doc)); d.groundY = 50
      await be.elsewhere('studio_anim_autosave', { p_project_id: c.project.id, p_doc: d, p_draft_version: c.draftVersion }) })
    await tab('frame'); await p.fill('#ms', '410'); await p.press('#ms', 'Tab')
    await p.waitForFunction(() => window.studio.cloud.conflict)
    assert.match(await txt('#save'), /Not saved: changed elsewhere/)
    assert.strictEqual((await db('studio_anim_projects'))[0].draft.groundY, 50, 'the other save is kept, not overwritten')
    await tab('cloud')
    assert.ok(await p.locator('#cl-reload').isVisible())
    await tap('#cl-reload')
    await p.waitForFunction(() => !window.studio.cloud.conflict)
    assert.strictEqual(await p.evaluate(() => window.studio.doc.groundY), 50)
    ok('conflict is caught and the newest loads ' + tag)

    // --- a failure on the Checks tab blocks Send for review (P4); warnings do not
    await tap('#seqmenu'); await p.fill('#seqreq', 'never_there'); await tap('#seqreqset')
    await tab('cloud'); await tap('#cl-review')
    assert.match(await txt('#notice'), /Fix 1 failure first/)
    assert.strictEqual(await p.locator('[data-tab="checks"]').getAttribute('aria-selected'), 'true', 'jumps to the Checks tab')
    assert.notStrictEqual(await p.evaluate(() => window.studio.cloud.project.status), 'in_review')
    await p.fill('#seqreq', ''); await tap('#seqreqset'); await tap('#seqmenu'); await tab('cloud')
    ok('failures block Send for review ' + tag)

    // --- send for review (commits the draft first), then decide: Changes needs two taps and a note
    await p.fill('#cl-rnote', 'ball leaves too early?'); await tap('#cl-review')
    await p.waitForFunction(() => window.studio.cloud.project.status === 'in_review')
    projects = await db('studio_anim_projects')
    assert.strictEqual(projects[0].head_rev, 4, 'unsaved draft was saved as a version before review')
    assert.strictEqual(projects[0].review_note, 'ball leaves too early?')
    await p.locator('#cl-decide').waitFor()
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `p2_saves_${w}.png`) })
    for (const sel of ['#cl-commit', '#cl-review', '#cl-decide [data-v=approved]']) assert.ok((await p.locator(sel).boundingBox()).height >= (phone ? 44 : 30), sel + ' tap target')
    const [cw, sw] = await p.locator('dialog').evaluate(d => [d.clientWidth, d.scrollWidth]); assert.strictEqual(cw, sw, 'no sideways scroll on the Saves tab')
    await tap('#cl-decide [data-v=changes]')
    assert.match(await txt('#cl-said'), /Tap Changes again/)
    await tap('#cl-decide [data-v=changes]')
    assert.match(await txt('#cl-said'), /Say what to change/)
    assert.strictEqual((await db('studio_anim_approvals')).length, 0)
    await tap('#cl-decide [data-v=approved]')
    await p.waitForFunction(() => window.studio.cloud.project.status === 'approved')
    const aps = await db('studio_anim_approvals')
    assert.deepStrictEqual([aps.length, aps[0].rev, aps[0].verdict, aps[0].device], [1, 4, 'approved', 'test'])
    assert.strictEqual(aps[0].doc_sha256, (await db('studio_anim_revisions'))[3].doc_sha256, 'decision names the exact stored revision')
    assert.ok(await p.locator('#cl-decide').isHidden(), 'no decision buttons once decided')
    assert.strictEqual((await db('studio_assets')).find(x => x.id === 'sheet').status, 'approved', 'the artwork approval is untouched')
    ok('review + Kody decision on the exact revision ' + tag)

    // --- attach a picture from Sprite Drop: checked by SHA-256, remembers which file it came from
    await tab('attach')
    await tap('#attdrop')
    await p.locator('#cl-pick button').first().waitFor()
    assert.strictEqual(await p.locator('#cl-pick button').count(), 2, 'other files listed, not the sheet itself')
    await p.locator('#cl-pick button', { hasText: 'bad.png' }).click()
    await notice(/could not be opened or failed its checksum/)
    assert.strictEqual(await p.evaluate(() => window.studio.doc.attachments.length), 0)
    await tap('#attdrop'); await p.locator('#cl-pick button', { hasText: 'ball.png' }).click()
    await p.waitForFunction(() => window.studio.doc.attachments.length === 1)
    const att = await p.evaluate(() => window.studio.doc.attachments[0])
    assert.deepStrictEqual([att.name, att.assetId, att.width], ['ball', 'ball', 24])
    ok('Sprite Drop attachment (checksum checked) ' + tag)

    // --- closing flushes the pending autosave; reopening a named project lands on the Saves tab with the stored work
    await p.evaluate(() => window.studio.close())
    await p.waitForFunction(() => be.T.studio_anim_projects[0].draft?.attachments?.length === 1)
    await p.evaluate(() => localStorage.clear())
    await p.evaluate(() => open_({ project: be.T.studio_anim_projects[0].id }))
    await p.waitForFunction(() => window.studio.doc.attachments.length === 1)
    assert.strictEqual(await p.locator('[data-tab="cloud"]').getAttribute('aria-selected'), 'true')
    assert.strictEqual(await p.evaluate(() => window.studio.cloud.dirty), true, 'draft since the approved revision is flagged')
    await p.evaluate(() => window.studio.close())
    ok('flush on close + reopen by link ' + tag)

    assert.deepStrictEqual(errors, [])
    ok('no page errors ' + tag)
    await ctx.close()
  }

  // --- someone other than Kody's own sign-in can't decide; the error shows in place
  {
    const p = await browser.newPage()
    const errors = []; p.on('pageerror', e => errors.push(String(e)))
    await p.goto(url('animation/index.html'))
    await p.addScriptTag({ path: path.join(root, 'tests/helpers/fake-anim-backend.js') })
    await setup(p, { human: false })
    await p.evaluate(async () => {
      const d = (() => { open_(); const x = JSON.parse(JSON.stringify(window.studio.doc)); window.studio.close(); return x })()
      const r = (await be.rpc('studio_anim_create', { p_asset_id: 'sheet', p_character: 'hoop_bud', p_name: 'idle', p_doc: d })).data
      await be.rpc('studio_anim_request_review', { p_project_id: r.project_id, p_rev: 1 })
      open_({ project: r.project_id })
    })
    await p.locator('#cl-decide').waitFor()
    await p.click('#cl-decide [data-v=approved]')
    await p.waitForFunction(() => [...document.querySelectorAll('div')].some(d => /Only Kody/.test(d.shadowRoot?.getElementById('cl-said')?.textContent || '')))
    assert.strictEqual(await p.evaluate(() => be.T.studio_anim_approvals.length), 0)
    assert.deepStrictEqual(errors, [])
    ok('decisions refused without Kody\'s own sign-in')

    // a local file (no Sprite Drop id) stays device-only: no cloud calls at all
    await p.evaluate(async () => { window.studio.close(); be.calls.length = 0
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; c.getContext('2d').fillRect(10, 10, 20, 40)
      const img = new Image(); img.src = c.toDataURL(); await img.decode()
      window.studio = animationStudio({ img, sha: 'a'.repeat(64), a: { original_name: 'mine.png' } }, [], { cloud: { sb: be } }) })
    await p.click('[data-tab="cloud"]')
    assert.ok(await p.locator('#cl-off').isVisible())
    assert.ok(await p.locator('#attdrop').isHidden())
    assert.strictEqual(await p.evaluate(() => be.calls.length), 0)
    ok('local files never touch spitz.dev')
    await p.close()
  }

  // --- Art page queue lists animations waiting for review, linking straight into the editor
  {
    const p = await browser.newPage()
    await p.route('https://**', r => r.abort())
    const errors = []; p.on('pageerror', e => errors.push(String(e)))
    await p.goto(url('approve/index.html'))
    await p.addScriptTag({ path: path.join(root, 'tests/helpers/fake-anim-backend.js') })
    const html = await p.evaluate(async () => {
      sb = fakeAnimBackend({})
      sb.T.studio_anim_projects.push({ id: 'proj-9', asset_id: 'sheet', character: 'hoop_bud', name: 'jump_shot', status: 'in_review', head_rev: 3, review_by: 'claude', review_at: new Date().toISOString() },
        { id: 'proj-8', asset_id: 'sheet', character: 'hoop_bud', name: 'idle', status: 'draft', head_rev: 1 })
      await queue(); return document.getElementById('app').innerHTML
    })
    assert.match(html, /ANIMATIONS WAITING FOR YOU/)
    assert.match(html, /href="\?id=sheet&amp;studio=1&amp;project=proj-9"/)
    assert.doesNotMatch(html, /idle/, 'drafts are not listed')
    assert.match(html, /version 3 · sent by Claude/)
    // before the database update: the list quietly stays away
    const before = await p.evaluate(async () => { const from = sb.from; sb.from = t => t === 'studio_anim_projects' ? { select: () => ({ eq: () => ({ order: () => ({ limit: () => Promise.resolve({ data: null, error: { message: 'relation does not exist' } }) }) }) }) } : from(t)
      await queue(); return document.getElementById('app').innerHTML })
    assert.doesNotMatch(before, /ANIMATIONS WAITING/)
    assert.deepStrictEqual(errors, [])
    ok('Art page lists animations waiting for review')
    // Playtest Loop P6: playtest screenshots are evidence, not art, so the queue does not ask Kody to decide them
    const ev = await p.evaluate(async () => {
      sb = fakeAnimBackend({})
      const pt = '11111111-2222-4333-8444-555555555555', rv = '66666666-7777-4888-8999-aaaaaaaaaaaa', art = '12345678-1234-4234-8234-123456789abc'
      const pic = (id, task_id) => ({ id, task_id, path: 'p/' + id, original_name: id + '.png', file_name: id + '.png', width: 10, height: 10, made_by: 'claude', status: 'held', created_at: new Date().toISOString() })
      sb.T.studio_assets.push(pic('shot-a', pt), pic('shot-b', rv), pic('real-art', art), pic('loose', 'rook-and-ruin/wolf'))
      sb.T.studio_tasks = [{ id: pt, title: 'Playtest: Burger Blaster', job_type: 'playtest' }, { id: rv, title: 'Playtest review: burger_blaster (11111111)', job_type: 'text' },
        { id: art, title: 'Wolf sheet', job_type: 'new' }]
      await queue(); return document.getElementById('app').innerHTML
    })
    assert.match(ev, /2 pictures waiting for you/)
    assert.match(ev, /real-art\.png/); assert.match(ev, /loose\.png/)
    assert.doesNotMatch(ev, /shot-a|shot-b/)
    assert.match(ev, /2 playtest screenshots are not listed: they are test evidence, not art/)
    assert.deepStrictEqual(errors, [])
    ok('Art page leaves playtest screenshots out of the decision queue')
    await p.close()
  }
  await browser.close()
  console.log(passed + ' checks passed')
})().catch(e => { console.error(e); process.exit(1) })
