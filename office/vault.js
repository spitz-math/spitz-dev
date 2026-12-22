'use strict'
function SpitzVault({$,e,btn,pop,info,atTime,role,projects,title,current,account,revision,available,source}){
 const M=window.SpitzMemory
 let data=null,job=0,timer,project='',offset=0,shown=[],links=[],waiting=false
 const visible=()=>$('pop').open&&$('vault')
 const send=o=>window.parent.postMessage(o,location.origin)
 function clear(){
  clearTimeout(timer)
  if(waiting)send({type:'one-memory-stop'})
  job++;data=null;shown=[];links=[];waiting=false;offset=0
 }
 function invalidate(){
  if(!visible()){clear();return}
  clear()
  $('vaultContent').innerHTML=''
  $('vaultStatus').textContent='Board changed or snapshot expired. Load a fresh copy.'
 }
 function show(){
  clear()
  project=projects().includes(current())?current():projects()[0]||''
  pop('Spitz Memory','<div id="vault"><label>Project key<input id="vaultKey" maxlength="128" autocomplete="off" list="vaultProjects" value="'+e(project)+'"></label>'+
    '<datalist id="vaultProjects">'+projects().map(p=>'<option value="'+e(p)+'">'+e(title(p))+'</option>').join('')+'</datalist>'+
    '<button class="gold full" data-v="load">Load project history</button>'+
    '<p id="vaultStatus" role="status">Search past the recent board. Includes task titles, post details such as author and time, and reviewed summaries where available. No private message text. Check the original before acting.</p>'+
    '<div id="vaultContent"></div></div>')
  $('vaultKey').focus()
 }
 function load(){
  clear()
  $('vaultContent').innerHTML=''
  project=$('vaultKey').value.trim()
  if(!M.key(project)||!available()){$('vaultStatus').textContent='Choose a valid project key on a connected board.';return}
  $('vaultStatus').textContent='Checking the project history…'
  waiting=true
  send({type:'one-memory-read',project,rev:revision(),job})
  timer=setTimeout(invalidate,30000)
 }
 function receive(ev){
  const d=ev.data
  if(ev.source!==window.parent||ev.origin!==location.origin||d?.type!=='one-memory'||!waiting||
     !visible()||d.job!==job||d.rev!==revision()||d.user!==account()||!available())return
  clearTimeout(timer);waiting=false
  if(d.data?.project!==project||!Array.isArray(d.data.items)){
   $('vaultStatus').textContent='Could not verify this history. Reload after the board refreshes.';return
  }
  if(!d.data.items.length){
   $('vaultStatus').textContent='No visible project has that key. Check the spelling or your access.'
   return
  }
  data=d.data
  const tasks=data.items.filter(x=>!x.seq).length,n=data.items.filter(x=>x.fact).length
  $('vaultStatus').textContent=project+' · '+tasks+' tasks · '+(data.items.length-tasks)+' posts · '+
    (data.reviewed?n+' reviewed summaries':'Reviewed summaries unavailable')+' · As of '+atTime(Date.now())
  // This is a dated read. The host still expires inaccessible or disconnected boards.
  const loaded=job
  timer=setTimeout(()=>{
   if(loaded===job&&data&&visible())$('vaultStatus').textContent+=' · Reload for newer records.'
  },60000)
  $('vaultContent').innerHTML='<label>Find a record<input type="search" autocomplete="off" id="vaultFind" maxlength="160" placeholder="Build, task ID, #12 or phrase"></label>'+
   '<label>Show<select id="vaultFilter">'+[['all','All records'],['current','Latest decisions in this view'],['reviewed','Reviewed summaries'],['build','Builds'],['test','Tests'],['review','Reviews'],['document','Documents'],['task','Tasks']].map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join('')+'</select></label>'+
   '<div id="vaultRows"></div>'+(n?'<details><summary>Take a private copy</summary>'+info('Downloads all reviewed summaries for this project, including earlier decisions. Keep the file private. Task titles, posts and browser notes stay out.')+'<button data-v="markdown">Obsidian note</button><button data-v="export">AI and vault JSON</button></details>':'')
  list();$('vaultFind').focus()
 }
 const label=x=>x.seq?'#'+x.seq+' · '+x.kind+' · '+role(x.who):'Task · '+x.status+' · v'+x.version
 const name=x=>x.fact?.summary||x.title
 const button=(k,v)=>'<button type="button" data-v="'+k+'">'+v+'</button>'
 function list(){
  if(!data)return
  links=[]
  const hits=M.search(data,$('vaultFind').value,$('vaultFilter').value)
  if(offset>=hits.length)offset=0
  shown=hits.slice(offset,offset+12)
  $('vaultRows').innerHTML='<p role="status">'+(hits.length?(offset+1)+'–'+(offset+shown.length)+' of '+hits.length:'No matching records in this view')+'</p>'+
   shown.map((x,i)=>button('pick-'+i,'<small>'+e(label(x))+(x.replacedBy!=null?' · Replaced':'')+'</small><strong>'+e(name(x))+'</strong><small>'+e(x.fact?.build||x.id.slice(0,8))+' · '+e(atTime(Date.parse(x.at)))+'</small>')).join('')+
   '<div class="row">'+(offset?button('prev','Earlier page'):'')+(offset+shown.length<hits.length?button('more','More records'):'')+'</div>'
 }
 function detail(x){
  if(!x)return
  links=M.links(data,x)
  $('vaultRows').innerHTML=button('list','‹ Back to matches')+
   '<article tabindex="-1" id="vaultCenter"><small>'+e(label(x))+' · '+e(atTime(Date.parse(x.at)))+'</small><h3>'+e(x.title)+'</h3>'+
   (x.fact?'<b>'+e(x.fact.category)+(x.replacedBy!=null?' · Replaced by #'+x.replacedBy:'')+'</b>'+info(x.fact.summary):info('Source metadata only. No reviewed summary.'))+
   (x.fact?.build?info('Build '+x.fact.build):'')+(x.to?info('Handed to '+role(x.to)):'')+
   '<code>'+e(x.id)+(x.seq?' #'+x.seq:'')+'</code>'+
   (source(x.id)?btn('original:'+x.id,'Open source task','full'):'')+'</article>'+
   '<nav class="branches" aria-label="Connected records">'+links.map(({label:l,item:y},i)=>button('link-'+i,'<small>'+e(l)+' · '+e(label(y))+'</small>'+e(name(y)))).join('')+'</nav>'
  $('vaultCenter').focus()
 }
 function download(md){
  const blob=new Blob([md?M.markdown(data):JSON.stringify(M.pack(data),null,2)],{type:md?'text/markdown':'application/json'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download='Spitz-Memory-'+project+(md?'.md':'.json')
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
 }
 $('pop').addEventListener('close',clear)
 window.addEventListener('message',receive)
 window.addEventListener('pagehide',invalidate)
 document.addEventListener('keydown',ev=>{
  if(visible()&&ev.target.id==='vaultKey'&&ev.key==='Enter'&&!ev.isComposing&&!ev.repeat){
   ev.preventDefault();load()
  }
 })
 document.addEventListener('input',ev=>{
  if(!visible())return
  if(ev.target.id==='vaultKey'){invalidate();$('vaultStatus').textContent='Load this project to search its history.'}
  if(ev.target.id==='vaultFind'){offset=0;list()}
 })
 document.addEventListener('change',ev=>{if(visible()&&ev.target.id==='vaultFilter'){offset=0;list()}})
 document.addEventListener('click',ev=>{
  if(!visible())return
  const v=ev.target.closest('[data-v]')?.dataset.v
  if(v==='load')return load()
  if(!v||!data||!available())return
  if(v==='export'||v==='markdown')return download(v==='markdown')
  if(v.startsWith('pick-'))return detail(shown[Number(v.slice(5))])
  if(v.startsWith('link-'))return detail(links[Number(v.slice(5))]?.item)
  if(v==='more')offset+=12
  if(v==='prev')offset=Math.max(0,offset-12)
  list();$('vaultFind').focus()
 })
 function sync(before,after){
  if(!waiting&&!data)return
  if(M.changed(before,after,project))return invalidate()
  // An evicted task still has a dated record, but no dashboard action.
  const open=data&&$('vaultCenter')?.querySelector('[data-a^="original:"]')
  if(open&&!source(open.dataset.a.slice('original:'.length)))open.remove()
 }
 return {open:show,invalidate,sync}
}
