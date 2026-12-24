// While you were gone, and the builds with a Play button. Synthetic records only. Run: node --test tests/away.test.js
'use strict'
const test=require('node:test'),A=require('node:assert/strict')
const W=require('../office/away.js'),D=require('../office/desk.js'),lines=require('./crew-lines.json')
const H=36e5,now=Date.UTC(2026,11,24,18)
test('an hour off the screen is an absence, a reload is not',()=>{
 A.deepEqual(W.look(null,now),{seen:now});for(const bad of [{},{seen:'x'},{seen:-1},{seen:now+H},[],{seen:NaN}])A.deepEqual(W.look(bad,now),{seen:now})
 A.deepEqual(W.look({seen:now-H+1},now),{seen:now})
 const v=W.look({seen:now-14*H},now);A.deepEqual(v,{seen:now,since:now-14*H,back:now,shut:false});A.equal(W.span(v),'14 h')
 A.deepEqual(W.look(v,now+6e4),{...v,seen:now+6e4},'the same list after a reload');A.equal(W.look({...v,shut:true},now+6e4).shut,true)
 A.equal(W.look(v,now+3*H).since,now-14*H,'a list nobody put away grows');A.equal(W.look({...v,shut:true},now+3*H).since,now)
 A.equal(W.look({seen:now-60*24*H},now).since,now-7*24*H);A.equal(W.span({since:now-72*H,back:now}),'3 days');A.equal(W.span({since:now-H,back:now}),'1 h')
})
test('only what happened in between is listed, one verdict for each task, what needs you first',()=>{
 const v={seen:now,since:now-10*H,back:now},x=(kind,id,h)=>({kind,id,at:now-h*H}),run=(...l)=>W.gather(l,v).map(y=>y.kind+y.id)
 A.deepEqual(run(x('pass','a',11),x('pass','b',10),x('pass','c',9),x('live','d',-1)),['passc'])
 A.deepEqual(run(x('done','a',1),x('pass','b',2),x('build','c',3),x('live','d',4),x('stuck','e',5),x('hold','f',6),x('needs','g',7)),['needsg','holdf','stucke','lived','buildc','passb','donea'])
 A.deepEqual(run(x('hold','a',5),x('pass','a',2)),['passa']);A.deepEqual(run(x('pass','a',5),x('hold','a',2)),['holda']);A.deepEqual(run(x('hold','a',5),x('hold','a',2)),['holda'])
 A.deepEqual(run(x('pass','a',5),x('live','a',2),x('done','a',1)),['livea']);A.deepEqual(run(x('live','a',5),x('hold','a',2)),['holda','livea'],'trouble after a launch still shows')
 A.deepEqual(run(x('needs','a',5),x('hold','a',5)),['needsa','holda']);A.deepEqual(W.gather([null,undefined,{kind:'odd',id:'a',at:now}],v),[]);for(const none of [null,{},{seen:now}])A.deepEqual(W.gather([x('pass','a',1)],none),[])
})
const me='00000000-0000-4000-8000-00000000000a',pic=me+'/mini-golf/1700000000000.jpg'
const row=(o={})=>({key:'mini-golf',who:'claude_thread',thing:'Mini Golf',note:'New holes',play:lines.goodLinks[0],pic,at:new Date(now).toISOString(),...o})
test('a build is checked again before it gets a Play button',()=>{
 A.deepEqual(D.buildLine(row(),me),{key:'mini-golf',who:'claude_thread',thing:'Mini Golf',note:'New holes',play:lines.goodLinks[0],pic,at:now})
 for(const play of lines.goodLinks)A.equal(D.buildLine(row({play}),me).play,play)
 for(const play of [...lines.badLinks,null,3])A.equal(D.buildLine(row({play}),me),null,String(play))
 for(const x of lines.private)for(const bad of [row({note:x}),row({thing:x})])A.equal(D.buildLine(bad,me),null,x)
 for(const bad of [null,row({key:'__proto__'}),row({who:'constructor'}),row({at:'soon'}),row({note:' '}),row({thing:''})])A.equal(D.buildLine(bad,me),null)
 for(const p of [null,'',pic.replace(me,me.replace('a','b')),me+'/../x.jpg',me+'/mini-golf/1.png','https://x.test/a.jpg'])A.equal(D.buildLine(row({pic:p}),me).pic,'')
})
const jpg=(n=9)=>new Blob([Uint8Array.from([255,216,255,...Array(n).fill(1)])],{type:'text/html'})
function world(files,rows=[row()]){
 const log=[],s={t:now,posts:[]},q=n=>{const x={};let many=0;for(const k of ['select','eq','in','gte','order','range'])x[k]=()=>x;x.limit=v=>(many=v,x);x.then=(ok,no)=>Promise.resolve(n==='studio_builds'?(rows?{data:rows,error:null}:{data:null,error:{message:'no table'}}):{data:n==='studio_messages'?s.posts.slice(0,many):[],count:0,error:null}).then(ok,no);return x}
 const desk=D.reader({from:q,rpc:async()=>({data:null,error:{}}),storage:{from:b=>({download:async p=>{log.push(b+':'+p);await s.gate;const f=files[p];if(f==='throw')throw Error('offline');return f?{data:f,error:null}:{data:null,error:{message:'none'}}}})}},me,x=>x,()=>s.t)
 return {log,desk,s}
}
test('pictures come once, from the private bucket only, and never survive a lost board',async()=>{
 const w=world({[pic]:jpg()}),r=await w.desk.read([]);A.equal(r.builds.length,1);A.equal(w.desk.shot(pic),null)
 A.equal(await w.desk.pictures(r.builds),true);A.equal(w.desk.shot(pic).type,'image/jpeg','whatever the server says it is');A.equal(await w.desk.pictures(r.builds),false);A.deepEqual(w.log,['studio-builds:'+pic])
 w.desk.reset();A.equal(w.desk.shot(pic),null)
 let open;w.s.gate=new Promise(r=>open=r);const late=w.desk.pictures(r.builds);w.desk.reset();open();A.equal(await late,false);A.equal(w.desk.shot(pic),null,'a picture that arrives late is dropped')
 w.s.gate=null;A.equal(await w.desk.pictures(r.builds),true);await w.desk.pictures([]);A.equal(w.desk.shot(pic),null,'a build that is gone takes its picture along')
})
test('each picture is shown as it comes, and one that hangs or cannot be drawn holds up nobody',async()=>{
 const two=pic.replace('mini-golf','chess'),three=pic.replace('mini-golf','cards'),rows=[row(),row({key:'chess',pic:two}),row({key:'cards',pic:three})],w=world({[pic]:jpg(),[two]:jpg(),[three]:jpg(1)},rows),b=(await w.desk.read([])).builds
 globalThis.createImageBitmap=async x=>{if(x.size===4)throw Error('broken');return {close(){}}}
 try{let shown=0;const real=w.desk.pictures(b,()=>shown++);await real;A.equal(shown,2);A.deepEqual([pic,two,three].map(k=>!!w.desk.shot(k)),[true,true,false])}finally{delete globalThis.createImageBitmap}
})
test('a picture that is missing, too big or no JPEG leaves the tile as it was, and is not asked for at every read',async()=>{
 for(const f of [undefined,'throw',jpg(409600),new Blob(['<html>'])]){
  const w=world({[pic]:f}),b=(await w.desk.read([])).builds
  A.equal(await w.desk.pictures(b),false);A.equal(await w.desk.pictures(b),false);A.equal(w.log.length,1);A.equal(w.desk.shot(pic),null);w.s.t+=6e4;await w.desk.pictures(b);A.equal(w.log.length,2)
 }
 A.deepEqual((await world({},null).desk.read([])).builds,[],'no table yet: no buttons')
})
test('work that was sent back is kept apart from what the room celebrates, and a cut-off read says so',async()=>{
 const post=(seq,body,kind='review')=>({task_id:me,seq,kind,body,created_at:new Date(now-seq*6e4).toISOString()}),w=world({},[])
 w.s.posts=[post(1,'HOLD r9. Two findings.'),post(2,'PASS r8.'),post(3,'Nothing to say.','note')]
 const r=await w.desk.read([]);A.deepEqual([r.marks.map(m=>[m.seq,m.what]),r.holds.map(m=>[m.seq,m.what]),r.reach],[[[2,'pass']],[[1,'hold']],0])
 w.desk.reset();w.s.posts=Array.from({length:200},(_,i)=>post(i+1,'x','note'));A.equal((await w.desk.read([])).reach,now-120*6e4)
})
