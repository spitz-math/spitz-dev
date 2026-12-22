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
      if(list[0].seq !== 1) omitted++
      let pending = null
      for (const m of list) {
        const at = stamp(m.created_at)
        if (roles.has(m.author)) posts.push({id:t.id, seq:m.seq, who:m.author, at})
        if (m.kind === 'note' && m.set_turn === null && m.set_status === null) continue
        const transfer = roles.has(m.author) && roles.has(m.set_turn) && m.author !== m.set_turn
        if (transfer && pending && m.author === pending.set_turn && m.set_turn === pending.author &&
            ['review','report','answer'].includes(m.kind) && [null,'done'].includes(m.set_status)) {
          returns.push({id:t.id, from:pending.author, who:m.author, ask:pending.seq, reply:m.seq,
            sent:stamp(pending.created_at), at, kind:m.kind})
          pending = null
        } else {
          // A returned review can ask for fixes. The next report starts its own round.
          pending = transfer && ['report','question','request'].includes(m.kind) &&
            m.set_status === null ? m : null
        }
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
