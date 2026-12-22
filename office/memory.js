// Read model for one authenticated project. Nothing here assigns work or authorizes a change.
;(function(root){
'use strict'
const key=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(x)&&!(x in Object.prototype)
const role=x=>['spitz','chatgpt_chat','claude_thread','openai_worker','claude'].includes(x)?x:'unknown'
const time=x=>typeof x==='string'&&/(Z|[+-]\d\d:\d\d)$/.test(x)&&Number.isFinite(Date.parse(x))
const line=(x,n)=>typeof x==='string'&&x.length<=n&&x.replace(/\u0085/g,' ').trim()&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(x)
const safe=x=>!/@|:\/\/|\b(?:bearer|password|secret|api[_ -]?key|access[_ -]?token|student[_ -]?id)\b|(?:sk-|ghp_|eyJ)[a-z0-9_-]{10}|github_pat_|AKIA[a-z0-9]{16}|www[.]|[(]?[0-9]{3}[)]?[ .-][0-9]{3}[ .-][0-9]{4}|\bstudent .{0,50}\bscor(?:e|ed)[: ]+[0-9]/i.test(x)
const check=(x,why='Incomplete project history')=>{if(!x)throw Error(why)}
const kinds=['decision','review','request','report','answer','question','note']
const types=['decision','build','test','document','context']
const ref=(id,seq)=>id+'~'+seq
const limit=20000
function assemble(project,tasks,posts,notes=null){
 check(key(project)&&Array.isArray(tasks)&&Array.isArray(posts)&&tasks.length+posts.length<=limit)
 const nodes=new Map(),last=new Map(),versions=new Map()
 for(const t of tasks){
  check(t.project===project&&key(t.id)&&!last.has(t.id)&&time(t.created_at)&&time(t.updated_at)&&
    Number.isSafeInteger(t.version)&&t.version>0&&['open','done','blocked'].includes(t.status))
  last.set(t.id,0);versions.set(t.id,t.version)
  const title=line(t.title,240)&&safe(t.title)?t.title:'Task '+t.id.slice(0,8)
  nodes.set(ref(t.id,0),{id:t.id,seq:0,title,at:t.created_at,kind:'task',who:role(t.turn),status:t.status,version:t.version})
 }
 for(const m of posts){
  const id=m.task_id,seq=m.seq
  check(last.has(id)&&Number.isSafeInteger(seq)&&seq===last.get(id)+1&&time(m.created_at))
  // Concurrent transactions can start in a different order from sequence allocation.
  const source=nodes.get(ref(id,0))
  last.set(id,seq)
  const kind=kinds.includes(m.kind)?m.kind:'post'
  nodes.set(ref(id,seq),{id,seq,title:source.title,at:m.created_at,kind,who:role(m.author),to:m.set_turn?role(m.set_turn):''})
 }
 for(const [id,n] of last)check(n===versions.get(id)-1)
 if(notes!==null){
  check(Array.isArray(notes)&&notes.length<=limit)
  for(const a of notes){
   const item=nodes.get(ref(a.task_id,a.seq))
   check(item&&item.seq===a.seq&&item.id===a.task_id&&!item.fact&&types.includes(a.category)&&
    line(a.summary,600)&&safe(a.summary)&&(a.build==null||typeof a.build==='string'&&safe(a.build)&&/^[a-z0-9._-]{1,80}$/i.test(a.build))&&
    (a.replaces==null||Number.isSafeInteger(a.replaces)&&a.replaces>=0&&a.replaces<a.seq),'Invalid reviewed record')
   item.fact={category:a.category,summary:a.summary,build:a.build||'',replaces:a.replaces??null}
  }
  for(const x of nodes.values())if(x.fact?.replaces!=null){
   const prior=nodes.get(ref(x.id,x.fact.replaces))
   check(x.fact.category==='decision'&&prior?.fact?.category==='decision'&&prior.replacedBy==null,'Conflicting decision history')
   prior.replacedBy=x.seq
  }
 }
 return {project,reviewed:notes!==null,items:[...nodes.values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||b.seq-a.seq||a.id.localeCompare(b.id))}
}
// The source tables remain authoritative. Verify page counts, contiguous sequences and a final
// version fence. A mixed snapshot, truncated read or account switch produces no partial graph.
async function load(sb,account,project,normalize=x=>x,live=()=>true){
 check(key(project)&&account)
 async function auth(){
  check(live());const r=await sb.auth.getUser()
  check(live()&&!r.error&&r.data?.user?.id===account)
 }
 async function pages(make,max){
  let total,rows=[]
  do{
   check(live())
   const r=await make().range(rows.length,rows.length+199)
   check(live()&&!r.error&&Array.isArray(r.data)&&Number.isSafeInteger(r.count)&&r.count>=0)
   check(r.count<=max,'Project too large for one view')
   total??=r.count
   check(total===r.count&&rows.length+r.data.length<=total&&(r.data.length||!total))
   rows.push(...r.data)
  }while(rows.length<total)
  return rows
 }
 await auth()
 const tasks=()=>pages(()=>sb.from('studio_tasks').select('id,project,title,version,status,turn,created_at,updated_at',{count:'exact'}).eq('project',project).order('id'),limit)
 const source=await tasks(),posts=[]
 check(source.every(t=>key(t.id)&&t.project===project))
 for(let n=0;n<source.length;n+=32){
  const ids=source.slice(n,n+32).map(t=>t.id)
  posts.push(...await pages(()=>sb.from('studio_messages').select('task_id,seq,kind,author,set_turn,created_at',{count:'exact'}).in('task_id',ids).order('task_id').order('seq'),limit-source.length-posts.length))
 }
 let notes=null
 try{
  notes=await pages(()=>sb.from('studio_memory_v1').select('task_id,seq,category,summary,build,replaces',{count:'exact'}).eq('project',project).order('task_id').order('seq'),limit)
 }catch{ /* An unavailable reviewed layer must never look like an empty, verified history. */ }
 const after=await tasks()
 check(JSON.stringify(source)===JSON.stringify(after))
 await auth()
 const rows=source.map(normalize),messages=posts.map(normalize)
 if(notes!==null){
  try{return assemble(project,rows,messages,notes)}
  catch{ /* Rebuild from scratch so no earlier annotation or replacement survives. */ }
 }
 return assemble(project,rows,messages)
}
function search(data,q='',filter='all'){
 const words=q.toLowerCase().trim().split(/\s+/).filter(Boolean)
 return data.items.filter(x=>{
  if(filter==='current'?(x.fact?.category!=='decision'||x.replacedBy!=null):
     filter==='reviewed'?!x.fact:filter!=='all'&&x.kind!==filter&&x.fact?.category!==filter)return false
  const text=[data.project,x.id,x.title,x.kind,x.who,x.to,x.status,x.fact?.summary,x.fact?.build,x.fact?.category].join(' ').toLowerCase()
  return words.every(w=>/^#\d+$/.test(w)?x.seq?'#'+x.seq===w:(x.title.match(/#\d+/g)||[]).includes(w):text.includes(w))
 })
}
function links(data,x){
 const out=[]
 function add(label,item){if(item&&item!==x&&!out.some(o=>o.item===item))out.push({label,item})}
 const at=seq=>data.items.find(i=>i.id===x.id&&i.seq===seq)
 if(x.replacedBy!=null)add('Replaced by',at(x.replacedBy))
 if(x.fact?.replaces!=null)add('Replaces',at(x.fact.replaces))
 if(x.seq)add('Task',at(0))
 else add('Latest post',at(x.version-1))
 if(x.seq>1)add('Previous',at(x.seq-1))
 add('Next',at(x.seq+1))
 if(x.fact?.build)for(const y of data.items)if(y.fact?.build===x.fact.build&&out.length<9)add('Same build',y)
 return out
}
// Portable copy contains only deliberately curated summaries and their provenance.
function pack(data){
 check(data.reviewed,'Reviewed records unavailable')
 return {format:'spitz-memory-1',project:data.project,records:data.items.filter(x=>x.fact).map(x=>({
  task_id:x.id,seq:x.seq,at:x.at,...x.fact
 }))}
}
// Keep user text in indented code. Only generated numeric anchors can become links.
function markdown(data){
 const items=new Map(data.items.map(y=>[ref(y.id,y.seq),y]))
 const doc=pack(data),rows=doc.records,ids=new Map(rows.map((x,i)=>[ref(x.task_id,x.seq),i+1]))
 const out=['# Spitz Memory','','    '+doc.project,'','Private source summaries. Check the original before acting.','']
 for(const [i,x] of rows.entries()){
  const item=items.get(ref(x.task_id,x.seq))
  out.push('## Record '+(i+1),'',x.category+(item.replacedBy!=null?' · replaced':''),'',
    '    '+x.task_id+' #'+x.seq+' · '+x.at,'','    '+x.summary,'')
  if(x.build)out.push('    Build '+x.build,'')
  for(const [label,seq] of [['Replaces',x.replaces],['Replaced by',item.replacedBy]]){
   if(seq!=null)out.push(label+' [[#Record '+ids.get(ref(x.task_id,seq))+']]','')
  }
 }
 return out.join('\n')
}
// Ignore unrelated changes and reordering within the dashboard's recent window.
function changed(before,after,project){
 if(!before||!after)return true
 const prior=new Map(before.map(t=>[t.id,t]))
 const now=new Map(after.map(t=>[t.id,t]))
 for(const t of after){
  if(t.project!==project)continue
  const old=prior.get(t.id)
  if(old?.project!==project||old.version!==t.version)return true
 }
 const missing=before.findIndex(t=>t.project===project&&now.get(t.id)?.project!==project)
 if(missing<0)return false
 // The dashboard returns the newest 200. Only ignore a trailing eviction
 // explained by newer arrivals, with overlapping rows to anchor the window.
 if(before.length!==200||after.length!==200)return true
 const arrivals=after.findIndex(t=>prior.has(t.id))
 return arrivals<before.length-missing||before.slice(missing).some(t=>now.has(t.id))
}
const api={line,safe,changed,assemble,load,search,links,pack,markdown,key,types}
if(typeof module!=='undefined')module.exports=api
else root.SpitzMemory=api
})(globalThis)
