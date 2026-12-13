// In-browser stand-in for the Supabase client used by Animation Studio's cloud saves (tests only).
// It follows the rules of studio/sprite-drop/supabase/migrations/20261213200000_animation_projects.sql
// in spitz-arcade closely enough to drive the editor: owner rows, draft versions, permanent revisions,
// base-revision conflicts, review requests and Kody-only decisions on the newest revision.
window.fakeAnimBackend = function ({ assets = {}, files = {}, human = true, agent = 'spitz' } = {}) {
  const T = { studio_assets: Object.values(assets), studio_anim_projects: [], studio_anim_revisions: [], studio_anim_approvals: [] }
  const calls = []
  const hex = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('')
  const docSha = d => hex(new TextEncoder().encode(JSON.stringify(d)))
  const now = () => new Date().toISOString()
  const err = m => ({ data: null, error: { message: m } })
  const clone = x => JSON.parse(JSON.stringify(x))
  function query(rows) {
    let r = rows.slice(), single = false
    const q = {
      select: () => q,
      eq: (k, v) => { r = r.filter(x => x[k] === v); return q }, neq: (k, v) => { r = r.filter(x => x[k] !== v); return q },
      in: (k, vs) => { r = r.filter(x => vs.includes(x[k])); return q }, is: (k, v) => { r = r.filter(x => (x[k] ?? null) === v); return q },
      not: (k, _, v) => { r = r.filter(x => (x[k] ?? null) !== v); return q },
      order: (k, o = {}) => { r.sort((a, b) => (a[k] > b[k] ? 1 : a[k] < b[k] ? -1 : 0) * (o.ascending === false ? -1 : 1)); return q },
      limit: n => { r = r.slice(0, n); return q }, maybeSingle: () => { single = true; return q },
      then: (ok, no) => Promise.resolve(clone({ data: single ? (r[0] || null) : r, error: null })).then(ok, no)
    }
    return q
  }
  async function writeRev(p, doc, summary, restoredFrom) {
    p.head_rev += 1
    const row = { id: T.studio_anim_revisions.length + 1, project_id: p.id, rev: p.head_rev, doc: clone(doc), doc_sha256: await docSha(doc),
      summary, restored_from: restoredFrom ?? null, by_agent: agent, at: now() }
    T.studio_anim_revisions.push(row)
    Object.assign(p, { draft: null, draft_version: p.draft_version + 1, draft_by: agent, draft_at: row.at, updated_at: row.at,
      status: 'draft', review_rev: null, review_note: null, review_by: null, review_at: null })
    return { rev: row.rev, doc_sha256: row.doc_sha256, draft_version: p.draft_version }
  }
  const proj = id => T.studio_anim_projects.find(x => x.id === id)
  const checkDoc = (d, sha) => d && d.kind === 'spitz.animation' && d.version === 2 && d.sha256 === sha && Array.isArray(d.sequences) && d.sequences.length && Array.isArray(d.cells)
  const RPC = {
    async studio_anim_create({ p_asset_id, p_character, p_name, p_doc, p_summary }) {
      const a = T.studio_assets.find(x => x.id === p_asset_id); if (!a) return err('No such asset.')
      if (!/^[a-z][a-z0-9_]{0,39}$/.test(p_character) || !/^[a-z][a-z0-9_]{0,39}$/.test(p_name)) return err('Bad name.')
      if (T.studio_anim_projects.some(x => x.character === p_character && x.name === p_name)) return err(`There is already an animation called ${p_character} · ${p_name}.`)
      if (!checkDoc(p_doc, a.sha256)) return err('This document is for a different sheet.')
      const p = { id: 'proj-' + (T.studio_anim_projects.length + 1), asset_id: a.id, source_sha256: a.sha256, character: p_character, name: p_name,
        status: 'draft', head_rev: 0, approved_rev: null, draft: null, draft_version: 0, created_at: now(), updated_at: now() }
      T.studio_anim_projects.push(p)
      const r = await writeRev(p, p_doc, p_summary)
      return { data: { project_id: p.id, ...r }, error: null }
    },
    async studio_anim_autosave({ p_project_id, p_doc, p_draft_version }) {
      const p = proj(p_project_id); if (!p) return err('No such animation.')
      if (!checkDoc(p_doc, p.source_sha256)) return err('This document is for a different sheet.')
      if (p_draft_version !== p.draft_version) return { data: { conflict: true, draft_version: p.draft_version, draft_by: p.draft_by }, error: null }
      Object.assign(p, { draft: clone(p_doc), draft_version: p.draft_version + 1, draft_by: agent, draft_at: now(), updated_at: now() })
      return { data: { draft_version: p.draft_version }, error: null }
    },
    async studio_anim_commit({ p_project_id, p_doc, p_base_rev, p_summary }) {
      const p = proj(p_project_id); if (!p) return err('No such animation.')
      if (p_base_rev !== p.head_rev) return { data: { conflict: true, head_rev: p.head_rev }, error: null }
      if (!checkDoc(p_doc, p.source_sha256)) return err('This document is for a different sheet.')
      const head = T.studio_anim_revisions.find(x => x.project_id === p.id && x.rev === p.head_rev)
      if (head && head.doc_sha256 === await docSha(p_doc)) { p.draft = null; p.draft_version++; return { data: { unchanged: true, rev: p.head_rev, doc_sha256: head.doc_sha256, draft_version: p.draft_version }, error: null } }
      return { data: await writeRev(p, p_doc, p_summary), error: null }
    },
    async studio_anim_restore({ p_project_id, p_rev, p_base_rev }) {
      const p = proj(p_project_id); if (!p) return err('No such animation.')
      if (p_base_rev !== p.head_rev) return { data: { conflict: true, head_rev: p.head_rev }, error: null }
      const old = T.studio_anim_revisions.find(x => x.project_id === p.id && x.rev === p_rev); if (!old) return err('No such revision.')
      return { data: await writeRev(p, old.doc, `Restored revision ${p_rev}`, p_rev), error: null }
    },
    async studio_anim_request_review({ p_project_id, p_rev, p_note }) {
      const p = proj(p_project_id); if (!p) return err('No such animation.')
      if (p_rev !== p.head_rev) return err('Only the newest revision can be sent for review.')
      Object.assign(p, { status: 'in_review', review_rev: p_rev, review_note: p_note, review_by: agent, review_at: now(), updated_at: now() })
      return { data: { project_id: p.id, rev: p_rev }, error: null }
    },
    async studio_anim_decide({ p_project_id, p_rev, p_doc_sha256, p_verdict, p_note, p_method, p_device }) {
      if (!human) return err('Only Kody, signed in to spitz.dev, can decide.')
      const p = proj(p_project_id); if (!p) return err('No such animation.')
      if (p.status !== 'in_review' || p_rev !== p.head_rev) return err('Only the revision waiting for review can be decided.')
      const head = T.studio_anim_revisions.find(x => x.project_id === p.id && x.rev === p.head_rev)
      if (head.doc_sha256 !== p_doc_sha256) return err('That is not the stored revision.')
      if (p_verdict === 'changes' && !(p_note || '').trim()) return err('Say what to change.')
      T.studio_anim_approvals.push({ id: T.studio_anim_approvals.length + 1, project_id: p.id, rev: p_rev, doc_sha256: p_doc_sha256, verdict: p_verdict, note: p_note, method: p_method, device: p_device, at: now() })
      Object.assign(p, { status: p_verdict, approved_rev: p_verdict === 'approved' ? p_rev : p.approved_rev, updated_at: now() })
      return { data: { project_id: p.id, rev: p_rev, verdict: p_verdict }, error: null }
    }
  }
  // Board tasks (P6 Make art): recorded only
  RPC.studio_create_task = async a => { (T.tasks ||= []).push(a); return { data: { duplicate: false, task: { id: 'task-' + T.tasks.length + '-0000-0000', turn: a.p_turn, title: a.p_title } }, error: null } }
  return {
    T, calls,
    // a second editor (another device or agent) saving behind this one's back
    async elsewhere(fn, args) { const was = agent; agent = 'claude'; try { return await RPC[fn](args) } finally { agent = was } },
    rpc: async (fn, args) => { calls.push([fn, clone(args)]); return RPC[fn] ? RPC[fn](clone(args)) : err('No function ' + fn) },
    from: t => T[t] ? query(T[t]) : query([]),
    storage: { from: () => ({
      download: async path => ({ data: files[path] || null, error: files[path] ? null : { message: 'not found' } }),
      createSignedUrls: async paths => ({ data: paths.map(x => ({ signedUrl: files[x] ? URL.createObjectURL(files[x]) : '' })) })
    }) }
  }
}
