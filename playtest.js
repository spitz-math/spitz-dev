// Playtest Loop P4: the conversation view of a playtest task (job_type playtest) inside the task drawer, plus the
// "Playtest a game" starter. Spec: https://claude.ai/artifact/G7b7Kx2PKsUS9fMGSsuPWS ("Conversation UI").
// Data (spitz-arcade studio/sprite-drop/supabase/migrations 20261214000000 P1 + 20261214150000 P4):
//   studio_playtest_runs   one row per run: pinned build, status, checks[], evidence[], review (checked AI opinions)
//   studio_playtest_current_decisions(game)   Kody's newest Fix / Ignore / Discuss per finding
//   studio_playtest_decide / studio_playtest_cancel   only Kody's own sign-in can call them (the database checks)
// Rules this file keeps: a run that did not finish never reads as passed (same outcome rule as studio_playtest_summary),
// measurements and AI opinions are two separate lists, and nothing here merges, deploys or hands fixes to Claude
// (Send fixes is P5). Pure functions are exported for node tests (tests/playtest.test.js).
(function (root) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const ago = t => { if (!t) return ''; const s = (Date.now() - new Date(t)) / 1000; if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return new Date(t).toLocaleDateString() }
  const c7 = s => String(s || '').slice(0, 7)
  const RAN = ['pass', 'fail', 'flaky']
  const BAD = ['fail', 'errored']
  const WORDS = { did_not_run: 'Playtest did not run', failures: 'Some checks failed', incomplete: 'Nothing failed, but some checks did not run', no_failures: 'No failures' }
  const STATUS_WORD = { pass: 'passed', fail: 'failed', flaky: 'flaky', unsupported: 'not supported', not_run: 'not run', errored: 'errored' }
  const SEV = { high: 3, medium: 2, low: 1, none: 0 }

  // Same rule as studio_playtest_summary() and tools/qa/lib/playtest.js outcome()
  function outcomeOf(run) {
    const checks = Array.isArray(run && run.checks) ? run.checks : []
    const n = s => checks.filter(c => c.status === s).length
    if (!run || run.status !== 'completed' || n('pass') + n('fail') + n('flaky') === 0) return 'did_not_run'
    if (n('fail') > 0 || n('errored') > 0) return 'failures'
    if (n('not_run') > 0) return 'incomplete'
    return 'no_failures'
  }
  function counts(run) {
    const checks = Array.isArray(run && run.checks) ? run.checks : []
    const o = {}; for (const s of ['pass', 'fail', 'flaky', 'not_run', 'unsupported', 'errored']) o[s] = checks.filter(c => c.status === s).length
    return o
  }
  function headline(run) {
    const out = outcomeOf(run), n = counts(run)
    if (out === 'did_not_run') return { out, text: WORDS.did_not_run }
    return { out, text: `${WORDS[out]}: ${n.pass} pass, ${n.fail} fail, ${n.flaky} flaky, ${n.not_run} not run${n.errored ? `, ${n.errored} errored` : ''} on ${c7(run.commit_sha)}` }
  }

  /* Everything Kody can act on in one run, with his newest decision applied.
     Measured: checks that failed, errored or were flaky (fingerprint = check id). AI: review findings that are concerns
     (fingerprint r:<question> / ai:<slug>); ok answers are listed apart, cannot_tell too. not_run is coverage, not a finding. */
  /* history (optional) = every decision for the game, any order. "came back" uses Kody's newest decision AS OF the run's start,
     so a later Discuss or Ignore tap on the repeat does not erase it. Without history, the current decision is used. */
  function asOf(history, fp, t) {
    let best = null
    for (const d of history || []) if (d.fingerprint === fp && d.decided_at && new Date(d.decided_at) < t && (!best || new Date(d.decided_at) >= new Date(best.decided_at))) best = d
    return best
  }
  function findingsOf(run, decisions = {}, history = null) {
    const measured = (run.checks || []).filter(c => ['fail', 'errored', 'flaky'].includes(c.status))
      .map(c => ({ src: 'check', fp: c.id, title: c.id, status: c.status, detail: c.detail || '', sev: c.status === 'flaky' ? 1 : 3 }))
    const rv = run.review && run.review.state === 'ok' ? run.review.findings || [] : []
    const ai = rv.filter(f => f.verdict === 'concern')
      .map(f => ({ src: 'ai', fp: f.fingerprint, title: f.fingerprint, verdict: f.verdict, severity: f.severity, confidence: f.confidence, evidence: f.evidence, detail: f.note, sev: SEV[f.severity] || 0 }))
    const tag = f => {
      const d = decisions[f.fp]
      // "came back" = Kody marked it fixed BEFORE this run started and it shows up again; a Fix tap on this run is just his fix list
      const start = run.started_at ? new Date(run.started_at) : null
      const then = !start ? null : history ? asOf(history, f.fp, start) : d && d.decided_at && new Date(d.decided_at) < start ? d : null
      return { ...f, decision: d ? d.decision : null, reason: d ? d.reason : null, cameBack: !!then && then.decision === 'fix', ignored: !!d && d.decision === 'ignore' }
    }
    const order = (a, b) => (b.cameBack - a.cameBack) || (b.sev - a.sev) || a.fp.localeCompare(b.fp)
    const all = [...measured, ...ai].map(tag)
    return {
      measured: all.filter(f => f.src === 'check' && !f.ignored).sort(order),
      ai: all.filter(f => f.src === 'ai' && !f.ignored).sort(order),
      ignored: all.filter(f => f.ignored),
      aiOk: rv.filter(f => f.verdict === 'ok'), aiUnsure: rv.filter(f => f.verdict === 'cannot_tell'),
      notRun: (run.checks || []).filter(c => ['not_run', 'unsupported'].includes(c.status)),
      passed: (run.checks || []).filter(c => c.status === 'pass').length,
    }
  }

  /* before -> after per check id and per AI finding, regressions first. A check that did not run is never "fixed". */
  function compare(before, after) {
    const b = Object.fromEntries((before.checks || []).map(c => [c.id, c.status])), a = Object.fromEntries((after.checks || []).map(c => [c.id, c.status]))
    const rows = [...new Set([...Object.keys(b), ...Object.keys(a)])].map(id => {
      const x = b[id] || 'missing', y = a[id] || 'missing'
      const kind = x === y ? 'same' : BAD.includes(y) && !BAD.includes(x) ? 'regression' : BAD.includes(x) && y === 'pass' ? 'fixed'
        : y === 'missing' || y === 'not_run' || y === 'unsupported' ? 'lost' : 'changed'
      return { id, before: x, after: y, kind }
    })
    const concerns = r => Object.fromEntries(((r.review && r.review.state === 'ok' && r.review.findings) || []).map(f => [f.fingerprint, f.verdict]))
    const cb = concerns(before), ca = concerns(after)
    const ai = [...new Set([...Object.keys(cb), ...Object.keys(ca)])].filter(fp => cb[fp] === 'concern' || ca[fp] === 'concern').map(fp => {
      const x = cb[fp] || 'not asked', y = ca[fp] || 'not asked'
      return { id: fp, before: x, after: y, kind: x === y ? 'same' : y === 'concern' ? 'regression' : x === 'concern' && y === 'ok' ? 'fixed' : 'changed' }
    })
    // a run that did not complete proves nothing: no "fixed" or "regression" labels at all, only same / changed
    const comparable = outcomeOf(before) !== 'did_not_run' && outcomeOf(after) !== 'did_not_run'
    if (!comparable) for (const r of [...rows, ...ai]) if (r.kind === 'fixed' || r.kind === 'regression') r.kind = 'changed'
    const rank = { regression: 0, lost: 1, fixed: 2, changed: 3, same: 4 }
    const by = (p, q) => rank[p.kind] - rank[q.kind] || p.id.localeCompare(q.id)
    return { checks: rows.sort(by), ai: ai.sort(by), comparable }
  }

  // ---------- HTML ----------
  const DEC = { fix: 'On your fix list', ignore: 'Ignored', discuss: 'Discussing' }
  const btns = f => `<div class="ptacts" role="group" aria-label="Decide ${esc(f.fp)}">
      <button class="ptb fix ${f.decision === 'fix' ? 'on' : ''}" data-pt="fix" data-fp="${esc(f.fp)}">Fix</button>
      <button class="ptb ${f.decision === 'discuss' ? 'on' : ''}" data-pt="discuss" data-fp="${esc(f.fp)}">Discuss</button>
      <button class="ptb ${f.decision === 'ignore' ? 'on' : ''}" data-pt="ignore" data-fp="${esc(f.fp)}">Ignore</button></div>`
  const decBadge = f => f.cameBack ? '<span class="ptbadge bad">came back</span>' : f.decision ? `<span class="ptbadge">${DEC[f.decision]}${f.reason ? ': ' + esc(String(f.reason).slice(0, 80)) : ''}</span>` : ''
  function findingRow(f, shots) {
    const ev = f.evidence && shots[f.evidence] ? `<a class="ptev" href="${esc(shots[f.evidence].url || '#')}" target="_blank" rel="noopener">${esc(shots[f.evidence].label || 'screenshot')}</a>` : ''
    const what = f.src === 'check' ? `<span class="ptst ${esc(f.status)}">${esc(STATUS_WORD[f.status] || f.status)}</span>`
      : `<span class="ptst sev-${esc(f.severity)}">${esc(f.severity)}</span><span class="ptconf">confidence ${esc(f.confidence)}</span>`
    return `<li class="ptf" data-fp="${esc(f.fp)}"><div class="ptfh">${what}<code>${esc(f.fp)}</code>${decBadge(f)}</div>
      ${f.detail ? `<p class="ptd">${esc(f.detail)}</p>` : ''}${ev}${btns(f)}<div class="ptbox" hidden></div></li>`
  }
  function progressCard(run, task) {
    if (!run) {
      const who = task && (task.turn === 'claude' || task.turn === 'claude_thread') ? 'Claude is pinning the build and starting the games.' : 'No run yet.'
      return `<div class="ptcard prog"><b>Playtest</b><p>${who}</p></div>`
    }
    const beat = (Date.now() - new Date(run.heartbeat_at || run.started_at)) / 1000
    return `<div class="ptcard prog"><b>Pinned <code>${esc(c7(run.commit_sha))}</code> · playing ${esc(run.build_path)}</b>
      <p>Started ${ago(run.started_at)} · last sign of life ${ago(run.heartbeat_at || run.started_at)}${beat > 180 ? ' <span class="ptwarn">(quiet: it is marked stalled after 5 min)</span>' : ''}</p>
      <div class="row"><button class="ptb" data-pt="cancel" data-run="${run.id}">Cancel</button></div></div>`
  }
  function didNotRunCard(run) {
    return `<div class="ptcard bad"><b>Playtest did not run</b><p>${esc(run.status_detail || run.status)} · run ${run.id} on <code>${esc(c7(run.commit_sha))}</code> · ${esc(run.status)}</p>
      <p class="ptsub">Nothing from this run counts as passed.</p><div class="row"><button class="ptb" data-pt="retest" data-run="${run.id}">Retest</button></div></div>`
  }
  function resultsCard(run, decisions, shots, history) {
    const h = headline(run), F = findingsOf(run, decisions, history)
    const strip = (run.evidence || []).filter(e => e.kind === 'screenshot' && shots[e.asset_id]).map(e =>
      `<a class="ptshot" href="${esc(shots[e.asset_id].url || '#')}" target="_blank" rel="noopener">${shots[e.asset_id].url ? `<img src="${esc(shots[e.asset_id].url)}" alt="${esc(e.label || 'screenshot')}" loading="lazy">` : ''}<span>${esc(e.label || '')}</span></a>`).join('')
    const rv = run.review
    const aiHead = !rv ? '<p class="ptsub">No AI review on this run yet.</p>'
      : rv.state === 'unusable' ? `<p class="ptsub">The AI review was unusable: ${esc(rv.reason)}. Only measurements count for this run.</p>` : ''
    return `<div class="ptcard res ${h.out}">
      <b class="pthead">${esc(h.text)}</b>
      <p class="ptsub">Run ${run.id} · ${esc(run.kind)} · ${esc(run.build_path)} <code>${esc(String(run.build_sha256 || '').slice(0, 12))}</code> · profile ${esc(run.profile_version)} · finished ${ago(run.finished_at)}</p>
      ${strip ? `<div class="ptstrip">${strip}</div>` : ''}
      <h4>Measurements <span class="ptsub">(what the checks measured)</span></h4>
      ${F.measured.length ? `<ul class="ptl">${F.measured.map(f => findingRow(f, shots)).join('')}</ul>` : '<p class="ptsub">No check failed.</p>'}
      ${F.notRun.length ? `<details class="ptfold"><summary>${F.notRun.length} not run (not measured, so not passed)</summary><ul>${F.notRun.map(c => `<li><code>${esc(c.id)}</code> ${esc(STATUS_WORD[c.status])}${c.detail ? ': ' + esc(c.detail) : ''}</li>`).join('')}</ul></details>` : ''}
      <p class="ptsub">${F.passed} other check${F.passed === 1 ? '' : 's'} passed.</p>
      <h4>AI opinions <span class="ptsub">(opinion, not a measurement)</span></h4>
      ${aiHead}${F.ai.length ? `<ul class="ptl">${F.ai.map(f => findingRow(f, shots)).join('')}</ul>` : rv && rv.state === 'ok' ? '<p class="ptsub">No concerns.</p>' : ''}
      ${F.aiOk.length || F.aiUnsure.length ? `<details class="ptfold"><summary>${F.aiOk.length} looked fine · ${F.aiUnsure.length} could not tell</summary><ul>${[...F.aiOk, ...F.aiUnsure].map(f => `<li><code>${esc(f.fingerprint)}</code> ${esc(f.verdict === 'ok' ? 'fine' : 'could not tell')}: ${esc(f.note)}</li>`).join('')}</ul></details>` : ''}
      ${F.ignored.length ? `<details class="ptfold"><summary>Ignored before (${F.ignored.length})</summary><ul class="ptl">${F.ignored.map(f => findingRow(f, shots)).join('')}</ul></details>` : ''}
    </div>`
  }
  function compareCard(before, after) {
    const C = compare(before, after)
    if (!C.comparable) return ''
    const row = r => `<li class="ptc ${r.kind}"><code>${esc(r.id)}</code> ${esc(r.before)} → <b>${esc(r.after)}</b>${r.kind === 'regression' ? ' <span class="ptbadge bad">regression</span>' : r.kind === 'fixed' ? ' <span class="ptbadge good">fixed</span>' : ''}</li>`
    const moved = C.checks.filter(r => r.kind !== 'same'), same = C.checks.length - moved.length
    return `<div class="ptcard cmp"><b>Before ${esc(c7(before.commit_sha))} → after ${esc(c7(after.commit_sha))}</b>
      <ul class="ptl">${moved.map(row).join('') || '<li class="ptsub">No check changed.</li>'}</ul>
      ${C.ai.some(r => r.kind !== 'same') ? `<h4>AI opinions <span class="ptsub">(opinion)</span></h4><ul class="ptl">${C.ai.filter(r => r.kind !== 'same').map(row).join('')}</ul>` : ''}
      <p class="ptsub">${same} unchanged.</p></div>`
  }

  /* P5. What "Send fixes" would send now: the same rule as studio_playtest_send_fixes. history = every decision row of
     the game ({id, fingerprint, decision, run_id}); rounds = this playtest's fix rounds. A fingerprint counts when his
     NEWEST decision is Fix, made on the newest completed run of this playtest, and that decision row was not sent before. */
  function pendingFixes(runs, history, rounds) {
    const run = (runs || []).filter(r => r.status === 'completed').sort((a, b) => new Date(b.started_at) - new Date(a.started_at) || b.id - a.id)[0]
    if (!run) return []
    const sent = new Set((rounds || []).flatMap(r => (r.decision_ids || []).map(Number)))
    const newest = new Map()
    for (const d of history || []) if (d.id != null && (!newest.has(d.fingerprint) || Number(d.id) > Number(newest.get(d.fingerprint).id))) newest.set(d.fingerprint, d)
    return [...newest.values()].filter(d => d.decision === 'fix' && d.run_id === run.id && !sent.has(Number(d.id))).map(d => d.fingerprint).sort()
  }
  const PR_RE = /^https:\/\/github\.com\/spitz-math\/spitz-math\.github\.io\/pull\/[0-9]{1,6}$/
  /* Fix rounds card: what was sent, the draft PR and test copy, and the Send fixes button. Never a deploy button. */
  function fixesCard(ctx) {
    const rounds = ctx.rounds || [], runs = ctx.runs || [], task = ctx.task || {}
    if (!runs.some(r => r.status === 'completed')) return ''
    const pend = ctx.history ? pendingFixes(runs, ctx.history, rounds) : []
    const claude = task.turn === 'claude' || task.turn === 'claude_thread'
    const pr = [...rounds].reverse().find(r => r.pr_url && PR_RE.test(r.pr_url))
    const lines = rounds.map(r => `<li>Round ${r.round}: ${r.fingerprints.map(f => `<code>${esc(f)}</code>`).join(' ')}${r.pr_url ? '' : claude ? ' <span class="ptsub">(Claude is fixing)</span>' : ''}</li>`).join('')
    let act = ''
    if (rounds.length >= 2) act = '<p class="ptsub">Two fix rounds used. A new playtest starts fresh.</p>'
    else if (claude && pend.length) act = `<p class="ptsub">${pend.length} Fix waiting. Send fixes once Claude hands the playtest back.</p>`
    else if (pend.length) act = `<div class="row"><button class="ptb fix on" data-pt="sendfixes">Send fixes (${pend.length})</button><span class="ptsub">Round ${rounds.length + 1} of 2: ${pend.map(esc).join(', ')}</span></div>`
    if (!rounds.length && !act) return ''
    const deploy = pr ? `<p class="ptdeploy"><a href="${esc(pr.pr_url)}" target="_blank" rel="noopener">Draft PR ${esc(pr.pr_url.split('/').pop())}</a>${pr.test_copy ? ` · test copy <code>${esc(pr.test_copy)}</code>` : ''} · <b>Say push it to deploy</b></p>` : ''
    return `<div class="ptcard fixes"><b>Fixes</b>${lines ? `<ul class="ptl">${lines}</ul>` : ''}${deploy}${act}</div>`
  }

  /* ctx = {task, runs (newest first), decisions {fp: {decision, reason}}, shots {asset_id: {url, label}}} */
  function panel(ctx) {
    const runs = ctx.runs || [], latest = runs[0]
    const done = runs.filter(r => r.status === 'completed')
    let html = ''
    if (!latest || latest.status === 'running') html += progressCard(latest, ctx.task)
    if (latest && latest.status !== 'running' && latest.status !== 'completed') html += didNotRunCard(latest)
    const show = latest && latest.status === 'completed' ? latest : done[0]
    if (show) {
      const prev = done.find(r => r !== show && new Date(r.started_at) < new Date(show.started_at))
      if (show.kind === 'retest' && prev) html += compareCard(prev, show)
      html += fixesCard(ctx)
      html += resultsCard(show, ctx.decisions || {}, ctx.shots || {}, ctx.history || null)
    }
    const older = runs.filter(r => r !== latest && r !== show)
    if (older.length) html += `<details class="ptfold"><summary>Earlier runs (${older.length})</summary><ul>${older.map(r => `<li>Run ${r.id} · ${esc(r.kind)} · <code>${esc(c7(r.commit_sha))}</code> · ${esc(WORDS[outcomeOf(r)])} · ${ago(r.started_at)}</li>`).join('')}</ul></details>`
    return `<section class="pt" aria-label="Playtest">${html}</section>`
  }

  /* api = {decide(fp, decision, reason, runId), cancel(runId), post(body, toClaude), sendFixes(), refresh()} -> each returns {error?} */
  function bind(el, ctx, api) {
    const run = (ctx.runs || []).find(r => r.status === 'completed') || null
    const say = (box, msg, bad) => { box.hidden = false; box.innerHTML = `<span class="${bad ? 'err' : 'ok'}">${esc(msg)}</span>` }
    el.querySelectorAll('[data-pt]').forEach(b => b.onclick = async () => {
      const act = b.dataset.pt, fp = b.dataset.fp, li = b.closest('.ptf'), box = li ? li.querySelector('.ptbox') : null
      if (act === 'cancel') {
        b.disabled = true
        const r = await api.cancel(Number(b.dataset.run))
        if (r && r.error) { b.disabled = false; b.insertAdjacentHTML('afterend', `<span class="err"> ${esc(r.error.message || r.error)}</span>`); return }
        return api.refresh()
      }
      if (act === 'sendfixes') {
        b.disabled = true
        const r = await api.sendFixes()
        if (r && r.error) { b.disabled = false; b.insertAdjacentHTML('afterend', `<span class="err"> ${esc(r.error.message || r.error)}</span>`); return }
        return api.refresh()
      }
      if (act === 'retest') {
        b.disabled = true
        const r = await api.post(`Retest: run ${b.dataset.run} did not complete. Please run the playtest again on the same build.`, true)
        if (r && r.error) { b.disabled = false; b.insertAdjacentHTML('afterend', `<span class="err"> ${esc(r.error.message || r.error)}</span>`); return }
        return api.refresh()
      }
      // One action at a time per finding: every button of the finding stays locked until the page refreshes or it fails.
      if (li && li.dataset.busy) return
      const lock = on => { if (on) li.dataset.busy = '1'; else delete li.dataset.busy; li.querySelectorAll('button').forEach(x => { x.disabled = on }) }
      const fail = (msg, keep) => {   // keep = leave his words in the box; show the error under them
        lock(false)
        if (!keep) return say(box, msg, true)
        let er = box.querySelector('.pterr'); if (!er) { er = document.createElement('p'); er.className = 'pterr'; box.appendChild(er) }
        er.innerHTML = `<span class="err">${esc(msg)}</span>`
      }
      if (act === 'fix') {
        lock(true)
        const r = await api.decide(fp, 'fix', null, run && run.id)
        if (r && r.error) return fail(r.error.message || r.error)
        return api.refresh()
      }
      // Ignore (optional reason) and Discuss (his words go to Claude) open a small box under the finding
      box.hidden = false
      box.innerHTML = act === 'ignore'
        ? `<label class="ptlab">Why ignore it? (optional)<input class="ptin" maxlength="300"></label><button class="ptb" data-go="ignore">Ignore it</button>`
        : `<label class="ptlab">What do you want to ask or say?<textarea class="ptin" rows="2" maxlength="1500"></textarea></label><button class="ptb" data-go="discuss">Send to Claude</button>`
      const input = box.querySelector('.ptin'); input.focus()
      let saved = null   // Discuss: the decision is saved once; a retry after a failed hand-off only re-sends the message
      box.querySelector('[data-go]').onclick = async () => {
        if (li.dataset.busy) return
        const text = input.value.trim()
        if (act === 'discuss' && text.length < 3) { input.setAttribute('aria-invalid', 'true'); input.placeholder = 'Write a few words first.'; return }
        lock(true)
        if (saved === null || saved !== text) {
          const r = await api.decide(fp, act, text || null, run && run.id)
          if (r && r.error) return fail(r.error.message || r.error, true)
          saved = text
        }
        if (act === 'discuss') {
          const p = await api.post(`Discuss ${fp} (run ${run ? run.id : '?'}): ${text}`, true)
          if (p && p.error) return fail(`Saved, but it did not reach Claude: ${p.error.message || p.error}. Tap Send again.`, true)
        }
        return api.refresh()
      }
    })
  }

  // ---------- "Playtest a game" ----------
  /* The game is matched by Claude against tools/qa/apps.json (playbook step 1), so free text is fine here. */
  function newTaskArgs(game, focus, pr) {
    game = String(game || '').trim(); focus = String(focus || '').trim(); pr = String(pr || '').trim()
    if (game.length < 2 || game.length > 60) throw new Error('Name the game (2 to 60 characters).')
    if (pr && !/^\d{1,6}$/.test(pr)) throw new Error('PR number: digits only, or leave it empty for the live game.')
    const brief = [`Playtest ${game}.`, pr ? `Test PR ${pr} (its head commit), not the live game.` : 'Test the live game (origin/main).',
      focus ? `Kody's focus: ${focus}` : 'No focus given: review everything.',
      'Follow the "Playtest tasks" section of studio/playbook.md on main.'].join('\n')
    return { p_project: 'spitz-arcade', p_title: `Playtest: ${game}${pr ? ` (PR ${pr})` : ''}`.slice(0, 200), p_brief: brief.slice(0, 8000), p_turn: 'claude', p_job_type: 'playtest', p_refs: [] }
  }
  function newForm() {
    return `<form class="dbody" id="ptf"><p class="sub">Claude pins the exact build, plays it with the real checks, asks ChatGPT for an opinion on the screenshots, and posts the results here. Nothing is fixed or deployed without you.</p>
      <label class="field"><span>Game</span><input id="ptg" required maxlength="60" placeholder="Burger Blaster"></label>
      <label class="field"><span>Focus (optional)</span><input id="ptfo" maxlength="600" placeholder="the King fight feels unfair"></label>
      <label class="field"><span>PR number (optional; empty = the live game)</span><input id="ptpr" inputmode="numeric" maxlength="6"></label>
      <div class="row"><button class="btn primary" type="submit">Start playtest</button><span id="pts" role="status"></span></div></form>`
  }

  const api = { outcomeOf, counts, headline, findingsOf, compare, pendingFixes, panel, bind, newTaskArgs, newForm }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else root.SpitzPlaytest = api
})(typeof window !== 'undefined' ? window : globalThis)
