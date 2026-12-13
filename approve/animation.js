// spitz.dev Animation Studio (P4: Checks tab runs animcheck.js, the same checks as Sprite Drop's validate_animation;
// P6: Make art tab runs artplan.js, the same art requests as Sprite Drop's plan_animation_art).
// A draft is local to this browser and bound to the exact source bytes (SHA-256). Nothing here approves art.
// Data model (version 2):
//   cells[]      one per grid cell of the sheet: points (raw cell pixels) and an alignment offset
//   sequences[]  named animations: ordered frames {cell, ms, excluded, events[]}, playback mode, loop markers, release frame
//   attachments[] extra transparent images that follow a point (ball, helmet, cape...) and can leave it on the release frame
//   pointTypes[] customizable attachment points; pivot + groundY are in aligned frame pixels
//   sequences[].requiredEvents  events the sequence must have (missing = a failure); ackWarnings[] = "code|where" warnings marked as intended
;(function () {
// SHA-256 of bytes. crypto.subtle only exists on secure pages, so there is a small fallback.
async function sha256(buf) {
  if (window.crypto && crypto.subtle) {
    const h = await crypto.subtle.digest('SHA-256', buf)
    return Array.from(new Uint8Array(h), n => n.toString(16).padStart(2, '0')).join('')
  }
  const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2])
  const src = new Uint8Array(buf), len = src.length, total = ((len + 9 + 63) >> 6) << 6
  const m = new Uint8Array(total); m.set(src); m[len] = 0x80
  const dv = new DataView(m.buffer); dv.setUint32(total - 8, Math.floor(len / 0x20000000)); dv.setUint32(total - 4, (len << 3) >>> 0)
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), w = new Uint32Array(64)
  const r = (x, n) => (x >>> n) | (x << (32 - n))
  for (let o = 0; o < total; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4)
    for (let i = 16; i < 64; i++) w[i] = (r(w[i-15],7) ^ r(w[i-15],18) ^ (w[i-15] >>> 3)) + w[i-16] + (r(w[i-2],17) ^ r(w[i-2],19) ^ (w[i-2] >>> 10)) + w[i-7]
    let [a,b,c,d,e,f,g,h] = H
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e,6) ^ r(e,11) ^ r(e,25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) >>> 0
      const t2 = ((r(a,2) ^ r(a,13) ^ r(a,22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0
    }
    H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h
  }
  return Array.from(H, n => n.toString(16).padStart(8, '0')).join('')
}

const DEFAULT_POINTS = [['left_hand','Left hand','#5DE4A1'],['right_hand','Right hand','#59CFFF'],['head','Head','#FFE368'],
  ['left_foot','Left foot','#FF9947'],['right_foot','Right foot','#FF5E75'],['body_pivot','Body pivot','#B789FF'],['held_object','Held object','#FF892E']]
const CUSTOM_COLORS = ['#F2F0F8','#8ED8B1','#E9BD70','#FF8293','#9BEAFF','#D4A5FF']
const EVENT_PRESETS = ['ball_release','foot_contact','jump_start','land','impact','sound_trigger']
const V1_NAMES = { ball:'held_object', left:'left_hand', right:'right_hand', pivot:'body_pivot' }
const MAX_FRAMES = 256, MAX_SEQ_FRAMES = 512

const STYLE = `<style>
:host{--bg:#0B0C14;--panel:#161822;--panel2:#1D202E;--line:#35394A;--ink:#F2F0F8;--muted:#979BAC;--orange:#FF892E;--orange2:#FFAD74;--good:#8ED8B1;--warn:#E9BD70;--bad:#FF8293;--point:#C897FF}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
dialog{color-scheme:dark;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-top:2px solid var(--orange);border-radius:10px;width:min(1120px,97vw);max-width:none;max-height:96dvh;padding:16px 18px;font:14px/1.45 'JetBrains Mono',ui-monospace,monospace;overscroll-behavior:contain}
dialog::backdrop{background:#060710ed}
header,.row,footer{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
header,footer{justify-content:space-between}
h1{font-size:19px;letter-spacing:-.02em;margin:0}
small,p,label{color:var(--muted);font-size:12px}
small{font-weight:700;color:var(--orange);letter-spacing:.12em;display:block;margin:10px 0 4px}
header small{margin:0}
small.crumb b{color:var(--ink)}
p{margin:6px 0}
label{display:inline-flex;flex-direction:column;gap:2px}
button,input,select{color:inherit;background:var(--panel2);border:1px solid var(--line);border-radius:6px;padding:8px 11px;font:inherit;min-height:40px;max-width:100%;accent-color:var(--orange)}
button,select{cursor:pointer}
button:disabled{opacity:.4;cursor:default}
button:hover:not(:disabled),button[aria-pressed=true]{border-color:var(--orange);color:var(--orange2)}
button.primary{background:transparent;border-color:var(--orange);color:var(--orange);font-weight:700}
button.primary:hover{background:var(--orange);color:#140a02}
input[type=checkbox]{min-height:0;width:18px;height:18px;margin:0 4px 0 0}
label.check{flex-direction:row;align-items:center;min-height:40px;padding:0 4px;color:var(--ink)}
input[type=number]{width:84px;font-size:16px}
input[type=text]{font-size:16px;min-width:0}
input[type=range]{padding:0;min-height:40px;background:none;border:0}
main{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:16px;margin:12px 0}
section{min-width:0}
aside{background:var(--panel);border:1px solid var(--line);padding:10px 12px 12px;border-radius:8px;min-width:0;align-self:start}
#stage{position:relative;background:#06070c;border:1px solid var(--line);border-radius:8px;height:clamp(240px,46vh,500px);overflow:hidden}
#stage.Checker{background:repeating-conic-gradient(#272a36 0 25%,#1e202a 0 50%) 0 0/24px 24px}
#stage.Light{background:#e8e6ee}
#stage.Court{background:linear-gradient(#20233a 0 62%,#7a4a2a 62%)}
#view{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:crosshair;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#view.pan{cursor:grab}
#zoombox{position:absolute;right:8px;bottom:8px;display:flex;gap:4px}
#zoombox button{min-height:36px;min-width:40px;padding:4px 8px;background:#0B0C14cc}
#bar{margin:10px 0 6px}
#bar #toggle{min-width:84px}
#count{margin-left:auto;font-size:13px;color:var(--ink)}
#seqbar select#seq{flex:1 1 130px;min-width:0}
#seqform{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin:6px 0}
#seqform input[type=text]{flex:1 1 140px}
#strip{display:flex;gap:6px;overflow-x:auto;padding:6px 2px 8px;-webkit-overflow-scrolling:touch}
#strip button{position:relative;flex:none;padding:4px;font-size:11px;color:var(--muted);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:pan-x}
#strip canvas{display:block;width:52px;height:48px;image-rendering:pixelated;background:repeating-conic-gradient(#2a2d3b 0 25%,#1c1e29 0 50%) 0 0/10px 10px;border-radius:3px;pointer-events:none}
#strip [aria-pressed=true]{background:#2a1a0c;color:var(--orange2)}
#strip .release{box-shadow:inset 0 -3px var(--orange)}
#strip .excluded canvas{opacity:.25}
#strip .excluded{text-decoration:line-through}
#strip .ev::after{content:'';position:absolute;top:3px;right:3px;width:7px;height:7px;border-radius:50%;background:var(--good)}
#strip .ls{border-left:3px solid var(--good)}
#strip .le{border-right:3px solid var(--good)}
#strip .lift{transform:translateY(-6px);box-shadow:0 6px 14px #000;border-color:var(--orange)}
#strip .drop-before{margin-left:16px}
#strip .drop-before::before{content:'';position:absolute;left:-11px;top:4px;bottom:4px;width:3px;background:var(--orange);border-radius:2px}
#strip .drop-after{margin-right:16px}
#strip .drop-after::before{content:'';position:absolute;right:-11px;top:4px;bottom:4px;width:3px;background:var(--orange);border-radius:2px}
.tabs{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;margin-bottom:6px}
.ck{border:1px solid var(--line);border-left:3px solid var(--warn);border-radius:6px;padding:6px 8px;margin:6px 0}
.ck.bad{border-left-color:var(--bad)}.ck.ok{border-left-color:var(--good)}
.ck b{display:block;font-size:13px}.ck.bad b{color:var(--bad)}.ck.warn b{color:var(--warn)}
.ck p{margin:2px 0;color:var(--ink);font-size:13px}.ck small{color:var(--muted);font-size:12px;overflow-wrap:anywhere}
.ck .row button{min-height:36px;padding:4px 10px;font-size:13px}
#ck-sum{font-weight:700}#ck-sum.bad{color:var(--bad)}#ck-sum.warn{color:var(--warn)}#ck-sum.ok{color:var(--good)}
details summary{cursor:pointer;color:var(--muted);min-height:36px;display:flex;align-items:center}
.prov{display:flex;flex-direction:row;gap:8px;align-items:flex-start;border:1px solid var(--line);border-radius:6px;padding:6px 8px;margin:4px 0;cursor:pointer}
.prov input{margin-top:4px}.prov b{font-size:13px}.prov p{margin:2px 0;font-size:12px;color:var(--muted)}.prov[aria-disabled=true]{opacity:.55;cursor:default}
.cost{display:inline-block;font-size:11px;border:1px solid var(--line);border-radius:4px;padding:0 5px;margin-left:4px;color:var(--good);border-color:var(--good)}
.cost.subscription{color:#59CFFF;border-color:#59CFFF}.cost.paid{color:var(--warn);border-color:var(--warn)}.cost.off{color:var(--muted);border-color:var(--line)}
#art-brief{white-space:pre-wrap;max-height:220px;overflow:auto;background:var(--panel2);border:1px solid var(--line);border-radius:6px;padding:8px;font-size:12px;color:var(--ink)}
#strip .ckbad{border-color:var(--bad)}#strip .ckwarn{border-color:var(--warn)}
.hist{display:grid;gap:6px;margin:6px 0}
.hist .h{border:1px solid var(--line);border-radius:6px;padding:6px 8px}
.hist .h.head{border-color:var(--orange)}
.hist .h p{margin:2px 0;color:var(--ink)}
.badge{display:inline-block;font-size:11px;border:1px solid var(--line);border-radius:4px;padding:0 5px;color:var(--muted);margin-left:4px}
.badge.approved{color:var(--good);border-color:var(--good)}.badge.in_review,.badge.changes{color:var(--warn);border-color:var(--warn)}.badge.rejected{color:var(--bad);border-color:var(--bad)}
.verdicts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.verdicts button{white-space:nowrap;font-weight:700}
.verdicts .ap{border-color:var(--good);color:var(--good)}.verdicts .ch{border-color:var(--warn);color:var(--warn)}.verdicts .rj{border-color:var(--bad);color:var(--bad)}
textarea{width:100%;min-height:64px;background:var(--panel2);border:1px solid var(--line);border-radius:6px;padding:8px;color:inherit;font:inherit;font-size:16px}
#cl-pick{display:grid;gap:6px;max-height:260px;overflow:auto;margin:6px 0}
#cl-pick button{display:flex;gap:8px;align-items:center;text-align:left}
#cl-pick img{width:40px;height:40px;object-fit:contain;image-rendering:pixelated;background:repeating-conic-gradient(#2a2d3b 0 25%,#1c1e29 0 50%) 0 0/8px 8px;border-radius:3px}
.tabs button{padding:6px 1px;font-size:12px}
.tabs button{padding:6px 2px;font-size:12px}
.tabs [aria-selected=true]{border-color:var(--orange);color:var(--orange);background:#2a1a0c}
[data-panel]{display:none}
[data-panel].on{display:block}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}
.chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--good);color:var(--good);border-radius:14px;padding:2px 4px 2px 10px;font-size:12px}
.chip button{min-height:30px;min-width:30px;padding:0;border-radius:12px;background:none;border:0;color:inherit}
.pad{display:grid;grid-template-columns:repeat(3,44px);gap:4px}
.pad button{padding:0;min-height:40px}
.att{display:flex;align-items:center;gap:8px;padding:6px;border:1px solid var(--line);border-radius:6px;margin:4px 0;width:100%;text-align:left}
.att canvas{width:34px;height:34px;image-rendering:pixelated;background:repeating-conic-gradient(#2a2d3b 0 25%,#1c1e29 0 50%) 0 0/8px 8px;border-radius:3px;flex:none}
.att[aria-pressed=true]{background:#2a1a0c}
.filebtn{display:inline-flex;flex-direction:row;align-items:center;justify-content:center;min-height:40px;padding:8px 11px;border:1px solid var(--orange);border-radius:6px;color:var(--orange);cursor:pointer;font-size:14px;font-weight:700}
#notice{color:var(--warn)}
#point{color:var(--point)}
#jump{color:var(--warn)}
#save{color:var(--good);font-weight:600;font-size:12px}
hr{border:0;border-top:1px solid var(--line);margin:12px 0}
footer .row{justify-content:flex-end}
.hdr{flex-wrap:nowrap}
.hdr button{min-width:44px}
@media(max-width:820px){
  dialog{width:100vw;height:100dvh;max-height:100dvh;border-radius:0;border-left:0;border-right:0;margin:0;
    padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
  main{grid-template-columns:1fr;gap:8px;margin:8px 0}
  /* the preview stays pinned at the top while the controls scroll under it */
  #stage{height:34dvh;position:sticky;top:calc(-1 * max(10px,env(safe-area-inset-top)));z-index:2;box-shadow:0 8px 12px -6px #000}
  h1{font-size:17px}
  header{flex-wrap:nowrap;align-items:flex-start}
  header p{margin:2px 0 0;overflow-wrap:anywhere}
  .row{gap:6px}
  button,select{min-height:44px}
  #bar button{padding:8px 12px}
  #count{font-size:12px}
  footer{flex-wrap:nowrap;position:sticky;bottom:calc(-1 * max(12px,env(safe-area-inset-bottom)));background:var(--bg);border-top:1px solid var(--line);padding:8px 0 max(4px,env(safe-area-inset-bottom));z-index:3}
  footer p{display:none}
  footer .row{flex-wrap:nowrap}
  .tabs{grid-template-columns:repeat(4,minmax(0,1fr))}
  #save{font-size:11px}
  header button,footer button{white-space:nowrap;padding:8px 10px;flex:none}
}
</style>`

const HTML = `<dialog aria-label="Animation Studio">
<header><div><small class="crumb">spitz<b>.dev</b> / ART</small><h1>Animation Studio</h1><p id="from"></p></div>
<div class="row hdr"><button id="undo" aria-label="Undo" title="Undo (Ctrl+Z)">↶</button><button id="redo" aria-label="Redo" title="Redo (Ctrl+Shift+Z)">↷</button><button id="close">Close ×</button></div></header>
<main><section>
<div id="stage" class="Checker"><canvas id="view" aria-label="Frame preview. Tap to place the chosen point."></canvas>
<div id="zoombox"><button id="zout" aria-label="Zoom out">−</button><button id="zfit" aria-label="Fit to view">Fit</button><button id="zin" aria-label="Zoom in">+</button></div></div>
<div class="row" id="bar"><button id="prev" aria-label="Previous frame">◀</button><button id="toggle" class="primary">Play</button><button id="next" aria-label="Next frame">▶</button>
<select id="rate" aria-label="Playback speed"><option value=".25">¼×</option><option value=".5">½×</option><option selected value="1">1×</option><option value="2">2×</option></select><output id="count"></output></div>
<div class="row" id="seqbar"><select id="seq" aria-label="Animation sequence"></select>
<select id="mode" aria-label="Playback"><option value="loop">Loop</option><option value="once">Play once</option><option value="reverse">Reverse</option><option value="pingpong">Ping-pong</option></select>
<button id="seqmenu" aria-expanded="false">Sequences…</button></div>
<div id="seqform" hidden>
<div class="row"><input id="seqname" type="text" placeholder="name, e.g. jump_shot" maxlength="40" aria-label="Sequence name"><button id="seqrename">Rename</button></div>
<div class="row"><label>From frame<input id="seqfrom" type="number" min="1"></label><label>To frame<input id="seqto" type="number" min="1"></label><button id="seqnew">New sequence</button></div>
<div class="row"><input id="seqreq" type="text" placeholder="needs events, e.g. ball_release" maxlength="200" aria-label="Events this sequence needs"><button id="seqreqset">Set</button></div>
<div class="row"><button id="seqcopy">Copy this one</button><button id="seqdel">Delete this one</button></div>
<p>Frame numbers are cells of the sheet, left to right then down. From 8 to 1 makes a reversed sequence. Needs events: a missing one is a failure on the Checks tab.</p></div>
<div id="strip" aria-label="Frames. Drag to reorder; on a phone, hold a frame first."></div>
<p id="stats"></p><p id="notice" role="status"></p>
</section><aside>
<div class="tabs" role="tablist"><button role="tab" data-tab="frame">Frame</button><button role="tab" data-tab="points">Points</button><button role="tab" data-tab="align">Align</button><button role="tab" data-tab="attach">Attach</button><button role="tab" data-tab="sheet">Sheet</button><button role="tab" data-tab="cloud">Saves</button><button role="tab" data-tab="checks">Checks</button><button role="tab" data-tab="art">Make art</button></div>

<div data-panel="frame">
<div class="row"><label>Duration (ms)<input id="ms" type="number" min="10" max="60000"></label><button id="all">Apply to all</button></div>
<div class="row"><button id="mleft" aria-label="Move frame earlier">◀ Move</button><button id="mright" aria-label="Move frame later">Move ▶</button><button id="dup">Duplicate</button><button id="excl">Exclude</button></div>
<div class="row"><button id="release">Release frame</button><button id="lstart">Loop start</button><button id="lend">Loop end</button></div>
<small>EVENTS ON THIS FRAME</small>
<div class="chips" id="evlist"></div>
<div class="row"><select id="evpick" aria-label="Event"></select><input id="evname" type="text" placeholder="my_event" maxlength="40" hidden aria-label="Custom event name"><button id="evadd">Add event</button></div>
<p>Drag frames in the strip to reorder (on a phone, hold one first). Excluded frames stay in the sequence but are skipped when it plays.</p>
</div>

<div data-panel="points">
<label>Point<select id="anchor"></select></label>
<p>Tap or drag on the preview to place it.</p><p id="point"></p>
<div class="row"><button id="clear">Clear point</button><button id="copyprev">Same as previous</button><button id="feet">Detect feet</button></div>
<div class="row"><input id="ptname" type="text" placeholder="new point, e.g. helmet" maxlength="30" aria-label="New point name"><button id="ptadd">Add point</button></div>
<button id="ptdel" hidden>Remove this custom point</button>
<p id="jump"></p>
</div>

<div data-panel="align">
<div class="row"><label>Tap on preview<select id="tap"><option value="point">Places the point</option><option value="ground">Sets the ground line</option><option value="pivot">Sets the pivot</option><option value="pan">Pans only</option></select></label></div>
<div class="row"><label>Ground Y<input id="ground" type="number"></label><button id="snap">Feet to ground</button><button id="snapall">All frames</button></div>
<div class="row"><label>Pivot X<input id="pvx" type="number"></label><label>Pivot Y<input id="pvy" type="number"></label><button id="pvclear">Clear</button></div>
<small>THIS FRAME'S OFFSET</small>
<div class="row"><label>X<input id="ox" type="number"></label><label>Y<input id="oy" type="number"></label>
<div class="pad"><span></span><button data-nudge="0,-1" aria-label="Nudge up">↑</button><span></span><button data-nudge="-1,0" aria-label="Nudge left">←</button><button data-nudge="0,1" aria-label="Nudge down">↓</button><button data-nudge="1,0" aria-label="Nudge right">→</button></div></div>
<small>OVERLAYS</small>
<div class="row"><label class="check"><input type="checkbox" id="onion"> Previous</label><label class="check"><input type="checkbox" id="onext"> Next</label><label class="check"><input type="checkbox" id="guides" checked> Guides</label></div>
<div class="row"><label>Overlay opacity<input id="oalpha" type="range" min="5" max="80" value="30"></label><label>Background<select id="bg"><option>Checker</option><option>Dark</option><option>Light</option><option>Court</option></select></label></div>
</div>

<div data-panel="attach">
<p>Attach a separate transparent image (ball, helmet, backpack...) to a point. It follows that point on every frame.</p>
<div class="row"><label class="filebtn" for="attfile">Add image…</label><input id="attfile" type="file" hidden accept="image/png,image/webp,image/gif"><button id="attdrop" hidden>From Sprite Drop…</button></div>
<div id="cl-pick" hidden></div>
<div id="attlist"></div>
<div id="attedit" hidden>
<div class="row"><label>Follows<select id="attpoint"></select></label><label class="check"><input type="checkbox" id="attshow"> Show</label><label class="check"><input type="checkbox" id="attbehind"> Behind</label></div>
<div class="row"><label>Grip X<input id="attax" type="number"></label><label>Grip Y<input id="attay" type="number"></label><label>Scale<input id="attscale" type="number" step="0.05" min="0.05" max="8"></label></div>
<p>Grip = the pixel of the image that sits on the point (its centre by default).</p>
<label class="check"><input type="checkbox" id="attleave"> Leaves the point on the release frame</label>
<div class="row" id="flight"><label>Speed X px/s<input id="attvx" type="number"></label><label>Speed Y px/s<input id="attvy" type="number"></label><label>Gravity px/s²<input id="attg" type="number"></label><button id="attauto">From hand motion</button></div>
<div class="row"><button id="attdel">Remove image</button></div>
</div>
</div>

<div data-panel="sheet">
<p id="size"></p>
<div class="row"><label>Columns<input id="cols" type="number" min="1"></label><label>Rows<input id="rows" type="number" min="1"></label><button id="slice">Slice</button></div>
<div id="compare" hidden><label>Overlay earlier file<select id="source"><option value="">Off</option></select></label></div>
<hr><label class="filebtn" for="import">Import JSON…</label><input id="import" type="file" hidden accept="application/json,.json">
<p>Import a draft exported earlier for this exact sheet (same SHA-256).</p>
</div>

<div data-panel="art">
<p>Ask for new art made to fit this animation. The brief carries the cell size, ground line, poses and art rules, so the new sheet drops straight in.</p>
<label>What<select id="art-what"><option value="redraw">Redraw this sheet (same poses)</option><option value="poses">New poses</option><option value="gear">Gear to attach (ball, helmet...)</option></select></label>
<div id="art-o-redraw"><label>New character (optional)<input id="art-char" type="text" maxlength="40" placeholder="leave empty to redraw the same one"></label></div>
<div id="art-o-poses" hidden><label>Poses, one per line<textarea id="art-plist" placeholder="crossover&#10;spin move"></textarea></label></div>
<div id="art-o-gear" hidden><div class="row"><label>Name<input id="art-gname" type="text" maxlength="40" placeholder="football"></label><label>Follows<select id="art-gpoint"></select></label></div></div>
<label>Camera<input id="art-cam" type="text" maxlength="300" placeholder="same angle as this sheet"></label>
<label>Board project<input id="art-proj" type="text" maxlength="60" placeholder="hoop-buds"></label>
<label id="art-hands-l">Hands<input id="art-hands" type="text" maxlength="200" placeholder="e.g. 3 fingers and a thumb"></label>
<small>WHO MAKES IT</small>
<div id="art-provs" role="radiogroup" aria-label="Who makes it"></div>
<div class="row"><button id="art-copy">Copy brief</button><button id="art-send" class="primary" hidden>Send as a task</button></div>
<p id="art-say" role="status"></p>
<details><summary>Brief</summary><div id="art-brief"></div></details>
<p>Nothing here makes pictures or spends money. Paid makers only get work when you send it; fal.ai and PixelLab stay off until you turn them on.</p>
</div>

<div data-panel="checks">
<p id="ck-sum" role="status"></p>
<div id="ck-list"></div>
<details id="ck-ackbox" hidden><summary id="ck-acksum"></summary><div id="ck-ack"></div></details>
<p>Failures are wrong for certain and block Send for review. Warnings can be intended (a hop, a dodge, a crouch): tap Intended and they move to their own list. The same checks run when ChatGPT or Claude validate this animation.</p>
</div>

<div data-panel="cloud">
<p id="cl-off">Saved on this device only. To save to spitz.dev with version history, open the sheet from the Art page (it has to be a Sprite Drop file).</p>
<div id="cl-on" hidden>
<label>Animation<select id="cl-proj"></select></label>
<div id="cl-new" hidden>
<div class="row"><label>Character<input id="cl-char" type="text" placeholder="hoop_bud" maxlength="40"></label><label>Animation<input id="cl-name" type="text" placeholder="jump_shot" maxlength="40"></label></div>
<div class="row"><button id="cl-create" class="primary">Save to spitz.dev</button></div>
<p>Saves what you see as revision 1. The artwork itself is never copied or changed.</p></div>
<div id="cl-cur" hidden>
<p id="cl-status"></p>
<div class="row"><button id="cl-reload" hidden>Load the newest</button></div>
<div class="row"><input id="cl-sum" type="text" placeholder="What changed?" maxlength="200" aria-label="What changed"><button id="cl-commit">Save version</button></div>
<div class="row"><input id="cl-rnote" type="text" placeholder="Note for Kody (optional)" maxlength="300" aria-label="Note for the review"><button id="cl-review">Send for review</button></div>
<div id="cl-decide" hidden><small>YOUR DECISION ON THIS REVISION</small><p id="cl-dwhat"></p><textarea id="cl-note" placeholder="What should change? (needed for Changes)"></textarea>
<div class="verdicts"><button class="ap" data-v="approved">Approve</button><button class="ch" data-v="changes">Changes</button><button class="rj" data-v="rejected">Reject</button></div>
<p id="cl-said"></p></div>
<small>HISTORY</small><div class="hist" id="cl-hist"></div>
</div></div>
</div>
</aside></main>
<footer><div><strong id="save"></strong><p>Preview edits only. Approval stays separate.</p></div><div class="row"><button id="copy">Copy JSON</button><button class="primary" id="export">Export JSON ↓</button></div></footer>
</dialog>`

window.animationStudio = function (pic, sources = [], opts = {}) {
  const host = document.createElement('div')
  const root = host.attachShadow({ mode: 'open' })
  document.body.append(host)
  root.innerHTML = STYLE + HTML
  const $ = id => root.getElementById(id)
  const dlg = root.querySelector('dialog'), cv = $('view'), ctx = cv.getContext('2d')
  const { img, sha, a } = pic, W = img.naturalWidth || img.width, H = img.naturalHeight || img.height
  const KEY = 'spitz.animation.v2.' + sha, OLD = 'spitz.animation.v1.' + sha
  const initial = a.anim
  const valid = (c, r) => Number.isInteger(c) && Number.isInteger(r) && c > 0 && r > 0 && c * r <= MAX_FRAMES && W % c === 0 && H % r === 0
  const durationOK = n => Number.isInteger(n) && n >= 10 && n <= 60000
  const isInt = n => Number.isInteger(n) && Math.abs(n) <= 100000
  const uid = () => Math.random().toString(36).slice(2, 10)
  const slug = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40)
  const say = t => { $('notice').textContent = t || '' }

  let doc = null, w = 0, h = 0, seqI = 0, index = 0, armed = null
  let hist = [], fut = [], lastLabel = '', lastAt = 0
  let playing = false, raf = 0, lastTs = 0, acc = 0, pingDir = 1
  const view = { zoom: 1, px: 0, py: 0 }
  const attImgs = {}   // sha -> HTMLImageElement
  const alphaCache = {}, thumbCache = {}
  let attSel = null
  const cloud = { sb: opts.cloud?.sb || null, proj: null, dv: 0, timer: 0, busy: false, dirty: false, conflict: false, loading: false, missing: !a.id, headSha: null, projects: [] }
  if (!a.id) cloud.sb = null

  // ---------- model ----------
  const seq = () => doc.sequences[seqI]
  const cur = () => seq().frames[index]
  const cellOf = f => doc.cells[f.cell]
  const pointType = id => doc.pointTypes.find(p => p.id === id)
  function newDoc(c, r, ms) {
    return { kind: 'spitz.animation', version: 2, assetId: a.id ?? null, sha256: sha, width: W, height: H, cols: c, rows: r,
      frameWidth: W / c, frameHeight: H / r, order: 'row-major',
      coordinates: 'frame pixels from the top-left; cell points are raw art pixels, add the cell offset for the aligned position',
      pointTypes: DEFAULT_POINTS.map(([id, label, color]) => ({ id, label, color })), pivot: null, groundY: null,
      cells: Array.from({ length: c * r }, () => ({ points: {}, offset: { x: 0, y: 0 } })),
      sequences: [{ id: uid(), name: 'main', mode: 'loop', loopStart: null, loopEnd: null, release: null,
        frames: Array.from({ length: c * r }, (_, i) => ({ id: uid(), cell: i, ms, excluded: false, events: [] })) }],
      attachments: [] }
  }
  function checkDoc(d) {
    if (!d || d.version !== 2 || d.sha256 !== sha || !valid(d.cols, d.rows)) return false
    const fw = W / d.cols, fh = H / d.rows, n = d.cols * d.rows
    const pt = p => p && isInt(p.x) && isInt(p.y) && p.x >= 0 && p.y >= 0 && p.x < fw && p.y < fh
    if (!Array.isArray(d.pointTypes) || !d.pointTypes.every(p => p && slug(p.id) === p.id && typeof p.label === 'string')) return false
    if (!Array.isArray(d.cells) || d.cells.length !== n) return false
    if (!d.cells.every(c => c && c.offset && isInt(c.offset.x) && isInt(c.offset.y) && c.points && typeof c.points === 'object' &&
      Object.entries(c.points).every(([k, p]) => d.pointTypes.some(t => t.id === k) && pt(p)))) return false
    if (!Array.isArray(d.sequences) || !d.sequences.length) return false
    for (const s of d.sequences) {
      if (typeof s.name !== 'string' || !['loop', 'once', 'reverse', 'pingpong'].includes(s.mode) || !Array.isArray(s.frames) || !s.frames.length || s.frames.length > MAX_SEQ_FRAMES) return false
      if (!s.frames.every(f => f && typeof f.id === 'string' && Number.isInteger(f.cell) && f.cell >= 0 && f.cell < n && durationOK(f.ms) && Array.isArray(f.events) && f.events.every(e => slug(e) === e))) return false
      for (const k of ['release', 'loopStart', 'loopEnd']) if (s[k] !== null && !s.frames.some(f => f.id === s[k])) return false
    }
    if (d.pivot !== null && !(d.pivot && isInt(d.pivot.x) && isInt(d.pivot.y))) return false
    if (d.groundY !== null && !isInt(d.groundY)) return false
    if (!Array.isArray(d.attachments) || !d.attachments.every(t => t && /^[0-9a-f]{64}$/.test(t.sha256) && typeof t.point === 'string')) return false
    return true
  }
  function fromV1(d) {
    if (!d || d.version !== 1 || d.sha256 !== sha || !valid(d.cols, d.rows) || !Array.isArray(d.frames) || d.frames.length !== d.cols * d.rows) return null
    const n = newDoc(d.cols, d.rows, 100)
    d.frames.forEach((f, i) => {
      n.sequences[0].frames[i].ms = durationOK(f.ms) ? f.ms : 100
      for (const [k, p] of Object.entries(f.points || {})) if (V1_NAMES[k] && isInt(p.x) && isInt(p.y)) n.cells[i].points[V1_NAMES[k]] = { x: p.x, y: p.y }
    })
    if (Number.isInteger(d.releaseFrameZeroBased) && n.sequences[0].frames[d.releaseFrameZeroBased]) n.sequences[0].release = n.sequences[0].frames[d.releaseFrameZeroBased].id
    return checkDoc(n) ? n : null
  }
  // Fills in what other tools (ChatGPT, Claude, exports) may leave out, then runs the full check.
  function normalize(d0) {
    if (!d0 || typeof d0 !== 'object' || d0.sha256 !== sha || !valid(d0.cols, d0.rows)) return null
    const d = JSON.parse(JSON.stringify(d0)), n = d.cols * d.rows
    Object.assign(d, { kind: 'spitz.animation', version: 2, width: W, height: H, frameWidth: W / d.cols, frameHeight: H / d.rows, order: 'row-major' })
    d.assetId = d.assetId ?? a.id ?? null
    if (!d.coordinates) d.coordinates = newDoc(1, 1, 100).coordinates
    if (!Array.isArray(d.pointTypes) || !d.pointTypes.length) d.pointTypes = DEFAULT_POINTS.map(([id, label, color]) => ({ id, label, color }))
    d.pointTypes = d.pointTypes.map((t, i) => ({ ...t, id: slug(t.id), label: String(t.label || t.id), color: t.color || CUSTOM_COLORS[i % CUSTOM_COLORS.length] }))
    d.pivot = d.pivot && isInt(d.pivot.x) && isInt(d.pivot.y) ? { x: d.pivot.x, y: d.pivot.y } : null
    d.groundY = isInt(d.groundY) ? d.groundY : null
    d.cells = Array.from({ length: n }, (_, i) => { const c = (d.cells || [])[i] || {}
      return { points: c.points && typeof c.points === 'object' && !Array.isArray(c.points) ? c.points : {}, offset: { x: isInt(c.offset?.x) ? c.offset.x : 0, y: isInt(c.offset?.y) ? c.offset.y : 0 } } })
    if (!Array.isArray(d.sequences) || !d.sequences.length) return null
    d.sequences = d.sequences.map(s => {
      const frames = (s.frames || []).map(f => ({ id: typeof f.id === 'string' ? f.id : uid(), cell: f.cell, ms: f.ms ?? 100, excluded: !!f.excluded,
        events: Array.isArray(f.events) ? f.events.map(slug).filter(Boolean) : [] }))
      const at = (k, i) => typeof s[k] === 'string' ? s[k] : (Number.isInteger(s[i]) && frames[s[i]] ? frames[s[i]].id : null)
      return { id: s.id || uid(), name: slug(s.name) || 'main', mode: ['loop', 'once', 'reverse', 'pingpong'].includes(s.mode) ? s.mode : 'loop', frames,
        requiredEvents: Array.isArray(s.requiredEvents) ? s.requiredEvents.map(slug).filter(Boolean) : [],
        release: at('release', 'releaseFrame'), loopStart: at('loopStart', 'loopStartFrame'), loopEnd: at('loopEnd', 'loopEndFrame') }
    })
    d.attachments = (Array.isArray(d.attachments) ? d.attachments : []).map(t => ({ id: t.id || uid(), name: slug(t.name) || 'attachment', sha256: t.sha256,
      assetId: t.assetId ?? null, width: t.width | 0, height: t.height | 0, point: t.point, anchor: { x: t.anchor?.x | 0, y: t.anchor?.y | 0 },
      scale: +t.scale > 0 ? +t.scale : 1, behind: !!t.behind, visible: t.visible !== false, leaveOnRelease: !!t.leaveOnRelease,
      launch: { vx: +t.launch?.vx || 0, vy: +t.launch?.vy || 0, g: +t.launch?.g || 0 } }))
    delete d.exportedAt; delete d.howToUse
    return checkDoc(d) ? d : null
  }
  const aligned = (f, id) => { const c = cellOf(f), p = c.points[id]; return p ? { x: p.x + c.offset.x, y: p.y + c.offset.y } : null }
  const posOf = (s, id) => id === null ? -1 : s.frames.findIndex(f => f.id === id)

  // ---------- storage + history ----------
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(doc)); $('save').textContent = 'Draft saved on this device' }
    catch { $('save').textContent = 'Storage full · export before closing' }
    if (cloud.proj && !cloud.loading) { cloud.dirty = true; queueAutosave() }
  }
  function change(label, fn) {
    stop()
    const now = Date.now()
    if (!(label && label === lastLabel && now - lastAt < 900)) { hist.push(JSON.stringify(doc)); if (hist.length > 150) hist.shift(); fut = [] }
    lastLabel = label; lastAt = now
    fn(); clamp(); save(); render()
  }
  function undo() { if (!hist.length) return; stop(); fut.push(JSON.stringify(doc)); doc = JSON.parse(hist.pop()); lastLabel = ''; clamp(); save(); render(); say('Undone.') }
  function redo() { if (!fut.length) return; stop(); hist.push(JSON.stringify(doc)); doc = JSON.parse(fut.pop()); lastLabel = ''; clamp(); save(); render(); say('Redone.') }
  function clamp() {
    seqI = Math.max(0, Math.min(seqI, doc.sequences.length - 1))
    index = Math.max(0, Math.min(index, seq().frames.length - 1))
    w = doc.frameWidth; h = doc.frameHeight
  }

  // ---------- pixels ----------
  function drawCell(c, image, i, dx, dy, dw, dh) {
    c.drawImage(image, i % doc.cols * w, Math.floor(i / doc.cols) * h, w, h, dx, dy, dw, dh)
  }
  function alphaOf(i) {
    if (W * H > 16777216) return null
    const key = doc.cols + 'x' + doc.rows + ':' + i
    if (alphaCache[key]) return alphaCache[key]
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d', { willReadFrequently: true }); drawCell(g, img, i, 0, 0, w, h)
    const d = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h)
    for (let k = 0; k < out.length; k++) out[k] = d[k * 4 + 3]
    return alphaCache[key] = out
  }
  function thumb(i) {
    const key = doc.cols + 'x' + doc.rows + ':' + i
    if (thumbCache[key]) return thumbCache[key]
    const t = document.createElement('canvas'); t.width = 64; t.height = 56
    const s = Math.min(64 / w, 56 / h), g = t.getContext('2d'); g.imageSmoothingEnabled = false
    g.translate((64 - w * s) / 2, (56 - h * s) / 2); drawCell(g, img, i, 0, 0, w * s, h * s)
    return thumbCache[key] = t
  }
  // feet: the lowest opaque rows of a cell. Reliable when they split into one or two clear contact patches.
  function feet(i) {
    const al = alphaOf(i); if (!al) return null
    let bottom = -1
    for (let y = h - 1; y >= 0 && bottom < 0; y--) for (let x = 0; x < w; x++) if (al[y * w + x] > 32) { bottom = y; break }
    if (bottom < 0) return null
    const band = Math.max(2, Math.round(h * 0.03)), cols = []
    for (let x = 0; x < w; x++) { let on = false; for (let y = Math.max(0, bottom - band); y <= bottom; y++) if (al[y * w + x] > 32) { on = true; break } cols.push(on) }
    const patches = []; let start = -1, gap = 0
    for (let x = 0; x <= w; x++) {
      if (x < w && cols[x]) { if (start < 0) start = x; gap = 0 }
      else if (start >= 0 && (++gap > 2 || x === w)) { patches.push([start, x - gap]); start = -1; gap = 0 }
    }
    const wide = patches.filter(p => p[1] - p[0] >= 1)
    return { y: bottom, patches: wide, reliable: wide.length >= 1 && wide.length <= 2 && bottom < h - 1, touchesEdge: bottom === h - 1 }
  }

  // ---------- playback ----------
  const active = s => s.frames.map((f, i) => f.excluded ? -1 : i).filter(i => i >= 0)
  function range(s) {
    const act = active(s); if (!act.length) return null
    let a0 = posOf(s, s.loopStart), b0 = posOf(s, s.loopEnd)
    if (a0 < 0 || s.frames[a0].excluded) a0 = act[0]
    if (b0 < 0 || s.frames[b0].excluded) b0 = act.at(-1)
    if (a0 > b0) [a0, b0] = [b0, a0]
    return { act, a: a0, b: b0 }
  }
  function advance() {
    const s = seq(), r = range(s); if (!r) return false
    const after = r.act.filter(i => i > index), before = r.act.filter(i => i < index)
    if (s.mode === 'loop') index = index >= r.b || !after.length ? r.a : after[0]
    else if (s.mode === 'once') { if (!after.length || index >= r.act.at(-1)) return false; index = after[0] }
    else if (s.mode === 'reverse') index = index <= r.a || !before.length ? r.b : before.at(-1)
    else {
      if (pingDir > 0 && (index >= r.b || !after.length)) pingDir = -1
      else if (pingDir < 0 && (index <= r.a || !before.length)) pingDir = 1
      const nx = pingDir > 0 ? after[0] : before.at(-1)
      index = nx ?? index
    }
    return true
  }
  function frame(ts) {
    if (!playing) return
    const dt = Math.min(250, ts - (lastTs || ts)); lastTs = ts
    acc += dt * +$('rate').value
    let guard = 0
    while (acc >= cur().ms && guard++ < 64) {
      acc -= cur().ms
      if (!advance()) { acc = 0; stop(); paint(); sync(); return }
      sync()
    }
    paint(acc)
    raf = requestAnimationFrame(frame)
  }
  function play() {
    if (!range(seq())) { say('Every frame in this sequence is excluded.'); return }
    if (cur().excluded) advance()
    if (seq().mode === 'once' && index === range(seq()).act.at(-1)) index = range(seq()).act[0]
    playing = true; lastTs = 0; acc = 0; pingDir = seq().mode === 'reverse' ? -1 : 1
    $('toggle').textContent = 'Pause'; raf = requestAnimationFrame(frame)
  }
  function stop() { playing = false; cancelAnimationFrame(raf); $('toggle').textContent = 'Play' }
  function go(i) { stop(); const n = seq().frames.length; index = (i + n) % n; sync(); paint() }

  // ---------- attachment positions ----------
  // A point missing on this frame borrows the closest earlier frame that has it, so an image does not blink out.
  function pointAt(s, pos, id) {
    for (let i = pos; i >= 0; i--) { const p = aligned(s.frames[i], id); if (p) return p }
    return null
  }
  function attPos(t, sub = 0) {
    const s = seq(), rel = posOf(s, s.release)
    if (t.leaveOnRelease && rel >= 0 && index >= rel) {
      const p0 = pointAt(s, rel, t.point); if (!p0) return null
      let ms = sub
      for (let i = rel; i < index; i++) if (!s.frames[i].excluded) ms += s.frames[i].ms
      const sec = ms / 1000
      return { x: p0.x + t.launch.vx * sec, y: p0.y + t.launch.vy * sec + 0.5 * t.launch.g * sec * sec, flying: true }
    }
    return pointAt(s, index, t.point)
  }
  function drawAtt(t, sub) {
    const im = attImgs[t.sha256]; if (!im || !t.visible) return
    const p = attPos(t, sub); if (!p) return
    ctx.drawImage(im, p.x + .5 - t.anchor.x * t.scale, p.y + .5 - t.anchor.y * t.scale, t.width * t.scale, t.height * t.scale)
  }

  // ---------- view ----------
  let fitCache = null
  // Fit shows the frame plus everywhere a visible attachment goes in this sequence (a released ball stays in view)
  function bounds() {
    let x0 = 0, y0 = 0, x1 = w, y1 = h
    const keep = index
    for (const t of doc.attachments) {
      if (!t.visible || !attImgs[t.sha256]) continue
      for (let i = 0; i < seq().frames.length; i++) {
        index = i; const p = attPos(t); if (!p) continue
        x0 = Math.min(x0, p.x - t.anchor.x * t.scale); y0 = Math.min(y0, p.y - t.anchor.y * t.scale)
        x1 = Math.max(x1, p.x + (t.width - t.anchor.x) * t.scale); y1 = Math.max(y1, p.y + (t.height - t.anchor.y) * t.scale)
      }
    }
    index = keep
    // never zoom out past 3 frames' worth, so a wild launch speed can't shrink the character to a dot
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, bw = Math.min(x1 - x0, 3 * w), bh = Math.min(y1 - y0, 3 * h)
    return { cx, cy, bw, bh }
  }
  function metrics() {
    const r = cv.getBoundingClientRect(), b = gesture?.kind === 'place' && fitCache ? fitCache : (fitCache = bounds()), base = Math.min(r.width / b.bw, r.height / b.bh) * 0.92
    return { r, s: base * view.zoom, cx: b.cx, cy: b.cy }
  }
  const toWorld = (x, y) => { const m = metrics(); return { x: (x - m.r.left - m.r.width / 2 - view.px) / m.s + m.cx, y: (y - m.r.top - m.r.height / 2 - view.py) / m.s + m.cy } }
  function zoomAt(z, cx, cy) {
    const before = toWorld(cx, cy)
    view.zoom = Math.max(0.25, Math.min(24, z))
    const m = metrics()
    view.px = cx - m.r.left - m.r.width / 2 - (before.x - m.cx) * m.s
    view.py = cy - m.r.top - m.r.height / 2 - (before.y - m.cy) * m.s
    paint()
  }

  function paint(sub = 0) {
    if (!doc) return
    const dpr = Math.min(3, window.devicePixelRatio || 1), { r, s, cx: bx, cy: by } = metrics()
    const cw = Math.max(1, Math.round(r.width * dpr)), ch = Math.max(1, Math.round(r.height * dpr))
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cw, ch)
    ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (r.width / 2 + view.px - bx * s), dpr * (r.height / 2 + view.py - by * s))
    ctx.imageSmoothingEnabled = false
    const px = 1 / s, sq = seq(), f = cur(), c = cellOf(f), alpha = +$('oalpha').value / 100
    // frame box
    ctx.strokeStyle = '#ffffff22'; ctx.lineWidth = px; ctx.strokeRect(0, 0, w, h)
    // onion skins: the neighbouring frames of this sequence
    const n = sq.frames.length
    for (const [on, d] of [[$('onion').checked, -1], [$('onext').checked, 1]]) if (on && n > 1) {
      const o = sq.frames[(index + d + n) % n], oc = cellOf(o)
      ctx.globalAlpha = alpha; drawCell(ctx, img, o.cell, oc.offset.x, oc.offset.y, w, h)
    }
    ctx.globalAlpha = 1
    for (const t of doc.attachments) if (t.behind) drawAtt(t, sub)
    drawCell(ctx, img, f.cell, c.offset.x, c.offset.y, w, h)
    if ($('source').value) { ctx.globalAlpha = .5; drawCell(ctx, sources[+$('source').value].img, f.cell, c.offset.x, c.offset.y, w, h); ctx.globalAlpha = 1 }
    for (const t of doc.attachments) if (!t.behind) drawAtt(t, sub)
    if ($('guides').checked) {
      ctx.setLineDash([4 * px, 5 * px]); ctx.lineWidth = px; ctx.strokeStyle = '#ffffff70'; ctx.beginPath()
      ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke(); ctx.setLineDash([])
    }
    if (doc.groundY !== null) { ctx.strokeStyle = '#FF892E'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.moveTo(-w * 2, doc.groundY + .5); ctx.lineTo(w * 3, doc.groundY + .5); ctx.stroke() }
    if (doc.pivot) { const { x, y } = doc.pivot; ctx.strokeStyle = '#F2F0F8'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.moveTo(x + .5 - 9 * px, y + .5); ctx.lineTo(x + .5 + 9 * px, y + .5); ctx.moveTo(x + .5, y + .5 - 9 * px); ctx.lineTo(x + .5, y + .5 + 9 * px); ctx.stroke() }
    // points: all of them small, the chosen one big
    const sel = $('anchor').value
    for (const t of doc.pointTypes) {
      const p = aligned(f, t.id); if (!p) continue
      const big = t.id === sel, rad = (big ? 7 : 4) * px
      ctx.beginPath(); ctx.arc(p.x + .5, p.y + .5, rad, 0, Math.PI * 2)
      ctx.strokeStyle = '#0B0C14'; ctx.lineWidth = (big ? 5 : 3) * px; ctx.stroke()
      ctx.strokeStyle = big ? '#C897FF' : t.color; ctx.lineWidth = (big ? 3 : 2) * px; ctx.stroke()
    }
  }

  // ---------- UI sync ----------
  function sync() {
    if (!doc) return
    const sq = seq(), f = cur(), c = cellOf(f), n = sq.frames.length
    $('count').textContent = (index + 1) + ' / ' + n
    const focus = root.activeElement
    const put = (id, v) => { if (focus !== $(id)) $(id).value = v }
    put('ms', f.ms); put('ox', c.offset.x); put('oy', c.offset.y)
    put('ground', doc.groundY ?? ''); put('pvx', doc.pivot?.x ?? ''); put('pvy', doc.pivot?.y ?? '')
    $('release').setAttribute('aria-pressed', sq.release === f.id)
    $('lstart').setAttribute('aria-pressed', sq.loopStart === f.id)
    $('lend').setAttribute('aria-pressed', sq.loopEnd === f.id)
    $('excl').textContent = f.excluded ? 'Restore' : 'Exclude'
    $('mleft').disabled = index === 0; $('mright').disabled = index === n - 1
    $('undo').disabled = !hist.length; $('redo').disabled = !fut.length
    $('evlist').replaceChildren(...(f.events.length ? f.events.map(e => {
      const chip = document.createElement('span'); chip.className = 'chip'; chip.textContent = e
      const x = document.createElement('button'); x.textContent = '×'; x.setAttribute('aria-label', 'Remove ' + e)
      x.onclick = () => change('', () => { cur().events = cur().events.filter(v => v !== e) }); chip.append(x); return chip
    }) : [Object.assign(document.createElement('p'), { textContent: 'No events on this frame.' })]))
    const sel = $('anchor').value, p = c.points[sel], pt = pointType(sel)
    $('point').textContent = p ? `${pt?.label}: x ${p.x} · y ${p.y}` + (c.offset.x || c.offset.y ? `  (aligned ${p.x + c.offset.x}, ${p.y + c.offset.y})` : '') : 'No ' + (pt?.label || 'point') + ' on this frame'
    $('ptdel').hidden = !pt?.custom
    const prev = index > 0 ? aligned(sq.frames[index - 1], sel) : null, now = aligned(f, sel)
    $('jump').textContent = prev && now && Math.hypot((prev.x - now.x) / w, (prev.y - now.y) / h) > .25 ? 'Check this point. It moved over a quarter frame since the previous frame.' : ''
    const act = active(sq), total = act.reduce((t, i) => t + sq.frames[i].ms, 0), rel = posOf(sq, sq.release)
    const ls = posOf(sq, sq.loopStart), le = posOf(sq, sq.loopEnd)
    $('stats').textContent = `${w} × ${h} px per frame · ${total} ms` + (act.length < n ? ` (${act.length} of ${n} frames play)` : '') +
      (rel < 0 ? '' : ` · Release on frame ${rel + 1}`) + (ls < 0 && le < 0 ? '' : ` · Loop ${(ls < 0 ? 0 : ls) + 1}–${(le < 0 ? n - 1 : le) + 1}`)
    const strip = $('strip')
    Array.from(strip.children).forEach((b, i) => b.setAttribute('aria-pressed', i === index))
    const b = strip.children[index]
    if (b && (b.offsetLeft - strip.children[0].offsetLeft < strip.scrollLeft || b.getBoundingClientRect().right > strip.getBoundingClientRect().right))
      strip.scrollLeft = b.offsetLeft - strip.children[0].offsetLeft
    syncAtt()
  }
  function buildStrip() {
    const sq = seq(), rel = sq.release
    $('strip').replaceChildren(...sq.frames.map((f, i) => {
      const b = document.createElement('button'); b.dataset.i = i
      const t = document.createElement('canvas'); t.width = 64; t.height = 56; t.getContext('2d').drawImage(thumb(f.cell), 0, 0)
      b.append(t, String(i + 1))
      b.title = `Frame ${i + 1} · cell ${f.cell + 1} · ${f.ms} ms` + (f.events.length ? ' · ' + f.events.join(', ') : '') + (f.excluded ? ' · excluded' : '')
      b.classList.toggle('release', rel === f.id); b.classList.toggle('excluded', f.excluded); b.classList.toggle('ev', f.events.length > 0)
      b.classList.toggle('ls', sq.loopStart === f.id); b.classList.toggle('le', sq.loopEnd === f.id)
      return b
    }))
  }
  function buildSelects() {
    $('seq').replaceChildren(...doc.sequences.map((s, i) => new Option(`${s.name} (${s.frames.length})`, i)))
    $('seq').value = seqI; $('mode').value = seq().mode
    if (!$('seqform').hidden && root.activeElement !== $('seqreq')) $('seqreq').value = (seq().requiredEvents || []).join(', ')
    const keep = $('anchor').value || 'held_object', keepAtt = $('attpoint').value
    for (const id of ['anchor', 'attpoint']) $(id).replaceChildren(...doc.pointTypes.map(t => new Option(t.label, t.id)))
    $('anchor').value = doc.pointTypes.some(t => t.id === keep) ? keep : doc.pointTypes[0].id
    if (keepAtt) $('attpoint').value = keepAtt
    $('evpick').replaceChildren(...EVENT_PRESETS.map(e => new Option(e, e)), new Option('custom…', '*'))
    $('evname').hidden = $('evpick').value !== '*'
  }
  function buildAtt() {
    const list = $('attlist')
    list.replaceChildren(...doc.attachments.map(t => {
      const b = document.createElement('button'); b.className = 'att'; b.setAttribute('aria-pressed', t.id === attSel)
      const c = document.createElement('canvas'); c.width = 34; c.height = 34
      const im = attImgs[t.sha256]
      if (im) { const s = Math.min(34 / t.width, 34 / t.height), g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(im, (34 - t.width * s) / 2, (34 - t.height * s) / 2, t.width * s, t.height * s) }
      const txt = document.createElement('span'); txt.textContent = `${t.name} · ${pointType(t.point)?.label || t.point}` + (im ? '' : ' · image missing, add it again')
      b.append(c, txt); b.onclick = () => { attSel = t.id; buildAtt(); syncAtt() }
      return b
    }))
  }
  function syncAtt() {
    const t = doc.attachments.find(x => x.id === attSel)
    $('attedit').hidden = !t; if (!t) return
    const focus = root.activeElement, put = (id, v) => { if (focus !== $(id)) $(id).value = v }
    put('attpoint', t.point); put('attax', t.anchor.x); put('attay', t.anchor.y); put('attscale', t.scale)
    put('attvx', t.launch.vx); put('attvy', t.launch.vy); put('attg', t.launch.g)
    $('attshow').checked = t.visible; $('attbehind').checked = t.behind; $('attleave').checked = t.leaveOnRelease
    $('flight').hidden = !t.leaveOnRelease
  }
  function render() { clamp(); buildSelects(); buildStrip(); buildAtt(); sync(); paint(); queueChecks() }

  // ---------- checks (animcheck.js = the same code as Sprite Drop's validate_animation) ----------
  const AC = window.SpitzAnimCheck || null
  let pix = null, report = null, checkT = 0
  const TITLES = { empty_frame: 'Empty frame', no_transparency: 'No transparent background', cropped: 'Art cut off at the edge', soft_halo: 'Halo or haze',
    stray_pixels: 'Stray specks', scale_change: 'Size changes', scale_between_sequences: 'Size differs from other sequences', pivot_jump: 'Alignment jump',
    body_jump: 'Body jumps sideways', foot_slide: 'Foot slides', attachment_gap: 'Attachment point missing', attachment_jump: 'Attachment jumps',
    attachment_unplaced: 'Attachment never shows', loop_seam: 'Loop hitch', duplicate_frame: 'Duplicate frame', missing_event: 'Event missing',
    missing_required_event: 'Needed event missing', missing_marker: 'No release frame', event_marker_mismatch: 'Release event and frame differ',
    never_released: 'Never released', no_launch: 'No launch speed', no_pivot: 'No pivot', no_ground: 'No ground line', release_excluded: 'Release frame excluded',
    nothing_plays: 'Nothing plays', custom_event: 'Custom event', loop_repeat: 'Pose repeats at the loop', attachment_not_stored: 'Attachment only on this device' }
  function sheetPixels() {
    if (pix !== null) return pix
    if (W * H > 16777216) return (pix = false)
    try {
      const c = document.createElement('canvas'); c.width = W; c.height = H
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, W, H).data, px = new Uint32Array(W * H)
      for (let i = 0; i < W * H; i++) { const al = d[i * 4 + 3]; px[i] = al === 0 ? 0 : ((d[i * 4] << 24) | (d[i * 4 + 1] << 16) | (d[i * 4 + 2] << 8) | al) >>> 0 }
      return (pix = { w: W, h: H, px })
    } catch { return (pix = false) }
  }
  function runChecks() {
    if (!AC || !doc) return null
    const an = initial && initial.frame_w ? { frame_w: initial.frame_w, frame_h: initial.frame_h, frame_ms: initial.frame_ms } : null
    try { report = AC.check(doc, { id: a.id || '', sha256: sha, width: W, height: H, anim: an }, sheetPixels() || null) } catch (e) { report = null; console.warn(e) }
    return report
  }
  function queueChecks() { clearTimeout(checkT); if (!playing) checkT = setTimeout(() => { runChecks(); showChecks() }, 350) }
  // "sequences[1] (jump) frames 3-4" -> [1, [3, 4]]
  const placeOf = where => { const m = /^sequences\[(\d+)\]/.exec(where); if (!m) return null
    const f = /frames? (\d+)(?:\s*[-→]\s*(\d+))?/.exec(where); return [+m[1], f ? [+f[1], ...(f[2] ? [+f[2]] : [])] : []] }
  function finding(x, kind) {
    const box = document.createElement('div'); box.className = 'ck ' + kind
    box.append(Object.assign(document.createElement('b'), { textContent: TITLES[x.code] || x.code.replace(/_/g, ' ') }),
      Object.assign(document.createElement('p'), { textContent: x.message }), Object.assign(document.createElement('small'), { textContent: x.where }))
    const row = document.createElement('div'), at = placeOf(x.where); row.className = 'row'
    if (at && doc.sequences[at[0]]) {
      const show = document.createElement('button'); show.textContent = at[1].length ? 'Show frame ' + at[1][0] : 'Show'
      show.onclick = () => { stop(); seqI = at[0]; index = at[1].length ? at[1][0] - 1 : 0; render() }; row.append(show)
    }
    const key = x.code + '|' + x.where
    if (kind === 'warn') { const b = document.createElement('button'); b.textContent = 'Intended'; b.setAttribute('aria-label', 'Mark as intended: ' + (TITLES[x.code] || x.code))
      b.onclick = () => change('', () => { doc.ackWarnings = [...new Set([...(doc.ackWarnings || []), key])].slice(-500) }); row.append(b) }
    if (kind === 'ok') { const b = document.createElement('button'); b.textContent = 'Not intended'
      b.onclick = () => change('', () => { doc.ackWarnings = (doc.ackWarnings || []).filter(k => k !== key) }); row.append(b) }
    if (row.children.length) box.append(row)
    return box
  }
  function showChecks() {
    const r = report
    if (!r) { $('ck-sum').textContent = AC ? 'Checks could not run on this sheet.' : 'Checks are not loaded on this page.'; $('ck-sum').className = 'warn'; $('ck-list').replaceChildren(); return }
    $('ck-sum').textContent = r.summary; $('ck-sum').className = r.failures.length ? 'bad' : r.warnings.length ? 'warn' : 'ok'
    $('ck-list').replaceChildren(...r.failures.map(x => finding(x, 'bad')), ...r.warnings.map(x => finding(x, 'warn')),
      ...(pix === false ? [Object.assign(document.createElement('p'), { textContent: 'Pixel checks were skipped (sheet too large to read here).' })] : []))
    $('ck-ackbox').hidden = !r.acknowledged.length
    $('ck-acksum').textContent = `Marked as intended (${r.acknowledged.length})`
    $('ck-ack').replaceChildren(...r.acknowledged.map(x => finding(x, 'ok')))
    const tab = root.querySelector('[data-tab="checks"]')
    tab.textContent = r.failures.length ? 'Checks ' + r.failures.length + '!' : r.warnings.length ? 'Checks ' + r.warnings.length : 'Checks ✓'
    // outline frames in the strip that have a finding
    const marks = {}
    for (const [list, k] of [[r.warnings, 'ckwarn'], [r.failures, 'ckbad']]) for (const x of list) {
      const at = placeOf(x.where); if (!at || at[0] !== seqI) continue
      for (const n of at[1]) marks[n - 1] = k
    }
    Array.from($('strip').children).forEach((b, i) => { b.classList.toggle('ckbad', marks[i] === 'ckbad'); b.classList.toggle('ckwarn', marks[i] === 'ckwarn') })
  }

  // ---------- make art (artplan.js = the same code as Sprite Drop's plan_animation_art; nothing here calls an image service) ----------
  const AP = window.SpitzArtPlan || null
  let artProv = 'chatgpt_chat', artArmed = false
  function artAsk() {
    const what = $('art-what').value
    return { what, provider: artProv, character: $('art-char').value, camera: $('art-cam').value, hands: $('art-hands').value,
      poses: $('art-plist').value.split('\n').map(x => ({ name: x })).filter(x => x.name.trim()),
      gear: { name: $('art-gname').value, point: $('art-gpoint').value } }
  }
  function artPlan() {
    if (!AP) return { err: 'Art planning is not loaded on this page.' }
    try { return { req: AP.artRequest(doc, { id: a.id || 'this-device', sha256: sha, width: W, height: H }, artAsk(), { character: cloud.proj?.character || null, animation: cloud.proj?.name || seq().name }) } }
    catch (e) { return { err: e.message || String(e) } }
  }
  let artProjGuessed = false
  async function guessArtProject() {
    if (artProjGuessed) return; artProjGuessed = true
    const t = String(a.task_id || '')
    if (t.includes('/')) { $('art-proj').value ||= t.split('/')[0]; return }
    if (/^[0-9a-f-]{36}$/.test(t) && cloud.sb) try {
      const { data } = await cloud.sb.from('studio_tasks').select('project').eq('id', t).maybeSingle()
      if (data?.project) $('art-proj').value ||= data.project
    } catch {}
  }
  function showArt() {
    if (!AP) { $('art-say').textContent = 'Art planning is not loaded on this page.'; return }
    if (!doc) return
    guessArtProject()
    const what = $('art-what').value
    for (const k of ['redraw', 'poses', 'gear']) $('art-o-' + k).hidden = k !== what
    $('art-hands-l').hidden = what === 'gear'
    const gp = $('art-gpoint'), keep = gp.value || 'held_object'
    gp.replaceChildren(...doc.pointTypes.map(t => new Option(t.label, t.id)))
    gp.value = doc.pointTypes.some(t => t.id === keep) ? keep : doc.pointTypes[0].id
    $('art-provs').replaceChildren(...AP.PROVIDERS.map(p => {
      const lab = document.createElement('label'); lab.className = 'prov'; lab.setAttribute('aria-disabled', String(!p.on))
      const r = Object.assign(document.createElement('input'), { type: 'radio', name: 'art-prov', value: p.id, checked: p.id === artProv, disabled: !p.on })
      r.onchange = () => { artProv = p.id; artArmed = false; showArt() }
      const t = document.createElement('div'), b = document.createElement('b'), c = document.createElement('span'), n = document.createElement('p')
      b.textContent = p.label; c.className = 'cost ' + (p.on ? p.cost : 'off'); c.textContent = p.on ? AP.COST_WORDS[p.cost] : 'Off'; n.textContent = p.note
      t.append(b, c, n); lab.append(r, t); return lab
    }))
    const pl = artPlan()
    $('art-brief').textContent = pl.req ? AP.briefFor(pl.req) : ''
    $('art-say').textContent = pl.err || ''
    const prov = AP.PROVIDERS.find(p => p.id === artProv)
    $('art-send').hidden = !(cloud.sb && a.id && prov?.on)
    $('art-send').textContent = artArmed ? 'Tap again: this costs money' : prov?.cost === 'paid' ? 'Send (paid)…' : 'Send as a task'
  }
  async function artSend() {
    const pl = artPlan(); if (pl.err) { $('art-say').textContent = pl.err; return }
    const route = AP.routeFor(artProv, true), prov = AP.PROVIDERS.find(p => p.id === artProv)
    if (!route.ok) { $('art-say').textContent = route.why; return }
    // same two-tap pattern as the rest of the page (no pop-ups); a paid maker starts working as soon as the task exists
    if (prov.cost === 'paid' && !artArmed) { artArmed = true; showArt(); return }
    artArmed = false
    const project = slug($('art-proj').value).replace(/_/g, '-') || 'art'
    const brief = AP.briefFor(pl.req) + (cloud.proj ? `\n\nAnimation: https://dev.spitzmath.com/approve/?id=${a.id}&studio=1&project=${cloud.proj.id}` : '')
    $('art-send').disabled = true
    try {
      const { data, error } = await cloud.sb.rpc('studio_create_task', { p_request_key: 'art-' + uid() + uid(), p_project: project, p_title: AP.taskTitle(pl.req),
        p_brief: brief.slice(0, 8000), p_turn: route.turn, p_refs: [{ type: 'asset', id: a.id }], p_job_type: 'new', p_spec: null, p_required_refs: [] })
      if (error) throw error
      $('art-send').disabled = false; showArt()
      $('art-say').textContent = `Task made for ${prov.label}${data?.task?.id ? ' (' + data.task.id.slice(0, 8) + ')' : ''}. It is on the Board.`
    } catch (e) { $('art-send').disabled = false; showArt(); $('art-say').textContent = 'Not sent: ' + (e.message || String(e)) }
  }

  // ---------- slicing ----------
  function slice(c, r, draft) {
    if (!valid(c, r)) { say('Use whole rows and columns that divide the image evenly, up to 256 frames.'); return }
    if (doc && !draft && c === doc.cols && r === doc.rows) { say(''); return }
    // same two-tap pattern as Request changes / Reject on the Art page (no browser pop-ups)
    if (doc && !draft && armed !== c + 'x' + r) { armed = c + 'x' + r; say('Changing the grid resets timings, points and sequences. Tap Slice again to continue.'); return }
    armed = null; stop()
    if (doc && !draft) { hist.push(JSON.stringify(doc)); fut = [] }
    doc = draft || newDoc(c, r, durationOK(initial?.frame_ms) ? initial.frame_ms : 100)
    w = doc.frameWidth; h = doc.frameHeight; index = 0; seqI = 0
    $('cols').value = doc.cols; $('rows').value = doc.rows
    let opaque = 0, blank = 0
    if (W * H <= 16777216) for (let i = 0; i < doc.cols * doc.rows; i++) {
      const al = alphaOf(i); let clear = false, ink = false
      for (let k = 0; k < al.length; k++) { clear ||= al[k] === 0; ink ||= al[k] > 0; if (clear && ink) break }
      if (!clear) opaque++; if (!ink) blank++
    }
    say(W * H > 16777216 ? 'Alpha check skipped for this large sheet.' :
      [blank ? blank + ' empty frames' : '', opaque ? opaque + ' frames without fully transparent pixels' : ''].filter(Boolean).join(' · '))
    save(); render()
    doc.attachments.forEach(loadAttImg)
  }

  // ---------- attachment images (kept on this device by SHA-256; the draft only stores the reference) ----------
  const IMG = s => 'spitz.animation.img.' + s
  // an attachment's picture: this device's copy, else (signed in) the Sprite Drop file it names, checked by SHA-256
  function loadAttImg(t) {
    const s = t.sha256
    if (attImgs[s]) return
    let url; try { url = localStorage.getItem(IMG(s)) } catch {}
    if (url) { const im = new Image(); im.onload = () => { attImgs[s] = im; buildAtt(); paint() }; im.src = url; return }
    if (t.assetId && cloud.sb) fetchAssetImg(t.assetId, s).then(im => { if (im) { attImgs[s] = im; buildAtt(); paint() } })
  }
  async function fetchAssetImg(id, want) {
    try {
      const { data: row } = await cloud.sb.from('studio_assets').select('id,path,sha256,mime_type').eq('id', id).maybeSingle()
      if (!row || (want && row.sha256 !== want)) return null
      const dl = await cloud.sb.storage.from('studio-assets').download(row.path)
      if (!dl.data) return null
      const buf = await dl.data.arrayBuffer()
      if (await sha256(buf) !== row.sha256) { say('An attached Sprite Drop file failed its checksum, so it is not shown.'); return null }
      const im = new Image(); im.src = URL.createObjectURL(new Blob([buf], { type: row.mime_type || 'image/png' })); await im.decode()
      return Object.assign(im, { _buf: buf, _row: row })
    } catch { return null }
  }
  // add (or bring back) an attachment for a decoded picture; assetId = the Sprite Drop file it came from, if any
  function addAttImage(im, s, fileName, assetId) {
    attImgs[s] = im
    const existing = doc.attachments.find(t => t.sha256 === s)
    if (existing) {
      if (assetId && !existing.assetId) change('', () => { existing.assetId = assetId })
      attSel = existing.id; buildAtt(); syncAtt(); paint(); say(existing.name + ' is back.'); return
    }
    const name = slug(String(fileName || '').replace(/\.[a-z0-9]+$/i, '')) || 'attachment'
    const pointId = doc.pointTypes.some(t => t.id === 'held_object') ? 'held_object' : doc.pointTypes[0].id
    const fit = Math.min(1, (w * 0.4) / Math.max(im.naturalWidth, im.naturalHeight))
    change('', () => {
      const t = { id: uid(), name, sha256: s, assetId: assetId || null, width: im.naturalWidth, height: im.naturalHeight, point: pointId,
        anchor: { x: Math.floor(im.naturalWidth / 2), y: Math.floor(im.naturalHeight / 2) }, scale: +fit.toFixed(2),
        behind: false, visible: true, leaveOnRelease: true, launch: { vx: 0, vy: 0, g: 0 } }
      doc.attachments.push(t); attSel = t.id
    })
    say(`Attached ${name} to ${pointType(pointId).label}. Place that point on each frame (Points tab).`)
  }
  async function addAttFile(file) {
    try {
      const buf = await file.arrayBuffer()
      if (buf.byteLength > 3 * 1024 * 1024) throw Error('Use an attachment image under 3 MB.')
      const s = await sha256(buf)
      const url = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; fr.readAsDataURL(new Blob([buf], { type: file.type || 'image/png' })) })
      const im = new Image(); im.src = url; await im.decode()
      try { localStorage.setItem(IMG(s), url) } catch { say('This device is out of storage: the image works until you close, so export your JSON.') }
      addAttImage(im, s, file.name, null)
    } catch (e) { say(e.message || String(e)) }
  }

  // ---------- export ----------
  function exported() {
    const d = JSON.parse(JSON.stringify(doc))
    d.exportedAt = new Date().toISOString()
    d.sequences = doc.sequences.map(s => ({
      name: s.name, mode: s.mode, requiredEvents: (s.requiredEvents || []).slice(),
      releaseFrame: posOf(s, s.release) < 0 ? null : posOf(s, s.release),
      loopStartFrame: posOf(s, s.loopStart) < 0 ? null : posOf(s, s.loopStart),
      loopEndFrame: posOf(s, s.loopEnd) < 0 ? null : posOf(s, s.loopEnd),
      durationMs: s.frames.filter(f => !f.excluded).reduce((t, f) => t + f.ms, 0),
      frames: s.frames.map(f => {
        const c = doc.cells[f.cell], pts = {}
        for (const [k, p] of Object.entries(c.points)) pts[k] = { x: p.x + c.offset.x, y: p.y + c.offset.y }
        return { cell: f.cell, ms: f.ms, excluded: f.excluded, events: f.events.slice(), offset: { ...c.offset }, points: pts }
      })
    }))
    d.howToUse = 'Draw cell N from the sheet at (offset.x, offset.y) inside a frameWidth x frameHeight box; sequence frame points are already aligned. Draw a point at its pixel centre (add 0.5). Attachments: put anchor on the point, scaled; after releaseFrame, a leaving attachment flies with launch (px/s, gravity px/s^2) and the game takes over. Mirror x with the sprite.'
    return d
  }

  // ---------- events ----------
  $('size').textContent = W + ' × ' + H + ' px · left to right, then down'
  sources.forEach((p, i) => {
    if (p.match && p.sha !== sha && p.img.naturalWidth === W && p.img.naturalHeight === H) {
      $('source').add(new Option('Source ' + (i + 1) + ' · ' + p.sha.slice(0, 7), String(i))); $('compare').hidden = false
    }
  })
  // tabs
  const tab = name => {
    root.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name))
    root.querySelectorAll('[data-panel]').forEach(p => p.classList.toggle('on', p.dataset.panel === name))
    try { localStorage.setItem('spitz.animation.tab', name) } catch {}
  }
  root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab(b.dataset.tab); if (b.dataset.tab === 'art') showArt() })
  for (const id of ['art-what', 'art-char', 'art-plist', 'art-gname', 'art-gpoint', 'art-cam', 'art-hands']) $(id).addEventListener('input', () => { artArmed = false; showArt() })
  $('art-copy').onclick = async () => { const pl = artPlan(); if (pl.err) { $('art-say').textContent = pl.err; return }
    try { await navigator.clipboard.writeText(AP.briefFor(pl.req)); $('art-say').textContent = 'Brief copied.' } catch { $('art-say').textContent = 'Copy is blocked here: open Brief below and copy it by hand.' } }
  $('art-send').onclick = artSend
  let lastTab = 'frame'; try { lastTab = localStorage.getItem('spitz.animation.tab') || 'frame' } catch {}
  tab(root.querySelector(`[data-tab="${lastTab}"]`) ? lastTab : 'frame'); if (lastTab === 'art') setTimeout(showArt)

  $('slice').onclick = () => slice(+$('cols').value, +$('rows').value)
  $('prev').onclick = () => go(index - 1); $('next').onclick = () => go(index + 1)
  $('toggle').onclick = () => playing ? stop() : play()
  $('undo').onclick = undo; $('redo').onclick = redo
  for (const id of ['source', 'guides', 'onion', 'onext', 'oalpha']) $(id).oninput = () => paint()
  $('anchor').onchange = () => { sync(); paint() }
  $('bg').onchange = () => { $('stage').className = $('bg').value }
  $('tap').onchange = () => cv.classList.toggle('pan', $('tap').value === 'pan')
  $('ms').onfocus = stop
  const timing = all => {
    const ms = +$('ms').value
    if (!durationOK(ms)) { say('Enter 10–60000 whole milliseconds.'); sync(); return }
    change(all ? '' : 'ms', () => { (all ? seq().frames : [cur()]).forEach(f => f.ms = ms) })
  }
  $('ms').onchange = () => timing(false); $('all').onclick = () => timing(true)

  // timeline edits
  const move = (from, to) => change('', () => {
    const fr = seq().frames, [f] = fr.splice(from, 1); fr.splice(to, 0, f); index = to
  })
  $('mleft').onclick = () => index > 0 && move(index, index - 1)
  $('mright').onclick = () => index < seq().frames.length - 1 && move(index, index + 1)
  $('dup').onclick = () => {
    if (seq().frames.length >= MAX_SEQ_FRAMES) return say('A sequence holds up to ' + MAX_SEQ_FRAMES + ' frames.')
    change('', () => { const f = cur(); seq().frames.splice(index + 1, 0, { ...f, id: uid(), events: f.events.slice() }); index++ })
  }
  $('excl').onclick = () => {
    const f = cur()
    if (!f.excluded && active(seq()).length === 1) return say('Keep at least one frame playing.')
    change('', () => { f.excluded = !f.excluded })
  }
  const marker = k => change('', () => { const s = seq(), f = cur(); s[k] = s[k] === f.id ? null : f.id })
  $('release').onclick = () => marker('release'); $('lstart').onclick = () => marker('loopStart'); $('lend').onclick = () => marker('loopEnd')
  $('evpick').onchange = () => { $('evname').hidden = $('evpick').value !== '*'; if (!$('evname').hidden) $('evname').focus() }
  $('evadd').onclick = () => {
    const name = $('evpick').value === '*' ? slug($('evname').value) : $('evpick').value
    if (!/^[a-z][a-z0-9_]*$/.test(name)) return say('Event names use letters, numbers and _ and start with a letter.')
    if (cur().events.includes(name)) return say(name + ' is already on this frame.')
    if (cur().events.length >= 12) return say('Up to 12 events on one frame.')
    $('evname').value = ''; change('', () => cur().events.push(name))
  }

  // sequences
  $('seq').onchange = () => { stop(); seqI = +$('seq').value; index = 0; render() }
  $('mode').onchange = () => change('', () => { seq().mode = $('mode').value })
  $('seqmenu').onclick = () => {
    const open = $('seqform').hidden
    $('seqform').hidden = !open; $('seqmenu').setAttribute('aria-expanded', open)
    if (open) { $('seqname').value = seq().name; $('seqfrom').value = 1; $('seqto').value = doc.cols * doc.rows; $('seqreq').value = (seq().requiredEvents || []).join(', ') }
  }
  const nameOK = (n, except) => {
    if (!n) { say('Give the sequence a name (letters, numbers, _).'); return false }
    if (doc.sequences.some((s, i) => s.name === n && i !== except)) { say('There is already a sequence called ' + n + '.'); return false }
    return true
  }
  $('seqreqset').onclick = () => {
    const list = [...new Set($('seqreq').value.split(/[,;\n]+/).map(slug).filter(Boolean))].slice(0, 20)
    change('', () => { seq().requiredEvents = list }); $('seqreq').value = list.join(', ')
    say(list.length ? `${seq().name} needs: ${list.join(', ')}.` : `${seq().name} needs no particular events.`)
  }
  $('seqrename').onclick = () => { const n = slug($('seqname').value); if (nameOK(n, seqI)) change('', () => { seq().name = n }) }
  $('seqnew').onclick = () => {
    const total = doc.cols * doc.rows, a0 = +$('seqfrom').value, b0 = +$('seqto').value
    if (![a0, b0].every(v => Number.isInteger(v) && v >= 1 && v <= total)) return say(`Frames go from 1 to ${total}.`)
    let n = slug($('seqname').value); if (!n || n === seq().name) n = 'sequence_' + (doc.sequences.length + 1)
    if (!nameOK(n)) return
    if (doc.sequences.length >= 32) return say('Up to 32 sequences per sheet.')
    const step = b0 >= a0 ? 1 : -1, cells = []
    for (let c = a0; c !== b0 + step; c += step) cells.push(c - 1)
    change('', () => {
      doc.sequences.push({ id: uid(), name: n, mode: 'loop', loopStart: null, loopEnd: null, release: null,
        frames: cells.map(c => ({ id: uid(), cell: c, ms: seq().frames.find(f => f.cell === c)?.ms || 100, excluded: false, events: [] })) })
      seqI = doc.sequences.length - 1; index = 0
    })
    say(`Made ${n} with ${cells.length} frames.`)
  }
  $('seqcopy').onclick = () => {
    let n = slug($('seqname').value); if (!n || n === seq().name) n = seq().name + '_copy'
    if (!nameOK(n)) return
    change('', () => {
      const s = JSON.parse(JSON.stringify(seq())), map = {}
      s.frames.forEach(f => { const id = uid(); map[f.id] = id; f.id = id })
      for (const k of ['release', 'loopStart', 'loopEnd']) s[k] = s[k] && map[s[k]]
      s.id = uid(); s.name = n; doc.sequences.push(s); seqI = doc.sequences.length - 1; index = 0
    })
  }
  let delArmed = false
  $('seqdel').onclick = () => {
    if (doc.sequences.length === 1) return say('A sheet keeps at least one sequence.')
    if (!delArmed) { delArmed = true; say(`Tap Delete again to remove ${seq().name}. Undo brings it back.`); return }
    delArmed = false; change('', () => { doc.sequences.splice(seqI, 1); seqI = 0; index = 0 })
  }

  // points
  const placePoint = (wx, wy) => {
    const c = cellOf(cur()), id = $('anchor').value
    const x = Math.floor(wx) - c.offset.x, y = Math.floor(wy) - c.offset.y
    change('place:' + id + ':' + index, () => { c.points[id] = { x: Math.max(0, Math.min(w - 1, x)), y: Math.max(0, Math.min(h - 1, y)) } })
  }
  $('clear').onclick = () => change('', () => { delete cellOf(cur()).points[$('anchor').value] })
  $('copyprev').onclick = () => {
    if (index === 0) return say('This is the first frame.')
    const id = $('anchor').value, p = aligned(seq().frames[index - 1], id)
    if (!p) return say('The previous frame has no ' + pointType(id).label + '.')
    const c = cellOf(cur())
    change('', () => { c.points[id] = { x: Math.max(0, Math.min(w - 1, p.x - c.offset.x)), y: Math.max(0, Math.min(h - 1, p.y - c.offset.y)) } })
  }
  $('feet').onclick = () => {
    let set = 0, skipped = 0
    const plan = doc.cells.map((c, i) => {
      const ft = feet(i); if (!ft || !ft.reliable) { skipped++; return null }
      const mid = p => Math.round((p[0] + p[1]) / 2), [l, r] = ft.patches.length === 2 ? ft.patches : [ft.patches[0], ft.patches[0]]
      return { left: { x: mid(l), y: ft.y }, right: { x: mid(r), y: ft.y } }
    })
    change('', () => plan.forEach((p, i) => {
      if (!p) return
      const pts = doc.cells[i].points
      if (!pts.left_foot && pointType('left_foot')) { pts.left_foot = p.left; set++ }
      if (!pts.right_foot && pointType('right_foot')) { pts.right_foot = p.right; set++ }
    }))
    say(`Feet found on ${plan.filter(Boolean).length} of ${plan.length} cells (${set} points set, existing points kept). ` +
      (skipped ? `${skipped} cells skipped: no clear contact patch, or the art touches the bottom edge. ` : '') + 'Left and right are as seen on screen.')
  }
  $('ptadd').onclick = () => {
    const label = $('ptname').value.trim().slice(0, 30), id = slug(label)
    if (!id) return say('Name the point, e.g. helmet or cape_top.')
    if (doc.pointTypes.some(t => t.id === id)) return say('There is already a point called ' + id + '.')
    if (doc.pointTypes.length >= 24) return say('Up to 24 point types.')
    $('ptname').value = ''
    change('', () => doc.pointTypes.push({ id, label, color: CUSTOM_COLORS[doc.pointTypes.length % CUSTOM_COLORS.length], custom: true }))
    $('anchor').value = id; sync(); paint()
  }
  $('ptdel').onclick = () => {
    const id = $('anchor').value
    if (doc.attachments.some(t => t.point === id)) return say('An attachment follows this point. Move it to another point first.')
    change('', () => { doc.pointTypes = doc.pointTypes.filter(t => t.id !== id); doc.cells.forEach(c => delete c.points[id]) })
  }

  // alignment
  const intIn = id => { const v = $(id).value; return v === '' ? null : Math.round(+v) }
  $('ground').onchange = () => change('ground', () => { const v = intIn('ground'); doc.groundY = v === null ? null : Math.max(-h, Math.min(2 * h, v)) })
  const pivotIn = () => change('pivot', () => { const x = intIn('pvx'), y = intIn('pvy'); doc.pivot = x === null || y === null ? null : { x, y } })
  $('pvx').onchange = pivotIn; $('pvy').onchange = pivotIn
  $('pvclear').onclick = () => change('', () => { doc.pivot = null })
  const offsetIn = () => change('offset:' + index, () => { const c = cellOf(cur()); c.offset = { x: Math.max(-w, Math.min(w, intIn('ox') ?? 0)), y: Math.max(-h, Math.min(h, intIn('oy') ?? 0)) } })
  $('ox').onchange = offsetIn; $('oy').onchange = offsetIn
  root.querySelectorAll('[data-nudge]').forEach(b => b.onclick = () => {
    const [dx, dy] = b.dataset.nudge.split(',').map(Number)
    change('offset:' + index, () => { const o = cellOf(cur()).offset; o.x = Math.max(-w, Math.min(w, o.x + dx)); o.y = Math.max(-h, Math.min(h, o.y + dy)) })
  })
  const snap = cells => {
    if (doc.groundY === null) return say('Set the ground line first (Ground Y, or Tap on preview: Sets the ground line).')
    let moved = 0, skipped = 0
    const plan = cells.map(i => { const ft = feet(i); if (!ft) { skipped++; return null } return doc.groundY - ft.y })
    change('', () => cells.forEach((i, k) => { if (plan[k] === null) return; if (doc.cells[i].offset.y !== plan[k]) moved++; doc.cells[i].offset.y = plan[k] }))
    say(`${moved} frame${moved === 1 ? '' : 's'} moved so the lowest pixel sits on the ground line` + (skipped ? `, ${skipped} empty skipped` : '') + '. Jump frames should stay in the air: undo or reset their Y if needed.')
  }
  $('snap').onclick = () => snap([cur().cell])
  $('snapall').onclick = () => snap([...new Set(seq().frames.map(f => f.cell))])

  // attachments
  $('attfile').onchange = e => { const f = e.target.files[0]; if (f) addAttFile(f); e.target.value = '' }
  const editAtt = (label, fn) => { const t = doc.attachments.find(x => x.id === attSel); if (t) change(label, () => fn(t)) }
  $('attpoint').onchange = () => editAtt('', t => { t.point = $('attpoint').value })
  $('attshow').onchange = () => editAtt('', t => { t.visible = $('attshow').checked })
  $('attbehind').onchange = () => editAtt('', t => { t.behind = $('attbehind').checked })
  $('attleave').onchange = () => editAtt('', t => { t.leaveOnRelease = $('attleave').checked })
  const num = (id, lo, hi, d) => { const v = +$(id).value; return Number.isFinite(v) && $(id).value !== '' ? Math.max(lo, Math.min(hi, v)) : d }
  $('attax').onchange = $('attay').onchange = () => editAtt('grip', t => { t.anchor = { x: Math.round(num('attax', -t.width, 2 * t.width, t.anchor.x)), y: Math.round(num('attay', -t.height, 2 * t.height, t.anchor.y)) } })
  $('attscale').onchange = () => editAtt('scale', t => { t.scale = +num('attscale', 0.05, 8, t.scale).toFixed(3) })
  $('attvx').onchange = $('attvy').onchange = $('attg').onchange = () => editAtt('launch', t => {
    t.launch = { vx: Math.round(num('attvx', -100000, 100000, t.launch.vx)), vy: Math.round(num('attvy', -100000, 100000, t.launch.vy)), g: Math.round(num('attg', -100000, 100000, t.launch.g)) }
  })
  $('attauto').onclick = () => {
    const t = doc.attachments.find(x => x.id === attSel), s = seq(), rel = posOf(s, s.release)
    if (!t) return
    if (rel < 1) return say('Mark a release frame (Frame tab) after at least one other frame first.')
    const p1 = aligned(s.frames[rel], t.point), p0 = aligned(s.frames[rel - 1], t.point)
    if (!p0 || !p1) return say(`Place ${pointType(t.point)?.label} on frames ${rel} and ${rel + 1} first.`)
    const sec = s.frames[rel - 1].ms / 1000
    editAtt('', t => { t.launch = { vx: Math.round((p1.x - p0.x) / sec), vy: Math.round((p1.y - p0.y) / sec), g: t.launch.g || Math.round(h * 6) } })
    say('Launch speed copied from the point\'s last move before release. Tune it, then play the sequence.')
  }
  $('attdel').onclick = () => { const id = attSel; attSel = null; change('', () => { doc.attachments = doc.attachments.filter(t => t.id !== id) }) }

  // import / export
  $('import').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return
    try {
      const d = JSON.parse(await f.text())
      if (!d || d.version !== 2 || !Array.isArray(d.cells)) throw Error('That file is not an Animation Studio draft.')
      if (d.sha256 !== sha) throw Error('That draft belongs to a different sheet (SHA-256 does not match).')
      const next = normalize(d)
      if (!next) throw Error('That draft has values this editor can\'t use.')
      change('', () => { doc = next; seqI = 0; index = 0 })
      next.attachments.forEach(loadAttImg)
      say('Draft imported. Undo puts the old one back.')
    } catch (err) { say(err.message || String(err)) }
  }
  $('copy').onclick = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(exported(), null, 2)); $('save').textContent = 'JSON copied' }
    catch { $('save').textContent = 'Copy blocked here · use Export' }
  }
  $('export').onclick = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(exported(), null, 2)], { type: 'application/json' }))
    link.download = 'animation-' + sha.slice(0, 12) + '.json'; link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
  }

  // stage: tap/drag places, pinch or Pan only zooms and pans, wheel zooms
  const ptrs = new Map(); let gesture = null
  const placeBy = e => {
    const p = toWorld(e.clientX, e.clientY), t = $('tap').value
    if (t === 'point') placePoint(p.x, p.y)
    else if (t === 'ground') change('ground', () => { doc.groundY = Math.floor(p.y) })
    else if (t === 'pivot') change('pivot', () => { doc.pivot = { x: Math.floor(p.x), y: Math.floor(p.y) } })
  }
  cv.onpointerdown = e => {
    stop(); cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (ptrs.size === 1) {
      const panning = $('tap').value === 'pan' || e.button === 1 || e.shiftKey
      gesture = { kind: panning ? 'pan' : 'place', x: e.clientX, y: e.clientY, px: view.px, py: view.py, before: JSON.stringify(doc), hist: hist.length }
      if (!panning) placeBy(e)
    } else if (ptrs.size === 2) {
      // second finger: undo the placement the first finger made, then pinch
      if (gesture?.kind === 'place' && gesture.before !== JSON.stringify(doc)) { doc = JSON.parse(gesture.before); hist.length = gesture.hist; lastLabel = ''; save(); render() }
      const [p1, p2] = [...ptrs.values()]
      gesture = { kind: 'pinch', d: Math.hypot(p1.x - p2.x, p1.y - p2.y), zoom: view.zoom, mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2, px: view.px, py: view.py }
    }
  }
  cv.onpointermove = e => {
    if (!ptrs.has(e.pointerId)) return
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (!gesture) return
    if (gesture.kind === 'place') placeBy(e)
    else if (gesture.kind === 'pan') { view.px = gesture.px + e.clientX - gesture.x; view.py = gesture.py + e.clientY - gesture.y; paint() }
    else if (gesture.kind === 'pinch' && ptrs.size >= 2) {
      const [p1, p2] = [...ptrs.values()], d = Math.hypot(p1.x - p2.x, p1.y - p2.y), mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2
      view.px = gesture.px + mx - gesture.mx; view.py = gesture.py + my - gesture.my
      zoomAt(gesture.zoom * d / Math.max(1, gesture.d), mx, my)
    }
  }
  cv.onpointerup = cv.onpointercancel = e => { ptrs.delete(e.pointerId); if (!ptrs.size) gesture = null; else if (gesture?.kind === 'pinch') gesture = null }
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(view.zoom * Math.exp(-e.deltaY / 400), e.clientX, e.clientY) }, { passive: false })
  const stageMid = () => { const r = cv.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }
  $('zin').onclick = () => zoomAt(view.zoom * 1.5, ...stageMid())
  $('zout').onclick = () => zoomAt(view.zoom / 1.5, ...stageMid())
  $('zfit').onclick = () => { view.zoom = 1; view.px = view.py = 0; paint() }

  // strip: tap selects; drag reorders (mouse: drag; touch: hold ~0.3 s, then drag)
  const strip = $('strip'); let drag = null, eatClick = false
  const dropAt = x => { const bs = [...strip.children]; for (let i = 0; i < bs.length; i++) { const r = bs[i].getBoundingClientRect(); if (x < r.left + r.width / 2) return i } return bs.length }
  const marks = t => [...strip.children].forEach((b, i) => { b.classList.toggle('drop-before', t === i && t !== drag.i && t !== drag.i + 1); b.classList.toggle('drop-after', t === strip.children.length && i === t - 1 && drag.i !== t - 1) })
  const clearMarks = () => [...strip.children].forEach(b => b.classList.remove('drop-before', 'drop-after', 'lift'))
  strip.addEventListener('pointerdown', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return
    drag = { i: +b.dataset.i, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, touch: e.pointerType !== 'mouse', b, to: null }
    if (drag.touch) drag.t = setTimeout(() => { if (drag) { stop(); drag.on = true; b.classList.add('lift'); navigator.vibrate?.(10) } }, 320)
  })
  strip.addEventListener('touchmove', e => { if (drag?.on) e.preventDefault() }, { passive: false })
  strip.addEventListener('contextmenu', e => { if (drag) e.preventDefault() })
  strip.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return
    if (!drag.on) {
      const moved = Math.hypot(e.clientX - drag.x, e.clientY - drag.y)
      if (drag.touch) { if (moved > 8) { clearTimeout(drag.t); drag = null } return }
      if (moved < 6) return
      stop(); drag.on = true; drag.b.classList.add('lift'); strip.setPointerCapture(e.pointerId)
    }
    drag.to = dropAt(e.clientX); marks(drag.to)
    const r = strip.getBoundingClientRect()
    if (e.clientX < r.left + 30) strip.scrollLeft -= 12; else if (e.clientX > r.right - 30) strip.scrollLeft += 12
  })
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return
    clearTimeout(drag.t)
    if (drag.on) {
      eatClick = true; clearMarks()
      const from = drag.i, to = drag.to === null ? from : (drag.to > from ? drag.to - 1 : drag.to)
      if (to !== from && e.type === 'pointerup') move(from, to)
    }
    drag = null
  }
  strip.addEventListener('pointerup', endDrag); strip.addEventListener('pointercancel', endDrag)
  strip.addEventListener('click', e => {
    const b = e.target.closest('button[data-i]'); if (!b) return
    if (eatClick) { eatClick = false; return }
    go(+b.dataset.i)
  })

  $('close').onclick = () => dlg.close()
  dlg.onkeydown = e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return }
    if (e.target.matches('input,select,textarea')) return
    if (e.target.matches('button') && e.key === ' ') return
    if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault()
      if (e.key === ' ') $('toggle').click(); else go(index + (e.key === 'ArrowRight' ? 1 : -1))
    }
  }


  // ---------- cloud (spitz.dev): projects, autosave, versions, review ----------
  // Only on the Art page, signed in, for a Sprite Drop file. The database does the checks that matter
  // (owner, exact sheet SHA-256, permanent revisions, decisions only from Kody's own sign-in).
  const WHO = { spitz: 'you', chatgpt_chat: 'ChatGPT', openai_worker: 'ChatGPT worker', claude: 'Claude', claude_thread: 'Claude' }
  const STATUS = { draft: 'Draft', in_review: 'Waiting for your review', approved: 'Approved', changes: 'Changes asked', rejected: 'Rejected' }
  const ago = t => { const x = (Date.now() - new Date(t)) / 1000; return x < 60 ? 'just now' : x < 3600 ? Math.floor(x / 60) + ' min ago' : x < 86400 ? Math.floor(x / 3600) + ' h ago' : new Date(t).toLocaleDateString() }
  async function rpc(fn, args) {
    const { data, error } = await cloud.sb.rpc(fn, args)
    if (error) throw new Error(error.message || String(error))
    return data
  }
  function queueAutosave() {
    clearTimeout(cloud.timer)
    if (cloud.conflict) { $('save').textContent = 'Not saved: changed elsewhere'; return }
    $('save').textContent = 'Saving…'
    cloud.timer = setTimeout(autosave, 1200)
  }
  async function autosave() {
    if (!cloud.proj || cloud.conflict) return
    if (cloud.busy) { cloud.timer = setTimeout(autosave, 600); return }
    cloud.busy = true
    try {
      const r = await rpc('studio_anim_autosave', { p_project_id: cloud.proj.id, p_doc: doc, p_draft_version: cloud.dv, p_as: null })
      if (r.conflict) { cloud.conflict = true; $('save').textContent = 'Not saved: changed elsewhere'; syncCloud(); say(`Someone else (${WHO[r.draft_by] || r.draft_by}) saved this animation since you opened it. Tap Load the newest (Saves tab); your edits stay on this device until then.`) }
      else { cloud.dv = r.draft_version; $('save').textContent = 'Saved to spitz.dev' }
    } catch (e) { $('save').textContent = 'Offline · saved on this device'; cloud.dirty = true }
    cloud.busy = false
  }
  async function listProjects() {
    const { data, error } = await cloud.sb.from('studio_anim_projects').select('id,character,name,status,head_rev,approved_rev,draft_version,updated_at,review_note,review_by')
      .eq('asset_id', a.id).order('updated_at', { ascending: false })
    if (error) { cloud.missing = true; return [] }
    return data || []
  }
  async function openProject(id) {
    stop()
    const { data: p, error } = await cloud.sb.from('studio_anim_projects').select('*').eq('id', id).maybeSingle()
    if (error || !p) { say('Could not open that animation.'); return }
    if (p.source_sha256 !== sha) { say('That animation belongs to a different file.'); return }
    let raw = p.draft
    const head = await cloud.sb.from('studio_anim_revisions').select('rev,doc,doc_sha256').eq('project_id', p.id).eq('rev', p.head_rev).maybeSingle()
    cloud.headSha = head.data?.doc_sha256 || null
    if (!raw) raw = head.data?.doc
    const d = normalize(raw)
    if (!d) { say('The saved animation could not be read by this editor. Its history is safe; try restoring an earlier revision.'); cloud.proj = p; cloud.dv = p.draft_version; await syncCloud(); return }
    cloud.loading = true
    cloud.proj = p; cloud.dv = p.draft_version; cloud.conflict = false; cloud.dirty = !!p.draft
    clearTimeout(cloud.timer)
    hist = []; fut = []; lastLabel = ''
    if (d.cols !== doc?.cols || d.rows !== doc?.rows) { $('cols').value = d.cols; $('rows').value = d.rows }
    doc = d; seqI = 0; index = 0; clamp()
    try { localStorage.setItem(KEY, JSON.stringify(doc)) } catch {}
    render(); doc.attachments.forEach(loadAttImg)
    cloud.loading = false
    $('save').textContent = 'Opened from spitz.dev'
    await syncCloud()
  }
  async function syncCloud() {
    if (!cloud.sb) return
    $('cl-off').hidden = true; $('cl-on').hidden = false
    if (cloud.missing) { $('cl-on').innerHTML = '<p>Saving to spitz.dev is not switched on yet (the database update hasn\'t been applied). Everything still saves on this device.</p>'; return }
    const list = cloud.projects = await listProjects()
    if (cloud.proj) { const fresh = list.find(x => x.id === cloud.proj.id); if (fresh) Object.assign(cloud.proj, fresh) }
    $('cl-proj').replaceChildren(...list.map(x => new Option(`${x.character} · ${x.name}`, x.id)), new Option('＋ New animation…', '*'))
    $('cl-proj').value = cloud.proj ? cloud.proj.id : '*'
    $('cl-new').hidden = !!cloud.proj; $('cl-cur').hidden = !cloud.proj
    if (!cloud.proj) { if (!$('cl-char').value) $('cl-char').value = slug((a.original_name || '').replace(/\.[a-z0-9]+$/i, '').split(/[_ -]/)[0]) || ''; return }
    const p = cloud.proj
    $('cl-status').innerHTML = ''
    $('cl-status').append(`${p.character} · ${p.name} · revision ${p.head_rev}`, Object.assign(document.createElement('span'), { className: 'badge ' + p.status, textContent: STATUS[p.status] || p.status }),
      p.approved_rev && p.approved_rev !== p.head_rev ? ` · revision ${p.approved_rev} approved` : '',
      cloud.dirty ? ' · unsaved edits since this revision' : '', p.status === 'in_review' && p.review_note ? ` · "${p.review_note}"` : '')
    $('cl-reload').hidden = !cloud.conflict
    // a decision is only offered when what is on screen IS the stored newest revision
    const showDecide = p.status === 'in_review' && !cloud.dirty && !cloud.conflict
    $('cl-decide').hidden = !showDecide
    if (showDecide) $('cl-dwhat').textContent = `Revision ${p.head_rev} · checksum ${String(cloud.headSha).slice(0, 12)}. Only your own spitz.dev sign-in can decide. Approving it never approves the artwork.`
    else if (p.status === 'in_review' && cloud.dirty) $('cl-dwhat').textContent = ''
    const [revs, aps] = await Promise.all([
      cloud.sb.from('studio_anim_revisions').select('rev,doc_sha256,summary,by_agent,at,restored_from').eq('project_id', p.id).order('rev', { ascending: false }).limit(50),
      cloud.sb.from('studio_anim_approvals').select('rev,verdict,note,at').eq('project_id', p.id).order('id', { ascending: false })])
    const verdicts = {}; for (const x of aps.data || []) (verdicts[x.rev] ||= []).push(x)
    $('cl-hist').replaceChildren(...(revs.data || []).map(r => {
      const box = document.createElement('div'); box.className = 'h' + (r.rev === p.head_rev ? ' head' : '')
      const line = document.createElement('p'); line.textContent = `r${r.rev} · ${WHO[r.by_agent] || r.by_agent} · ${ago(r.at)}` + (r.summary ? ` · ${r.summary}` : '')
      for (const v of verdicts[r.rev] || []) line.append(Object.assign(document.createElement('span'), { className: 'badge ' + v.verdict, textContent: v.verdict + (v.note ? ': ' + v.note : '') }))
      const row = document.createElement('div'); row.className = 'row'
      const cmp = Object.assign(document.createElement('button'), { textContent: 'Compare' }); cmp.onclick = () => compareRev(r.rev)
      row.append(cmp)
      if (r.rev !== p.head_rev) { const rs = Object.assign(document.createElement('button'), { textContent: 'Restore' }); rs.onclick = () => restoreRev(r.rev, rs); row.append(rs) }
      box.append(line, row); return box
    }))
  }
  // what changed between a stored revision and what is on screen, in plain words
  function diffDocs(x, y) {
    const out = [], seqs = s => Object.fromEntries(s.sequences.map(q => [q.name, q]))
    if (x.cols !== y.cols || x.rows !== y.rows) out.push(`grid ${x.cols}×${x.rows} → ${y.cols}×${y.rows}`)
    const A = seqs(x), B = seqs(y)
    for (const n in A) if (!B[n]) out.push(`sequence ${n} removed`)
    for (const n in B) {
      if (!A[n]) { out.push(`sequence ${n} added (${B[n].frames.length} frames)`); continue }
      const fa = A[n].frames, fb = B[n].frames, bits = []
      if (fa.length !== fb.length) bits.push(`${fa.length} → ${fb.length} frames`)
      if (fa.map(f => f.cell).join() !== fb.map(f => f.cell).join() && fa.length === fb.length) bits.push('frame order')
      const ms = fb.filter((f, i) => fa[i] && fa[i].ms !== f.ms).length; if (ms) bits.push(`${ms} timings`)
      const ev = fb.filter((f, i) => fa[i] && fa[i].events.join() !== f.events.join()).length; if (ev) bits.push(`${ev} frames' events`)
      const ex = fb.filter((f, i) => fa[i] && fa[i].excluded !== f.excluded).length; if (ex) bits.push(`${ex} excluded`)
      const pos = (q, id) => q.frames.findIndex(f => f.id === id)
      if (pos(A[n], A[n].release) !== pos(B[n], B[n].release)) bits.push('release frame')
      if (A[n].mode !== B[n].mode) bits.push(`playback ${A[n].mode} → ${B[n].mode}`)
      if (bits.length) out.push(`${n}: ${bits.join(', ')}`)
    }
    if (x.cols === y.cols && x.rows === y.rows) {
      let pts = 0, offs = 0
      y.cells.forEach((c, i) => { const o = x.cells[i]; if (JSON.stringify(o.points) !== JSON.stringify(c.points)) pts++; if (o.offset.x !== c.offset.x || o.offset.y !== c.offset.y) offs++ })
      if (pts) out.push(`points changed on ${pts} cells`); if (offs) out.push(`offsets changed on ${offs} cells`)
    }
    if (x.groundY !== y.groundY) out.push('ground line'); if (JSON.stringify(x.pivot) !== JSON.stringify(y.pivot)) out.push('pivot')
    const at = d => d.attachments.map(t => `${t.name}@${t.point}:${t.scale}:${t.anchor.x},${t.anchor.y}:${t.leaveOnRelease}:${t.launch.vx},${t.launch.vy},${t.launch.g}`).sort().join('|')
    if (at(x) !== at(y)) out.push('attachments')
    if (x.pointTypes.map(t => t.id).join() !== y.pointTypes.map(t => t.id).join()) out.push('point list')
    return out
  }
  async function compareRev(rev) {
    const { data } = await cloud.sb.from('studio_anim_revisions').select('doc').eq('project_id', cloud.proj.id).eq('rev', rev).maybeSingle()
    const old = normalize(data?.doc)
    if (!old) return say(`Revision ${rev} could not be read.`)
    const d = diffDocs(old, doc)
    say(d.length ? `On screen vs revision ${rev}: ${d.join(' · ')}.` : `On screen is the same as revision ${rev}.`)
  }
  let restoreArmed = null
  async function restoreRev(rev, btn) {
    if (restoreArmed !== rev) { restoreArmed = rev; btn.textContent = 'Tap again to restore'; return }
    restoreArmed = null
    try {
      clearTimeout(cloud.timer)
      const r = await rpc('studio_anim_restore', { p_project_id: cloud.proj.id, p_rev: rev, p_base_rev: cloud.proj.head_rev, p_as: null })
      if (r.conflict) return say('Someone saved a newer revision first. Load the newest and try again.')
      say(`Revision ${rev} restored as revision ${r.rev}. Nothing was deleted.`)
      await openProject(cloud.proj.id)
    } catch (e) { say(e.message) }
  }
  async function commitNow(summary) {
    clearTimeout(cloud.timer)
    const r = await rpc('studio_anim_commit', { p_project_id: cloud.proj.id, p_doc: doc, p_base_rev: cloud.proj.head_rev, p_summary: summary || null, p_as: null })
    if (r.conflict) { cloud.conflict = true; await syncCloud(); throw new Error('Someone saved a newer revision first. Load the newest, then save again.') }
    cloud.dv = r.draft_version; cloud.dirty = false; cloud.headSha = r.doc_sha256; cloud.proj.head_rev = r.rev
    return r
  }
  if (cloud.sb) {
    $('attdrop').hidden = false
    $('cl-proj').onchange = async () => {
      const v = $('cl-proj').value
      if (v === '*') { cloud.proj = null; await syncCloud(); return }
      await openProject(v)
    }
    $('cl-create').onclick = async () => {
      const character = slug($('cl-char').value), name = slug($('cl-name').value)
      if (!character || !name) return say('Give it a character (hoop_bud) and an animation name (jump_shot).')
      try {
        const r = await rpc('studio_anim_create', { p_asset_id: a.id, p_character: character, p_name: name, p_doc: doc, p_summary: 'First version', p_as: null })
        say(`Saved to spitz.dev as ${character} · ${name}, revision 1.`)
        await openProject(r.project_id)
      } catch (e) { say(e.message) }
    }
    $('cl-commit').onclick = async () => {
      try { const r = await commitNow($('cl-sum').value.trim()); $('cl-sum').value = ''; say(r.unchanged ? `No changes since revision ${r.rev}.` : `Saved revision ${r.rev}.`); await syncCloud() }
      catch (e) { say(e.message) }
    }
    $('cl-review').onclick = async () => {
      const r = runChecks(); showChecks()
      if (r && r.failures.length) { say(`Fix ${r.failures.length} failure${r.failures.length > 1 ? 's' : ''} first (Checks tab). Warnings are fine to send.`); tab('checks'); return }
      try {
        if (cloud.dirty || !cloud.proj.head_rev) await commitNow('Sent for review')
        await rpc('studio_anim_request_review', { p_project_id: cloud.proj.id, p_rev: cloud.proj.head_rev, p_note: $('cl-rnote').value.trim() || null, p_as: null })
        $('cl-rnote').value = ''; say(`Revision ${cloud.proj.head_rev} sent for review.`); await syncCloud()
      } catch (e) { say(e.message) }
    }
    $('cl-reload').onclick = () => openProject(cloud.proj.id)
    let pending = null, deciding = false
    root.querySelectorAll('#cl-decide [data-v]').forEach(b => b.onclick = async () => {
      const v = b.dataset.v, note = $('cl-note').value.trim()
      if (deciding) return
      if (v !== 'approved' && pending !== v) { pending = v; $('cl-said').textContent = `Tap ${v === 'changes' ? 'Changes' : 'Reject'} again to send.`; if (v === 'changes') $('cl-note').focus(); return }
      if (v === 'changes' && note.length < 2) { $('cl-said').textContent = 'Say what to change.'; return }
      pending = null; deciding = true; $('cl-said').textContent = 'Saving…'
      try {
        const r = await rpc('studio_anim_decide', { p_project_id: cloud.proj.id, p_rev: cloud.proj.head_rev, p_doc_sha256: cloud.headSha, p_verdict: v,
          p_note: note || null, p_method: 'spitz_dev_page', p_device: opts.device || null })
        $('cl-note').value = ''; $('cl-said').textContent = ''
        say(v === 'approved' ? `Approved revision ${r.rev}.` : v === 'changes' ? `Changes asked on revision ${r.rev}.` : `Revision ${r.rev} rejected.`)
        await syncCloud()
      } catch (e) { $('cl-said').textContent = e.message }
      deciding = false
    })
    // pick an attachment picture from Sprite Drop (checked by SHA-256 before use)
    $('attdrop').onclick = async () => {
      const box = $('cl-pick')
      if (!box.hidden) { box.hidden = true; return }
      box.hidden = false; box.textContent = 'Loading…'
      const { data, error } = await cloud.sb.from('studio_assets').select('id,original_name,file_name,width,height,status,path,sha256')
        .in('status', ['approved', 'ready', 'held']).neq('id', a.id).order('created_at', { ascending: false }).limit(40)
      if (error) { box.textContent = error.message; return }
      const urls = {}
      if (data.length) { const su = await cloud.sb.storage.from('studio-assets').createSignedUrls(data.map(x => x.path), 600); (su.data || []).forEach((u, i) => { urls[data[i].id] = u.signedUrl }) }
      box.replaceChildren(...data.map(x => {
        const b = document.createElement('button')
        if (urls[x.id]) b.append(Object.assign(document.createElement('img'), { src: urls[x.id], alt: '' }))
        b.append(`${x.original_name || x.file_name} · ${x.width}×${x.height}` + (x.status === 'held' ? ' · not approved yet' : ''))
        b.onclick = async () => {
          box.textContent = 'Checking the file…'
          const im = await fetchAssetImg(x.id, x.sha256)
          box.hidden = true
          if (!im) return say('That file could not be opened or failed its checksum.')
          addAttImage(im, x.sha256, x.original_name || x.file_name, x.id)
        }
        return b
      }))
      if (!data.length) box.textContent = 'No other pictures yet.'
    }
  }

  // ---------- open ----------
  let draft = null
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (checkDoc(d)) draft = d } catch {}
  if (!draft) try { draft = fromV1(JSON.parse(localStorage.getItem(OLD))) } catch {}
  $('from').textContent = (a.id ? 'Sprite Drop · ' + (a.original_name || a.file_name || a.id) : 'Local file' + (a.original_name ? ' · ' + a.original_name : '')) + ' · ' + sha.slice(0, 12)
  // iPhone: the page behind must not scroll while the editor is open
  const lock = [document.documentElement.style.overflow, document.body.style.overflow]
  document.documentElement.style.overflow = document.body.style.overflow = 'hidden'
  dlg.showModal()
  const c = W / initial?.frame_w, r = H / initial?.frame_h
  if (draft) slice(draft.cols, draft.rows, draft)
  else if (valid(c, r)) slice(c, r)
  else slice(1, 1)
  if (cloud.sb) (async () => {
    const list = await listProjects()
    const want = list.find(x => x.id === opts.project) || (list.length && !opts.project ? list[0] : null)
    if (want) await openProject(want.id); else await syncCloud()
    if (opts.project && want) tab('cloud')
  })()
  const observer = new ResizeObserver(() => { if (dlg.open) paint() })
  observer.observe($('stage'))
  dlg.onclose = () => {
    stop(); observer.disconnect(); host.remove()
    if (cloud.proj && cloud.dirty && !cloud.conflict) { clearTimeout(cloud.timer); autosave() }
    document.documentElement.style.overflow = lock[0]; document.body.style.overflow = lock[1]
    if (typeof pic.onClose === 'function') pic.onClose()
  }
  // for tests and future tools (P2/P3 read the same document)
  return { get doc() { return doc }, get index() { return index }, get sequence() { return seqI }, exported, get report() { return report }, checkNow: () => { runChecks(); showChecks(); return report }, close: () => dlg.close(),
    attPos: id => { const t = doc.attachments.find(x => x.id === id); return t ? attPos(t) : null }, go,
    get cloud() { return { project: cloud.proj && { ...cloud.proj }, draftVersion: cloud.dv, dirty: cloud.dirty, conflict: cloud.conflict, headSha: cloud.headSha } }, flush: () => { clearTimeout(cloud.timer); return autosave() } }
}
window.animationStudio.sha256 = sha256
})()
