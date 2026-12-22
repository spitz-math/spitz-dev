// Pure projection. Only assignment, sequence, role and time evidence crosses the frame boundary.
function studioActivity(tasks, messages, now, observed = Date.now()) {
  const roles = new Set(['chatgpt_chat','claude_thread','spitz','openai_worker','claude'])
  const stamp = s => typeof s === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(s) ? Date.parse(s) : NaN
  const valid = at => Number.isFinite(at) && at <= observed + 30000
  const byId = new Map(tasks.map(t => [t.id, []]))
  const readable = Array.isArray(messages)
  if (readable) for (const m of messages) byId.get(m?.task_id)?.push(m)
  const health = new Map()
  if (Array.isArray(now?.tasks)) for (const x of now.tasks) {
    if (byId.has(x?.id)) health.set(x.id, health.has(x.id) ? null : x)
  }
  const returns = [], posts = [], events = []
  let omitted = 0
  for (const t of tasks) {
    const list = byId.get(t.id).sort((a,b) => a.seq - b.seq)
    const last = list.at(-1)
    const consistent = last && last.seq === t.version - 1 && list.every((m,i) =>
      Number.isSafeInteger(m.seq) && m.seq > 0 && valid(stamp(m.created_at)) &&
      (!i || m.seq === list[i-1].seq + 1 && stamp(m.created_at) >= stamp(list[i-1].created_at)))
    if (consistent) {
      let uncertain = list[0].seq !== 1
      if (uncertain) omitted++
      const created = stamp(t.created_at)
      const directed = list.findLast(m => m.set_turn !== null)
      // While uncertain, the preceding row may be pending OR already consumed.
      // Emit nothing until both interpretations agree on the next start.
      let pending = null
      for (const m of list) {
        const at = stamp(m.created_at)
        if (roles.has(m.author)) posts.push({id:t.id, seq:m.seq, who:m.author, at})
        if (m.kind === 'note' && m.set_turn === null && m.set_status === null) continue
        const transfer = roles.has(m.author) && roles.has(m.set_turn) && m.author !== m.set_turn
        const review = m.kind === 'review'
        const reply = transfer && [null,'done'].includes(m.set_status)
        // Only inferred pairs need this extra check. Explicit requests stand on their own.
        const consistentTurn = m !== directed || t.status !== 'open' || t.turn === m.set_turn
        if (m.seq === 1 && review && transfer && m.author !== t.created_by) {
          // Creation is evidence of a start time, not a numbered message or an initial assignment.
          if (reply && consistentTurn && m.set_turn === t.created_by && valid(created) && created <= at) {
            returns.push({id:t.id, source:'brief', from:t.created_by, who:m.author, ask:null,
              reply:m.seq, sent:created, at, kind:m.kind})
          } else {
            omitted++
            // A missing clock prevents timing the brief, but a return to the
            // creator still ends that exchange. Other destinations are ambiguous.
            uncertain = m.set_turn !== t.created_by && m.set_status === null
            if (uncertain) pending = m
          }
          continue
        }
        const exchange = pending?.kind === 'review'
        const matches = reply && pending && m.author === pending.set_turn && m.set_turn === pending.author &&
          (exchange ? review && consistentTurn : ['review','report','answer'].includes(m.kind))
        if (!uncertain && matches) {
          returns.push({id:t.id, source:exchange?'exchange':'request', from:pending.author,
            who:m.author, ask:pending.seq, reply:m.seq, sent:stamp(pending.created_at), at, kind:m.kind})
          pending = null
          continue
        }
        // A leading report can itself be a reply. A report after a review
        // cannot, so the latter reliably starts a new submission.
        const open = transfer && m.set_status === null
        uncertain = uncertain && open && (review || m.kind === 'report') && (!pending || matches)
        pending = open && ['report','question','request','review'].includes(m.kind) ? m : null
      }
    } else if (t.version > 1) omitted++

    const x = health.get(t.id)
    if (!x || t.status !== 'open' || !roles.has(t.turn)) continue
    const after = stamp(t.updated_at)
    const event = (state, at) => events.push({id:t.id, who:t.turn, state, at})
    const arrived = at => valid(at) && valid(after) && at >= after
    // A read is a recorded access, never attribution to a specific chat or automation.
    const read = stamp(x.read?.[t.turn])
    if (arrived(read)) event('read',read)
    if (t.turn === 'openai_worker') {
      const r = x.run, start = stamp(r?.at)
      if (r?.version === t.version && arrived(start)) {
        const beat = stamp(r.heartbeat || r.at)
        if (r.status === 'started' && valid(beat) && beat >= start) event(r.heartbeat ? 'heartbeat' : 'started',beat)
        else if (['ok','error','stalled','skipped'].includes(r.status)) {
          const finish = stamp(r.finished)
          if (valid(finish) && finish >= start) event(r.status,finish)
        }
        continue
      }
    }
    const wake = t.turn === 'claude' ? x.wake : t.turn === 'openai_worker' ? x.gptwake : null
    const at = stamp(wake?.at)
    if (wake && wake.version === t.version && arrived(at) && !(arrived(read) && read >= at)) {
      if (wake.waiting) event('pending',at)
      else if (Number.isInteger(wake.code)) event(wake.code >= 200 && wake.code < 300 ? 'accepted' : 'failed',at)
    }
  }
  const recent = (a,b) => b.at - a.at || (b.seq || b.reply || 0) - (a.seq || a.reply || 0)
  return {readable, limited:!!omitted || messages?.length >= 500, health:Array.isArray(now?.tasks),
    returns:returns.sort(recent), posts:posts.sort(recent), events:events.sort(recent)}
}
if (typeof module !== 'undefined') module.exports = studioActivity
