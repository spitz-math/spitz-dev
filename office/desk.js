// Dashboard side of the Office desk. The Office frame has no network access: it asks, and this file
// reads or writes through the signed-in dashboard connection. Row-level security and the task version
// check in studio_post_message stay in charge. Nothing here is stored on the device.
;(function(root){
'use strict'
const M=typeof module!=='undefined'&&module.exports?require('./memory.js'):root.SpitzMemory
const WHO={spitz:'Spitz',chatgpt_chat:'ChatGPT',claude_thread:'Claude',openai_worker:'ChatGPT worker',claude:'Claude worker'}
const CHATS=['claude_thread','chatgpt_chat']
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x)
const clean=s=>String(s??'').replace(/\r\n?/g,'\n').replace(/[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,' ')
const short=(s,n)=>{s=clean(s).replace(/\s+/g,' ').trim();return s.length>n?s.slice(0,n-1).trimEnd()+'…':s}

// A post can carry a ready-made question for Spitz:
//   ASK SPITZ: Which song should the new game open with?
//   OPTION (recommended): Neon Start | It teaches the first jump on the beat.
//   OPTION: Hot Wire | It is louder, and the first tunnel is harder.
// Merges, releases, deletions and costs are never answered here. If the title, the post or anything the AI added
// after it speaks of one, the Office shows it without an answer box, and Spitz answers in chat. The whole text is
// checked, not the shortened copy. A harmless mention also goes to chat: that costs a minute, the other way a mistake.
const CHAT_ONLY=/\b(merg(e|es|ed|ing)|(un)?publish\w*|(re-?)?deploy\w*|(pre-?)?releas\w+|(re-?)?launch\w*|shipp(ed|ing)|ship (it|this|that|now|today|the (game|build|page))|roll(ed|ing)? ?(out|back)|revert\w*|push (it|this|that|them|to|live)|(go(es|ing)?|went|is|are|be|now|make \w+|set \w+) (live|public)|take \w+ (down|offline)|delet\w+|eras\w+|wip(e|es|ed|ing)|destroy\w*|purg(e|es|ed|ing)|trash\w*|discard\w*|overwrit\w+|uninstall\w*|get rid of|(remov\w+|drop|clear|reset)\b.{0,40}\b(data|database|table|files?|folders?|repo|repository|branch(es)?|accounts?|backups?|records?|history|prototypes?|pages?|builds?|copies|copy|leaderboards?|scores|saves)|buy\w*|bought|purchas\w+|pay(s|ing|ments?)?|paid|subscri\w+|spend\w*|spent|billing|bills?|invoices?|budgets?|costs?|costing|fees?|pric(e|es|ed|ing)|charg(e|es|ed|ing)|refunds?|credits|money|dollars?|bucks|usd|eur|gbp|cents)\b|[$€£¥]\s?\d|\d\s?[$€£¥]/i
const chatOnly=(...parts)=>CHAT_ONLY.test(parts.map(x=>String(x??'')).join(' \n ').normalize('NFKC').replace(/\p{Cf}/gu,'').replace(/[\s\x00-\x1f_*`~]+/g,' '))
function parseAsk(body){
 const lines=clean(body).split('\n').map(x=>x.trim()),at=lines.findIndex(x=>/^ASK SPITZ:\s*\S/i.test(x))
 if(at<0)return null
 const question=short(lines[at].replace(/^ASK SPITZ:\s*/i,''),300),options=[]
 for(const x of lines.slice(at+1)){
  const m=/^OPTION\s*(\(recommended\))?\s*:\s*(.+)$/i.exec(x)
  if(!m)continue
  const [label,...rest]=m[2].split('|')
  const name=short(label,60)
  if(name&&!options.some(o=>o.label===name))options.push({label:name,effect:short(rest.join('|'),200),best:!!m[1]})
  if(options.length===4)break
 }
 const chat=chatOnly(body)
 return {question,options:chat||options.length<2?[]:options,chat}
}
// A label has to be said outright. A question, a condition, an old verdict or a mixed one gets no label.
const DOUBT=/\?|\b(not|never|nothing|none|cannot|if|unless|until|once|when|before|after|will|would|could|should|can|may|might|must|pending|conditional\w*|provisional\w*|expected|almost|nearly|soon|previous\w*|prior|earlier|former\w*|old|no longer|no (pass|clear|hold))\b|n[\u2019']t\b/i
const UNDONE=/\b(revok\w+|withdr[ae]w\w*|rescind\w*|retract\w*|revert\w*|rolled back|taken down|supersed\w+|overturn\w*|(changes?|fix(es)?) (are |is )?(required|needed|requested))\b/i
// Bad news anywhere near the top, in the STATUS line or the post, beats good news next to it.
const BAD=/\b(fail(s|ed|ing|ure|ures)?|broken?|breaks|blank|crash\w*|blocked|regress\w+|unsafe|rejected|needs? (a |more |another )?(fix\w*|work|changes?)|(problems?|bugs?|issues?|findings?|errors?) (were |was |are |is )?(found|left|remain\w*|open))\b/i
const FINE=/\b(0|no|none|zero|without)( \w+)? (fail\w*|crash\w*|regress\w+|problems?|bugs?|issues?|findings?|errors?)( (were |was |are |is )?(found|left|remain\w*|open))?\b/gi
const sour=x=>UNDONE.test(x)||BAD.test(x.replace(FINE,' '))
const STATUS=/^\W*STATUS:[\s*]*(\S.*)$/im
const sentences=s=>s.replace(/\s+/g,' ').trim().split(/(?<=[.!?])\s+/)
// 'pass' or 'hold', null when the word is there but in doubt, undefined when it is not there.
function ruling(text){
 const head=text.replace(/\s+/g,' ').trim().slice(0,300),first=/\b(PASS|CLEAR|HOLD)\b/.exec(head)
 if(!first||first.index>60)return undefined
 // The sentence the word stands in has to be free of doubt.
 let at=0;const own=sentences(head).find(x=>(at+=x.length+1)>first.index)
 if(DOUBT.test(own))return null
 if(first[0]==='HOLD')return /\b(lift\w*|clear\w*|clos\w+|resolv\w+|remov\w+|releas\w+|over)\b/i.test(own)?null:'hold'
 return /\b(HOLD|REQUEST)\b/.test(head)?null:'pass'
}
function verdict(m){
 const text=clean(m.body),said=STATUS.exec(text),rest=said?text.replace(said[0],' '):text
 const near=[said?.[1],rest.replace(/\s+/g,' ').trim().slice(0,300)].filter(Boolean)
 if(m.kind==='review'){
  // The STATUS line and the post itself can each carry the verdict. They have to agree.
  const all=new Set([said?ruling(said[1]):undefined,ruling(rest)].filter(x=>x!==undefined))
  const one=all.size===1?[...all][0]:null
  // A STATUS line that says no outranks a pass further down, which may be about another build.
  return one==='pass'&&(near.some(sour)||said&&/\b(not|never|nothing|none|cannot|without)\b|n[\u2019']t\b/i.test(said[1]))?null:one
 }
 if(!['report','note','decision'].includes(m.kind)||near.some(sour))return null
 const live=x=>/\b(is|are|now|went) (now )?live(?=\s*[.!,;:)]|\s*$|\s+(on|at|since|now|for|in|and|as|with|today)\b)/i.test(x)&&!DOUBT.test(x)&&!/^\W*(is|are|has|have|does|do|did|was|were|what|which|who|how|why)\b|\b(tests?|testing|private|preview|staging|draft|sandbox)\b/i.test(x)
 // Any sentence near the top that speaks of "live" with a doubt takes the label away.
 if(near.flatMap(sentences).some(x=>/\blive\b/i.test(x)&&DOUBT.test(x)))return null
 // With a STATUS line, only that line can say live. The rest of the post may be about another build.
 return live(sentences(near[0]||'')[0])?'live':null
}
const signal=m=>{const v=verdict(m);return v==='hold'?null:v} // What the room celebrates. A review that sent work back is kept apart.
// Addresses never go on a tile, whichever way the line was written.
const unlink=s=>s.replace(/\[([^\]\n]*)\]\([^)\n]*\)/g,'$1').replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi,'').replace(/\b(mailto:)?[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}\b/gi,'').replace(/\bwww\.\S+/gi,'').replace(/\b([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?[/?#]\S*/gi,'')
const tidy=s=>s.replace(/\(\s*[,;.]?\s*\)|<\s*>/g,'').replace(/\s+/g,' ').replace(/\s+([,.;:!?)])/g,'$1').trim()
// What a tile on the wall says about a task. An AI can write "STATUS: one plain sentence" anywhere in its post.
// Without one, the opening words are used, minus links, checksums and file sizes.
function gist(m){
 const text=clean(m.body),said=STATUS.exec(text),v=verdict(m),own=said&&tidy(unlink(said[1]))
 if(own&&/\p{L}{2}/u.test(own))return {text:short(own,240),plain:true,verdict:v}
 const words=unlink(said?text.replace(said[0],' '):text).replace(/\(?\bSHA-?256:?\s*/gi,'').replace(/\b(?=[0-9a-f]*\d)[0-9a-f]{7,64}\b[….]*\)?/gi,'').replace(/\b[\d,]{4,} (B|bytes)\b/g,'').replace(/\(\s*(\.{3}|…)?[\s,;.]*\)?(?=\s|$)|\((?=\.{3})\S*\)/g,'').replace(/[*_`#>]+(?=\s|\w)/g,m=>m.includes('#')?m:'')
 const lines=words.split('\n').map(tidy).filter(x=>/\p{L}{3}/u.test(x))
 let out=lines[0]||''
 if(out.length<40&&lines[1])out+=(/[.!?:]$/.test(out)?' ':'. ')+lines[1]
 return {text:short(out,240),plain:false,verdict:v}
}
// What a check-in may not say. The table (migration 20261224180000), the crew_check_in tool and this file carry the same text,
// character for character, and each tests it with the same lines. Change all three together.
const CREW_NO=String.raw`@|://|www[.]|localhost|[a-z0-9-][.][a-z]{2,}|[0-9]+[.][0-9]+[.][0-9]+[.][0-9]+|[\u0001-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]|pass[ _-]*(word|code|phrase)|(?<![a-z0-9])(pwd|bearer|secrets?)(?![a-z0-9])|(api|access|private|secret)[ _/|:-]*(key|token)|student[s\u0027\u2019]*[ _/|:#.-]*(id|number)s?(?![a-z0-9])|(?<![a-z0-9])student .{0,50} ?score[ds]?( of| was)?[: ]+[0-9]|(?<![a-z0-9])(sk-|gh[a-z]_|eyj|xox[a-z]-)[a-z0-9_-]{10}|github_pat_|akia[a-z0-9]{16}|[a-z0-9_]{32}|(?<![a-z0-9])(?=[0-9]*[a-f])(?=[a-f]*[0-9])[0-9a-f]{7,}(?![a-z0-9])|[0-9]{9}|(?<![0-9])[0-9]{3}[)]?[ .-]*[0-9]{3}[ .-]*[0-9]{4}(?![0-9])|(?<![0-9])[0-9]{3}[.-][0-9]{4}(?![0-9])|(?<![0-9])[0-9]{3}-[0-9]{2}-[0-9]{4}(?![0-9])`
// The studio's own name is the one address that may be said.
const CREW_OWN=String.raw`(?<![a-z0-9_.@/-])spitz[.]dev(?![/:.-]*[a-z0-9_])`
const crewNo=new RegExp(CREW_NO,'i'),crewOwn=new RegExp(CREW_OWN,'gi')
// Read as written, and as a tile shows it, where several spaces are one.
const crewPlain=(...x)=>{const n=x.join(' | ').normalize('NFKC');return [n,n.replace(/[ \u1680]+/g,' ')].every(s=>!crewNo.test(s.replace(crewOwn,'spitz')))}
// One line for each AI worker that checked in. Checked again here, like everything else that goes on a tile.
const STATES=['working','needs_spitz','waiting','resting']
function crewLine(r){
 const at=x=>Date.parse(x)||0
 if(!r||!M.key(r.key)||!Object.hasOwn(WHO,r.who)||!STATES.includes(r.state)||!at(r.seen)||typeof r.thing!=='string'||typeof r.doing!=='string')return null
 if(!crewPlain(r.key,r.thing,r.doing))return null
 const thing=short(r.thing,60),doing=short(r.doing,140)
 return thing&&doing?{key:r.key,who:r.who,thing,doing,state:r.state,since:at(r.since)||at(r.seen),seen:at(r.seen)}:null
}
// The newest playable build of a game. The table (migration 20261224230000) and the post_build tool carry the same pattern.
const PLAY=String.raw`^https://(claude[.]ai/(code/)?artifact/[A-Za-z0-9-]{8,80}|spitzmath[.]com/([a-z0-9_-]+/)*[a-z0-9_-]+[.]html)$`
const playLink=new RegExp(PLAY),PIC=/^[0-9a-f-]{36}\/[a-z0-9-]{1,40}\/[0-9]{10,16}\.jpg$/
function buildLine(r,account){
 const at=Date.parse(r?.at)||0
 if(!r||!M.key(r.key)||!Object.hasOwn(WHO,r.who)||!at||typeof r.thing!=='string'||typeof r.note!=='string'||typeof r.play!=='string')return null
 if(r.play.length>200||!playLink.test(r.play)||!crewPlain(r.key,r.thing,r.note))return null
 const thing=short(r.thing,60),note=short(r.note,140)
 return thing&&note?{key:r.key,who:r.who,thing,note,play:r.play,at,pic:typeof r.pic==='string'&&PIC.test(r.pic)&&r.pic.startsWith(account+'/')?r.pic:''}:null
}
// Signs that a hand-off is stuck. A task that is parked after a passed review is not one of them.
// at = when it became stuck: the report counts from the hand-off, and calls it stuck after these hours.
const LATE={not_delivered:.25,no_answer:3}
function stuckOf(data,now=Date.now()){
 return (Array.isArray(data?.problems)?data.problems:[]).filter(p=>uuid(p?.task_id)&&(p.reason==='not_delivered'||p.reason==='no_answer'&&p.last_review!=='pass'||p.reason==='review_loop'))
  .map(p=>({id:p.task_id,reason:p.reason,seq:Number(p.seq)||0,hours:Math.floor(Number(p.hours)||0),at:now-Math.max(0,(Number(p.hours)||0)-(LATE[p.reason]||0))*36e5}))
}
const held=(ask,chat)=>({...ask,options:chat?[]:ask.options,chat})
async function need(q,why){const r=await q;if(r.error||!Array.isArray(r.data))throw Error(why);return r.data}
async function pages(make,why,max=5000){
 const rows=[]
 for(;;){
  const r=await make().range(rows.length,rows.length+999)
  if(r.error||!Array.isArray(r.data)||!Number.isSafeInteger(r.count)||r.count>max)throw Error(why)
  rows.push(...r.data)
  if(rows.length>=r.count)return rows
  if(!r.data.length)throw Error(why)
 }
}
function reader(sb,account,norm=x=>x,clock=Date.now){
 const asks=new Map(),marks=new Map(),holds=new Map(),lines=new Map(),shots=new Map(),tried=new Map();let reach=0,since='',facts=null,gaps=0,factsAt=0,marksOk=false,era=0,stuck=[],stuckAt=0
 async function readFacts(now,mine,board){
  const order=()=>sb.from('studio_memory_v1').select('project,task_id,seq,category,summary,build,replaces',{count:'exact'}).order('project').order('task_id').order('seq')
  const rows=await pages(order,'Summaries unavailable')
  const ids=[...new Set(rows.map(r=>r.task_id))],title=new Map(),born=new Map(),version=new Map(),when=new Map()
  for(let i=0;i<ids.length;i+=40){
   const part=ids.slice(i,i+40),seqs=[...new Set(rows.filter(r=>r.seq&&part.includes(r.task_id)).map(r=>r.seq))]
   for(const t of await need(sb.from('studio_tasks').select('id,title,version,created_at').in('id',part),'Sources unavailable')){title.set(t.id,t.title);version.set(t.id,t.version);born.set(t.id,t.created_at)}
   if(seqs.length)for(const m of await pages(()=>sb.from('studio_messages').select('task_id,seq,created_at',{count:'exact'}).in('task_id',part).in('seq',seqs).order('task_id').order('seq'),'Dates unavailable',20000))when.set(m.task_id+'/'+m.seq,m.created_at)
  }
  // Checked again here, so a row that slipped past the table's rules is held back rather than shown.
  const ok=r=>M.key(r.project)&&uuid(r.task_id)&&Number.isSafeInteger(r.seq)&&M.types.includes(r.category)&&M.line(r.summary,600)&&M.safe(r.summary+' '+(r.build||''))
  // A note whose source did not come back whole is left out with its whole chain of replaced decisions.
  // The same goes for a task that moved between the board and this read.
  // Showing the rest could bring an older decision back as the current one.
  const at=r=>Date.parse(r.seq?when.get(r.task_id+'/'+r.seq):born.get(r.task_id))||null
  const key=(r,seq=r.seq)=>r.project+'/'+r.task_id+'/'+seq,by=new Map(rows.map(r=>[key(r),r]))
  const root=r=>{while(r&&r.replaces!=null)r=by.get(key(r,r.replaces));return r?key(r):null}
  const broken=new Set(rows.filter(r=>!root(r)||!at(r)||!(version.get(r.task_id)>r.seq)||board.has(r.task_id)&&board.get(r.task_id)!==version.get(r.task_id)).map(root))
  const kept=rows.filter(r=>root(r)&&!broken.has(root(r)))
  if(mine!==era)return
  gaps=rows.length-kept.length;factsAt=now
  facts=kept.map(r=>({project:r.project,id:r.task_id,seq:r.seq,category:r.category,replaces:r.replaces,
   summary:ok(r)?r.summary:'(Held back by the safety check)',build:ok(r)?r.build||'':'',
   title:M.line(title.get(r.task_id),240)&&M.safe(title.get(r.task_id))?title.get(r.task_id):'Task '+r.task_id.slice(0,8),
   version:board.get(r.task_id)??0,at:at(r)})) // The version the board had before the read began. 0 = not on that board.
 }
 async function readAsk(t,mine){
  const k=t.id+'@'+t.version
  if(!asks.has(k)){
   // Only the newest post can be the question. The brief is not read, and an older post never leaves this file:
   // the Office then says where to look, and takes no answer.
   const [post]=(await need(sb.from('studio_messages').select('seq,author,kind,body,set_turn,created_at').eq('task_id',t.id).order('seq',{ascending:false}).limit(1),'Question unavailable')).map(norm)
   if((post?.seq||0)!==t.version-1)return null // The task moved on. The next board read brings the new version.
   // The board's copy of a title is cut short for display, so the full one is read here.
   const [full]=await need(sb.from('studio_tasks').select('title,version').eq('id',t.id).limit(1),'Question unavailable')
   if(full?.version!==t.version)return null
   const from=t.turn==='spitz'&&post&&post.author!=='spitz'&&(post.set_turn==='spitz'||parseAsk(post.body))?post:null
   const chat=!!from&&chatOnly(full.title,from.body),text=from?clean(from.body).trim():''
   const who=from?.author||'',seq=from?.seq||0,at=from?Date.parse(from.created_at)||null:null
   if(mine!==era)return null
   for(const old of asks.keys())if(old.startsWith(t.id+'@'))asks.delete(old)
   asks.set(k,{id:t.id,version:t.version,seq,who,at,elsewhere:!from,text:text.slice(0,8000),back:CHATS.includes(who)?who:null,...held(parseAsk(text)||{question:'',options:[]},chat)})
  }
  return asks.get(k)
 }
 // The newest post of each open task, read once per version.
 async function readLine(t,mine){
  const old=lines.get(t.id)
  if(old?.version===t.version)return old
  if(t.version<2)return null
  const [m]=(await need(sb.from('studio_messages').select('seq,author,kind,body,created_at').eq('task_id',t.id).order('seq',{ascending:false}).limit(1),'Status unavailable')).map(norm)
  if(mine!==era||m?.seq!==t.version-1)return null
  const line={id:t.id,version:t.version,seq:m.seq,who:m.author,at:Date.parse(m.created_at)||null,...gist(m)}
  lines.set(t.id,line)
  return line
 }
 // Both are extras: before the crew table exists, or when a read fails, the Office simply shows no crew.
 async function readCrew(){
  const rows=await need(sb.from('studio_crew').select('key,who,thing,doing,state,since,seen').order('joined').order('key').limit(60),'Crew unavailable')
  return rows.map(crewLine).filter(Boolean)
 }
 async function readBuilds(){
  const rows=await need(sb.from('studio_builds').select('key,who,thing,note,play,pic,at').order('at',{ascending:false}).limit(60),'Builds unavailable')
  return rows.map(r=>buildLine(r,account)).filter(Boolean)
 }
 async function readStuck(now,mine){
  const r=await sb.rpc('studio_board_health')
  if(r.error)throw Error('Health unavailable')
  if(mine===era){stuck=stuckOf(r.data,now);stuckAt=now}
 }
 async function readMarks(mine){
  // The first read goes further back, for what happened since the last visit. reach = before this, posts may be missing.
  const many=since?60:120
  // Post text is read here only to find a verdict. Only the verdict goes to the Office.
  let q=sb.from('studio_messages').select('task_id,seq,kind,body,created_at').in('kind',['review','report','note','decision']).order('created_at',{ascending:false}).limit(many)
  if(since)q=q.gte('created_at',new Date(Date.parse(since)-600000).toISOString())
  const posts=await need(q,'Signals unavailable')
  if(mine!==era)return
  if(posts.length===many)reach=Math.max(reach,Date.parse(posts.at(-1).created_at))
  for(const m of posts){
   if(!since||m.created_at>since)since=m.created_at
   const what=verdict(m)
   if(what)(what==='hold'?holds:marks).set(m.task_id+'/'+m.seq,{id:m.task_id,seq:m.seq,at:Date.parse(m.created_at),what})
  }
  marksOk=true
 }
 return {
  async read(rows,fresh=false){
   const run=era,mine=rows.filter(t=>t.status!=='done'&&(t.turn==='spitz'||!t.turn)).slice(0,20),now=clock()
   const jobs=[Promise.all(mine.map(t=>readAsk(t,run).catch(()=>null))),readMarks(run).catch(()=>{if(run===era)marksOk=false})]
   if(fresh||!facts||now-factsAt>=300000)jobs.push(readFacts(now,run,new Map(rows.map(t=>[t.id,t.version]))).catch(()=>{if(run===era)facts=null}))
   const open=rows.filter(t=>t.status!=='done').slice(0,60)
   for(const id of lines.keys())if(!open.some(t=>t.id===id))lines.delete(id)
   if(fresh||now-stuckAt>=300000)jobs.push(readStuck(now,run).catch(()=>{if(run===era)stuck=[]}))
   const [says,[list],crew,builds]=await Promise.all([Promise.all(open.map(t=>readLine(t,run).catch(()=>null))),Promise.all(jobs),readCrew().catch(()=>[]),readBuilds().catch(()=>[])])
   if(run!==era)throw Error('The board connection changed.')
   return {asks:list.filter(Boolean),lines:says.filter(Boolean),marks:marksOk?[...marks.values()].sort((a,b)=>b.at-a.at):null,holds:marksOk?[...holds.values()].sort((a,b)=>b.at-a.at):[],reach,facts,gaps:facts?gaps:0,crew,stuck,builds}
  },
  // Pictures come after the words, and each is fetched once. show() is called for each new one, so a slow one holds up nobody.
  async pictures(builds,show=()=>{}){
   const run=era,now=clock(),want=[...new Set(builds.map(b=>b.pic).filter(Boolean))]
   for(const k of shots.keys())if(!want.includes(k))shots.delete(k)
   let more=false
   await Promise.all(want.filter(k=>!shots.has(k)&&now-(tried.get(k)??-1e9)>=60000).map(async k=>{
    tried.set(k,now)
    try{
     const {data,error}=await sb.storage.from('studio-builds').download(k)
     if(error||run!==era||!data||data.size>409600)return
     const [a,b,c]=new Uint8Array(await data.slice(0,3).arrayBuffer())
     if(run!==era||a!==255||b!==216||c!==255)return
     const pic=data.slice(0,data.size,'image/jpeg')
     if(root.createImageBitmap){const x=await root.createImageBitmap(pic);x.close()} // Throws when it cannot be drawn.
     if(run!==era)return
     shots.set(k,pic);more=true;show()
    }catch{}
   }))
   return more&&run===era
  },
  shot:k=>shots.get(k)||null,
  // Called when the board is lost, so nothing read before it can be shown after it.
  reset(){era++;asks.clear();marks.clear();holds.clear();shots.clear();tried.clear();reach=0;lines.clear();since='';facts=null;gaps=0;factsAt=0;marksOk=false;stuck=[];stuckAt=0},
  known:id=>!!facts?.some(f=>f.id===id),
  async owner(){
   const r=await sb.auth.getUser()
   if(r.error||r.data?.user?.id!==account)throw Error('Sign in again, then retry.')
  },
  // Spitz's answer goes on the task as his own post and hands the turn back. A changed task writes nothing.
  async answer(t,d){
   const ask=asks.get(t.id+'@'+t.version)
   if(!ask||d.seq!==ask.seq)throw Error('This question changed. Read the new one first.')
   if(t.turn!=='spitz'||ask.elsewhere)throw Error('Open the full task to answer this one.')
   if(ask.chat)throw Error('This one needs your words in chat. Open the task to read it.')
   const note=clean(d.text).trim(),pick=ask.options.find(o=>o.label===d.pick)
   if(d.pick&&!pick||note.length>2000)throw Error('Check your answer.')
   if(!pick&&!note)throw Error('Write an answer first.')
   if(!CHATS.includes(d.to)&&d.to!=='done')throw Error('Choose who gets the answer.')
   const about=ask.seq?' on #'+ask.seq:''
   const body=[pick?'Spitz chose "'+pick.label+'"'+about+': '+ask.question:'Spitz answered'+about+':',note,
    'Answered in the Office. This is not a go-ahead for a merge, a release, a deletion or anything that costs money. Those still need Spitz in chat.'].filter(Boolean).join('\n\n')
   await this.owner()
   const args={p_task_id:t.id,p_request_key:'office-answer-'+t.id+'-'+t.version,p_kind:'decision',p_body:body,p_refs:[],p_expected_version:t.version}
   if(d.to==='done')args.p_set_status='done'
   else Object.assign(args,{p_set_turn:d.to,p_set_status:t.status==='blocked'?'open':null})
   const {data,error}=await sb.rpc('studio_post_message',args)
   if(error)throw Error(short(error.message,200)||'Not sent. Try again.')
   if(data?.conflict)throw Error('The task changed first, so nothing was sent. Read it again.')
   if(!data?.message)throw Error('Could not confirm it was sent. Refresh the board before trying again.')
   // The same key returns the first answer. It only counts as this answer when every part of it is the same.
   const m=data.message,same=m.body===body&&m.kind===args.p_kind&&(m.set_turn??null)===(args.p_set_turn??null)&&(m.set_status??null)===(args.p_set_status??null)
   if(data.duplicate&&!same)throw Error('Your earlier answer is already on the task'+(WHO[norm({turn:m.set_turn}).turn]?' and went to '+WHO[norm({turn:m.set_turn}).turn]:m.set_status==='done'?' and marked it done':'')+'. This one was not sent. Refresh the board to see it.')
  },
  async create(d){
   const title=short(d.title,150),more=clean(d.brief).trim(),project=String(d.project||'').trim()
   if(!uuid(d.key)||!title||more.length>4000||!/^[a-z0-9][a-z0-9-]{0,39}$/.test(project)||!CHATS.includes(d.to))throw Error('Check the idea, the project and who gets it.')
   const brief=[title,more,'Sent to '+WHO[d.to]+' from Spitz\'s idea list in the Office. Start with a short plan and private work only. Nothing goes live, is deleted or costs money without Spitz\'s OK in chat.'].filter(Boolean).join('\n\n')
   await this.owner()
   const request='office-idea-'+d.key
   const {data,error}=await sb.rpc('studio_create_task',{p_request_key:request,p_project:project,p_title:title,p_brief:brief,p_turn:d.to,p_refs:[]})
   let task=data?.task
   if(!task?.id){
    const r=await sb.from('studio_tasks').select('id,project,title,brief').eq('request_key',request).limit(1)
    task=r.data?.[0]
   }
   if(!task?.id)throw Error(error?short(error.message,200):'Could not confirm the new task. Refresh the board before trying again.')
   // The key finds an earlier try. If the idea changed since, say so instead of dropping the edits.
   if(task.project!==project||task.title!==title||task.brief!==brief)throw Object.assign(Error('An earlier version of this idea is already on the board, so these changes were not sent. Send again to add them as a separate task.'),{taken:true})
   return {id:task.id}
  }
 }
}
const api={reader,buildLine,PLAY,crewLine,crewPlain,CREW_NO,CREW_OWN,stuckOf,gist,parseAsk,chatOnly,signal,WHO}
if(typeof module!=='undefined'&&module.exports)module.exports=api
else root.SpitzDesk=api
})(globalThis)
