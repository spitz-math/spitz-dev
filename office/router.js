/* Spitz.dev local routing. No transports or permission grants. */
(function (host) {
'use strict'
const destinations={chatgpt_chat:'ChatGPT',claude_thread:'Claude'}
const short=(s,n=128)=>typeof s==='string'&&s.length>0&&s.length<=n&&s===s.trim()&&!/[\x00-\x1f\x7f]/.test(s)
const key=s=>short(s)&&/^[a-z0-9][a-z0-9._-]*$/i.test(s)&&!(s in Object.prototype)
const allowed=x=>Object.hasOwn(destinations,x)
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x)
function thread(value,turn){
 if(value==='')return ''
 if(!short(value,260)||!allowed(turn))throw Error('Use a direct conversation URL.')
 const pattern=turn==='chatgpt_chat'?/^https:\/\/chatgpt\.com\/(?:g\/g-[a-zA-Z0-9_-]+\/)?c\/([a-f0-9-]+)\/?$/:/^https:\/\/claude\.ai\/chat\/([a-f0-9-]+)\/?$/
 const id=pattern.exec(value)?.[1]
 if(!id||!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id))throw Error('Use a direct '+destinations[turn]+' conversation link, without search or share parameters.')
 return value.replace(/\/$/,'')
}
function fresh(){return {rev:0,projects:{},leases:{},done:{},seen:{},rounds:{},assignments:{},reviews:{}}}
function valid(t){return t&&key(t.id)&&key(t.project)&&Number.isSafeInteger(t.version)&&t.version>0&&['open','blocked','done'].includes(t.status)}
function save(s,id,p){
 if(!key(id)||!['ChatGPT','Claude','Unassigned'].includes(p.owner))throw Error('Check the project key and owner.')
 for(const field of ['build','context','next'])if(p[field]!==''&&!short(p[field],field==='build'?150:600))throw Error('Use short, single-line handoff notes.')
 const out={owner:p.owner,build:p.build,context:p.context,next:p.next}
 for(const role of Object.keys(destinations)){
   out[role]=thread(p[role],role)
   if(out[role]&&Object.entries(s.projects).some(([k,v])=>k!==id&&v[role]&&v[role].split('/').pop()===out[role].split('/').pop()))throw Error('That chat is already bound to another project.')
 }
 if(s.leases[id])throw Error('Resolve this project’s active assignment before changing its destination.')
 s.projects[id]=out
}
function ref(t){return t.id+'@'+t.version}
function route(s,t,now=Date.now()){
 const result=(state,reason,link='')=>({state,reason,link})
 if(!valid(t)||!Number.isFinite(now))return result('Hold','Incomplete task identity or version.')
 const p=s.projects[t.project],l=s.leases[t.project],prior=s.seen[t.id]
 if(prior&&(prior.project!==t.project||prior.version>t.version||prior.version===t.version&&(prior.turn!==t.turn||prior.status!==t.status)))return result('Hold','The task changed or the snapshot is stale.')
 if(t.status==='done')return result('Closed','Task complete.')
 if(t.turn==='spitz')return result('Decision','Assigned directly to Spitz.')
 if(t.status==='blocked'){
   let link=''
   if(allowed(t.turn)&&p?.[t.turn])try{link=thread(p[t.turn],t.turn)}catch{}
   return result('Blocked','Resolve the blocker on the original task.',link)
 }
 if(!allowed(t.turn))return result('Hold','Worker or unknown destination. No automatic action.')
 if(s.done[ref(t)])return result('Recorded','This version has a local receipt.')
 if(l){
   if(l.ref!==ref(t))return result('Locked','A different assignment holds this project.')
   if(l.turn!==t.turn||l.build!==p?.build)return result('Hold','The saved assignment differs.')
   return now-l.at>=1800000?result('Stalled','30 minutes elapsed. Verify progress before releasing.'):result('Reserved','Reserved locally. Delivery is unconfirmed.')
 }
 if(!p||!p[t.turn])return result('Unlinked','Register the '+destinations[t.turn]+' conversation.')
 if(p.owner==='Unassigned'||!p.build||!p.next||!p.context)return result('Incomplete','Save the owner, build, context and next action.')
 const review=s.reviews?.[t.id]
 if(review?.version===t.version)return result('Recorded','A review is already recorded.')
 if(review?.verdict==='revise'&&p.build===review.build)return result('Hold','A revision needs a different build.')
 if(s.rounds[t.id]>=3)return result('Hold','Three review rounds recorded. Recheck scope.')
 let url
 try{url=thread(p[t.turn],t.turn)}catch{return result('Hold','Invalid destination.')}
 return result('Ready','A destination is registered. Delivery is manual.',url)
}
function observe(s,rows){
 const ids=new Set()
 for(const t of rows){
   if(!valid(t)||ids.has(t.id))throw Error('Missing or duplicate task identity.')
   ids.add(t.id)
   const old=s.seen[t.id]
   if(old&&(old.project!==t.project||old.version>t.version||old.version===t.version&&(old.turn!==t.turn||old.status!==t.status)))throw Error('Conflicting task snapshot.')
   s.seen[t.id]={version:t.version,project:t.project,turn:t.turn,status:t.status}
 }
}
function reserve(s,t,now=Date.now()){
 const v=route(s,t,now)
 if(v.state!=='Ready')throw Error(v.reason)
 observe(s,[t])
 s.leases[t.project]={ref:ref(t),id:t.id,turn:t.turn,build:s.projects[t.project].build,at:now}
}
function resolve(s,t,how,digest){
 const l=s.leases[t.project]
 if(!l||l.ref!==ref(t)||l.turn!==t.turn)throw Error('The active assignment differs.')
 if(how==='record'){
   if(!hash(digest)||s.seen[t.id]?.version!==t.version||s.done[ref(t)])throw Error('Check the exact version and evidence hash.')
   s.done[ref(t)]=digest;s.rounds[t.id]=(s.rounds[t.id]||0)+1
 }else if(how!=='release')throw Error('Unknown action.')
 delete s.leases[t.project]
}
function review(s,t,verdict,digest){
 if(!['clear','revise','question'].includes(verdict))throw Error('Unknown verdict.')
 resolve(s,t,'record',digest)
 const next={clear:'Check coverage',revise:'Reproduce and fix',question:'Clarify scope'}[verdict]
 s.reviews[t.id]={version:t.version,build:s.projects[t.project].build,verdict,next}
 return next
}
function assign(s,t){
 if(!valid(t)||!short(t.title,150)||(!allowed(t.turn)&&t.turn!=='spitz'))throw Error('Use a task key, title and positive integer version.')
 if(!Object.hasOwn(s.projects,t.project))throw Error('Register the project first.')
 if(s.leases[t.project]||t.id.startsWith('sample-'))throw Error('Select an available project and a unique task key.')
 const existing=s.assignments[t.id]
 if(existing&&existing.version>=t.version)throw Error('Use a newer version of the task.')
 observe(s,[t]);s.assignments[t.id]={id:t.id,title:t.title,turn:t.turn,project:t.project,status:t.status,version:t.version}
}
function packet(s,t){
 if(!valid(t)||!allowed(t.turn))throw Error('No chat handoff for this task.')
 const p=s.projects[t.project]
 if(!p?.build||!p.context||!p.next||p.owner==='Unassigned')throw Error('Complete project context first.')
 return JSON.stringify({schema:1,project:t.project,task:t.id,version:t.version,turn:t.turn,owner:p.owner,build:p.build,context:p.context,next:p.next,rounds:s.rounds[t.id]||0,lastReview:s.reviews[t.id]||null,
 assignment:t.remote?'':t.title||'',
 memories:(s.notes||[]).filter(n=>n.project===t.project).slice(0,5).map(({title,body})=>({title,body})),
 authority:'Context only. Verify task, scope and build before work. No approval or release.'})
}
async function sha(str){
 if(!globalThis.crypto?.subtle)throw Error('Use a secure browser context for SHA-256.')
 const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str))
 return Array.from(new Uint8Array(buf),n=>n.toString(16).padStart(2,'0')).join('')
}
async function verify(raw,pin,s,t){
 if(!hash(pin)||await sha(raw)!==pin||raw!==packet(s,t))throw Error('Handoff or checkpoint differs.')
 return true
}
function transact(db,user,rev,change){
 return new Promise((ok,fail)=>{
   const tx=db.transaction('registry','readwrite'),os=tx.objectStore('registry'),get=os.get(user)
   let error,state
   get.onsuccess=()=>{
     try{
       state=get.result||fresh()
       if(state.rev!==rev)throw Error('Another tab saved changes. Reload before continuing.')
       if(change(state)?.then)throw Error('Update must be synchronous.')
       state.rev++
       os.put(state,user)
     }catch(e){error=e;tx.abort()}
   }
   tx.onabort=()=>fail(error||Error('Could not save local registry.'))
   tx.oncomplete=()=>ok(state)
 })
}
const api={fresh,save,thread,route,observe,ref,assign,review,reserve,resolve,packet,sha,verify,transact,destinations,valid,allowed}
if(typeof module!=='undefined'&&module.exports)module.exports=api
else host.SpitzRoutes=Object.freeze(api)
})(globalThis)
