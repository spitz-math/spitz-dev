// One search over the reviewed summaries. The same matching rules as the recall_memory tool in Sprite Drop
// (memory.ts), so Spitz, ChatGPT and Claude get the same answer to the same words.
;(function(root){
'use strict'
const FILLER=new Set(('a about an and any are as at be been by can decide decided did do does for from get had has have how i in into is it its kody me my of on or our said say should so spitz '+
 'that the their then there these they this to us was we were what when where which who whose why will with you your').split(' '))
const fold=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').replace(/[‘’]/g,"'").toLowerCase()
function stem(w){
 if(/[0-9_.-]/.test(w))return w
 for(const end of ['ments','ment','ings','ing','ers','ies','er','ed','es','ly','s','e','y'])
  if(w.endsWith(end)&&w.length-end.length>=4)return w.slice(0,-end.length)
 return w
}
// A task id, commit or build number names one exact thing, so a note without it is never a partial match.
const NAME=/^(?=.*\d)[0-9a-f]{7,40}$/,FULL=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
// Sources read "12ab34cd #30" or "#30 in 12ab34cd". With several tasks, each needs its own post in one style.
// Any doubt about which post belongs to which task makes the query unclear, and it finds nothing.
const ID='([0-9a-f]{8}(?:(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})?)(?![0-9a-z-])',LINK='(?:in|of|on|from|for|at|under|inside|within) (?:the )?(?:task )?'
const POST_IN=new RegExp('#(\\d{1,9})[,]? '+LINK+ID,'g'),POST_WORD=new RegExp('\\b(?:post|message|seq) #?(\\d{1,9})(?= '+LINK+ID+')','g')
const LINKING=new Set(['task','tasks','post','posts','message','messages','seq','under','inside','within'])
function readQuery(q){
 const out={words:[],refs:[],unclear:false},ids=[],posts=[]
 let led=0,early=0
 const text=fold(q).replace(new RegExp('#(\\d{1,9}) ?[(\\[]'+ID,'g'),'#$1 in $2').replace(/[\s()\[\]]+/g,' ').replace(/([0-9a-f]{8})#(?=\d)/g,'$1 #').replace(/([0-9a-f]{8}),? (?:post|message|seq) #?(?=\d{1,9}\b)/g,'$1 #')
  .replace(POST_WORD,'#$1').replace(POST_IN,(_,n,id)=>{led++;return ` ${id} #${n} `})
 const paired=/(^|[^\w])#\d/.test(text)
 for(const raw of text.split(/[\s,;:!?"“”()\[\]{}<>|]+/)){
  const w=raw.replace(/^['.\-]+|['.\-]+$/g,'').replace(/'s$/,'')
  if(!w||w==='#')continue
  // A post belongs to the task named before it, or to the first one after it.
  if(/^#\d{1,9}$/.test(w)){if(!ids.length)early++;posts.push({n:Number(w.slice(1)),id:Math.max(0,ids.length-1)})}
  else if(FULL.test(w)||paired&&/^[0-9a-f]{8}$/.test(w))ids.push(w)
  else if(/\p{L}|\p{N}/u.test(w))out.words.push(w.replace(/^#/,''))
 }
 const useful=out.words.filter(w=>!FILLER.has(w))
 // Next to an exact source, words like "in" and "and" only join it to the rest.
 out.words=[...new Set(ids.length||posts.length?useful.filter(w=>!LINKING.has(w)):useful.length?useful:out.words)]
 if(posts.length&&new Set(ids).size>1)out.unclear=early>0||ids.some((_,i)=>!posts.some(p=>p.id===i))||led>0&&led!==posts.length
 // Once any post is named, every reference has one. A task on its own never sits beside exact posts.
 if(posts.length)for(const p of posts)out.refs.push({task:ids[p.id]??null,post:p.n})
 else for(const task of new Set(ids))out.refs.push({task,post:null})
 return out
}
function hit(word,text,tokens){
 if(tokens.includes(word))return 1
 if(text.includes(word))return .8
 if(NAME.test(word))return tokens.some(t=>NAME.test(t)&&word.startsWith(t))?.8:0
 const s=stem(word)
 return s.length>=4&&tokens.some(t=>t.startsWith(s)||stem(t).length>=4&&stem(t)===s)?.6:0
}
const key=n=>n.project+'/'+n.id+'/'+n.seq
// Link each decision to the one that replaced it, over the whole set, so no view can show an old one as current.
function link(rows){
 const facts=rows.map(n=>({...n,by:null,was:null})),at=new Map(facts.map(n=>[key(n),n]))
 for(const n of facts)if(n.replaces!=null){
  const old=at.get(key({...n,seq:n.replaces}))
  if(old){old.by=n;n.was=old}
 }
 return facts
}
const newest=n=>{while(n.by)n=n.by;return n}
const older=n=>{const out=[];while(n.was)out.push(n=n.was);return out}
const recent=(a,b)=>(b.at||0)-(a.at||0)||key(a).localeCompare(key(b))
/** Returns {list:[{n,missing,via}],loose}. Loose means no note had every word. */
function search(facts,q){
 const asked=readQuery(q)
 const exact=asked.refs.some(r=>r.post!==null)
 if(asked.unclear||!asked.words.length&&!asked.refs.length)return {list:[],loose:false}
 const found=[],need=Math.ceil(asked.words.length/2)
 for(const n of facts){
  if(asked.refs.length&&!asked.refs.some(r=>(r.task===null||n.id.startsWith(r.task))&&(r.post===null||r.post===n.seq)))continue
  const text=fold([n.summary,n.build||'',n.category,n.project,n.id].join(' ')),tokens=text.split(/[^\p{L}\p{N}']+/u)
  const hits=asked.words.map(w=>hit(w,text,tokens))
  if(asked.words.length&&(hits.filter(Boolean).length<need||asked.words.some((w,i)=>!hits[i]&&NAME.test(w))))continue
  found.push({n,hits,score:0,missing:asked.words.filter((_,i)=>!hits[i])})
 }
 const weight=asked.words.map((_,i)=>Math.log(1+facts.length/(1+found.filter(f=>f.hits[i]).length)))
 for(const f of found)f.score=f.hits.reduce((x,h,i)=>x+h*weight[i],0)
 const full=found.filter(f=>!f.missing.length),merged=new Map()
 for(const f of full.length?full:found){
  const now=exact?f.n:newest(f.n),old=merged.get(key(now)),via=now===f.n?[]:[f.n]
  if(!old)merged.set(key(now),{n:now,score:f.score,missing:f.missing,via})
  else{old.via.push(...via);if(f.score>old.score){old.score=f.score;old.missing=f.missing}}
 }
 return {list:[...merged.values()].sort((a,b)=>b.score-a.score||recent(a.n,b.n)),loose:!full.length&&merged.size>0}
}
// Which star a note belongs to. First rule that fits wins; the numbers are the stars in scene.js.
const RULES=[
 [0,/\blocker|\bcosmetic|\bbadges?\b|\bregistry\b|\bpacks?\b/],
 [1,/\bsign[- ]?in\b|\broster|\bprofile helper|\baccounts?\b/],
 [10,/\bquestion (set|bank)/],
 [4,/\bleaderboard|\bfusion hub|\bhub\b|\bscore code/],
 [6,/\boffice\b|\bgalaxy\b|\bspitz memory\b|\bwidget\b|\bnow (view|page)\b/],
 [11,/\bhandoff|\bhand-off|\breceipt|\bstar mail\b|\brouter\b|\bready (bell|signal)\b|\bwake\b/],
 [12,/\bart\b|\bsong\b|\bsound|\bmusic\b|\b3d\b/],
 [13,/\bmath\b|\banswer evidence\b/]
]
const HOME={'spitz-studio':6,'spitz-dev':6,checkpoint:9,locker:0}
function starOf(n){
 const text=n.summary.toLowerCase()
 if(n.project==='checkpoint')return /\bpractice/.test(text)?2:/\bassignment/.test(text)?7:/\bstudent/.test(text)?8:9
 for(const [star,re] of RULES)if(re.test(text))return star
 return HOME[n.project]??3
}
const wentLive=n=>n.category==='build'&&/\b(went live|shipped|is live|now live)\b/i.test(n.summary)&&!/\bnot (yet )?live\b/i.test(n.summary)
const api={readQuery,stem,hit,link,newest,older,search,starOf,wentLive,recent,key}
if(typeof module!=='undefined')module.exports=api
else root.SpitzRecall=api
})(globalThis)
