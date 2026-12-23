function studioScene(canvas,create,pictures){
'use strict'
const art=pictures||{}
let ctx=canvas.getContext('2d'),paused=false,waiting=0
const newCanvas=create||((w,h)=>{const n=document.createElement('canvas');n.width=w;n.height=h;return n})
const decisions=()=>waiting?[{i:6}]:[]
const W=1440,H=900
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
// The big still pictures are painted at the size they are shown, and again only when they are shown larger.
let res=0
const still=fn=>renderLayer(Math.round(W*res),Math.round(H*res),()=>{ctx.scale(res,res);fn()})
// Timelines. A path is a list of points. The strands themselves are painted in office/space.webp from these same paths.
function through(knots,n=56){
 const at=i=>knots[max(0,min(knots.length-1,i))],out=[]
 for(let k=0;k<=n;k++){
  const q=k/n*(knots.length-1),i=min(knots.length-2,Math.floor(q)),u=q-i,[a,b,c,d]=[at(i-1),at(i),at(i+1),at(i+2)]
  out.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*u+(2*a[j]-5*b[j]+4*c[j]-d[j])*u*u+(3*b[j]-a[j]-3*c[j]+d[j])*u*u*u)))
 }
 return out
}
const along=(pts,q)=>{const k=clamp(q)*(pts.length-1),i=min(pts.length-2,Math.floor(k));return [mix(pts[i][0],pts[i+1][0],k-i),mix(pts[i][1],pts[i+1][1],k-i)]}
// One planet for each game: its middle, the name the public site uses, and whether the board may know a newer name.
// The order is the order of the pictures in office/planets.webp, seven to a row.
const worlds=[
 [108,130,'Rook & Ruin'],[312,118,'BLITZ'],[515,132,'Shift Racer'],[720,118,'Star Swarm'],[925,132,'Splat Carnival'],[1128,118,'Go Fish'],[1332,122,'Snake Arena'],
 [112,340,'Burger Blaster'],[324,328,'Super Jump Man'],[118,556,'Hill Climb'],[332,560,'Brick Breaker'],[1112,340,'Dash',1],[1324,338,'Pinball',1],[1222,556,'Fit Check'],
 [108,772,'Hoop Buds',1],[312,784,'Rocket Buds'],[515,770,'Burger Shop'],[720,784,'Mini Golf'],[925,770,'Skate'],[1128,784,'Paint Royale'],[1332,770,'Brawl Buds']
]
const PW=164,PH=190,UNDER=100
const trunk=through([[-60,560],[70,500],[200,398],[340,436],[480,500],[620,452],[760,408],[900,430],[1030,506],[1160,470],[1290,398],[1400,430],[1500,350]],260)
// The branch from the main timeline out to each planet. No two leave alike.
const ways=worlds.map(([x,y],i)=>{
 const r=rand(i*977+41);for(let k=0;k<4;k++)r()
 const side=x<720?1:-1,far=Math.abs(y-444),[a,b]=trunk.find(p=>p[0]>x+side*(40+far*(.1+r()*.75))),h=y-b,sway=(r()-.5)*far*.7
 return through([[a,b],[mix(a,x,-.12),b+h*(.2+r()*.12)],[mix(a,x,.3)+sway,b+h*(.44+r()*.1)],[mix(a,x,.95)-sway*.35,b+h*.74],[x,y]],80)
})
const FAMILY=['#ff6a92','#ffb648','#5fd0f2','#c084f4'],family=x=>FAMILY[x<460?0:x<940?1:x<1220?2:3]
const speck=(x,y,z,c)=>fill(Math.round(x/2)*2-(z>>1),Math.round(y/2)*2-(z>>1),z,z,c) // Everything that moves out here keeps to the pixel grid.
function sparkle(x,y,n,c){speck(x,y,2,'#ffffff');for(let i=1;i<=n;i++)for(const [a,b] of [[i,0],[-i,0],[0,i],[0,-i]])speck(x+a*2,y+b*2,2,alpha(c,1-(i-1)/n))}
const twinkles=(()=>{const r=rand(1894);return Array.from({length:190},()=>[r()*W,r()*H,r()*tau,.7+r()*1.6,Math.floor(r()*3)])
 .filter(([x,y])=>!worlds.some(([a,b])=>Math.abs(x-a)<110&&Math.abs(y-b-UNDER)<20))})()
// Light running down the lines.
function pulses(pts,t,k,c,z=1){
 const f=(t*(.055+k%3*.013)+k*.381)%1
 for(let i=0;i<12;i++){const [x,y]=along(pts,clamp(f-i*.008));speck(x,y,i<3?4*z:i<7?4:2,i<2?'#fffbe6':alpha(c,(1-i/12)*min(1,(1-f)*8)))}
}
// A stray timeline now and then: it grows, curls, burns out and is gone.
function stray(t,every,seed){
 const n=Math.floor(t/every),p=t/every-n,r=rand(n*7919+seed),q=.08+r()*.84,out=1-ramp(p,.66,.95)
 if(out<=0)return
 let [x,y]=along(trunk,q),a=(r()<.5?-1:1)*(.5+r()*.7),turn=(r()<.5?-1:1)*(.5+r()*.5)
 const steps=130,shown=Math.round(ease(clamp(p/.55))*steps),length=300+r()*180,hot=p>.55
 for(let i=0;i<shown;i++){
  const u=i/steps;a+=turn*(.004+u**2.6*.1)+sin(u*7+n)*.012;const d=length/steps*(1-.55*u);x+=cos(a)*d;y+=sin(a)*d
  const drift=hot?(p-.55)*60*r():0,z=u<.4?6:4,c=hot?['#ff4a2a','#ff8a3c'][i%2]:'#ffb65c'
  speck(x+drift*sin(i),y-drift,z+2,alpha(c,.3*out));speck(x+drift*sin(i),y-drift,z-2,alpha(i>shown-4?'#fffbe6':'#ffe2a0',out))
 }
 if(!hot)sparkle(x,y,4,'#ffd08a')
}
// The painted space. Until it arrives, a plain night with the same lines on it.
function space(){
 if(art.space){ctx.imageSmoothingEnabled=res<1;ctx.drawImage(art.space,0,0,W,H);ctx.imageSmoothingEnabled=true;return}
 fill(0,0,W,H,'#0b0820');for(const [x,y] of twinkles)speck(x,y,2,'#cfd3ff')
 for(const p of [trunk,...ways]){ctx.beginPath();p.forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x,y));ctx.strokeStyle='#ff9a5c88';ctx.lineWidth=p===trunk?8:3;ctx.stroke()}
}
const twinkle=t=>{for(const [x,y,p,v,n] of twinkles){const a=sin(t*v+p);if(a>.2)sparkle(x,y,a>.8?n+1:1,alpha('#ffe7d9',a))}}
// A quiet pocket, so every name can be read.
function pocket(x,y,w){ctx.save();ctx.translate(x,y);ctx.scale(w/34+.5,1);const g=ctx.createRadialGradient(0,0,0,0,0,26);g.addColorStop(0,'#0a0818e6');g.addColorStop(.55,'#0a0818b8');g.addColorStop(1,'#0a081800');fill(-26,-26,52,52,g);ctx.restore()}
let deep,signsOn,deepKey=''
const shortened=(s,z,w)=>{ctx.font='700 '+z+'px JB';let out=s;while(out.length>1&&ctx.measureText(out).width>w)out=out.slice(0,-1).trimEnd();return out===s?s:out+'…'}
function universe(t,games,active,hover){
 const names=worlds.map((w,i)=>games[i]?.name||w[2]),key=names.join('|')+(globalThis.document?.fonts?.check('700 19px JB')??'')
 if(!deep||key!==deepKey){
  deepKey=key
  deep=still(()=>{
   space()
   for(const [x,y] of worlds)glow(x,y+8,142,'#0a0818',.85)
   glow(720,440,330,'#ffb45a',.34)
  })
  signsOn=still(()=>{
   worlds.forEach(([x,y],i)=>pocket(x,y+UNDER,min(208,names[i].length*11.5)))
   worlds.forEach(([x,y],i)=>label(shortened(names[i],19,208),x,y+UNDER+6,19,'#fff3de','JB','center',700,'#0d0a1e'))
  })
 }
 ctx.drawImage(deep,0,0,W,H)
 twinkle(t)
 for(let k=0;k<7;k++)pulses(trunk,t,k*2.3,['#ffe2a0','#ff9ec0','#8fd8ff'][k%3],2)
 ways.forEach((p,i)=>pulses(p,t,i,family(worlds[i][0])))
 stray(t,6.5,13);stray(t+3.1,8.3,71)
 ctx.drawImage(signsOn,0,0,W,H)
 worlds.forEach(([x,y],i)=>{
  const lit=hover==='game:'+i,on=lit||active===i,k=lit?1.08:1,by=y+sin(t*.8+i*2.4)*4,you=games[i]?.you||0
  if(on)glow(x,by,122,'#ffc46a',.75)
  if(art.planets)ctx.drawImage(art.planets,i%7*PW,Math.floor(i/7)*PH,PW,PH,x-PW/2*k,by-PH/2*k,PW*k,PH*k)
  else{dot(x,by,62,'#1a1030');dot(x,by,58,family(x));dot(x+9,by+9,49,'#2a1a4acc')}
  if(you)alertAt(x+56,by-62,'#ffb25e',String(you))
  hit.push([x,y+8,96,'game:'+i,88])
 })
 const drift=sin(t*1.06)*4,near=hover==='office',k=near?.348:.33
 ctx.save();ctx.translate(720,430+drift)
 glow(0,20,250,'#ffb45a',near?.5:.24)
 ctx.scale(k,k);ctx.translate(-720,-450)
 if(art.room)world(1.5+1.43*sin(.61*t))
 ctx.restore()
 label('Open Office  ›',720,606+drift,22,'#ffda9e','JB','center',700)
 hit.push([720,440,164,'office',214])
}
const pink='#ffacc0',ice='#86e3fc',gold='#f8be79'
const archive=[
 ['Locker',134,264,5],['Identity',1260,212,9],['Practice tests',1310,487,9],['Games',352,170,5],
 ['Hub & scores',469,614,5],['Arcade',335,394,5],['Studio design',720,164,6],
 ['Assignments',972,230,9],['Student player',1010,631,9],['Checkpoint',1106,394,9],
 ['Question bank',178,596,5],['Handoffs',720,652,6],['Art & sound',519,281,5],['Math rules',88,440,5]
]
const projects=archive.map(([name,x,y,family],i)=>[name,x,y,family===5?pink:family===9?ice:gold,family,(family===6?'Spitz Studio':archive[family][0])+'  /  '+(i===family?'Overview':name)])
// The night office. A 24 second story in orthographic projection.
let nebula,base=null,staticItems
const honey='#ffb25e',foam='#fff2cb',night='#171423',brass='#e49a4f',ink='#201826',teal='#57e4cc'
const clamp=v=>max(0,min(1,v)),ramp=(t,a,b)=>ease(clamp((t-a)/(b-a)))
const inTime=(t,a,b,l=.4)=>ramp(t,a,a+l)*(1-ramp(t,b-l,b))
// The Office floats in the same space.
function sky(t){
 nebula??=still(()=>{space();glow(735,770,260,'#ff8a3c',.4)})
 ctx.drawImage(nebula,0,0,W,H)
 twinkle(t)
 for(let k=0;k<7;k++)pulses(trunk,t,k*2.3,['#ffe2a0','#ff9ec0','#8fd8ff'][k%3],2)
 stray(t,7.5,13)
}
function poly(pts,c,s,l=.8){
 ctx.beginPath();ctx.moveTo(...pts[0]);for(const p of pts.slice(1))ctx.lineTo(...p);ctx.closePath()
 if(c){ctx.fillStyle=c;ctx.fill()}
 if(s){ctx.strokeStyle=s;ctx.lineWidth=l;ctx.stroke()}
}
function oval(x,y,rx,ry,col,stroke,l=1){
 ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);if(col){ctx.fillStyle=col;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=l;ctx.stroke()}
}
// The room is one painting, office/room.webp. Everything that moves or carries live facts is drawn over it.
// All positions in this part are pixels of that painting: 1586 wide, 992 high.
const RW=1586,RH=992,OX=36,OY=36,S=.86,CW=160,CH=176,FEET=168
const at=(x,y)=>[OX+S*x,OY+S*y]
const stations=[
 {name:'Art',id:'star:12',c:pink,hit:[858,372,88,92],tag:[868,226]},
 {name:'Claude',id:'claude',c:honey,hit:[528,560,112,92],tag:[492,640]},
 {name:'ChatGPT',id:'gpt',c:teal,hit:[1048,560,112,92],tag:[1040,652]},
 {name:'Spitz',id:'decisions',c:foam,hit:[792,694,112,92],tag:[742,772]},
 {name:'Files',id:'projects',c:foam,hit:[622,330,122,104],tag:[668,196]},
 {name:'Mail',id:'mail',c:gold,hit:[830,520,104,88],tag:[795,556]}
]
const casePlace=[968,322]
// Furniture that stands in front of a person: an outline to lift from the painting, and how far forward it is.
const fronts=[
 [652,[428,534,456,520,456,522,474,513,497,525,500,530,525,541,524,547,526,540,536,526,556,526,567,545,566,552,560,558,572,558,599,572,598,582,597,622,588,630,558,640,558,650,542,650,540,642,450,596,430,594,428,534]],
 [652,[940,539,964,528,969,522,984,516,1010,527,1012,530,1039,542,1038,548,1038,540,1050,526,1069,526,1080,547,1078,554,1073,556,1088,560,1113,572,1112,580,1110,632,1100,630,1070,643,1069,651,1054,650,1054,640,952,600,944,598,944,550,940,546]],
 [770,[673,656,696,646,701,639,719,632,742,643,743,651,771,665,771,669,781,647,803,647,816,670,808,677,820,680,847,693,846,701,843,705,843,753,833,754,803,763,802,771,794,773,786,769,785,757,686,719,676,717,675,667,672,663]]
]
const ringFront=495
let people=[],cast=null
// Who works here. A place to be, by the second: time, x, y, facing (1 is right), and b for back turned.
const crew=[
 {row:1,sit:1,way:[[0,578,596,-1]]},
 {row:2,sit:1,way:[[0,1094,596,-1]]},
 {row:0,sit:1,way:[[0,826,722,-1]]},
 {row:3,way:[[0,897,478,-1,1]]},
 {row:4,way:[[0,650,462,-1,1],[8,650,462,-1,1],[8.8,706,436,-1],[10.1,800,404,-1,1],[16,800,404,-1,1],[17.3,706,436,-1],[18.1,650,462,-1,1],[24,650,462,-1,1]]},
 {row:5,way:[[0,908,596,-1],[10,908,596,-1],[10.5,936,606,1],[15,936,606,1],[15.5,908,596,-1],[24,908,596,-1]]}
]
const round2=[[652,560],[676,470],[716,424],[800,410],[884,424],[922,500],[938,560]]
function along2(pts,p){
 const dist=pts.slice(1).map(([x,y],k)=>Math.hypot(x-pts[k][0],y-pts[k][1]));let left=dist.reduce((a,b)=>a+b,0)*clamp(p),i=0
 while(i<dist.length-1&&left>dist[i])left-=dist[i++]
 const [x,y]=pts[i],[X,Y]=pts[i+1],u=clamp(left/dist[i]);return [mix(x,X,u),mix(y,Y,u),X-x]
}
const longs=pts=>pts.slice(1).reduce((a,[x,y],k)=>a+Math.hypot(x-pts[k][0],y-pts[k][1]),0)
function pose(who,t){
 const a=who.way;let k=0;while(k<a.length-2&&t>=a[k+1][0])k++
 const [s,x,y,face,back]=a[k];if(a.length===1)return {x,y,face,back}
 const [n,X,Y]=a[k+1],p=clamp((t-s)/(n-s)),moving=Math.hypot(X-x,Y-y)>4
 return {x:mix(x,X,p),y:mix(y,Y,p),face:moving?Math.sign(X-x):face,back:!moving&&back,moving,far:longs(a.slice(0,k+1).map(q=>q.slice(1,3)))+Math.hypot(X-x,Y-y)*p}
}
function lift(x,y,w,h,fn){ // A piece of the painting kept ready at the size it is shown.
 const k=max(.2,res*S),el=renderLayer(Math.ceil(w*k),Math.ceil(h*k),()=>{ctx.imageSmoothingQuality='high';ctx.scale(k,k);ctx.translate(-x,-y);fn()})
 return ()=>ctx.drawImage(el,x,y,Math.ceil(w*k)/k,Math.ceil(h*k)/k)
}
function buildRoom(){
 base=lift(0,0,RW,RH,()=>ctx.drawImage(art.room,0,0,RW,RH))
 staticItems=[]
 for(const [front,pts] of fronts){
  const xs=pts.filter((_,i)=>!(i%2)),ys=pts.filter((_,i)=>i%2),x=min(...xs)-1,y=min(...ys)-1
  staticItems.push([front,lift(x,y,max(...xs)-x+2,max(...ys)-y+2,()=>{ctx.beginPath();xs.forEach((u,i)=>i?ctx.lineTo(u,ys[i]):ctx.moveTo(u,ys[i]));ctx.closePath();ctx.clip();ctx.drawImage(art.room,0,0,RW,RH)})])
 }
 // Rings and orb of the brass machine, for whoever walks behind it.
 staticItems.push([ringFront,lift(712,368,166,136,()=>{
  ctx.beginPath();ctx.ellipse(793,437,77,67,.16,0,tau);ctx.ellipse(793,437,61,50,.16,0,tau,true);ctx.moveTo(824,439);ctx.arc(793,439,31,0,tau);ctx.rect(732,426,128,18);ctx.clip('nonzero');ctx.drawImage(art.room,0,0,RW,RH)
 })])
}
function buildCast(){
 const w=art.cast.width/7,h=art.cast.height/4
 cast=Array.from({length:28},(_,i)=>lift(0,0,CW,CH,()=>ctx.drawImage(art.cast,i%7*w,Math.floor(i/7)*h,w,h,0,0,CW,CH)))
}
function figure(col,frame,x,y,face,bob=0,tilt=0){
 if(!cast)return
 ctx.save();ctx.translate(x,y+bob);if(face>0)ctx.scale(-1,1);if(tilt)ctx.rotate(tilt);ctx.translate(-CW/2,-FEET);cast[frame*7+col]();ctx.restore()
}
function shadow(x,y,r=1){oval(x+2,y,r*34,r*13,'#1a0a2055');oval(x+2,y,r*24,r*9,'#1a0a2066')}
// Six-step walks, office/walk.webp. The step follows the ground covered, so feet do not slide. Sheet row, ground per step.
const walkers={5:[0,20],4:[1,17],6:[2,13]}
let steps=null
function buildSteps(){const w=art.walk.width/6,h=art.walk.height/3;steps=Array.from({length:18},(_,i)=>lift(0,0,CW,CH,()=>ctx.drawImage(art.walk,i%6*w,Math.floor(i/6)*h,w,h,0,0,CW,CH)))}
function walk(col,far,x,y,face){
 const [row,each]=walkers[col]
 ctx.save();ctx.translate(x,y);if(face>0)ctx.scale(-1,1);ctx.translate(-CW/2,-FEET);steps[row*6+Math.floor(far/each)%6]();ctx.restore()
}
function person(who,a,t,i){
 if(a.moving&&steps&&walkers[who.row])walk(who.row,a.far,a.x,a.y,a.face)
 else if(a.moving){const k=Math.floor(t*(a.parcel?8:5)+i)%2;figure(who.row,a.parcel?1+k:k*2,a.x,a.y,a.face,k?-4:0)} // Long strides with a letter, small steps without.
 else figure(who.row,a.back?3:0,a.x,a.y,a.face,Math.round(1.2*sin(t*2.1+i*1.7)))
 if(a.parcel){ctx.save();ctx.translate(a.x+(a.face>0?20:-20),a.y-52);glow(0,0,40,a.parcel,.6);letter(0,0,1,a.parcel);ctx.restore()}
}
function letter(x,y,k,c){ctx.save();ctx.translate(x,y);ctx.scale(k,k);fill(-16,-11,32,22,'#4a2030');fill(-14,-9,28,18,'#fff2d4');poly([[-14,-9],[14,-9],[0,3]],'#f1d9ac','#8a5a4a',1.5);fill(-3,-1,6,6,c);ctx.restore()}
// A flat picture that leans with a wall or a screen: corner, step for one pixel across, step for one pixel down.
function lean(x,y,ax,ay,fn,bx=0,by=1){ctx.save();ctx.translate(x,y);ctx.transform(ax,ay,bx,by,0,0);fn();ctx.restore()}
function board(days){
 if(days==null)return
 lean(276,404,1,-.445,()=>{
  type('JAN 11',49,20,15,'#ffcf9a','JB','center',700)
  type(days?String(days):'TODAY',49,days?49:46,days?34:26,'#ffe08a','JB','center',800)
  if(days)type(days===1?'DAY':'DAYS',49,64,13,'#ffcf9a','JB','center',700)
 })
}
function clockHands(){
 const now=new Date,m=now.getMinutes()/60,h=(now.getHours()%12+m)/12
 lean(426,326,.86,-.38,()=>{
  for(let i=0;i<12;i++){const a=i*tau/12;dot(40*sin(a),-46*cos(a),i%3?1.6:3,'#8a5a34')}
  ctx.lineCap='round'
  for(const [a,l,w] of [[h*tau,24,6],[m*tau,37,4.5]]){line(-5*sin(a),5*cos(a),l*sin(a),-l*1.1*cos(a),'#5a1a20',w+2.5);line(-5*sin(a),5*cos(a),l*sin(a),-l*1.1*cos(a),'#c03a30',w)}
  dot(0,0,5.5,'#5a1a20');dot(0,0,3.6,'#e8674a')
 })
}
// Each screen shows its own small timeline.
const screens=[[521,477,'#ffb25e',1],[1036,478,'#57e4cc',2],[768,601,'#ffd98b',3]]
function monitors(t){
 for(const [x,y,c,k] of screens)lean(x,y,1,-.45,()=>{
  ctx.beginPath();ctx.rect(0,0,37,30);ctx.clip();fill(0,0,37,30,alpha(c,.13))
  for(let j=0;j<4;j++){
   const from=j?4+j*7:0,end=j?from+(37-from)*clamp(.5+.6*sin(t*.5+j*1.9+k)):37,up=j%2?-1:1
   ctx.beginPath();for(let u=from;u<=end;u+=2){const v=16+3*sin(u*.2+t+k)+(j?up*(u-from)**1.3*.22:0);u===from?ctx.moveTo(u,v):ctx.lineTo(u,v)}
   ctx.strokeStyle=j?alpha(c,.75):'#fff4d8';ctx.lineWidth=j?1.6:2.2;ctx.stroke()
  }
  const s=(t*9+k*11)%60;fill(s,0,1.5,30,alpha('#ffffff',.35))
 })
 // The painter's canvas grows a branching timeline.
 lean(829,279,.985,.26,()=>{
  for(let j=0;j<6;j++){
   const p=ease(clamp((t%24)/3.2-j*.8)),n=Math.round(22*p),dir=[0,-1,1,-.5,.6,-1.3][j],from=j*2.2;if(!n)continue
   ctx.beginPath();for(let i=0;i<=n;i++){const u=i/22,x=5+from+u*(56-from),v=37-u*8+dir*u*u*17;i?ctx.lineTo(x,v):ctx.moveTo(x,v)}
   ctx.strokeStyle=['#e8862e','#d8486a','#3a9ac8','#7a50c0','#46a86a','#e0b030'][j];ctx.lineWidth=j?2.6:4;ctx.stroke()
  }
 },-.15,.99)
}
const lampsAt=[[546,545,64],[1059,546,64],[794,664,64],[607,278,58],[803,291,58],[996,281,58]]
function roomLight(t){
 ctx.save();ctx.globalCompositeOperation='lighter'
 lampsAt.forEach(([x,y,r],i)=>glow(x,y,r,'#ffa040',.2+.05*sin(t*2.3+i*2.1)))
 glow(793,439,104,'#ffb030',.3+.09*sin(t*1.4))
 for(let i=0;i<22;i++){ // Dust in the sunbeams.
  const p=(t*.035+i*.137)%1,x=1130-p*170-(i%5)*34,y=330+p*120+(i%7)*13+6*sin(t*.6+i);fill(x,y,2.4,2.4,alpha('#ffe9b8',.6*sin(p*Math.PI)))
 }
 const a=t*.7;dot(793+72*cos(a),437+20*sin(a),sin(a)>-.2?3.4:0,'#fff3c4')
 ctx.restore()
 for(let i=0;i<8;i++)if(sin(t*(1.1+i*.37)+i*2)>.35)fill(1218+i*6.6,466+i*3.2,4,6,alpha('#fff6c8',.55)) // Tape lights.
}
function plate(n){ // One small brass plate for the launches on record.
 if(!n)return
 const s='× '+n;lean(986,378,1,.46,()=>{const w=26+s.length*8;round(0,0,w,20,3,'#e0a83c','#5a2c1c',2);type(s,w/2,15,14,'#3a1a14','JB','center',800)})
}
function world(t,f=null){
 if(!art.room)return
 if(!base)buildRoom()
 if(!cast&&art.cast)buildCast()
 if(!steps&&art.walk)buildSteps()
 ctx.save();ctx.translate(OX,OY);ctx.scale(S,S)
 base();clockHands();board(f?f.days:null);monitors(t);plate(f?.trophies)
 const items=staticItems.slice(),now=t%24
 people=crew.map((who,i)=>{
  const a=pose(who,now)
  if(who.row===5&&f?.carry){const [x,y,dx]=along2(round2,f.progress);Object.assign(a,{x,y,face:(dx||1)*(f.way||1)>0?1:-1,moving:true,parcel:f.color,far:longs(round2)*(f.way>0?f.progress:1-f.progress)})}
  if(!cast)return a
  if(!who.sit)items.push([a.y-.5,()=>shadow(a.x,a.y)])
  items.push([who.sit?a.y:a.y+.5,()=>person(who,a,t,i)]);return a
 })
 const cat=catPosition(t)
 if(cast)items.push([cat.front,()=>catItem(cat,t,f?.pet)])
 items.sort((a,b)=>a[0]-b[0])
 for(const [,drawIt] of items)drawIt()
 roomLight(t)
 ctx.restore()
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
function heavens(t){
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
// Cat path. Down from the desk, across the front of the room, then a curl on the sofa. Share of the way, x, y, how far forward.
const catPath=[[0,738,668,771],[.14,694,776,790],[.34,604,736,790],[.6,520,692,790],[.86,398,622,790],[1,384,508,560]]
let catStart=0,catEnd=0,catAt=-50,catBurst=-50
function catProgress(now){return mix(catStart,catEnd,clamp((now-catAt)/(3.35*Math.abs(catEnd-catStart)||1)))}
function settleCat(now,snap=false){
 catStart=catProgress(now);catEnd=decisions().length?0:1
 catAt=now
 if(snap||paused)catStart=catEnd
}
function catPosition(now){
 const w=catProgress(now)
 let i=0
 while(i<catPath.length-2&&w>catPath[i+1][0])i++
 const [s,x,y,z]=catPath[i],[S2,X,Y,Z]=catPath[i+1]
 const u=clamp((w-s)/(S2-s)),jump=i===0||i===4,pos=[mix(x,X,u),mix(y,Y,u)-(jump?4*u*(1-u)*58:0)]
 return {pos,p:at(...pos),front:max(z,Z),w,rest:w<=0||w>=1,jump:jump&&u>0&&u<1,dir:Math.sign(X-x)*(catEnd===1?1:-1),far:(catEnd===1?0:1e3)+(catEnd===1?1:-1)*(longs(catPath.slice(0,i+1).map(q=>q.slice(1,3)))+Math.hypot(X-x,Y-y)*u)}
}
function catItem(cat,t,isPet){
 const {pos:[x,y],w,rest,jump,dir}=cat,asleep=w===1&&!isPet&&t%9>.6
 if(!jump)shadow(x,y,rest?.7:.8)
 if(rest)figure(6,asleep?3:0,x,y,-1,asleep?Math.round(sin(t*1.8)):0)
 else if(steps&&!jump)walk(6,cat.far,x,y,dir)
 else figure(6,jump?1:1+Math.floor(t*9)%2,x,y,dir,jump?0:-(Math.floor(t*9)%2)*2,jump?.16:0)
 if(asleep)type('z',x+22+sin(t)*5,y-46+cos(t)*5,20,foam,'JB','left',700)
 if(t<catBurst+1.6&&t>=catBurst){
  const h=(t-catBurst)/1.6
  for(let i=0;i<5;i++)heart(x+sin(2*i)*h*52,y-56-h*(28+16*i),10*(1-h))
 }
}
function heart(x,y,k){
 ctx.save();ctx.translate(x,y);ctx.scale(k,k);dot(-.39,-.35,.55,'#ff7292');dot(.39,-.35,.55,'#ff7292')
 poly([[-.9,-.15],[0,.97],[.9,-.15]],'#ff7292');ctx.restore()
}
function envelope(x,y,t){
 ctx.save();ctx.translate(x,y);ctx.rotate(.16*sin(t*3+x*.003))
 glow(0,0,34,'#ffbf51',.53)
 round(-17,-12,34,24,4,'#ffae45','#6c3033',2)
 poly([[-16,-10],[0,4],[16,-10]],'#fff8c6','#c67a40',1.8)
 dot(0,2,4,'#f0573b')
 ctx.restore()
}
let hit=[],chips=[],oldWait=-1,petUntil=-1,voidSky,voidDisc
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
function chip(x,y,name,id,color,hot,k=1){
 ctx.save();ctx.translate(x,y);ctx.scale(k,k);ctx.font='700 21px JB'
 const w=ctx.measureText(name).width+38,chosen=id===hot
 round(-w/2,-22,w,44,15,chosen?color:'#100f20ed',color,2)
 type(name,0,7,21,chosen?ink:color,'JB','center',700)
 chips.unshift([x,y,id,w/2*k,22*k]);ctx.restore()
}
// A label you can see beats whatever stands behind it.
function find(x,y){
 const on=chips.find(([a,b,,w,h])=>Math.abs(x-a)<=w&&Math.abs(y-b)<=h)
 return on?on[2]:hit.find(([a,b,r,,w])=>((x-a)/(w||r))**2+((y-b)/r)**2<1.05)?.[3]
}
function draw(view,t,o={}){
 const size=o.size||1
 ctx.setTransform(size,0,0,size,0,0)
 if(size>res){res=size;deep=nebula=base=cast=steps=null}
 hit=[];chips=[];waiting=o.wait||0;paused=o.pause
 if(oldWait!==waiting){settleCat(t,oldWait===-1);oldWait=waiting}
 if(view==='galaxy'){
   universe(t,o.games||[],o.game,o.hover)
 }else if(view==='void')portal(t,o.count||0)
 else{
   sky(t);heavens(t)
  const counted=(name,id)=>name+((o.counts?.[id]||0)?' · '+o.counts[id]:'')
  if(!art.room){ // No picture: six plain signs, large enough to read at any width. Nothing unseen can be tapped.
   if(signs)stations.forEach(({name,id,c},i)=>chip(300+i%3*420,330+Math.floor(i/3)*250,counted(name,id),id,c,o.hover,o.plain?2.3:1.5))
   return hit
  }
  const run=o.step!=null,back=o.step%2===1
  world(t,{pet:t<petUntil,carry:run,way:back?1:-1,progress:back?o.progress:1-o.progress,color:back?teal:honey,days:o.days,trophies:o.trophies})
  const cat=catPosition(t)
  if(cast){
   if(waiting&&cat.rest&&cat.w===0)alertAt(cat.p[0]+4,cat.p[1]-66,honey,'!')
   hit.push([cat.p[0],cat.p[1]-20,34,'pet'])
  }
  {const [x,y]=at(...casePlace);hit.push([x,y,36,'trophies',50])}
  for(const {name,id,c,hit:[x,y,w,h],tag} of stations){
   hit.push([...at(x,y),h*S,id,w*S])
   if(o.hover===id){ctx.save();ctx.globalCompositeOperation='lighter';glow(...at(x,y),h*1.3,c,.28);ctx.restore()}
   if(!o.plain&&(id!=='mail'||!run))chip(...at(...tag),counted(name,id),id,c,o.hover)
  }
  if(o.fx){
   if(o.fx.what==='live')rocket(o.fx.p,t);else pawStamp(o.fx.p)
  }
  if(run){
    const q=o.progress,[a,b]=back?[[578,470],[1094,470]]:[[1094,470],[578,470]] // Toward whoever the reply is for.
    const pos=p=>{const [x,y]=at(mix(a[0],b[0],p),mix(a[1],b[1],p));return [x,y-190*4*p*(1-p)]}
    for(let j=1;j<21;j++)dot(...pos(clamp(q-.009*j)),(21-j)*.26,alpha(gold,1-j/23))
    const [x,y]=pos(q);envelope(x,y,t)
    label('#'+o.seq,x,y-32,28,foam,'JB')
  }
 }
 return hit
}
let signs=!!pictures
const made={draw,projects,worlds,trunk,ways,pet:t=>{catBurst=t;petUntil=t+1.6},find,forget:()=>{deep=signsOn=null}}
// Asked for once the board is up, so the pictures never hold back the words. The room comes first.
made.load=view=>{
 made.load=()=>{}
 if(pictures||typeof Image==='undefined')return
 const show=()=>{if(!signs&&!art.room){signs=true;made.ready?.()}}
 setTimeout(show,1500) // Slow pictures get the signs until they arrive.
 const names=view==='galaxy'?['space','planets','room','cast','walk']:['room','cast','walk','space','planets'],next=()=>{
  const k=names.shift();if(!k)return
  const pic=new Image
  pic.onload=()=>{art[k]=pic;if(k==='space')deep=nebula=null;made.ready?.();next()}
  pic.onerror=()=>{if(k==='room')show();next()}
  pic.src='office/'+k+'.webp'
 }
 next()
}
return made
}
if(typeof module!=='undefined')module.exports=studioScene
