// All data comes from the existing dashboard load. The optional detail read runs only while the view is open.
function officeLedger(){
 const seen=new Map()
 const key=v=>typeof v==='string'&&/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(v)&&!(v in Object.prototype)
 return rows=>{
  if(!Array.isArray(rows)||rows.length>200)return null
  const batch=new Map()
  for(const t of rows){
   if(!t||!key(t.id)||t.id.startsWith('local-')||!key(t.project)||!Number.isSafeInteger(t.version)||t.version<1||
    !['open','blocked','done'].includes(t.status)||typeof t.title!=='string'||!(t.turn===null||key(t.turn)))return null
   const {id,project,status,turn,version}=t
   const title=t.title.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,150)||'Untitled task'
   const o=seen.get(id)
   if(batch.has(id)||o&&(project!==o.project||version<o.version||version===o.version&&
       (status!==o.status||turn!==o.turn||title!==o.title)))return null
   const updated_at = typeof t.updated_at==='string' && Number.isFinite(Date.parse(t.updated_at)) ? t.updated_at : null
   // Keep the creation role and clock in the parent for first replies. Never read the brief here.
   const created_by = key(t.created_by) ? t.created_by : null
   const created_at = typeof t.created_at==='string' && Number.isFinite(Date.parse(t.created_at)) ? t.created_at : null
   batch.set(id,{id,title,project,status,turn,version,updated_at,created_by,created_at})
  }
  for(const [id,t] of batch)seen.set(id,t)
  return [...batch.values()]
 }
}
function officeFrameRows(snapshot){
 return snapshot?.map(({id,title,project,status,turn,version,updated_at})=>
   ({id,title,project,status,turn,version,updated_at})) ?? null
}
function attachStudio(button,account,openOriginal,galaxy,refresh,detail,readMemory,desk=null){
 const still=on=>{const page=document.documentElement;if(page?.style){page.style.overflow=on?'hidden':'';page.style.scrollbarGutter=on?'auto':''}}
 const host=location.origin,accept=officeLedger()
 let frame=null,snapshot=null,opened=false,focus='',view='',rev=0,at=0,disabled=false,expiry
 const shell=document.createElement('dialog')
 shell.setAttribute('aria-label','Spitz Studio')
 shell.style.cssText='background:#0b0c14;color:#f2f0f8;border:1px solid #35394a;border-radius:12px;width:98vw;height:97dvh;padding:0;max-width:none;max-height:97dvh;overflow:hidden'
 const back=document.createElement('button')
 back.textContent='‹ Return to dashboard'
 back.style.cssText='background:#161822;color:#d4dcf4;height:34px;width:100%;border:0;border-bottom:1px solid #35394a;font:600 14px "JetBrains Mono",monospace;cursor:pointer'
 back.onclick=()=>shell.close()
 shell.append(back);document.body.append(shell)
 let memoryJob=0,memoryProject=''
 async function readProject(d){
  if(!readMemory||!opened||!snapshot||d.rev!==rev||!Number.isSafeInteger(d.job)||
      !SpitzMemory.key(d.project)||Date.now()-at>=65000)return
  const target=frame,job=++memoryJob,project=d.project
  memoryProject=project
  const live=()=>memoryJob===job&&target===frame&&shell.open&&!disabled&&opened&&snapshot&&
    Date.now()-at<65000
  let data=null
  try{data=await readMemory(project,live)}catch{}
  if(live())target.contentWindow.postMessage({type:'one-memory',job:d.job,user:account,rev,data},host)
 }
 // Questions for Spitz, reviewed summaries and review results. Read apart from the board, so a slow or failed
 // read never holds the board back. The Office drops its copy whenever the board is lost.
 let extra=null,extraJob=0,extraBusy=false,extraFresh=true
 const sendExtra=()=>{
  if(!extra||!frame||!opened||!shell.open||disabled||!snapshot)return
  // Only what still matches this board goes out: questions at their exact version, and notes that were
  // read at this version of their task or later. The rest waits for the next read.
  const now=new Map(snapshot.map(t=>[t.id,t]))
  const asks=(extra.asks||[]).filter(a=>{const t=now.get(a.id);return t&&t.version===a.version&&t.status!=='done'&&(!t.turn||t.turn==='spitz')})
  const lines=(extra.lines||[]).filter(l=>{const t=now.get(l.id);return t&&t.version===l.version&&t.status!=='done'})
  const marks=extra.marks&&extra.marks.filter(m=>now.has(m.id)),holds=(extra.holds||[]).filter(m=>now.has(m.id))
  const facts=extra.facts&&extra.facts.filter(f=>!now.has(f.id)||f.version>=now.get(f.id).version)
  frame.contentWindow.postMessage({type:'one-extra',user:account,asks,lines,marks,holds,reach:extra.reach||0,facts,gaps:(extra.gaps||0)+(facts?extra.facts.length-facts.length:0),
   crew:extra.crew||[],builds:(extra.builds||[]).map(b=>({...b,shot:b.pic&&desk.shot?.(b.pic)||null})),stuck:(extra.stuck||[]).filter(p=>{const t=now.get(p.id);return t&&t.status!=='done'&&p.seq<t.version})},host)
 }
 let drawing=0
 const drawn=()=>{if(!drawing)drawing=setTimeout(()=>{drawing=0;sendExtra()},200)} // Pictures that come close together are shown together.
 async function readExtra(){
  if(!desk||!opened||!shell.open||!snapshot||disabled||extraBusy)return
  const job=++extraJob,fresh=extraFresh,base=snapshot
  extraBusy=true;extraFresh=false
  let data=null
  try{data=await desk.read(snapshot,fresh)}catch{}
  if(job!==extraJob)return
  extraBusy=false
  if(!opened||!shell.open||!snapshot||disabled)return
  extra=data;sendExtra()
  if(data?.builds?.some(b=>b.pic))void desk.pictures?.(data.builds,drawn).catch(()=>{})
  if(base!==snapshot)void readExtra() // The board moved while this was being read.
 }
 // One write at a time. The task has to match the board Spitz was looking at.
 let writing=false
 async function write(d){
  if(!desk||!Number.isSafeInteger(d.job))return
  const target=frame
  const reply=o=>{if(target===frame&&shell.open&&!disabled)target.contentWindow.postMessage({type:'one-done',user:account,job:d.job,...o},host)}
  if(writing)return reply({error:'Still sending the last one.'})
  if(!snapshot||Date.now()-at>=65000)return reply({error:'The board is not connected. Nothing was sent.'})
  writing=true
  try{
   if(d.type==='one-answer'){
    const t=snapshot.find(x=>x.id===d.id)
    if(!t||t.version!==d.version||t.status==='done'||t.turn!=='spitz')throw Error('The task changed first, so nothing was sent. Read it again.')
    await desk.answer(t,d);reply({ok:true})
   }else reply({ok:true,...await desk.create(d)})
  }catch(err){reply({error:err?.message||'Not sent. Try again.',taken:!!err?.taken})}
  writing=false
  refresh()
 }
 let generation=0, activity=null, pending=false
 const enrich=async()=>{
  if(!opened||!shell.open||!snapshot||disabled||pending)return
  const ticket=++generation
  pending=true
  const timeout=setTimeout(()=>{
    if(ticket!==generation)return
    generation++;pending=false;activity=null;send()
  },10000)
  let data
  try { data=await detail(snapshot) }catch{ data=null }
  clearTimeout(timeout)
  if(ticket!==generation||!shell.open||disabled)return
  pending=false;activity=data;send()
 }
 const send=()=>{
  if(!frame||!opened||!shell.open||disabled)return
  frame.contentWindow.postMessage({type:'one-board',user:account,rows:officeFrameRows(snapshot),focus,view,rev:++rev,at,activity,pending},host)
  focus='';view=''
 }
 const open=(id='',page='office')=>{
  if(shell.open||!account||disabled||location.protocol!=='https:')return
  focus=id;view=page;opened=false
  frame=document.createElement('iframe')
  frame.title='Spitz Studio'
  frame.allow='fullscreen; screen-wake-lock' // For the big-screen show.
  frame.style.cssText='border:0;display:block;width:100%;height:calc(100% - 34px)'
  frame.src='./studio-office-02.html'
  shell.append(frame);shell.showModal()
  still(true) // One scroll bar less, also behind the big-screen show.
 }
 shell.onclose=()=>{if(shell.open)return;still(false);try{sessionStorage.setItem('office-closed','1')}catch{}generation++;pending=false;activity=null;extraJob++;extraBusy=false;extra=null;extraFresh=true;desk?.reset();frame?.remove();frame=null;opened=false;focus=''}
 window.addEventListener('message',ev=>{
  if(disabled||!frame||!shell.open||ev.origin!==host||ev.source!==frame.contentWindow)return
  if(ev.data?.type==='one-memory-read')void readProject(ev.data)
  if(ev.data?.type==='one-memory-stop')memoryJob++
  if(['one-answer','one-create'].includes(ev.data?.type)&&opened)void write(ev.data)
  if(ev.data?.type==='one-ready'&&!opened){
   opened=true
   if(Date.now()-at>=65000){sync(null);refresh()}
   else {enrich();send();void readExtra()}
  }
  if(ev.data?.type==='one-refresh'&&opened&&!pending&&ev.data.rev===rev){extraFresh=true;refresh()}
  if(ev.data?.type==='one-open'&&opened&&ev.data.rev===rev&&Date.now()-at<65000&&
     (snapshot?.some(x=>x.id===ev.data.id&&x.version===ev.data.version)||
      snapshot&&!snapshot.some(x=>x.id===ev.data.id)&&desk?.known(ev.data.id))){
    shell.close();openOriginal(ev.data.id)
  }
 })
 // Back, or any link that moves the dashboard, shows the place it went to instead of moving it out of sight.
 window.addEventListener('hashchange',()=>{if(shell.open)shell.close()})
 button.onclick=()=>open()
 if(galaxy)galaxy.onclick=()=>open('','galaxy')
 document.addEventListener('click',ev=>{
  const a=ev.target.closest?.('a[href^="#one-route-"]')
  if(!a)return
  ev.preventDefault()
  const id=a.getAttribute('href').slice(11)
  if(snapshot?.some(t=>t.id===id))open(id)
  else open()
 },true)
 function sync(tasks){
  if(disabled)return false
  clearTimeout(expiry)
  generation++;pending=false
  const next=accept(tasks)
  if(!next||JSON.stringify(next)!==JSON.stringify(snapshot)){activity=null;extraFresh=true}
  if(memoryProject&&SpitzMemory.changed(snapshot,next,memoryProject)){memoryJob++;memoryProject=''}
  snapshot=next;at=Date.now()
  if(snapshot)expiry=setTimeout(()=>sync(null),65000)
  if(!snapshot){extraJob++;extraBusy=false;extra=null;desk?.reset()}
  enrich();send();sendExtra();void readExtra();return !!snapshot
 }
 sync.show=()=>open()
 sync.dispose=()=>{
  disabled=true;extraJob++;extra=null;desk?.reset();generation++;pending=false;activity=null;clearTimeout(expiry);snapshot=null;frame?.remove();frame=null
  if(shell.open)shell.close()
  button.disabled=true;if(galaxy)galaxy.disabled=true
 }
 return sync
}
