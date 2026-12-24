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
// A small ship circles the planet somebody is working on. Red is Claude, teal is ChatGPT.
function ship(x,y,face,col,t){
 glow(x,y,42,col,.45)
 for(let i=1;i<9;i++)speck(x-face*(28+i*5),y+(i%2)*2,i<4?4:2,alpha('#ffb65c',1-i/9))
 ctx.save();ctx.translate(x,y);if(face<0)ctx.scale(-1,1);poly([[-26,-5],[-26,5],[-38-4*sin(t*21),0]],'#ff892e');poly([[-26,-3],[-26,3],[-33-2*sin(t*24),0]],'#fff0b8');prop(col===SIDES.gpt?5:4,0,0,.27,1);ctx.restore()
}
// The painted things of office/props.webp: 0 tree, 1 presents, 2 snowman, 3 pumpkin, 4 red ship, 5 teal ship, 6 rocket, 7 envelope.
function prop(i,x,y,k,middle){if(!art.props)return;const w=300*k;ctx.imageSmoothingQuality='high';ctx.drawImage(art.props,i%4*300,Math.floor(i/4)*300,300,300,x-w/2,y-(middle?w/2:w),w,w)}
const orbit=(i,n,x,y,t)=>{const a=t*(.62+i%3*.09)+i*2.1+n*2.4;return [x+92*cos(a),y+34*sin(a)-10*cos(a),-Math.sign(sin(a))||1,sin(a)]}
function universe(t,games,active,hover,ships=[],quiet=false){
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
 if(!quiet)ctx.drawImage(signsOn,0,0,W,H)
 worlds.forEach(([x,y],i)=>{
  const lit=hover==='game:'+i,on=lit||active===i,k=lit?1.08:1,by=y+sin(t*.8+i*2.4)*4,you=games[i]?.you||0
  const crew=ships.filter(s=>s.game===i).slice(0,3).map((s,n)=>[...orbit(i,n,x,by,t),SIDES[s.side]||foam])
  if(crew.length&&!on)glow(x,by,116,crew[0][4],.34+.12*sin(t*1.8+i))
  if(on)glow(x,by,122,'#ffc46a',.75)
  for(const [a,b,f,z,c] of crew)if(z<0)ship(a,b,f,c,t)
  if(art.planets)ctx.drawImage(art.planets,i%7*PW,Math.floor(i/7)*PH,PW,PH,x-PW/2*k,by-PH/2*k,PW*k,PH*k)
  else{dot(x,by,62,'#1a1030');dot(x,by,58,family(x));dot(x+9,by+9,49,'#2a1a4acc')}
  for(const [a,b,f,z,c] of crew)if(z>=0)ship(a,b,f,c,t)
  if(you)alertAt(x+56,by-62,'#ffb25e',String(you))
  hit.push([x,y+8,96,'game:'+i,88])
 })
 const drift=sin(t*1.06)*4,near=hover==='office',k=near?.348:.33
 ctx.save();ctx.translate(720,430+drift)
 glow(0,20,250,'#ffb45a',near?.5:.24)
 ctx.scale(k,k);ctx.translate(-720,-450)
 if(art.room)world(1.5+1.43*sin(.61*t))
 ctx.restore()
 if(!quiet)label('Open Office  ›',720,606+drift,22,'#ffda9e','JB','center',700)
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
// The office is one painting, office/hall.webp, 1586 wide and 992 high. Everything that moves or carries live facts is drawn over it.
// Places are written in pixels of that painting. px() turns them into the room's own units, in which a person is 142 tall: Z units to a pixel.
const Z=1.35,px=(...p)=>p.map(v=>v*Z)
const RW=1586*Z,RH=992*Z,OX=22,OY=-5,S=.915/Z,CW=160,CH=176,FEET=168
const at=(x,y)=>[OX+S*x,OY+S*y]
const stations=[
 {name:'Art',id:'star:12',c:pink,hit:px(480,190,56,52),tag:px(540,104)},
 {name:'Claude',id:'claude',c:honey,hit:px(285,385,74,56),tag:px(170,508)},
 {name:'ChatGPT',id:'gpt',c:teal,hit:px(670,385,74,56),tag:px(636,476)},
 {name:'Spitz',id:'decisions',c:foam,hit:px(778,728,74,56),tag:px(772,816)},
 {name:'Files',id:'projects',c:foam,hit:px(340,200,80,60),tag:px(268,92)},
 {name:'Mail',id:'mail',c:gold,hit:px(520,440,40,52),tag:px(462,516)}
]
const casePlace=px(580,198)
// The nine desks: the middle of the monitor, and how large the desk is painted. Claude, ChatGPT and Spitz first.
const desks=[[273,372,1],[657,378,.99],[765,715,.98],[1135,715,.99],[745,580,.93],[1228,642,.97],[1135,576,.96],[674,642,.93],[472,250,1]]
// What stands in front of whoever sits there: desk, monitor and lamp, seen from the middle of the monitor.
const DESK=[-63,9,-47,-1,-47,-12,-42,-24,-29,-24,-24,-11,-23,-17,-11,-23,-6,-23,20,-13,24,-10,24,9,19,16,52,27,53,32,49,36,49,57,16,74,10,74,-62,44]
const fronts=desks.map(([x,y,k])=>[(y+66*k)*Z,DESK.map((v,i)=>((i%2?y:x)+v*k)*Z)])
// The burger, for whoever walks behind it.
const BURGER=[904,600,914,586,930,577,950,574,970,578,985,590,989,604,986,618,980,626,986,640,980,656,992,664,992,686,980,694,948,699,914,694,900,686,900,664,912,654,908,640,914,626,904,616]
fronts.push([698*Z,BURGER.map(v=>v*Z)])
const chair=([x,y,k])=>px(x+37*k,y+46*k)
let people=[],cast=null
// Who works here. A place to be, by the second: time, x, y, facing (1 is right), and b for back turned.
const crew=[
 {row:1,sit:1,way:[[0,...chair(desks[0]),-1]]},
 {row:2,sit:1,way:[[0,...chair(desks[1]),-1]]},
 {row:0,sit:1,way:[[0,...chair(desks[2]),-1]]},
 {row:3,way:[[0,...px(462,240),1,1]]},
 {row:4,way:[[0,385,242,-1,1],[8,385,242,-1,1],[10.1,300,286,-1,1],[16,300,286,-1,1],[18.1,385,242,-1,1],[24,385,242,-1,1]].map(([t,x,y,...r])=>[t,...px(x,y),...r])},
 {row:5,way:[[0,520,466,-1],[10,520,466,-1],[10.5,541,474,1],[15,541,474,1],[15.5,520,466,-1],[24,520,466,-1]].map(([t,x,y,...r])=>[t,...px(x,y),...r])}
]
const round2=[[350,438],[392,462],[467,478],[540,474],[592,452]].map(p=>px(...p)) // In front of the brass machine, from Claude to ChatGPT.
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
// Everyone else at work: whoever checked in. The free desks fill first. A place is theirs while they are here.
const spots=[...desks.slice(3).map(d=>[...chair(d),-1]),...[[752,308,-1],[980,872,-1],[975,575,-1],[1080,858,-1],[548,700,1],[1145,495,-1],[235,470,1],[955,490,1,1],[1318,668,1,1]].map(([x,y,...r])=>[...px(x,y),...r])]
// Eight people: 0 inventor, 1 builder, 2 skater, 3 clockmaker, 4 astronomer, 5 mechanic, 6 musician, 7 gardener.
// Some games always get the same one. The rest take whoever is least used, and a double stands as far away as it can.
const fits={11:3,12:0,14:6,15:5,16:1,17:7,18:2,19:4}
// The ways through the office: open floor between the desks, in pixels of the painting. The first fifteen are the places above.
const floor=[...spots.map(([x,y])=>[x/Z,y/Z]),[1222,778],[1312,706],[1150,820],[1040,815],[860,815],[850,690],[772,680],[850,575],[905,530],[1050,640],[1200,572],[790,520],[745,445],[748,395],[620,290],[560,300],[600,500],[400,490],[770,822],[668,776],[590,725],chair(desks[2]).map(v=>v/Z),[1388,672],[722,345],[960,800],[1015,540],[1140,538]] // 36 is Spitz's chair, 37 the burger grill.
// Nobody stands on a road that leads on: places are the ends of side roads, so walkers pass by and not through.
const ROADS=[[0,15],[15,16],[2,16],[16,14],[16,37],[15,17],[17,18],[17,9],[18,39],[39,7],[39,19],[18,24],[19,20],[36,19],[20,21],[21,4],[20,22],[1,22],[22,23],[23,13],[23,40],[40,8],[40,24],[40,41],[41,11],[41,25],[25,3],[22,26],[26,27],[27,28],[28,38],[38,6],[38,29],[29,30],[30,5],[27,31],[31,32],[32,12],[19,33],[33,34],[34,35],[35,10]]
const DOOR=22,VISITS=[[13,8,10],[14,11,6]] // Where newcomers step out, and where each of the two strollers likes to go.
function route(a,b){ // The shortest way, by plain Dijkstra on three dozen points.
 const far=floor.map((_,i)=>i===a?0:Infinity),from=[],open=new Set(floor.keys())
 while(open.size){
  const i=[...open].reduce((m,k)=>far[k]<far[m]?k:m);open.delete(i);if(i===b)break
  for(const [u,v] of ROADS)if(u===i||v===i){const k=u===i?v:u,d=far[i]+Math.hypot(floor[i][0]-floor[k][0],floor[i][1]-floor[k][1]);if(d<far[k]){far[k]=d;from[k]=i}}
 }
 const way=[b];while(way[0]!==a){if(from[way[0]]==null)return null;way.unshift(from[way[0]])}
 return way.map(i=>px(...floor[i]))
}
// Two people at a time leave their desk, go somewhere, stay a while and walk back. Newcomers step out of a door of light.
const PACE=95,TURN=40,arrivals=new Map(),strolls=[null,null];let known=null,before=0
const homeward=(trip,t)=>{if(t<trip.leave){trip.turn=min(longs(trip.way),(t-trip.from)*PACE);trip.leave=t}}
function errands(guests,t){
 if(!guests.length||!strides)return // Nobody to see yet, or no steps to walk with. Whoever is here when that changes is already in place.
 const keys=new Set(guests.map(c=>c.key)),lively=t>=before&&t-before<2 // After a long gap everyone is simply in place.
 if(known&&lively&&!paused)for(const c of guests)if(!known.has(c.key)&&c.state!=='asleep')arrivals.set(c.key,{from:t,way:route(DOOR,places.get(c.key))})
 for(const [k,a] of arrivals)if(!keys.has(k)||!lively||t-a.from>1.2+longs(a.way)/PACE)arrivals.delete(k)
 known=keys;before=t
 strolls.forEach((trip,lane)=>{
  const clock=t/TURN+lane*.5,n=Math.floor(clock),u=(clock-n)*TURN
  if(trip&&(trip.n!==n||!keys.has(trip.key)||!lively))strolls[lane]=trip=null
  if(trip&&(guests.some(c=>c.key===trip.key&&c.state!=='working')||[...places.values()].includes(trip.goal)))homeward(trip,t) // Tired, stuck, or the place is taken: back to the desk.
  if(trip||u>1.5||paused)return
  const r=rand(n*7919+lane*131+7),taken=new Set(places.values()),other=strolls[1-lane];r()
  const free=guests.filter(c=>c.state==='working'&&places.get(c.key)<13&&!arrivals.has(c.key)&&c.key!==other?.key),goals=VISITS[lane].filter(i=>!taken.has(i))
  if(!free.length||!goals.length)return
  const c=free[Math.floor(r()*free.length)],goal=goals[Math.floor(r()*goals.length)],way=route(places.get(c.key),goal),L=longs(way)
  if(L/PACE<TURN/2-3)strolls[lane]={n,key:c.key,goal,way,from:t,leave:t+TURN-2-L/PACE,turn:L}
 })
}
// Where a worker is right now.
function whereabouts(c,t){
 const [x,y,face,back]=spots[places.get(c.key)],home={x,y,face,back:back&&c.state==='working',desk:places.get(c.key)<6}
 if(!strides)return home
 const on=(way,gone,length)=>{const [X,Y,dx]=along2(way,gone/length);return {x:X,y:Y,face:Math.sign(dx)||1,moving:true,far:gone}}
 const come=arrivals.get(c.key),trip=strolls.find(q=>q?.key===c.key)
 if(come){const u=t-come.from-1.2;if(u<0)return {x:come.way[0][0],y:come.way[0][1],face:-1,fade:clamp(1+u*1.4)};return on(come.way,u*PACE,longs(come.way))}
 if(trip){
  const L=longs(trip.way),[X,Y,f,b]=spots[trip.goal],out=(t-trip.from)*PACE,left=trip.turn-(t-trip.leave)*PACE
  if(t<trip.leave)return out<L?on(trip.way,out,L):{x:X,y:Y,face:f,back:b}
  if(left>0)return on(trip.way.slice().reverse(),L-left,L)
 }
 return home
}
// Spitz works, and every minute and a half goes for a burger.
const LUNCH=90;let spitz=null,lunch=null
function buildSpitz(){const w=art.spitz.width/6,h=art.spitz.height/2;spitz=Array.from({length:12},(_,i)=>lift(0,0,CW,CH,()=>ctx.drawImage(art.spitz,i%6*w,Math.floor(i/6)*h,w,h,0,0,CW,CH)))}
function boss(t){
 lunch??=route(36,37);const L=longs(lunch),out=L/PACE,u=t%LUNCH-30,go=(way,gone)=>{const [x,y,dx]=along2(way,gone/L);return {x,y,face:Math.sign(dx)||-1,moving:true,far:gone}}
 const [x,y]=lunch[0],[X,Y]=lunch[lunch.length-1]
 return u<0||u>=2*out+14?{x,y,face:-1,desk:true}:u<out?go(lunch,u*PACE):u<out+14?{x:X,y:Y,face:-1,eats:true}:go(lunch.slice().reverse(),(u-out-14)*PACE)
}
function spitzAt(a,t,glad){
 const i=a.moving?Math.floor(a.far/19)%6:glad?10:a.eats?11:8,bob=a.moving?0:glad?-Math.abs(Math.round(9*sin(t*5))):Math.round(sin(t*(a.eats?4.2:3.1)))
 if(i!==8)shadow(a.x,a.y);ctx.save();ctx.translate(a.x,a.y+bob-(i===8?8:0));if(a.face>0)ctx.scale(-1,1);ctx.translate(-CW/2,-FEET);spitz[i]();ctx.restore()
}
function doorway(x,y,p){ // A tall frame of amber light: it opens, someone steps out, it closes.
 const w=34*min(1,p*5,(1-p)*5),h=160;if(w<1)return
 glow(x,y-70,130,'#ffb45a',.5*w/34);fill(x-w-5,y-h-5,w*2+10,h+7,'#ff9a3c');fill(x-w,y-h,w*2,h,'#ffe2a0');fill(x-w*.6,y-h+10,w*1.2,h-10,'#fff8e0')
}
let looks=null,strides=null,poses=null,places=new Map(),wears=new Map(),stands=new Map()
function buildLooks(){const w=art.crew.width/8,h=art.crew.height/2;looks=Array.from({length:16},(_,i)=>lift(0,0,CW,CH,()=>ctx.drawImage(art.crew,i%8*w,Math.floor(i/8)*h,w,h,0,0,CW,CH)))}
function buildPoses(){const w=art.poses.width/8,h=art.poses.height/3;poses=Array.from({length:24},(_,i)=>lift(0,0,CW,CH,()=>ctx.drawImage(art.poses,i%8*w,Math.floor(i/8)*h,w,h,0,0,CW,CH)))}
function buildStrides(){const w=art.crewwalk.width/6,h=art.crewwalk.height/8;strides=Array.from({length:48},(_,i)=>lift(0,0,CW,CH,()=>ctx.drawImage(art.crewwalk,i%6*w,Math.floor(i/6)*h,w,h,0,0,CW,CH)))}
function seat(crew){
 if(!crew.length)return [] // A board that blinks: everyone keeps their place until it is back.
 const here=new Set(crew.map(c=>c.key));for(const k of places.keys())if(!here.has(k)){places.delete(k);wears.delete(k)}
 for(const c of crew)if(!places.has(c.key)){const used=new Set(places.values()),i=[...spots.keys()].filter(i=>!used.has(i)).sort((a,b)=>strolls.some(q=>q?.goal===a)-strolls.some(q=>q?.goal===b)||a-b)[0]??-1;if(i>=0)places.set(c.key,i)}
 const inside=crew.filter(c=>places.has(c.key)),fresh=inside.filter(c=>!wears.has(c.key))
 for(const c of fresh)if(fits[c.game]!=null&&![...wears.values()].includes(fits[c.game]))wears.set(c.key,fits[c.game])
 for(const c of fresh)if(!wears.has(c.key)){
  const [x,y]=spots[places.get(c.key)],twins=i=>[...wears].filter(([,l])=>l===i).map(([k])=>spots[places.get(k)])
  const score=i=>{const t=twins(i);return t.length*1e4-min(9e3,...t.map(([a,b])=>Math.hypot(a-x,b-y)))}
  wears.set(c.key,[0,1,2,3,4,5,6,7].sort((a,b)=>score(a)-score(b)||a-b)[0])
 }
 return inside
}
const SIDES={claude:'#ff6b66',gpt:'#57e4cc',spitz:honey}
// Overhead: the planet of the game, or a star for everything else. Awake it floats, asleep there is a z.
function bubble(c,x,y,t,lit){
 const up=c.state==='asleep'?0:Math.round(2*sin(t*2.4+x)),k=lit?1.12:1
 ctx.save();ctx.translate(x,y+up);ctx.scale(k,k)
 poly([[-7,24],[7,24],[0,35]],'#100f20');round(-32,-30,64,56,14,'#100f20f2',SIDES[c.side]||foam,3)
 if(c.state==='asleep')type('z z',0,6,22,foam,'JB','center',700)
 else if(art.planets&&c.game>=0){ctx.imageSmoothingQuality='high';ctx.drawImage(art.planets,c.game%7*PW,Math.floor(c.game/7)*PH,PW,PH,-23,-29,46,53)}
 else star(0,-2,19,SIDES[c.side]||foam)
 ctx.restore()
 if(c.state==='needs')alertAt(x+30,y-30,honey,'!')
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
 if(a.parcel){ctx.save();ctx.translate(a.x+(a.face>0?20:-20),a.y-52);glow(0,0,40,a.parcel,.6);prop(7,0,0,.27,1);ctx.restore()}
}
// A flat picture that leans with a wall or a screen: corner, step for one pixel across, step for one pixel down.
function lean(x,y,ax,ay,fn,bx=0,by=1){ctx.save();ctx.translate(x,y);ctx.transform(ax,ay,bx,by,0,0);fn();ctx.restore()}
function board(days){
 if(days==null)return
 lean(...px(92.7,276),.77,-.27,()=>{
  type('JAN 11',49,20,15,'#ffcf9a','JB','center',700)
  type(days?String(days):'TODAY',49,days?49:46,days?34:26,'#ffe08a','JB','center',800)
  if(days)type(days===1?'DAY':'DAYS',49,64,13,'#ffcf9a','JB','center',700)
 },0,.66)
}
function clockHands(){
 const now=new Date,m=now.getMinutes()/60,h=(now.getHours()%12+m)/12
 lean(...px(185.3,224),.62,-.24,()=>{
  for(let i=0;i<12;i++){const a=i*tau/12;dot(40*sin(a),-46*cos(a),i%3?1.6:3,'#8a5a34')}
  ctx.lineCap='round'
  for(const [a,l,w] of [[h*tau,24,6],[m*tau,37,4.5]]){line(-5*sin(a),5*cos(a),l*sin(a),-l*1.1*cos(a),'#5a1a20',w+2.5);line(-5*sin(a),5*cos(a),l*sin(a),-l*1.1*cos(a),'#c03a30',w)}
  dot(0,0,5.5,'#5a1a20');dot(0,0,3.6,'#e8674a')
 },0,.74)
}
// The screens face whoever sits there. What shows from here is their light on the face and hands, each in its own color.
const screens=desks.map(([x,y,k],i)=>[...px(x+24*k,y-10*k),['#ffb25e','#57e4cc','#ffd98b','#7be8a0','#c9a0ff','#7fd0ff','#ff9ec0','#ffb25e','#7be8a0'][i],i+1])
function screen([x,y,c,k],t){ctx.save();ctx.globalCompositeOperation='lighter';glow(x,y,46,c,.34+.07*sin(t*1.7+k*2)+.04*sin(t*5.3+k));ctx.restore()}
function easel(t){
 // The painter's canvas grows a branching timeline.
 lean(...px(485,155),.72,.17,()=>{
  for(let j=0;j<6;j++){
   const p=ease(clamp((t%24)/3.2-j*.8)),n=Math.round(22*p),dir=[0,-1,1,-.5,.6,-1.3][j],from=j*2.2;if(!n)continue
   ctx.beginPath();for(let i=0;i<=n;i++){const u=i/22,x=5+from+u*(56-from),v=37-u*8+dir*u*u*17;i?ctx.lineTo(x,v):ctx.moveTo(x,v)}
   ctx.strokeStyle=['#e8862e','#d8486a','#3a9ac8','#7a50c0','#46a86a','#e0b030'][j];ctx.lineWidth=j?2.6:4;ctx.stroke()
  }
 },-.16,.8)
}
const lampsAt=[...desks.map(([x,y,k])=>[...px(x-37*k,y-12*k),60]),...[[272,200],[459,118],[497,110],[750,220],[938,332],[1068,380],[1202,442],[1407,538]].map(([x,y])=>[...px(x,y),56])]
const arcade=[[942,405,'#ffbe50'],[980,395,'#6eebff'],[1024,388,'#ff82c8']].map(([x,y,c])=>[...px(x,y),c])
function roomLight(t){
 const [bx,by]=px(466,323)
 ctx.save();ctx.globalCompositeOperation='lighter'
 lampsAt.forEach(([x,y,r],i)=>glow(x,y,r,'#ffa040',.17+.05*sin(t*2.3+i*2.1)))
 glow(bx,by,90,'#ffb030',.3+.09*sin(t*1.4))
 arcade.forEach(([x,y,c],i)=>glow(x,y,42,c,.3+.12*sin(t*1.9+i*2.2)))
 for(const [ox,oy] of [px(735,225),px(1130,425)])for(let i=0;i<22;i++){ // Dust in the light from the windows.
  const p=(t*.035+i*.137)%1,x=ox-p*150-(i%5)*34,y=oy+p*110+(i%7)*13+6*sin(t*.6+i);fill(x,y,2.6,2.6,alpha('#ffe9b8',.6*sin(p*Math.PI)))
 }
 const a=t*.7;dot(bx+66*cos(a),by+18*sin(a),sin(a)>-.2?3.4:0,'#fff3c4')
 ctx.restore()
 const [lx,ly]=px(779,296);for(let i=0;i<8;i++)if(sin(t*(1.1+i*.37)+i*2)>.35)fill(lx+i*5,ly+i*2.2,3,5,alpha('#fff6c8',.55)) // Tape lights.
}
function plate(n){ // One small brass plate for the launches on record.
 if(!n)return
 const s='× '+n;lean(...px(556,214),.8,.37,()=>{const w=26+s.length*8;round(0,0,w,20,3,'#e0a83c','#5a2c1c',2);type(s,w/2,15,14,'#3a1a14','JB','center',800)})
}
function world(t,f=null){
 if(!art.room)return
 if(!base)buildRoom()
 if(!cast&&art.cast)buildCast()
 if(!steps&&art.walk)buildSteps()
 if(!looks&&art.crew)buildLooks()
 if(!strides&&art.crewwalk)buildStrides()
 if(!poses&&art.poses)buildPoses()
 if(!spitz&&art.spitz)buildSpitz()
 ctx.save();ctx.translate(OX,OY);ctx.scale(S,S)
 base();clockHands();board(f?f.days:null);easel(t);plate(f?.trophies)
 const items=staticItems.map(([y,piece],i)=>[y,()=>{piece();if(screens[i])screen(screens[i],t)}]),now=t%24
 people=crew.map((who,i)=>{
  if(who.row===0&&spitz){const a=boss(t);items.push([a.y,()=>spitzAt(a,t,f?.cheer&&!a.moving)]);return a}
  const a=pose(who,now)
  if(who.row===5&&f?.carry){const [x,y,dx]=along2(round2,f.progress);Object.assign(a,{x,y,face:(dx||1)*(f.way||1)>0?1:-1,moving:true,parcel:f.color,far:longs(round2)*(f.way>0?f.progress:1-f.progress)})}
  if(!cast)return a
  if(!who.sit)items.push([a.y-.5,()=>shadow(a.x,a.y)])
  items.push([who.sit?a.y:a.y+.5,()=>person(who,a,t,i)]);return a
 })
 const guests=looks&&f?seat(f.crew||[]):[];if(f){errands(guests,t);stands.clear()} // The small room in the Galaxy leaves everyone where they are.
 for(const c of guests){
  const a=whereabouts(c,t),down=c.state==='asleep'&&!a.moving,look=wears.get(c.key),glad=f?.cheer&&poses&&!down&&!a.moving
  // Asleep on the floor, cheering at a launch, typing at a desk, or simply standing.
  const pose=glad?16:poses&&down?8:poses&&a.desk&&!a.moving?0:null,low=pose===8?a.desk?-14:0:pose===0?-8:0
  const bob=a.moving?0:glad?-Math.abs(Math.round(9*sin(t*5+a.x))):pose===8?0:Math.round((pose===0?.9:1.3)*sin(t*(pose===0?3.4:2)+a.x))
  stands.set(c.key,[a.x,a.y+(pose===8?34+low:0)])
  items.push([a.y,()=>{if(!(a.desk&&pose!==16))shadow(a.x,a.y);ctx.save();ctx.translate(a.x,a.y+low+bob);if(a.face>0)ctx.scale(-1,1);ctx.translate(-CW/2,-FEET);ctx.globalAlpha=down&&!poses?.72:a.fade??1;(a.moving?strides[look*6+Math.floor(a.far/19)%6]:pose!=null?poses[look+pose]:looks[look+(a.back?8:0)])();ctx.restore()}])
 }
 for(const a of arrivals.values()){const p=(t-a.from)/2.6,[x,y]=a.way[0];if(p<1)items.push([y-1,()=>doorway(x,y,p)])}
 const cat=catPosition(t)
 if(cast)items.push([cat.front,()=>catItem(cat,t,f?.pet,f?.season)])
 if(f?.season==='winter'){const [x,y]=px(392,532),[a,b]=px(338,512),[u,v]=px(880,880);items.push([y,()=>pine(x,y,t)],[b,()=>{oval(a,b-6,44,13,'#1a0a2055');prop(1,a,b,.4)}],[v,()=>{oval(u,v-5,36,11,'#1a0a2055');prop(2,u,v,.5)}])}
 if(f?.season==='pumpkins')for(const [i,j,k] of [[392,532,.42],[350,522,.27],[880,880,.36],[922,898,.24]]){const [x,y]=px(i,j);items.push([y,()=>{oval(x,y-5,120*k,34*k,'#1a0a2055');prop(3,x,y,k);ctx.save();ctx.globalCompositeOperation='lighter';glow(x,y-90*k,190*k,'#ff9a2e',.2+.07*sin(t*3+i));ctx.restore()}])}
 items.sort((a,b)=>a[0]-b[0])
 for(const [,drawIt] of items)drawIt()
 if(f?.season==='winter')garland(t)
 roomLight(t)
 for(const c of guests){const [x,y]=stands.get(c.key);bubble(c.state==='asleep'&&whereabouts(c,t).moving?{...c,state:'waiting'}:c,x,y-178,t,f.hover==='crew:'+c.key)}
 ctx.restore()
}
// December and the first days of January: lights on the beams, a small tree, snow on the roof line and in the sky.
const beams=[[[78,226],[446,46]],[[470,46],[848,220]],[[880,256],[1438,506]]].map(b=>b.map(p=>px(...p))),BULBS=['#ff5a4e','#ffd24a','#5fe08a','#5fc8ff','#ff8ad0']
function garland(t){
 let n=0
 for(const [[a,b],[c,d]] of beams)for(let i=0;i<=15;i++,n++){
  const u=i/15,x=mix(a,c,u),y=mix(b,d,u)+14+9*sin(u*Math.PI*5)**2,on=.55+.45*sin(t*1.7+n*1.9),col=BULBS[n%5]
  if(i<15){const v=(i+1)/15;line(x,y,mix(a,c,v),mix(b,d,v)+14+9*sin(v*Math.PI*5)**2,'#1f3a2a',2.5)}
  glow(x,y+5,17,col,.5*on);fill(x-4,y,8,10,col);fill(x-2,y+2,3,3,'#fff8e0')
 }
}
function pine(x,y,t){
 oval(x,y-6,40,12,'#1a0a2055');prop(0,x,y,.64);if(!art.props)return
 for(const [i,[a,b]] of [[-44,-86],[2,-92],[40,-104],[54,-78],[-16,-122],[24,-132],[8,-150],[-4,-70]].entries())glow(x+a,y+b,14,BULBS[i%5],.3+.3*sin(t*1.5+i*2.2))
 glow(x,y-172,34,'#ffd24a',.5+.15*sin(t*1.3))
}
// New Year: slow bursts over the roof, one at a time. They swell and fade, and never blink.
function fireworks(t){
 for(let i=0;i<2;i++){
  const u=t/4.6+i*.5,n=Math.floor(u),p=u-n,r=rand(n*7+i*91+3),x=130+r()*1180,y=70+r()*190,c=BULBS[Math.floor(r()*5)],e=1-(1-min(1,p*1.6))**3,a=max(0,1-p*1.15)
  glow(x,y,90+90*e,c,.35*a)
  for(let k=0;k<26;k++){const v=k*tau/26,q=(.62+.38*(k%3)/2)*150*e;for(let j=0;j<4;j++)speck(x+cos(v)*(q-j*9),y+sin(v)*(q-j*9)+46*p*p,j?3:5,alpha(j<2?'#fff6dc':c,a*(1-j*.22)))}
 }
}
const flakes=(()=>{const r=rand(2412);return Array.from({length:120},()=>[r()*W,r()*H,16+r()*26,r()*tau,r()<.3?4:2])})()
function snow(t){for(const [x,y,v,p,z] of flakes)speck((x+14*sin(t*.5+p)+W)%W,(y+t*v)%H,z,'#f4f8ffb8')}
// p runs 0 to 1. The rocket climbs past the right edge of the room, in front of the sky.
function rocket(p,t){
 const k=clamp((p-.18)/.82),x=1392+26*sin(k*2.2),y=700-880*k*k,shake=p<.18?sin(t*60)*1.5:0
 for(let i=0;i<34;i++){
  const back=i/34,q=max(0,k-back*.3),px=1392+26*sin(q*2.2)+sin(i*7.3)*(5+back*34),py=700-880*q*q+52+back*22
  dot(px,py,3+back*15,alpha(i%3?'#e8dcd2':'#ffb46b',.30*(1-back)*clamp(p*8)))
 }
 ctx.save();ctx.translate(x+shake,y);glow(0,66,62,'#ff892e',.8)
 poly([[-14,52],[14,52],[0,92+10*sin(t*22)]],'#ff892e');poly([[-8,52],[8,52],[0,74+6*sin(t*25)]],'#fff0b8');prop(6,0,0,.42,1);ctx.restore()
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
// Cat path. Down from Spitz's desk, around the next one, then a curl on the teal sofa. Share of the way, x, y, how far forward.
const catPath=[[0,738,742,790],[.14,692,780,790],[.4,622,748,748],[.62,588,694,694],[.84,602,640,640],[1,588,592,600]].map(([w,...p])=>[w,...px(...p)])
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
function catItem(cat,t,isPet,season){
 const {pos:[x,y],w,rest,jump,dir}=cat,asleep=w===1&&!isPet&&t%9>.6
 if(!jump)shadow(x,y,rest?.7:.8)
 if(rest)figure(6,asleep?3:0,x,y,-1,asleep?Math.round(sin(t*1.8)):0)
 else if(steps&&!jump)walk(6,cat.far,x,y,dir)
 else figure(6,jump?1:1+Math.floor(t*9)%2,x,y,dir,jump?0:-(Math.floor(t*9)%2)*2,jump?.16:0)
 if(season==='winter'&&rest&&!asleep&&w===0){poly([[x-27,y-60],[x-1,y-60],[x-8,y-84]],'#c8302c','#4a1420',2);round(x-30,y-64,32,8,4,'#fff6ea');dot(x-7,y-85,5,'#fff6ea')}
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
function envelope(x,y,t){ctx.save();ctx.translate(x,y);ctx.rotate(.16*sin(t*3+x*.003));glow(0,0,44,'#ffbf51',.53);prop(7,0,0,.36,1);ctx.restore()}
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
 const size=o.size||1,k=o.cam?.k||1
 ctx.setTransform(size,0,0,size,0,0)
 // The camera of the big-screen show. It never shows past the edge of the picture.
 if(k>1){const x=min(W-W/k,max(0,o.cam.x-W/k/2)),y=min(H-H/k,max(0,o.cam.y-H/k/2));ctx.setTransform(size*k,0,0,size*k,-x*k*size,-y*k*size)}
 if(size>res){res=size;deep=nebula=base=cast=steps=looks=strides=poses=spitz=null}
 hit=[];chips=[];waiting=o.wait||0;paused=o.pause
 if(oldWait!==waiting){settleCat(t,oldWait===-1);oldWait=waiting}
 if(view==='galaxy'){
   universe(t,o.games||[],o.game,o.hover,o.ships||[],o.quiet)
   if(o.season==='winter')snow(t)
 }else if(view==='void')portal(t,o.count||0)
 else{
   sky(t);heavens(t);if(o.party&&!paused)fireworks(t);if(o.season==='winter')snow(t)
  const counted=(name,id)=>name+((o.counts?.[id]||0)?' · '+o.counts[id]:'')
  if(!art.room){ // No picture: six plain signs, large enough to read at any width. Nothing unseen can be tapped.
   if(signs)stations.forEach(({name,id,c},i)=>chip(300+i%3*420,330+Math.floor(i/3)*250,counted(name,id),id,c,o.hover,o.plain?2.3:1.5))
   return hit
  }
  const run=o.step!=null,back=o.step%2===1
  world(t,{pet:t<petUntil,carry:run,way:back?1:-1,progress:back?o.progress:1-o.progress,color:back?teal:honey,days:o.days,trophies:o.trophies,crew:o.crew,season:o.season,hover:o.hover,cheer:!!o.fx&&o.fx.p>.12})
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
  if(looks){ // Bubbles first, then the people themselves, then whatever stands behind them.
   const here=(o.crew||[]).filter(c=>stands.has(c.key)).map(c=>[...at(...stands.get(c.key)),'crew:'+c.key])
   hit.unshift(...here.map(([x,y,id])=>[x,y-S*160,29,id]),...here.map(([x,y,id])=>[x,y-S*62,60,id,38]))
  }
  if(o.fx){
   if(o.fx.what==='live')rocket(o.fx.p,t);else pawStamp(o.fx.p)
  }
  if(run){
    const q=o.progress,[a,b]=back?[px(310,322),px(692,328)]:[px(692,328),px(310,322)] // Toward whoever the reply is for.
    const pos=p=>{const [x,y]=at(mix(a[0],b[0],p),mix(a[1],b[1],p));return [x,y-190*4*p*(1-p)]}
    for(let j=1;j<21;j++)dot(...pos(clamp(q-.009*j)),(21-j)*.26,alpha(gold,1-j/23))
    const [x,y]=pos(q);envelope(x,y,t)
    label('#'+o.seq,x,y-32,28,foam,'JB')
  }
 }
 return hit
}
let signs=!!pictures
const made={draw,projects,trophies:at(...casePlace),boss:()=>people[2],wearing:()=>Object.fromEntries(wears),spotOf:k=>stands.has(k)?at(...stands.get(k)):null,roads:()=>({floor,ROADS,route,spots:spots.length}),worlds,trunk,ways,pet:t=>{catBurst=t;petUntil=t+1.6},find,forget:()=>{deep=signsOn=null}}
// Asked for once the board is up, so the pictures never hold back the words. The room comes first.
made.load=view=>{
 made.load=()=>{}
 if(pictures||typeof Image==='undefined')return
 const show=()=>{if(!signs&&!art.room){signs=true;made.ready?.()}}
 setTimeout(show,1500) // Slow pictures get the signs until they arrive.
 const names=view==='galaxy'?['space','planets','props','room','cast','spitz','walk','crew','crewwalk','poses']:['room','cast','spitz','walk','crew','crewwalk','poses','props','planets','space'],next=()=>{
  const k=names.shift();if(!k)return
  const pic=new Image
  pic.onload=()=>{art[k]=pic;if(k==='space')deep=nebula=null;made.ready?.();next()}
  pic.onerror=()=>{if(k==='room')show();next()}
  pic.src='office/'+(k==='room'?'hall':k)+'.webp'
 }
 next()
}
return made
}
if(typeof module!=='undefined')module.exports=studioScene
