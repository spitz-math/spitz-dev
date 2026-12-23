(function(g){
'use strict'
const R=g.SpitzRoutes||require('./router.js')
const check=(b,s)=>{if(!b)throw Error(s)}
const str=(s,n=150)=>{check(typeof s==='string'&&s.trim()&&s.length<=n&&!/[\u0000-\u001f]/.test(s),'Use a short, single-line entry.');return s.trim()}
const node=n=>{check(Number.isInteger(n)&&n>=0&&n<14,'Choose a star.');return n}
const base=(title)=>({build:'',context:title,next:'',owner:'Unassigned',chatgpt_chat:'',claude_thread:''})
const create=(s,id,title,i,p=base(title))=>{
 check(!Object.hasOwn(s.projects,id),'This project key is taken.')
 R.save(s,id,p);s.info[id]={title:str(title,60),i:node(i)}
}
function initial(){
 const s={...R.fresh(),info:{},ideas:[],notes:[],serial:0}
 create(s,'spitz-studio','Spitz Studio',6)
 return s
}
function add(s,title,n,project=''){
 check(!project||Object.hasOwn(s.projects,project),'Project not found.')
 const id='idea-'+(++s.serial)
 s.ideas.unshift({id,title:str(title),i:node(n),project})
 return id
}
function remember(s,project,title,body,n){
 if(project)check(Object.hasOwn(s.projects,project),'Project not found.')
 s.notes.unshift({title:str(title),body:str(body,600),i:node(n),project,time:Date.now()})
}
function promote(s,id,project,turn,title){
 const idea=s.ideas.find(x=>x.id===id)
 check(idea,'Already moved or missing.')
 if(!project){
  project='project-'+(++s.serial)
  create(s,project,title,idea.i)
 }
 check(R.allowed(turn)||turn==='spitz','Pick a destination.')
 const t={id:'local-'+(++s.serial),turn,project,status:'open',title:idea.title,version:1}
 R.assign(s,t);s.ideas=s.ideas.filter(x=>x.id!==id)
 remember(s,project,'From the Void',idea.title,s.info[project].i)
 return t
}
function decide(s,t,answer){
 check(t?.turn==='spitz'&&t.status==='open'&&s.assignments[t.id]?.version===t.version,'Only local open decisions can be filed.')
 remember(s,t.project,t.title,answer,s.info[t.project].i)
 R.assign(s,{...t,version:t.version+1,status:'done'})
}
function fileReview(s,t,verdict,digest,note){
 check(s.assignments[t.id]?.version===t.version,'Only local work can be filed here.')
 const step=R.review(s,t,verdict,digest)
 remember(s,t.project,t.title,verdict+' · '+str(note,420)+' · '+step,s.info[t.project].i)
 if(verdict==='clear')R.assign(s,{...t,version:t.version+1,status:'done'})
 else R.assign(s,{...t,version:t.version+1,turn:verdict==='question'?'spitz':t.turn==='claude_thread'?'chatgpt_chat':'claude_thread'})
}
function board(rows){
 check(Array.isArray(rows)&&rows.length<=200,'Board snapshot invalid.')
 const ids=new Set()
 return rows.map(t=>{
   check(R.valid(t)&&!ids.has(t.id)&&!t.id.startsWith('local-'),'Conflicting board rows.')
   ids.add(t.id)
   return {id:t.id,title:(typeof t.title==='string'?t.title.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,150):'')||'Untitled task',project:t.project,status:t.status,turn:t.turn,version:t.version,at:Date.parse(t.updated_at)||0,remote:true}
 })
}
// Use the previous summary only during a read, and only for unchanged rows.
// Narrow it on *each* update so a vanished then reappearing task starts fresh.
function digestHistory(previous,before,rows,activity,pending){
 if(!pending)return activity?.readable?
  {readable:true,posts:activity.posts,returns:activity.returns,limited:activity.limited}:null
 if(!previous)return null
 const versions=new Map(before.map(t=>[t.id,t.version]))
 const keep=new Set(rows.filter(t=>versions.get(t.id)===t.version).map(t=>t.id))
 const current=x=>keep.has(x.id)
 return {...previous,posts:previous.posts.filter(current),returns:previous.returns.filter(current)}
}
// The window applies to confirmed activity, never to outstanding work.
// Do not store a second board or infer a reply from a task's version.
function catchUp(rows,activity,at,hours,project=''){
 const index=new Map()
 for(const task of rows)if(!project||task.project===project){
  index.set(task.id,{task,last:null,replies:0})
 }
 const since=at-hours*3600000
 const inside=x=>x.at>=since&&x.at<=at&&index.has(x.id)
 let returns=0,updated=0
 if(activity?.readable){
  for(const post of activity.posts){
   if(!inside(post))continue
   const item=index.get(post.id)
   if(!item.last)updated++
   if(!item.last||item.last.seq<post.seq)item.last=post
  }
  for(const receipt of activity.returns)if(inside(receipt)){
   index.get(receipt.id).replies++
   returns++
  }
 }
 const groups={attention:[],blocked:[],recent:[]}
 for(const item of index.values()){
  const t=item.task
  if(t.status!=='done'&&(!t.turn||t.turn==='spitz'))groups.attention.push(item)
  else if(t.status==='blocked')groups.blocked.push(item)
  else if(item.last)groups.recent.push(item)
 }
 for(const list of Object.values(groups))list.sort((a,b)=>(b.last?.at??0)-(a.last?.at??0))
 return {groups,returns,updated}
}
// Treat a numbered reference as a whole sequence. #12 must never find #120.
function memoryQuery(query){
 const tokens=query.toLowerCase().trim().split(/\s+/)
 return (fields,sequences=[],saved=false)=>{
  const text=fields.join(' ').toLowerCase()
  const refs=saved?text.match(/#\d+/g)||[]:sequences.map(seq=>'#'+seq)
  return tokens.every(q=>/^#\d+$/.test(q)?refs.includes(q):text.includes(q))
 }
}
// The name of the thing a task is about, so five tasks about one game sit on one tile. Titles read "Name v3 • what to do".
const NOT_A_NAME=/^(review|opus [\d.]+|(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d+)$/i
const NOISE=/^(v\d[\w.]*|private|prelaunch|pre-launch|queue|ui|remake|rebuild|production|handoff|reliability|audit)$/i
const SMALL=/^(a|an|and|at|by|for|from|in|of|on|or|the|to|with)$/i
function thing(title){
 title=String(title??'').trim()
 const part=title.split(/\s*[•|·→]\s*|:\s+/).map(x=>x.trim()).filter(x=>/[\p{L}\p{N}]/u.test(x)).find(x=>!NOT_A_NAME.test(x))||title
 const head=part.replace(/^(\([^)]*\)\s*)+(?=\S)/,'').split(/[,()]/).map(x=>x.trim()).find(x=>/[\p{L}\p{N}]/u.test(x))||''
 let words=head.split(/\s+/)
 while(words.length>1&&NOISE.test(words[0]))words.shift()
 const stop=words.findIndex((w,i)=>i&&NOISE.test(w))
 if(stop>0)words=words.slice(0,stop)
 if(words.length>4&&!(words.length<6&&words.every(w=>/^[\p{Lu}\d]/u.test(w))))words=words.slice(0,3)
 while(words.length>1&&SMALL.test(words.at(-1)))words.pop()
 const [first,...rest]=words.join(' ')
 return first?first.toUpperCase()+rest.join(''):'Untitled task'
}
// One tile for each thing in a project, the last one that moved first. The same name in two projects is two things.
const thingKey=t=>(t.project||'')+'/'+thing(t.title).toLowerCase()
function wall(tasks){
 const by=new Map(),names=new Map()
 for(const t of tasks){
  const key=thingKey(t)
  if(!by.has(key)){const name=thing(t.title);by.set(key,{key,name,project:t.project,list:[]});names.set(name.toLowerCase(),(names.get(name.toLowerCase())||0)+1)}
  by.get(key).list.push(t)
 }
 const all=[...by.values()]
 for(const g of all){g.twin=names.get(g.name.toLowerCase())>1;g.list.sort((a,b)=>(b.at||0)-(a.at||0))}
 return all.sort((a,b)=>(b.list[0].at||0)-(a.list[0].at||0))
}
// The 21 games, in the order of the planets in scene.js. A few words are enough to know which one a task or note is about.
const GAMES=[/\brook (&|and) ruin\b/i,/\b(blitz|football buds)\b/i,/\bshift racer\b/i,/\bstar swarm\b/i,/\bsplat (carnival|range)\b/i,/\bgo fish\b/i,/\bsnake arena\b/i,
 /\bburger blaster\b/i,/\b(super )?jump man\b/i,/\bhill climb\b/i,/\bbrick breaker\b/i,/\bDash\b(?![ -]?board)/,/\bpinball\b/i,/\bfit check\b/i,
 /\bhoop buds\b/i,/\brocket buds\b/i,/\bburger shop\b/i,/\bmini golf\b/i,/\bSkate\b/,/\bpaint royale\b/i,/\bbrawl buds\b/i]
// Words that say what a job does, or which part of a game it touches. A heading with one of them is not the name of a game.
const JOB=/^(add|adjust|art|audio|balance|bug|bugs|build|change|check|clean|connect|controls|create|debug|design|draw|feel|finish|fix|fixes|help|hookup|improve|integration|investigate|keyboard|launch|leaderboard|locker|look|make|menu|merge|move|music|new|old|page|patch|pilot|plan|play|playtest|polish|prototype|qa|questions?|redo|refactor|release|remove|rename|replace|restore|retest|retune|reward|rewards|score|scores|scoring|screen|ship|sign-?in|sound|sounds|speed|swap|test|tests|title|tune|tuning|update|upgrade|write)$/i
// A new name for a game is learned only from a heading that is a name: two to four capitalized words around one game's name,
// with the rest of the title set apart from it. Such a heading also teaches its first two words.
function properName(title,word){
 const name=thing(title),words=name.split(' '),rest=String(title).trim().slice(name.length)
 if(words.length<2||words.length>4||!String(title).trim().startsWith(name)||rest.split(/[•|·→:,(]/)[0].split(/\s+/).some(w=>w&&!NOISE.test(w)))return ''
 if(!word.test(name)||GAMES.filter(g=>g.test(name)).length!==1||words.some(w=>JOB.test(w)||!/^[\p{Lu}\d&]/u.test(w)))return ''
 return name
}
function games(rows){
 // Only two plain words make an alias. "Rook &" is half of a name, not one.
 const plain=w=>/^[\p{L}\p{N}]+(['’-][\p{L}\p{N}]+)*$/u.test(w)
 const inside=n=>new RegExp('(?<![\\p{L}\\p{N}])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![\\p{L}\\p{N}])','iu')
 return GAMES.map(word=>{
  const own=rows.map(t=>[properName(t.title,word),t.at||0]).filter(([n])=>n).sort((a,b)=>b[1]-a[1])
  const names=[...new Set(own.map(([n])=>n.split(' ').slice(0,2)).filter(w=>w.every(plain)).map(w=>w.join(' ').toLowerCase()))].map(inside)
  return {name:own[0]?.[0]||'',about:text=>{text=String(text);return word.test(text)||names.some(n=>n.test(text))}}
 })
}
g.OneModel={games,thing,thingKey,wall,initial,add,promote,remember,decide,fileReview,board,create,base,catchUp,memoryQuery,digestHistory}
if(typeof module!=='undefined')module.exports=g.OneModel
})(globalThis)
