// node --test tests/office.test.js. Synthetic records only.
const {test}=require('node:test')
const assert=require('node:assert/strict')
const project=require('../office/activity')
const fs=require('node:fs')
const vm=require('node:vm')
const base=Date.parse('2020-01-01T10:00:00Z')
const iso=s=>new Date(base+s*1000).toISOString()
const a='claude_thread', b='chatgpt_chat'
const task={id:'item',project:'demo',title:'Item',turn:a,version:5,updated_at:iso(4),status:'open'}
function msg(seq,author,kind,set_turn,age=seq){
  return {seq,author,kind,set_turn,set_status:null,task_id:'item',created_at:iso(age),body:'omit',refs:['omit']}
}
const history=[msg(1,b,'review',a),msg(2,a,'report',b),msg(3,a,'note',null),msg(4,b,'review',a)]
const check=(messages=history,t=task,meta={})=>project([t],messages,{tasks:[{id:t.id,...meta}]},base+100000)
test('the resubmission starts its own round, even in descending query order',()=>{
 const r=check([...history].reverse())
 assert.deepEqual(r.returns.map(x=>[x.ask,x.reply,x.at-x.sent]),[[2,4,2000]])
 assert.equal(r.posts.length,4)
 assert.ok(!JSON.stringify(r).includes('omit'))
})
test('neutral notes keep the pair, extra transfers and status changes break it',()=>{
 for(const replacement of [msg(3,b,'note',a),{...history[2],set_status:'blocked'},msg(3,b,'decision',null)])
  assert.equal(check([...history.slice(0,2),replacement,history[3]]).returns.length,0)
 assert.equal(check([...history.slice(0,3),{...history[3],set_status:'done'}],{...task,status:'done'}).returns.length,1)
})
test('gaps, time reversals, wrong destination, task and version are not returns',()=>{
 for(const list of [history.slice(0,3),[...history,history[3]],history.filter(m=>m.seq!==3),
    ...[{created_at:iso(1)},{created_at:iso(150)},{created_at:'invalid'},{set_turn:'spitz'},
     {author:'claude_thread'},{task_id:'elsewhere'},{kind:'note'}].map(diff=>[...history.slice(0,3),{...history[3],...diff}])])
  assert.equal(check(list).returns.length,0)
 assert.equal(check(history,{...task,version:6}).returns.length,0)
 assert.equal(check(history.slice(1)).limited,true)
 assert.equal(check(null).readable,false)
})
test('a recorded read is role-specific and must follow the current update',()=>{
 const reads={read:{[a]:iso(6),[b]:iso(9)}}
 assert.deepEqual(check(history,task,reads).events.map(x=>x.state),['read'])
 for(const read of [{[b]:iso(8)},{[a]:iso(2)},{[a]:iso(135)}])
  assert.deepEqual(check(history,task,{read}).events,[])
 for(const status of ['blocked','done'])assert.deepEqual(check(history,{...task,status},reads).events,[])
})
test('accepted wake stays distinct from start, reads and version-bound heartbeat',()=>{
 const t={...task,turn:'openai_worker'}
 const run={status:'started',at:iso(6),heartbeat:iso(80),version:t.version}
 const wake={gptwake:{version:t.version,at:iso(5),code:202}}
 assert.equal(check(history,t,wake).events[0].state,'accepted')
 assert.equal(check(history,t,{run,...wake}).events[0].state,'heartbeat')
 assert.equal(check(history,t,{run:{...run,heartbeat:null}}).events[0].state,'started')
 assert.deepEqual(check(history,t,{run:{...run,version:1}}).events,[])
 assert.deepEqual(check(history,t,{run:{...run,heartbeat:iso(2)}}).events,[])
 assert.deepEqual(check(history,task,{run,...wake}).events,[])
})
test('the dashboard ledger rejects stale, conflicting, and duplicate rows and strips private data',()=>{
 const ctx={}
 vm.runInNewContext(fs.readFileSync(require.resolve('../office-02.js'),'utf8'),ctx)
 const accept=ctx.officeLedger()
 assert.equal(accept([{...task,brief:'omit',refs:['omit']}])[0].brief,undefined)
 for(const rows of [[task,task],[{...task,project:'other'}],[{...task,version:2}],
    [{...task,turn:b}],[{...task,id:'__proto__'}],null])assert.equal(accept(rows),null)
 assert.equal(accept([{...task,version:6,turn:null}])[0].turn,null)
})

function mail(messages, taskFields = {}) {
  const last = messages.at(-1)
  const row = {...task, created_by:b, created_at:iso(0), version:last.seq+1, turn:last.set_turn, ...taskFields}
  return check([...messages].reverse(),row)
}
const review=(n,author)=>msg(n,author,'review',author===a?b:a)
const pairs=r=>r.returns.map(x=>[x.ask,x.reply,x.source])

test('the first review back to the creator has a creation time and no invented request number',()=>{
 const r=mail([review(1,a)])
 assert.deepEqual(pairs(r),[[null,1,'brief']])
 assert.equal(r.returns[0].sent,base)
 assert.equal(r.returns[0].from,b)
 assert.equal(r.returns[0].who,a)
 assert.equal(r.posts.length,1)
 assert.deepEqual(r.events,[])
 assert.deepEqual(pairs(mail([review(1,b),review(2,a)])),[[1,2,'exchange']])
})
test('a brief requires the actual first review, valid time and an explicit return to the creator',()=>{
 const first=review(1,a)
 for(const fields of [{created_by:a},{created_by:null},{created_at:iso(3)},{created_at:'broken'},{created_at:null},{turn:'spitz'}])
  assert.deepEqual(mail([first],fields).returns,[])
 for(const change of [{seq:2},{kind:'note'},{kind:'report'},{set_turn:null},{set_turn:'spitz'},{set_turn:a},{author:'other'},{set_status:'blocked'},{task_id:'elsewhere'}])
  assert.deepEqual(mail([{...first,...change}]).returns,[])
 assert.deepEqual(mail([msg(1,a,'note',null),review(2,a)]).returns,[])
 assert.equal(mail([{...first,set_status:'done'}],{status:'done',turn:null}).returns.length,1)
})
test('a question then alternating reviews pair once each in both sort orders',()=>{
 const log=[msg(1,b,'report',null),msg(2,b,'report',null),msg(3,b,'question',a)]
 for(let n=4;n<=10;n++) log.push(review(n,n%2?b:a))
 log.push(msg(11,b,'review',null))
 const expected=[[9,10,'exchange'],[7,8,'exchange'],[5,6,'exchange'],[3,4,'request']]
 assert.deepEqual(pairs(mail(log,{turn:b})),expected)
 assert.deepEqual(pairs(check(log,{...task,version:12,turn:b})),expected)
 assert.deepEqual(pairs(mail(log.slice(7),{turn:b})),[])
 assert.equal(mail(log.slice(7)).limited,true)
})
test('a reply to a brief is never reused as the start of another exchange',()=>{
 assert.deepEqual(pairs(mail([review(1,a),review(2,b),review(3,a)])),[[2,3,'exchange'],[null,1,'brief']])
})
test('review exchanges tolerate neutral notes but stop at ambiguity, status changes and wrong roles',()=>{
 const log=[review(1,b),msg(2,b,'note',null),review(3,a)]
 assert.deepEqual(pairs(mail(log)),[[1,3,'exchange']])
 for(const middle of [msg(2,b,'note',a),msg(2,b,'decision',null),{...log[1],set_status:'blocked'}])
  assert.deepEqual(mail([log[0],middle,log[2]]).returns,[])
 for(const change of [{author:b},{set_turn:'spitz'},{kind:'report'},{set_status:'blocked'},{created_at:iso(0)},{task_id:'elsewhere'}])
  assert.deepEqual(mail([log[0],log[1],{...log[2],...change}]).returns,[])
 assert.deepEqual(mail([log[0],log[2]]).returns,[])
 assert.deepEqual(mail([...log,log[2]]).returns,[])
 assert.deepEqual(mail(log,{version:5}).returns,[])
})
test('a revision report opens a new round even after a review',()=>{
 const h=[review(1,b),msg(2,a,'report',b),review(3,b),msg(4,b,'note',null),msg(5,a,'report',b),review(6,b)]
 assert.deepEqual(pairs(mail(h)),[[5,6,'request'],[2,3,'request']])
})
test('creation metadata stays in the parent and no private text enters the activity feed',()=>{
 const ctx={}
 vm.runInNewContext(fs.readFileSync(require.resolve('../office-02.js'),'utf8'),ctx)
 const rows=ctx.officeLedger()([{...task,version:2,turn:b,created_by:b,created_at:iso(0),brief:'omit',refs:['omit']}])
 const feed=project(rows,[review(1,a)],{},base+10000)
 assert.deepEqual(pairs(feed),[[null,1,'brief']])
 const frame=ctx.officeFrameRows(rows)
 assert.deepEqual(Object.keys(frame[0]).sort(),['id','project','status','title','turn','updated_at','version'])
 assert.equal(ctx.officeFrameRows(null),null)
 assert.ok(!JSON.stringify([rows,frame,feed]).includes('omit'))
})

test('a truncated report can be a reply, never assume it begins a new pair',()=>{
 const log=[msg(1,b,'question',a),msg(2,a,'report',b),review(3,b)]
 assert.deepEqual(pairs(mail(log)),[[1,2,'request']])
 const partial=mail(log.slice(1))
 assert.deepEqual(pairs(partial),[])
 assert.equal(partial.limited,true)
 assert.equal(partial.posts.length,2)
})

test('notes and alternating reports cannot resolve a missing prefix, a fresh request can',()=>{
 const cut=[msg(4,a,'note',null),msg(5,b,'report',a),msg(6,a,'report',b),
  review(7,b),msg(8,b,'note',null),review(9,a),msg(10,b,'request',a),review(11,a)]
 assert.deepEqual(pairs(mail(cut)),[[10,11,'request']])
 for(const end of [msg(10,b,'decision',null),{...review(10,b),set_status:'blocked'},msg(10,b,'answer',a)])
  assert.deepEqual(pairs(mail([...cut.slice(0,6),end,msg(11,a,'report',b),review(12,b)])),[[11,12,'request']])
})

test('incomplete first review evidence is visible and never creates an invented brief',()=>{
 const log=[review(1,a),review(2,b),review(3,a)]
 for(const fields of [{created_by:'spitz'},{created_by:null},{created_at:null},{created_at:iso(9)}]){
  const r=mail(log,fields)
  assert.equal(r.limited,true)
  assert.ok(r.returns.every(x=>x.source!=='brief'))
  assert.equal(r.posts.length,3)
 }
 assert.deepEqual(pairs(mail(log,{created_at:null})),[[2,3,'exchange']])
 const later=[...log,msg(4,b,'report',a),review(5,a)]
 assert.deepEqual(pairs(mail(later,{created_by:'spitz'})),[[4,5,'request']])
})

test('a report after a review is a fresh start even in a truncated window',()=>{
 const log=[review(3,b),msg(4,a,'report',b),msg(5,a,'note',null),review(6,b)]
 assert.deepEqual(pairs(mail(log)),[[4,6,'request']])
 assert.deepEqual(pairs(mail(log.slice(1))),[])
})

// Exercise the actual dashboard entry point as well as the shared projection.
const html=fs.readFileSync(require.resolve('../index.html'),'utf8')
const dashboard={studioActivity:project}
vm.runInNewContext(html.slice(html.indexOf('function studioReturn('),html.indexOf('let nowSeq =')),dashboard)
const deskTask={...task,project:'spitz-studio',created_by:b,created_at:iso(0),turn:b}
const route=(log,fields={},health=null,now=base+90000)=>dashboard.studioReturn(
  {...deskTask,version:log.at(-1).seq+1,updated_at:log.at(-1).created_at,...fields},[...log].reverse(),now,health)
const priorRound=[msg(1,b,'question',a),review(2,a)]
const resubmitted=[...priorRound,review(3,b),review(4,a)]
test('Now and Star Mail agree when a second review is itself the request',()=>{
 const log=resubmitted.map(m=>({...m,seq:m.seq+64}))
 assert.deepEqual(pairs(mail(log)),[[67,68,'exchange'],[65,66,'request']])
 assert.match(route(log)?.reason||'',/Review #68 returned for #67/)
 assert.match(route(log.slice(0,2)).reason,/Review #66 returned for #65/)
 assert.equal(route(log.slice(1)),null)
 assert.equal(route(log.slice(2)),null)
 assert.equal(route(log.slice(0,3)),null)
})
test('no old result may cover a new assignment or unreliable history',()=>{
 for(const fields of [{status:'done'},{status:'blocked'},{project:'other'},{version:6},{turn:a}])
   assert.equal(route(resubmitted,fields),null)
 for(const change of [{body:'  '},{set_status:'blocked'},{author:a},{set_turn:'spitz'},{task_id:'other'},{created_at:iso(9)}])
   assert.equal(route([...priorRound,{...review(3,b),...change},review(4,a)]),null)
 assert.equal(route([review(1,a),review(2,b),msg(3,b,'decision',null),review(4,a)]),null)
 assert.equal(route([...resubmitted,msg(5,b,'question',a)]),null)
 assert.equal(route([...resubmitted,msg(5,a,'note',b)]),null)
})
test('a report after a review can start a new round with neutral notes',()=>{
 const log=[...priorRound,msg(3,b,'report',a),msg(4,a,'note',null),review(5,a)]
 assert.match(route(log)?.reason||'',/Review #5 returned for #3/)
 assert.equal(route(log.slice(2)),null)
 assert.equal(route([msg(1,b,'question',a),msg(2,a,'report',b),review(3,b)],{turn:b}),null)
})
test('a current read is separate from a run and cannot reset the idle clock',()=>{
 const read=at=>({tasks:[{id:'item',read:{[b]:iso(at)}}]})
 const r=route(resubmitted,{},read(20),base+1804000)
 assert.ok(r?.overdue)
 assert.match(r.reason,/Board read/)
 assert.match(r.reason,/Pickup unconfirmed/)
 assert.doesNotMatch(r.reason,/started|working|finished|omit/i)
 for(const h of [read(2),read(200),{tasks:[...read(20).tasks,...read(21).tasks]},{tasks:[{id:'item',read:{[a]:iso(15)}}]}])
   assert.doesNotMatch(route(resubmitted,{},h).reason,/Board read/)
 const recent=route([...resubmitted,msg(5,b,'note',null,1790)],{},read(20),base+1804000)
 assert.equal(recent.overdue,false)
 assert.match(recent.reason,/note at #5/)
 assert.doesNotMatch(recent.reason,/Board read/)
})

test('Now recognizes the first review of a brief without inventing a request number',()=>{
 const first=review(1,a)
 const result=route([first])
 assert.match(result?.reason||'',/^First review #1 returned for the task brief · /)
 assert.equal(result.overdue,false)
 assert.doesNotMatch(result.reason,/#0|for #1/)
 const later=route([first,msg(2,b,'note',null,40)])
 assert.match(later.reason,/note at #2/)
 assert.equal(route([first],{},null,base+1801000).overdue,true)
 assert.match(route([first],{},{tasks:[{id:'item',read:{[b]:iso(8)}}]}).reason,/Board read.*Pickup unconfirmed/)
})
test('a first review requires a verified creator, clock, identity and complete sequence',()=>{
 for(const fields of [{created_by:null},{created_by:a},{created_by:'spitz'},{created_at:null},
   {created_at:iso(2)},{version:1},{version:3},{turn:a},{status:'blocked'},{project:'other'}])
  assert.equal(route([review(1,a)],fields),null)
 for(const fields of [{body:''},{kind:'report'},{set_turn:null},{author:b},{set_status:'done'},{seq:2}])
  assert.equal(route([{...review(1,a),...fields}]),null)
 assert.equal(route([review(1,a),review(2,b),review(3,a)]).reason.split(' · ')[0],'Review #3 returned for #2')
 assert.equal(route([review(1,a),review(2,a)]),null)
 assert.equal(route([review(1,a),msg(2,a,'note',null),msg(3,b,'decision',null)]),null)
 assert.equal(route([review(1,a),review(1,a)]),null)
})

test('an intervening ChatGPT note belongs to the request, never the idle clock',()=>{
 const log=[review(1,a),msg(2,b,'question',a),msg(3,b,'note',null),review(4,a)]
 assert.ok(pairs(mail(log)).some(([q,r])=>q===2&&r===4))
 const result=route(log)
 assert.match(result?.reason||'',/Review #4 returned for #2/)
 assert.doesNotMatch(result.reason,/note at #3/)
 assert.equal(route(log,{},null,base+1803999).overdue,false)
 assert.equal(route(log,{},null,base+1804000).overdue,true)
 const later=route([...log,msg(5,b,'note',null,90)],{},null,base+1804000)
 assert.equal(later.overdue,false)
 assert.match(later.reason,/note at #5/)
 assert.equal(route(log.slice(2)),null)
 for(const change of [{author:'openai_worker'},{author:'spitz'},{set_turn:a},{set_turn:b},{set_status:'done'},{body:'  '},{seq:4},{task_id:'other'}])
  assert.equal(route([log[0],log[1],{...log[2],...change},log[3]]),null)
})
test('multiple neutral notes keep the same request and cannot manufacture a missing start',()=>{
 const log=[...priorRound,review(3,b),msg(4,b,'note',null),msg(5,a,'note',null),msg(6,b,'note',null),review(7,a)]
 assert.match(route(log)?.reason||'',/Review #7 returned for #3/)
 assert.equal(route(log.slice(2)),null)
 assert.equal(route(log.slice(3)),null)
 assert.equal(route(log,{turn:a}),null)
 assert.equal(route(log,{status:'blocked'}),null)
})

const statusCtx={Date:class extends Date{static now(){return base+100000000}}}
vm.runInNewContext(html.slice(html.indexOf('const clock = t =>'),html.indexOf('function studioReturn(')),statusCtx)
function studioStatus(x,fields={},dup=false){
 const now=statusCtx.Date.now(),t={...deskTask,turn:'claude',version:9,updated_at:new Date(now-41*60000).toISOString(),...fields}
 const row={id:t.id,...x},rows=dup?[row,row]:[row]
 return statusCtx.nowState(t,[],dup?null:row,project([t],null,{tasks:rows},now).events)
}
const earlier=minutes=>new Date(statusCtx.Date.now()-minutes*60000).toISOString()
test('Studio wake age, delayed opening and failed delivery stay distinct from pickup',()=>{
 const wake={version:9,at:earlier(40),code:202}
 const waiting=studioStatus({wake})
 assert.match(waiting.next,/10 minutes/)
 assert.match(waiting.detail,/Wake accepted 40 min ago.*Pickup unconfirmed/)
 assert.doesNotMatch(studioStatus({wake:{...wake,at:earlier(9)}}).next,/10 minutes/)
 assert.match(studioStatus({wake:{...wake,code:500}}).next,/up to 3 times/)
 assert.match(studioStatus({wake,read:{claude:earlier(36)}}).detail,/Board read 36 min ago.*Pickup unconfirmed/)
 assert.doesNotMatch(studioStatus({wake,read:{claude:earlier(36)}}).next,/10 minutes/)
 assert.doesNotMatch(studioStatus({wake},{},true).next,/10 minutes/)
})
test('Studio inactivity and handoff warnings respect role and task status',()=>{
 const q=studioStatus({})
 assert.match(q.next,/hourly/)
 assert.match(q.detail,/no movement for 41 min/)
 assert.match(studioStatus({handoffs:9}).next,/Open it and decide/)
 assert.doesNotMatch(studioStatus({handoffs:7}).next,/Open it and decide/)
 assert.doesNotMatch(studioStatus({},{turn:'claude_thread'}).next,/hourly/)
 assert.equal(studioStatus({handoffs:9},{status:'blocked'}).label,'Blocked')
 const read=studioStatus({read:{claude:earlier(1560)}},{updated_at:earlier(1600)})
 assert.match(read.detail,/Board read 26 h ago.*Pickup unconfirmed/)
})

const {catchUp,memoryQuery}=require('../office/model')
const hour=3600000
test('digest keeps old decisions, owners and blocked work visible exactly once',()=>{
 const rows=['spitz',null,'claude_thread','chatgpt_chat','spitz'].map((turn,i)=>
   ({...task,id:String(i),turn,status:i===4?'done':i===0||i===2?'blocked':'open'}))
 const feed={readable:true,posts:rows.map(t=>({id:t.id,at:base-48*hour,seq:1})),returns:[]}
 const report=catchUp(rows,feed,base,8)
 assert.deepEqual(report.groups.attention.map(x=>x.task.id),['0','1'])
 assert.deepEqual(report.groups.blocked.map(x=>x.task.id),['2'])
 assert.equal(report.groups.recent.length,0)
 assert.equal(report.updated,0)
 assert.equal(report.returns,0)
})
test('digest uses real return pairs, separates last author from current owner and deduplicates',()=>{
 const feed=check()
 const report=catchUp([task],feed,base+10000,8)
 const [item]=report.groups.recent
 assert.equal(report.groups.recent.length,1)
 assert.equal(report.updated,1)
 assert.equal(item.replies,1)
 assert.equal(item.last.seq,4)
 assert.equal(item.last.who,b)
 assert.equal(item.task.turn,a)
 assert.equal(report.returns,1)
 assert.ok(!JSON.stringify(report).includes('omit'))
})
test('digest boundaries include the exact cutoff, exclude future posts, and age out',()=>{
 const rows=['early','edge','new','future','other'].map(id=>({...task,id,project:id==='other'?'not-demo':'demo'}))
 const times=[-8*hour-1,-8*hour,0,1,0]
 const feed={readable:true,posts:rows.map((t,i)=>({id:t.id,at:base+times[i],seq:1})),returns:[]}
 const report=(h,t=base)=>catchUp(rows,feed,t,h,'demo').groups.recent.map(x=>x.task.id)
 assert.deepEqual(report(8),['new','edge'])
 assert.deepEqual(report(24),['new','edge','early'])
 assert.deepEqual(report(8,base+1),['future','new'])
 assert.deepEqual(report(168,base+169*hour),[])
 assert.equal(catchUp(rows,feed,base,24,'missing').updated,0)
})
test('closed tasks, missing history and partial cuts never fabricate a reply',()=>{
 const closed={...task,status:'done',turn:'spitz'}
 const feed=check(history,closed)
 assert.equal(catchUp([closed],feed,base+10000,8).groups.recent.length,1)
 for(const f of [null,{...feed,readable:false},check([history[3]]),check([history[0],history[3]])]){
   const report=catchUp([closed],f,base+10000,8)
   assert.equal(report.returns,0)
   assert.equal(report.groups.attention.length,0)
 }
})
test('Galaxy finds ID fragments, participants and exact sequence references in any order',()=>{
 const fields=['Office 02','demo-studio','ab12-test','Claude','ChatGPT']
 for(const q of ['#12','  clAUde #11   #12','ab12 #12 studio','02 office ChatGPT'])assert.equal(memoryQuery(q)(fields,[11,12]),true)
 for(const q of ['#1','#120','#11 #3','ab13','   #0012'])assert.equal(memoryQuery(q)(fields,[11,12]),false)
 assert.equal(memoryQuery('#1')(['literal #1']),false)
 assert.equal(memoryQuery('#1')(fields,[null,1]),true)
})
test('Catch up retains only continuously unchanged rows during overlapping reads',()=>{
 const {digestHistory}=require('../office/model')
 const rows=['reader','moved','gone'].map(id=>({id,version:2}))
 const posts=rows.map(({id})=>({id,seq:1,at:100}))
 const feed={readable:true,limited:true,posts,returns:[...posts],other:'omit'}
 const full=digestHistory(null,[],rows,feed,false)
 assert.equal(full.other,undefined)
 const next=[rows[0],{...rows[1],version:3}]
 const pending=digestHistory(full,rows,next,null,true)
 assert.deepEqual(pending.posts,[posts[0]])
 assert.deepEqual(pending.returns,[posts[0]])
 assert.equal(pending.limited,true)
 const rolled=digestHistory(pending,next,rows,null,true)
 assert.deepEqual(rolled,pending)
 assert.equal(feed.posts.length,3)
 assert.equal(digestHistory(rolled,rows,rows,{...feed,readable:false},false),null)
 assert.equal(digestHistory(null,rows,rows,null,true),null)
 assert.deepEqual(digestHistory(rolled,rows,rows,feed,false),full)
})
test('Galaxy searches literal numbers in saved titles and bodies, keeping post matches strict',()=>{
 const note=['Fix level #12','See #5, please.']
 const match=q=>memoryQuery(q)(note,[],true)
 for(const q of ['#12',' #5 ','#5 #12 FIX','level','please'])assert.equal(match(q),true)
 for(const q of ['#1','#120','#50','other #5'])assert.equal(match(q),false)
 assert.equal(memoryQuery('#5')(['see #50'],[],true),false)
 assert.equal(memoryQuery('#12')(['#120'],[],true),false)
 assert.equal(memoryQuery('#12')(note,[120]),false)
 assert.equal(memoryQuery('#120')(note,[120]),true)
})
