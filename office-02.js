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
function attachStudio(button,account,openOriginal,galaxy,refresh,detail,readMemory){
 const host=location.origin,accept=officeLedger()
 let frame=null,snapshot=null,opened=false,focus='',view='',rev=0,at=0,disabled=false,expiry
 const shell=document.createElement('dialog')
 shell.setAttribute('aria-label','Spitz Studio')
 shell.style.cssText='background:#0c0c19;color:#ffedcb;border:1px solid #63546e;border-radius:16px;width:98vw;height:97dvh;padding:0;max-width:1600px;max-height:97dvh;overflow:hidden'
 const back=document.createElement('button')
 back.textContent='‹ Return to dashboard'
 back.style.cssText='background:#21192c;color:#fff0d0;height:42px;width:100%;border:none;font-weight:bold;cursor:pointer'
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
  frame.style.cssText='border:0;display:block;width:100%;height:calc(100% - 42px)'
  frame.src='./studio-office-02.html'
  shell.append(frame);shell.showModal()
 }
 shell.onclose=()=>{if(shell.open)return;generation++;pending=false;activity=null;frame?.remove();frame=null;opened=false;focus=''}
 window.addEventListener('message',ev=>{
  if(disabled||!frame||!shell.open||ev.origin!==host||ev.source!==frame.contentWindow)return
  if(ev.data?.type==='one-memory-read')void readProject(ev.data)
  if(ev.data?.type==='one-memory-stop')memoryJob++
  if(ev.data?.type==='one-ready'&&!opened){
   opened=true
   if(Date.now()-at>=65000){sync(null);refresh()}
   else {enrich();send()}
  }
  if(ev.data?.type==='one-refresh'&&opened&&!pending&&ev.data.rev===rev)refresh()
  if(ev.data?.type==='one-open'&&opened&&ev.data.rev===rev&&Date.now()-at<65000&&
     snapshot?.some(x=>x.id===ev.data.id&&x.version===ev.data.version)){
    shell.close();openOriginal(ev.data.id)
  }
 })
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
  if(!next||JSON.stringify(next)!==JSON.stringify(snapshot))activity=null
  if(memoryProject&&SpitzMemory.changed(snapshot,next,memoryProject)){memoryJob++;memoryProject=''}
  snapshot=next;at=Date.now()
  if(snapshot)expiry=setTimeout(()=>sync(null),65000)
  enrich();send();return !!snapshot
 }
 sync.dispose=()=>{
  disabled=true;generation++;pending=false;activity=null;clearTimeout(expiry);snapshot=null;frame?.remove();frame=null
  if(shell.open)shell.close()
  button.disabled=true;if(galaxy)galaxy.disabled=true
 }
 return sync
}
