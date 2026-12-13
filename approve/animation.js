// A draft is local to this browser and bound to the exact source bytes.
window.animationStudio = function (pic, sources = []) {
  const host = document.createElement('div')
  const root = host.attachShadow({mode:'open'})
  document.body.append(host)
  root.innerHTML = `
<style>
/* spitz.dev look: same tokens as the Art page (approve/index.html) */
:host{--bg:#0B0C14;--panel:#161822;--panel2:#1D202E;--line:#35394A;--ink:#F2F0F8;--muted:#979BAC;--orange:#FF892E;--orange2:#FFAD74;--good:#8ED8B1;--warn:#E9BD70;--point:#C897FF}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
dialog{color-scheme:dark;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-top:2px solid var(--orange);border-radius:10px;width:min(1040px,97vw);max-width:none;max-height:96dvh;padding:16px 18px;font:14px/1.45 'JetBrains Mono',ui-monospace,monospace;overscroll-behavior:contain}
dialog::backdrop{background:#060710ed}
header,.row,footer{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
header,footer{justify-content:space-between}
h1{font-size:19px;letter-spacing:-.02em;margin:0}
small,p,label{color:var(--muted);font-size:12px}
small{font-weight:700;color:var(--orange);letter-spacing:.12em}
small.crumb b{color:var(--ink)}
p{margin:6px 0}
button,input,select{color:inherit;background:var(--panel2);border:1px solid var(--line);border-radius:6px;padding:8px 11px;font:inherit;min-height:40px;max-width:100%;accent-color:var(--orange)}
button,select{cursor:pointer}
button:hover,button[aria-pressed=true]{border-color:var(--orange);color:var(--orange2)}
button.primary{background:transparent;border-color:var(--orange);color:var(--orange);font-weight:700}
button.primary:hover{background:var(--orange);color:#140a02}
input[type=checkbox]{min-height:0;width:18px;height:18px;vertical-align:-4px;margin:0 4px 0 0}
label:has(input[type=checkbox]){display:inline-flex;align-items:center;min-height:40px;padding:0 4px;color:var(--ink)}
main{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:16px;margin:14px 0}
section{min-width:0}
aside{background:var(--panel);border:1px solid var(--line);padding:12px;border-radius:8px}
aside .row{margin:8px 0 12px}
input[type=number]{width:86px;display:block;font-size:16px}
#stage{display:grid;place-items:center;background:#06070c;border:1px solid var(--line);border-radius:8px;height:clamp(230px,45vh,480px);overflow:hidden}
#view{display:block;cursor:crosshair;touch-action:none;image-rendering:pixelated;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#bar{margin:10px 0}
#bar #toggle{min-width:84px}
#count{margin-left:auto;font-size:13px;color:var(--ink)}
#strip{display:flex;gap:6px;overflow-x:auto;padding:4px 0 6px;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity}
#strip button{flex:none;padding:4px;font-size:11px;scroll-snap-align:start;color:var(--muted)}
#strip canvas{display:block;width:52px;height:48px;object-fit:contain;image-rendering:pixelated;background:repeating-conic-gradient(#2a2d3b 0 25%,#1c1e29 0 50%) 0 0/10px 10px;border-radius:3px}
#strip [aria-pressed=true]{background:#2a1a0c;color:var(--orange2)}
#strip .release{box-shadow:inset 0 -3px var(--orange)}
#notice{color:var(--warn)}
#point{color:var(--point)}
#save{color:var(--good);font-weight:600;font-size:12px}
hr{border:0;border-top:1px solid var(--line);margin:14px 0}
footer .row{justify-content:flex-end}
@media(max-width:720px){
  dialog{width:100vw;height:100dvh;max-height:100dvh;border-radius:0;border-left:0;border-right:0;margin:0;
    padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
  main{grid-template-columns:1fr;gap:10px;margin:10px 0}
  /* the preview stays pinned at the top while the controls scroll under it */
  #stage{height:34dvh;position:sticky;top:calc(-1 * max(10px,env(safe-area-inset-top)));z-index:2;box-shadow:0 8px 12px -6px #000}
  h1{font-size:17px}
  header{flex-wrap:nowrap;align-items:flex-start}
  header p{margin:2px 0 0;overflow-wrap:anywhere}
  footer{flex-wrap:nowrap}
  footer p{display:none}
  footer .row{flex-wrap:nowrap}
  #save{font-size:11px}
  header button,footer button{white-space:nowrap;padding:8px 10px;flex:none}
  .row{gap:6px}
  button,select{min-height:44px}
  #bar button{padding:8px 12px}
  #count{font-size:12px}
  footer{position:sticky;bottom:calc(-1 * max(12px,env(safe-area-inset-bottom)));background:var(--bg);border-top:1px solid var(--line);padding:8px 0 max(4px,env(safe-area-inset-bottom))}
}
</style>
<dialog aria-label="Animation Studio">
<header><div><small class="crumb">spitz<b>.dev</b> / ART</small><h1>Animation Studio</h1><p id="from"></p></div><button id="close">Close ×</button></header>
<main><section>
<div id="stage"><canvas id="view" aria-label="Frame preview. Tap to mark an attachment."></canvas></div>
<div class="row" id="bar"><button id="prev" aria-label="Previous frame">◀</button><button id="toggle" class="primary">Play</button><button id="next" aria-label="Next frame">▶</button>
<select id="rate" aria-label="Playback speed"><option value=".25">¼×</option><option value=".5">½×</option><option selected value="1">1×</option><option value="2">2×</option></select><output id="count"></output></div>
<div id="strip"></div>
<div class="row"><label><input type="checkbox" id="onion"> Onion skin</label><label><input type="checkbox" id="guides" checked> Guides</label>
<select id="bg" aria-label="Backdrop"><option>Checker</option><option>Dark</option><option>Light</option></select></div>
<p id="stats"></p><p id="jump"></p><p id="notice" role="status"></p>
</section><aside>
<small>SHEET</small><p id="size"></p>
<div class="row"><label>Columns<input id="cols" type="number" min="1"></label><label>Rows<input id="rows" type="number" min="1"></label><button id="slice">Slice</button></div>
<div id="compare" hidden><label>Overlay earlier file <select id="source"><option value="">Off</option></select></label></div>
<hr><small>FRAME</small>
<div class="row"><label>Duration (ms)<input id="ms" type="number" min="10" max="60000"></label><button id="all">Apply to all</button></div>
<select id="anchor" aria-label="Attachment"><option value="ball">Ball center</option><option value="left">Left hand</option><option value="right">Right hand</option><option value="pivot">Body pivot</option></select>
<p>Tap the preview to place this point.</p><p id="point"></p>
<div class="row"><button id="clear">Clear point</button><button id="release">Ball release</button></div>
</aside></main>
<footer><div><strong id="save"></strong><p>Preview edits only. Approval stays separate.</p></div><div class="row"><button id="copy">Copy JSON</button><button class="primary" id="export">Export JSON ↓</button></div></footer>
</dialog>`
  const $ = id => root.getElementById(id)
  const dlg = root.querySelector('dialog'), cv = $('view'), ctx = cv.getContext('2d')
  const {img,sha,a} = pic, W = img.naturalWidth || img.width, H = img.naturalHeight || img.height
  const key = 'spitz.animation.v1.' + sha
  const initial = a.anim
  const valid = (c,r) => Number.isInteger(c) && Number.isInteger(r) && c>0 && r>0 && c*r<=256 && W%c===0 && H%r===0
  const durationOK = n => Number.isInteger(n) && n>=10 && n<=60000
  let cols,rows,w,h,frames,index=0,release=null,timer=null,armed=null
  const names = ['ball','left','right','pivot']
  function save(){
    const data = {version:1,assetId:a.id,sha256:sha,width:W,height:H,cols,rows,frameWidth:w,frameHeight:h,
      order:'row-major',coordinates:'top-left, frame-local pixels',releaseFrameZeroBased:release,frames}
    try {
      localStorage.setItem(key,JSON.stringify(data))
      $('save').textContent='Draft saved on this device'
    } catch { $('save').textContent='Storage unavailable · export before closing' }
    return data
  }
  function drawCell(c,image,i,width,height){
    c.drawImage(image,i%cols*w,Math.floor(i/cols)*h,w,h,0,0,width,height)
  }
  function paint(){
    const box=$('stage'), scale=Math.min(box.clientWidth/w,box.clientHeight/h)
    const x=cv.width=Math.max(1,Math.round(w*scale)), y=cv.height=Math.max(1,Math.round(h*scale))
    ctx.imageSmoothingEnabled=false
    const bg=$('bg').value
    cv.style.background=bg==='Checker'?'repeating-conic-gradient(#272a36 0 25%,#1e202a 0 50%) 0 0 / 24px 24px':bg==='Dark'?'#090a10':'#eee'
    if($('onion').checked && frames.length>1){
      ctx.globalAlpha=.28
      drawCell(ctx,img,(index+frames.length-1)%frames.length,x,y)
    }
    ctx.globalAlpha=1
    drawCell(ctx,img,index,x,y)
    if($('source').value){
      ctx.globalAlpha=.5
      drawCell(ctx,sources[+$('source').value].img,index,x,y)
      ctx.globalAlpha=1
    }
    if($('guides').checked){
      ctx.strokeStyle='#ffffff78';ctx.setLineDash([4,5]);ctx.beginPath()
      ctx.moveTo(x/2,0);ctx.lineTo(x/2,y);ctx.moveTo(0,y/2);ctx.lineTo(x,y/2);ctx.stroke();ctx.setLineDash([])
    }
    const f=frames[index], point=f.points[$('anchor').value]
    if(point){
      ctx.beginPath();ctx.arc((point.x+.5)*x/w,(point.y+.5)*y/h,7,0,Math.PI*2)
      ctx.strokeStyle='#0B0C14';ctx.lineWidth=5;ctx.stroke();ctx.strokeStyle='#C897FF';ctx.lineWidth=3;ctx.stroke()
    }
    $('point').textContent=point?'x '+point.x+'   ·   y '+point.y:'No point set'
    $('count').textContent=(index+1)+' / '+frames.length
    if(root.activeElement!==$('ms')) $('ms').value=f.ms
    const prev=frames[index-1]?.points[$('anchor').value]
    const jump=prev && point && Math.hypot((prev.x-point.x)/w,(prev.y-point.y)/h)>.25
    $('jump').textContent=jump?'Check this point. It moved over a quarter frame since the previous pose.':''
    $('release').setAttribute('aria-pressed',release===index)
    $('stats').textContent=w+' × '+h+' px per frame  ·  '+frames.reduce((s,f)=>s+f.ms,0)+' ms loop'+(release===null?'':'  ·  Release on frame '+(release+1))
    const strip=$('strip')
    Array.from(strip.children).forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===index); b.classList.toggle('release',release===i)
    })
    const b=strip.children[index]
    if(b.offsetLeft-strip.children[0].offsetLeft<strip.scrollLeft || b.getBoundingClientRect().right>strip.getBoundingClientRect().right)
      strip.scrollLeft=b.offsetLeft-strip.children[0].offsetLeft
  }
  function stop(){
    clearTimeout(timer);timer=null;$('toggle').textContent='Play'
  }
  function tick(){
    $('toggle').textContent='Pause'
    timer=setTimeout(()=>{ index=(index+1)%frames.length;paint();tick() },frames[index].ms/+$('rate').value)
  }
  function go(i){stop();index=(i+frames.length)%frames.length;paint()}
  function slice(c,r,draft){
    if(!valid(c,r)){
      $('notice').textContent='Use whole rows and columns that divide the image evenly, up to 256 frames.'
      return
    }
    if(frames && c===cols && r===rows){$('notice').textContent='';return}
    // same two-tap pattern as Request changes / Reject on the Art page (no browser pop-ups)
    if(frames && !draft && armed!==c+'x'+r){armed=c+'x'+r;$('notice').textContent='Changing the grid resets timings and points. Tap Slice again to continue.';return}
    armed=null
    stop();cols=c;rows=r;w=W/c;h=H/r;index=0
    $('cols').value=c;$('rows').value=r
    frames=draft?.frames || Array.from({length:c*r},()=>({ms:durationOK(initial?.frame_ms)?initial.frame_ms:100,points:{}}))
    release=draft?.releaseFrameZeroBased ?? null
    const strip=$('strip');strip.replaceChildren()
    const sample=document.createElement('canvas')
    sample.width=w;sample.height=h
    const check=sample.getContext('2d',{willReadFrequently:true})
    let opaque=0,blank=0
    frames.forEach((f,i)=>{
      const b=document.createElement('button'), thumb=document.createElement('canvas')
      thumb.width=64;thumb.height=56
      const s=Math.min(64/w,56/h), t=thumb.getContext('2d')
      t.translate((64-w*s)/2,(56-h*s)/2);drawCell(t,img,i,w*s,h*s)
      b.append(thumb,String(i+1));b.onclick=()=>go(i);strip.append(b)
      if(W*H<=16777216){
        check.clearRect(0,0,w,h);drawCell(check,img,i,w,h)
        const bytes=check.getImageData(0,0,w,h).data
        let clear=false,ink=false
        for(let k=3;k<bytes.length;k+=4){
          clear ||= bytes[k]===0;ink ||= bytes[k]>0
          if(clear && ink)break
        }
        if(!clear)opaque++
        if(!ink)blank++
      }
    })
    $('notice').textContent=W*H>16777216?'Alpha check skipped for this large sheet.':
      [blank?blank+' empty frames':'',opaque?opaque+' frames without fully transparent pixels':''].filter(Boolean).join(' · ')
    save();paint()
  }
  $('size').textContent=W+' × '+H+' px · left to right, then down'
  sources.forEach((p,i)=>{
    if(p.match && p.sha!==sha && p.img.naturalWidth===W && p.img.naturalHeight===H){
      $('source').add(new Option('Source '+(i+1)+' · '+p.sha.slice(0,7),String(i)))
      $('compare').hidden=false
    }
  })
  $('slice').onclick=()=>slice(+$('cols').value,+$('rows').value)
  $('prev').onclick=()=>go(index-1);$('next').onclick=()=>go(index+1)
  $('toggle').onclick=()=>timer===null?tick():stop()
  $('rate').onchange=()=>{if(timer!==null){stop();tick()}}
  for(const id of ['source','anchor','guides','bg','onion'])$(id).onchange=paint
  $('ms').onfocus=stop
  function timing(all){
    stop()
    const ms=+$('ms').value
    if(durationOK(ms)) {
      const targets=all?frames:[frames[index]]
      targets.forEach(f=>f.ms=ms)
    }
    else $('notice').textContent='Enter 10–60000 whole milliseconds.'
    save();paint()
  }
  $('ms').onchange=()=>timing(false);$('all').onclick=()=>timing(true)
  cv.onpointerdown=e=>{
    stop()
    const rect=cv.getBoundingClientRect()
    frames[index].points[$('anchor').value]={
      x:Math.max(0,Math.min(w-1,Math.floor((e.clientX-rect.left)*w/rect.width))),
      y:Math.max(0,Math.min(h-1,Math.floor((e.clientY-rect.top)*h/rect.height)))}
    save();paint()
  }
  $('clear').onclick=()=>{stop();delete frames[index].points[$('anchor').value];save();paint()}
  $('release').onclick=()=>{stop();release=release===index?null:index;save();paint()}
  $('export').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(save(),null,2)],{type:'application/json'}))
    link.download='animation-'+sha.slice(0,12)+'.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(JSON.stringify(save(),null,2));$('save').textContent='JSON copied'}
    catch{$('save').textContent='Copy blocked here · use Export'}
  }
  $('close').onclick=()=>dlg.close()
  dlg.onkeydown=e=>{
    if(e.target.matches('input,select,button') && e.key===' ')return
    if(e.target.matches('input,select'))return
    if(['ArrowLeft','ArrowRight',' '].includes(e.key)){
      e.preventDefault()
      if(e.key===' ')$('toggle').click()
      else go(index+(e.key==='ArrowRight'?1:-1))
    }
  }
  let draft
  try{
    const d=JSON.parse(localStorage.getItem(key))
    if(d && d.version===1 && d.sha256===sha && valid(d.cols,d.rows) && Array.isArray(d.frames) &&
      d.frames.length===d.cols*d.rows && (d.releaseFrameZeroBased===null ||
      (Number.isInteger(d.releaseFrameZeroBased) && d.releaseFrameZeroBased>=0 && d.releaseFrameZeroBased<d.frames.length)) &&
      d.frames.every(f=>durationOK(f.ms) && f.points && !Array.isArray(f.points) && typeof f.points==='object' &&
        Object.entries(f.points).every(([n,p])=>names.includes(n) && Number.isInteger(p.x) && Number.isInteger(p.y) &&
          p.x>=0 && p.x<W/d.cols && p.y>=0 && p.y<H/d.rows)))draft=d
  }catch{}
  $('from').textContent=(a.id?'Sprite Drop · '+(a.original_name||a.file_name||a.id):'Local file'+(a.original_name?' · '+a.original_name:''))+' · '+sha.slice(0,12)
  // iPhone: the page behind must not scroll while the editor is open
  const lock=[document.documentElement.style.overflow,document.body.style.overflow]
  document.documentElement.style.overflow=document.body.style.overflow='hidden'
  dlg.showModal()
  const c=W/initial?.frame_w,r=H/initial?.frame_h
  if(draft)slice(draft.cols,draft.rows,draft)
  else if(valid(c,r))slice(c,r)
  else slice(1,1)
  const observer=new ResizeObserver(()=>{if(dlg.open)paint()})
  observer.observe($('stage'))
  dlg.onclose=()=>{stop();observer.disconnect();host.remove()
    document.documentElement.style.overflow=lock[0];document.body.style.overflow=lock[1]
    if(typeof pic.onClose==='function')pic.onClose()}
}
