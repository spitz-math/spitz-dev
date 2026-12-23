'use strict'
const test=require('node:test'), A=require('node:assert/strict'), fs=require('node:fs'),vm=require('node:vm')
const M=require('../office/memory')
const at=n=>new Date(1700000000000+n*1000).toISOString()
const job=(id='t',n=4)=>({id,project:'studio',created_at:at(0),updated_at:at(n),title:'PR #490',status:'open',version:n+1,turn:'claude_thread',brief:'DO NOT COPY'})
const post=(seq,id='t')=>({seq,task_id:id,kind:'review',author:'claude_thread',created_at:at(seq),body:'DO NOT COPY',refs:['DO NOT COPY']})
const log=[1,2,3,4].map(n=>post(n))
const fact=(seq,summary,replaces=null)=>({task_id:'t',seq,summary,build:'A10',category:'decision',replaces})
const facts=[fact(3,'Use the new look',1),fact(1,'Old look'),{...fact(4,'Rendered on desktop'),category:'test'}]
const graph=M.assemble('studio',[job()],log,facts)
test('superseded decisions remain accessible and the current view hides them',()=>{
 A.deepEqual(M.search(graph,'','current').map(x=>x.seq),[3])
 A.equal(M.search(graph,'old')[0].replacedBy,3)
 A.equal(M.search(graph,'a10 #3')[0].fact.summary,'Use the new look')
 A.deepEqual(M.links(graph,graph.items.find(x=>x.seq===3)).map(x=>x.label),['Replaces','Task','Previous','Next'])
 A.equal(M.search(graph,'#490').length,1)
 A.equal(M.search(graph,'#49').length,0)
 A.equal(M.search(graph,'#01').length,0)
 A.equal(M.search(graph,'#1').length,1)
 A.equal(M.search(graph,'','test').length,1)
})
test('no raw content, title or arbitrary export fields',()=>{
 A.doesNotMatch(JSON.stringify(graph),/DO NOT COPY/)
 const file=M.pack(graph)
 A.doesNotMatch(JSON.stringify(file),/DO NOT COPY|PR #|author|who|refs|title/)
 A.equal(file.records.length,3)
 A.throws(()=>M.pack(M.assemble('studio',[job()],log)))
})
test('reject gaps, duplicate, conflicts, invalid replacements and foreign sources',()=>{
 for(const j of [log.slice(1),log.slice(0,3),log.concat(post(4)),[post(1,'z')],log.toReversed()])
  A.throws(()=>M.assemble('studio',[job()],j))
 for(const f of [[...facts,facts[1]],[fact(1,'x',1)],[fact(2,'x',1)],facts.concat(fact(2,'invalid',1)),[fact(5,'x')],[{...fact(2,'x'),task_id:'other'}]])
  A.throws(()=>M.assemble('studio',[job()],log,f))
 A.throws(()=>M.assemble('other',[job()],log))
 A.throws(()=>M.assemble('studio',[job(),job()],log))
})
test('exclude common secret markers, links, emails, bidi controls, multiline and student identifiers',()=>{
 for(const s of ['student ID 003','a@example.invalid','password=secret','https://example.invalid','Bearer abc','a\nb','x\u202ey','ghp_0123456789abcd']){
  A.throws(()=>M.assemble('studio',[job()],log,[fact(1,s)]))
  A.equal(M.assemble('studio',[{...job(),title:s}],log).items.at(-1).title,'Task t')
 }
})
function fake(options={}){
 const tasks=Array.from({length:211},(_,n)=>job('id'+n,n?3:508))
 const messages=tasks.flatMap(t=>Array.from({length:t.version-1},(_,i)=>post(i+1,t.id)))
 const calls=[]
 let reads=0,auth=0
 return {calls,auth:{getUser:async()=>({data:{user:{id:++auth>1&&options.switch?'b':'a'}}})},from(table){
  let rows=table==='studio_tasks'?tasks:table==='studio_messages'?messages:options.notes||[]
  return {select(c,o){A.equal(o.count,'exact');A.doesNotMatch(c,/\*|brief|body|refs/);calls.push(table);return this},
   order(){return this},eq(k,v){rows=rows.filter(x=>x[k]===v);return this},in(k,ids){rows=rows.filter(x=>ids.includes(x[k]));return this},
   async range(a,b){
    if(table==='studio_tasks'&&a===0&&++reads===2&&options.change)rows=[{...rows[0],version:600},...rows.slice(1)]
    if(table===options.fail)return {error:'no access'}
    if(options.empty&&table==='studio_messages')return {data:[],count:12}
    return {data:structuredClone(rows.slice(a,Math.min(a+77,b+1))),count:rows.length}
   }}
 }}
}
test('backfill beyond 200 tasks and 500 posts with capped server pages, exact title and post matching',async()=>{
 const db=fake(),g=await M.load(db,'a','studio')
 A.equal(g.items.length,211+508+210*3)
 A.equal(M.search(g,'#490').length,212)
 A.equal(M.search(g,'#490 claude_thread','review').length,1)
 A.ok(db.calls.length>16)
})
test('account switch, revocation, page gaps, changed task and cancellation fail closed',async()=>{
 for(const opts of [{switch:true},{change:true},{empty:true},{fail:'studio_messages'},{fail:'studio_tasks'}])
  await A.rejects(M.load(fake(opts),'a','studio'))
 await A.rejects(M.load(fake(),'a','studio',x=>x,()=>false))
 const d=await M.load(fake({fail:'studio_memory_v1'}),'a','studio')
 A.equal(d.reviewed,false);A.throws(()=>M.pack(d))
})
test('real dialog, filter, graph, stale response rejection, expiration and close',()=>{
 const events={},els={},sent=[],timer=[]
 const el=id=>els[id]??={id,addEventListener(k,f){events[k]=f},focus(){},value:'',innerHTML:''}
 const window={parent:{postMessage:d=>sent.push(d)},SpitzMemory:M,addEventListener:el('').addEventListener}
 const ctx={window,document:{addEventListener:window.addEventListener},location:{origin:'https://studio.invalid'},setTimeout:fn=>timer.push(fn),clearTimeout(){}}
 vm.runInNewContext(fs.readFileSync(require.resolve('../office/vault.js'),'utf8'),ctx)
 const v=ctx.SpitzVault({$:el,e:s=>String(s).replaceAll('<','&lt;'),btn:()=>'',info:t=>t,atTime:String,role:String,pop:()=>el('pop').open=true,
  projects:()=>['studio'],title:String,current:()=>'studio',account:()=>'a',revision:()=>9,available:()=>true,source:()=>null})
 const click=v=>events.click({target:{closest:()=>({dataset:{v}})}})
 v.open();el('vaultKey').value='studio';el('vaultFilter').value='all';click('load')
 const send=(extra={},origin=ctx.location.origin)=>events.message({origin,source:window.parent,data:{type:'one-memory',job:sent.at(-1).job,user:'a',rev:9,data:graph,...extra}})
 send({rev:2});send({user:'b'});send({},'https://other.invalid');send({job:-1})
 A.equal(el('vaultContent').innerHTML,'')
 send();A.match(el('vaultRows').innerHTML,/Old look/)
 el('vaultFilter').value='current';events.change({target:el('vaultFilter')})
 A.doesNotMatch(el('vaultRows').innerHTML,/Old look/)
 click('pick-0');A.match(el('vaultRows').innerHTML,/Replaces/)
 click('link-0');A.match(el('vaultRows').innerHTML,/Replaced by #3/)
 const detail=el('vaultRows').innerHTML
 A.match(el('vaultStatus').textContent,/As of/)
 timer.at(-1)()
 A.equal(el('vaultRows').innerHTML,detail);A.ok(el('vaultContent').innerHTML)
 A.match(el('vaultStatus').textContent,/reload/i)
 click('load');send({data:{project:'studio',items:[],reviewed:true}})
 A.match(el('vaultStatus').textContent,/No visible project/);A.equal(el('vaultContent').innerHTML,'')
 const before=sent.length
 events.keydown({target:el('vaultKey'),key:'Enter',isComposing:true,preventDefault(){}})
 A.equal(sent.length,before)
 events.keydown({target:el('vaultKey'),key:'Enter',preventDefault(){}})
 A.equal(sent.length,before+1);A.equal(sent.at(-1).type,'one-memory-read')
 send({data:M.assemble('studio',[job()],log)})
 A.match(el('vaultStatus').textContent,/summaries unavailable/)
 A.doesNotMatch(el('vaultContent').innerHTML,/data-v="(export|markdown)"/)

 click('load');events.close();send();A.equal(el('vaultContent').innerHTML,'')
})
const others=Array.from({length:199},(_,i)=>({...job('other'+i),project:'arcade'}))
const recent=[...others,job()],shifted=[{...job('arrival'),project:'arcade'},...others]
test('a new unrelated task can displace the oldest record on a full board only',()=>{
 const diff=(a,b)=>M.changed(a,b,'studio')
 A.equal(diff(recent,shifted),false)
 A.equal(diff(recent,others),true)
 A.equal(diff(recent,null),true)
 A.equal(diff(null,recent),true)
 A.equal(diff(recent,[...others,{...job(),project:'arcade'}]),true)
 A.equal(diff([job(),...others],shifted),true)
 A.equal(diff(recent,[...others,job('t',5)]),true)
 A.equal(diff(shifted,recent),true)
 A.equal(diff(recent,[...others,shifted[0]]),true)
 A.equal(diff(recent,[job(),...others]),false)
 for(const n of [1,2,10,99]){
  const arrivals=Array.from({length:n},(_,i)=>({...job('new'+i),project:'arcade'}))
  A.equal(diff(recent,[...arrivals,...others.slice(0,200-n)]),false)
  A.equal(diff(recent,[...arrivals.slice(1),...others.slice(0,200-n)]),true)
 }
})
test('host bridge requires the current signed-in frame and drops a late result after sign-out',async()=>{
 const listeners={},out=[],elements={},origin='https://example.invalid',button={}
 const doc={body:{append(){}},createElement(tag){
   const el={style:{},append(){},setAttribute(){},showModal(){this.open=true},close(){this.open=false},remove(){},
    contentWindow:{postMessage(m,to){A.equal(to,origin);out.push(m)}}}
   elements[tag]=el;return el
  },addEventListener(){}}
 const ctx={SpitzMemory:M,location:{origin,protocol:'https:'},document:doc,window:{addEventListener:(k,f)=>listeners[k]=f},setTimeout(){},clearTimeout(){}}
 vm.runInNewContext(fs.readFileSync(require.resolve('../office-02.js'),'utf8'),ctx)
 let read=0,finish
 const sync=ctx.attachStudio(button,'a',()=>{},null,()=>{},async()=>null,async (project,live)=>{
  read++;A.equal(project,'studio');A.ok(live())
  return new Promise(done=>finish=done)
 })
 sync(recent);button.onclick()
 const event=(data,overrides={})=>listeners.message({source:elements.iframe.contentWindow,origin,data,...overrides})
 const tick=()=>new Promise(r=>setImmediate(r))
 event({type:'one-ready'});await tick()
 const request=()=>({type:'one-memory-read',job:42,project:'studio',rev:out.at(-1).rev})
 event(request(),{origin:'https://wrong.invalid'});event(request(),{source:{}});event({...request(),rev:0})
 A.equal(read,0)
 event(request());sync(shifted);await tick();finish(graph);await tick()
 A.equal(out.at(-1).type,'one-memory');A.equal(out.at(-1).user,'a')
 sync([job()]);await tick();event(request());sync([job('t',5)]);finish(graph);await tick()
 A.equal(out.filter(v=>v.type==='one-memory').length,1)
 event(request());sync.dispose();finish(graph);await tick()
 A.equal(read,3);A.equal(out.filter(v=>v.type==='one-memory').length,1)
})
test('Markdown exports literal reviewed text and navigable decision links only',()=>{
 const md=M.markdown(M.assemble('studio',[job()],log,[...facts.slice(0,2),fact(4,'[[payload]] <tag>')]))
 A.match(md,/\n    \[\[payload\]\] <tag>\n/)
 A.match(md,/Replaced by \[\[#Record 2\]\]/)
 A.match(md,/Replaces \[\[#Record 3\]\]/)
 A.doesNotMatch(md,/DO NOT COPY|PR #490/)
})
function desk(extra={}){
 const events={},sent=[],els={};let forgot=0
 function el(id){return els[id]??={id,innerHTML:'',value:'',dataset:{},setAttribute(){},focus(){},contains(){return false},querySelector(){return null},addEventListener(){},showModal(){this.open=true},close(){this.open=false}}}
 const bind=(k,f)=>(events[k]??=[]).push(f)
 const ctx={location:{origin:'https://studio.invalid',protocol:'https:'},parent:{postMessage:o=>sent.push(o)},
  studioScene:()=>({projects:Array.from({length:14},(_,i)=>['Star '+i]),worlds:Array.from({length:21},(_,i)=>[0,0,'Planet '+i,1]),forget(){forgot++}}),matchMedia:()=>({matches:true}),requestAnimationFrame(){},setTimeout(){},clearTimeout(){},
  addEventListener:bind,document:{getElementById:id=>['cards','digestBody','vault','vaultContent'].includes(id)&&!Object.values(els).some(x=>x.innerHTML.includes('id="'+id+'"'))?null:el(id),
  body:{dataset:{},classList:{toggle(){}}},querySelector:()=>null,querySelectorAll:()=>[],activeElement:el('none'),addEventListener:bind}}
 Object.assign(ctx,extra);ctx.window=ctx
 vm.createContext(ctx)
 const html=fs.readFileSync(require.resolve('../studio-office-02.html'),'utf8')
 for(const m of html.matchAll(/<script src="(office\/[a-z]+\.js)"/g)){
  if(m[1]!=='office/scene.js')vm.runInContext(fs.readFileSync(require.resolve('../'+m[1]),'utf8'),ctx,{filename:m[1]})
 }
 A.equal(sent[0].type,'one-ready')
 const user='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
 const emit=async(k,v)=>{for(const f of events[k])await f(v)}
 const send=d=>emit('message',{data:{type:'one-board',rev:1,user,at:Date.now(),rows:[job()],...d},origin:ctx.location.origin,source:ctx.parent})
 const click=(key,value)=>emit('click',{target:{closest:q=>q==='[data-'+key+']'?{dataset:{[key]:value}}:null}})
 return {el,sent,send,click,ctx,forgotten:()=>forgot}
}
test('the Galaxy opens the vault, sanitize output and clear on lost board access',async()=>{
 const {el,sent,send,click}=desk()
 await send({});A.match(el('paper').innerHTML,/needs you/i);A.match(el('wall').innerHTML,/In the works/)
 await click('a','galaxy');A.match(el('paper').innerHTML,/data-a="vault"/)
 await click('a','vault');el('vaultKey').value='studio';el('vaultFilter').value='all';await click('v','load')
 A.equal(sent.at(-1).type,'one-memory-read')
 const bad='</b><img src=x>'
 const data=M.assemble('studio',[job()],log,[fact(1,bad)])
 await send({type:'one-memory',job:sent.at(-1).job,data})
 A.match(el('vaultRows').innerHTML,/&lt;img/);A.doesNotMatch(el('vaultRows').innerHTML,/<img/)
 const rows=el('vaultRows').innerHTML
 el('vaultFind').value='#1';el('vaultFilter').value='review'
 await click('v','pick-0')
 const record=el('vaultRows').innerHTML
 A.notEqual(record,rows)
 await send({rev:2,rows:[{...job('b'),project:'arcade'},job()]})
 await send({rev:3,rows:[job(),{...job('b',8),project:'arcade'}]})
 A.ok(el('pop').open);A.ok(el('vaultContent').innerHTML);A.equal(el('vaultRows').innerHTML,record)
 A.equal(el('vaultFind').value,'#1');A.equal(el('vaultFilter').value,'review')
 await send({rev:4,rows:recent})
 let removed=false
 el('vaultCenter').querySelector=q=>q==='[data-a^="original:"]'?{dataset:{a:'original:t'},remove(){removed=true}}:null
 await send({rev:5,rows:shifted})
 A.ok(el('vaultContent').innerHTML);A.equal(el('vaultRows').innerHTML,record)
 A.equal(el('vaultFind').value,'#1');A.equal(el('vaultFilter').value,'review')
 A.equal(removed,true)
 await send({rows:[job('t',5)],rev:6})
 A.equal(el('vaultContent').innerHTML,'')
 await send({rows:null,rev:7})
 A.equal(el('vaultContent').innerHTML,'');A.equal(el('pop').open,false)
})
test('source sequence is authoritative across overlapping transactions',()=>{
 const posts=log.map(m=>m.seq===3?{...m,created_at:new Date(Date.parse(log[1].created_at)-400).toISOString()}:m)
 const g=M.assemble('studio',[job()],posts,facts)
 A.equal(M.search(g,'','current')[0].seq,3)
 A.equal(M.links(g,M.search(g,'#2')[0]).find(t=>t.label==='Next').item.seq,3)
 A.throws(()=>M.assemble('studio',[job()],posts.slice(1)))
 A.throws(()=>M.assemble('studio',[job()],posts.map(x=>({...x,created_at:'invalid'}))))
})
test('bad reviewed layer retains all verified metadata without exposing partial decisions',async()=>{
 const good={...fact(1,'Earlier choice'),task_id:'id0',project:'studio'}
 const verified=await M.load(fake({notes:[good]}),'a','studio')
 A.equal(M.search(verified,'','current').length,1)
 for(const candidate of [[{...good,category:'build'},{...good,seq:2,replaces:1}],...['\u0085','\u202e','\u00a0','😀'.repeat(400),'secreté plan'].map(summary=>[good,{...good,seq:2,summary}])]){
  const g=await M.load(fake({notes:candidate}),'a','studio')
  A.equal(g.reviewed,false);A.equal(g.items.length,1349)
  A.ok(g.items.every(x=>!x.fact&&x.replacedBy==null));A.throws(()=>M.pack(g))
 }
})
test('sensitive markers rejected from titles, build IDs and summaries before export',()=>{
 for(const x of ['github_pat_'+'x'.repeat(24),'AKIA'+'Z'.repeat(16),'www.invalid.example','(555) 555-0100','Student Sample scored 90%']){
  A.throws(()=>M.assemble('studio',[job()],log,[fact(1,x)]))
  A.equal(M.assemble('studio',[{...job(),title:x}],log).items.at(-1).title,'Task t')
  if(/^(github_|AKIA)/.test(x))A.throws(()=>M.assemble('studio',[job()],log,[{...fact(1,'x'),build:x}]))
 }
 A.ok(M.assemble('studio',[job()],log,[fact(1,'😀'.repeat(300))]).reviewed)
})

test('archive and reader agree on invisible-only summaries',()=>{
 for(const s of ['\u0085',' \u0085\ufeff','\u3000\u0085\u00a0']){
  A.throws(()=>M.assemble('studio',[job()],log,[fact(1,s)]))
  const text=s+'Reviewed detail'+s
  A.equal(M.pack(M.assemble('studio',[job()],log,[fact(1,text)])).records[0].summary,text)
 }
})
test('names that cannot be read leave the public names on the planets',async()=>{
 const {el,send,click,ctx}=desk()
 vm.runInContext('{const real=OneModel.games;OneModel.games=rows=>{if(rows.length)throw Error("bad title");return real(rows)}}',ctx)
 await send({rows:[{...job(),title:'Moon Base Pinball v2 \u2022 tuning'}]});await click('a','galaxy')
 A.match(el('paper').innerHTML,/Planet 12/);A.doesNotMatch(el('paper').innerHTML,/Moon Base/)
})
test('a desk changed in another tab still drops board text when the board or a row is lost',async()=>{
 const later=(q,result)=>(queueMicrotask(()=>q.onsuccess?.()),Object.assign(q,{result}))
 const db={transaction(){const tx={objectStore:()=>({get:()=>later({}),put(){}})};setImmediate(()=>tx.oncomplete?.());return tx}}
 const pinball={...job(),turn:'spitz',title:'Moon Base Pinball v2 \u2022 tuning'}
 const rook={...job('r'),turn:'spitz',title:'Rook & Ruin v4 \u2022 tests'}
 for(const rows of [null,[],[rook]])for(const locked of [true,false]){
  let tab
  const {el,send,click,forgotten}=desk({indexedDB:{open:()=>later({},db)},BroadcastChannel:class{constructor(){tab=this}postMessage(){}}})
  await send({rows:[pinball]});await click('a','galaxy');await click('a','game:12')
  A.match(el('paper').innerHTML,/Moon Base Pinball/)
  if(locked)tab.onmessage({data:{key:'board:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',rev:99}})
  await send({rev:2,rows})
  A.doesNotMatch(el('paper').innerHTML+el('cards').innerHTML+el('scope').textContent,/Moon Base/)
  A.match(el('paper').innerHTML,/<h2>Planet 12<\/h2>/)
  if(!rows)A.ok(forgotten()>0)
 }
})
