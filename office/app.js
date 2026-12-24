(function(){
'use strict'
const R=SpitzRoutes,M=OneModel,K=SpitzRecall,W=SpitzAway,$=id=>document.getElementById(id),canvas=$('art'),scene=studioScene(canvas)
const notes=scene.projects
scene.ready=()=>{dirty=true}
// A new size needs one new picture, also while motion is off.
let shown='',born=0
const resized=()=>{const r=canvas.getBoundingClientRect(),now=[r.width,r.height,window.devicePixelRatio].join();if(now!==shown){shown=now;dirty=true}}
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resized).observe(canvas)
addEventListener('resize',resized)
const e=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const TABS=['office','galaxy','void']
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
const pages={office:'The Office',galaxy:'Memory Galaxy',now:'Now',void:'Ideas',projects:'Projects'}
const role=x=>(R.allowed(x)?R.destinations[x]:null)||({spitz:'Spitz',claude:'Claude worker',openai_worker:'ChatGPT worker'})[x]||(x?'Unknown role':'Unassigned')
const embedded=window.parent!==window && location.protocol==='https:'
let sceneData={},s,db,user,channel,external=[],source='Private desk',mode='office',section='home',current='spitz-studio',node=11,filter='All',taskId='',idea='',memo,clock=0,hover='',paused=matchMedia('(prefers-reduced-motion: reduce)').matches,play=null,last=0,dirty=true,saving=false,stale=false,timer,ready=false
let activity=null, pending=false, lastReturn='', seenFeed=false
let show=null,quietShow=false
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
const blank=()=>({crew:[],builds:[],holds:[],reach:0,stuck:new Map(),facts:null,asks:new Map(),lines:new Map(),marks:null,ready:false})
let extra=blank(),factLimit=8,searching=false,wentOut=new Set(),sending=null,sendJob=0,fx=null
// The open planet in the Galaxy: a number, 'all' for the list of them, or null when a star is open.
let planet='all',centered=false
let unavailable=embedded,partial=false,rev=0,loading,boardTime=0,arrivals=[]
const starFor=id=>s.info[id]?.i??({'spitz-arcade':5,'spitz-studio':6,checkpoint:9,locker:0}[id]??3)
let gamesFor=null,crewFor=null,gamesSeen
// A title that cannot be read costs only the new names. The planets fall back to their public ones.
const games=()=>{
 if(gamesFor!==external||crewFor!==extra.crew){
  let found;try{found=M.games([...external,...extra.crew.filter(c=>Date.now()-c.seen<24*HOUR).map(c=>({title:c.thing,at:c.seen}))])}catch{found=M.games([])}
  gamesSeen=found;gamesFor=external;crewFor=extra.crew
 }
 return gamesSeen
}
// Some games are being renamed. Only the signed-in board knows the new name.
const gameName=i=>scene.worlds[i][3]&&games()[i].name||scene.worlds[i][2]
const gameTasks=i=>tasks().filter(t=>games()[i].about(t.title))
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
 if(show&&quietShow)return // Hidden words stay hidden.
 if($('pop').open){$('formError').textContent=t;return}
 clearTimeout(timer);$('toast').textContent=t;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,4300)
}
function pop(name,html){
 $('toast').hidden=true;$('popTitle').textContent=name;$('content').innerHTML=html+'<p id="formError" role="alert"></p>';if(!$('pop').open)$('pop').showModal()
 if($('content').querySelector('[data-thread],[data-receipt-status],[data-fact],[data-ask],[data-thing],[data-crew],[data-build]')){
  $('pop').scrollTop=0
  $('pop').querySelector('[data-a="close"]').focus({preventScroll:true})
 }
}
function close(){if($('pop').open)$('pop').close()}
function explain(){pop('How it works',`<p><b>Needs you</b> lists every question and task waiting on you. Tap one to read it and answer, and it goes back to Claude or ChatGPT. The × sets it aside on this device until something on it changes.</p>
<p><b>In the works</b> is everything on the board that Claude or ChatGPT has, one tile for each thing. Tap a tile for every job behind it.</p>
<p><b>The crew.</b> Every AI that checks in gets a character in the room, with the planet of its game over its head, and a ship in the Galaxy while it works. A green dot means it checked in within the hour. After three hours without a word it naps, after a day it goes home. One that is waiting for you stays three days. A worker that never checks in does not show.</p>
<p><b>Show</b> fills the screen and tours the room and the Galaxy by itself. Esc, or a tap on the picture, ends it. Hide words takes every name off the screen.</p>
<p><b>While you were gone</b> comes up after an hour or more away. It lists what needs you, what was sent back or got stuck, what went live, new builds to play, what passed and what was finished. It remembers your last visit on this device only.</p>
<p><b>▶ Play</b> opens the newest build an AI has put up for that game, in a new tab. A build here is for you to try, never a release.</p>
<p>An answer here is never a go-ahead for a merge, a release or anything that costs money. Those still need your words in chat.</p>
<p><b>Search</b> looks through reviewed summaries, tasks, posts and your own notes at once. A replaced decision always leads to the current one. Tap a star in the Galaxy to see what was decided there.</p>
<p><b>Ideas</b> wait on their own page. Send one to Claude or ChatGPT and it becomes a real task on the board.</p>
<p><b>The room</b> follows the board. A rocket and a trophy mean something went live. The cat stamps a review that passed. A name on a tile is whose turn it is, not who is online.</p>
<p>Star Mail pairs a hand-off with its reply. A board read shows access only, never that a chat started.</p>
<p>Notes and ideas stay in this browser. Never enter passwords or student information.</p>${btn('backup','Export my notes and ideas')}`)}
// The crew: every AI that checked in, also the ones whose work is not on the board.
// A check-in is a sign on a desk, so an old one stops counting: an hour without a word is quiet, three is asleep, a day is gone.
const HOUR=36e5
function crewNow(){
 const now=Date.now()
 return extra.crew.map((c,look)=>{
  const age=now-c.seen,away=c.state==='needs_spitz'?72*HOUR:24*HOUR
  if(age>away)return null
  const state=c.state==='needs_spitz'?'needs':c.state==='resting'||age>3*HOUR?'asleep':c.state==='working'&&age<=HOUR?'working':'waiting'
  return {...c,look,state,side:SIDE[c.who]||'claude',game:games().findIndex(g=>g.about(c.thing))}
 }).filter(Boolean)
}
const RANK={working:0,needs:1,waiting:2,asleep:3}
const byRank=(a,b)=>RANK[a.state]-RANK[b.state]||b.seen-a.seen
const HOW={working:'Working now',needs:'Needs you',waiting:'Waiting',asleep:'Resting'}
const crewSays=c=>HOW[c.state]+' · '+ago(c.seen)
// A worker belongs to the thing on the wall with the same name, or about the same game.
const crewOf=g=>crewNow().filter(c=>M.thing(c.thing).toLowerCase()===g.name.toLowerCase()||c.game>=0&&games()[c.game].about(g.name)).sort(byRank)
// The newest build of a game that can be played: a button on its tile, with a picture behind the words when there is one.
// Pictures are kept as short local addresses, and let go as soon as the board no longer has them.
const pics=new Map()
function keepShots(list){
 const want=new Map(list.filter(b=>b.pic&&b.shot instanceof Blob).map(b=>[b.pic,b.shot]))
 for(const [k,url] of pics)if(!want.has(k)){URL.revokeObjectURL(url);pics.delete(k)}
 for(const [k,blob] of want)if(!pics.has(k))pics.set(k,URL.createObjectURL(blob))
}
const buildGame=b=>games().findIndex(g=>g.about(b.thing))
const buildFor=(name,key='')=>extra.builds.find(b=>b.key===key)||extra.builds.find(b=>M.thing(b.thing).toLowerCase()===name.toLowerCase())||
 extra.builds.find(b=>{const i=buildGame(b);return i>=0&&games()[i].about(name)})
const playLink=(b,cl='')=>`<a class="play ${cl}" data-a="play:${e(b.key)}" target="_blank" rel="noopener noreferrer" href="${e(b.play)}" aria-label="Play ${e(b.thing)}, opens in a new tab">▶ Play</a>`
// The link sits on the tile, not in it: a button cannot hold a link.
const cell=(html,b)=>b?`<div class="cell ${pics.has(b.pic)?'pic':''}">${pics.has(b.pic)?`<img alt="" src="${e(pics.get(b.pic))}">`:''}${html}${playLink(b)}</div>`:html
const buildBox=b=>b?`<section class="build">${pics.has(b.pic)?`<img alt="Screenshot of ${e(b.thing)}" src="${e(pics.get(b.pic))}">`:''}<p><b>Newest build</b> · ${e(ago(b.at))}<br>${e(b.note)}</p>${playLink(b,'solid')}</section>`:''
function buildTile(b){
 const own=SIDE[b.who]||'claude'
 return cell(`<button type="button" class="tile t-${own} ${only&&only!==own?'dim':''}" data-a="build:${e(b.key)}"><span class="top"><b>${e(b.thing)}</b></span>
 <span class="say">${e(b.note)}</span><span class="foot"><span>Build · ${e(ago(b.at).replace(' ago',''))}</span></span></button>`,b)
}
const buildCard=b=>buildBox(b)+(buildGame(b)>=0?btn('game:'+buildGame(b),'See its planet','full'):'')
function showBuild(k){
 const b=extra.builds.find(b=>b.key===k)
 if(!b)return message('That build was taken down.')
 pop(b.thing,`<div data-build="${e(k)}">${buildCard(b)}</div>`)
}
function crewCard(c){
 const g=things().find(g=>crewOf(g).some(x=>x.key===c.key))
 return heading(role(c.who),c.thing)+buildBox(buildFor(M.thing(c.thing),c.key))+`<p class="lead">${e(c.doing)}</p><p class="meta">${e(crewSays(c))}${c.state==='working'&&c.since<c.seen-6e4?' · Since '+e(atTime(c.since).replace(/:\d\d(?= |$)/,'')):''}</p>`+
  (g?btn('thing:'+g.list[0].id,'Open its board task','solid full'):info('This one has no task on the board. It works in its own project chat.'))+(c.game>=0?btn('game:'+c.game,'See its planet','full'):'')
}
function showCrew(k){
 const c=crewNow().find(c=>c.key===k)
 if(!c)return message('That worker has gone home.')
 pop(crewSays(c),`<div data-crew="${e(k)}">${crewCard(c)}</div>`)
}
function crewTile(c){
 const b=buildFor(M.thing(c.thing),c.key)
 return cell(`<button type="button" class="tile t-${c.side} is-${c.state} ${only&&only!==c.side?'dim':''}" data-a="crew:${e(c.key)}"><span class="top"><b>${e(c.thing)}</b>${c.state==='working'?'<i class="live" aria-hidden="true"></i>':''}</span>
 <span class="say">${e(c.doing)}</span><span class="foot"><span>${e(role(c.who))} · ${e(ago(c.seen).replace(' ago',''))}</span><em class="${c.state==='working'?'good':c.state==='needs'?'warn':'off'}">${HOW[c.state]}</em></span></button>`,b)
}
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
const thingOf=t=>M.thing(t.title)
// The project is named only where two projects have a thing with the same name.
const nameOf=g=>g.name+(g.twin?' · '+title(g.project):'')
// The whole card opens the question. Choices sit on it, so a ready-made question takes two taps.
function askCard(t){
 const a=askOf(t),main=a?.question||(says(t)?.plain?says(t).text:a?.text?brief(a.text,170):'')
 return `<article class="ask"><button type="button" class="read" data-a="${t.remote?'ask:':'open:'}${e(t.id)}"><b>${e(thingOf(t))}</b><small>${a?.at||t.at?e(ago(a?.at||t.at)):''}${t.status==='blocked'?' · Blocked':''}${a?.chat?' · Needs your words in chat':''}</small>
 <span class="${a?.question?'q':''}">${e(main||(t.remote&&!extra.ready?'Reading the question…':a?.elsewhere&&t.turn?t.title+'. Open the task to read what is needed.':t.turn?t.title:'Pick who does it'))}</span></button><button type="button" class="later" data-a="aside:${e(t.id)}" aria-label="Not now: ${e(thingOf(t))}" title="Not now">×</button>
 ${a?.options.length?`<div class="picks">${a.options.map((o,i)=>`<button type="button" data-a="ask:${e(t.id)}:${i+1}">${e(o.label)}${o.best?'<small>Recommended</small>':''}</button>`).join('')}</div>`:''}</article>`
}
const launches=()=>{
 const seen=new Map()
 for(const f of extra.facts||[])if(K.wentLive(f))seen.set(f.id+'/'+f.seq,{id:f.id,seq:f.seq,at:f.at,text:f.summary,a:'fact:'+K.key(f)})
 for(const m of extra.marks||[])if(m.what==='live'&&!seen.has(m.id+'/'+m.seq)&&taskById(m.id))seen.set(m.id+'/'+m.seq,{id:m.id,seq:m.seq,at:m.at,text:taskById(m.id).title,a:'thread:'+m.id+':'+m.seq})
 // Two notes about the same pull request are one launch, on the day of the first.
 const prs=new Set()
 return [...seen.values()].sort((a,b)=>(a.at||0)-(b.at||0)).filter(x=>{
  const pr=/\bPR (\d+)\b/.exec(x.text)?.[1]
  if(!pr)return true
  return !prs.has(pr)&&!!prs.add(pr)
 }).reverse()
}
// One line for each task: the AI's own STATUS line, else the reviewed note about that same post, else the post's opening words.
function says(t){
 const l=extra.lines.get(t.id)
 const line=l?.version===t.version?l:null
 if(line?.plain)return line
 const note=(extra.facts||[]).filter(f=>f.id===t.id&&!f.by&&f.seq&&f.seq===t.version-1)[0]
 return note?{text:note.summary,plain:true,verdict:line?.verdict,at:note.at}:line
}
const QUIET=3
function flag(t){
 const v=says(t)?.verdict,stuck=extra.stuck.get(t.id)
 if(stuck?.reason==='review_loop')return ['warn','Review loop']
 if(stuck&&(stuck.reason==='not_delivered'||stuck.reason==='no_answer'))return ['bad',stuck.reason==='no_answer'?'No answer '+stuck.hours+' h':'Not delivered']
 if(t.status==='blocked')return ['bad','Blocked']
 if(v==='hold')return ['warn','Needs fixes']
 if(v==='pass')return ['good','Passed']
 if(v==='live')return ['live','Live']
 if(aside(t))return ['off','Set aside']
 const days=t.at?Math.floor((Date.now()-t.at)/DAY):0
 return days>=QUIET?['off','Quiet '+days+' days']:null
}
const SIDE={spitz:'spitz',claude_thread:'claude',claude:'claude',chatgpt_chat:'gpt',openai_worker:'gpt'}
const side=t=>SIDE[t.turn]||'spitz'
const withWho=t=>!t.turn?'Needs an owner':t.turn==='spitz'?'With you':'With '+role(t.turn)
let only=''
const things=()=>M.wall(tasks())
// Everything shows once. A thing with every job waiting on you sits under Needs you, until you set it aside.
const moving=()=>{const mine=new Set(decisions().map(t=>t.id));return things().filter(g=>g.list.some(t=>!mine.has(t.id)))}
// Trouble on any job of a thing shows, not only on its newest one.
const worst=g=>{const all=g.list.map(flag);return all.find(f=>f?.[0]==='bad')||all.find(f=>f?.[0]==='warn')||all[0]}
const working=g=>crewOf(g).filter(c=>c.state==='working')
const sidesOf=g=>[...new Set([...g.list.map(side),...working(g).map(c=>c.side)])]
function tile(g){
 const t=g.list[0],on=working(g)[0],busy=!!on,own=busy?on.side:side(t),bad=worst(g),f=busy&&!['bad','warn'].includes(bad?.[0])?['good','Working now']:bad,n=g.list.length
 const line=busy&&on.seen>(t.at||0)?on.doing:says(t)?.text||(t.remote&&!extra.ready?'Reading…':t.title)
 const sides=sidesOf(g)
 return cell(`<button type="button" class="tile t-${own} ${busy?'is-working':''} ${only&&!sides.includes(only)?'dim':''}" data-a="thing:${e(t.id)}"><span class="top"><b>${e(nameOf(g))}</b>${n>1?`<small>${n} jobs${side(t)!=='spitz'&&sides.includes('spitz')?' · <i>'+g.list.filter(t=>side(t)==='spitz').length+' yours</i>':''}</small>`:''}${busy?'<i class="live" aria-hidden="true"></i>':''}</span>
 <span class="say">${e(line)}</span><span class="foot"><span>${e(busy?role(on.who):!t.turn?'Needs an owner':t.turn==='spitz'?'You':role(t.turn))}${busy||t.at?' · '+e(ago(busy?on.seen:t.at).replace(' ago','')):''}</span>${f?`<em class="${f[0]}">${e(f[1])}</em>`:''}</span></button>`,buildFor(g.name))
}
// Things finished in the last week with nothing else open under the same name.
function finished(){
 const open=new Set(things().map(g=>g.key))
 return M.wall(done().filter(t=>t.at>=Date.now()-7*DAY)).filter(g=>!open.has(g.key)).slice(0,6)
}
function wallPanel(){
 const over=finished(),all=moving(),n=countdown(),crew=crewNow(),busy=crew.filter(c=>c.state==='working').length
 // A worker with no task on the board gets a tile of its own. Everyone who is working comes first.
 const taken=new Set(all.flatMap(g=>crewOf(g).map(c=>c.key))),solo=crew.filter(c=>!taken.has(c.key)).sort(byRank)
 // A game with a build to play keeps a tile, also when nobody is at work on it.
 const shown=new Set([...all.map(g=>buildFor(g.name)),...solo.map(c=>buildFor(M.thing(c.thing),c.key))]),rest=extra.builds.filter(b=>!shown.has(b))
 const count=k=>all.filter(g=>sidesOf(g).includes(k)).length+solo.filter(c=>c.side===k).length+rest.filter(b=>(SIDE[b.who]||'claude')===k).length
 const live=g=>!!working(g).length
 const wall=[...all.filter(live).map(tile),...solo.filter(c=>c.state!=='asleep').map(crewTile),...all.filter(g=>!live(g)).map(tile),...rest.map(buildTile),...solo.filter(c=>c.state==='asleep').map(crewTile)]
 return `<div class="bar" role="group" aria-label="Show"><h2>In the works <em>${wall.length}</em></h2>${busy?`<span class="now"><i class="live" aria-hidden="true"></i>${busy} working</span>`:''}${[['','All',''],['claude','Claude',count('claude')],['gpt','ChatGPT',count('gpt')]].map(([k,l,c])=>`<button type="button" class="k-${k||'all'}" data-a="only:${k}" aria-pressed="${only===k}">${l}${c===''?'':` <b>${c}</b>`}</button>`).join('')}${n===null?'':'<span class="sticker">'+(n?n+(n===1?' day':' days')+' to January 11':'Launch day')+'</span>'}</div>
 <div class="tiles ${wall.length>8?'many':''}">${wall.join('')||info(tasks().length?'Everything open is waiting on you.':'Nothing open on the board.')}</div>
 ${over.length?`<div class="done"><h3>Finished lately</h3>${over.map(g=>`<button type="button" class="tile over ${only?'dim':''}" data-a="original:${e(g.list[0].id)}" aria-label="Finished: ${e(g.list[0].title)}"><span class="top"><b>✓ ${e(nameOf(g))}</b><small>${e(ago(g.list[0].at))}</small></span></button>`).join('')}</div>`:''}`
}
// Launches, passed reviews, finished tasks and hand-offs in one list, newest first.
function feedPanel(){
 const list=[],seen=new Set()
 const put=(id,at,what,a)=>{const t=taskById(id);if(t&&at&&!seen.has(id+what)){seen.add(id+what);list.push({t,at,what,a})}}
 for(const m of extra.marks||[])put(m.id,m.at,m.what==='live'?'went live':'passed review','thread:'+m.id+':'+m.seq)
 for(const t of done())put(t.id,t.at,'finished','original:'+t.id)
 for(const p of activity?.posts||[]){
  const t=taskById(p.id)
  if(t&&t.status!=='done'&&p.seq===t.version-1&&!(extra.marks||[]).some(m=>m.id===p.id&&m.seq===p.seq))put(p.id,p.at,SIDE[p.who]===side(t)?'updated by '+role(p.who):'moved to '+(t.turn==='spitz'?'you':role(t.turn)),'thing:'+p.id)
 }
 for(const b of extra.builds)list.push({name:b.thing,at:b.at,what:'has a new build to play',a:'build:'+b.key})
 const ICON={'has a new build to play':'▶','went live':'🚀','passed review':'🐾',finished:'✓'}
 list.sort((a,b)=>b.at-a.at)
 return `<div class="bar"><h2>Just happened</h2></div><div class="news">${list.slice(0,24).map(x=>`<button type="button" data-a="${e(x.a)}"><i aria-hidden="true">${ICON[x.what]||'›'}</i><span><b>${e(x.name||thingOf(x.t))}</b> ${e(x.what)}<small>${e(ago(x.at))}</small></span></button>`).join('')||info(pending||!extra.ready?'Reading the board…':'Nothing recent on record.')}</div>
 <div class="links">${visit?.shut&&gone().length?btn('back','While you were gone'):''}${btn('catch','Catch up')}${btn('trophies','Trophies')}${btn('mail','Star Mail')}${btn('pet','Pet the cat')}</div>`
}
// While you were gone: a card over the room after an absence, until it is put away.
let visit=null,allGone=false
const visitKey=()=>'office-visit:'+user
const keepVisit=()=>{try{localStorage.setItem(visitKey(),JSON.stringify(visit))}catch{}}
// Counts as a look only with the board on screen, and not while the big-screen show runs for the room.
function look(){
 if(!user||unavailable||!extra.ready||document.hidden||show)return
 let was=visit
 try{was=JSON.parse(localStorage.getItem(visitKey()))||visit}catch{}
 visit=W.look(was,Date.now())
 if(visit.back!==was?.back)allGone=false
 keepVisit()
}
const GONE={needs:['✋','needs you','need you'],hold:['↩','sent back for fixes','sent back'],stuck:['⚠','hand-off is stuck','stuck'],live:['🚀','went live','went live'],build:['▶','has a new build to play','new to play'],pass:['🐾','passed review','passed'],done:['✓','finished','finished']}
function gone(){
 if(!visit?.since||!extra.ready)return []
 const task=(kind,id,at,a,say='')=>{const t=taskById(id);return t&&{kind,id,at,a,name:thingOf(t),say}}
 return W.gather([
  ...decisions().map(t=>task('needs',t.id,askOf(t)?.at||t.at,'ask:'+t.id,askOf(t)?.question||'')),
  ...(extra.holds||[]).map(m=>task('hold',m.id,m.at,'thread:'+m.id+':'+m.seq)),
  ...[...extra.stuck.values()].map(p=>task('stuck',p.id,p.at,'thing:'+p.id)),
  ...launches().map(x=>({kind:'live',id:x.id,at:x.at,a:x.a,name:taskById(x.id)?thingOf(taskById(x.id)):'Launch',say:x.text})),
  ...extra.builds.map(b=>({kind:'build',id:b.key,at:b.at,a:'build:'+b.key,name:b.thing,say:b.note})),
  ...(extra.marks||[]).filter(m=>m.what==='pass').map(m=>task('pass',m.id,m.at,'thread:'+m.id+':'+m.seq)),
  ...done().map(t=>task('done',t.id,t.at,'original:'+t.id))],visit)
}
function awayPanel(){
 const list=gone()
 if(!list.length||visit.shut)return ''
 const count=W.KINDS.map(k=>[k,list.filter(x=>x.kind===k).length]).filter(x=>x[1]),few=allGone?list:list.slice(0,5)
 return `<div class="row"><h2>While you were gone <small>${e(W.span(visit))}</small></h2><button type="button" class="mini" data-a="gotit" aria-label="Put this away">×</button></div>
 <p class="sums">${count.map(([k,n])=>`<span class="g-${k}"><b>${n}</b> ${GONE[k][n===1&&k==='needs'?1:2]}</span>`).join('')}</p>
 <div class="news">${few.map(x=>`<button type="button" class="g-${x.kind}" data-a="${e(x.a)}"><i aria-hidden="true">${GONE[x.kind][0]}</i><span><b>${e(x.name)}</b> ${GONE[x.kind][1]}<small>${e(ago(x.at))}${x.say?' · '+e(brief(x.say,90)):''}</small></span></button>`).join('')}</div>
 ${!extra.marks?info('Review results could not be read just now.'):extra.reach>visit.since?info('Only the newest review results were read. Older ones may be missing.'):''}
 <div class="pair">${list.length>few.length?btn('allgone','All '+list.length):''}${btn('gotit','Got it','gold')}</div>`
}
function thingBody(g){
 return buildBox(buildFor(g.name))+crewOf(g).map(c=>`<section class="job t-${c.side}"><h3>${e(role(c.who))} · ${HOW[c.state]}</h3><p>${e(c.doing)}</p><p class="meta">${e(ago(c.seen))}</p></section>`).join('')+g.list.map(t=>{
  const x=says(t),mine=t.turn==='spitz'||!t.turn,f=flag(t)
  return `<section class="job t-${side(t)}"><h3>${e(t.title)}</h3><p class="meta">${e(withWho(t))}${t.at?' · '+e(ago(t.at)):''}${f?' · '+e(f[1]):''} · ${e(title(t.project))}</p>${x?.text?`<p>${e(x.text)}</p>`:''}
  <div class="acts">${t.remote?(mine?(askOf(t)?.elsewhere?'':btn('ask:'+t.id,'Read and answer','solid')):'')+btn('original:'+t.id,'Open the full task',mine&&!askOf(t)?.elsewhere?'':'solid')+btn('thread:'+t.id,'Timeline'):btn('open:'+t.id,'Open','solid')}</div></section>`
 }).join('')
}
function showThing(id){
 const g=things().find(g=>g.list.some(t=>t.id===id))
 if(!g)return message('That is no longer open on the board.')
 pop(nameOf(g),'<div data-thing="'+e(g.key)+'"></div>')
 updateHTML($('content').querySelector('[data-thing]'),thingBody(g))
 $('pop').scrollTop=0
}
// An open tile follows the board. It closes only when its own work is gone.
function followThing(){
 const card=$('pop').open&&$('content').querySelector('[data-crew]')
 if(card){
  const c=crewNow().find(c=>c.key===card.dataset.crew)
  if(!c){close();return message('That worker has gone home.')}
  $('popTitle').textContent=crewSays(c);swap(card,crewCard(c));return
 }
 const game=$('pop').open&&$('content').querySelector('[data-build]')
 if(game){
  const b=extra.builds.find(b=>b.key===game.dataset.build)
  if(!b){close();return message('That build was taken down.')}
  $('popTitle').textContent=b.thing;swap(game,buildCard(b));return
 }
 const box=$('pop').open&&$('content').querySelector('[data-thing]')
 if(!box)return
 const g=things().find(g=>g.key===box.dataset.thing)
 if(!g){close();return message('That is no longer open on the board.')}
 swap(box,thingBody(g))
}
// New words in an open card, with the reader's place and focus kept.
function swap(box,html){
 const on=document.activeElement?.dataset?.a,top=$('pop').scrollTop
 updateHTML(box,html)
 if(on&&!document.activeElement?.dataset?.a)[...$('content').querySelectorAll('[data-a]')].find(b=>b.dataset.a===on)?.focus({preventScroll:true})
 $('pop').scrollTop=top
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
 const mine=decisions(),later=waiting().filter(aside)
 return '<h2>'+(mine.length?'Needs you <em>'+mine.length+'</em>':'Nothing needs you')+'</h2>'+
 '<div class="asks '+(allAsks?'all':'')+'">'+mine.map(askCard).join('')+'</div>'+(mine.length>4&&!allAsks?btn('asks','Show '+(mine.length-4)+' more','full phone'):'')+(!mine.length&&partial?info('Counted from the latest 200 tasks.'):'')+
 (later.length?'<details class="set"><summary>Not now · '+later.length+'</summary>'+later.map(t=>`<button type="button" class="entry" data-a="unaside:${e(t.id)}"><span>${e(thingOf(t))}<small>Tap to bring it back</small></span></button>`).join('')+'</details>':'')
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
 if(a.elsewhere)return pop(t.turn?'Open the task':'Needs an owner',`<small class="meta">${e(title(t.project))}</small><h3>${e(t.title)}</h3>${says(t)?.text?`<p class="lead">${e(says(t).text)}</p>`:''}
 <p>${t.turn?'It is with you, but the newest post isn\u2019t a question. Read the full task before you answer.':'Nobody has this task yet. Open it to read the brief and pick who does it.'}</p>${btn('original:'+id,'Open the full task','gold full')}`)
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
 const test=M.memoryQuery(q),world=!q&&Number.isInteger(planet)?games()[planet]:null
 const entries=s.notes.map((a,j)=>({...a,id:'saved:'+j}))
 const matched=entries.filter(a=>q?test([a.title,a.body,notes[a.i][0],title(a.project)],[],true):world?world.about(a.title+' '+a.body):a.i===node)
 const groups=projectKeys().filter(k=>q?test([title(k),k]):world?world.about(title(k)):starFor(k)===node)
 const fields=t=>[title(t.project),t.title,t.project,t.id]
 const match=t=>q?test([...fields(t),assignment(t)],[],true):world?world.about(t.title):starFor(t.project)===node
 const hits=tasks().filter(match)
 const history=returns().filter(r=>q?test([...fields(taskById(r.id)),role(r.from),role(r.who),mailLabel(r)],[r.ask,r.reply]):
   !world&&node===11||match(taskById(r.id)))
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
 const found=q?K.search(extra.facts||[],q):{loose:false,list:(extra.facts||[]).filter(n=>!n.by&&(world?world.about(n.summary+' '+n.project.replace(/-/g,' ')):K.starOf(n)===node)).sort((a,b)=>rank(a)-rank(b)||K.recent(a,b)).map(n=>({n,missing:[],via:[]}))}
 const rest=matched.length+groups.length+hits.length+history.length+closed.length+posts.length,count=rest+found.list.length
 $('results').textContent=count+(count===1?' match':' matches')+(q?' across everything':world?' on this planet':' on this star')+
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
 const all=btn('galaxy','‹ All 21 games','full')
 if(planet==='all')return heading('Galaxy','All 21 games')+`<div class="list planets">${scene.worlds.map((_,i)=>i).sort((a,b)=>!!gameTasks(b).length-!!gameTasks(a).length).map(i=>{const open=gameTasks(i),you=open.filter(t=>side(t)==='spitz').length
  const on=crewNow().filter(c=>c.game===i&&c.state==='working')[0]
  if(on)return row('game:'+i,gameName(i),'Working now · '+on.doing)
  return row('game:'+i,gameName(i),!open.length?'Nothing open':counted(open.length,'open job')+' · '+(you?you+' with you':withWho(open[0])))}).join('')}</div>`+sep+starSelect(node)+btn('star:'+node,'Open this star','full')+btn('vault','Project history','full')
 if(planet!==null)return heading('Galaxy',gameName(planet))+list+sep+all+btn('note','＋ Save a note','full')
 return heading('Galaxy',notes[node][0])+list+sep+starSelect(node)+btn('note','＋ Save a note','full')+btn('vault','Project history','full')+all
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
// Redraw a panel only when it changed, and keep its scroll and focus.
function hold(el,html,part){
 if(rendered.get(el)===html)return
 const top=el.querySelector(part)?.scrollTop,on=el.contains(document.activeElement)&&document.activeElement.dataset.a
 updateHTML(el,html)
 if(top)el.querySelector(part).scrollTop=top
 if(on)[...el.querySelectorAll('[data-a]')].find(b=>b.dataset.a===on)?.focus({preventScroll:true})
}
function render(refresh=false){
 if(!ready)return
 dirty=true
 const open=tasks()
 const crew=crewNow()
 sceneData={...season(),crew:crew.filter(c=>c.side!=='spitz').sort(byRank).slice(0,15),ships:crew.filter(c=>c.state==='working'),trophies:launches().length,days:countdown(),counts:{mail:returns().length,claude:open.filter(t=>t.turn==='claude_thread').length,gpt:open.filter(t=>t.turn==='chatgpt_chat').length,decisions:decisions().length},
   games:mode==='galaxy'?scene.worlds.map((_,i)=>({name:gameName(i),you:gameTasks(i).filter(t=>side(t)==='spitz').length})):[]}
 $('tabs').innerHTML=TABS.map(k=>`<button data-a="${k}" aria-pressed="${mode===k}">${k==='office'?'Office':k==='galaxy'?'Galaxy':pages[k]}</button>`).join('')
 $('scope').textContent=source+(partial?' · Latest 200 tasks':'')+' / '+(mode==='galaxy'?(extra.facts?extra.facts.length+' reviewed notes · ':'')+s.notes.length+' of your own':mode==='void'?counted(s.ideas.length,'idea'):tasks().length+(unavailable?' local assignments':' open assignments'))
 $('title').textContent=pages[mode]
 document.body.dataset.mode=mode;searching=mode==='galaxy'&&!!query();document.body.classList.toggle('finding',searching)
 const visual=['office','galaxy','void'].includes(mode)
 $('visual').hidden=!visual;$('tools').hidden=!visual;$('table').hidden=visual
 $('wall').hidden=$('feed').hidden=mode!=='office'||unavailable
 const back=mode==='office'&&!unavailable?awayPanel():''
 $('away').hidden=!back;hold($('away'),back,'.news')
 if(unavailable){updateHTML($('wall'),'');updateHTML($('feed'),'')}
 else if(mode==='office'){hold($('wall'),wallPanel(),'.tiles');hold($('feed'),feedPanel(),'.news')}
 $('tools').innerHTML=(mode==='office'?[]:mode==='galaxy'?[['galaxy','All games'],['star:0','Locker'],['star:5','Arcade'],['star:9','Checkpoint'],['star:6','Studio'],['star:11','Handoffs']]:[['focus','New idea'],['projects','Projects']]).map(([a,t])=>btn(a,t)).join('')
 $('caption').textContent=mode==='void'?'Choose a star to open an idea':''
 $('pause').textContent=paused?'▶':'Ⅱ';$('pause').setAttribute('aria-label',paused?'Resume animation':'Pause animation')
 $('table').innerHTML=mode==='projects'?projectList():mode==='now'?queue():''
 if(!(refresh&&mode==='office'&&section==='catch'&&!unavailable&&$('digestBody'))){
  $('paper').innerHTML=mode==='office'?desk():mode==='projects'?projectPanel():mode==='now'?taskPanel():mode==='galaxy'?galaxy():voidPanel()
  $('paper').scrollTop=0
 }
 // On a phone the Galaxy is wider than the screen. It opens on the Office, and a swipe shows the rest.
 const view=$('visual');if(mode!=='galaxy')centered=false;else if(!centered){centered=true;view.scrollLeft=(view.scrollWidth-view.clientWidth)/2}
 if($('digestBody'))updateCatch()
 if($('cards'))archiveList()
 const proj=document.querySelector('[data-kind="promote"] [name="project"]')
 if(proj)$('newtitle').hidden=!!proj.value
 // A desk changed in another tab still follows the board. It only stops taking edits, and its links stay off.
 if(stale)document.querySelectorAll('a').forEach(a=>a.removeAttribute('href'))
}
function tick(ts){
 const dt=last?Math.min(.1,(ts-last)/1000):0
 born||=ts;if(external.length||ts-born>2500)scene.load(mode)
 stepShow(ts)
 if(dirty||!paused&&ts-last>=40){
  last=ts;dirty=false
  if(!paused)clock+=dt
  if(!$('visual').hidden){
   const o={...sceneData,wait:sceneData.counts?.decisions||0,hover,pause:paused,game:planet,count:s.ideas.length}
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
   // The picture is painted at the size it is shown.
   const art=$('art'),r=art.getBoundingClientRect(),need=Math.max(r.width/1440,r.height/900)*(window.devicePixelRatio||1)
   const size=need>0?Math.min(1,Math.ceil(need*8)/8):1,wide=Math.round(1440*size)
   if(art.width!==wide){art.width=wide;art.height=Math.round(900*size)}
   o.size=size;o.plain=mode==='office'&&r.width<800 // Desk names are only drawn where they can be read.
   if(show){o.quiet=quietShow;o.cam=show.cam;o.plain=true;o.hover='';o.step=null;o.wait=0;o.games=o.games.map(g=>({...g,you:0}));if(show.now?.game>=0&&mode==='galaxy')o.game=show.now.game}
   scene.draw(mode,clock,o)
  }
 }
 requestAnimationFrame(tick)
}

// December and the first days of January. The night of New Year gets fireworks.
function season(d=new Date()){
 const m=d.getMonth(),n=d.getDate()
 return {season:m===11||m===0&&n<6?'winter':m===9&&n>9?'pumpkins':'',party:m===11&&n===31||m===0&&n===1}
}
// The big-screen show: the room and the Galaxy by turns, one worker at a time, with what each is doing.
// With motion off it cuts between still pictures.
// A picture keeps no words. It knows whose they are and asks for them again: what tells() returns is what the board says now,
// and null once there is nothing left to say, which ends the picture.
function shots(){
 if(unavailable)return [{view:'office',long:5,k:1.06,at:()=>[720,430],tells:()=>unavailable?{name:'spitz.dev',say:'Reconnecting…',side:'spitz'}:null}]
 const busy=()=>crewNow().filter(c=>c.state!=='asleep'),flies=c=>c.state==='working'&&c.game>=0
 const all=busy().sort((a,b)=>(a.game<0)-(b.game<0)||byRank(a,b)),flying=all.filter(flies),near=all.slice(0,4)
 const tells=(key,ok=()=>true)=>()=>{const c=busy().find(c=>c.key===key&&ok(c));return c?{name:c.thing,say:c.state==='needs'?role(c.who)+' · Waiting for Spitz':c.doing,side:c.side,game:c.game}:null}
 const room=near.map(c=>({view:'office',long:8,k:2.5,at:()=>scene.spotOf(c.key)||[720,430],lift:70,tells:tells(c.key,c=>scene.spotOf(c.key))})) // Places are known once the room is drawn.
 const sky=[...flying.filter(c=>!near.includes(c)),...flying.filter(c=>near.includes(c))].slice(0,4).map(c=>({view:'galaxy',long:8,k:2.3,at:now=>scene.worlds[now.game].slice(0,2),tells:tells(c.key,flies)}))
 const went=()=>{
  const x=launches().find(x=>x.at>Date.now()-7*DAY),t=x&&taskById(x.id),line=t&&says(t)
  return x?{name:'Went live',say:brief(line?.verdict==='live'?line.text:x.text,120),side:'spitz'}:null
 }
 const count=()=>{const n=busy().filter(c=>c.state==='working').length;return {name:'spitz.dev',say:n?counted(n,'AI worker')+' at work right now':'The studio is quiet',side:'spitz'}}
 return [{view:'office',long:10,k:1.06,at:()=>[720,430],tells:count},...room,{view:'office',long:8,k:2.2,at:()=>scene.trophies,tells:went},
  {view:'galaxy',long:10,k:1.05,at:()=>[720,450],tells:()=>({name:'The Galaxy',say:'21 games, one universe',side:'spitz'})},...sky]
}
async function startShow(){
 if(unavailable)return message('The board is not connected.')
 close();try{quietShow=!!localStorage.getItem('office-show-quiet')}catch{}
 show={back:mode,world:planet,list:[],n:-1,t0:0,cam:{x:720,y:450,k:1},shot:null,now:null,ts:0}
 document.body.classList.add('show');$('showbar').hidden=$('lead').hidden=false
 curtain(true);$('showbar').lastElementChild.focus({preventScroll:true})
 const mine=show
 try{await document.documentElement.requestFullscreen?.()}catch{} // A phone keeps it inside the page.
 if(show!==mine){if(!show&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});return}
 void awake()
}
// Nothing behind the show can be reached with the keyboard.
const curtain=on=>{for(const el of [...document.querySelectorAll('header,footer,aside,#wall,#feed,#away,#tools,#table')])el.inert=on}
// The browser lets the screen sleep again after a tab was hidden, so ask each time it comes back.
async function awake(){
 const mine=show
 if(!mine||document.hidden)return
 try{const lock=await navigator.wakeLock?.request('screen');if(show===mine)mine.lock=lock;else lock?.release()}catch{}
}
document.addEventListener('visibilitychange',()=>{void awake();if(ready&&!document.hidden){const was=visit?.back;look();if(visit?.back!==was)repaint({},pick())}})
function endShow(){
 if(!show)return
 const {back,world,lock}=show;show=null
 curtain(false);close();$('cardName').textContent=$('cardSay').textContent=''
 lock?.release?.().catch(()=>{})
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 document.body.classList.remove('show','dip');$('card').hidden=$('showbar').hidden=$('lead').hidden=true
 mode=back;planet=world;centered=false;look();render();$('showgo').focus({preventScroll:true})
}
function drawCard(){
 const s=show?.shot,now=show?.now
 $('card').hidden=!now||quietShow;$('words').textContent=quietShow?'Show words':'Hide words'
 $('cardName').textContent=now?.name||'';$('cardSay').textContent=now?.say||''
 if(!now)return
 $('card').className='t-'+now.side+(s.view==='galaxy'&&s.k>2&&s.at(now)[1]>520?' high':'') // Out of the way of the planet it talks about.
 $('lead').textContent=quietShow?'':new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})
}
// The words follow the board while a picture is up: on every read, and each second, since a worker can also go quiet by the clock.
function retell(){
 if(!show?.shot)return
 const now=show.shot.tells(),before=JSON.stringify(show.now)
 if(!now){show.shot=show.now=null;drawCard();dirty=true;return stepShow(show.ts)}
 show.now=now
 if(JSON.stringify(now)!==before){drawCard();dirty=true}
}
const ease=x=>x<.5?4*x*x*x:1-(2-2*x)**3/2
function stepShow(ts){
 if(!show)return
 show.ts=ts
 if(!show.shot||(ts-show.t0)/1000/show.shot.long>=1){
  // Pictures with nothing left to say are skipped. Every list starts with one that always has something.
  let next,now
  do{
   if(++show.n>=show.list.length){show.list=shots();show.n=0}
   next=show.list[show.n];now=next.tells()
  }while(!now)
  const cut=!show.was||next.view!==mode
  show.from=cut?null:{...show.cam};show.shot=next;show.now=now;show.was=true;show.t0=show.told=ts
  if(cut){mode=next.view;planet='all';render();document.body.classList.remove('dip');void $('art').offsetWidth;document.body.classList.add('dip')}
  drawCard();dirty=true
 }else if(ts-show.told>=1000){show.told=ts;const was=show.shot;retell();if(show.shot!==was)return}
 const s=show.shot,q=Math.min(1,(ts-show.t0)/1000/s.long),[x,y]=s.at(show.now),to={x,y:y-(s.lift||0),k:s.k}
 if(paused){show.cam=to;return}
 const a=show.from||{x:720,y:450,k:1},m=show.from?ease(Math.min(1,q*s.long/2.4)):1,push=1+.05*q
 show.cam={x:a.x+(to.x-a.x)*m,y:a.y+(to.y-a.y)*m,k:(a.k+(to.k-a.k)*m)*push}
}
document.addEventListener('fullscreenchange',()=>{if(show&&!document.fullscreenElement)endShow()})

function go(view,world=view==='galaxy'?'all':null){planet=world;close();$('search').value='';factLimit=8;allAsks=false;mode=view;section='home';play=null;hover='';memo=null;idea='';render()}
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
 if(k==='asks'){allAsks=true;return render(true)}
 if(k==='thing')return showThing(v)
 if(k==='crew')return showCrew(v)
 if(k==='play')return // The link opens itself.
 if(k==='build')return showBuild(v)
 if(k==='allgone'){allGone=true;render(true);return $('away').querySelector('.news button:nth-child(6)')?.focus()}
 if((k==='gotit'||k==='back')&&visit){visit.shut=k==='gotit';keepVisit();render(true);return (k==='back'?$('away').querySelector('.news button'):$('feed').querySelector('[data-a="back"]'))?.focus({preventScroll:k!=='back'})}
 if(k==='show')return show?endShow():startShow()
 if(k==='words'){quietShow=!quietShow;try{localStorage.setItem('office-show-quiet',quietShow?'1':'')}catch{};return drawCard()}
 if(k==='only'||mode==='office'&&['gpt','claude','decisions'].includes(k)){
  if(k==='decisions')return $('paper').querySelector('.read')?.focus()
  const to=k==='only'?v:k
  only=only===to?'':to;return render(true)
 }
 if(k==='open'&&taskById(v))return showThing(v)
 if(k==='clear'){$('search').value='';planet='all';render();return $('search').focus()}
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
 if(k==='pet'){scene.pet(clock);dirty=true;if(decisions().length)return message(counted(decisions().length,'thing')+' for you. The cat is keeping watch.');return message('All clear. The cat is off duty.')}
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
 if(k==='star'){node=Number(v);go('galaxy',null)}
 if(k==='game'){node=3;go('galaxy',Number(v))}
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
  await commit(x=>M.remember(x,'',d.title,d.body,i));node=i;go('galaxy',null);return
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
document.addEventListener('keydown',ev=>{
 if(show&&ev.key==='Escape'){ev.preventDefault();return endShow()}
 if(ev.target.id==='search'&&ev.key==='Enter'){ev.preventDefault();ev.target.blur()}})
document.addEventListener('change',ev=>{
 if(ev.target.name==='digestProject'){
  focusProject=ev.target.value;render()
  $('paper').querySelector('[name="digestProject"]')?.focus({preventScroll:true})
 }
 if(ev.target.name==='node'&&ev.target.closest('#paper')&&mode==='galaxy'){node=+ev.target.value;planet=null;render()}
 if(ev.target.name==='project'&&ev.target.closest('[data-kind="promote"]'))$('newtitle').hidden=!!ev.target.value
})
// On a short screen the room fills its frame and the sky is trimmed, so undo the same scaling here.
function at(ev){
 const r=canvas.getBoundingClientRect(),fit=getComputedStyle(canvas).objectFit
 const k=fit==='cover'?Math.max(r.width/1440,r.height/900):Math.min(r.width/1440,r.height/900)
 // object-position in theme.css: centered across, and .3 down when the room is trimmed.
 return scene.find((ev.clientX-r.left-r.width/2)/k+720,(ev.clientY-r.top-(r.height-900*k)*(fit==='cover'?.3:.5))/k)
}
canvas.addEventListener('pointermove',ev=>{if(show)return;const on=at(ev)||'';if(on===hover)return;hover=on;canvas.style.cursor=on?'pointer':'default';dirty=true})
canvas.addEventListener('pointerleave',()=>{if(!hover)return;hover='';canvas.style.cursor='default';dirty=true})
canvas.addEventListener('click',safe(ev=>show?endShow():handle(at(ev))))
// Only volatile, normalized rows enter the view. Local content remains account-scoped.
function receive(d){
 const old=pick(),before=external,prior=JSON.stringify([external,activity,pending]),was=unavailable
 rev=d.rev
 try{external=M.board(d.rows);unavailable=false}
 catch{external=[];unavailable=true}
 if(unavailable){clearTimeout(timer);$('toast').hidden=true;$('toast').textContent='';vault.invalidate();extra=blank();keepShots([]);shownExtra='';scene.forget();sending?.done({error:'The board connection dropped. Refresh before trying again.'})}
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
 if(unavailable){play=null;close();$('content').textContent='';if(show){show.shot=show.now=null;show.list=[];show.n=-1;show.was=false;drawCard()}}
 followThing()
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
 if(d.view==='galaxy'||d.view==='office'){mode=d.view;planet='all'}
 if(d.focus){
  const t=external.find(t=>t.id===d.focus)
  if(t&&t.status!=='done'){taskId=t.id;filter='All';mode='now'}
  else if(t){mode='projects';current=t.project}
 }
 if(!$('vault')&&!$('content').querySelector('[data-ask],[data-fact],[data-thing],[data-crew],[data-build]')&&old?.remote&&!external.some(t=>t.id===old.id&&t.version===old.version))close()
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
 extra={builds:Array.isArray(d.builds)?d.builds:[],holds:Array.isArray(d.holds)?d.holds:[],reach:Number(d.reach)||0,crew:Array.isArray(d.crew)?d.crew:[],stuck:new Map((d.stuck||[]).map(p=>[p.id,p])),facts:Array.isArray(d.facts)?K.link(d.facts):null,asks:new Map((d.asks||[]).map(a=>[a.id,a])),lines:new Map((d.lines||[]).map(l=>[l.id,l])),marks:Array.isArray(d.marks)?d.marks:null,gaps:Number(d.gaps)||0,ready:true}
 keepShots(extra.builds);look();react()
 const raw=JSON.stringify([d.facts,d.asks,d.lines,d.marks,d.gaps,d.crew,d.stuck,d.holds,d.reach,d.builds,[...pics.keys()],visit?.back,Math.floor(Date.now()/3e5)]) // Ages move on by themselves.
 if(raw===shownExtra)return
 shownExtra=raw;repaint({},pick());followThing();retell()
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
 if(m.at>(visit?.back||0)||!awayPanel())message((m.what==='live'?'Went live: ':'Passed review: ')+brief(taskById(m.id).title,70))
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
