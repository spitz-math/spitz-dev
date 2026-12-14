// Playtest Loop P4: the playtest view in the task drawer and "Playtest a game".
// Part 1 (node): the rules in playtest.js (outcome, findings with Kody's decisions, compare).
// Part 2 (browser, fake Supabase): cards, the four buttons, what they call, and that nothing reads as passed.
// Run: node tests/playtest.test.js   (SHOT=/path.png saves a screenshot of the drawer)
const assert = require('assert')
const path = require('path')
const P = require('../playtest.js')
let n = 0
const ok = (name, cond, extra) => { n++; assert(cond, name + (extra !== undefined ? ' :: ' + JSON.stringify(extra) : '')); console.log('ok ' + name) }

const C1 = 'a'.repeat(40), C2 = 'b'.repeat(40), SH = 'c'.repeat(64)
const T0 = '2026-12-14T10:00:00Z', T1 = '2026-12-14T11:00:00Z', T2 = '2026-12-14T12:00:00Z'
const base = { id: 1, task_id: 'pt', game: 'burger_blaster', kind: 'baseline', commit_sha: C1, build_path: 'games/burger_blaster.html', build_sha256: SH,
  profile_version: 'universal@1+burger_blaster@1', status: 'completed', started_at: T1, finished_at: T1, heartbeat_at: T1, evidence: [{ kind: 'screenshot', asset_id: 's1', label: 'start' }],
  checks: [{ id: 't:baseline', status: 'pass' }, { id: 't:king', status: 'fail', detail: 'King hp reset: expected 5, got 1' }, { id: 'u:fps-6x', status: 'not_run', detail: 'not wired' }, { id: 't:end', status: 'flaky' }],
  review: { format: 'spitz-playtest-review/1', state: 'ok', findings: [
    { fingerprint: 'r:king-fight-fair', question: 'r:king-fight-fair', verdict: 'concern', severity: 'medium', confidence: 'high', evidence: 's1', note: 'The King bar covers the score.' },
    { fingerprint: 'ai:tiny-hud-text', question: null, verdict: 'concern', severity: 'low', confidence: 'low', evidence: 's1', note: 'The ammo label looks small.' },
    { fingerprint: 'r:end-screen', question: 'r:end-screen', verdict: 'ok', severity: 'none', confidence: 'high', evidence: null, note: 'Fits and has the rank line.' },
    { fingerprint: 'r:card-readable', question: 'r:card-readable', verdict: 'cannot_tell', severity: 'none', confidence: 'low', evidence: null, note: 'No card on screen.' }] } }

// ---------- part 1: rules ----------
ok('outcome: a failing check = failures', P.outcomeOf(base) === 'failures')
ok('outcome: a stalled run never reads as passed', P.outcomeOf({ ...base, status: 'stalled' }) === 'did_not_run')
ok('outcome: a completed run where nothing ran did not run', P.outcomeOf({ ...base, checks: [{ id: 'x', status: 'not_run' }] }) === 'did_not_run')
ok('outcome: not_run checks make it incomplete, not passed', P.outcomeOf({ ...base, checks: [{ id: 'x', status: 'pass' }, { id: 'y', status: 'not_run' }] }) === 'incomplete')
ok('headline names the commit and counts not run', /1 pass, 1 fail, 1 flaky, 1 not run on aaaaaaa/.test(P.headline(base).text), P.headline(base).text)
let F = P.findingsOf(base, {})
ok('measured findings = failed and flaky checks, failures first', F.measured.map(f => f.fp).join() === 't:king,t:end', F.measured)
ok('not run checks are coverage, not findings', F.notRun.map(c => c.id).join() === 'u:fps-6x' && !F.measured.some(f => f.fp === 'u:fps-6x'))
ok('AI findings = concerns only, by severity', F.ai.map(f => f.fp).join() === 'r:king-fight-fair,ai:tiny-hud-text', F.ai)
ok('ok and cannot_tell answers are listed apart', F.aiOk.length === 1 && F.aiUnsure.length === 1)
F = P.findingsOf(base, { 'ai:tiny-hud-text': { decision: 'ignore', reason: 'fine', decided_at: T0 } })
ok('an ignored finding folds into Ignored before', F.ignored.map(f => f.fp).join() === 'ai:tiny-hud-text' && !F.ai.some(f => f.fp === 'ai:tiny-hud-text'))
F = P.findingsOf(base, { 't:end': { decision: 'fix', decided_at: T0 } })
ok('a finding marked fixed BEFORE this run that is back goes first, marked came back', F.measured[0].fp === 't:end' && F.measured[0].cameBack, F.measured)
F = P.findingsOf(base, { 't:end': { decision: 'fix', decided_at: T2 } })
ok('a Fix tapped on this run is only the fix list, not came back', !F.measured.find(f => f.fp === 't:end').cameBack && F.measured.find(f => f.fp === 't:end').decision === 'fix')
const unusable = { ...base, review: { format: 'spitz-playtest-review/1', state: 'unusable', reason: 'bad format twice', findings: [] } }
ok('an unusable review gives no AI findings', P.findingsOf(unusable, {}).ai.length === 0)
const retest = { ...base, id: 2, kind: 'retest', commit_sha: C2, started_at: T2, checks: [{ id: 't:baseline', status: 'fail' }, { id: 't:king', status: 'pass' }, { id: 'u:fps-6x', status: 'not_run' }, { id: 't:end', status: 'flaky' }],
  review: { ...base.review, findings: [{ ...base.review.findings[0], verdict: 'ok', severity: 'none' }, base.review.findings[1]] } }
let C = P.compare(base, retest)
ok('compare: regression first, then fixed', C.checks[0].id === 't:baseline' && C.checks[0].kind === 'regression' && C.checks[1].id === 't:king' && C.checks[1].kind === 'fixed', C.checks)
ok('compare: AI concern that became ok is fixed', C.ai.find(r => r.id === 'r:king-fight-fair').kind === 'fixed')
C = P.compare(base, { ...retest, checks: [{ id: 't:king', status: 'not_run' }] })
ok('compare: a check that did not run after the fix is "lost", never "fixed"', C.checks.find(r => r.id === 't:king').kind === 'lost')
ok('compare: no compare against a run that did not run', !P.compare(base, { ...retest, status: 'errored' }).comparable)
const half = P.compare(base, { ...retest, status: 'errored' })
ok('compare: a run that did not complete gets no fixed or regression labels', !half.checks.concat(half.ai).some(r => r.kind === 'fixed' || r.kind === 'regression'), half)
const H = [{ fingerprint: 't:end', decision: 'fix', decided_at: T0 }, { fingerprint: 't:end', decision: 'discuss', decided_at: T2 }]
F = P.findingsOf(base, { 't:end': H[1] }, H)
ok('came back uses his decision as of the run start: a later Discuss does not erase it', F.measured[0].fp === 't:end' && F.measured[0].cameBack && F.measured[0].decision === 'discuss', F.measured)
F = P.findingsOf(base, { 't:end': { decision: 'fix', decided_at: T2 } }, [{ fingerprint: 't:end', decision: 'fix', decided_at: T2 }])
ok('with history, a Fix tapped on this run is still not came back', !F.measured.find(f => f.fp === 't:end').cameBack)
const HX = [{ id: 1, fingerprint: 't:king', decision: 'fix', run_id: 1 }, { id: 2, fingerprint: 't:end', decision: 'fix', run_id: 1 }, { id: 3, fingerprint: 't:end', decision: 'ignore', run_id: 1 }, { id: 4, fingerprint: 'r:x', decision: 'fix', run_id: 99 }, { id: 5, fingerprint: 'constructor', decision: 'fix', run_id: 1 }]
ok('send fixes: his newest Fix taps on this run only (not a later Ignore, not another playtest); any name works', P.pendingFixes([base], HX, []).join() === 'constructor,t:king', P.pendingFixes([base], HX, []))
ok('send fixes: Fix rows already sent in a round are not sent again', P.pendingFixes([base], HX, [{ round: 1, decision_ids: [1, 5] }]).length === 0)
ok('send fixes: a new Fix tap counts again', P.pendingFixes([base], HX.concat([{ id: 6, fingerprint: 't:king', decision: 'fix', run_id: 1 }]), [{ round: 1, decision_ids: [1, 5] }]).join() === 't:king')
ok('send fixes: a Fix tapped on an older run is not sent with the newer run', P.pendingFixes([{ ...base, id: 2, started_at: T2 }, base], HX, []).length === 0)
const args = P.newTaskArgs(' Burger Blaster ', 'the King fight feels unfair', '')
ok('new playtest: playtest job on Claude\'s turn in spitz-arcade', args.p_job_type === 'playtest' && args.p_turn === 'claude' && args.p_project === 'spitz-arcade' && args.p_title === 'Playtest: Burger Blaster', args)
ok('new playtest: focus and live build in the brief', /Kody's focus: the King fight/.test(args.p_brief) && /origin\/main/.test(args.p_brief))
ok('new playtest: a PR number pins that PR', /PR 412/.test(P.newTaskArgs('bb', '', '412').p_brief))
assert.throws(() => P.newTaskArgs('', '', '')); assert.throws(() => P.newTaskArgs('bb', '', '41x')); n++; console.log('ok new playtest: empty game or a bad PR number is refused')
const html = P.panel({ task: { turn: 'spitz' }, runs: [{ ...base, checks: [{ id: '<img src=x onerror=alert(1)>', status: 'fail', detail: '<b>x</b>' }] }], decisions: {}, shots: {} })
ok('panel escapes check ids and details', !/<img src=x/.test(html) && /&lt;img/.test(html))

// ---------- part 2: the drawer in a browser ----------
const FAKE = (runs, decisions, extra = {}) => `
window.__calls = []
const now = new Date().toISOString()
const rows = {
  studio_tasks: [{ id: 'pt', project: 'spitz-arcade', title: 'Playtest: Burger Blaster', brief: 'Playtest Burger Blaster.', status: 'open', turn: 'spitz', created_by: 'spitz', refs: [], version: 4, updated_at: now, created_at: now, job_type: 'playtest' }],
  studio_messages: [], studio_assets: [{ id: 's1', task_id: 'pt', file_name: 'start.png', width: 960, height: 540, size_bytes: 10, path: 'x/s1.png', created_at: now }],
  studio_worker_runs: [], studio_playtest_runs: ${JSON.stringify(runs)},
  studio_playtest_decisions: ${JSON.stringify(extra.history || [])}, studio_playtest_fix_rounds: ${JSON.stringify(extra.rounds || [])}
}
rows.studio_tasks[0].turn = ${JSON.stringify(extra.turn || 'spitz')}
const q = t => { const b = { select: () => b, order: () => b, limit: () => b, eq: () => b, in: () => b, gt: () => b, is: () => b, range: () => b, maybeSingle: () => b,
  then: (res) => res({ data: JSON.parse(JSON.stringify(rows[t] || [])), error: null }) }; return b }
window.supabase = { createClient: () => ({
  auth: { getSession: async () => ({ data: { session: { user: { email: 'x' } } } }), getUser: async () => ({ data: { user: { email: 'x' } } }), onAuthStateChange: () => {} },
  from: q,
  storage: { from: () => ({ createSignedUrls: async (paths) => ({ data: paths.map(p => ({ signedUrl: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' })), error: null }) }) },
  rpc: async (fn, args) => {
    window.__calls.push({ fn, args })
    if (fn === 'studio_schema') return { data: { identities: 2, typed_tasks: 1, asset_status: 1 }, error: null }
    if (fn === 'studio_task_readiness') return { data: { ready: true, job_type: 'playtest', missing: [], required_refs: [] }, error: null }
    if (fn === 'studio_now') return { data: { tasks: [], health: {} }, error: null }
    if (fn === 'studio_task_activity') return { data: [], error: null }
    if (fn === 'studio_playtest_current_decisions') return { data: ${JSON.stringify(decisions)}, error: null }
    if (fn === 'studio_playtest_decide') { if (window.__decideDelay) await new Promise(r => setTimeout(r, window.__decideDelay)); return { data: { decision_id: 1 }, error: null } }
    if (fn === 'studio_playtest_cancel') return { data: { outcome: 'did_not_run' }, error: null }
    if (fn === 'studio_post_message') { if (window.__failPost > 0) { window.__failPost--; return { data: null, error: { message: 'network down' } } } return { data: { ok: true }, error: null } }
    if (fn === 'studio_playtest_send_fixes') return { data: { round: 1 }, error: null }
    if (fn === 'studio_create_task') return { data: { task: { id: 'pt' } }, error: null }
    return { data: null, error: null }
  } }) }
`
async function drawer(runs, decisions = [], extra = {}) {
  const { chromium } = require('playwright')
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  const errors = []; page.on('pageerror', e => errors.push(e.message))
  await page.route('**/supabase.js', r => r.fulfill({ contentType: 'application/javascript', body: FAKE(runs, decisions, extra) }))
  await page.addInitScript(() => { try { localStorage.setItem('studio_view2', 'board') } catch (e) {} })
  await page.goto('file://' + path.resolve(__dirname, '../index.html'))
  await page.waitForSelector('.col')
  await page.click('.card[data-id="pt"]')
  await page.waitForSelector('#drawer .compose .btn'); await page.waitForTimeout(250)
  return { browser, page, errors, calls: () => page.evaluate(() => window.__calls.filter(c => /playtest|post_message|create_task/.test(c.fn))) }
}

;(async () => {
  // completed run with a review
  let D = await drawer([base], [{ fingerprint: 'ai:tiny-hud-text', decision: 'ignore', reason: 'fine as is', decided_at: T0 }])
  const view = await D.page.$eval('#drawer .pt', el => ({
    head: el.querySelector('.pthead').textContent, lists: [...el.querySelectorAll('h4')].map(h => h.textContent),
    measured: [...el.querySelectorAll('.ptcard.res > .ptl')][0]?.querySelectorAll('.ptf').length, shots: el.querySelectorAll('.ptstrip img').length,
    folds: [...el.querySelectorAll('.ptfold summary')].map(s => s.textContent), text: el.textContent }))
  ok('drawer: headline says failures with counts and commit', /Some checks failed: 1 pass, 1 fail, 1 flaky, 1 not run on aaaaaaa/.test(view.head), view.head)
  ok('drawer: Measurements and AI opinions are separate lists, opinions labelled', view.lists.length === 2 && /Measurements/.test(view.lists[0]) && /opinion, not a measurement/.test(view.lists[1]), view.lists)
  ok('drawer: not run is folded and said to be not passed', view.folds.some(s => /1 not run \(not measured, so not passed\)/.test(s)), view.folds)
  ok('drawer: ignored finding folded under Ignored before', view.folds.some(s => /Ignored before \(1\)/.test(s)))
  ok('drawer: screenshot strip shows the evidence', view.shots === 1)
  ok('drawer: the loose picture strip does not repeat the evidence', (await D.page.$$('#drawer .picstrip')).length === 0)
  if (process.env.SHOT) await D.page.screenshot({ path: process.env.SHOT, fullPage: false })
  // Fix
  await D.page.click('.ptf[data-fp="t:king"] [data-pt="fix"]'); await D.page.waitForTimeout(150)
  let c = await D.calls()
  ok('Fix writes Kody\'s decision with the run, and hands nothing to Claude', c.some(x => x.fn === 'studio_playtest_decide' && x.args.p_fingerprint === 't:king' && x.args.p_decision === 'fix' && x.args.p_run_id === 1 && x.args.p_game === 'burger_blaster')
    && !c.some(x => x.fn === 'studio_post_message'), c)
  // Ignore with a reason
  await D.page.click('.ptf[data-fp="r:king-fight-fair"] [data-pt="ignore"]'); await D.page.fill('.ptf[data-fp="r:king-fight-fair"] .ptin', 'by design')
  await D.page.click('.ptf[data-fp="r:king-fight-fair"] [data-go="ignore"]'); await D.page.waitForTimeout(150)
  c = await D.calls()
  ok('Ignore asks for an optional reason and records it', c.some(x => x.fn === 'studio_playtest_decide' && x.args.p_decision === 'ignore' && x.args.p_reason === 'by design'))
  // Discuss: needs words, then decision + message to Claude
  await D.page.click('.ptf[data-fp="t:end"] [data-pt="discuss"]'); await D.page.click('.ptf[data-fp="t:end"] [data-go="discuss"]'); await D.page.waitForTimeout(100)
  c = await D.calls()
  ok('Discuss with no words sends nothing', !c.some(x => x.fn === 'studio_playtest_decide' && x.args.p_decision === 'discuss'))
  await D.page.fill('.ptf[data-fp="t:end"] .ptin', 'is this flaky on main too?'); await D.page.click('.ptf[data-fp="t:end"] [data-go="discuss"]'); await D.page.waitForTimeout(150)
  c = await D.calls()
  const post = c.find(x => x.fn === 'studio_post_message')
  ok('Discuss records the decision and asks Claude on the task', c.some(x => x.fn === 'studio_playtest_decide' && x.args.p_decision === 'discuss') && post && /^Discuss t:end \(run 1\): is this flaky/.test(post.args.p_body) && post.args.p_set_turn === 'claude', post)
  ok('no merge, deploy or approval calls', !c.some(x => /merge|deploy|approve|review_asset|mark_ready/.test(x.fn)))
  await D.browser.close()

  // one action at a time per finding, and a failed hand-off keeps his words
  D = await drawer([base])
  await D.page.evaluate(() => { window.__decideDelay = 400; const li = document.querySelector('.ptf[data-fp="t:king"]')
    li.querySelector('[data-pt="fix"]').click(); li.querySelector('[data-pt="fix"]').click(); li.querySelector('[data-pt="discuss"]').click() })
  ok('while Fix is saving, every button of that finding is locked', await D.page.$eval('.ptf[data-fp="t:king"]', li => [...li.querySelectorAll('button')].every(b => b.disabled) && li.querySelector('.ptbox').hidden))
  await D.page.waitForTimeout(600)
  c = await D.calls()
  ok('a double tap on Fix writes one decision', c.filter(x => x.fn === 'studio_playtest_decide').length === 1, c)
  await D.page.evaluate(() => { window.__decideDelay = 0; window.__failPost = 1 })
  await D.page.click('.ptf[data-fp="t:end"] [data-pt="discuss"]'); await D.page.fill('.ptf[data-fp="t:end"] .ptin', 'why does the end screen fail?')
  await D.page.click('.ptf[data-fp="t:end"] [data-go="discuss"]'); await D.page.waitForTimeout(150)
  const kept = await D.page.$eval('.ptf[data-fp="t:end"] .ptbox', b => ({ v: b.querySelector('.ptin') && b.querySelector('.ptin').value, err: b.textContent }))
  ok('a failed hand-off keeps his words and says it did not reach Claude', kept.v === 'why does the end screen fail?' && /did not reach Claude/.test(kept.err), kept)
  await D.page.click('.ptf[data-fp="t:end"] [data-go="discuss"]'); await D.page.waitForTimeout(150)
  c = await D.calls()
  ok('Send again re-sends only the message, not a second decision', c.filter(x => x.fn === 'studio_playtest_decide' && x.args.p_decision === 'discuss').length === 1 && c.filter(x => x.fn === 'studio_post_message').length === 2, c)
  ok('no page errors (locks and retries)', D.errors.length === 0, D.errors)
  ok('no page errors (completed run)', D.errors.length === 0, D.errors)
  await D.browser.close()

  // a stalled run: did not run + Retest; never a pass
  D = await drawer([{ ...base, status: 'stalled', status_detail: 'no heartbeat for 5 minutes', review: null }])
  const bad = await D.page.$eval('#drawer .pt', el => el.textContent)
  ok('stalled run: says Playtest did not run with the reason', /Playtest did not run/.test(bad) && /no heartbeat for 5 minutes/.test(bad))
  ok('stalled run: no pass wording anywhere', !/No failures|other checks? passed/.test(bad), bad)
  await D.page.click('[data-pt="retest"]'); await D.page.waitForTimeout(150)
  c = await D.calls()
  ok('Retest asks Claude to run again on the same build', c.some(x => x.fn === 'studio_post_message' && /^Retest: run 1 did not complete/.test(x.args.p_body) && x.args.p_set_turn === 'claude'))
  await D.browser.close()

  // a running run: progress + Cancel
  D = await drawer([{ ...base, status: 'running', finished_at: null, checks: [], review: null, heartbeat_at: new Date().toISOString(), started_at: new Date().toISOString() }])
  const prog = await D.page.$eval('#drawer .pt', el => el.textContent)
  ok('running run: progress card names the pinned commit', /Pinned aaaaaaa/.test(prog) && /playing games\/burger_blaster.html/.test(prog))
  ok('running run: no results headline yet', !/No failures|Some checks failed/.test(prog))
  await D.page.click('[data-pt="cancel"]'); await D.page.waitForTimeout(150)
  c = await D.calls()
  ok('Cancel stops the run (Kody-only RPC) and closes the task', c.some(x => x.fn === 'studio_playtest_cancel' && x.args.p_run_id === 1) && c.some(x => x.fn === 'studio_post_message' && x.args.p_set_status === 'done'))
  await D.browser.close()

  // retest after a baseline: compare card, regressions first
  D = await drawer([retest, base])
  const cmp = await D.page.$eval('#drawer .ptcard.cmp', el => [...el.querySelectorAll('.ptc')].map(li => li.className.replace('ptc ', '') + ':' + li.querySelector('code').textContent))
  ok('compare card: regression first, then fixed', cmp[0] === 'regression:t:baseline' && cmp[1] === 'fixed:t:king', cmp)
  await D.browser.close()

  // P5: Send fixes, then the draft PR line
  D = await drawer([base], [{ fingerprint: 't:king', decision: 'fix', decided_at: T2 }], { history: [{ id: 7, fingerprint: 't:king', decision: 'fix', run_id: 1, decided_at: T2 }] })
  const fx = await D.page.$eval('#drawer .ptcard.fixes', el => el.textContent)
  ok('Send fixes shows how many and which', /Send fixes \(1\)/.test(fx) && /Round 1 of 2: t:king/.test(fx), fx)
  await D.page.click('[data-pt="sendfixes"]'); await D.page.waitForTimeout(150)
  c = await D.calls()
  ok('Send fixes calls the Kody-only send (one call, the task id)', c.filter(x => x.fn === 'studio_playtest_send_fixes').length === 1 && c.find(x => x.fn === 'studio_playtest_send_fixes').args.p_task_id === 'pt', c)
  await D.browser.close()
  D = await drawer([base], [], { turn: 'claude', history: [{ id: 7, fingerprint: 't:king', decision: 'fix', run_id: 1 }, { id: 8, fingerprint: 't:end', decision: 'fix', run_id: 1 }],
    rounds: [{ round: 1, run_id: 1, commit_sha: base.commit_sha, fingerprints: ['t:king'], decision_ids: [7], branch: 'claude/playtest-pt', pr_url: 'https://github.com/spitz-math/spitz-math.github.io/pull/500', test_copy: 'downloads/burger_blaster/bb_v43_mult.html' }] })
  const fx2 = await D.page.$eval('#drawer .ptcard.fixes', el => ({ t: el.textContent, href: el.querySelector('a') && el.querySelector('a').href, btn: !!el.querySelector('[data-pt="sendfixes"]') }))
  ok('after a round: the draft PR, the test copy and "Say push it to deploy"', /Draft PR 500/.test(fx2.t) && /bb_v43_mult/.test(fx2.t) && /Say push it to deploy/.test(fx2.t) && fx2.href === 'https://github.com/spitz-math/spitz-math.github.io/pull/500', fx2)
  ok('no Send fixes while Claude holds the playtest', !fx2.btn && /Send fixes once Claude hands/.test(fx2.t), fx2.t)
  if (process.env.SHOT2) { for (const w of [1366, 390]) { await D.page.setViewportSize({ width: w, height: 900 }); await D.page.waitForTimeout(100); await (await D.page.$('#drawer .ptcard.fixes')).screenshot({ path: process.env.SHOT2 + '_' + w + '.png' }) } }
  ok('no deploy button anywhere', !(await D.page.$('#drawer .pt button[data-pt*="deploy"], #drawer .pt button[data-pt*="merge"]')))
  await D.browser.close()
  D = await drawer([base], [], { rounds: [{ round: 1, fingerprints: ['a:b'], decision_ids: [1], pr_url: 'javascript:alert(1)' }, { round: 2, fingerprints: ['<img src=x>'], decision_ids: [2], pr_url: null }] })
  const fx3 = await D.page.$eval('#drawer .ptcard.fixes', el => ({ h: el.innerHTML, a: el.querySelectorAll('a').length }))
  ok('two rounds used: no more Send fixes; odd links and names are not trusted', /Two fix rounds used/.test(fx3.h) && fx3.a === 0 && !/<img src=x>/.test(fx3.h), fx3)
  await D.browser.close()

  // Playtest a game
  D = await drawer([])
  await D.page.click('#ptnew'); await D.page.fill('#ptg', 'Burger Blaster'); await D.page.fill('#ptfo', 'the King fight'); await D.page.click('#ptf button[type=submit]'); await D.page.waitForTimeout(200)
  c = await D.calls()
  const ct = c.find(x => x.fn === 'studio_create_task')
  ok('Playtest a game creates one playtest task for Claude', ct && ct.args.p_job_type === 'playtest' && ct.args.p_turn === 'claude' && /the King fight/.test(ct.args.p_brief) && /^kody-/.test(ct.args.p_request_key), ct)
  ok('no page errors (other states)', D.errors.length === 0, D.errors)
  await D.browser.close()
  console.log(`--- 0 failing of ${n}`)
})().catch(e => { console.error(e); process.exit(1) })
