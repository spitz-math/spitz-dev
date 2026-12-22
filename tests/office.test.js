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
