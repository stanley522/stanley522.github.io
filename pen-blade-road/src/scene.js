/* ---------- 行道 places: the bamboo path and the tide beach, in road units (about the same as the dojo's) ---------- */
const RS=(()=>{
const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v;
const segD=(x,y,[ax,ay,bx,by])=>{const dx=bx-ax,dy=by-ay,t=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy),0,1);return Math.hypot(x-ax-dx*t,y-ay-dy*t)};
const WATERX=y=>380+26*Math.sin(y/70)+10*Math.sin(y/23+1.3);
const SCENES={
  bamboo:{n:'竹林小徑',w:600,h:1000,
    ground(x,y){if(x>110&&x<175+18*Math.sin(y/50)&&y>400&&y<720)return 'water';return nearRail('bamboo',x,y)<30?'path':'grass'},
    obst:[],
    rail:{A:[300,950],B:[300,800],C:[300,650],L:[215,560],R:[410,560],D:[300,420],E:[300,260]},
    route:[['A','B'],['B','C'],['C','L|R'],['L','D'],['R','D'],['D','E']],
    clear:[[410,545,95],[215,555,70],[300,420,80]],
    sky:['#173222','#4f7a52','#1e3a22']},
  beach:{n:'巖流島・河灘',w:640,h:640,
    ground(x,y){const sh=WATERX(y);return x>sh+120?'deep':x>sh?'water':x>sh-26?'wet':'sand'},
    obst:[{x:230,y:250,r:36,k:'rock'},{x:150,y:430,r:16,k:'rock'},{x:330,y:150,r:14,k:'rock'},{x:120,y:560,r:20,k:'rock'},{x:345,y:520,r:12,k:'rock'},{x:200,y:330,r:10,k:'rock'}],
    rail:{A:[230,620],B:[250,520],C:[300,400]},route:[['A','B'],['B','C']],
    sky:['#e9a46a','#f5d2a0','#8a8f88']}
};
function nearRail(sc,x,y){const S=SCENES[sc],P=S.rail;let m=1e9;for(const[a,b]of S.route)for(const bb of b.split('|'))m=Math.min(m,segD(x,y,[...P[a],...P[bb]]));return m}
(function(){ /* bamboo everywhere except the path, the clearings and the gaps the swordsmen step out of */
  const S=SCENES.bamboo,o=S.obst;let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const gaps=[[300,800,300,700],[215,555,240,462],[215,555,185,470],[410,545,410,445],[410,545,505,560],[410,545,330,520],[300,420,300,320],[300,420,200,400],[300,420,400,410]];
  for(let y=30;y<S.h-20;y+=30)for(let x=20;x<S.w-10;x+=30){const px=x+(r()-.5)*22,py=y+(r()-.5)*22;
    if(nearRail('bamboo',px,py)<40)continue;if(S.clear.some(([cx,cy,cr])=>Math.hypot(px-cx,py-cy)<cr))continue;if(gaps.some(g=>segD(px,py,g)<24))continue;
    if(S.ground(px,py)==='water')continue;o.push({x:px,y:py,r:6+r()*6,k:'bamboo',ph:r()*6})}
})();
const TERR={path:{n:'小徑',sp:1},grass:{n:'草地',sp:.92},sand:{n:'沙地',sp:.95},wet:{n:'濕沙',sp:.85},water:{n:'淺水',sp:.55},deep:{n:'深水',sp:.35}};
const GROUND={};
function groundCanvas(scene){
  if(GROUND[scene])return GROUND[scene];
  const S=SCENES[scene],P=320,c=document.createElement('canvas');c.width=S.w+2*P;c.height=S.h+2*P;c.pad=P;const g=c.getContext('2d');g.translate(P,P); /* the place goes on past its edges, so the far ground is never empty */
  let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const COL={path:'#7a6a4e',grass:'#2f4a2c',sand:'#c9b38a',wet:'#9c8a68',water:'#3f6f86',deep:'#244a63'};
  for(let y=-P;y<S.h+P;y+=4)for(let x=-P;x<S.w+P;x+=4){g.fillStyle=COL[S.ground(x,y)];g.fillRect(x,y,4,4)}
  if(scene==='bamboo'){for(let i=0;i<7000;i++){const x=r()*(S.w+2*P)-P,y=r()*(S.h+2*P)-P;if(S.ground(x,y)!=='grass')continue;g.strokeStyle=`rgba(${120+r()*60|0},${150+r()*60|0},90,${.15+r()*.2})`;g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(x+(r()-.5)*4,y-3-r()*5);g.stroke()}
    for(let i=0;i<700;i++){const x=r()*S.w,y=r()*S.h;if(S.ground(x,y)!=='path')continue;g.fillStyle=`rgba(${60+r()*40|0},${50+r()*30|0},40,.5)`;g.beginPath();g.ellipse(x,y,2+r()*4,1.5+r()*3,r()*3,0,7);g.fill()}
    for(let i=0;i<400;i++){g.fillStyle=`rgba(200,210,120,${r()*.25})`;g.save();g.translate(r()*S.w,r()*S.h);g.rotate(r()*6);g.fillRect(0,0,7,1.6);g.restore()}
    g.strokeStyle='rgba(200,230,240,.25)';for(let i=0;i<60;i++){const y=400+r()*320,x=120+r()*40;if(S.ground(x,y)!=='water')continue;g.beginPath();g.ellipse(x,y,6+r()*8,1.5,0,0,7);g.stroke()}}
  if(scene==='beach'){for(let i=0;i<12000;i++){const x=r()*(S.w+2*P)-P,y=r()*(S.h+2*P)-P,t=S.ground(x,y);if(t!=='sand'&&t!=='wet')continue;g.fillStyle=`rgba(${r()<.5?255:90},${r()<.5?240:70},200,${r()*.14})`;g.fillRect(x,y,1.5,1.5)}
    const dg=g.createLinearGradient(0,0,170,0);dg.addColorStop(0,'rgba(80,60,30,.35)');dg.addColorStop(1,'rgba(80,60,30,0)');g.fillStyle=dg;g.fillRect(-P,-P,170+P,S.h+2*P);
    for(let x=20-P;x<160;x+=14){g.strokeStyle='rgba(90,70,40,.18)';g.beginPath();for(let y=-P;y<S.h+P;y+=8)g.lineTo(x+Math.sin(y/30+x)*3,y);g.stroke()}
    g.strokeStyle='rgba(255,255,255,.4)';g.lineWidth=2;g.beginPath();for(let y=-P;y<S.h+P;y+=4)g.lineTo(WATERX(y),y);g.stroke();
    for(let y=-P;y<S.h+P;y+=3){const x=WATERX(y);const gr=g.createLinearGradient(x,0,x+130,0);gr.addColorStop(0,'rgba(140,200,210,.25)');gr.addColorStop(1,'rgba(20,40,70,.0)');g.fillStyle=gr;g.fillRect(x,y,130,3)}}
  GROUND[scene]=c;return c}
/* upright things seen from your eyes: p = where its foot is on screen, s = pixels per road unit there */
function bamboo(ctx,o,p,PR,time){const top=PR(o.x,o.y,170+o.r*3)||{x:p.x,y:-50};const h=p.y-top.y,sw=Math.sin(time*.8+o.ph)*4*p.s;
  for(let i=0;i<3;i++){const ox=(i-1)*o.r*.6*p.s,w=Math.max(1.5,o.r*.5*p.s);ctx.strokeStyle=i===1?'#6f9c52':'#5a8442';ctx.lineWidth=w;ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(p.x+ox,p.y);ctx.quadraticCurveTo(p.x+ox,p.y-h*.6,p.x+ox+sw*(1+i*.3),p.y-h*(1-i*.07));ctx.stroke();
    if(w>3){ctx.strokeStyle='rgba(30,50,20,.55)';ctx.lineWidth=Math.max(1,w*.18);for(let k=1;k<7;k++){const yy=p.y-h*k/7.5;ctx.beginPath();ctx.moveTo(p.x+ox-w*.6,yy);ctx.lineTo(p.x+ox+w*.6,yy);ctx.stroke()}}}
  ctx.fillStyle='rgba(95,145,62,.6)';for(let k=0;k<6;k++){ctx.save();ctx.translate(p.x+sw+(k-2.5)*7*p.s,p.y-h+k*5*p.s);ctx.rotate(-.7+k*.28);ctx.beginPath();ctx.ellipse(12*p.s,0,14*p.s,3.2*p.s,0,0,TAU);ctx.fill();ctx.restore()}}
function rock(ctx,o,p){const r=o.r*p.s,h=o.r*1.15*p.s;const g=ctx.createLinearGradient(0,p.y-h-r,0,p.y);g.addColorStop(0,'#8a8680');g.addColorStop(1,'#3e3b38');ctx.fillStyle=g;
  ctx.beginPath();ctx.ellipse(p.x,p.y,r,r*.3,0,0,Math.PI);ctx.lineTo(p.x-r*.85,p.y-h);ctx.quadraticCurveTo(p.x-r*.2,p.y-h-r*.9,p.x+r*.5,p.y-h-r*.4);ctx.quadraticCurveTo(p.x+r,p.y-h*.6,p.x+r,p.y);ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.x-r*.3,p.y-h*.9);ctx.lineTo(p.x,p.y-h*.4);ctx.stroke()}
const drawObst=(ctx,o,p,PR,time)=>o.k==='bamboo'?bamboo(ctx,o,p,PR,time):rock(ctx,o,p);
return{SCENES,TERR,WATERX,segD,groundCanvas,drawObst,terr:(sc,x,y)=>SCENES[sc].ground(x,y)}})();
