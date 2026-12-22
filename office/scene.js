function studioScene(canvas,create){
'use strict'
let ctx=canvas.getContext('2d'),replay=false,paused=false,waiting=0
const newCanvas=create||((w,h)=>{const n=document.createElement('canvas');n.width=w;n.height=h;return n})
const decisions=()=>waiting?[{i:6}]:[],decorations=()=>1,swatch=i=>projects[i][3]
const W=1440,H=900
const titles=['Memory galaxy','Office']
const parse=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16))
const alpha=(c,a)=>c+Math.round(max(0,min(1,a))*255).toString(16).padStart(2,'0')
const tau=Math.PI*2, sin=Math.sin,cos=Math.cos, min=Math.min,max=Math.max
function rand(seed){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}
const mix=(a,b,p)=>a+(b-a)*p
const ease=t=>t*t*(3-2*t)
function fill(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
function round(x,y,w,h,r,c,s,l=1){ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(c){ctx.fillStyle=c;ctx.fill()}if(s){ctx.strokeStyle=s;ctx.lineWidth=l;ctx.stroke()}}
function dot(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()}
function line(x,y,X,Y,c,l=1){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.lineWidth=l;ctx.strokeStyle=c;ctx.stroke()}
function curve(x,y,u,v,X,Y,c,l=1){ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(u,v,X,Y);ctx.lineWidth=l;ctx.strokeStyle=c;ctx.stroke()}
function glow(x,y,r,c,a=1){
 const g=ctx.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,alpha(c,a));g.addColorStop(.36,alpha(c,a*.43));g.addColorStop(1,alpha(c,0));fill(x-r,y-r,r*2,r*2,g)
}
function type(s,x,y,z,c,f='JB',align='left',weight=400){
 ctx.font=weight+' '+z+'px '+f;ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(s,x,y)
}
function star(x,y,r,c){ctx.beginPath();ctx.moveTo(x,y-r);for(let i=1;i<=4;i++)ctx.quadraticCurveTo(x,y,x+sin(i*1.5707963)*r*.76,y-cos(i*1.5707963)*r);ctx.fillStyle=c;ctx.fill()}
function label(s,x,y,z,c,f='JB',align='center',weight=400,back='#0b0d18'){
 ctx.save();ctx.shadowColor=back;ctx.shadowBlur=0;ctx.font=weight+' '+z+'px '+f;ctx.textAlign=align;ctx.strokeStyle=back;ctx.lineWidth=4;ctx.lineJoin='round';ctx.strokeText(s,x,y);type(s,x,y,z,c,f,align,weight);ctx.restore()
}
function renderLayer(w,h,fn){const save=ctx,el=newCanvas(w,h);ctx=el.getContext('2d');fn();ctx=save;if(typeof el.data==='function'){const copy=newCanvas(w,h);copy.getContext('2d').putImageData(el.getContext('2d').getImageData(0,0,w,h),0,0);return copy}return el}
let deep,twinkles=[]
const point=i=>projects[i].slice(1,3)
function spiral(x,y,angle,dir,colors,seed){
 const r=rand(seed),g=()=>Math.sqrt(-2*Math.log(r()))*cos(tau*r())
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(1,.65)
 const [c,light,bloom]=colors
 ctx.globalCompositeOperation='lighter'
 glow(0,0,428,c,.18);glow(0,0,205,bloom,.15)
 function position(a,w){
   const d=15+Math.pow(r(),.78)*355,k=(d-18)*.0128
   const th=dir*(Math.pow(k+.08,.76)*2.04+a+g()*(.13+w*.05)),px=d+g()*w*19
   return [cos(th)*px,sin(th)*px+g()*w*18,Math.min(1,(390-d)/112)]
 }
 for(let a=0;a<5;a++){
  for(let j=0;j<148;j++){
   let [u,v,w]=position(a*1.256,1)
   glow(u,v,13+r()*52,r()<.6?c:bloom,w*(.01+r()*.023))
  }
 }
 ctx.globalCompositeOperation='source-over'
 for(let a=0;a<5;a++)for(let j=0;j<93;j++){
  let [u,v,w]=position(a*1.256+.38,.6)
  glow(u,v,12+23*r(),'#090b1c',.13*w)
 }
 ctx.globalCompositeOperation='lighter'
 for(let i=0;i<17600;i++){
  let [u,v,w]=position((i%5)*1.256,i%3===0?.45:1.24),size=r()**8*1.38+.41
  let col=r()<.7?light:(r()<.7?c:'#fff6e9')
  fill(u,v,size,size*1.28,alpha(col,(.08+r()*.63)*w))
  if(i%100===0)glow(u,v,2+r()*12,light,.2*w)
 }
 for(let j=0;j<3300;j++){
  let px=g()*112,py=g()*73,z=r()**6*1.55+.33
  fill(px,py,z,z,alpha(light,.12+r()*.44))
 }
 glow(0,0,112,bloom,.43);glow(0,0,80,light,.48);glow(0,0,32,'#ffeabc',.66)
 ctx.restore()
}
const markers=[]
function placeMarkers(){
 for(let [i,[name,x,y,c,group]] of projects.entries()){
  for(let j=0;j<projects[i][6].length;j++){
   const n=projects[i][6].length
   const above=[7,1,3,6,12,0].includes(i),sign=above?1:-1
   const theta=sign*(n===1?.22:n===2?.08+j*2.72:n===3?.08+j*1.47:.04+j*.97),dist=(i===5||i===9?68:45)+(i+j)%3*5
   markers.push([i,j,x+cos(theta)*dist,y+sin(theta)*dist*.83])
  }
 }
}
function skyPaint(){
 const r=rand(1894),g=()=>Math.sqrt(-2*Math.log(r()))*cos(tau*r())
 fill(0,0,W,H,'#060918')
 glow(307,367,602,'#4d1d50',.61);glow(1104,425,615,'#122c53',.58)
 glow(720,361,240,'#100d1e',.93);glow(712,400,171,'#cc7640',.11)
 for(let k=0;k<7600;k++){
  const u=r()*W,v=r()*H,size=r()**9*1.4+.3
  fill(u,v,size,size,alpha(k%2?'#ffe3c2':'#b1ccff',.12+r()*.60))
  if(k%31===0)twinkles.push([u,v,r()*tau,r()*1.7])
 }
 spiral(335,394,-.48,1,['#ed4570','#ffc1ce','#c75ded'],77)
 spiral(1106,394,.46,-1,['#2696fb','#97fdff','#9b83ff'],87)
 // Fine trails run from each set of notes to its own home.
 ctx.save();ctx.globalCompositeOperation='lighter'
 for(let [i,[name,x,y,c,group]] of projects.entries()){
  if(i===group||group===6)continue
  const [X,Y]=point(group),e=group===5?1:-1
  let a=(x+X)/2+e*(Y-y)*.45,b=(y+Y)/2+e*(x-X)*.55
  for(let j=0;j<14;j++)curve(x,y,a+g()*14,b+g()*15,X,Y,alpha(c,j?.047:.47),j?.61:1.12)
  for(let j=0;j<150;j++){
   let q=r(),u=(1-q)**2*x+2*(1-q)*q*a+q*q*X,v=(1-q)**2*y+2*(1-q)*q*b+q*q*Y
   dot(u+g()*9,v+g()*9,r()**3*1.1+.3,alpha(c,.09+r()*.48))
  }
 }
 for(let j=0;j<13;j++){
  let y=637+g()*12
  curve(-96,638+g()*15,181,848+g()*16,720,y,alpha(pink,.046),.75)
  curve(720,y,1210,829+g()*21,1550,675+g()*16,alpha(ice,.06),.75)
  curve(300,44+g()*26,493,99+g()*27,720,164,alpha(gold,.036),.75)
  curve(720,164,932,96+g()*23,1191,59+g()*25,alpha(gold,.036),.75)
 }
 for(let [i,[name,x,y,c,group]] of projects.entries()){
  for(let [,j,u,v] of markers.filter(m=>m[0]===i)){
   line(x,y,u,v,alpha(c,.56),1);glow(u,v,9,c,.57);dot(u,v,3.1,'#fff7df')
  }
  glow(x,y,51,c,.42);glow(x,y,25,c,.63)
 }
 ctx.restore()
}
function universe(t,active=-1,z=0,hover=-1){
 if(!deep)deep=renderLayer(W,H,skyPaint)
 fill(0,0,W,H,'#080c1b')
 const focus=active<0?[720,450]:point(active)
 let sf=1+z*.12
 ctx.save()
 ctx.translate(mix(720,501,z),450);ctx.scale(sf,sf)
 ctx.translate(-mix(720,min(1058,max(347,focus[0])),z),-mix(450,min(486,max(398,focus[1])),z))
 ctx.drawImage(deep,0,0)
 for(let [x,y,p,b] of twinkles)dot(x,y,.2+b*.65,alpha('#ffe7d9',.48+.41*sin(t*1.3+p)))
 for(const [i,[name,x,y,c,group]] of projects.entries()){
  let lit=hover===i||i===active,main=i===5||i===9,sz=main?34:lit?24:16
  if(i!==active&&active>=0&&projects[active][4]!==group)ctx.globalAlpha=1-z
  if(lit){glow(x,y,92,c,.7);glow(x,y,27,'#ffe4d0',.75)}
  star(x,y,sz+sin(i+t*2)*2,'#fffaeb')
  let off=main?74:(i===7||i===1||i===3||i===6||i===12||i===0)?-27:42
  label(name,x,y+off,main?40:lit?26:23,main?'#fff3de':lit?'#fff7bd':'#f6f5fd',main?'JB':'JB','center',700,'#100c20')
  ctx.globalAlpha=1
 }
 const drift=sin(t*1.06)*4
 ctx.save();ctx.globalAlpha=1-z;ctx.translate(720,388+drift)
 if(hover===30)glow(0,0,163,'#ffca82',.26)
 const k=hover===30?.226:.214
 ctx.scale(k,k);ctx.translate(-720,-445)
 world(1.5+1.43*sin(.61*t),true)
 ctx.restore()
 ctx.globalAlpha=1-z;label('Open Office  ›',720,518+drift,21,'#ffda9e','JB','center',700)
 ctx.restore()
}

;
const modes=['Memory','Office']
const pink='#ffacc0',ice='#86e3fc',gold='#f8be79'
const archive=[
 ['Locker',134,264,5],['Identity',1260,212,9],['Practice tests',1310,487,9],['Games',352,170,5],
 ['Hub & scores',469,614,5],['Arcade',335,394,5],['Studio design',720,164,6],
 ['Assignments',972,230,9],['Student player',1010,631,9],['Checkpoint',1106,394,9],
 ['Question bank',178,596,5],['Handoffs',720,652,6],['Art & sound',519,281,5],['Math rules',88,440,5]
]
const projects=archive.map(([name,x,y,family],i)=>[name,x,y,family===5?pink:family===9?ice:gold,family,(family===6?'Spitz Studio':archive[family][0])+'  /  '+(i===family?'Overview':name),[]])
const roots=[5,9,6]
const families=i=>archive.flatMap((p,j)=>p[3]===i?[j]:[])
// Memory markers are derived at runtime, with no embedded project history.
let lastCounts=''
function updateMarkers(counts){
 const key=counts.join(',')
 if(key===lastCounts)return
 lastCounts=key; markers.length=0; twinkles.length=0; deep=null
 projects.forEach((p,i)=>{p[6].length=Math.min(counts[i]||0,6)})
 placeMarkers()
}
// The night office. A 24 second story in orthographic projection.
let nebula,base,staticItems,particles=[],courses=[],stageset=[]
const honey='#ffb25e',foam='#fff2cb',night='#171423',brass='#e49a4f',ink='#201826',teal='#57e4cc'
const project=(x,y,z=0)=>[672+32*(x-y),194+16*(x+y)-37*z]
const clamp=v=>max(0,min(1,v)),ramp=(t,a,b)=>ease(clamp((t-a)/(b-a)))
const inTime=(t,a,b,l=.4)=>ramp(t,a,a+l)*(1-ramp(t,b-l,b))
const signals=[[0,1246,262],[5,124,308],[2,1173,113],[9,222,629],[4,1297,577],[7,1135,728],[6,304,163]]
function branchPath(start,mid,end,hue,width,seed,id=-1){
 let r=rand(seed),[a,b]=start,[u,v]=mid,[c,d]=end
 let pos=q=>[(1-q)**2*a+2*(1-q)*q*u+q*q*c,(1-q)**2*b+2*(1-q)*q*v+q*q*d]
 courses.push({pos,hue,width,id})
 ctx.save();ctx.globalCompositeOperation='lighter'
 for(let m of [26,14,7,3,1])curve(a,b,u,v,c,d,alpha(hue,m===1?.79:.32/m**.73),m*width)
 for(let k=0;k<width*7;k++){
  let off=(r()-.5)*width*38,p=(r()-.5)*width*36
  curve(a,b+off,u,v+p*1.6,c,d+off*.33,alpha(hue,.11+r()*.28),.35+r()*.83)
 }
 for(let k=0;k<230*width;k++){
  let q=r(),[x,y]=pos(q),o=(r()-.5)*35*width*r()
  dot(x+o*.44,y+o,r()**4*1.15+.25,alpha(hue,.24+r()*.54))
 }
 ctx.restore()
}
function skyBase(){
 const r=rand(1343),g=()=>Math.sqrt(-2*Math.log(r()))*cos(tau*r())
 fill(0,0,W,H,'#080915')
 glow(1130,296,700,'#512451',.46);glow(323,406,604,'#2d3460',.48);glow(560,675,487,'#0e3e4c',.4)
 ctx.globalCompositeOperation='lighter'
 for(let j=0;j<360;j++){
  let x=r()*1500-30,y=410-230*sin(x/325-.53)+g()*83
  glow(x,y,55+r()*142,['#f3714e','#794da3','#d95074','#647ad8'][j%4],.009+r()*.023)
 }
 for(let j=0;j<17800;j++){
  let x=r()*W,y=j>7800?r()*H:410-230*sin(x/325-.53)+g()*71,w=.22+r()**8*1.2
  fill(x,y,w,w,alpha(j%2?'#fff0d4':'#96cde8',.15+r()*.58))
 }
 for(let i=0;i<230;i++){
  let x=r()*W,y=r()*H
  if(i%10===0){glow(x,y,10+r()*12,'#ef9a69',.26);star(x,y,1+r()*5,'#fbe4cb')}
  particles.push([x,y,r()*6,r()])
 }
 ctx.globalCompositeOperation='source-over'
 // Distant departments hanging at different heights.
 for(let [x,y,s] of [[-200,491,.42],[1315,416,.48],[961,88,.2],[305,290,.16],[1056,672,.18],[178,661,.17]]){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.globalAlpha=.64
  for(let j=0;j<21;j++){
   let X=r()*164-82,w=r()*22+6,h=15+r()*127
   fill(X,-h,w,h,'#0c1021')
   for(let k=0;k<h-6;k+=6)if(r()<.64)fill(X+1,-h+k,w-3,r()<.3?2:1,'#ffc471')
   if(j%3===1)line(X,0,X,r()*75,'#251f34',2)
  }
  for(let k=0;k<6;k++)round(-105+k*10,k*6,210-k*20,6,2,k===1?'#f9964e':'#13101e')
  ctx.restore()
 }
 branchPath([-75,400],[199,24],[570,208],honey,2.45,411)
 branchPath([570,208],[1109,215],[1511,-50],'#ff9360',2.45,500)
 branchPath([-60,451],[169,165],[570,202],'#df9bff',.87,995)
 branchPath([-12,117],[195,112],[304,163],'#ffac86',1.1,18)
 branchPath([-18,629],[120,666],[222,629],'#74ddd2',1.8,947)
 branchPath([222,629],[384,569],[636,576],'#74ddd2',1.8,938)
 branchPath([222,629],[172,754],[-20,747],'#80aaeb',.82,332)
 branchPath([1246,262],[1332,305],[1500,209],'#ff9563',2.0,771,0)
 branchPath([608,238],[1102,203],[1246,262],'#ffac61',2.1,66,0)
 branchPath([1246,262],[1297,249],[1460,137],'#ffbd73',1.07,931,0)
 branchPath([1246,262],[1303,358],[1466,354],'#eb7d92',.84,924,0)
 branchPath([734,608],[1083,731],[1297,577],'#ee966f',1.41,913)
 branchPath([1297,577],[1433,462],[1470,447],'#ffa86d',1.41,919)
 branchPath([711,592],[1063,696],[1135,728],'#ad99ff',1.77,339)
 branchPath([1135,728],[1288,810],[1522,606],'#b0a0ff',1.74,383)
 branchPath([1135,728],[1298,719],[1460,740],'#9c88fd',.73,644)
 branchPath([124,308],[12,318],[-62,374],'#f393ae',1.23,325)
 branchPath([124,308],[185,258],[336,220],'#f393ae',1.23,47)
 branchPath([1173,113],[1239,105],[1343,-17],'#7ccfeb',1.05,394)
 for(let [i,x,y] of signals){
  const c=projects[i][3]
  for(let j=0;j<6;j++){
   let X=x+g()*38,Y=y+g()*28
   line(x,y,X,Y,alpha(c,.34),.68);dot(X,Y,r()*2+.8,c)
   for(let u=0;u<3;u++){let U=X+g()*15,V=Y+g()*14;line(X,Y,U,V,alpha(c,.24),.68);dot(U,V,r()*1.35,c)}
  }
  glow(x,y,54,c,.44);glow(x,y,17,c,.85)
 }
}
function sky(t,alarm){
 if(!nebula)nebula=renderLayer(W,H,skyBase)
 ctx.drawImage(nebula,0,0)
 for(const [x,y,p,z] of particles){
  const q=.48+.48*sin(t*tau/6+p)
  dot(x+sin(t*tau/24+p)*4,y+cos(t*tau/24+p)*6,z*1.2+.3,alpha('#ffedd3',q))
 }
 ctx.save();ctx.globalCompositeOperation='lighter'
 courses.forEach(({pos,hue,width,id},k)=>{
  let c=id===0&&alarm>.4?'#ff3423':hue
  if(id===0&&alarm){let [x,y]=pos(.5);glow(x,y,108,c,.48*alarm)}
  for(let j=0;j<2;j++){
   let f=((t*(j?4:3)/24+k*.339+j*.6)%1)
   for(let i=0;i<12;i++){
    const [x,y]=pos((f+i*.0032)%1)
    dot(x,y,width*.6+.52,alpha(c,(i+1)*.07))
    if(i===11){glow(x,y,12,c,.52);dot(x,y,width*.54+.5,foam)}
   }
  }
 })
 ctx.restore()
}
function shade(c,k){return '#'+parse(c).map(i=>min(255,max(0,Math.round(i*k))).toString(16).padStart(2,'0')).join('')}
function poly(pts,c,s,l=.8){
 ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath()
 if(c){ctx.fillStyle=c;ctx.fill()}
 if(s){ctx.strokeStyle=s;ctx.lineWidth=l;ctx.stroke()}
}
function seg(x,y,z,X,Y,Z,c,l=1){line(...project(x,y,z),...project(X,Y,Z),c,l)}
function plane(x,y,z,w,d,c,s,l){poly([project(x,y,z),project(x+w,y,z),project(x+w,y+d,z),project(x,y+d,z)],c,s,l)}
function box(x,y,z,w,d,h,c,b,e,edge){
 const X=x+w,Y=y+d,Z=z+h
 poly([project(x,Y,z),project(X,Y,z),project(X,Y,Z),project(x,Y,Z)],b||shade(c,.74),edge)
 poly([project(X,y,z),project(X,Y,z),project(X,Y,Z),project(X,y,Z)],e||shade(c,.5),edge)
 plane(x,y,Z,w,d,c,edge)
}
function oval(x,y,rx,ry,col,stroke,l=1){
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);if(col){ctx.fillStyle=col;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=l;ctx.stroke()}
}
function tube(x,y,z,r,h,c,up=c){
 const [a,b]=project(x,y,z),s=r*44.8
 const g=ctx.createLinearGradient(a-s,b,a+s,b)
 g.addColorStop(0,shade(c,.76));g.addColorStop(.24,shade(c,1.15));g.addColorStop(.57,c);g.addColorStop(.8,shade(c,.63));g.addColorStop(1,shade(c,.49))
 oval(a,b,s,s*.5,g);fill(a-s,b-h*37,2*s,h*37,g);oval(a,b-h*37,s,s*.5,up)
}
function wall(x,y,z,axis,fn){
 ctx.save();ctx.translate(...project(x,y,z));ctx.transform(1,axis*.5,0,1,0,0);fn();ctx.restore()
}
function shadow(x,y,r=1){
 let [u,v]=project(x,y)
 oval(u+3,v+1,r*41,r*18,'#24142725');oval(u+3,v,r*34,r*15,'#1d132a32')
}
function platform(){
 const r=rand(267),X=18,Y=15
 // Bundled conduit below the floating floor
 for(let k=0;k<52;k++){
  let x=r()*17,y=r()*14,z=1+r()*2.3
  box(x,y,-z,1.05,1.14,z,'#424052','#2d2335','#191828')
  if(k%3===0){seg(x+.98,y+1,-z,x+.98,y+1,-z-1.2,'#4f3645',2);dot(...project(x+.98,y+1,-z-1.2),1.6,honey)}
 }
 for(const [x,y] of [[1,13.6],[7,13.4],[15.5,13.6],[16.8,7.1],[16.9,1.3]]){
  tube(x,y,-2.1,.79,1.8,'#583942');tube(x,y,-2.28,.68,.18,honey);tube(x,y,-2.43,.51,.19,'#352333')
  glow(...project(x,y,-2.4),54,'#ff6c26',.42)
 }
 box(0,0,-1.22,X,Y,.69,'#382732','#61373b','#3b2838')
 box(-.07,-.07,-.65,X+.14,Y+.14,.11,'#ffce7a','#fca55a','#c05e37')
 box(0,0,-.55,X,Y,.47,'#af663d','#9d5135','#683742')
 for(let i=0;i<18;i++){
  if(i<15){
   box(18,i+.11,-1.04,.05,.68,.21,'#1b1521')
   seg(18.06,i+.2,-.93,18.06,i+.66,-.93,i%3?'#d88036':'#ffe699',2.3)
  }
  box(i+.12,15,-1.04,.69,.05,.22,'#36232b')
  seg(i+.21,15.07,-.93,i+.66,15.07,-.93,i%4?'#ff9b47':'#ffda71',2)
 }
 for(let j=0;j<8;j++){
  const [x,y]=project(1+j*1.9,15,-1.08),[X1,Y1]=project(4+j*1.9,15,-1)
  curve(x,y,x+12,y+71,X1,Y1,'#24182a',4)
  curve(x,y,x+12,y+69,X1,Y1,'#955343',1)
 }
 box(-.1,-.1,-.17,X+.2,Y+.2,.18,'#ffcd87','#e49a5e','#a25b45')
 plane(0,0,.02,X,Y,'#425c58')
 for(let j=0;j<Y;j++)for(let i=0;i<X;i++)plane(i,j,.025,1,1,shade('#657c6b',.96+.08*r()),'#425450',.67)
 plane(.2,.2,.03,X-.4,Y-.4,null,'#f4be76',1.2)
 for(let [x,y,w,d,c] of [[1,3,5,4,'#ab4e34'],[9,1,4.8,4.6,'#a74628'],[12.5,8.6,4.6,5.3,'#c26835'],[2.1,9.3,5.7,4.8,'#ba5a30'],[14.7,1.7,2.9,4.4,'#326165']]){
  plane(x,y,.04,w,d,c,'#5c4533');plane(x+.16,y+.16,.04,w-.32,d-.32,null,'#faba72',1.3)
  for(let k=0;k<5;k++)plane(x+.24+k*(w-.5)/5,y+.26,.04,(w-.5)/5-.06,d-.5,'#60221a18')
 }
 // back walls of dark walnut and amber glass
 box(0,0,0,.26,13.8,3.18,'#eb9953','#74301c','#63302b')
 for(let y=0;y<13.7;y+=.36)seg(.27,y,.04,.27,y,3.13,'#9a5537',1.3)
 box(.05,.04,3.18,.34,13.8,.12,'#ffd18a','#e49a65','#a26142')
 box(.25,0,0,16.7,.24,2.97,'#ba7346','#5d3534','#7d443a')
 for(let i=0;i<16;i++)seg(.5+i,.25,.03,.5+i,.25,2.94,'#a25e3d',2)
 box(.16,0,2.94,16.9,.33,.19,'#f8b564','#a9552d','#67332f')
 for(let j=0;j<3;j++){
  const x=1.12+1.53*j
  wall(x,.28,2.71,1,()=>{
   round(-3,-3,47,90,19,'#be733b')
   round(0,0,41,84,17,'#21172b');round(3,3,35,78,16,'#f5a052')
   for(let k=0;k<6;k++)fill(4,23+k*7,33,3,'#ffd984')
   fill(18,1,4,82,'#844632')
  })
  glow(...project(x+.5,.34,1.9),65,'#ff9135',.4)
 }
 wall(.31,10.45,2.92,-1,()=>{
  round(0,0,182,78,5,'#211621','#f4a650',2)
  round(7,7,168,64,3,'#3e4033')
  type('SPITZ',91,46,40,'#ffd890','JB','center',700)
  type('S  T  U  D  I  O',91,63,11,'#f2c887','JB','center')
 })
 // Tape archive
 for(let j=0;j<4;j++){
  let y=.69+j*.93
  box(.31,y,0,.69,.86,2.7,'#e1b074','#643629','#c08349')
  wall(1.012,y+.8,2.61,-1,()=>{
   round(0,0,24,89,2,'#582d25')
   for(let i=0;i<5;i++){round(1,1+17.7*i,22,16,1,i%2?'#ae7340':'#c98d58');fill(7,4+i*17.7,10,5,'#fff0b6');fill(8,10+i*17.7,9,2,'#462b28')}
  })
 }
 // Route display, with punched tapes and a clock
 wall(6.17,.28,2.7,1,()=>{
  round(0,0,184,74,6,'#271a24','#f3b667',2.2)
  for(let j=0;j<4;j++){
   fill(8,10+j*13,5,5,['#ef8963','#9ce4b4','#ffdf89','#bfa0eb'][j])
   for(let k=0;k<14;k++)fill(17+8*k,9+13*j,6,8,r()<.3?'#d49461':'#634640')
  }
  dot(153,35,24,'#c79152');dot(153,35,21,'#ffe2a1')
  for(let k=0;k<12;k++)dot(153+sin(k*tau/12)*18,35+cos(k*tau/12)*18,1.2,'#603a20')
  line(153,35,142,31,night,2.7);line(153,35,158,21,night,2.2)
  fill(8,63,113,1,'#dca350')
 })
 for(let k=0;k<2;k++){
  let x=12.51+1.97*k
  box(x,.32,0,1.77,.72,2.48,'#f4b773','#423533','#663c28')
  wall(x+.075,1.06,2.38,1,()=>{
   round(0,0,51,82,3,'#d1a56c')
   round(3,3,45,37,3,'#392b31')
   for(let b of [15,36]){dot(b,20,10,'#cc985e');dot(b,20,6,'#644134');dot(b,20,2,'#fff1b3')}
   round(5,44,41,13,2,'#5f3c2d')
   for(let i=0;i<5;i++)dot(10+i*7,50,2,i%2?'#ff7c3c':'#ffe68f')
   for(let i=0;i<4;i++)fill(7,63+i*4,37,2,'#875836')
  })
 }
}
const stations=[[3.45,4.7,'Art room','proj:12'],[11.1,3.3,'Drafting','desk:draft'],[4.8,11.6,'Review','desk:check'],[14.9,11.7,'Spitz’s desk','desk:choice'],[15.6,3.3,'Filed briefs','desk:filed'],[8.65,7.4,'Dispatch','tray']]
function plant3(x,y,s){
 const r=rand(153);shadow(x,y,s*.65);tube(x,y,0,.33*s,.57*s,'#af4b23','#332422')
 tube(x,y,.48*s,.36*s,.1*s,'#eb7d36','#5f3221')
 const [a,b]=project(x,y,.52*s)
 for(let i=0;i<20;i++){
  let u=(r()-.5)*52*s,v=-(.2+r())*46*s
  const c=['#325d35','#6d973e','#abc34d','#43865f','#72973f'][i%5]
  curve(a,b,a+u*.5,b+v,a+u,b+v+5*s,c,1.7*s)
  ctx.save();ctx.translate(a+u,b+v+4);ctx.rotate(Math.atan2(v,u)+.45);oval(0,0,10*s,4*s,c);ctx.restore()
 }
}
function taskDesk(x,y,mode){
 const c=['#b46a39','#bf6834','#9a542f','#b95e2d'][mode]
 plane(x-1.66,y-.58,.06,3.62,1.94,'#422a2e63')
 for(let i of [-1.55,1.06]){
  box(x+i,y-.64,.05,.61,1.31,.87,'#693321','#874628','#502725')
  for(let j=0;j<3;j++){
   const z=.11+j*.266;box(x+i+.03,y+.67,z,.55,.052,.22,'#cf7943','#a65832')
   seg(x+i+.21,y+.73,z+.14,x+i+.41,y+.73,z+.14,foam,2)
  }
 }
 box(x-1.75,y-.84,.92,3.5,1.68,.19,'#edaf6d',c,'#763723','#5c321e')
 plane(x-.94,y-.2,1.12,1.89,.93,'#365650','#4d352c')
 if(mode===0){
  box(x-.83,y-.58,1.12,1.57,.14,1.21,'#ffc88a','#ffedc2','#b66033')
  wall(x-.78,y-.42,2.27,1,()=>{
   fill(0,0,46,39,'#f5dba3');dot(14,11,6,'#f38b37')
   poly([[0,35],[24,12],[36,29],[46,16],[46,38],[0,38]],'#298078')
   poly([[0,38],[10,25],[30,38]],'#994b46')
  })
  for(let i=0;i<4;i++)tube(x-.61+i*.35,y+.34,1.12,.105,.03,['#e87835','#4db6a0','#bfdc60','#dec88b'][i])
 }else{
  const X=x-.82,Y=y-.64
  box(X,Y,1.13,1.43,.84,.13,'#dfb478')
  box(X,Y,1.27,1.44,.81,.98,'#f2c78d','#d8a370','#91613e')
  wall(X+.08,Y+.833,2.17,1,()=>{
   round(0,0,35,29,4,'#271e20');round(2,2,31,25,5,mode===3?'#703733':'#163834')
   if(mode===2){
    fill(4,23,27,2,'#9cc55d');fill(8,14,6,9,'#68c9b5');fill(17,9,6,14,'#fcbd5d');fill(25,18,4,5,'#ff8672')
   }else for(let i=0;i<5;i++)fill(5+i%2*4,5+i*4,8+i*2,1.75,mode===3?'#ffc970':'#79eee0')
   dot(39,7,2.3,'#56362c');dot(39,14,2.3,'#814532');fill(37,24,4,2,'#ffd98b')
  })
  plane(x-.66,y+.4,1.13,1.16,.3,'#f6cb8e',ink)
  for(let k=0;k<8;k++)seg(x-.6+.12*k,y+.46,1.14,x-.6+.12*k,y+.61,1.14,'#63413c',1.6)
  glow(...project(x,y+.31,1.73),31,mode===3?'#fe8b38':'#60fecc',.23)
 }
 tube(x-1.4,y-.33,1.11,.23,.07,'#484030')
 seg(x-1.4,y-.33,1.17,x-1.4,y-.33,1.93,'#362938',3)
 tube(x-1.4,y-.33,1.79,.29,.19,'#33866e','#74bf87')
 glow(...project(x-1.4,y-.33,1.65),29,'#ffc34c',.4)
 for(let i=0;i<5;i++)box(x+.85+i*.02,y-.16,1.11+.062*i,.63,.42,.052,i%2?'#ffd491':'#fff2c4')
 tube(x+1.14,y+.54,1.12,.127,.26,'#b54428','#4c2021')
}
function printer(x,y){
 shadow(x,y,1.6)
 box(x-1.08,y-.79,.04,2.16,1.58,.17,'#352431')
 box(x-.94,y-.72,.21,1.88,1.44,1.07,'#c25b29','#cc5724','#82362b')
 box(x-1.05,y-.77,1.26,2.1,1.55,.43,'#fcb65f','#ffa450','#b45830')
 for(let i=0;i<6;i++)seg(x+1.06,y-.6+i*.17,1.37,x+1.06,y-.6+i*.17,1.61,ink,2.4)
 wall(x-.79,y+.805,1.32,1,()=>{
  round(0,0,50,30,2,'#8f3622')
  fill(5,6,40,9,'#291c22');fill(8,12,34,11,'#f7e4bc');fill(11,15,24,1,'#ba8a68')
  for(let i=0;i<6;i++)dot(6+i*7,26,1.2,'#ffe697')
 })
 tube(x,y,1.69,.53,.13,'#48342c','#574531')
 tube(x,y,1.82,.34,.31,'#dd682a','#ee9d47')
}
function racks(x,y){
 box(x-.9,y-.72,.04,1.8,1.45,1.67,'#d58f50','#9c552f','#62322b')
 for(let j=0;j<4;j++){
  box(x-.8,y+.73,.14+j*.38,1.58,.046,.315,'#ce8842','#70412e')
  box(x-.22,y+.79,.22+j*.38,.44,.04,.135,foam,foam)
 }
 for(let j=0;j<10;j++)box(x-.8+.14*j,y-.29,1.71,.11,.7,.57+.1*sin(j*2),['#70a49c','#ef8047','#fed485'][j%3])
}
function couch(x,y){
 box(x-.63,y-1.9,.12,1.32,3.8,.45,'#773529')
 box(x-.74,y-1.9,.46,.37,3.8,.83,'#f69754','#c94d32','#b33b26')
 for(let i=0;i<3;i++)box(x-.37,y-1.61+i*1.08,.53,1.1,1.036,.23,'#f58b48')
 for(let j of [-1.9,1.6])box(x-.67,y+j,.31,1.45,.32,.65,'#e87c37')
 box(x-.38,y-.75,.75,.32,.66,.62,'#ffcb76','#f0aa53','#d08c3c')
}
function cached(x,y,w,h,f,depth=0){
 let [a,b]=project(x,y),x0=Math.floor(a-w/2),y0=Math.floor(b-h*.69)
 const el=renderLayer(w,h,()=>{ctx.translate(-x0,-y0);f()})
 staticItems.push([x+y+depth,()=>ctx.drawImage(el,x0,y0)])
}
function buildRoom(){
 base=renderLayer(W,H,platform)
 staticItems=[]
 stations.forEach(([x,y],i)=>cached(x,y,245,231,()=>i<4?taskDesk(x,y,i):i===4?racks(x,y):printer(x,y),.3))
 for(let [x,y,s] of [[5.3,14.35,.9],[1.36,3.2,.94],[7.43,1.32,1.33],[16.95,7.22,1.14],[16.85,13.86,.97],[8.35,14,.77]])cached(x,y,125,214,()=>plant3(x,y,s))
 cached(1.23,8.61,216,211,()=>couch(1.23,8.61))
 cached(3.05,8.72,125,135,()=>{
  shadow(3.05,8.72,.88);tube(3.05,8.72,.04,.32,.53,'#582d29')
  tube(3.05,8.72,.56,.76,.12,'#ca7340','#ffc77f')
  tube(3,8.45,.68,.16,.22,'#e06236','#4d2424');plane(2.8,8.76,.71,.75,.38,foam)
 })
 for(let j=0;j<2;j++){
  let x=8.6+2.25*j,y=12.07
  cached(x,y,110,200,()=>{
   for(let k=0;k<4;k++){
    let h=.28+k*.19
    box(x-.51,y-.32,h,.98,.62,.12,'#f3c278','#a46744','#663a30')
    box(x-.47,y-.28,h+.12,.91,.58,.045,'#ffe6b3')
   }
   for(let dx of [-.45,.38])for(let dy of [-.27,.21])seg(x+dx,y+dy,.04,x+dx,y+dy,1,'#633827',3)
  })
 }
}
// One cup for each launch on record, newest first, up to twelve on the case.
const caseAt=[11.7,13.75]
function trophyCase(n){
 const [x,y]=caseAt
 shadow(x,y,1.3)
 box(x-1.35,y-.5,.04,2.7,1,.52,'#d58f50','#9c552f','#62322b')
 box(x-1.35,y-.5,.56,2.7,.5,.42,'#e1a063','#a65f35','#6b382c')
 for(let i=0;i<min(n,12);i++){
  const back=i>=6,[a,b]=project(x-1.12+(i%6)*.45,y+(back?-.25:.25),back?1:.58),gold=['#ffd257','#ffe08a','#f7b53d'][i%3]
  ctx.save();ctx.translate(a,b)
  round(-5,-4,10,4,1,'#4c2a24');fill(-1.5,-8,3,5,gold)
  ctx.beginPath();ctx.moveTo(-6,-19);ctx.lineTo(6,-19);ctx.quadraticCurveTo(5,-8,0,-7);ctx.quadraticCurveTo(-5,-8,-6,-19);ctx.fillStyle=gold;ctx.fill()
  ctx.strokeStyle=gold;ctx.lineWidth=1.5;for(const d of [-1,1]){ctx.beginPath();ctx.arc(d*6.5,-15,2.8,0,tau);ctx.stroke()}
  fill(-3.5,-17,2,6,'#fff6d2');ctx.restore()
 }
}
// Wall sign. days is null once launch day has passed.
function daySign(days){
 if(days==null)return
 wall(.31,13.7,2.75,-1,()=>{
  round(0,0,94,66,5,'#211621','#ff892e',2)
  type('JAN 11',47,17,12,'#ffcf9a','JB','center',700)
  type(days?String(days):'TODAY',47,days?46:42,days?30:21,'#ffe2aa','JB','center',800)
  if(days)type(days===1?'DAY':'DAYS',47,59,10,'#f2c887','JB','center',700)
 })
}
// p runs 0 to 1. The rocket climbs past the right edge of the room, in front of the sky.
function rocket(p,t){
 const k=clamp((p-.18)/.82),x=1236+34*sin(k*2.2),y=700-880*k*k,shake=p<.18?sin(t*60)*1.5:0
 for(let i=0;i<34;i++){
  const back=i/34,q=max(0,k-back*.3),px=1236+34*sin(q*2.2)+sin(i*7.3)*(5+back*34),py=700-880*q*q+52+back*22
  dot(px,py,3+back*15,alpha(i%3?'#e8dcd2':'#ffb46b',.30*(1-back)*clamp(p*8)))
 }
 ctx.save();ctx.translate(x+shake,y);ctx.scale(1.35,1.35)
 glow(0,34,46,'#ff892e',.8)
 poly([[-9,24],[9,24],[0,48+7*sin(t*22)]],'#ff892e');poly([[-5,24],[5,24],[0,37+4*sin(t*25)]],'#fff0b8')
 poly([[-11,8],[-21,27],[-10,23]],'#c81e1e');poly([[11,8],[21,27],[10,23]],'#c81e1e')
 ctx.beginPath();ctx.moveTo(0,-37);ctx.quadraticCurveTo(17,-14,11,25);ctx.lineTo(-11,25);ctx.quadraticCurveTo(-17,-14,0,-37);ctx.fillStyle='#fff3de';ctx.fill();ctx.strokeStyle='#2c1929';ctx.lineWidth=1.6;ctx.stroke()
 ctx.beginPath();ctx.moveTo(0,-37);ctx.quadraticCurveTo(8,-27,11,-14);ctx.lineTo(-11,-14);ctx.quadraticCurveTo(-8,-27,0,-37);ctx.fillStyle='#ff892e';ctx.fill()
 dot(0,-2,6.4,'#2c1929');dot(0,-2,4.6,'#19cff5');dot(-1.6,-3.6,1.4,'#fff')
 ctx.restore()
}
// The cat's paw comes down once, then the stamp stays for a moment.
function pawStamp(p){
 const x=720,y=250,fall=clamp(p/.16),s=mix(2.1,1,ease(fall)),out=1-ramp(p,.86,1)
 ctx.save();ctx.globalAlpha=clamp(p*12)*out;ctx.translate(x,y);ctx.rotate(-.12);ctx.scale(s,s)
 dot(0,0,74,'#0b0c14e6');ctx.beginPath();ctx.arc(0,0,70,0,tau);ctx.strokeStyle='#8ed8b1';ctx.lineWidth=6;ctx.stroke()
 ctx.beginPath();ctx.arc(0,0,60,0,tau);ctx.lineWidth=2;ctx.stroke()
 oval(0,-6,17,14,'#8ed8b1');for(const [a,b] of [[-20,-22],[-7,-32],[8,-32],[21,-22]])oval(a,b,6.5,8.5,'#8ed8b1')
 type('PASSED',0,34,23,'#8ed8b1','JB','center',800);ctx.restore()
}
const costumes=[
 ['#efaf7a','#7d3c30','#f77555','#722b2b'],
 ['#9b512c','#261d2b','#66ceae','#155454'],
 ['#ffd395','#a5481f','#5298d1','#183859'],
 ['#f8be85','#4a2724','#edb847','#643833'],
 ['#cb7852','#291c33','#b99ae6','#513451'],
 ['#ecaa6e','#71361f','#ef6445','#7a2d30'],
 ['#f8d498','#332833','#82c7e5','#2a4058'],
 ['#9c5e42','#251825','#f99a39','#6c3325']
]
// Keys are seconds, floor position, and direction while listening.
const paths=[
 [[0,3.55,6.1,1],[4,3.55,6.1,1],[6.8,5.52,6.15,1],[8.6,5.52,6.15,1],[11.1,3.55,6.1,1],[24,3.55,6.1,1]],
 [[0,11.8,4.84,1],[12,11.8,4.84,-1],[15,11.8,4.84,1],[24,11.8,4.84,1]],
 [[0,4.6,13.16,1],[5,4.6,13.16,1],[7,5.9,13.16,1],[9,4.6,13.16,1],[24,4.6,13.16,1]],
 [[0,15.07,13.19,1],[24,15.07,13.19,1]],
 [[0,2.2,1.42,-1],[5,5.9,2.26,-1],[7,6.3,4.2,1],[10,2.4,2.53,-1],[15,2.4,2.53,-1],[18,5.2,1.67,1],[20,5.2,1.67,1],[24,2.2,1.42,-1]],
 [[0,8.15,9.58,1],[24,8.15,9.58,1]],
 [[0,15.07,5.1,1],[3,13.7,7.5,1],[8,13.7,7.5,1],[13,15.07,5.1,1],[21,15.07,5.1,1],[24,15.07,5.1,1]],
 [[0,16.6,9.42,-1],[5,13.94,9.52,-1],[9,13.94,9.52,-1],[13,16.6,9.42,1],[24,16.6,9.42,-1]]
]
function pose(i,t){
 const a=paths[i];let k=0;while(k<a.length-2&&t>=a[k+1][0])k++
 const [s,x,y,face]=a[k],[S,X,Y]=a[k+1],p=(t-s)/(S-s),u=mix(p,ease(p),.4)
 let moving=Math.hypot(X-x,Y-y)>.22,dir=moving?Math.sign((X-x)-(Y-y))||face:face
 return {x:mix(x,X,u),y:mix(y,Y,u),dir,moving,step:11*t+i*2.4,busy:false}
}
const depot=[8.15,9.58],writer=[10.31,5.54],reader=[6.48,11.1],shelf=[14.35,4.68],elbow=[10.86,9.28],aisle=[10.39,7.13]
const routeFor=action=>action==='review'?[writer,aisle,elbow,depot,reader]:action==='file'?[reader,depot,elbow,aisle,writer,[12.95,5.87],shelf]:[depot,elbow,aisle,writer]
function courier(f,t){
 const pts=routeFor(f.kind)
 const dist=pts.slice(1).map(([x,y],k)=>Math.hypot(x-pts[k][0],y-pts[k][1]))
 let amount=dist.reduce((a,b)=>a+b,0)*f.progress,idx=0
 while(idx<dist.length-1&&amount>dist[idx]){amount-=dist[idx];idx++}
 const [x,y]=pts[idx],[X,Y]=pts[idx+1],u=clamp(amount/dist[idx])
 return {x:mix(x,X,u),y:mix(y,Y,u),dir:Math.sign(X-x-Y+y)||1,moving:f.progress>0&&f.progress<1,step:t*18,busy:true,parcel:f.color}
}
function employee(i,t,a){
 let {x,y,dir,moving,step,busy}=a
 let [skin,hair,coat,pants]=costumes[i],pulse=moving?sin(step):0
 const [u,v]=project(x,y)
 ctx.save();ctx.translate(u,v);ctx.scale(dir*(i===3?1.12:1),i===3?1.12:1);ctx.lineCap='round'
 const bob=moving?-Math.abs(pulse)*4:1.1*cos(3.14*t+i)
 if(moving)ctx.rotate((busy?.14:.06))
 for(let k of [-1,1]){
  let toe=k*(6+pulse*7),lift=moving?max(0,k*cos(step))*6:0
  line(k*5,-22+bob,toe,-5-lift,pants,8.6)
  round(toe-5,-7-lift,13,7,3,'#241d2a')
  round(toe-4,-4-lift,12,2,1,'#8c5942')
 }
 ctx.translate(0,bob)
 const carry=!!a.parcel||i===4&&t>6&&t<14||i===7
 const hand=moving?pulse*7:sin(t*4+i)*2
 line(8,-30,15+hand,-20,shade(coat,.65),8)
 dot(16+hand,-19,4,skin)
 round(-12,-35,24,20,5,shade(coat,.69));round(-10,-35,22,16,4,coat)
 poly([[-5,-34],[10,-34],[5,-23]],'#ffe2ae');poly([[4,-32],[8,-32],[6,-29],[8,-22],[5,-19],[3,-22],[5,-29]],pants)
 round(-5,-27,5,7,1,'#ffe5b0')
 ctx.save();ctx.rotate(moving?-.09:sin(t*1.4+i)*.048)
 if([0,4].includes(i)){dot(-14,-53,10,hair);dot(-17,-44+hand*.25,7,hair)}
 round(-16,-61,32,28,10,hair,'#392330',1.35)
 round(-8,-55,25,22,8,skin)
 dot(-8,-42,4.3,skin)
 round(-14,-61,32,12,6,hair)
 round(-8,-54,6,8,3,hair)
 if(i===3||i===5){round(-4,-40,21,9,5,hair);round(6,-40,9,4,2,skin)}
 if(i===0){
  oval(0,-59,19,6,'#8d2536');oval(2,-62,17,6,'#eb4550');dot(-2,-68,2.7,'#8b3136')
 }else if(i===2||i===7){
  round(-14,-65,31,12,6,coat)
  round(-9,-57,33,4,2,shade(coat,.74));fill(5,-63,5,5,'#fbe49a')
 }else if(i===1||i===6){
  for(let k=0;k<5;k++)dot(-10+k*6,-58-(k%2)*3,7,hair)
  line(-12,-48,-12,-57,'#ffc562',3);round(-16,-51,10,14,4,'#342534');round(-15,-50,6,11,3,coat)
 }else if(i===4){dot(-8,-62,9,hair);round(-8,-57,25,4,2,coat)}
 else{round(-8,-65,19,9,4,hair);line(3,-61,11,-59,'#975337',2.2)}
 for(let X of [4,14])round(X-1.45,-46,3,(t+i*.5)%3<.13?.9:4.6,1.3,night)
 if([1,3,4].includes(i)){
  for(let X of [4,14])round(X-4.4,-48,8.9,8.3,2.6,'#ffc78220',night,1.7)
  line(-6,-46,0,-44,night,1.7)
 }
 if(i!==3&&i!==5)line(9,-38,12,-38,'#92372f',1.5)
 ctx.restore()
 if(carry){
  ctx.save();ctx.translate(8,-21);ctx.rotate(-.18+.035*sin(step))
  const color=a.parcel||'#ffc052'
  if(a.parcel){ctx.scale(1.37,1.37);glow(0,0,32,color,.46)}round(-9,-13,12,8,2,color,night,1);round(-10,-10,23,17,2,color,night,1);fill(-6,-8,16,2,foam);fill(-6,-3,9,2,'#b45838')
  ctx.restore()
 }
 const handX=carry?4:moving?-13-hand:-3,handY=carry?-22:moving?-17:-21+hand
 line(-9,-29,-13,-21,shade(coat,.9),8);line(-13,-21,handX,handY,coat,7)
 dot(handX,handY,4.3,skin)
 ctx.restore()
}
function slip(t,start,X,Y,seed){
 const r=rand(seed)
 for(let i=0;i<24;i++){
  let k=(t-start-.19*i)/2.45,dx=(r()-.5)*372,dy=35+60*r(),high=92+r()*103,rot=3+r()*11
  if(k<0||k>1.25)continue
  const p=min(1,k)
  ctx.save()
  ctx.translate(X+dx*p+sin(p*14)*13,Y+dy*p-4*p*(1-p)*high)
  ctx.rotate(p*rot);ctx.scale(1,.52+.44*sin(15*k));ctx.globalAlpha=clamp(4*(1.25-k))
  fill(-7,-10,15,22,i%3?'#fff3ca':'#ffb56c')
  fill(-5,-8,8,3,'#c0482d');for(let l=0;l<4;l++)fill(-4,-2+3*l,8,1,'#876751')
  ctx.restore()
 }
}
function alertAt(x,y,color,what){
 ctx.save();ctx.translate(x,y)
 ctx.shadowColor='#27142099';ctx.shadowBlur=8;round(-14,-15,28,26,7,color,'#2c1929',1.5)
 ctx.shadowBlur=0;poly([[-4,10],[4,10],[0,15]],color)
 if(what==='ok'){
  line(-6,-3,-1,2,night,3);line(-1,2,7,-6,night,3)
 }else type(what,0,5,21,night,'JB','center',700)
 ctx.restore()
}
function world(t,roomOnly=false,f=null){
 t=t%24
 if(!roomOnly&&!f)sky(t,0)
 if(!base)buildRoom()
 ctx.drawImage(base,0,0);clockTick(t);daySign(f?f.days:null);lights(t,decorations())
 let items=staticItems.slice(),people=[]
 if(f)items.push([caseAt[0]+caseAt[1]+.4,()=>trophyCase(f.trophies||0)])
 for(let i=0;i<paths.length;i++){
  const a=i===5&&f?.carry?courier(f,t):pose(i,t);people.push(a)
  shadow(a.x,a.y,.57)
  items.push([a.x+a.y,()=>employee(i,t,a)])
 }
 const cat=catPosition(f?.time??t)
 items.push([cat.pos[0]+cat.pos[1]+.5,()=>catItem(cat,f?.time??t,f?.pet)])
 items.sort((a,b)=>a[0]-b[0])
 for(let [,drawIt] of items)drawIt()
 ctx.save();ctx.globalCompositeOperation='lighter'
 for(let [x,y] of stations.slice(0,4)){
  glow(...project(x-1.39,y-.33,1.53),58,'#ffab43',.21)
 }
 for(let i=0;i<3;i++)glow(...project(2.2+i*1.36,1.18,.9),105,'#ff842c',.135)
 ctx.restore()
 if(f?.carry){
  const [x,y]=project(people[5].x,people[5].y,1.9)
  glow(x,y,58,honey,.56)
 }
}
// Celestial scenery and props. All coordinates are local to the scene.
let skySeed=0,planetLayers=[],starLights
const planetHues=[['#f6be95','#e46f62','#782955','#271637','#ffc384'],['#a4fff5','#38afa9','#265b89','#151735','#8eeaff'],['#ffccfd','#9d69db','#583a98','#15112c','#eac9ff']]
function ringWorld(x,y,R,index=0){
 if(!planetLayers[index]){
  planetLayers[index]=renderLayer(590,340,()=>{
   const r=rand(index+2345),[a,b,c,d,accent]=planetHues[index]
   ctx.translate(295,170);ctx.rotate(-.32)
   glow(19,-20,190,a,.16);glow(36,-37,120,b,.26)
   const rings=front=>{
    for(let i=115;i<249;i+=.85){
     const op=(i>170&&i<178||i>214&&i<218)?.045:i>227?.064:i<134?.11:i>184?.32:.51
     ctx.beginPath();ctx.ellipse(0,0,i,i*.202,0,front?0:Math.PI,front?Math.PI:tau)
     ctx.lineWidth=.6+r()*.9;ctx.strokeStyle=alpha(i%14>7?accent:a,op*(.23+.76*r()));ctx.stroke()
    }
    for(let j=0;j<1300;j++){
     let q=Math.PI*(r()+(front?0:1)),dist=120+r()*125
     dot(dist*cos(q),.202*dist*sin(q),.21+r()**4*.87,alpha(j%4?a:'#fff6da',.2+r()*.78))
    }
   }
   rings(false)
   ctx.save();ctx.beginPath();ctx.arc(0,0,100,0,tau);ctx.clip()
   let g=ctx.createLinearGradient(-70,80,63,-86)
   ;[d,c,b,a].forEach((col,i)=>g.addColorStop(i/3,col))
   fill(-103,-103,206,206,g)
   for(let j=0;j<376;j++){
    let y=-115+r()*215,h=1+r()**7*8
    const color=alpha([a,c,d,b,a][Math.floor((y+120)*.19)%5],.025+r()*.14)
    curve(-108,y,0,y+32*(1-Math.abs(y)*.004),108,y-5,color,h)
   }
   let dusk=ctx.createRadialGradient(-51,60,17,-50,67,159)
   dusk.addColorStop(0,alpha(d,1));dusk.addColorStop(.63,alpha(d,.94));dusk.addColorStop(.85,alpha(c,.32));dusk.addColorStop(1,alpha(c,0));fill(-101,-101,202,202,dusk)
   curve(-110,6,-12,45,111,0,alpha(d,.56),9)
   ctx.beginPath();ctx.arc(0,0,99,0,tau);ctx.strokeStyle=alpha(a,.57);ctx.lineWidth=1.9;ctx.stroke()
   ctx.restore()
   rings(true)
   glow(67,-73,52,a,.55);glow(67,-73,21,'#fff8ce',.62)
   star(68,-73,13,'#fff4ce')
  })
 }
 ctx.drawImage(planetLayers[index],x-2.95*R,y-1.70*R,5.9*R,3.4*R)
}
function heavens(t){
 ringWorld(82,471,70,skySeed)
 const a=t*.16+.08,x=87+95*cos(a),y=476+56*sin(a)-24*cos(a)
 glow(x,y,17,'#ffdab2',.22);dot(x,y,7,'#ffe2b4');dot(x-2,y+1,6.3,'#553149')
 for(let i=0;i<3;i++){
  let v=(t+i*5.2)%13.5
  if(v<1.4){
   let p=v/1.4,X=[430,1458,1118][i]-p*450,Y=[-32,285,4][i]+p*205
   let col=['#b5e7ff','#ffd794','#f2b7ff'][i],b=inTime(p,0,1,.2)
   for(let j=0;j<20;j++)line(X+j*6,Y-j*2.72,X+j*6+6,Y-j*2.72-2.72,alpha(col,b*(1-j/20)*.9),1.62)
   glow(X,Y,18,col,b*.5);star(X,Y,b*8,foam)
  }
 }
}
// Cat path. Two jumps, a cross-floor run, then a curl on the cushion.
const catPath=[[0,16.32,11.36,1.21],[.15,15.2,10.12,.09],[.37,11.98,10.12,.09],[.62,7.02,9.02,.09],[.86,3.23,9.9,.09],[1,1.14,9,.83]]
let catStart=0,catEnd=0,catAt=-50,catBurst=-50
function catProgress(now){return mix(catStart,catEnd,clamp((now-catAt)/(3.35*Math.abs(catEnd-catStart)||1)))}
function settleCat(now,snap=false){
 catStart=catProgress(now);catEnd=decisions().length?0:1
 catAt=now
 if(snap||paused)catStart=catEnd
}
function catPosition(now){
 const w=replay?(decisions().length?0:1):catProgress(now)
 let i=0
 while(i<catPath.length-2&&w>catPath[i+1][0])i++
 const [s,x,y,z]=catPath[i],[S,X,Y,Z]=catPath[i+1]
 const u=clamp((w-s)/(S-s)),rise=(i===0||i===4)?4*u*(1-u)*1.52:0
 const pos=[mix(x,X,u),mix(y,Y,u),mix(z,Z,u)+rise]
 return {pos,p:project(...pos),w,rest:w<=0||w>=1,jump:rise>.08,dir:catEnd===1?1:-1}
}
function catItem(cat,t,isPet){
 const {p:[a,b],pos:[x,y,z],w,rest,jump,dir}=cat
 if(!rest)shadow(x,y,.48)
 ctx.save();ctx.translate(a,b)
 const stride=sin(t*18),breath=sin(t*2.5)
 ctx.scale((rest?1:dir)*1.37,1.37)
 const tabby='#f29236',light='#ffd383',dark='#7e3525'
 if(w===0){
  poly([[-25,-4],[-5,-14],[26,0],[6,11]],'#ffb443',dark,1.3)
  poly([[-19,-4],[-7,-11],[23,0],[5,8]],foam)
  poly([[-23,-2],[-5,-10],[24,1],[4,11]],decisions().length?swatch(decisions()[0].i):'#ffc569',dark,.7)
  line(2,6,8,3,foam,1.5)
 }
 if(rest){
  curve(7,-8,29,-10+3*breath,20,2,tabby,6)
  curve(20,2,16,5,9,3,light,5)
 }else{
  curve(10,-13,33,-10+3*stride,27,-25+5*stride,tabby,4.6)
  dot(27,-25+5*stride,2.75,light)
  for(let j=0;j<4;j++){
   let u=j%2===0?-9:10,v=(j===0||j===3)?1:-1
   line(u,-10,u+stride*5*v,-1-(jump?4:Math.max(0,v*cos(t*18)*3)),j<2?dark:tabby,4)
  }
  ctx.translate(0,-3-1.8*Math.abs(stride))
 }
 oval(0,-8,16,8+.6*breath,tabby,dark,.8);oval(0,-5,14,5.7,light)
 for(let j=0;j<3;j++)line(1+5*j,-15+(j===2?2:0),3+5*j,-11,'#bf5427',1.6)
 let awake=isPet||!rest||t%9<.6
 ctx.translate(-10,awake?-15:-10)
 poly([[-10,-1],[-10,-15],[-3,-9],[4,-10],[11,-15],[9,0]],tabby,dark,.9)
 poly([[-8,-6],[-9,-12],[-5,-8]],'#ffaf86');poly([[5,-8],[9,-12],[9,-6]],'#ffaf86')
 oval(0,-1,10.6,8.6,'#ffa846')
 oval(-2,2,7.9,4.9,'#ffe7b2')
 for(let j of [-6,3]){
  if(awake){oval(j,-2,1.72,2.32,night);dot(j+.4,-2.8,.54,foam)}
  else curve(j-2,-1,j,.8,j+2,-1,night,1.25)
 }
 dot(-1.7,1,1.24,dark)
 for(let j of [-1,1])for(let k of [0,1])line(j*6,2+k*1.4,j*14,1+k*3,foam,.74)
 ctx.restore()
 if(rest&&w===1&&!isPet)type('z',a+14+sin(t)*4,b-38+cos(t)*4,15,foam,'JB')
 if(t<catBurst+1.6&&t>=catBurst){
  const h=(t-catBurst)/1.6
  for(let i=0;i<5;i++)heart(a+sin(2*i)*h*45,b-44-h*(24+14*i),8*(1-h))
 }
}
function heart(x,y,k){
 ctx.save();ctx.translate(x,y);ctx.scale(k,k);dot(-.39,-.35,.55,'#ff7292');dot(.39,-.35,.55,'#ff7292')
 poly([[-.9,-.15],[0,.97],[.9,-.15]],'#ff7292');ctx.restore()
}
function lights(t,count){
 if(!count)return
 ctx.save()
 ctx.lineCap='round'
 for(let bank=0;bank<2;bank++){
  const n=bank?17:14
  const P=u=>bank?project(.4+n*u,.26,3.09-.25*Math.abs(sin(u*Math.PI*4))):project(.31,.08+n*u,3.28-.23*Math.abs(sin(u*Math.PI*4)))
  for(let j=0;j<80;j++)line(...P(j/80),...P((j+1)/80),ink,1.55)
  for(let j=0;j<20;j++){
   const [x,y]=P(j/20+.015),color=['#ffbb54','#ff8370','#b6fff4','#ffdc92'][j%4]
   line(x,y,x,y+6,night,1.6)
   glow(x,y+6,17,color,.52+.23*cos(t*2+j));dot(x,y+6,3.2,color);dot(x-1,y+5,1.1,foam)
  }
 }
 if(count>1){
  for(let i=0;i<23;i++){
   let q=(t*.12+i*.153)%1
   const x=672+490*cos(i*1.25),y=460+160*sin(i)-q*216
   star(x,y,6*sin(q*3.14),alpha('#fff0ae',.92*sin(q*3.14)))
  }
 }
 ctx.restore()
}
function clockTick(t){
 wall(6.17,.28,2.7,1,()=>{
  const a=t*tau/60
  line(153-3*sin(a),35+3*cos(a),153+17*sin(a),35-17*cos(a),'#c04225',1.4)
  dot(153,35,2.2,'#a14423')
 })
}
function envelope(x,y,t){
 ctx.save();ctx.translate(x,y);ctx.rotate(.16*sin(t*3+x*.003))
 glow(0,0,34,'#ffbf51',.53)
 round(-17,-12,34,24,4,'#ffae45','#6c3033',2)
 poly([[-16,-10],[0,4],[16,-10]],'#fff8c6','#c67a40',1.8)
 dot(0,2,4,'#f0573b')
 ctx.restore()
}
let hit=[],oldWait=-1,petUntil=-1,voidSky,voidDisc
function portal(t,n){
 if(!voidSky)voidSky=renderLayer(W,H,()=>{
  const r=rand(72)
  fill(0,0,W,H,'#070618');glow(705,462,770,'#542966',.86)
  for(let i=0;i<4500;i++)dot(r()*W,r()*H,.25+1.3*r()**5,alpha('#f4ceff',.14+r()*.7))
  glow(720,450,464,'#f05e94',.48)
 })
 ctx.drawImage(voidSky,0,0)
 if(!voidDisc)voidDisc=renderLayer(1300,1300,()=>{
  const r=rand(449)
  for(let i=0;i<21600;i++){
   let R=221+380*r()**2.6,a=r()*tau+R*.012
   const color=R<265?'#ffedab':R<350?'#ff995d':'#d37dea'
   dot(650+R*cos(a),650+R*sin(a),.3+r()**4*2.4,alpha(color,.18+.62*r()))
  }
 })
 ctx.save();ctx.translate(720,450);ctx.rotate(-.25)
 const ring=()=>{ctx.save();ctx.scale(1.09,.31);ctx.rotate(.18*t);ctx.drawImage(voidDisc,-650,-650);ctx.restore()}
 ring()
 for(let i=18;i>0;i--)dot(0,0,191+i*2,alpha('#ffc366',.08))
 dot(0,0,198,'#fff4bf');dot(0,0,193,'#ff904e');dot(0,0,188,'#090718')
 ctx.save();ctx.beginPath();ctx.rect(-740,0,1480,500);ctx.clip();ring();ctx.restore()
 ctx.restore()
 label(String(n),720,424,96,foam,'JB');label(n===1?'SAVED IDEA':'SAVED IDEAS',720,470,23,gold,'JB')
 for(let i=0;i<min(n,16);i++){
  const a=t*.12+tau*i/min(n,16),x=720+cos(a)*523,y=450+sin(a)*332-cos(a)*94
  star(x,y,23,foam);glow(x,y,48,gold,.54);hit.push([x,y,45,'idea:'+i])
 }
 hit.push([720,450,180,'focus'])
}
function chip(x,y,name,id,color,hot){
 ctx.save();ctx.font='700 21px JB'
 const w=ctx.measureText(name).width+38,chosen=id===hot
 round(x-w/2,y-22,w,44,15,chosen?color:'#100f20ed',color,2)
 type(name,x,y+7,21,chosen?ink:color,'JB','center',700)
 hit.push([x,y,32,id,w/2]);ctx.restore()
}
function draw(view,t,o={}){
 hit=[];waiting=o.wait||0;paused=o.pause
 if(oldWait!==waiting){settleCat(t,oldWait===-1);oldWait=waiting}
 if(view==='galaxy'){
   updateMarkers(o.stars)
   universe(t,o.node??-1,0,o.hover==='office'?30:Number(o.hover?.split(':')[1]??-1))
   projects.forEach((p,i)=>hit.push([p[1],p[2],i===5||i===9?93:55,'star:'+i,89]))
   hit.push([720,406,126,'office',137])
   label((o.archiveSize||0)+' reviewed notes  /  '+(o.saved||0)+' of your own',720,52,24,'#f3dbb9','JB')
   const planets=(o.planets||[]).slice(0,6)
   for(let [i,p] of planets.entries()){
     const x=720+(i-(planets.length-1)/2)*231,y=793+sin(t*.77+i*2.4)*4
     const target='project:'+p.id,sz=o.hover===target?41:32
     const c=projects[p.node][3]
     glow(x,y,58,c,.31)
     ringWorld(x,y,sz,i%3)
     if(p.open){alertAt(x+32,y-18,c,String(p.open))}
     let txt=p.name
     ctx.font='700 20px JB'
     while(txt.length>1&&ctx.measureText(txt).width>201)txt=txt.slice(0,-1)
     label(txt+(txt===p.name?'':'…'),x,y+59,20,'#fff4d7','JB','center',700)
     hit.push([x,y+22,74,target,110])
   }
 }else if(view==='void')portal(t,o.count||0)
 else{
  sky(t,0);heavens(t)
  ctx.save();ctx.translate(22,-16)
  const run=o.step!=null,back=o.step%2===1
  world(t,true,{time:t,pet:t<petUntil,carry:run,kind:'review',progress:back?o.progress:1-o.progress,color:back?teal:honey,days:o.days,trophies:o.trophies})
  const cat=catPosition(t)
  if(waiting&&cat.rest&&cat.w===0)alertAt(cat.p[0],cat.p[1]-58,honey,'!')
  ctx.restore()
  hit.push([cat.p[0]+22,cat.p[1]-34,51,'pet'])
  const labels=[['Art','star:12',pink],['Claude','claude',honey],['ChatGPT','gpt',teal],['Spitz','decisions',foam],['Files','projects',foam],['Mail','mail',gold]]
  stations.forEach(([x,y],i)=>{
    const [u,v]=project(x,y,3.2),[name,id,c]=labels[i],X=u+22,Y=v-14-(i===4?30:0)
    hit.push([X,Y+110,68,id,90])
    if(i!==5||!run)chip(X,Y,name+((o.counts?.[id]||0)?' · '+o.counts[id]:''),id,c,o.hover)
  })
  {
   const [x,y]=project(caseAt[0],caseAt[1],.8);hit.push([x+22,y-16,48,'trophies',62])
  }
  if(o.fx){
   if(o.fx.what==='live')rocket(o.fx.p,t);else pawStamp(o.fx.p)
  }
  if(run){
    const q=o.progress,a=back?977:474,b=back?474:977
    const pos=p=>[mix(a,b,p),mix(back?290:326,back?326:290,p)-157*4*p*(1-p)]
    for(let j=1;j<21;j++)dot(...pos(clamp(q-.009*j)),(21-j)*.26,alpha(gold,1-j/23))
    const [x,y]=pos(q);envelope(x,y,t)
    label('#'+o.seq,x,y-32,28,foam,'JB')
  }
 }
 return hit
}
return {draw,projects,pet:t=>{catBurst=t;petUntil=t+1.6},find:(x,y)=>hit.find(([a,b,r,,w])=>((x-a)/(w||r))**2+((y-b)/r)**2<1.05)?.[3]}
}
if(typeof module!=='undefined')module.exports=studioScene
