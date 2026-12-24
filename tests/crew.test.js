// The crew: AI workers that check in. Synthetic records only. Run: node --test tests/crew.test.js
'use strict'
const test=require('node:test'),A=require('node:assert/strict')
const D=require('../office/desk.js'),studioScene=require('../office/scene.js')
const lines=require('./crew-lines.json')
const id=n=>`${n}0000000-0000-4000-8000-000000000000`,now=Date.UTC(2026,11,24,18),iso=m=>new Date(now-m*6e4).toISOString()
const line=(o={})=>({key:'mini-golf',who:'claude_thread',thing:'Mini Golf',doing:'Drawing the last hole.',state:'working',since:iso(50),seen:iso(2),...o})
test('a check-in is checked again before it goes on a tile',()=>{
 A.deepEqual(D.crewLine(line()),{key:'mini-golf',who:'claude_thread',thing:'Mini Golf',doing:'Drawing the last hole.',state:'working',since:now-50*6e4,seen:now-2*6e4})
 for(const bad of [null,line({key:'a b'}),line({key:'__proto__'}),line({who:'constructor'}),line({who:'boss'}),line({state:'gone'}),line({seen:'soon'}),line({thing:' '}),line({doing:''})])A.equal(D.crewLine(bad),null)
 A.ok(D.crewLine(line({doing:'Drawing '+'the hole '.repeat(40)})).doing.length<=140)
 // Other spacing shows as one space on a tile, so it counts as the same words.
 const all=l=>l.flatMap(x=>[x,...['  ','\u00a0',' \u2003 ','\u3000\u3000','\u1680'].map(s=>x.replaceAll(' ',s))])
 for(const x of all(lines.private))for(const bad of [line({doing:x}),line({thing:x}),line({doing:'Now: '+x+' today'})])A.equal(D.crewLine(bad),null,x)
 for(const x of lines.plain)for(const y of all([x]))A.equal(D.crewLine(line({doing:y}))?.doing,x.replace(/ +/g,' '))
 for(const x of all(lines.private).concat(all(lines.plain))){const t=D.crewLine(line({doing:x}));if(t)A.ok(D.crewPlain(t.key,t.thing,t.doing),'what a tile shows is plain: '+x)}
 A.equal(D.crewLine(line({key:'202-555-0142'})),null)
 A.equal(D.crewLine(line({thing:'Student',doing:'ID 0000'})),null)
})
test('stuck means a hand-off nobody took, not a task parked after a pass',()=>{
 const p=(reason,o={})=>({reason,task_id:id(1),seq:4,hours:5.6,title:'SECRET',...o})
 A.deepEqual(D.stuckOf({problems:[p('not_delivered'),p('no_answer',{last_review:'pass'}),p('no_answer',{last_review:'hold'}),p('gone_quiet'),p('waiting_spitz'),p('waiting_chatgpt'),p('waiting_chatgpt',{hours:30}),p('review_loop'),p('not_delivered',{task_id:'x'})]}).map(x=>x.reason),['not_delivered','no_answer','review_loop'])
 A.deepEqual(D.stuckOf({problems:[p('not_delivered'),p('no_answer'),p('review_loop')]},now).map(x=>[x.hours,(now-x.at)/36e5]),[[5,5.35],[5,5.6-3],[5,5.6]].map(([a,b])=>[a,Math.round(b*36e5)/36e5]))
 for(const x of [null,{},{problems:'x'},{problems:[null]}])A.deepEqual(D.stuckOf(x),[])
})
const fake=(crew,health)=>{
 const calls=[],q=n=>{const x={};for(const k of ['select','eq','in','gte','order','limit','range'])x[k]=()=>x;x.then=(ok,no)=>Promise.resolve(n==='studio_crew'?(calls.push(n),crew):{data:[],count:0,error:null}).then(ok,no);return x}
 return {calls,desk:D.reader({from:q,rpc:async k=>(calls.push(k),health)},'me',x=>x,()=>now)}
}
test('the crew and the stuck light are read with the board, and a missing table is just an empty room',async()=>{
 const good=fake({data:[line(),line({key:'x',who:'nobody'})],error:null},{data:{problems:[{reason:'not_delivered',task_id:id(1),seq:1,hours:1}]},error:null})
 const r=await good.desk.read([]);A.deepEqual(r.crew.map(c=>c.key),['mini-golf']);A.equal(r.stuck.length,1)
 await good.desk.read([]);A.equal(good.calls.filter(x=>x==='studio_board_health').length,1);A.equal(good.calls.filter(x=>x==='studio_crew').length,2)
 good.desk.reset();await good.desk.read([]);A.equal(good.calls.filter(x=>x==='studio_board_health').length,2)
 const none=fake({data:null,error:{message:'relation does not exist'}},{data:null,error:{message:'no function'}})
 const n=await none.desk.read([]);A.deepEqual([n.crew,n.stuck],[[],[]])
})
const canvas=()=>{const el={},g={addColorStop(){}},ctx=new Proxy({canvas:el,measureText:s=>({width:String(s).length*12.6})},{get:(o,k)=>k in o?o[k]:/^create/.test(String(k))?()=>g:()=>{},set:(o,k,v)=>(o[k]=v,true)});el.getContext=()=>ctx;return el}
const room=()=>studioScene(canvas(),canvas,Object.fromEntries(['room','cast','spitz','walk','crew','crewwalk','poses','props','planets','space'].map(k=>[k,{width:1600,height:1000}])))
const team=n=>Array.from({length:n},(_,i)=>({key:'w'+i,side:i%2?'gpt':'claude',state:['working','needs','waiting','asleep'][i%4],game:i%3?i:-1}))
test('fifteen workers each get a place you can tap, and keep it when others leave',()=>{
 const s=room(),all=team(15);s.draw('office',1,{crew:all,season:'winter',party:true,wait:2})
 for(const c of all){const [x,y]=s.spotOf(c.key);A.equal(s.find(x,y-.915/1.35*178),'crew:'+c.key);A.ok(x>40&&x<1400&&y>200&&y<880,c.key+' is in the picture')}
 A.equal(new Set(all.map(c=>s.spotOf(c.key).join())).size,15)
 const kept=s.spotOf('w5');s.draw('office',2,{crew:all.slice(3)});A.deepEqual(s.spotOf('w5'),kept);A.equal(s.spotOf('w0'),null)
 s.draw('office',3,{crew:[...all.slice(3),{...all[0],key:'new'}]});A.deepEqual(s.spotOf('w5'),kept);A.ok(s.spotOf('new'))
 s.draw('office',4,{crew:[...all,{...all[0],key:'extra'}]});A.equal(['extra',...all.map(c=>c.key)].filter(k=>!s.spotOf(k)).length,1)
})
test('a game keeps its own person, and nobody meets a twin while there are people left',()=>{
 const used=[],crew={name:'crew',width:1920,height:528},spy=()=>{const el=canvas(),c=el.getContext();c.drawImage=(...a)=>{if(a[0]===crew)used.push(a[1]/240+8*(a[2]/264))};return el}
 const s=studioScene(canvas(),spy,{room:{width:2142,height:1292},cast:{width:1680,height:1056},crew}),all=[18,17,-1,12,-1,16,14,3].map((game,i)=>({key:'k'+i,game,side:'claude',state:'working'}))
 s.draw('office',1,{crew:all});A.equal(used.length,16)
 const w=s.wearing();A.deepEqual([w.k0,w.k1,w.k3,w.k5,w.k6],[2,7,0,1,6]);A.equal(new Set(Object.values(w)).size,8)
 s.draw('office',2,{crew:all.slice(4)});A.deepEqual(s.wearing(),Object.fromEntries(all.slice(4).map(c=>[c.key,w[c.key]])))
})
test('every place can be reached on foot, and strollers go out and come home',()=>{
 const s=room(),{spots,route,floor}=s.roads()
 for(let i=0;i<floor.length;i++)A.ok(route(0,i),'no way to '+i)
 for(let i=0;i<spots;i++)for(const [x,y] of route(i,22))A.ok(x>0&&y>0)
 const all=team(9).map(c=>({...c,state:'working'})),home={},out=new Set();let last={}
 for(let t=0;t<200;t+=.25){
  s.draw('office',t,{crew:all})
  for(const c of all){const p=s.spotOf(c.key);home[c.key]??=p;if(last[c.key])A.ok(Math.hypot(p[0]-last[c.key][0],p[1]-last[c.key][1])<20,c.key+' jumped at '+t);last[c.key]=p;if(Math.hypot(p[0]-home[c.key][0],p[1]-home[c.key][1])>60)out.add(c.key)}
 }
 A.ok(out.size>=3,'only '+out.size+' went for a walk')
 s.draw('office',500,{crew:all});for(const c of all)A.deepEqual(s.spotOf(c.key),home[c.key]) // After a long gap everyone is in place.
})
test('a newcomer walks in from the door, but nobody does when the board first opens',()=>{
 const s=room(),all=team(6).map(c=>({...c,state:'working'}));s.draw('office',1,{crew:all});const seen=s.spotOf('w3');s.draw('office',1.04,{crew:all});A.deepEqual(s.spotOf('w3'),seen)
 const more=[...all,{key:'new',side:'claude',state:'working',game:2}];s.draw('office',1.1,{crew:more});const from=s.spotOf('new')
 for(let t=1.2;t<30;t+=.1)s.draw('office',t,{crew:more})
 const end=s.spotOf('new');A.ok(Math.hypot(end[0]-from[0],end[1]-from[1])>40);s.draw('office',90,{crew:more});A.deepEqual(s.spotOf('new'),end)
})
test('Spitz works at the desk, goes for a burger and comes back, without a jump',()=>{
 const s=room(),at=[];for(let t=0;t<180;t+=.1){s.draw('office',t,{});at.push(s.boss())}
 for(let i=1;i<at.length;i++)A.ok(Math.hypot(at[i].x-at[i-1].x,at[i].y-at[i-1].y)<12,'jumped at '+i/10)
 A.ok(at[100].desk);A.ok(at.some(a=>a.eats));A.ok(at[890].desk);A.deepEqual(at[0],at[900])
})
const all8=()=>team(8).map(c=>({...c,state:'working'})),where=(s,crew)=>crew.map(c=>s.spotOf(c.key))
const late=()=>{const art={},s=studioScene(canvas(),canvas,art);return {s,art,add:k=>art[k]={width:1600,height:1000}}}
test('pictures that arrive one at a time never send the crew back to the door',()=>{
 for(const pause of [true,false])for(const order of [['room','cast','spitz','walk','crew','crewwalk','poses','props','planets','space'],['space','planets','crewwalk','room','crew','poses','cast']]){
  const {s,add}=late(),crew=all8();let t=11,first=null
  for(const k of order){add(k);for(let i=0;i<3;i++){if(!pause)t+=.04;s.draw('office',t,{crew,pause});const now=where(s,crew);if(now.every(Boolean)){first??=now;A.deepEqual(now,first,k)}}}
  A.ok(first);A.equal(new Set(first.map(String)).size,8)
 }
})
test('the board may arrive after the pictures, or drop out for a moment',()=>{
 const s=room(),crew=all8();s.draw('office',11,{crew:[]});s.draw('office',11.1,{crew});const at=where(s,crew),w=s.wearing();A.equal(new Set(at.map(String)).size,8)
 s.draw('office',11.2,{crew:[]});s.draw('office',11.3,{crew});A.deepEqual(where(s,crew),at);A.deepEqual(s.wearing(),w)
})
test('with motion paused a newcomer is simply in place',()=>{
 const s=room(),crew=all8();s.draw('office',1,{crew:crew.slice(0,3),pause:true});s.draw('office',1,{crew:crew.slice(0,4),pause:true})
 const still=s.spotOf('w3');s.draw('office',900,{crew:crew.slice(0,4)});A.deepEqual(s.spotOf('w3'),still)
})
test('a look at the Galaxy changes nobody\'s place or outfit',()=>{
 const s=room(),crew=all8();s.draw('office',11,{crew});s.draw('office',11.1,{crew:crew.slice(2)});const at=where(s,crew.slice(2)),w=s.wearing()
 s.draw('galaxy',11.2,{games:[],ships:[]});A.deepEqual(where(s,crew.slice(2)),at);s.draw('office',11.3,{crew:crew.slice(2)});A.deepEqual(where(s,crew.slice(2)),at);A.deepEqual(s.wearing(),w)
})
test('nobody shares a place with somebody who stands, whoever joins',()=>{
 const s=room(),crew=team(13).map(c=>({...c,state:'working'})),last={}
 for(let t=0;t<260;t+=.1){
  const here=crew.slice(0,Math.min(13,5+Math.floor(t/11)));s.draw('office',t,{crew:here});const still=[]
  for(const c of here){const p=s.spotOf(c.key),q=last[c.key];if(q&&q[0]===p[0]&&q[1]===p[1])still.push(p);last[c.key]=p}
  for(let i=0;i<still.length;i++)for(let j=0;j<i;j++)A.ok(Math.hypot(still[i][0]-still[j][0],still[i][1]-still[j][1])>25,'two in one place at '+t)
 }
})
test('no road runs through a standing place',()=>{
 const {spots,route,ROADS}=room().roads();for(let i=0;i<spots;i++)A.equal(ROADS.filter(r=>r.includes(i)).length,1,'place '+i)
})
test('whoever falls asleep on a stroll goes home first',()=>{
 const s=room(),crew=all8();let gone=null,t=0;s.draw('office',0,{crew});const home=Object.fromEntries(crew.map(c=>[c.key,s.spotOf(c.key)]))
 for(;t<100&&!gone;t+=.1){s.draw('office',t,{crew});gone=crew.find(c=>Math.hypot(s.spotOf(c.key)[0]-home[c.key][0],s.spotOf(c.key)[1]-home[c.key][1])>90)}
 A.ok(gone);gone.state='asleep';for(const end=t+15;t<end;t+=.1)s.draw('office',t,{crew});A.ok(Math.hypot(s.spotOf(gone.key)[0]-home[gone.key][0],s.spotOf(gone.key)[1]-home[gone.key][1])<30)
})
test('with fifteen workers every one can be clicked on the body',()=>{
 const s=room(),crew=team(15).map(c=>({...c,state:'working'}));s.draw('office',500,{crew,plain:true})
 for(const c of crew){const [x,y]=s.spotOf(c.key);A.match(String(s.find(x,y-40)),/^crew:/)}
})
test('ships and the show camera draw in both views',()=>{
 const s=room(),ships=team(8).filter(c=>c.game>=0)
 for(const v of ['office','galaxy'])for(const cam of [null,{x:0,y:0,k:2.4},{x:1440,y:900,k:1.05}])s.draw(v,7,{crew:team(8),ships,cam,games:[],season:'winter'})
})
