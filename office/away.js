// While you were gone: which visit this is, and what to list from the time in between.
// The visit is remembered on this device only, for one account. Everything listed is asked from the board again each time.
;(function(root){
'use strict'
const HOUR=36e5,WEEK=6048e5
const num=x=>Number.isFinite(x)&&x>0?x:0
// Called whenever the Office is really on screen. An hour without that is an absence.
// A list that was never put away grows with the next absence, so nothing is lost by a quick look.
function look(v,now){
 const seen=num(v?.seen)
 if(!seen||seen>now)return {seen:now}
 const kept={seen:now,...(num(v.since)&&num(v.back)?{since:v.since,back:v.back,shut:!!v.shut}:{})}
 if(now-seen<HOUR)return kept
 return {seen:now,since:Math.max(now-WEEK,kept.since&&!kept.shut?kept.since:seen),back:now,shut:false}
}
const KINDS=['needs','hold','stuck','live','build','pass','done']
// items: {kind,id,at}. Only the time in between counts. A task says its latest verdict once, and a launch says more than the pass before it.
function gather(items,v){
 if(!v?.since)return []
 const inside=items.filter(x=>x&&x.at>v.since&&x.at<=v.back&&KINDS.includes(x.kind)).sort((a,b)=>b.at-a.at)
 const has=(kinds,x)=>inside.find(y=>y!==x&&y.id===x.id&&kinds.includes(y.kind))
 const seen=new Set()
 return inside.filter(x=>{
  const verdict=x.kind==='pass'||x.kind==='hold',key=(verdict?'verdict':x.kind)+'/'+x.id
  if(seen.has(key))return false
  seen.add(key)
  const live=has(['live'],x)
  return !(verdict&&live&&live.at>=x.at)&&!(x.kind==='done'&&(live||has(['pass'],x)))
 }).sort((a,b)=>KINDS.indexOf(a.kind)-KINDS.indexOf(b.kind)||b.at-a.at)
}
const span=v=>{const h=(v.back-v.since)/HOUR;return h<48?Math.max(1,Math.round(h))+' h':Math.round(h/24)+' days'}
const api={look,gather,span,KINDS}
if(typeof module!=='undefined'&&module.exports)module.exports=api
else root.SpitzAway=api
})(globalThis)
