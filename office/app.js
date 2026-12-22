(function(){
'use strict'
const R=SpitzRoutes,M=OneModel,$=id=>document.getElementById(id),canvas=$('art'),scene=studioScene(canvas)
const notes=scene.projects
const e=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const btn=(a,t,cl='')=>`<button type="button" class="${cl}" data-a="${e(a)}">${e(t)}</button>`
const row=(a,t,sub='',on=false)=>`<button type="button" data-a="${e(a)}" class="entry ${on?'pick':''}"><span>${e(t)}${sub?`<small>${e(sub)}</small>`:''}</span><b>›</b></button>`
const link=(url,t)=>`<a target="_blank" rel="noopener noreferrer" href="${e(url)}">${e(t)} ↗</a>`
const heading=(k,v)=>`<div class="eyebrow">${e(k)}</div><h2>${e(v)}</h2>`
const info=t=>`<p>${e(t)}</p>`,sep='<div class="line"></div>',pill=t=>`<span class="sticker">${e(t)}</span>`
const opt=(x,t,v)=>`<option value="${e(x)}" ${String(x)===String(v)?'selected':''}>${e(t)}</option>`
const field=(label,name,value='',max=150,need=false)=>`<label>${e(label)}<input name="${name}" value="${e(value)}" maxlength="${max}" ${need?'required':''}></label>`
const select=(label,name,pairs,v)=>`<label>${e(label)}<select name="${name}">${pairs.map(([a,b])=>opt(a,b,v)).join('')}</select></label>`
const starSelect=i=>select('Memory star','node',notes.map((n,i)=>[i,n[0]]),i)
const form=(name,body,action)=>`<form data-kind="${name}">${body}<button type="submit" class="gold full">${action}</button></form>`
const stamp=`<svg viewBox="0 0 56 62" class="stamp" aria-hidden="true"><path fill="#215453" stroke="#f4b35d" stroke-width="4" stroke-dasharray="3 3" d="M2 2h52v58H2z"/><path d="M10 35L12 13l11 8h10l11-8 2 22-7 8H17z" fill="#ffac52"/><path d="M16 32l12 6 12-6-3 11H19z" fill="#ffe5ac"/><path stroke="#342138" stroke-width="2" fill="none" d="M16 29q3-5 7 0m10 0q3-5 7 0M25 33h6l-3 3z"/><path fill="#fff2ce" stroke="#b0673d" d="M9 40h38v14H9zM9 40l19 9 19-9"/></svg>`
const pages={office:'The Office',galaxy:'Memory Galaxy',now:'Now',void:'The Void',projects:'Projects'}
const role=x=>(R.allowed(x)?R.destinations[x]:null)||({spitz:'Spitz',claude:'Claude worker',openai_worker:'ChatGPT worker'})[x]||(x?'Unknown role':'Unassigned')
const embedded=window.parent!==window && location.protocol==='https:'
let sceneData={},s,db,user,channel,external=[],source='Private desk',mode='office',section='home',current='spitz-studio',node=11,filter='All',taskId='',idea='',memo,clock=0,hover='',paused=matchMedia('(prefers-reduced-motion: reduce)').matches,play=null,last=0,dirty=true,saving=false,stale=false,timer,ready=false
let activity=null, pending=false, lastReturn='', seenFeed=false
let hours=8,focusProject=''
let digestFeed=null
// Compare the escaped source, since reading innerHTML normalizes quotes and entities.
const rendered=new WeakMap()
function updateHTML(el,html){
 if(rendered.get(el)===html)return
 el.innerHTML=html
 rendered.set(el,html)
}
let unavailable=embedded,partial=false,rev=0,loading,boardTime=0,arrivals=[]
const starFor=id=>s.info[id]?.i??({'spitz-arcade':5,'spitz-studio':6,checkpoint:9,locker:0}[id]??3)
const labelFor=id=>id==='spitz-arcade'?'Spitz Arcade':id
const key=()=>'board:'+user
const title=p=>s.info[p]?.title||labelFor(p)
const tasks=()=>[...external,...Object.values(s.assignments)].filter(t=>t.status!=='done')
const projectKeys=()=>[...new Set([...Object.keys(s.info),...external.map(t=>t.project)])]
 .filter(k=>k!=='arcade'||!external.some(t=>t.project==='spitz-arcade')||tasks().some(t=>t.project===k)||s.projects[k]?.build||s.projects[k]?.chatgpt_chat||s.projects[k]?.claude_thread||s.notes.some(n=>n.project===k))
const pick=()=>tasks().find(x=>x.id===taskId)
const decisions=()=>tasks().filter(x=>x.turn==='spitz'||!x.turn)
const findIdea=()=>s.ideas.find(x=>x.id===idea)
const projList=()=>Object.keys(s.info).map(id=>[id,title(id)])
const tag=t=>!t.turn?'Pick an owner':R.route(s,t).state
const message=t=>{
 if($('pop').open){$('formError').textContent=t;return}
 clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4300)
}
function pop(name,html){
 $('toast').hidden=true;$('popTitle').textContent=name;$('content').innerHTML=html+'<p id="formError" role="alert"></p>';if(!$('pop').open)$('pop').showModal()
 if($('content').querySelector('[data-thread],[data-receipt-status]')){
  $('pop').scrollTop=0
  $('pop').querySelector('[data-a="close"]').focus({preventScroll:true})
 }
}
function close(){if($('pop').open)$('pop').close()}
function explain(){pop('One studio',`<p>Start in the Void. File an idea as a task, choose a destination, then see it at a desk and in Now. Open the Galaxy for its history. A task assigned to Spitz brings the cat to the desk.</p>
<p>Catch up groups recent posts by task. Your current decisions and blockers stay visible even when they are older. Use the project filter to focus on one queue. No read marks are saved.</p>
<p>Star Mail pairs recorded transfers and replies on the same task. Open a task timeline for the sequence, or search Galaxy for a task ID and a reply like #12. A read confirms access. It does not confirm that a chat started.</p>
<p>Connections open saved links only. A local reservation lasts until you release it. At 30 minutes it is flagged for inspection. Never assume that a stalled writer stopped.</p>
<p>Local notes stay in this browser profile. Board activity is read only and expires. Do not enter credentials or student information. A checksum can verify a copy, never the sender or permission to release.</p>${btn('backup','Export private desk')}`)}
function openDB(){
 return new Promise((ok,bad)=>{
 const req=indexedDB.open('spitz-one-v1',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('registry')
 req.onerror=req.onblocked=()=>bad(Error('Local storage unavailable'))
 req.onsuccess=()=>ok(req.result)
 })
}
async function start(){
 if(ready)return
 s=M.initial()
 try{
  db=await openDB()
  s=await new Promise((ok,no)=>{
   const tx=db.transaction('registry','readwrite'),store=tx.objectStore('registry'),q=store.get(key())
   let a
   q.onsuccess=()=>{a=q.result||s;if(!q.result)store.put(s,key())}
   tx.oncomplete=()=>ok(a);tx.onabort=()=>no(tx.error)
  })
  $('storage').textContent='Saved on this device · Private workspace'
 }catch{db=null;$('storage').textContent='Temporary session · Export before closing'}
 if(db&&window.BroadcastChannel){
   channel=new BroadcastChannel('studio-one')
   channel.onmessage=ev=>{if(ev.data?.key===key()&&ev.data.rev>s.rev){stale=true;vault.invalidate();close();$('storage').textContent='Changed in another tab. Reload before editing.';document.querySelectorAll('a').forEach(a=>a.removeAttribute('href'));message('Reload to see the other tab’s changes.')}}
 }
 ready=true;render();requestAnimationFrame(tick)
}
async function commit(fn){
 if(saving||stale)throw Error('Wait for the previous save or reload this desk.')
 saving=true
 try{
   if(db)s=await R.transact(db,key(),s.rev,fn)
   else{const x=JSON.parse(JSON.stringify(s));fn(x);x.rev++;s=x}
   channel?.postMessage({key:key(),rev:s.rev})
 }finally{saving=false}
}
function incoming(){
 const list=arrivals.map(id=>external.find(t=>t.id===id&&t.status!=='done')).filter(Boolean)
 if(!list.length)return ''
 return '<div class="recent"><strong>New at the desks</strong>'+list.map(t=>row('open:'+t.id,t.title,title(t.project)+' · '+role(t.turn)+' · v'+t.version)).join('')+'</div>'
}
const atTime=ms=>new Date(ms).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'})
const elapsed=ms=>{
 const v=Math.floor(ms/1000)
 return v<60?v+'s':v<3600?Math.floor(v/60)+'m '+v%60+'s':Math.floor(v/3600)+'h '+Math.floor(v%3600/60)+'m'
}
const taskById=id=>external.find(t=>t.id===id)
const returns=()=>activity?.returns||[]
const done=()=>external.filter(t=>t.status==='done')
const eventName=x=>({
 read:'Board read',started:'Worker started',heartbeat:Date.now()-x.at>45000?'Heartbeat stale':'Worker heartbeat',
 ok:'Worker finished',error:'Worker error',stalled:'Worker stalled',skipped:'Worker skipped',
 accepted:'Wake accepted · start unknown',pending:'Wake pending',failed:'Wake failed'
})[x.state]
const eventLine=x=>role(x.who)+' · '+eventName(x)+' · '+atTime(x.at)
const receiptsFor=id=>returns().filter(r=>r.id===id)
const mailLabel=r=>r.source==='brief'?'First review':r.source==='exchange'?'Review exchange':role(r.who)+' '+r.kind
function mailRow(r){
 const t=taskById(r.id)
 const start=r.source==='brief'?'Brief':'#'+r.ask
 return row('receipt:'+r.id+':'+r.reply,t.title,title(t.project)+' · '+start+' → #'+r.reply+' · '+mailLabel(r)+' · '+elapsed(r.at-r.sent))
}
const assignment=t=>t.status==='done'?'Done':(t.status==='blocked'?'Blocked · ':'')+(t.turn?role(t.turn):'Needs an owner')
const counted=(n,word)=>n+' '+word+(n===1?'':'s')
const windowName=()=>hours===168?'7 days':hours+' hours'
function activityLimit(){
 return pending?'Checking recent posts…':!activity?.readable?'Post history unavailable.':
  activity.limited||partial?'Only loaded records are shown. Some history may be missing.':''
}
function catchButton(){
 const digest=M.catchUp(external,activity,boardTime,hours)
 const summary=pending?'Checking recent posts…':!activity?.readable?'Post history unavailable':
  counted(digest.updated,'task')+' with posts · '+counted(digest.returns,'return')+
  (partial||activity.limited?' · Partial':'')
 return '<div class="catch-link">'+row('catch','Catch up · Last '+windowName(),summary)+'</div>'
}
function catchPanel(){
 return '<div class="row"><h2>Catch up</h2>'+btn('office','‹ Office')+'</div>'+
  '<div class="period" role="group" aria-label="Recent posts">'+[8,24,168].map(h=>
   '<button data-a="hours:'+h+'" aria-pressed="'+(hours===h)+'">'+(h===168?'7 days':h+' hours')+'</button>').join('')+'</div>'+
  '<select id="digestMenu" aria-label="Project" name="digestProject"></select>'+
  '<div id="digestStatus" role="status"></div><div id="digestBody"></div>'+
  sep+btn('sync','Refresh board','full')+btn('mail','Star Mail','full')+btn('office','Back to Office','full')
}
function updateCatch(){
 const projects=[...new Set(external.map(t=>t.project))].sort((a,b)=>title(a).localeCompare(title(b)))
 const missing=focusProject&&!projects.includes(focusProject)
 const options=[['','All projects'],...projects.map(k=>[k,title(k)])]
 if(missing)options.push([focusProject,'Project unavailable'])
 updateHTML($('digestMenu'),options.map(([k,l])=>opt(k,l,focusProject)).join(''))
 const {groups,updated,returns:total}=M.catchUp(external,digestFeed,boardTime,hours,focusProject)
 const card=({task:t,last,replies})=>{
  const detail=last?'#'+last.seq+' · '+role(last.who)+' · '+atTime(last.at):''
  return '<button class="entry digest" data-a="thread:'+e(t.id)+'"><span>'+
   '<small>'+e(title(t.project))+' · v'+t.version+'</small>'+e(t.title)+
   '<span class="owner">'+(t.status==='open'&&t.turn?'With ':'')+e(assignment(t))+'</span>'+
   (detail?'<small>'+e(detail)+(replies?' · '+counted(replies,'return'):'')+'</small>':'')+
   '</span><b aria-hidden="true">›</b></button>'
 }
 const group=(label,list)=>list.length?'<section class="report"><h3>'+label+' · '+list.length+'</h3><div class="list">'+list.map(card).join('')+'</div></section>':''
 const summary=pending?'Checking recent posts…':!digestFeed?'Post history unavailable.':
  counted(updated,'task')+' with posts · '+counted(total,'return')
 updateHTML($('digestStatus'),missing?info('This project is outside the current board view.'):
  '<strong>'+summary+'</strong>'+(digestFeed?.limited||partial?info('Only loaded records are shown. Some history may be missing.'):''))
 updateHTML($('digestBody'),group('For you or unassigned · Now',groups.attention)+
  group('Blocked · Now',groups.blocked)+group('Other recent posts',groups.recent))
}
function threadBody(t,seq){
 const posts=activity?.posts.filter(x=>x.id===t.id)||[]
 const replies=new Map(receiptsFor(t.id).map(r=>[r.reply,r]))
 const events=activity?.events.filter(x=>x.id===t.id)||[]
 const notice=activityLimit()
 return heading(title(t.project),t.title)+pill(assignment(t)+' · v'+t.version)+
  (t.status==='open'?events.map(x=>info(eventLine(x))).join('')+
   (R.allowed(t.turn)?info('Pickup unconfirmed. A board read shows access only.'):''):'')+
  btn('original:'+t.id,'Open original task','full')+
  sep+'<h3>Posts · Newest first</h3>'+
  (notice?info(notice):'')+
  '<div class="list timeline">'+(posts.map(p=>{
   const r=replies.get(p.seq)
   const label='#'+p.seq+' · '+role(p.who)
   if(!r)return '<div class="post"'+(seq===p.seq?' tabindex="-1" aria-current="true"':'')+'>'+e(label)+'<small class="sub">'+e(atTime(p.at))+'</small></div>'
   return row('receipt:'+t.id+':'+p.seq,label+' · '+(r.ask?'Reply to #'+r.ask:'First review'),atTime(p.at)+' · '+elapsed(r.at-r.sent))
  }).join('')||(!notice?info('No posts in the loaded history.'):''))
  +'</div>'
}
function showThread(id,seq){
 const t=taskById(id)
 if(!t)return message('This task is no longer available.')
 const html=threadBody(t,seq)
 pop('Task timeline','<div data-thread="'+e(id)+'" data-seq="'+(seq||0)+'" data-version="'+t.version+'">'+html+'</div>')
 rendered.set($('content').querySelector('[data-thread]'),html)
 const post=$('content').querySelector('.post[aria-current]')
 if(post){
  post.focus({preventScroll:true})
  post.scrollIntoView({block:'center'})
 }
}
// Follow only consecutive confirmed exchanges on this task. A later read
// belongs to the current assignment and must not be backdated to this receipt.
function receiptStatus(t,r){
 if(t.status==='done')return info('Task complete · v'+t.version)
 if(t.status==='blocked')return info('Task blocked · v'+t.version)
 if(t.version!==r.reply+1){
  const next=receiptsFor(t.id).find(x=>x.ask===r.reply+1&&x.from===r.from&&x.who===r.who&&x.sent>=r.at)
  return next?btn('receipt:'+t.id+':'+next.reply,'Next exchange · #'+next.ask+' → #'+next.reply,'full'):
    info('Earlier exchange · current version '+t.version)
 }
 if(t.turn!==r.from)return info('Check the current assignment on the original task.')
 const events=activity.events.filter(x=>x.id===t.id&&x.who===t.turn&&x.at>=r.at)
 const lines=events.map(x=>info(eventLine(x))).join('')
 return info('Current assignment · '+role(t.turn)+' · v'+t.version)+lines+
  (R.allowed(t.turn)?info('Pickup unconfirmed. A board read shows access only.'):
    !lines&&t.turn!=='spitz'?info('No current pickup confirmed.'):'')
}
function showReceipt(id,seq){
 const t=taskById(id),r=receiptsFor(id).find(r=>r.reply===seq)
 if(!r||!t)return message('That return has changed. Open Star Mail again.')
 const brief=r.source==='brief',exchange=r.source==='exchange'
 const start=brief?'Brief created by '+role(r.from):'#'+r.ask+' · '+role(r.from)+' → '+role(r.who)
 const timing=brief?' to first review':exchange?' between reviews':' round trip'
 pop(brief||exchange?mailLabel(r):'Returned '+r.kind,heading(title(t.project),t.title)+
  info(start+' · '+atTime(r.sent))+
  info('#'+r.reply+' · '+role(r.who)+' → '+role(r.from)+' · '+atTime(r.at))+
  pill(elapsed(r.at-r.sent)+timing)+info('Time between board entries. No release approval is implied.')+
  '<div data-receipt-status>'+receiptStatus(t,r)+'</div>'+
  btn('original:'+id,'Open original task','solid full')+btn('thread:'+id,'Task timeline','full')+btn('project:'+t.project,'Open project','full'))
 const original=$('content').querySelector('[data-a^="original:"]')
 original.dataset.reply=seq
 original.dataset.version=t.version
}
function recent(who){
 const post=activity?.posts.find(p=>p.who===who)
 const event=activity?.events.find(p=>p.who===who)
 const last=event&&(!post||event.at>post.at)?event:post
 return last?(last.state?eventName(last):'Last post')+' · '+atTime(last.at):
   pending?'Checking activity…':'No recent activity confirmed'
}
function mail(){
 const ev=activity?.events||[]
 return stamp+heading('Recent board activity','Star Mail')+
  info(pending&&!activity?'Checking recent activity…':!activity?.readable?'Message history unavailable.':activity.limited?'Recent records only. Incomplete threads may be missing.':'Recent transfers with a matching reply.')+
  (returns().slice(0,5).map(mailRow).join('')||(!pending&&activity?.readable?info('No matching returns in this window.'):' '))+
  (returns().length>5?btn('star:11','All '+returns().length+' returns in Galaxy','full'):'')+
  sep+heading('Access and worker status','Pickups')+
  (ev.map(x=>row('open:'+x.id,taskById(x.id).title,eventLine(x))).join('')||
   info(pending?'Checking…':activity?.health?'No current pickup confirmed.':'Worker status unavailable.'))+
  info('Board reads and worker signals are shown separately. ChatGPT automation start times are available in its private run history.')+
  btn('sync','Refresh board','full')+btn('office','Back to Office','full')
}
function desk(){
 if(unavailable)return stamp+heading('Connection lost','Board unavailable')+info('Assignments and decisions are unknown. Local work is still accessible.')+btn('sync','Refresh board','solid full')+btn('now','View local work','full')
 const n=decisions().length
 if(section==='mail')return mail()
 if(section==='catch')return catchPanel()
 return stamp+heading('Desk report','Welcome, Spitz')+info(n?`${n} ${n===1?'decision needs':'decisions need'} you. The cat has your mail.`:partial?'More assignments may exist outside this view.':'Your decision inbox is clear. Pick a desk or start with an idea.')+
 catchButton()+incoming()+row('decisions','Decisions · '+n,n?'Open your inbox':partial?'Only loaded tasks are counted':'Nothing waiting')+
 `<div class="list">${['chatgpt_chat','claude_thread'].map(r=>row(r==='chatgpt_chat'?'gpt':'claude',role(r),tasks().filter(t=>t.turn===r).length+' assigned · '+recent(r))).join('')}</div>`+
 (['openai_worker','claude'].some(w=>tasks().some(t=>t.turn===w))?row('filter:Workers','Workers · '+tasks().filter(t=>['claude','openai_worker'].includes(t.turn)).length,'Inspect reads and worker signals'):'')+
 row('filter:Blocked','Blocked · '+tasks().filter(t=>t.status==='blocked').length,'Inspect work waiting on a fix')+
 sep+btn('galaxy','✦  Explore Memory Galaxy','solid full')+btn('vault','Spitz Memory · Project history','full')+btn('mail','Star Mail · '+(pending?'Checking…':activity?.readable?returns().length+' returns':'History unavailable'),'full')
}
function archiveList(){
 const q=$('search')?.value.toLowerCase().trim()||''
 const test=M.memoryQuery(q)
 const entries=s.notes.map((a,j)=>({...a,id:'saved:'+j}))
 const matched=entries.filter(a=>q?test([a.title,a.body,notes[a.i][0],title(a.project)],[],true):a.i===node)
 const groups=projectKeys().filter(k=>q?test([title(k),k]):starFor(k)===node)
 const fields=t=>[title(t.project),t.title,t.project,t.id]
 const match=t=>q?test([...fields(t),assignment(t)],[],true):starFor(t.project)===node
 const hits=tasks().filter(match)
 const history=returns().filter(r=>q?test([...fields(taskById(r.id)),role(r.from),role(r.who),mailLabel(r)],[r.ask,r.reply]):
   node===11||match(taskById(r.id)))
 // A numbered post may have no matching return. Show its author and time
 // without inventing a pair or duplicating either side of a receipt.
 const posts=[]
 if(/(?:^|\s)#\d+(?:\s|$)/.test(q)&&activity?.readable){
  const paired=new Set(history.flatMap(r=>[r.id+':'+r.ask,r.id+':'+r.reply]))
  for(const p of activity.posts){
   const t=taskById(p.id)
   if(!paired.has(p.id+':'+p.seq)&&test([...fields(t),role(p.who)],[p.seq]))
    posts.push(row('thread:'+p.id+':'+p.seq,t.title,title(t.project)+' · Post #'+p.seq+' · '+role(p.who)+' · '+atTime(p.at)))
  }
 }
 const closed=done().filter(match)
 const count=matched.length+groups.length+hits.length+history.length+closed.length+posts.length
 $('results').textContent=count+(count===1?' match':' matches')+(q?' across all stars':' on this star')+
   (activityLimit()?' · '+activityLimit():'')
 $('cards').innerHTML=history.map(mailRow).join('')+posts.join('')+
 closed.map(t=>row('original:'+t.id,t.title,title(t.project)+' · Done · v'+t.version)).join('')+
 hits.map(t=>row('open:'+t.id,t.title,title(t.project)+' · '+role(t.turn)+' · '+tag(t))).join('')+groups.map(k=>row('project:'+k,title(k),'Project · '+tasks().filter(t=>t.project===k).length+' open')).join('')+
 matched.map(a=>row(a.id,a.title,(a.project?title(a.project)+' · ':'')+notes[a.i][0])).join('')||info('No matching memories.')
}
const vault=SpitzVault({$,e,btn,pop,info,atTime,role,projects:()=>projectKeys(),title,
 current:()=>current,account:()=>user,revision:()=>rev,available:()=>ready&&!unavailable&&!stale,
 source:id=>taskById(id)})
function galaxy(){
 const item=memo?.[0],content=memo?.[1]
 return heading('Galaxy · '+notes[node][0],item||'Studio memory')+(item?info(content)+`<small>${e(memo[2])}</small>`+btn('inspire','Start an idea from this','solid full')+btn('star:'+node,'Back to this star','full'):
 `<label>Search all memories<input id="search" type="search" maxlength="160" autocomplete="off" placeholder="Project, task ID, Claude, #12…" aria-describedby="results"></label>`+btn('vault','Spitz Memory · Project history','solid full')+starSelect(node)+btn('note','＋ Save memory','full')+'<small class="sub" role="status" id="results"></small><div class="list" id="cards"></div>')
}
function voidPanel(){
 let i=findIdea()
 if(i)return heading('Idea · '+notes[i.i][0],i.title)+info('Create a local assignment. The idea will also become a memory.')+form('promote',select('Project','project',[...projList(),['','New project…']],i.project||'')+'<div id="newtitle">'+field('New project name','name','',60)+'</div>'+select('Destination','turn',[['spitz','Spitz · decide'],['chatgpt_chat','ChatGPT · draft'],['claude_thread','Claude · build']],'spitz'),'Create assignment')+btn('void','Back to ideas','full')
 return heading('Idea vault','Into the Void')+form('idea',field('What should we try?','title','',150,true)+starSelect(node),'Save idea')+sep+`<div class="row"><strong>Ideas · ${s.ideas.length}</strong></div><div class="list">`+(s.ideas.map(a=>row('idea:'+a.id,a.title,notes[a.i][0])).join('')||info('Your next idea gets its own star.'))+'</div>'
}
function filtered(){
 return tasks().filter(t=>filter==='All'||filter==='spitz'&&!t.turn||filter==='Workers'&&['claude','openai_worker'].includes(t.turn)||filter==='Blocked'&&t.status==='blocked'||filter==='Recovery'&&['Hold','Stalled','Blocked','Locked','Unlinked','Incomplete'].includes(tag(t))||t.turn===filter)
}
function queue(){
 const shown=filtered()
 if(!shown.some(t=>t.id===taskId))taskId=shown[0]?.id||''
 return `<div class="dark"><div class="rail">${[['All','All'],['spitz','Decisions'],['chatgpt_chat','ChatGPT'],['claude_thread','Claude'],['Workers','Workers'],['Blocked','Blocked'],['Recovery','Recovery']].map(([k,l])=>`<button data-a="filter:${k}" aria-pressed="${filter===k}">${l}</button>`).join('')}</div><div class="list">`+
 (shown.map(t=>row('task:'+t.id,t.title,`${title(t.project)} · ${role(t.turn)} · ${tag(t)} · ${t.remote?'Board':'Local'}`,taskId===t.id)).join('')||
 info(filter==='spitz'?'No outstanding decisions.':filter==='Recovery'?'No holds to inspect.':'No open assignments in this view.'))+
 `</div>${btn('sync','Refresh board','section')}${btn('void','Visit the Void','section')}</div>`
}
function projectList(){
 return `<div class="dark"><div class="row"><h3>Project directory</h3>${btn('new','＋ Project')}</div><div class="list">`+
 projectKeys().map(k=>row('project:'+k,title(k),`${s.projects[k]?.owner||'Unassigned'} · ${tasks().filter(t=>t.project===k).length} open · ${s.projects[k]?.chatgpt_chat||s.projects[k]?.claude_thread?'Link saved':'Links missing'}`,current===k)).join('')+'</div></div>'
}
function projectPanel(){
 const p=s.projects[current],i=starFor(current)
 return heading(current,title(current))+(p?info(p.context)+`<div class="mono">OWNER · ${e(p.owner)}<br>BUILD · ${e(p.build||'Unrecorded')}</div>`+info(p.next||'Choose the next action.'):'')+
 btn('edit',p?'Edit project and links':'Register project','solid full')+
 (p?`<div class="actions section">${['chatgpt_chat','claude_thread'].filter(r=>p[r]).map(r=>link(R.thread(p[r],r),role(r))).join('')}</div>`+btn('brief','＋ Assignment idea','full')+btn('star:'+i,'View related memories','full'):'')+
 sep+`<strong>Assignments</strong><div class="list">`+
 (tasks().filter(t=>t.project===current).map(t=>row('open:'+t.id,t.title,role(t.turn)+' · '+tag(t))).join('')||info('No open tasks.'))+'</div>'+
 (external.some(t=>t.project===current)?sep+'<strong>Board history</strong>'+
 returns().filter(r=>taskById(r.id).project===current).map(mailRow).join('')+
 done().filter(t=>t.project===current).map(t=>row('original:'+t.id,t.title,'Done · v'+t.version)).join(''):'')+leasePanel(current)
}
function leasePanel(id){
 const l=s.leases[id]
 return l?sep+pill('Local reservation')+info(l.ref+' · '+(Date.now()-l.at>=1800000?'Check for stalled work.':'Delivery unconfirmed.'))+btn('release:'+id,'Inspect reservation','full'):''
}
function taskPanel(){
 const t=pick()
 if(!t)return stamp+heading('Desk report',filter==='spitz'?'You’re all caught up':'No task selected')+info('Create an assignment from an idea or inspect a project record.')+btn('projects','Project directory','solid full')
 const p=s.projects[t.project],v=R.route(s,t),url=v.link||(v.state==='Reserved'?p[t.turn]:'')
 return heading(title(t.project)+' · v'+t.version,t.title)+pill(tag(t))+info(t.turn?v.reason:'Pick an owner on the original task.')+
 (t.remote?btn('board','Open original task','solid full')+
  btn('thread:'+t.id,'Task timeline','full')+
  (activity?.events.filter(x=>x.id===t.id).map(x=>info(eventLine(x))).join('')||info(pending?'Checking activity…':!activity?.health?'Status unavailable.':'Current pickup unconfirmed.'))+
  receiptsFor(t.id).map(mailRow).join(''):'')+
 (!t.remote&&t.turn==='spitz'?form('answer',field('Record your decision','answer','',420,true),'File in Galaxy'):'')+
 (v.state==='Ready'&&!t.remote?btn('reserve','Reserve locally','solid full'):'')+
 (url?link(R.thread(url,t.turn),'Open '+role(t.turn)):'')+
 (p?.build&&p.context&&p.next&&p.owner!=='Unassigned'&&R.allowed(t.turn)?btn('packet','Prepare handoff','full'):'')+
 (v.state==='Reserved'&&!t.remote?btn('review','Record review','full'):'')+
 btn('project:'+t.project,'Project and links','full')+btn('star:'+starFor(t.project),'View in Galaxy','full')+leasePanel(t.project)+
 (t.remote?info('Read-only board row. Confirm details on the original task.'):info('This assignment stays on your device.'))
}
function render(refresh=false){
 if(!ready)return
 dirty=true
 const open=tasks(),weight=k=>Number(starFor(k)===node)*4+Number(open.some(t=>t.project===k))*2+Number(external.some(t=>t.project===k))
 const keys=projectKeys().sort((a,b)=>weight(b)-weight(a))
 const stars=notes.map(()=>0)
 for(const n of s.notes)stars[n.i]++
 for(const t of external)stars[starFor(t.project)]++
 stars[11]+=returns().length
 sceneData={stars,archiveSize:done().length+returns().length,counts:{mail:returns().length,claude:open.filter(t=>t.turn==='claude_thread').length,gpt:open.filter(t=>t.turn==='chatgpt_chat').length,decisions:decisions().length},
   planets:keys.map(id=>({id,node:starFor(id),name:title(id),open:open.filter(t=>t.project===id).length}))}
 $('tabs').innerHTML=Object.keys(pages).map(k=>`<button data-a="${k}" aria-pressed="${mode===k}">${k==='office'?'Office':k==='galaxy'?'Galaxy':pages[k]}${k==='now'&&decisions().length?' · '+decisions().length:''}</button>`).join('')
 $('scope').textContent=source+(partial?' · Latest 200 only':'')+' / '+(mode==='galaxy'?done().length+returns().length+s.notes.length+' memories':mode==='void'?s.ideas.length+' ideas':tasks().length+(unavailable?' local assignments':' open assignments'))
 $('title').textContent=pages[mode]
 const visual=['office','galaxy','void'].includes(mode)
 $('visual').hidden=!visual;$('tools').hidden=!visual;$('table').hidden=visual
 $('tools').innerHTML=(mode==='office'?[['star:12','Art room'],['gpt','ChatGPT'],['claude','Claude'],['decisions','Spitz'],['pet','Pet the cat'],['mail','Star Mail']]:mode==='galaxy'?[['star:5','Arcade'],['star:9','Checkpoint'],['star:6','Studio'],['star:3','Games'],['star:11','Handoffs']]:[['focus','New idea'],['projects','Projects']]).map(([a,t])=>btn(a,t)).join('')
 $('caption').textContent=mode==='office'?'Desks show assignments · Presence unknown':mode==='void'?'Choose a star to open an idea':''
 $('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',paused?'Resume animation':'Pause animation')
 $('table').innerHTML=mode==='projects'?projectList():mode==='now'?queue():''
 if(!(refresh&&mode==='office'&&section==='catch'&&!unavailable&&$('digestBody'))){
  $('paper').innerHTML=mode==='office'?desk():mode==='projects'?projectPanel():mode==='now'?taskPanel():mode==='galaxy'?galaxy():voidPanel()
  $('paper').scrollTop=0
 }
 if($('digestBody'))updateCatch()
 if($('cards'))archiveList()
 const proj=document.querySelector('[data-kind="promote"] [name="project"]')
 if(proj)$('newtitle').hidden=!!proj.value
}
function tick(ts){
 const dt=last?Math.min(.1,(ts-last)/1000):0
 if(dirty||!paused&&ts-last>=40){
  last=ts;dirty=false
  if(!paused)clock+=dt
  if(!$('visual').hidden){
   const o={...sceneData,wait:sceneData.counts?.decisions||0,hover,pause:paused,node,saved:s.notes.length,count:s.ideas.length}
   if(play&&mode==='office'){
    const f=(clock-play.start)/2.3
    if(f>=1)play=null
    else {o.step=play.back?1:0;o.seq=play.seq;o.progress=f}
   }
   scene.draw(mode,clock,o)
  }
 }
 requestAnimationFrame(tick)
}

function go(view){close();mode=view;section='home';play=null;hover='';memo=null;idea='';render()}
function addForm(p='',defaultTitle=''){
 pop('Catch an idea',form('quick',field('Idea','title',defaultTitle.slice(0,150),150,true)+starSelect(p?s.info[p].i:node)+select('Project','project',[['','Decide later'],...Object.keys(s.info).map(k=>[k,title(k)])],p),'Save to Void'))
}
function settings(fresh){
 const p=fresh?M.base(''):s.projects[current]||M.base('')
 pop(fresh?'New project':'Project settings',form(fresh?'new':'edit',(fresh?field('Project key · letters, digits, dash','id','',64,true):'')+field('Name','name',fresh?'':title(current),60,true)+starSelect(fresh?3:starFor(current))+select('Code owner','owner',['Unassigned','ChatGPT','Claude'].map(x=>[x,x]),p.owner)+field('Build or commit','build',p.build)+field('Context','context',p.context,600)+field('Next action','next',p.next,600)+field('ChatGPT conversation URL','chatgpt_chat',p.chatgpt_chat,260)+field('Claude conversation URL','claude_thread',p.claude_thread,260)+info('Only save confirmed private conversation links. Linking does not send a message or wake a chat.'),'Save project'))
}
async function handle(a){
 if(!a||!ready)return
 if(stale)throw Error('Reload this desk before continuing.')
 const [k,v,j]=a.split(':')
 if(Object.hasOwn(pages,k)){filter='All';return go(k)}
 const t=pick()
 if(k==='vault')return vault.open()
 if(k==='close')return close()
 if(k==='receipt')return showReceipt(v,Number(j))
 if(k==='thread')return showThread(v,Number(j))
 if(k==='original'&&taskById(v))return window.parent.postMessage({type:'one-open',id:v,version:taskById(v).version,rev},location.origin)
 if(k==='sync'&&!pending){window.parent.postMessage({type:'one-refresh',rev},location.origin);return}

 if(k==='help')return explain()
 if(k==='quick'||k==='brief'||k==='inspire')return addForm(k==='brief'?current:'',k==='inspire'?memo[0]:'')
 if(k==='note')return pop('Save a memory',form('memory',field('Title','title','',150,true)+field('Memory','body','',600,true)+starSelect(node),'Save memory'))
 if(k==='new'||k==='edit')return settings(k==='new')
 if(k==='backup'){
  const data=JSON.stringify(s),pin=await R.sha(data)
  const blob=new Blob([JSON.stringify({schema:'spitz-one-1',sha256:pin,data:s},null,2)],{type:'application/json'})
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Spitz-local-desk-'+s.rev+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);close();message('Export includes your private links. Keep it private.');return
 }
 if(k==='radio'){
  if($('music').paused){await $('music').play();$('sound').textContent='♫ Radio on'}
  else{$('music').pause();$('sound').textContent='♫ Radio off'}
  return
 }
 if(k==='motion'){paused=!paused;dirty=true;$('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',paused?'Resume animation':'Pause animation');return}
 if(k==='pet'&&(unavailable||partial&&!decisions().length))return message('Decision status is unavailable.')
 if(k==='pet'){scene.pet(clock);dirty=true;if(decisions().length)return handle('decisions');return message('All clear. The cat is off duty.')}
 if(k==='hours'&&[8,24,168].includes(+v)){
  hours=+v;render()
  $('paper').querySelector('[data-a="hours:'+hours+'"]').focus({preventScroll:true})
  return
 }
 if(k==='mail'||k==='catch'){
  if(k==='catch')focusProject=''
  section=k;render()
  if(matchMedia('(max-width:830px)').matches)$('paper').scrollIntoView({block:'start'})
  return
 }
 if(k==='star'){node=Number(v);go('galaxy')}
 if(k==='saved'){
  const rec=s.notes[+v]
  node=rec.i;memo=[rec.title,rec.body,'Local memory · '+new Date(rec.time).toLocaleDateString()];return render()
 }
 if(k==='focus')return document.querySelector('[data-kind="idea"] input')?.focus()
 if(k==='idea'){idea=/^\d+$/.test(v)?s.ideas[+v]?.id:v;render()}
 if(k==='open'||k==='task'){taskId=v;if(k==='open'){filter='All';go('now')}else render()}
 if(k==='project'){current=v;node=starFor(v);go('projects')}
 if(k==='filter'||k==='gpt'||k==='claude'||k==='decisions'){
  filter=({gpt:'chatgpt_chat',claude:'claude_thread',decisions:'spitz'})[k]||v;taskId='';go('now')
 }
 if(k==='board'&&embedded&&!unavailable&&t?.remote)window.parent.postMessage({type:'one-open',id:t.id,version:t.version,rev},location.origin)
 if(k==='reserve'&&t&&!t.remote){await commit(x=>R.reserve(x,t));render()}
 if(k==='release'){
  const l=s.leases[v]
  if(l&&confirm('Only release once you have verified that no writer is active. Release this reservation?')){
    await commit(x=>R.resolve(x,{id:l.id,version:Number(l.ref.split('@')[1]),turn:l.turn,project:v},'release'));render()
  }
 }
 if(k==='review'&&t&&!t.remote)return pop('Record a local review',form('review',select('Verdict','verdict',[['question','Ask Spitz'],['revise','Revise'],['clear','Clear · file locally']],'question')+field('Evidence SHA-256','digest','',64,true)+field('Finding and limitations','finding','',420,true)+info('A revision changes the local destination and waits for a different build. No approval, chat delivery or board write.'),'Save review'))
 if(k==='packet'){
   const raw=R.packet(s,t),pin=await R.sha(raw)
   if(t.id!==pick()?.id||t.version!==pick()?.version)return
   pop('Private context',`<p>Keep the checksum separately. Paste the returned copy here to compare it with the saved project.</p><label>Handoff<textarea id="raw" rows="8">${e(raw)}</textarea></label><label>SHA-256<input id="digest" value="${pin}"></label><div class="actions">${btn('copy','Copy context','gold')}${btn('verify','Verify copy')}</div>`)
 }
 if(k==='copy'){$('raw').select();await navigator.clipboard.writeText($('raw').value);message('Copied. No message sent.')}
 if(k==='verify'){await R.verify($('raw').value,$('digest').value,s,t);message('Exact match to this project, version and checksum.')}
 if(['star','idea','task','project','read','saved'].includes(k)&&matchMedia('(max-width:830px)').matches)$('paper').scrollIntoView({block:'start'})
}
async function submit(kind,d){
 let next,opened
 const i=Number(d.node),t=pick()
 if(kind==='memory'){
  await commit(x=>M.remember(x,'',d.title,d.body,i));node=i;go('galaxy');return
 }
 if(kind==='idea'||kind==='quick'){
  await commit(x=>{opened=M.add(x,d.title,i,d.project||'')})
  node=i;go('void');message('Idea saved. Select it to create an assignment.');return
 }
 if(kind==='promote'){
  await commit(x=>{next=M.promote(x,idea,d.project,d.turn,d.name)})
  taskId=next.id;filter='All';go('now');message('Added to Now and the Galaxy.');return
 }
 if(kind==='new'||kind==='edit'){
   const id=kind==='new'?d.id:current
   await commit(x=>{
    const p={owner:d.owner,build:d.build.trim(),next:d.next.trim(),context:d.context.trim(),chatgpt_chat:d.chatgpt_chat.trim(),claude_thread:d.claude_thread.trim()}
    if(kind==='new'||!Object.hasOwn(x.info,id))M.create(x,id,d.name.trim(),i,p)
    else{
     if(!d.name.trim()||!notes[i])throw Error('Check the name and memory star.')
     R.save(x,id,p);x.info[id]={title:d.name.trim(),i}
    }
   })
   current=id;go('projects');message('Local project saved.');return
 }
 if(kind==='answer'||kind==='review'){
   if(!t||t.remote)throw Error('Check the current assignment.')
   await commit(x=>kind==='answer'?M.decide(x,t,d.answer):M.fileReview(x,t,d.verdict,d.digest,d.finding))
   node=s.info[t.project].i;filter='All';go('now');message('Recorded in '+notes[node][0]+'.')
 }
}
function safe(fn){return async ev=>{try{await fn(ev)}catch(error){message(error.message||'Action could not be completed.')}}}
document.addEventListener('click',safe(ev=>{const b=ev.target.closest('[data-a]');if(b)return handle(b.dataset.a)}))
document.addEventListener('submit',safe(ev=>{ev.preventDefault();return submit(ev.target.dataset.kind,Object.fromEntries(new FormData(ev.target))) }))
document.addEventListener('input',ev=>{if(ev.target.id==='search')archiveList()})
document.addEventListener('change',ev=>{
 if(ev.target.name==='digestProject'){
  focusProject=ev.target.value;render()
  $('paper').querySelector('[name="digestProject"]')?.focus({preventScroll:true})
 }
 if(ev.target.name==='node'&&ev.target.closest('#paper')&&mode==='galaxy'){node=+ev.target.value;render()}
 if(ev.target.name==='project'&&ev.target.closest('[data-kind="promote"]'))$('newtitle').hidden=!!ev.target.value
})
function at(ev){const r=canvas.getBoundingClientRect();return scene.find((ev.clientX-r.left)*1440/r.width,(ev.clientY-r.top)*900/r.height)}
canvas.addEventListener('pointermove',ev=>{hover=at(ev)||'';canvas.style.cursor=hover?'pointer':'default';dirty=true})
canvas.addEventListener('pointerleave',()=>{hover='';dirty=true})
canvas.addEventListener('click',safe(ev=>handle(at(ev))))
// Only volatile, normalized rows enter the view. Local content remains account-scoped.
function receive(d){
 const old=pick(),before=external,prior=JSON.stringify([external,activity,pending]),was=unavailable
 rev=d.rev
 try{external=M.board(d.rows);unavailable=false}
 catch{external=[];unavailable=true}
 if(unavailable)vault.invalidate()
 else vault.sync(before,external)
 activity=unavailable?null:d.activity
 pending=!!d.pending
 digestFeed=unavailable?null:M.digestHistory(digestFeed,before,external,activity,pending)
 if(!pending&&activity?.readable){
  const r=returns()[0]
  if(r&&seenFeed&&r.at>lastReturn&&!paused&&mode==='office'&&['chatgpt_chat','claude_thread'].includes(r.who)&&['chatgpt_chat','claude_thread'].includes(r.from)){
   play={start:clock,seq:r.reply,back:r.who==='claude_thread'}
  }
  seenFeed=true;lastReturn=Math.max(lastReturn,r?.at||0)
 }
 if(unavailable){play=null;close()}
 const thread=$('content').querySelector('[data-thread]')
 if($('pop').open&&thread){
  const t=taskById(thread.dataset.thread)
  if(String(t?.version)!==thread.dataset.version){
   close();message('The task changed. Reopen it for the latest timeline.')
  }else if(!pending){
   const html=threadBody(t,Number(thread.dataset.seq))
   if(rendered.get(thread)!==html){
    const active=document.activeElement,top=$('pop').scrollTop
    updateHTML(thread,html)
    const target=active.matches('.post[aria-current]')?thread.querySelector('.post[aria-current]'):
     Array.from(thread.querySelectorAll('[data-a]')).find(el=>el.dataset.a===active.dataset.a)
    target?.focus({preventScroll:true})
    $('pop').scrollTop=top
   }
  }
 }
 const shown=$('content').querySelector('[data-reply][data-a^="original:"]')
 if($('pop').open&&shown){
  const id=shown.dataset.a.slice(9)
  const receipt=receiptsFor(id).find(x=>String(x.reply)===shown.dataset.reply)
  // A different task can clear enrichment until the next snapshot settles.
  if(String(taskById(id)?.version)!==shown.dataset.version||(!pending&&!receipt))close()
  else if(!pending){
   const status=$('content').querySelector('[data-receipt-status]')
   const html=receiptStatus(taskById(id),receipt)
   if(status&&status.innerHTML!==html)status.innerHTML=html
  }
 }
 if(!unavailable&&!was){
  const changed=external.filter(t=>t.status!=='done'&&(!before.some(a=>a.id===t.id)||before.some(a=>a.id===t.id&&t.version>a.version&&(a.turn!==t.turn||a.status!==t.status))))
  arrivals=[...new Set([...changed.map(t=>t.id),...arrivals])].filter(id=>external.some(t=>t.id===id&&t.status!=='done')).slice(0,3)
 }else arrivals=[]
 partial=external.length===200
 boardTime=d.at
 source=unavailable?'Board unavailable':'Board · '+new Date(boardTime).toLocaleTimeString()
 const warning=$('warning')
 warning.hidden=!unavailable&&!partial
 warning.textContent=unavailable?'Board unavailable. Only local items are shown.':partial?'Latest 200 records. Totals may be incomplete.':''
 if(d.view==='galaxy'||d.view==='office'){mode=d.view;if(mode==='galaxy')node=5}
 if(d.focus){
  const t=external.find(t=>t.id===d.focus)
  if(t&&t.status!=='done'){taskId=t.id;filter='All';mode='now'}
  else if(t){mode='projects';current=t.project}
 }
 if(!$('vault')&&old?.remote&&!external.some(t=>t.id===old.id&&t.version===old.version))close()
 if(stale){document.querySelectorAll('a').forEach(a=>a.removeAttribute('href'));return}
 if(was===unavailable&&prior===JSON.stringify([external,activity,pending])&&!d.view&&!d.focus&&mode!=='office'){
  $('scope').textContent=source+$('scope').textContent.slice($('scope').textContent.indexOf(' / '))
  return
 }
 const search=$('search'),q=search?.value,caret=search?.selectionStart,active=document.activeElement
 const fields=[...document.querySelectorAll('#paper form [name]')].map(el=>[el.name,el.value])
 const top=$('paper').scrollTop
 const refocus=$('paper').contains(active)&&!$('pop').open&&(active.dataset.a||active.name==='digestProject')
 const lists=[...document.querySelectorAll('.list')].map(el=>el.scrollTop)
 render(true)
 if(refocus&&!active.isConnected&&!d.focus&&!d.view){
  Array.from($('paper').querySelectorAll('[data-a],[name="digestProject"]')).find(el=>
    active.dataset.a?el.dataset.a===active.dataset.a:el.name==='digestProject')?.focus({preventScroll:true})
 }
 if(search&&$('search')){
  $('search').value=q;archiveList()
  if(active===search){$('search').focus({preventScroll:true});$('search').setSelectionRange(caret,caret)}
 }
 if(!d.focus&&old?.id===pick()?.id){
  for(const field of document.querySelectorAll('#paper form [name]')){
   const prev=fields.find(([name])=>name===field.name)
   if(prev){field.value=prev[1];if(active?.name===field.name)field.focus({preventScroll:true})}
  }
  document.querySelectorAll('.list').forEach((el,i)=>{el.scrollTop=lists[i]||0})
  $('paper').scrollTop=top
 }
}
if(embedded){
 window.addEventListener('message',safe(async ev=>{
  if(ev.source!==window.parent||ev.origin!==location.origin||ev.data?.type!=='one-board')return
  const d=ev.data
  if(!/^[a-f0-9-]{36}$/.test(d.user)||user&&user!==d.user||!Number.isSafeInteger(d.rev)||!Number.isFinite(d.at))return
  user=d.user
  await (loading??=start())
  if(d.rev<=rev)return
  receive(d)
 }))
 window.parent.postMessage({type:'one-ready'},location.origin)
}else{
 document.body.textContent='Open the Office from your signed-in Studio dashboard.'
}
})()
