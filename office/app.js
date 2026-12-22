(function(){
'use strict'
const R=SpitzRoutes,M=OneModel,K=SpitzRecall,$=id=>document.getElementById(id),canvas=$('art'),scene=studioScene(canvas)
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
const pages={office:'The Office',galaxy:'Memory Galaxy',now:'Now',void:'Void',projects:'Projects'}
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
// Reviewed summaries, questions for Spitz and review results. All of it is dropped when the board is lost.
const blank=()=>({facts:null,asks:new Map(),marks:null,ready:false})
let extra=blank(),factLimit=8,searching=false,wentOut=new Set(),sending=null,sendJob=0,fx=null
let unavailable=embedded,partial=false,rev=0,loading,boardTime=0,arrivals=[]
const starFor=id=>s.info[id]?.i??({'spitz-arcade':5,'spitz-studio':6,checkpoint:9,locker:0}[id]??3)
const labelFor=id=>id==='spitz-arcade'?'Spitz Arcade':id
const key=()=>'board:'+user
const title=p=>s.info[p]?.title||labelFor(p)
const tasks=()=>[...external,...Object.values(s.assignments)].filter(t=>t.status!=='done')
const projectKeys=()=>[...new Set([...Object.keys(s.info),...external.map(t=>t.project)])]
 .filter(k=>k!=='arcade'||!external.some(t=>t.project==='spitz-arcade')||tasks().some(t=>t.project===k)||s.projects[k]?.build||s.projects[k]?.chatgpt_chat||s.projects[k]?.claude_thread||s.notes.some(n=>n.project===k))
const pick=()=>tasks().find(x=>x.id===taskId)
const waiting=()=>tasks().filter(x=>(x.turn==='spitz'||!x.turn)&&!wentOut.has(x.id+'@'+x.version))
const aside=t=>s.aside?.[t.id]===t.version
const askOf=t=>{const a=extra.asks.get(t.id);return a?.version===t.version?a:null}
// A ready-made question comes before a task that only sits with Spitz.
const decisions=()=>waiting().filter(t=>!aside(t)).sort((a,b)=>!!askOf(b)?.question-!!askOf(a)?.question)
const query=()=>$('search').value.trim()
const findIdea=()=>s.ideas.find(x=>x.id===idea)
const projList=()=>Object.keys(s.info).map(id=>[id,title(id)])
const tag=t=>aside(t)?'Set aside':!t.turn?'Pick an owner':R.route(s,t).state
const message=t=>{
 if($('pop').open){$('formError').textContent=t;return}
 clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4300)
}
function pop(name,html){
 $('toast').hidden=true;$('popTitle').textContent=name;$('content').innerHTML=html+'<p id="formError" role="alert"></p>';if(!$('pop').open)$('pop').showModal()
 if($('content').querySelector('[data-thread],[data-receipt-status],[data-fact],[data-ask]')){
  $('pop').scrollTop=0
  $('pop').querySelector('[data-a="close"]').focus({preventScroll:true})
 }
}
function close(){if($('pop').open)$('pop').close()}
function explain(){pop('How it works',`<p><b>Needs you</b> shows every question and task waiting on you. Read it, tap a choice or write an answer, and it goes back to Claude or ChatGPT on the same task. <b>Not now</b> sets a task aside on this device until something on it changes.</p>
<p>An answer here is never a go-ahead for a merge, a release or anything that costs money. Those still need your words in chat.</p>
<p><b>Search</b> looks through reviewed summaries, tasks, posts and your own notes at once. A replaced decision always leads to the current one. Tap a star in the Galaxy to see what was decided there.</p>
<p><b>Ideas</b> wait in the Void. Send one to Claude or ChatGPT and it becomes a real task on the board.</p>
<p><b>The room</b> follows the board. A rocket and a trophy mean something went live. The cat stamps a review that passed. Desk numbers are assignments, not who is online.</p>
<p>Star Mail pairs a hand-off with its reply. A board read shows access only, never that a chat started.</p>
<p>Notes and ideas stay in this browser. Never enter passwords or student information.</p>${btn('backup','Export my notes and ideas')}`)}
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
const DAY=864e5
const ago=at=>{
 if(!at)return ''
 const h=Math.max(0,Date.now()-at)/36e5
 return h<1?Math.floor(h*60)+' min ago':h<24?Math.floor(h)+' h ago':h<48?'yesterday':Math.floor(h/24)+' days ago'
}
const dayOf=at=>at?new Date(at).toLocaleDateString([],{month:'short',day:'numeric'}):'No date'
const brief=(t,n)=>{t=t.replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1).trimEnd()+'…':t}
// January 11, 2027 is launch day. The sign and the line come down after it.
function countdown(now=new Date()){
 const n=Math.round((new Date(2027,0,11)-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/DAY)
 return n<0?null:n
}
function askCard(t){
 const a=askOf(t),main=a?.question||(a?.text?brief(a.text,150):'')
 return `<article class="ask"><small>${e(title(t.project))}${a?.at?' · '+e(ago(a.at)):''}${t.status==='blocked'?' · Blocked':''}</small>
 <h3>${e(t.title)}</h3>${main?`<p class="${a.question?'q':''}">${e(main)}</p>${a.chat?'<small>This one needs your words in chat.</small>':''}`:t.remote&&!extra.ready?'<p>Reading the question…</p>':''}
 ${a?.options.length?`<div class="picks">${a.options.map((o,i)=>`<button type="button" data-a="ask:${e(t.id)}:${i+1}">${e(o.label)}${o.best?'<small>Recommended</small>':''}</button>`).join('')}</div>`:''}
 <div class="acts">${btn(t.remote?'ask:'+t.id:'open:'+t.id,a?.chat?'Read it':t.turn?'Read and answer':'Pick who does it','solid')}${btn('aside:'+t.id,'Not now')}</div></article>`
}
const launches=()=>{
 const seen=new Map()
 for(const f of extra.facts||[])if(K.wentLive(f))seen.set(f.id+'/'+f.seq,{id:f.id,seq:f.seq,at:f.at,text:f.summary,a:'fact:'+K.key(f)})
 for(const m of extra.marks||[])if(m.what==='live'&&!seen.has(m.id+'/'+m.seq)&&taskById(m.id))seen.set(m.id+'/'+m.seq,{id:m.id,seq:m.seq,at:m.at,text:taskById(m.id).title,a:'thread:'+m.id+':'+m.seq})
 // Two notes about the same pull request are one launch.
 const prs=new Set()
 return [...seen.values()].sort((a,b)=>(b.at||0)-(a.at||0)).filter(x=>{
  const pr=/\bPR (\d+)\b/.exec(x.text)?.[1]
  if(!pr)return true
  return !prs.has(pr)&&!!prs.add(pr)
 })
}
const passes=()=>(extra.marks||[]).filter(m=>m.what==='pass'&&taskById(m.id))
function markRow(m){
 const t=taskById(m.id)
 return `<button type="button" class="entry mark ${m.what}" data-a="thread:${e(m.id)}:${m.seq}"><i aria-hidden="true">${m.what==='live'?'🚀':'🐾'}</i><span>${e(t.title)}<small>${m.what==='live'?'Went live':'Passed review'} · ${e(ago(m.at))}</small></span><b>›</b></button>`
}
function news(){
 const marks=(extra.marks||[]).filter(m=>taskById(m.id)&&m.at>=boardTime-DAY).slice(0,4)
 const moved=arrivals.map(taskById).filter(t=>t&&t.status!=='done'&&!marks.some(m=>m.id===t.id))
 return '<h3 class="cap">What changed</h3><div class="list">'+marks.map(markRow).join('')+
  moved.map(t=>row('open:'+t.id,t.title,'Now with '+role(t.turn))).join('')+catchButton()+'</div>'
}
function trophyPanel(){
 const all=launches()
 return '<div class="row"><h2>Went live</h2>'+btn('office','‹ Office')+'</div>'+
  info(all.length?'One trophy for each launch on record.':extra.ready?'No launch on record yet.':'Reading the record…')+
  '<div class="list">'+all.map(x=>`<button type="button" class="entry mark live" data-a="${e(x.a)}"><i aria-hidden="true">🏆</i><span>${e(brief(x.text,120))}<small>${e(dayOf(x.at))}</small></span><b>›</b></button>`).join('')+'</div>'
}
let allAsks=false
function desk(){
 if(unavailable)return heading('Connection lost','Board unavailable')+info('Assignments and decisions are unknown. Your own notes still work.')+btn('sync','Refresh board','solid full')+btn('now','View local work','full')
 if(section==='mail')return mail()
 if(section==='catch')return catchPanel()
 if(section==='trophies')return trophyPanel()
 const mine=decisions(),later=waiting().filter(aside),n=countdown(),shown=allAsks?mine:mine.slice(0,3)
 return '<div class="row"><h2>'+(mine.length?'Needs you <em>'+mine.length+'</em>':'Nothing needs you')+'</h2>'+(n===null?'':'<span class="sticker">'+(n?n+(n===1?' day':' days')+' to January 11':'Launch day')+'</span>')+'</div>'+
 shown.map(askCard).join('')+(mine.length>shown.length?btn('asks','Show all '+mine.length,'full'):'')+
 (!mine.length&&partial?info('Counted from the latest 200 tasks.'):'')+
 (later.length?btn('filter:spitz','Set aside · '+later.length,'full quiet'):'')+
 news()+'<h3 class="cap">At the desks</h3><div class="list">'+['claude_thread','chatgpt_chat'].map(r=>`<button type="button" class="entry who-${r}" data-a="${r==='chatgpt_chat'?'gpt':'claude'}"><span>${role(r)}<small>${e(recent(r))}</small></span><b>${tasks().filter(t=>t.turn===r).length}</b></button>`).join('')+
 (tasks().some(t=>['openai_worker','claude'].includes(t.turn))?row('filter:Workers','Workers · '+tasks().filter(t=>['claude','openai_worker'].includes(t.turn)).length,'Reads and worker signals'):'')+
 (tasks().some(t=>t.status==='blocked')?row('filter:Blocked','Blocked · '+tasks().filter(t=>t.status==='blocked').length,'Waiting on a fix'):'')+'</div>'
}
const KIND={decision:'Decision',build:'Build',test:'Test',document:'Document',context:'Background'}
const factBy=k=>extra.facts?.find(f=>K.key(f)===k)
function factRow(n,missing=[],via=[]){
 return `<button type="button" class="entry fact ${n.category}" data-a="fact:${e(K.key(n))}"><span><small>${KIND[n.category]}${n.by?' · Replaced':''} · ${e(dayOf(n.at))} · ${e(title(n.project))}</small>${e(n.summary)}${via.length?'<small>Replaced an older decision that matched</small>':''}${missing.length?`<small>Not in this note: ${e(missing.join(', '))}</small>`:''}</span><b>›</b></button>`
}
function showFact(k){
 const n=factBy(k)
 if(!n)return message('That note is no longer loaded. Search again.')
 const now=K.newest(n),past=K.older(n)
 const block=(label,x)=>`<h3 class="cap">${label}</h3>`+factRow(x)
 pop(KIND[n.category],`<div data-fact="${e(k)}"><p class="lead">${e(n.summary)}</p>
 <p class="meta">${e(n.at?atTime(n.at):'No date')}<br>${e(title(n.project))} · ${e(n.title)}${n.seq?' · #'+n.seq:' · Brief'}${n.build?'<br>Build '+e(n.build):''}</p>
 ${now!==n?'<p class="warn">This was replaced. Follow the current decision.</p>'+block('Current decision',now):''}
 ${past.length?'<h3 class="cap">Before this</h3>'+past.map(x=>factRow(x)).join(''):''}
 ${btn('original:'+n.id,'Open the task','solid full')}${btn('ideafact:'+k,'Start an idea from this','full')}
 <p class="meta">A reviewed summary, not an instruction. Work may have moved on since this date.</p></div>`)
}
// Links from a post open in a new tab. Everything else in a post stays plain text.
const rich=t=>e(t).replace(/https:\/\/[^\s<>"']+/g,u=>{
 const end=/(?:&(?:quot|#39|gt|lt);|[.,;:!?)\]])+$/.exec(u)?.[0]||'',url=u.slice(0,u.length-end.length)
 return '<a class="inline" target="_blank" rel="noopener noreferrer" href="'+url+'">'+url.slice(8).split('/')[0]+' ↗</a>'+end
})
function showAsk(id,choice=0){
 const t=taskById(id),a=t&&askOf(t)
 if(!t||!a)return message(extra.ready?'The question could not be read. Open the original task.':'Still reading the question. Try again in a moment.')
 const to=a.back||'claude_thread',long=a.text.length>600
 if(a.chat)return pop('Answer in chat',`<small class="meta">${e(title(t.project))} · ${a.seq?'#'+a.seq+' from '+e(role(a.who)):'Brief'}${a.at?' · '+e(ago(a.at)):''}</small><h3>${e(t.title)}</h3>${a.question?`<p class="lead">${e(a.question)}</p>`:''}
 <p>This mentions a merge, a release, a deletion or a cost, so it can’t be answered here. Tell ${a.who==='spitz'||!a.who?'Claude or ChatGPT':e(role(a.who))} in chat.</p>
 <details class="post" open><summary>Read the whole post</summary><div class="body ${long?'long':''}">${rich(a.text)}</div></details>${btn('original:'+id,'Open the task','gold full')}`)
 pop(t.turn?'Your answer':'Pick who does it',`<form data-kind="reply" data-ask="${e(id)}" data-version="${t.version}" data-seq="${a.seq}">
 <small class="meta">${e(title(t.project))} · ${a.seq?'#'+a.seq+' from '+e(role(a.who)):'Brief'}${a.at?' · '+e(ago(a.at)):''}</small><h3>${e(t.title)}</h3>
 ${a.question?`<p class="lead">${e(a.question)}</p><div class="choices" role="radiogroup" aria-label="Choices">${a.options.map((o,i)=>`<label><input type="radio" name="pick" value="${e(o.label)}" ${choice===i+1?'checked':''}><span><b>${e(o.label)}</b>${o.best?' <em>Recommended</em>':''}${o.effect?`<small>${e(o.effect)}</small>`:''}</span></label>`).join('')}</div>`:''}
 <details class="post" ${a.question?'':'open'}><summary>${a.question?'Read the whole post':a.seq?'What '+e(role(a.who))+' wrote':'The brief'}</summary><div class="body ${long?'long':''}">${rich(a.text)||'Nothing written.'}</div></details>
 <label>${a.options.length?'Add a note (optional)':'Your answer'}<textarea name="text" rows="3" maxlength="2000"></textarea></label>
 ${select('Goes back to','to',[['claude_thread','Claude · picks it up by itself'],['chatgpt_chat','ChatGPT · say “check board” there'],['done','Nobody · mark the task done']],to)}
 <button type="submit" class="gold full">Send answer</button>${btn('original:'+id,'Open the task instead','full')}
 <p class="meta">Saved on the task as your post. Merges, releases, deletions and costs still need your words in chat.</p></form>`)
}
function send(data){
 if(sending)throw Error('Still sending the last one.')
 if(unavailable)throw Error('The board is not connected. Nothing was sent.')
 return new Promise((ok,no)=>{
  const job=++sendJob
  const timer=setTimeout(()=>{if(sending?.job===job){sending=null;no(Error('Could not confirm it was sent. Refresh the board before trying again.'))}},25000)
  sending={job,done(d){clearTimeout(timer);sending=null;d.ok?ok(d):no(Object.assign(Error(d.error||'Not sent. Try again.'),{taken:!!d.taken}))}}
  window.parent.postMessage({...data,job},location.origin)
 })
}
function archiveList(){
 const q=query().toLowerCase()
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
 // Notes first: they say what was decided. On a star, current decisions lead.
 const rank=n=>n.category==='decision'?0:1
 const found=q?K.search(extra.facts||[],q):{loose:false,list:(extra.facts||[]).filter(n=>!n.by&&K.starOf(n)===node).sort((a,b)=>rank(a)-rank(b)||K.recent(a,b)).map(n=>({n,missing:[],via:[]}))}
 const rest=matched.length+groups.length+hits.length+history.length+closed.length+posts.length,count=rest+found.list.length
 $('results').textContent=count+(count===1?' match':' matches')+(q?' across all stars':' on this star')+
   (extra.facts?extra.gaps?' · '+counted(extra.gaps,'note')+' left out until the source is checked':'':extra.ready?' · Notes unavailable right now':' · Loading notes…')+(activityLimit()?' · '+activityLimit():'')
 const part=(label,html)=>html?'<h3 class="cap">'+label+'</h3><div class="list">'+html+'</div>':''
 updateHTML($('cards'),part(q?(found.loose?'Closest notes':'Notes'):'What was decided here',
   (found.loose?info('No note has every word. These have some of them.'):'')+found.list.slice(0,factLimit).map(f=>factRow(f.n,f.missing,f.via)).join('')+
   (found.list.length>factLimit?btn('morefacts','Show '+Math.min(12,found.list.length-factLimit)+' more','full'):''))+
 part('Your own notes',matched.map(a=>row(a.id,a.title,(a.project?title(a.project)+' · ':'')+notes[a.i][0])).join(''))+
 part('Open tasks',hits.map(t=>row('open:'+t.id,t.title,title(t.project)+' · '+role(t.turn)+' · '+tag(t))).join(''))+
 part('Projects',groups.map(k=>row('project:'+k,title(k),'Project · '+tasks().filter(t=>t.project===k).length+' open')).join(''))+
 part('Posts and replies',history.map(mailRow).join('')+posts.join(''))+
 part('Finished tasks',closed.map(t=>row('original:'+t.id,t.title,title(t.project)+' · Done · v'+t.version)).join(''))||info('No matching memories. Try one or two other words.'))
}
const vault=SpitzVault({$,e,btn,pop,info,atTime,role,projects:()=>projectKeys(),title,
 current:()=>current,account:()=>user,revision:()=>rev,available:()=>ready&&!unavailable&&!stale,
 source:id=>taskById(id)})
function galaxy(){
 const item=memo?.[0],content=memo?.[1]
 if(item)return heading('Your note · '+notes[node][0],item)+info(content)+`<small class="sub">${e(memo[2])}</small>`+btn('inspire','Start an idea from this','solid full')+btn('star:'+node,'Back to this star','full')
 const list='<small class="sub" role="status" id="results"></small><div id="cards"></div>'
 if(query())return '<div class="row"><h2>Search</h2>'+btn('clear','Clear')+'</div>'+list
 return heading('Galaxy',notes[node][0])+list+sep+starSelect(node)+btn('note','＋ Save a note','full')+btn('vault','Project history','full')
}
const boardProjects=()=>[...new Set(external.map(t=>t.project))].filter(k=>/^[a-z0-9][a-z0-9-]{0,39}$/.test(k)).sort((a,b)=>title(a).localeCompare(title(b)))
function guessProject(i){
 const all=boardProjects()
 return all.includes(i.project)?i.project:i.i===6?all.find(k=>k==='spitz-studio')||all[0]:all.find(k=>k==='spitz-arcade')||all[0]
}
function voidPanel(){
 const i=findIdea()
 if(i){
  const local=form('promote',select('Project','project',[...projList(),['','New project…']],i.project||'')+'<div id="newtitle">'+field('New project name','name','',60)+'</div>'+select('Destination','turn',[['spitz','Spitz · decide'],['chatgpt_chat','ChatGPT · draft'],['claude_thread','Claude · build']],'spitz'),'Keep it on this device')
  return heading('Idea · '+notes[i.i][0],i.title)+(unavailable||!boardProjects().length?info('Connect the board to turn this into a real task.'):
  `<form data-kind="sendidea">${select('Project','project',boardProjects().map(k=>[k,title(k)]),guessProject(i))}<label>Anything to add? (optional)<textarea name="brief" rows="3" maxlength="4000">${e(i.more||'')}</textarea></label>
  <div class="pair"><button type="submit" name="to" value="claude_thread" class="to-claude">Send to Claude</button><button type="submit" name="to" value="chatgpt_chat" class="to-gpt">Send to ChatGPT</button></div></form>`+
  '<p class="meta">Makes a real task on the board. Claude starts by itself with a short private plan. ChatGPT starts when you say “check board” there.</p>')+
  btn('void','‹ Back to ideas','full')+`<details class="local"><summary>Keep it on this device instead</summary>${local}</details>`
 }
 return heading('Idea vault','Into the Void')+form('idea',field('What should we try?','title','',150,true)+starSelect(node),'Save idea')+sep+`<h3 class="cap">Ideas · ${s.ideas.length}</h3><div class="list">`+(s.ideas.map(a=>row('idea:'+a.id,a.title,'Tap to send it to Claude or ChatGPT')).join('')||info('Your next idea gets its own star.'))+'</div>'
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
 if(!t)return heading('Desk report',filter==='spitz'?'You’re all caught up':'No task selected')+info('Create an assignment from an idea or inspect a project record.')+btn('projects','Project directory','solid full')
 const p=s.projects[t.project],v=R.route(s,t),url=v.link||(v.state==='Reserved'?p[t.turn]:'')
 return heading(title(t.project)+' · v'+t.version,t.title)+pill(tag(t))+info(t.turn?v.reason:'Pick an owner on the original task.')+
 (t.remote?(t.turn==='spitz'||!t.turn?btn('ask:'+t.id,t.turn?'Read and answer':'Pick who does it','gold full')+btn((aside(t)?'unaside:':'aside:')+t.id,aside(t)?'Bring it back':'Not now','full'):'')+btn('board','Open original task','solid full')+
  btn('thread:'+t.id,'Task timeline','full')+
  (activity?.events.filter(x=>x.id===t.id).map(x=>info(eventLine(x))).join('')||info(pending?'Checking activity…':!activity?.health?'Status unavailable.':'Current pickup unconfirmed.'))+
  receiptsFor(t.id).map(mailRow).join(''):'')+
 (!t.remote&&t.turn==='spitz'?form('answer',field('Record your decision','answer','',420,true),'File in Galaxy'):'')+
 (v.state==='Ready'&&!t.remote?btn('reserve','Reserve locally','solid full'):'')+
 (url?link(R.thread(url,t.turn),'Open '+role(t.turn)):'')+
 (p?.build&&p.context&&p.next&&p.owner!=='Unassigned'&&R.allowed(t.turn)?btn('packet','Prepare handoff','full'):'')+
 (v.state==='Reserved'&&!t.remote?btn('review','Record review','full'):'')+
 btn('project:'+t.project,'Project and links','full')+btn('star:'+starFor(t.project),'View in Galaxy','full')+leasePanel(t.project)+
 (t.remote?'':info('This assignment stays on your device.'))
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
 for(const n of extra.facts||[])if(!n.by)stars[K.starOf(n)]++
 sceneData={stars,archiveSize:(extra.facts||[]).length,trophies:launches().length,days:countdown(),counts:{mail:returns().length,claude:open.filter(t=>t.turn==='claude_thread').length,gpt:open.filter(t=>t.turn==='chatgpt_chat').length,decisions:decisions().length},
   planets:keys.map(id=>({id,node:starFor(id),name:title(id),open:open.filter(t=>t.project===id).length}))}
 $('tabs').innerHTML=Object.keys(pages).map(k=>`<button data-a="${k}" aria-pressed="${mode===k}">${k==='office'?'Office':k==='galaxy'?'Galaxy':pages[k]}${k==='now'&&decisions().length?' · '+decisions().length:''}</button>`).join('')
 $('scope').textContent=source+(partial?' · Latest 200 tasks':'')+' / '+(mode==='galaxy'?(extra.facts?extra.facts.length+' reviewed notes · ':'')+s.notes.length+' of your own':mode==='void'?counted(s.ideas.length,'idea'):tasks().length+(unavailable?' local assignments':' open assignments'))
 $('title').textContent=pages[mode]
 document.body.dataset.mode=mode;searching=mode==='galaxy'&&!!query();document.body.classList.toggle('finding',searching)
 const visual=['office','galaxy','void'].includes(mode)
 $('visual').hidden=!visual;$('tools').hidden=!visual;$('table').hidden=visual
 $('tools').innerHTML=(mode==='office'?[['gpt','ChatGPT'],['claude','Claude'],['decisions','Spitz'],['star:12','Art'],['pet','Pet the cat'],['mail','Star Mail'],['trophies','Trophies']]:mode==='galaxy'?[['star:5','Arcade'],['star:9','Checkpoint'],['star:6','Studio'],['star:3','Games'],['star:11','Handoffs']]:[['focus','New idea'],['projects','Projects']]).map(([a,t])=>btn(a,t)).join('')
 $('caption').textContent=mode==='office'?'Desk numbers are assignments, not who is online':mode==='void'?'Choose a star to open an idea':''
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
   if(fx&&mode==='office'){
    const p=(clock-fx.start)/fx.long
    if(p>=1)fx=null
    else o.fx={what:fx.what,p}
   }
   scene.draw(mode,clock,o)
  }
 }
 requestAnimationFrame(tick)
}

function go(view){close();$('search').value='';factLimit=8;allAsks=false;mode=view;section='home';play=null;hover='';memo=null;idea='';render()}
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
 if(k==='original'&&(taskById(v)||extra.facts?.some(f=>f.id===v)))return window.parent.postMessage({type:'one-open',id:v,version:taskById(v)?.version||0,rev},location.origin)
 if(k==='fact')return showFact(v)
 if(k==='ask')return showAsk(v,Number(j)||0)
 if(k==='asks'){allAsks=true;return render()}
 if(k==='clear'){$('search').value='';node=5;render();return $('search').focus()}
 if(k==='morefacts'){factLimit+=12;return archiveList()}
 if(k==='aside'||k==='unaside'){
  const x=tasks().find(x=>x.id===v)
  if(!x)return
  await commit(d=>{d.aside??={};if(k==='aside')d.aside[v]=x.version;else delete d.aside[v];for(const id of Object.keys(d.aside))if(!external.some(t=>t.id===id)&&!d.assignments[id])delete d.aside[id]})
  const top=$('paper').scrollTop;render();$('paper').scrollTop=top
  if(k==='aside')message('Set aside until it changes.')
  return
 }
 if(k==='ideafact'){const n=factBy(v);if(n){node=K.starOf(n);return addForm('',brief(n.summary,150))}return}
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
 if(k==='mail'||k==='catch'||k==='trophies'){
  mode='office'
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
async function submit(kind,d,ev){
 let next,opened
 if(kind==='reply'){
  const f=ev.target,id=f.dataset.ask,version=Number(f.dataset.version),b=ev.submitter||f.querySelector('[type=submit]')
  if(b.disabled)return
  b.disabled=true;b.textContent='Sending…';$('formError').textContent=''
  try{await send({type:'one-answer',id,version,seq:Number(f.dataset.seq),pick:d.pick||'',text:d.text||'',to:d.to})}
  finally{b.disabled=false;b.textContent='Send answer'}
  wentOut.add(id+'@'+version)
  if(f.isConnected)close()
  render(true)
  return message(d.to==='claude_thread'?'Sent. Claude picks it up by itself.':d.to==='done'?'Sent, and the task is done.':'Sent. Say “check board” to ChatGPT.')
 }
 if(kind==='sendidea'){
  const f=ev.target,which=findIdea(),to=ev.submitter?.value
  if(!which||!to||sending)return
  const buttons=f.querySelectorAll('button');buttons.forEach(b=>b.disabled=true)
  try{
   // The key and the typed words are saved first, so a retry after a lost reply finds the same task, and nothing typed is lost.
   await commit(x=>{const i=x.ideas.find(i=>i.id===which.id);if(!i)throw Error('Already moved or missing.');i.key??=crypto.randomUUID();i.more=d.brief||''})
   const got=findIdea()
   try{await send({type:'one-create',key:got.key,title:got.title,brief:d.brief||'',project:d.project,to})}
   catch(err){
    // The earlier version is safely on the board. A new key lets the changed one go as its own task.
    if(err.taken)await commit(x=>{const i=x.ideas.find(i=>i.id===got.id);if(i)i.key=crypto.randomUUID()})
    throw err
   }
   await commit(x=>{x.ideas=x.ideas.filter(i=>i.id!==got.id);M.remember(x,'','Sent to the board','Idea sent to '+role(to)+': '+got.title,got.i)})
   if(idea===got.id)go('void')
   return message(to==='claude_thread'?'It is a real task now. Claude starts on a plan.':'It is a real task now. Say “check board” to ChatGPT.')
  }finally{buttons.forEach(b=>b.disabled=false)}
 }
 const i=Number(d.node),t=pick()
 if(kind==='memory'){
  await commit(x=>M.remember(x,'',d.title,d.body,i));node=i;go('galaxy');return
 }
 if(kind==='idea'||kind==='quick'){
  await commit(x=>{opened=M.add(x,d.title,i,d.project||'')})
  node=i;go('void');message('Idea saved. Open it to send it to Claude or ChatGPT.');return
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
document.addEventListener('submit',safe(ev=>{ev.preventDefault();return submit(ev.target.dataset.kind,Object.fromEntries(new FormData(ev.target)),ev) }))
document.addEventListener('input',ev=>{
 if(ev.target.id!=='search'||!ready)return
 factLimit=8
 if(mode!=='galaxy'||!!query()!==searching||memo){if(query()||mode==='galaxy'){mode='galaxy';memo=null;render()}}
 else archiveList()
})
document.addEventListener('keydown',ev=>{if(ev.target.id==='search'&&ev.key==='Enter'){ev.preventDefault();ev.target.blur()}})
document.addEventListener('change',ev=>{
 if(ev.target.name==='digestProject'){
  focusProject=ev.target.value;render()
  $('paper').querySelector('[name="digestProject"]')?.focus({preventScroll:true})
 }
 if(ev.target.name==='node'&&ev.target.closest('#paper')&&mode==='galaxy'){node=+ev.target.value;render()}
 if(ev.target.name==='project'&&ev.target.closest('[data-kind="promote"]'))$('newtitle').hidden=!!ev.target.value
})
// On a short screen the room fills its frame and the sky is trimmed, so undo the same scaling here.
function at(ev){
 const r=canvas.getBoundingClientRect(),fit=getComputedStyle(canvas).objectFit
 const k=fit==='cover'?Math.max(r.width/1440,r.height/900):Math.min(r.width/1440,r.height/900)
 // object-position in theme.css: centered across, and .3 down when the room is trimmed.
 return scene.find((ev.clientX-r.left-r.width/2)/k+720,(ev.clientY-r.top-(r.height-900*k)*(fit==='cover'?.3:.5))/k)
}
canvas.addEventListener('pointermove',ev=>{hover=at(ev)||'';canvas.style.cursor=hover?'pointer':'default';dirty=true})
canvas.addEventListener('pointerleave',()=>{hover='';dirty=true})
canvas.addEventListener('click',safe(ev=>handle(at(ev))))
// Only volatile, normalized rows enter the view. Local content remains account-scoped.
function receive(d){
 const old=pick(),before=external,prior=JSON.stringify([external,activity,pending]),was=unavailable
 rev=d.rev
 try{external=M.board(d.rows);unavailable=false}
 catch{external=[];unavailable=true}
 if(unavailable){vault.invalidate();extra=blank();shownExtra='';sending?.done({error:'The board connection dropped. Refresh before trying again.'})}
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
 warning.hidden=!unavailable
 warning.textContent=unavailable?'Board unavailable. Only local items are shown.':''
 if(d.view==='galaxy'||d.view==='office'){mode=d.view;if(mode==='galaxy')node=5}
 if(d.focus){
  const t=external.find(t=>t.id===d.focus)
  if(t&&t.status!=='done'){taskId=t.id;filter='All';mode='now'}
  else if(t){mode='projects';current=t.project}
 }
 if(!$('vault')&&!$('content').querySelector('[data-ask],[data-fact]')&&old?.remote&&!external.some(t=>t.id===old.id&&t.version===old.version))close()
 if(stale){document.querySelectorAll('a').forEach(a=>a.removeAttribute('href'));return}
 if(was===unavailable&&prior===JSON.stringify([external,activity,pending])&&!d.view&&!d.focus&&mode!=='office'){
  $('scope').textContent=source+$('scope').textContent.slice($('scope').textContent.indexOf(' / '))
  return
 }
 repaint(d,old)
}
// Draw again without moving the reader: same scroll, same focus, same half-written fields.
// A redraw in the middle of a press would swallow the click, so it waits for the finger to lift.
let pressed=false,held=null
const lift=()=>{pressed=false;if(held)setTimeout(()=>{if(held&&!pressed)repaint(...held)},60)}
document.addEventListener('pointerdown',()=>{pressed=true})
for(const k of ['pointerup','pointercancel'])document.addEventListener(k,lift)
window.addEventListener('blur',lift)
function repaint(d,old){
 if(pressed&&!unavailable){held=[d,old];return}
 held=null
 const active=document.activeElement
 const fields=[...document.querySelectorAll('#paper form [name]')].map(el=>[el.form.dataset.kind+' '+el.name,el.value])
 const top=$('paper').scrollTop
 const refocus=$('paper').contains(active)&&!$('pop').open&&(active.dataset.a||active.name==='digestProject')
 const lists=[...document.querySelectorAll('.list')].map(el=>el.scrollTop)
 render(true)
 if(refocus&&!active.isConnected&&!d.focus&&!d.view){
  Array.from($('paper').querySelectorAll('[data-a],[name="digestProject"]')).find(el=>
    active.dataset.a?el.dataset.a===active.dataset.a:el.name==='digestProject')?.focus({preventScroll:true})
 }
 if(!d.focus&&old?.id===pick()?.id){
  for(const field of document.querySelectorAll('#paper form [name]')){
   const prev=fields.find(([name])=>name===field.form.dataset.kind+' '+field.name)
   if(prev){field.value=prev[1];if(active?.name===field.name&&active.form?.dataset.kind===field.form.dataset.kind)field.focus({preventScroll:true})}
  }
  document.querySelectorAll('.list').forEach((el,i)=>{el.scrollTop=lists[i]||0})
  $('paper').scrollTop=top
 }
}
let shownExtra=''
function receiveExtra(d){
 if(unavailable||!ready)return
 extra={facts:Array.isArray(d.facts)?K.link(d.facts):null,asks:new Map((d.asks||[]).map(a=>[a.id,a])),marks:Array.isArray(d.marks)?d.marks:null,gaps:Number(d.gaps)||0,ready:true}
 react()
 const raw=JSON.stringify([d.facts,d.asks,d.marks,d.gaps])
 if(raw===shownExtra)return
 shownExtra=raw;repaint({},pick())
}
// The room celebrates only what is new since this device last looked, and never a backlog.
function react(){
 const all=[...(extra.marks||[])].filter(m=>taskById(m.id))
 if(!all.length)return
 const slot='office-seen:'+user,newest=Math.max(...all.map(m=>m.at));let seen=0
 try{seen=Number(localStorage.getItem(slot))||0;localStorage.setItem(slot,String(Math.max(seen,newest)))}catch{return}
 const fresh=seen?all.filter(m=>m.at>seen):[]
 const m=fresh.find(m=>m.what==='live')||fresh[0]
 if(!m)return
 message((m.what==='live'?'Went live: ':'Passed review: ')+brief(taskById(m.id).title,70))
 if(!paused)fx={what:m.what,start:clock,long:m.what==='live'?6:4}
}
if(embedded){
 window.addEventListener('message',safe(async ev=>{
  if(ev.source!==window.parent||ev.origin!==location.origin)return
  const d=ev.data
  if(d?.type==='one-extra'&&user&&d.user===user){
   await loading // It can arrive while the room is still loading. The board it belongs to is drawn first.
   return receiveExtra(d)
  }
  if(d?.type==='one-done'&&user&&d.user===user&&sending?.job===d.job)return sending.done(d)
  if(d?.type!=='one-board')return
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
