// node --test tests/desk.test.js. Synthetic records only.
'use strict'
const test=require('node:test'),A=require('node:assert/strict')
const D=require('../office/desk.js'),K=require('../office/recall.js')
const id=n=>`${n}0000000-0000-4000-8000-000000000000`,at=n=>new Date(1700000000000+n*36e5).toISOString()
// What the real functions return: the stored row.
const saved=(k,a,more={})=>({data:k==='studio_create_task'?{task:{id:id(9),project:a.p_project,title:a.p_title,brief:a.p_brief,turn:a.p_turn},...more}:{message:{body:a.p_body,kind:a.p_kind,set_turn:a.p_set_turn??null,set_status:a.p_set_status??null},...more},error:null})
const ASK='Two ready.\nASK SPITZ: Which song first?\nOPTION (recommended): Neon Start | On the beat.\nOPTION: Hot Wire | Louder.'
function world(){
 const t={
  studio_tasks:[
   {id:id(1),project:'arcade',title:'Song',status:'open',turn:'spitz',version:3,brief:'BRIEF ONE',created_by:'chatgpt_chat',created_at:at(0),request_key:'a'},
   {id:id(2),project:'arcade',title:'Nobody yet',status:'open',turn:null,version:1,brief:'BRIEF TWO',created_by:'spitz',created_at:at(1),request_key:'b'},
   {id:id(3),project:'studio',title:'Other work',status:'open',turn:'claude_thread',version:4,brief:'PRIVATE BRIEF',created_by:'spitz',created_at:at(0),request_key:'c'}],
  studio_messages:[
   {task_id:id(1),seq:1,author:'spitz',kind:'note',body:'go',set_turn:'claude_thread',created_at:at(1)},
   {task_id:id(1),seq:2,author:'claude_thread',kind:'question',body:ASK,set_turn:'spitz',created_at:at(2)},
   {task_id:id(3),seq:1,author:'claude_thread',kind:'review',body:'PRIVATE PASS for #0. Secret words here.',set_turn:'chatgpt_chat',created_at:at(3)},
   {task_id:id(3),seq:2,author:'chatgpt_chat',kind:'report',body:'R9 is live. Details.',set_turn:null,created_at:at(4)},
   {task_id:id(3),seq:3,author:'chatgpt_chat',kind:'note',body:'Nothing is live yet.',set_turn:'claude_thread',created_at:at(5)}],
  studio_memory_v1:[
   {project:'arcade',task_id:id(1),seq:1,category:'decision',summary:'Old plan is hundreds.',build:null,replaces:null},
   {project:'arcade',task_id:id(1),seq:2,category:'decision',summary:'New plan is thousands.',build:null,replaces:1},
   {project:'studio',task_id:id(3),seq:1,category:'test',summary:'Reassigning closed the receipt.',build:'R6',replaces:null}]
 }
 const log=[],state={fail:'',user:'me',reply:null}
 const from=n=>{let cols=[],f=[],o=[],lim=1000,r=null,desc=false,cnt=false
  const q={select:(c,x)=>(cols=c.split(','),cnt=!!x?.count,q),eq:(k,v)=>(f.push(x=>x[k]===v),q),in:(k,v)=>(f.push(x=>v.includes(x[k])),q),gte:(k,v)=>(f.push(x=>x[k]>=v),q),
   order:(k,x)=>(o.push(k),desc=x?.ascending===false,q),limit:v=>(lim=v,q),range:(a,b)=>(r=[a,b],q),
   then:ok=>{log.push(n+':'+cols);if(state.fail===n)return ok({data:null,error:{message:'x'}})
    let d=t[n].filter(x=>f.every(p=>p(x)));const count=d.length
    d.sort((a,b)=>{for(const k of o)if(a[k]!==b[k])return(a[k]<b[k]?-1:1)*(desc?-1:1);return 0})
    d=r?d.slice(r[0],r[1]+1):d.slice(0,lim)
    if(state.after?.[n]){const f=state.after[n];delete state.after[n];d=d.map(x=>({...x}));f()}
    ok({data:d.map(x=>Object.fromEntries(cols.map(c=>{A.ok(c in x,n+'.'+c);return[c,x[c]]}))),count:cnt?count:null,error:null})}}
  return q}
 const sent=[],rpc=async(k,a)=>{if(k==='studio_board_health')return state.health||{data:null,error:{message:'none'}};sent.push([k,a]);return state.reply?state.reply(k,a):saved(k,a)}
 const sb={from,rpc,auth:{getUser:async()=>({data:{user:{id:state.user}}})}}
 return {t,log,state,sent,desk:D.reader(sb,'me')}
}
const rows=w=>w.t.studio_tasks
test('a ready-made question is read, with two to four choices',()=>{
 A.deepEqual(D.parseAsk(ASK),{question:'Which song first?',options:[{label:'Neon Start',effect:'On the beat.',best:true},{label:'Hot Wire',effect:'Louder.',best:false}],chat:false})
 A.equal(D.parseAsk('No question here. OPTION: x'),null)
 A.deepEqual(D.parseAsk('ASK SPITZ: Ok?\nOPTION: Only one').options,[])
 A.equal(D.parseAsk('ASK SPITZ: q\n'+[1,2,3,4,5,6].map(n=>'OPTION: o'+n).join('\n')).options.length,4)
 A.equal(D.parseAsk('ASK SPITZ: q\nOPTION: a\nOPTION: a\nOPTION: b').options.length,2)
})
test('a question about a merge, release, deletion or cost has no answer buttons and takes no answer',async()=>{
 for(const x of ['Delete the old prototype?','Remove the old test page?','Merge PR 12?','Push it?','Should Splat go live now?','Release the Office?','Ship it?','Buy the font?','Spend $20 on art?','Deploy the function?','Erase the saves?','Clear the leaderboard?']){
  const a=D.parseAsk('ASK SPITZ: '+x+'\nOPTION: Yes\nOPTION: No');A.deepEqual([a.chat,a.options],[true,[]],x)
 }
 A.ok(D.parseAsk('ASK SPITZ: What now?\nOPTION: Keep it\nOPTION: Tidy up | Deletes the old build').chat,'an option counts too')
 for(const x of ['Which ship should Star Swarm start with?','Remove the timer from round one?','Which song first?','Should coins pop when they land?'])A.equal(D.parseAsk('ASK SPITZ: '+x+'\nOPTION: Yes\nOPTION: No').chat,false,x)
 const w=world();w.t.studio_messages[1].body='ASK SPITZ: Delete the old prototype?\nOPTION: Delete it\nOPTION: Keep it'
 await w.desk.read(rows(w))
 for(const d of [{pick:'Delete it',text:''},{pick:'',text:'yes'}])await A.rejects(w.desk.answer(rows(w)[0],{seq:2,to:'claude_thread',...d}),/words in chat/)
 A.equal(w.sent.length,0)
})
test('the whole post, its title and anything added after it are checked, and free text gets no answer box either',async()=>{
 const NO=['Delete the old prototype?','ASK SPITZ: Which one?\nOPTION: Keep\nOPTION: Remove\n  Delete the old prototype.','ASK SPITZ: Approve the 20 USD monthly fee?\nOPTION: Yes\nOPTION: No',
  'PR 40 is ready to merge.\nASK SPITZ: Go ahead?\nOPTION: Yes\nOPTION: No','ASK SPITZ: '+'Long question '.repeat(40)+'then delete it?\nOPTION: Yes\nOPTION: No','ASK SPITZ: Ok?\nOPTION: Yes | '+'fine '.repeat(60)+'and deploy\nOPTION: No',
  'De\u200blete it?','\uff24elete it?','Go\nlive tonight?','Ready. '+'x '.repeat(5000)+'Ok to publish?','Can we take the page down? I mean take it down today.','The plan is 9 dollars. Yes?','Is \u20ac5 fine?','**Delete** it?']
 const go=async(w,body)=>{
  if(body)w.t.studio_messages[1].body=body
  const a=(await w.desk.read(rows(w))).asks.find(a=>a.id===id(1))
  A.deepEqual([a.chat,a.options],[true,[]],String(body).slice(0,60))
  for(const d of [{text:'Yes'},{pick:'Yes',text:''}])await A.rejects(w.desk.answer(rows(w)[0],{seq:a.seq,to:'claude_thread',...d}),/words in chat/)
  A.equal(w.sent.length,0)
 }
 for(const body of NO)await go(world(),body)
 let w=world();rows(w)[0].title='Delete old builds';await go(w)
 // A post that only hands the turn over has to be the newest one. Otherwise nothing here can be answered: see the next test.
 w=world();const ok=(await w.desk.read(rows(w))).asks;A.deepEqual(ok.map(a=>[a.chat,a.elsewhere]),[[false,false],[false,true]],'an ordinary question still gets its buttons')
})
test('a brief or an older post never reaches the Office, and neither can be answered there',async()=>{
 const note=(w,seq,more)=>{w.t.studio_messages.push({task_id:id(1),seq,author:'claude_thread',kind:'note',body:'STATUS: Newer words.',set_turn:null,created_at:at(9),...more});rows(w)[0].version=seq+1}
 const cases=[w=>{},w=>note(w,3),w=>note(w,3,{author:'spitz',body:'Thinking about it.'}),w=>{for(let i=3;i<14;i++)note(w,i)},w=>{w.t.studio_messages=[];for(const t of rows(w))t.version=1}]
 for(const [i,change] of cases.entries()){
  const w=world();change(w);const x=await w.desk.read(rows(w)),all=JSON.stringify(x)
  A.doesNotMatch(all,/BRIEF|Secret words|R9 is live/,'case '+i);if(i)A.doesNotMatch(all,/Which song|Neon Start|Hot Wire/,'case '+i)
  A.ok(!w.log.some(l=>/^studio_tasks:.*brief/.test(l)),'the brief is not even read')
  for(const a of x.asks.filter(a=>i||a.id===id(2))){
   A.deepEqual([a.elsewhere,a.text,a.question,a.options,a.back,a.seq],[true,'','',[],null,0],'case '+i)
   await A.rejects(w.desk.answer(rows(w).find(t=>t.id===a.id),{seq:0,text:'Yes',to:'claude_thread'}),/Open the full task/)
  }
  A.equal(w.sent.length,0)
 }
 // A task nobody owns takes no answer here, even when its newest post asks one.
 const free=world();rows(free)[0].turn=null;free.t.studio_messages[1].set_turn=null;const f=(await free.desk.read(rows(free))).asks[0]
 A.deepEqual([f.elsewhere,f.options,f.text],[true,[],''])
 const moved=world();await moved.desk.read(rows(moved));for(const [w,t] of [[free,rows(free)[0]],[moved,{...rows(moved)[0],turn:null}]]){await A.rejects(w.desk.answer(t,{seq:2,pick:'Neon Start',text:'',to:'claude_thread'}));A.equal(w.sent.length,0)}
 // A newer post that asks again is the question, even though the turn did not move.
 const w=world();note(w,3,{body:'ASK SPITZ: Louder?\nOPTION: Yes\nOPTION: No'});A.deepEqual((await w.desk.read(rows(w))).asks[0].question,'Louder?')
})
test('the board is lost: nothing read before it comes back, even from a read still running',async()=>{
 const w=world();await w.desk.read(rows(w));w.desk.reset();A.ok(!w.desk.known(id(3)))
 const late=w.desk.read(rows(w));w.desk.reset();await A.rejects(late,/changed/);A.ok(!w.desk.known(id(3)))
 w.t.studio_messages=w.t.studio_messages.filter(m=>m.task_id!==id(3));w.t.studio_memory_v1=[]
 const x=await w.desk.read(rows(w).slice(1,2));A.deepEqual([x.asks.map(a=>a.id),x.marks,x.facts],[[id(2)],[],[]])
})
test('only a verdict that leads a review counts as passed, and only a plain statement counts as live',()=>{
 const is=(kind,body)=>D.signal({kind,body})
 for(const b of ['PASS on R10','PRIVATE PASS for exact tree','Stage 11 PRIVATE PASS - Splat','Rocket Buds V6 PRIVATE PASS for #11.'])A.equal(is('review',b),'pass',b)
 for(const b of ['HOLD on R9','REVIEW REQUEST: reply with PASS or findings','Pilot 3 PASS for baseline only. HOLD for signoff','Not a PASS yet','We passed the time','Long opening words that go on for a while before the word shows up PASS'])A.equal(is('review',b),null,b)
 A.equal(is('report','PASS'),null)
 A.equal(is('report','R13 is live. Spitz wrote it.'),'live')
 for(const b of ['Nothing is live yet.','It is not live.','When this is live, tell me.','Ready for review. The old one is live.'])A.equal(is('note',b),null,b)
 A.equal(is('review','R13 is live.'),null)
 // Said outright, or no label at all.
 for(const b of ['Previous PASS is revoked. Changes required.','PASS is revoked.','PASS once the fix lands.','PASS?','PASS. Correction: changes required.','Earlier PASS stands down','PASS if the hash matches','The PASS was withdrawn.','PASS on code. HOLD on speed.','CLEAR of blockers when merged'])A.equal(is('review',b),null,b)
 A.equal(is('review','STATUS: The tiles are ready.\nPASS r3. 73 tests, 0 failed.'),'pass');A.equal(is('review','STATUS: PASS on everything?\nStill reading.'),null)
 for(const b of ['Is live scoring ready?','R9 is live scoring.','R9 is live?','R9 is live in the test copy.','R9 went live. It was reverted an hour later.','R9 should now live on.','R9 will be now live.','What went live.','Was it now live.'])A.equal(is('report',b),null,b)
 for(const b of ['STATUS: The new Office is live.\nDetails.','R9 went live at 1:10 PM.','R9 is now live on the site.'])A.equal(is('report',b),'live',b)
 const v=b=>D.gist({kind:'review',body:b}).verdict
 for(const b of ['HOLD r19 abc.','STATUS: Three problems.\nHOLD r19.','HOLD. The earlier PASS is revoked.'])A.equal(v(b),'hold',b)
 A.equal(v('STATUS: HOLD. Two problems left.\nDetails follow.'),'hold');A.equal(v('STATUS: PASS.\nNo open findings.'),'pass')
 for(const b of ['STATUS: PASS.\nHOLD r19.','STATUS: HOLD.\nPASS r19.','STATUS: PASS?\nPASS r19.','STATUS: PASS.\nCorrection: that is withdrawn.'])A.equal(v(b),null,b)
 const row=(kind,body)=>{const x=D.gist({kind,body});return [x.text,x.verdict]}
 A.deepEqual(row('report','STATUS: R21 is private only.\nR20 is live.'),['R21 is private only.',null]);A.deepEqual(row('review','STATUS: R21 did not pass.\nPASS r20.'),['R21 did not pass.',null])
 A.deepEqual(row('review','STATUS: The new room is good.\nPRIVATE PASS r21.'),['The new room is good.','pass'])
 // Bad news on either side of a verdict or a launch takes the label away.
 for(const b of ['STATUS: This build is not live.\nR20 is live.','STATUS: R20 is live.\nThis build is not live.','R20 is live. It is not live for students.','STATUS: R20 is live.\nThe page is blank.','STATUS: The release failed.\nR20 is live.','R20 is live. It was rolled back.'])A.equal(is('report',b),null,b)
 for(const b of ['STATUS: Changes required.\nPASS r20.','STATUS: PASS r20.\nChanges required.','STATUS: Testing failed.\nPASS r20.','STATUS: Two problems found.\nPASS r20.','STATUS: Withdrawn.\nPASS r20.','PASS r20. The page is blank.'])A.equal(is('review',b),null,b)
 for(const b of ['PASS r20. 74 tests, 0 failed.','STATUS: No problems found.\nPASS r20.','PASS r20. No open findings.'])A.equal(is('review',b),'pass',b)
 A.equal(is('report','STATUS: R20 is live.\nNo failures.'),'live')
 for(const b of ['HOLD lifted.','No HOLD here.','Closes the HOLD from last week.','HOLD?'])A.equal(v(b),null,b)
})
test('reads the questions waiting on Spitz, and only the newest post of an open task leaves the dashboard, shortened',async()=>{
 const w=world(),x=await w.desk.read(rows(w))
 A.deepEqual(x.asks.map(a=>[a.id[0],a.seq,a.who,a.back,a.options.length]),[['1',2,'claude_thread','claude_thread',2],['2',0,'',null,0]])
 A.deepEqual([x.asks[1].text,x.asks[1].elsewhere],['',true])
 A.deepEqual(x.marks.map(m=>[m.seq,m.what]),[[2,'live'],[1,'pass']])
 A.doesNotMatch(JSON.stringify(x),/Secret words|BRIEF|R9 is live/)
 A.deepEqual(x.lines.map(l=>[l.id[0],l.seq,l.who,l.text]),[['1',2,'claude_thread','Two ready. ASK SPITZ: Which song first?'],['3',3,'chatgpt_chat','Nothing is live yet.']])
 A.deepEqual(x.facts.map(f=>[f.seq,f.at!==null]),[[1,true],[2,true],[1,true]])
 A.ok(w.desk.known(id(3)));A.ok(!w.desk.known(id(8)))
 A.equal(w.sent.length,0)
})
test('a tile line is the STATUS line, or the opening words without links and checksums',()=>{
 const g=(kind,body)=>{const x=D.gist({kind,body});return [x.text,x.plain,x.verdict]}
 A.deepEqual(g('report','Long numbers\n**STATUS:** The rewards are back for review.\nMore'),['The rewards are back for review.',true,null])
 A.deepEqual(g('review','STATUS: Two problems left.\nHOLD on both.'),['Two problems left.',true,'hold'])
 A.deepEqual(g('review','Build 12ab34c · PRIVATE PASS for #45. See https://x.example/a (5,950,893 B, SHA-256 12ab34cd56ef78ab12)'),['Build · PRIVATE PASS for #45. See',false,'pass'])
 A.equal(g('note','x'.repeat(900))[0].length,240);A.deepEqual(g('note',''),['',false,null])
 A.equal(g('note','STATUS: <img src=x>\u202e ok')[0],'<img src=x> ok')
 for(const u of ['https://x.example/a?b=c','HTTPS://X.example/a','www.x.example','x.example/a/b','ftp://x.example/a','[here](https://x.example/a)','<https://x.example/a>','me@x.example'])for(const lead of ['STATUS: ','']){
  const t=g('note',lead+'The build is at '+u+' for review.')[0];A.match(t,/^The build is at.* for review\.$/,u);A.doesNotMatch(t,/x\.example|:\/\//i,u)
 }
 A.equal(g('note','STATUS: https://x.example/a\nThe build is ready for review by the other side.')[0],'The build is ready for review by the other side.')
 A.equal(g('note','STATUS: Open spitz.dev to see it.')[0],'Open spitz.dev to see it.')
})
test('status lines are read once per version, and one failed read leaves the rest',async()=>{
 const w=world(),n=()=>w.log.filter(x=>x==='studio_messages:seq,author,kind,body,created_at').length
 await w.desk.read(rows(w));A.equal(n(),2);await w.desk.read(rows(w));A.equal(n(),2)
 A.deepEqual((await w.desk.read(rows(w).map(t=>({...t,version:t.version+1})))).lines,[],'a post that has not arrived is not guessed')
 w.desk.reset();w.state.fail='studio_messages';A.deepEqual((await w.desk.read(rows(w))).lines,[])
})
test('five tasks about one thing share a tile, and names lose their version numbers',()=>{
 const M=require('../office/model.js'),n=M.thing
 A.deepEqual(['Lockers private queue • v8 → next','Lockers v3 • sign-in','Lockers UI v1 • cards'].map(n),['Lockers','Lockers','Lockers'])
 A.deepEqual([n('JAN 11 • Launch board, ownership and more'),n('Review: score log fix (file.js), private'),n('Pinball V10 • Take over'),n('Automated speed testing for every game'),n('•'),n('private')],['Launch board','Score log fix','Pinball','Automated speed testing','Untitled task','Private'])
 for(const [t,want] of [['(Private) Tile Game','Tile Game'],[',Test','Test'],['(Private)','Private'],['',null],['   ',null],['()',null],['(,)',null],['🎵',null],[':',null],[undefined,null],['émile v2','Émile'],['• ,(',null]])A.equal(n(t),want||'Untitled task',String(t))
 const w=M.wall([{title:'Lockers v1',at:1},{title:'Pinball',at:5},{title:'Lockers v2',at:9},{title:'Old one'}])
 A.deepEqual(w.map(g=>[g.name,g.list.length]),[['Lockers',2],['Pinball',1],['Old one',1]]);A.equal(w[0].list[0].at,9)
 const two=M.wall([{title:'Music',project:'a',at:2},{title:'Music v2',project:'b',at:1},{title:'Music v3',project:'a',at:3},{title:'Solo',project:'a',at:0}])
 A.deepEqual(two.map(g=>[g.key,g.name,g.twin,g.list.length]),[['a/music','Music',true,2],['b/music','Music',true,1],['a/solo','Solo',false,1]])
})
test('a question is read once per version, and a task that moved on is left out until the board catches up',async()=>{
 const w=world();await w.desk.read(rows(w));const n=w.log.length
 await w.desk.read(rows(w));A.ok(!w.log.slice(n).some(l=>/title,version$|set_turn/.test(l)))
 w.t.studio_messages.push({task_id:id(1),seq:3,author:'claude_thread',kind:'note',body:'More',set_turn:null,created_at:at(9)})
 w.t.studio_tasks=rows(w).map(r=>r.id===id(1)?{...r,version:4}:r);const later=rows(w)
 A.equal((await w.desk.read(later)).asks[0].elsewhere,true,'a note after the question sends Spitz to the full task')
 A.equal((await world().desk.read([{...rows(w)[0],version:9}])).asks.length,0)
})
test('each part can fail alone, and a failed read is never an empty list',async()=>{
 const w=world();w.state.fail='studio_memory_v1';let x=await w.desk.read(rows(w));A.equal(x.facts,null);A.equal(x.asks.length,2)
 w.state.fail='studio_messages';x=await w.desk.read(rows(w),true);A.equal(x.marks,null);A.equal(x.facts,null)
 w.state.fail='';x=await w.desk.read(rows(w),true);A.equal(x.facts.length,3)
})
test('a note whose source did not come back whole is left out with its whole chain, and counted',async()=>{
 const breaks=[w=>w.t.studio_messages.splice(1,1),w=>w.t.studio_messages.splice(0,1),w=>w.t.studio_messages[1].created_at='soon',w=>w.t.studio_tasks[0].version=2,w=>w.t.studio_memory_v1.splice(0,1)]
 for(const [i,b] of breaks.entries()){
  const w=world(),r=rows(w).map(x=>({...x}));b(w);const x=await w.desk.read(r)
  A.deepEqual([x.facts.map(f=>f.project),x.gaps],[['studio'],i===4?1:2],'case '+i)
 }
 const w=world(),r=rows(w).slice();w.t.studio_tasks=[];A.deepEqual((await w.desk.read(r)).facts,[])
})
test('an unsafe row is held back, not shown',async()=>{
 const w=world();w.t.studio_memory_v1[2].summary='mail a@b.example';w.t.studio_tasks[2].title='see https://x.example'
 const f=(await w.desk.read(rows(w))).facts[2]
 A.deepEqual([f.summary,f.title],['(Held back by the safety check)','Task 30000000'])
})
test('an answer is one post on the exact version, with the turn handed back',async()=>{
 const w=world();await w.desk.read(rows(w));const t=rows(w)[0]
 await w.desk.answer(t,{seq:2,pick:'Neon Start',text:'Keep the drums.',to:'claude_thread'})
 const [k,a]=w.sent[0]
 A.equal(k,'studio_post_message')
 A.deepEqual([a.p_task_id,a.p_expected_version,a.p_set_turn,a.p_set_status,a.p_kind],[id(1),3,'claude_thread',null,'decision'])
 A.match(a.p_body,/^Spitz chose "Neon Start" on #2: Which song first\?\n\nKeep the drums\.\n\nAnswered in the Office\. This is not a go-ahead for a merge/)
 A.equal(a.p_request_key,'office-answer-'+id(1)+'-3');A.ok(a.p_request_key.length<=100)
 await w.desk.answer(t,{seq:2,text:'done with it',to:'done'});A.equal(w.sent[1][1].p_set_status,'done');A.ok(!('p_set_turn' in w.sent[1][1]))
 await w.desk.answer({...t,status:'blocked'},{seq:2,text:'go on',to:'chatgpt_chat'});A.equal(w.sent[2][1].p_set_status,'open')
})
test('nothing is sent for a stale question, an unknown choice, an empty answer, a worker or another account',async()=>{
 const w=world();await w.desk.read(rows(w));const t=rows(w)[0],ok={seq:2,pick:'Neon Start',text:'',to:'claude_thread'}
 for(const [task,d] of [[{...t,version:4},ok],[t,{...ok,seq:1}],[t,{...ok,pick:'Nope'}],[t,{...ok,pick:'',text:'  '}],[t,{...ok,to:'claude'}],[t,{...ok,to:'openai_worker'}],[t,{...ok,to:'spitz'}],[t,{...ok,text:'x'.repeat(2001)}]])await A.rejects(w.desk.answer(task,d))
 w.state.user='someone';await A.rejects(w.desk.answer(t,ok),/Sign in/);A.equal(w.sent.length,0)
})
test('a conflict, an error, a lost reply and an earlier answer each say so',async()=>{
 const w=world();await w.desk.read(rows(w));const t=rows(w)[0],d={seq:2,pick:'Hot Wire',text:'',to:'claude_thread'}
 for(const [reply,why] of [[{data:{conflict:true}},/nothing was sent/],[{data:null,error:{message:'Boom'}},/Boom/],[{data:null,error:null},/Could not confirm/],[{data:{duplicate:true,message:{body:'Spitz chose "Neon Start"',set_turn:'claude_thread'}},error:null},/already on the task and went to Claude. This one was not sent/]]){
  w.state.reply=()=>reply;await A.rejects(w.desk.answer(t,d),why)
 }
 w.state.reply=(k,a)=>saved(k,a,{duplicate:true});await w.desk.answer(t,d)
 // Same words, other destination: the first answer went to Claude, so this one did not happen.
 w.state.reply=(k,a)=>{const r=saved(k,a,{duplicate:true});Object.assign(r.data.message,{set_turn:'claude_thread',set_status:null});return r}
 await w.desk.answer(t,d);for(const to of ['done','chatgpt_chat'])await A.rejects(w.desk.answer(t,{...d,to}),/went to Claude. This one was not sent/)
})
test('an idea becomes one task, even when it is sent twice',async()=>{
 const w=world(),d={key:id(7),title:'Fraction boss',brief:'',project:'spitz-arcade',to:'claude_thread'}
 A.deepEqual(await w.desk.create(d),{id:id(9)})
 const [k,a]=w.sent[0];A.equal(k,'studio_create_task');A.deepEqual([a.p_request_key,a.p_turn,a.p_title],['office-idea-'+id(7),'claude_thread','Fraction boss']);A.match(a.p_brief,/Sent to Claude.*private work only/)
 for(const bad of [{to:'claude'},{to:'openai_worker'},{key:'x'},{title:' '},{project:'Bad Name'},{brief:'x'.repeat(4001)}])await A.rejects(w.desk.create({...d,...bad}))
 // An earlier try with other words, project or recipient is not this idea.
 w.state.reply=k=>saved(k,a,{duplicate:true});A.deepEqual(await w.desk.create(d),{id:id(9)})
 for(const x of [{title:'Fraction bosses'},{brief:'More'},{project:'spitz-dev'},{to:'chatgpt_chat'}])await A.rejects(w.desk.create({...d,...x}),e=>e.taken===true&&/not sent/.test(e.message))
 w.state.reply=()=>({data:null,error:{message:'lost'}});w.t.studio_tasks.push({...rows(w)[1],id:id(6),request_key:'office-idea-'+id(7),project:a.p_project,title:a.p_title,brief:a.p_brief})
 await A.rejects(w.desk.create({...d,brief:'More'}),e=>e.taken===true)
 A.deepEqual(await w.desk.create(d),{id:id(6)},'found again by its key')
 A.deepEqual((await A.rejects(w.desk.create({...d,key:id(5)}),/lost/))??1,1)
})
// The same cases as memory.int.test.ts, so both searches keep giving the same answers.
const F=(project,n,seq,category,summary,replaces=null,at=seq)=>({project,id:id(n),seq,category,summary,build:'',replaces,title:'T',at})
const facts=K.link([F('pinball',1,1,'decision','Scores count in hundreds under the old plan.'),F('pinball',1,4,'decision','Scores count in thousands.',1),F('pinball',1,9,'decision','Points come only from signed-in rounds.',4),
 F('dress-up',2,2,'decision','Velvet Crown needs three matching hats. Recolors share one shelf.'),F('studio',3,6,'test','Reassigning the task closed the receipt immediately.')])
const refs=q=>K.search(facts,q).list.map(x=>x.n.project+x.n.seq)
test('search matches words, questions, parts and other endings, and a replaced decision leads to the current one',()=>{
 for(const q of ['Velvet Crown','velv crow','What qualifies for Velvet Crown?','recoloring'])A.deepEqual(refs(q),['dress-up2'],q)
 for(const q of ['receipt reassignment','receipts reassigned','What happens to a receipt on reassignment?'])A.deepEqual(refs(q),['studio6'],q)
 for(const q of ['hundreds','thousands','signed-in rounds','scores count'])A.deepEqual(refs(q),['pinball9'],q)
 A.deepEqual(refs('#1'),['pinball1']);A.equal(K.newest(facts[0]).seq,9);A.deepEqual(K.older(facts[2]).map(x=>x.seq),[4,1])
 const loose=K.search(facts,'velvet zebra');A.ok(loose.loose);A.deepEqual(loose.list[0].missing,['zebra'])
 A.deepEqual(refs('zebra'),[]);A.deepEqual(refs('???'),[])
})
test('a named source is never swapped for another task',()=>{
 const id1='aaaaaaa1-0000-4000-8000-000000000000',id2='aaaaaaa2-0000-4000-8000-000000000000'
 const set=K.link([{...F('pinball',1,1,'decision','Scores count in hundreds.'),id:id1},{...F('pinball',1,9,'decision','Scores count in thousands.',1),id:id1},{...F('dress-up',1,1,'decision','Bronze gala outfits.'),id:id2}])
 const at=q=>K.search(set,q).list.map(x=>x.n.id.slice(0,8)+'#'+x.n.seq)
 for(const q of ['aaaaaaa1 #1 bronze gala outfits','aaaaaaa1#1 bronze gala outfits','bronze gala outfits #1 in aaaaaaa1',id1+' bronze gala outfits','aaaaaaa1 bronze gala outfits'])A.deepEqual(at(q),[],q)
 A.deepEqual(at('aaaaaaa1 #1'),['aaaaaaa1#1']);A.deepEqual(at('aaaaaaa2 #1 gala'),['aaaaaaa2#1']);A.deepEqual(at('aaaaaaa1 #9 aaaaaaa2 #1').sort(),['aaaaaaa1#9','aaaaaaa2#1'])
 A.deepEqual(K.readQuery('post 3 scores').refs,[])
})
test('two sources in one search stay paired, and doubt finds nothing',()=>{
 const two=[{task:'aaaaaaa1',post:5},{task:'aaaaaaa2',post:3}],same=[two[0],{task:'aaaaaaa1',post:4}]
 for(const q of ['#5 (aaaaaaa1), #4 (aaaaaaa1)','#5 in aaaaaaa1 and #4 in aaaaaaa1','aaaaaaa1 #5 aaaaaaa1 #4','#5 aaaaaaa1 #4 aaaaaaa1','aaaaaaa1 aaaaaaa1 #5 #4'])A.deepEqual([K.readQuery(q).refs,K.readQuery(q).unclear],[same,false],q)
 A.deepEqual(K.readQuery('#5 (aaaaaaa1), #3 (aaaaaaa2)').refs,two)
 for(const q of ['#5 in aaaaaaa1 and #3 in aaaaaaa2','aaaaaaa1 #5, aaaaaaa2 #3','post 5 in aaaaaaa1 and post 3 of task aaaaaaa2','#5 (in aaaaaaa1), #3 from aaaaaaa2'])A.deepEqual([K.readQuery(q).refs,K.readQuery(q).words,K.readQuery(q).unclear],[two,[],false],q)
 A.deepEqual(K.readQuery('#3 in aaaaaaa2'),{words:[],refs:[two[1]],unclear:false})
 const set=K.link([1,2].flatMap(n=>[2,3,5].map(s=>({...F('x',1,s,'decision','Note '+n+s),id:'aaaaaaa'+n+'-0000-4000-8000-000000000000'}))))
 const at=q=>K.search(set,q).list.map(x=>x.n.summary).sort()
 A.deepEqual(at('#5 in aaaaaaa1 and #3 in aaaaaaa2'),['Note 15','Note 23']);A.deepEqual(at('#3 in aaaaaaa2'),['Note 23'])
 for(const q of ['aaaaaaa1 and aaaaaaa2 #3','#5 aaaaaaa1 #3 aaaaaaa2','aaaaaaa1 #1, #3 and #5 in aaaaaaa2','#4 aaaaaaa1, #3 in aaaaaaa2'])A.deepEqual([K.readQuery(q).unclear,at(q)],[true,[]],q)
})
test('the dashboard only passes on what still matches the board it shows',async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),listeners={},out=[],origin='https://example.invalid',button={}
 const make=()=>({style:{},append(){},setAttribute(){},showModal(){this.open=true},close(){this.open=false;this.onclose?.()},remove(){},contentWindow:{postMessage:m=>out.push(JSON.parse(JSON.stringify(m)))}}),els={}
 const ctx={SpitzMemory:require('../office/memory.js'),location:{origin,protocol:'https:'},document:{body:{append(){}},createElement:t=>els[t]=make(),addEventListener(){}},window:{addEventListener:(k,f)=>listeners[k]=f},setTimeout(){},clearTimeout(){}}
 vm.runInNewContext(fs.readFileSync(require.resolve('../office-02.js'),'utf8'),ctx)
 const w=world(),tick=async()=>{for(let i=0;i<30;i++)await new Promise(r=>setImmediate(r))}
 const board=()=>rows(w).map(t=>({...t,updated_at:t.created_at}))
 let gate=null;const desk={...w.desk,read:async(...a)=>{const x=await w.desk.read(...a);if(gate)await gate;return x}}
 const sync=ctx.attachStudio(button,'me',()=>{},null,()=>{},async()=>null,async()=>null,desk)
 A.ok(sync(board()));button.onclick();listeners.message({source:els.iframe.contentWindow,origin,data:{type:'one-ready'}});await tick()
 const last=()=>out.filter(m=>m.type==='one-extra').at(-1),find=q=>K.search(K.link(last().facts),q).list.map(x=>x.n.seq)
 A.deepEqual([last().asks.length,find('hundreds')],[2,[2]])
 // The question is answered elsewhere and a newer decision replaces #2.
 w.t.studio_messages.push({task_id:id(1),seq:3,author:'spitz',kind:'decision',body:'Go',set_turn:'claude_thread',created_at:at(8)})
 w.t.studio_memory_v1.splice(2,0,{project:'arcade',task_id:id(1),seq:3,category:'decision',summary:'Newest plan is points.',build:null,replaces:2})
 Object.assign(rows(w)[0],{version:4,turn:'claude_thread'})
 let open;gate=new Promise(r=>open=r);let from=out.length
 sync(board());await tick()
 const early=out.slice(from).filter(m=>m.type==='one-extra');A.ok(early.length)
 for(const m of early){A.ok(!m.asks.some(a=>a.id===id(1)));A.ok(!m.facts.some(f=>f.id===id(1)));A.equal(m.gaps,2)}
 open();gate=null;await tick();A.deepEqual([find('hundreds'),last().gaps],[[3],0],'one read is enough')
 // Lost, then back with only one task in reach.
 sync(null);from=out.length
 w.t.studio_tasks=[rows(w)[1]];w.t.studio_messages=[];w.t.studio_memory_v1=[]
 sync(board());await tick()
 for(const m of out.slice(from).filter(m=>m.type==='one-extra'))A.doesNotMatch(JSON.stringify(m),/10000000-|30000000-|plan/)
 A.deepEqual([last().asks.map(a=>a.id),last().facts],[[id(2)],[]])
 // A board that moves during a read is read again.
 gate=new Promise(r=>open=r);rows(w)[0].title='New title';sync(board());await tick()
 Object.assign(rows(w)[0],{version:2,turn:'spitz'});w.t.studio_messages.push({task_id:id(2),seq:1,author:'claude_thread',kind:'question',body:'Second question',set_turn:'spitz',created_at:at(9)});sync(board());await tick()
 open();gate=null;await tick();A.equal(last().asks[0]?.text,'Second question')
})
function bridge(){
 const vm=require('node:vm'),fs=require('node:fs'),listeners={},out=[],origin='https://example.invalid',button={}
 const make=()=>({style:{},append(){},setAttribute(){},showModal(){this.open=true},close(){this.open=false;this.onclose?.()},remove(){},contentWindow:{postMessage:m=>out.push(JSON.parse(JSON.stringify(m)))}}),els={}
 const ctx={SpitzMemory:require('../office/memory.js'),location:{origin,protocol:'https:'},document:{body:{append(){}},createElement:t=>els[t]=make(),addEventListener(){}},window:{addEventListener:(k,f)=>listeners[k]=f},setTimeout(){},clearTimeout(){}}
 vm.runInNewContext(fs.readFileSync(require.resolve('../office-02.js'),'utf8'),ctx)
 const w=world(),tick=async()=>{for(let i=0;i<40;i++)await new Promise(r=>setImmediate(r))}
 const push=ctx.attachStudio(button,'me',()=>{},null,()=>{},async()=>null,async()=>null,w.desk)
 const last=()=>out.filter(m=>m.type==='one-extra').at(-1)
 return {w,out,tick,last,send:data=>listeners.message({source:els.iframe.contentWindow,origin,data}),find:q=>K.search(K.link(last().facts),q).list.map(x=>x.n.seq),board:()=>rows(w).map(t=>({...t,updated_at:t.created_at})),
  async sync(b,first){push(b);if(first){button.onclick();listeners.message({source:els.iframe.contentWindow,origin,data:{type:'one-ready'}})}await tick()}}
}
test('a long title is checked in full, on the screen and when an answer is sent',async()=>{
 for(const [title,chat] of [['Delete old builds?',true],['A'.repeat(149)+' Delete old builds?',true],['B '.repeat(90)+'release',true],['A'.repeat(190),false]]){
  const b=bridge();rows(b.w)[0].title=title;b.w.t.studio_messages[1].body='ASK SPITZ: Proceed?\nOPTION: Yes\nOPTION: No'
  await b.sync(b.board(),true)
  const a=b.last().asks.find(a=>a.id===id(1));A.deepEqual([a.chat,a.options.length],[chat,chat?0:2],title.slice(-20))
  for(const [job,d] of [[1,{pick:'',text:'Yes'}],[2,{pick:'Yes',text:''}]]){
   b.send({type:'one-answer',job,id:id(1),version:3,seq:2,to:'claude_thread',...d});await b.tick()
   const r=b.out.filter(m=>m.type==='one-done').at(-1);A.equal(r.job,job)
   if(chat)A.match(r.error,/words in chat/);else A.equal(r.ok,true)
  }
  A.equal(b.w.sent.length,chat?0:2)
 }
})
test('a task that moves while the notes are being read is held back until a read that matches the board',async()=>{
 for(const inBoard of [true,false]){
  const {w,sync,out,last,find,tick,board}=bridge()
  const move=()=>{
   w.t.studio_messages.push({task_id:id(1),seq:3,author:'spitz',kind:'decision',body:'Go',set_turn:'claude_thread',created_at:at(8)})
   w.t.studio_memory_v1.splice(2,0,{project:'arcade',task_id:id(1),seq:3,category:'decision',summary:'Newest plan is points.',build:null,replaces:2})
   w.t.studio_tasks=w.t.studio_tasks.map(t=>t.id===id(1)?{...t,version:4,turn:'claude_thread'}:t)
  }
  const first=inBoard?board():board().slice(1)
  w.state.after={studio_memory_v1:move}
  await sync(first,true)
  for(const m of out.filter(m=>m.type==='one-extra'))if(inBoard)A.ok(!m.facts?.some(f=>f.id===id(1)),'mixed read is held back')
  const from=out.length;await sync(board())
  for(const m of out.slice(from).filter(m=>m.type==='one-extra'))A.ok(!m.facts?.some(f=>f.id===id(1))||K.search(K.link(m.facts),'hundreds').list[0].n.seq===3,'#2 is never current on the new board')
  A.deepEqual([find('hundreds'),last().gaps],[[3],0])
 }
})
test('every note lands on a real star',()=>{
 for(const [text,star] of [['The Locker opens',0],['The leaderboard resets',4],['Office tabs moved',6],['A receipt stayed open',11],['The flipper is faster',3]])A.equal(K.starOf(F('spitz-arcade',1,1,'test',text)),star,text)
 A.ok(K.wentLive(F('a',1,1,'build','PR 474 shipped.')));A.ok(!K.wentLive(F('a',1,1,'build','Private 2 was sent for review.')));A.ok(!K.wentLive(F('a',1,1,'test','It went live.')))
})
