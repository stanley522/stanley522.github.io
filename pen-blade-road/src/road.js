/* ---------- 一念：行道 — the road layer. The fight itself is the dojo's own (engine, moves, hits, AI, your pad);
   this layer only walks you through the places, picks who steps up, and draws the fight in the road's own scenery. ---------- */
(()=>{
if(!CanvasRenderingContext2D.prototype.roundRect)CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){r=Math.min(+r||0,w/2,h/2);this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath()}; /* older iPhones (before iOS 16) have no roundRect */
const TAU=Math.PI*2,clamp=(v,a,b)=>v<a?a:v>b?b:v,angN=a=>{a=(a+Math.PI)%TAU;if(a<0)a+=TAU;return a-Math.PI};
const SCN=RS.SCENES;
/* ---- progress; souls brought home are shared with 一念：入道 on the same site: localStorage 'penblade.souls' = JSON array of hero keys ---- */
const RKEY='penblade-road1',SOULKEY='penblade.souls';
const RST=Object.assign({tut:0,clues:{},cleared:{},souls:[]},(()=>{try{return JSON.parse(localStorage.getItem(RKEY)||'{}')}catch(e){return{}}})());
try{const sh=JSON.parse(localStorage.getItem(SOULKEY)||'[]');if(Array.isArray(sh))for(const k of sh)if(!RST.souls.includes(k))RST.souls.push(k)}catch(e){}
const rsave=()=>{try{localStorage.setItem(RKEY,JSON.stringify(RST));const sh=JSON.parse(localStorage.getItem(SOULKEY)||'[]');localStorage.setItem(SOULKEY,JSON.stringify([...new Set([...(Array.isArray(sh)?sh:[]),...RST.souls])]))}catch(e){}};
/* ---- who: the dojo's own evolved swordsmen and masters, found by name in its ladder ---- */
const EVN=['一','二','三','四','五','六','七','八','九'];
function lvFor(name){for(const k in LV){const L=LV[k];if(L&&(L.foe===name||L.n===name))return +k}return null}
function evoLv(i){for(let j=i;j>=0;j--){const k=lvFor('演化・'+EVN[j]);if(k!=null)return k}return 1}
const nameOf=k=>(LV[k]&&LV[k].foe)||'劍士';
/* ---- the roads: who waits where [strength, x, y]; later stretches hold stronger ones ---- */
const ROAD={
  bamboo:{start:'A',sub:{A:'竹林很靜，只聽得到自己的腳步。',B:'窄路：竹子擋住兩邊，只能從前面來。',C:'前面分成兩條路。',L:'溪邊：踩進淺水，腳步會變慢。',R:'竹林深處：兩個人，看畫面邊上的箭頭。',D:'出口前的空地，三個人在等。',E:'竹林的出口，聽得到海了。'},
    stops:{B:{kind:'fight',note:'窄路・一對一',foes:[[0,300,700]]},
      C:{kind:'fork',q:'岔路',opts:[['L','← 沿溪','溪邊兩個人，踩進水裡會變慢'],['R','竹林深處 →','竹林裡兩個人，會繞到你兩邊']]},
      L:{kind:'fight',note:'溪邊・一對二',foes:[[1,235,465],[0,175,500]]},
      R:{kind:'fight',note:'竹林深處・一對二',foes:[[1,410,450],[0,505,560]]},
      D:{kind:'fight',note:'出口前的空地・一對三',foes:[[0,300,330],[1,205,405],[2,395,410]]},
      E:{kind:'end'}}},
  beach:{start:'A',sub:{A:'退潮了，灘上只剩風和浪的聲音。',B:'沙丘上有人走下來。',C:'岩石旁站著一個長髮的人。'},
    stops:{B:{kind:'fight',note:'沙丘下・一對一',foes:[[4,140,470]]},C:{kind:'duel'}}}
};
const RD={scene:null,state:'off',kind:null,me:{x:0,y:0},cam:0,node:null,next:null,via:null,foes:[],eng:null,nextEng:null,P0:null,u:null,Aref:0,inFight:0,
  flank:null,flankT:6,calm:0,age:0,hits:[],win:0,lost:'',lt:null,duelAt:null};
window.__road={RD,RST,lvFor,get ROAD(){return ROAD}};
function nextNode(scene,n,pick){const e=SCN[scene].route.find(r=>r[0]===n);if(!e)return null;const o=e[1].split('|');return pick&&o.includes(pick)?pick:o.length>1?null:o[0]}
function spawn(n){const st=ROAD[RD.scene].stops[n];RD.foes=st.foes.map(([t,x,y],i)=>{const lv=evoLv(t);const q=toFree(x,y);return{lv,name:nameOf(lv),x:q.x,y:q.y,alive:true,side:i%2?-1:1,i,stop:n}})}

/* ---------- the map ---------- */
const mc=$('mc'),mx=mc.getContext('2d');
/* map_draw.js is spliced in here by hand (Jan 2); edit map_draw.js and re-splice, or edit below */
/* ---------- the map: a travel scroll in light colour (Jan 2, Stanley: 地圖介面什麼都還有點陽春)
   one winding road from the dojo to the sea; mist hides the places you haven't reached and thins once you know of them;
   each place has its own little picture and a wooden name tag; a master you beat gets a red seal. Fits one screen, upright or sideways. ---------- */
const NODES={
  dojo:{n:'道館',d:'你的道館'},
  tea:{n:'茶屋',d:'打聽消息'},
  bamboo:{n:'竹林小徑',d:'往海邊的路'},
  ferry:{n:'渡口',d:'船夫等著潮水',deco:1},
  beach:{n:'巖流島',d:'小次郎'},
  kashima:{n:'鹿島',d:'塚原卜傳',lock:1},
  ichijo:{n:'一乘寺',d:'宮本武藏',lock:1},
  ueno:{n:'上野',d:'上泉信綱',lock:1},
  izu:{n:'伊豆',d:'伊藤一刀齋',lock:1}
};
/* where each place sits, upright (p) and sideways (l); s = which side its name tag goes */
const LAY={
  p:{dojo:[.24,.86,'r'],tea:[.52,.73,'r'],bamboo:[.68,.55,'l'],ferry:[.42,.40,'l'],beach:[.70,.17,'l'],kashima:[.16,.22,'b'],ichijo:[.15,.58,'b'],ueno:[.40,.08,'r'],izu:[.87,.77,'t']},
  l:{dojo:[.09,.70,'b'],tea:[.27,.56,'t'],bamboo:[.43,.72,'b'],ferry:[.60,.44,'l'],beach:[.84,.28,'b'],kashima:[.22,.17,'b'],ichijo:[.07,.36,'b'],ueno:[.42,.12,'b'],izu:[.72,.84,'b']}
};
const ROUTE=['dojo','tea','bamboo','beach'],PATHN=['dojo','tea','bamboo','ferry','beach'];
const MAP={at:RST.at||'dojo',walk:null,flame:null,fog:{},geo:null};
RST.seen=RST.seen||{dojo:1};
function mfit(){const r=mc.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(mc.width!==Math.round(r.width*d)||mc.height!==Math.round(r.height*d)){mc.width=Math.round(r.width*d);mc.height=Math.round(r.height*d)}return d}
const ORI=(w,h)=>w>h*1.15?'l':'p';
const NP=(k,w,h)=>{const L=LAY[ORI(w,h)][k];return{x:L[0]*w,y:L[1]*h}};
const known=k=>k==='dojo'||k==='tea'||(k==='bamboo'&&RST.tut)||(k==='ferry'&&(RST.cleared.bamboo||RST.clues.boat))||(k==='beach'&&!!RST.clues.boat);
/* the road: a smooth curve through the places, measured so walking goes at an even pace */
function geo(w,h){const key=w+'x'+h;if(MAP.geo&&MAP.geo.key===key)return MAP.geo;
  const P=PATHN.map(k=>NP(k,w,h)),S=[],at={};
  for(let i=0;i<P.length-1;i++){const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(P.length-1,i+2)];at[PATHN[i]]=S.length;
    for(let j=0;j<28;j++){const t=j/28,t2=t*t,t3=t2*t;S.push({x:.5*((2*p1.x)+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),y:.5*((2*p1.y)+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)})}}
  at[PATHN[P.length-1]]=S.length;S.push(P[P.length-1]);
  const L=[0];for(let i=1;i<S.length;i++)L.push(L[i-1]+Math.hypot(S[i].x-S[i-1].x,S[i].y-S[i-1].y));
  const NL={};for(const k in at)NL[k]=L[at[k]];
  return MAP.geo={key,S,L,NL,bg:null}}
function atLen(G,l){const{S,L}=G;l=Math.max(0,Math.min(L[L.length-1],l));let i=1;while(i<L.length-1&&L[i]<l)i++;const f=(l-L[i-1])/((L[i]-L[i-1])||1),a=S[i-1],b=S[i];return{x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,a:Math.atan2(b.y-a.y,b.x-a.x)}}
const INK='#2a1c0e',KAI='InkKai,"Kaiti TC","STKaiti",serif',SERIF='InkSerif,"Noto Serif TC",serif';
let MRNG=1;const mr=()=>(MRNG=(MRNG*16807)%2147483647)/2147483647;
/* the still picture: paper, washes of distant hills with a little gold on the tops, the sea, the river, the road */
function mapBg(G,w,h,d){if(G.bg)return G.bg;const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),o=ORI(w,h);MRNG=7;
  const pg=x.createLinearGradient(0,0,0,h);pg.addColorStop(0,'#eef0e2');pg.addColorStop(.35,'#f4ecd6');pg.addColorStop(1,'#efe1c2');x.fillStyle=pg;x.fillRect(0,0,w,h);
  for(let i=0;i<w*h/900;i++){x.strokeStyle=`rgba(${120+mr()*60|0},${100+mr()*40|0},70,${.05+mr()*.06})`;x.lineWidth=.6*d;const px=mr()*w,py=mr()*h,a=mr()*6;x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*6*d,py+Math.sin(a)*6*d);x.stroke()} /* paper fibres */
  const sky=x.createLinearGradient(0,0,0,h*.3);sky.addColorStop(0,'rgba(150,200,214,.38)');sky.addColorStop(1,'rgba(150,200,214,0)');x.fillStyle=sky;x.fillRect(0,0,w,h*.3); /* 天青 */
  const ridge=(y0,amp,col,gold,seed,x0=0,x1=w)=>{MRNG=seed;x.beginPath();x.moveTo(x0,h);let px=x0;const pts=[];while(px<=x1){const tp=Math.min(1,x0>0?(px-x0)/(w*.18):1,x1<w?(x1-px)/(w*.18):1),y=y0+h*.1*(1-tp)-amp*tp*(.35+.65*Math.abs(Math.sin(px/w*6+seed)))*(.7+.3*mr());pts.push([px,y]);px+=w/40}
    x.lineTo(x0,pts[0][1]);for(let i=1;i<pts.length;i++){const[a,b]=pts[i-1],[e,f]=pts[i];x.quadraticCurveTo(a,b,(a+e)/2,(b+f)/2)}x.lineTo(x1,h);x.closePath();
    const top=Math.min(...pts.map(p=>p[1])),g=x.createLinearGradient(0,top,0,y0+h*.12);g.addColorStop(0,col.replace('A','.46'));g.addColorStop(.45,col.replace('A','.22'));g.addColorStop(1,col.replace('A','0'));x.fillStyle=g;x.fill();
    if(gold){const gg=x.createLinearGradient(0,top,0,top+amp*.5);gg.addColorStop(0,'rgba(240,206,130,.45)');gg.addColorStop(1,'rgba(240,206,130,0)');x.fillStyle=gg;x.fill()}};
  if(o==='p'){ridge(h*.16,h*.1,'rgba(112,158,178,A)',1,3);ridge(h*.30,h*.09,'rgba(104,150,156,A)',0,9);ridge(h*.50,h*.06,'rgba(120,164,128,A)',0,5,0,w*.7)}
  else{ridge(h*.24,h*.16,'rgba(112,158,178,A)',1,3);ridge(h*.42,h*.12,'rgba(104,150,156,A)',0,9);ridge(h*.6,h*.08,'rgba(120,164,128,A)',0,5,0,w*.6)}
  /* the sea: a soft 天青 wash with a white rim */
  x.beginPath();if(o==='p'){x.moveTo(w*.5,0);x.bezierCurveTo(w*.62,h*.1,w*.82,h*.2,w,h*.27);x.lineTo(w,0)}else{x.moveTo(w*.74,0);x.bezierCurveTo(w*.8,h*.35,w*.9,h*.6,w*.93,h);x.lineTo(w,h);x.lineTo(w,0)}x.closePath();
  const sg=o==='p'?x.createLinearGradient(w*.5,0,w,h*.27):x.createLinearGradient(w*.74,0,w,0);sg.addColorStop(0,'rgba(150,204,214,.75)');sg.addColorStop(1,'rgba(92,160,182,.85)');x.fillStyle=sg;x.fill();
  x.strokeStyle='rgba(255,255,255,.7)';x.lineWidth=2*d;x.stroke();
  /* the river, past the ferry into the sea */
  const RV=o==='p'?[[-.02,.47],[.2,.45],[.42,.40],[.6,.33],[.78,.26],[.9,.2]]:[[.36,1.02],[.5,.7],[.58,.42],[.68,.27],[.8,.16]];
  const rv=RV.map(([a,b])=>[a*w,b*h]);MAP.river=RV;
  const river=(lw,col)=>{x.strokeStyle=col;x.lineWidth=lw;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(rv[0][0],rv[0][1]);for(let i=1;i<rv.length;i++){const[a,b]=rv[i-1],[e,f]=rv[i];x.quadraticCurveTo(a,b,(a+e)/2,(b+f)/2)}x.lineTo(rv[rv.length-1][0],rv[rv.length-1][1]);x.stroke()};
  river(16*d,'rgba(150,204,214,.55)');river(8*d,'rgba(120,186,204,.6)');
  /* fields and trees in pale washes */
  MRNG=21;for(let i=0;i<26;i++){const px=mr()*w,py=h*(.35+mr()*.6);x.fillStyle=`rgba(${110+mr()*40|0},${150+mr()*30|0},${100+mr()*30|0},.16)`;x.beginPath();x.ellipse(px,py,(18+mr()*30)*d,(6+mr()*8)*d,0,0,TAU);x.fill()}
  /* the road, a dry brush stroke; the part you've walked is drawn over it each frame */
  const{S}=G;x.lineCap='round';x.lineJoin='round';
  for(const[lw,col]of[[9*d,'rgba(196,170,120,.45)'],[5*d,'rgba(150,118,74,.35)']]){x.strokeStyle=col;x.lineWidth=lw;x.beginPath();S.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.stroke()}
  MRNG=33;for(let i=0;i<S.length;i+=2){const p=S[i];if(mr()<.5){x.fillStyle='rgba(120,90,50,.18)';x.fillRect(p.x+(mr()-.5)*8*d,p.y+(mr()-.5)*8*d,1.5*d,1.5*d)}} /* 飛白 grit along the road */
  return G.bg=c}
/* little pictures for each place, drawn at (x,y) with size unit u */
function picDojo(x,y,u){mx.fillStyle='rgba(120,100,80,.25)';mx.fillRect(x-20*u,y+6*u,40*u,4*u);mx.fillStyle='#b8392c';for(const px of[-14,-6,6,14])mx.fillRect(x+px*u-1.2*u,y-8*u,2.4*u,14*u);
  mx.fillStyle='#3d3631';mx.beginPath();mx.moveTo(x-25*u,y-6*u);mx.quadraticCurveTo(x-14*u,y-9*u,x-10*u,y-20*u);mx.lineTo(x+10*u,y-20*u);mx.quadraticCurveTo(x+14*u,y-9*u,x+25*u,y-6*u);mx.closePath();mx.fill();
  mx.fillStyle='rgba(240,206,130,.55)';mx.fillRect(x-10*u,y-21*u,20*u,1.6*u)}
function picTea(x,y,u,t){mx.fillStyle='rgba(120,90,60,.25)';mx.fillRect(x-16*u,y+6*u,30*u,3*u);mx.fillStyle='#e9dcc0';mx.fillRect(x-12*u,y-6*u,22*u,12*u);mx.strokeStyle='rgba(80,60,40,.6)';mx.lineWidth=1*u;mx.strokeRect(x-12*u,y-6*u,22*u,12*u);
  mx.fillStyle='#b5955f';mx.beginPath();mx.moveTo(x-17*u,y-5*u);mx.lineTo(x-1*u,y-17*u);mx.lineTo(x+15*u,y-5*u);mx.closePath();mx.fill();
  mx.strokeStyle='#5a4630';mx.lineWidth=1.4*u;mx.beginPath();mx.moveTo(x+19*u,y+6*u);mx.lineTo(x+19*u,y-22*u);mx.stroke();
  const wv=Math.sin(t*3)*2*u;mx.fillStyle='#c0392b';mx.beginPath();mx.moveTo(x+19*u,y-21*u);mx.quadraticCurveTo(x+25*u,y-21*u+wv,x+31*u,y-20*u);mx.lineTo(x+31*u,y-9*u);mx.quadraticCurveTo(x+25*u,y-10*u+wv,x+19*u,y-10*u);mx.closePath();mx.fill();
  mx.fillStyle='#f6ecd6';mx.font=`${8*u}px ${KAI}`;mx.textAlign='center';mx.fillText('茶',x+25*u,y-12.5*u)}
function picBamboo(x,y,u,t){for(let i=0;i<8;i++){const bx=x+(i-3.5)*5*u,sw=Math.sin(t*1.3+i)*2.2*u,hh=(24+(i*7)%9)*u;mx.strokeStyle=i%2?'#6f9f5e':'#86b672';mx.lineWidth=2*u;mx.beginPath();mx.moveTo(bx,y+6*u);mx.quadraticCurveTo(bx,y-hh*.5,bx+sw,y-hh);mx.stroke();
    mx.strokeStyle='rgba(80,130,70,.55)';mx.lineWidth=1.3*u;for(let k=0;k<3;k++){const ly=y-hh*(.55+k*.15),lx=bx+sw*(.55+k*.15);mx.beginPath();mx.moveTo(lx,ly);mx.lineTo(lx+(k%2?6:-6)*u+sw,ly-2*u);mx.stroke()}}}
function picFerry(x,y,u,t){const bob=Math.sin(t*2)*1.2*u;mx.fillStyle='#7a5a36';mx.fillRect(x-22*u,y-2*u,12*u,3*u);for(const px of[-21,-13])mx.fillRect(x+px*u,y-2*u,1.6*u,8*u);
  mx.fillStyle='#8a6a40';mx.beginPath();mx.moveTo(x-6*u,y+bob);mx.quadraticCurveTo(x+6*u,y+6*u+bob,x+18*u,y+bob);mx.closePath();mx.fill();mx.strokeStyle='#4a3a28';mx.lineWidth=1.2*u;mx.beginPath();mx.moveTo(x+10*u,y+bob);mx.lineTo(x+4*u,y-18*u+bob);mx.stroke();
  mx.strokeStyle='rgba(255,255,255,.75)';mx.lineWidth=1*u;for(let i=0;i<3;i++){const wx=x-4*u+i*8*u+Math.sin(t*1.5+i)*2*u;mx.beginPath();mx.arc(wx,y+6*u,3*u,Math.PI*1.1,Math.PI*1.9);mx.stroke()}}
function picBeach(x,y,u,t){mx.fillStyle='rgba(225,204,160,.7)';mx.beginPath();mx.ellipse(x,y+6*u,26*u,6*u,0,0,TAU);mx.fill();
  mx.fillStyle='#8f9aa0';mx.beginPath();mx.moveTo(x-18*u,y+6*u);mx.quadraticCurveTo(x-16*u,y-10*u,x-6*u,y-12*u);mx.quadraticCurveTo(x+2*u,y-8*u,x+4*u,y+6*u);mx.closePath();mx.fill();mx.fillStyle='rgba(255,255,255,.25)';mx.fillRect(x-14*u,y-6*u,6*u,2*u);
  mx.strokeStyle='#5a4630';mx.lineWidth=2*u;mx.beginPath();mx.moveTo(x+12*u,y+6*u);mx.bezierCurveTo(x+10*u,y-6*u,x+18*u,y-12*u,x+14*u,y-22*u);mx.stroke();
  const sw=Math.sin(t*1.1)*1.2*u;mx.fillStyle='#5f8f5a';for(const[px,py,r]of[[8,-20,8],[20,-16,7],[14,-26,6]]){mx.beginPath();mx.ellipse(x+px*u+sw,y+py*u,r*u,2.6*u,-.1,0,TAU);mx.fill()}}
function picHill(x,y,u){mx.fillStyle='rgba(130,150,160,.5)';mx.beginPath();mx.moveTo(x-20*u,y+6*u);mx.quadraticCurveTo(x-8*u,y-18*u,x,y-16*u);mx.quadraticCurveTo(x+10*u,y-16*u,x+22*u,y+6*u);mx.closePath();mx.fill()}
const PIC={dojo:picDojo,tea:picTea,bamboo:picBamboo,ferry:picFerry,beach:picBeach};
/* a wooden name tag with the name brushed on, and one small line under it */
function tag(N,k,x,y,side,u,alpha,w,h){const lock=N.lock||!known(k),t1=lock&&!RST.seen[k]?N.n+'？':N.n,t2=N.lock?'之後打聽':(!known(k)?'還不知道':N.d);
  mx.save();mx.globalAlpha=alpha;mx.font=`${15*u}px ${KAI}`;const tw=mx.measureText(t1).width+14*u,th=21*u;mx.font=`${10.5*u}px ${SERIF}`;const sw=mx.measureText(t2).width;
  let cx=x,cy=y;const off=(k==='ferry'?38:30)*u,hw=Math.max(tw,sw)/2;if(side==='r')cx=x+off+hw;else if(side==='l')cx=x-off-hw;else if(side==='t')cy=y-off-18*u;else cy=y+off;
  cx=Math.max(tw/2+4*u,Math.min(w-tw/2-4*u,cx));cy=Math.max(th+4*u,Math.min(h-20*u,cy));
  const g=mx.createLinearGradient(0,cy-th,0,cy);g.addColorStop(0,'#d9bd86');g.addColorStop(1,'#b8945c');mx.fillStyle=g;mx.beginPath();mx.roundRect(cx-tw/2,cy-th,tw,th,3*u);mx.fill();
  mx.strokeStyle='rgba(90,62,30,.75)';mx.lineWidth=1*u;mx.stroke();mx.fillStyle='rgba(90,62,30,.6)';for(const sx of[-1,1]){mx.beginPath();mx.arc(cx+sx*(tw/2-4*u),cy-th+4*u,1.2*u,0,TAU);mx.fill()}
  mx.fillStyle=INK;mx.textAlign='center';mx.font=`${15*u}px ${KAI}`;mx.fillText(t1,cx,cy-5.5*u);
  mx.font=`${10.5*u}px ${SERIF}`;mx.fillStyle='rgba(58,40,22,.8)';mx.fillText(t2,cx,cy+12*u);mx.restore();return{cx,cy,tw,th}}
/* the red seal of a master you beat */
function seal(x,y,u,txt){mx.save();mx.translate(x,y);mx.rotate(-.12);mx.fillStyle='rgba(190,40,34,.9)';mx.beginPath();mx.roundRect(-11*u,-11*u,22*u,22*u,3*u);mx.fill();mx.fillStyle='#f4ead4';mx.font=`bold ${14*u}px ${KAI}`;mx.textAlign='center';mx.textBaseline='middle';mx.fillText(txt,0,1*u);
  MRNG=5;mx.globalCompositeOperation='destination-out';for(let i=0;i<30;i++){mx.globalAlpha=.3+mr()*.5;mx.fillRect((mr()-.5)*22*u,(mr()-.5)*22*u,1.4*u,1.4*u)}mx.restore()}
/* you: a small traveller in a straw hat */
function traveller(x,y,u,t,walking){const b=walking?Math.abs(Math.sin(t*10))*1.6*u:0;y-=b;mx.fillStyle='rgba(40,30,20,.25)';mx.beginPath();mx.ellipse(x,y+b+1*u,6*u,2*u,0,0,TAU);mx.fill();
  mx.fillStyle='#2f2a2a';mx.fillRect(x-3*u,y-12*u,6*u,11*u);mx.fillStyle='#c0392b';mx.fillRect(x-3.4*u,y-12*u,6.8*u,3*u);mx.fillStyle='#e8d2b0';mx.beginPath();mx.arc(x,y-15*u,2.8*u,0,TAU);mx.fill();
  mx.fillStyle='#c9a45e';mx.beginPath();mx.moveTo(x-8*u,y-15.5*u);mx.lineTo(x,y-21*u);mx.lineTo(x+8*u,y-15.5*u);mx.closePath();mx.fill();mx.strokeStyle='#2a1c0e';mx.lineWidth=1.2*u;mx.beginPath();mx.moveTo(x+3*u,y-8*u);mx.lineTo(x+9*u,y-17*u);mx.stroke()}
function drawMap(time){
  const d=mfit(),w=mc.width,h=mc.height,t=time/1000,G=geo(w,h),o=ORI(w,h),u=d*Math.min(1.25,Math.max(.8,Math.min(w,h)/(360*d)));
  mx.setTransform(1,0,0,1,0,0);mx.drawImage(mapBg(G,w,h,d),0,0);
  /* sea waves and river ripples */
  mx.strokeStyle='rgba(255,255,255,.6)';mx.lineWidth=1.2*d;for(let i=0;i<7;i++){const ph=t*.5+i*1.7,bx=o==='p'?w*(.66+(i%4)*.09):w*(.82+(i%3)*.05),by=o==='p'?h*(.03+(i%3)*.05):h*(.15+i*.11),dx=Math.sin(ph)*5*d;mx.beginPath();mx.arc(bx+dx,by,8*d,Math.PI*1.15,Math.PI*1.85);mx.stroke()}
  if(MAP.river){const RV=MAP.river;mx.strokeStyle='rgba(255,255,255,.55)';mx.lineWidth=1*d;for(let i=0;i<RV.length-1;i++){const f=(t*.15+i*.37)%1,a=RV[i],b=RV[i+1],px=(a[0]+(b[0]-a[0])*f)*w,py=(a[1]+(b[1]-a[1])*f)*h;mx.beginPath();mx.moveTo(px-5*d,py);mx.lineTo(px+5*d,py);mx.stroke()}}
  /* where you are on the road, and how far you've come */
  let myL=G.NL[MAP.at]??0,walking=false;
  if(MAP.walk){const W=MAP.walk,k=Math.max(0,Math.min(1,(time-W.t0)/W.dur)),a=G.NL[W.path[0]],b=G.NL[W.path[W.path.length-1]];myL=a+(b-a)*k;walking=k<1;
    if(!RST.seen.ferry&&Math.min(a,b)<=G.NL.ferry&&Math.max(a,b)>=G.NL.ferry&&Math.abs(myL-G.NL.ferry)<6*d){RST.seen.ferry=1;rsave()}
    if(k>=1){const cb=W.done;MAP.walk=null;cb()}}
  if(!RST.seen[MAP.at]){RST.seen[MAP.at]=1;rsave()}
  let farL=0;for(const k of PATHN)if(RST.seen[k])farL=Math.max(farL,G.NL[k]);farL=Math.max(farL,myL);
  /* the walked road in darker ink, with footprints */
  mx.strokeStyle='rgba(110,78,40,.5)';mx.lineWidth=4*d;mx.lineCap='round';mx.beginPath();{const{S,L}=G;let started=false;for(let i=0;i<S.length&&L[i]<=farL;i++){started?mx.lineTo(S[i].x,S[i].y):mx.moveTo(S[i].x,S[i].y);started=true}if(started){const e=atLen(G,farL);mx.lineTo(e.x,e.y)}}mx.stroke();
  mx.fillStyle='rgba(70,48,24,.42)';for(let l=10*d,n=0;l<farL-8*d;l+=9*d,n++){const p=atLen(G,l),s=n%2?1:-1,nx=-Math.sin(p.a)*2.6*d*s,ny=Math.cos(p.a)*2.6*d*s;mx.beginPath();mx.ellipse(p.x+nx,p.y+ny,1.6*d,1*d,p.a,0,TAU);mx.fill()}
  /* grass in the wind */
  mx.strokeStyle='rgba(90,130,70,.45)';mx.lineWidth=1.1*d;MRNG=44;for(let i=0;i<34;i++){const gx=mr()*w,gy=h*(.45+mr()*.5),sw=Math.sin(t*1.6+gx*.02)*2.5*d;mx.beginPath();mx.moveTo(gx,gy);mx.quadraticCurveTo(gx+1*d,gy-5*d,gx+sw,gy-9*d);mx.stroke()}
  /* places: picture, mist, name tag */
  const tags=[];
  for(const k in NODES){const N=NODES[k],p=NP(k,w,h),side=LAY[o][k][2],want=RST.seen[k]&&!N.lock?0:known(k)&&!N.lock?.42:.9;
    MAP.fog[k]=MAP.fog[k]==null?want:MAP.fog[k]+(want-MAP.fog[k])*.04;const fg=MAP.fog[k];
    (PIC[k]||picHill)(p.x,p.y,u,t);
    if(fg>.02){for(let i=0;i<6;i++){const a=i*1.05+t*.08,rx=p.x+Math.cos(a)*16*u+Math.sin(t*.3+i)*4*u,ry=p.y-6*u+Math.sin(a)*8*u,gr=mx.createRadialGradient(rx,ry,0,rx,ry,26*u);gr.addColorStop(0,`rgba(250,248,240,${fg*.85})`);gr.addColorStop(1,'rgba(250,248,240,0)');mx.fillStyle=gr;mx.beginPath();mx.arc(rx,ry,26*u,0,TAU);mx.fill()}}
    tags.push([N,k,p,side,fg])}
  for(const[N,k,p,side,fg]of tags){const T=tag(N,k,p.x,p.y,side,u,1-fg*.55,w,h);if(k==='beach'&&RST.souls.includes('kojiro'))seal(T.cx+T.tw/2+4*u,T.cy-T.th-2*u,u,'勝');if(k==='dojo'&&RST.souls.length){const gl=.6+.4*Math.sin(t*2);mx.fillStyle=`rgba(150,210,240,${gl})`;mx.beginPath();mx.arc(p.x+20*u,p.y-22*u,4*u,0,TAU);mx.fill()}}
  /* birds and drifting petals (晚霞橘 / 淺金), all carried the same way by the wind */
  mx.strokeStyle='rgba(50,40,30,.6)';mx.lineWidth=1.2*d;for(let i=0;i<3;i++){const bx=(((t*.018+i*.31)%1.2)-.1)*w,by=h*(o==='p'?.1:.08)+i*10*d+Math.sin(t*1.5+i)*4*d,fl=Math.sin(t*8+i)*2.5*d;mx.beginPath();mx.moveTo(bx-5*d,by-fl);mx.quadraticCurveTo(bx-2*d,by-1*d,bx,by);mx.quadraticCurveTo(bx+2*d,by-1*d,bx+5*d,by-fl);mx.stroke()}
  for(let i=0;i<14;i++){const f=(t*.04+i*.071)%1,px=(((i*.137+f*.9)%1))*w,py=(i*.61%1)*h*.9+f*h*.12+Math.sin(t+i)*6*d;mx.fillStyle=i%3?'rgba(236,158,96,.6)':'rgba(240,212,140,.65)';mx.beginPath();mx.ellipse(px,py,2.4*d,1.2*d,t*2+i,0,TAU);mx.fill()}
  /* you */
  const me=atLen(G,myL);if(!MAP.flame)traveller(me.x,me.y,u,t,walking);
  /* a soul carried home: a pale blue flame gliding back down the road */
  if(MAP.flame){const F=MAP.flame,k=Math.max(0,Math.min(1,(time-F.t0)/F.dur)),p=atLen(G,G.NL.beach*(1-k)),y=p.y-24*u*Math.sin(Math.PI*k)-10*u;
    const gr=mx.createRadialGradient(p.x,y,0,p.x,y,22*u);gr.addColorStop(0,'rgba(230,248,255,1)');gr.addColorStop(.4,'rgba(130,200,240,.7)');gr.addColorStop(1,'rgba(130,200,240,0)');mx.fillStyle=gr;mx.beginPath();mx.arc(p.x,y,22*u,0,TAU);mx.fill();
    if(k>=1){const cb=F.done;MAP.flame=null;cb()}}
}
/* which place a tap lands on */
function mapHit(e){const r=mc.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let best=null,bd=46;for(const k in NODES){const p=NP(k,r.width,r.height),dd=Math.hypot(p.x-x,p.y-10-y);if(dd<bd){bd=dd;best=k}}return best}
function goal(){if(RST.souls.includes('kojiro'))return'小次郎的魂已在道館。其他英雄之後開放';if(!RST.tut)return'目標：從道館出門';
  if(!RST.clues.boat)return Object.keys(RST.clues).length?'目標：再問問茶屋的人，誰知道小次郎在哪':'目標：去茶屋打聽小次郎在哪';
  if(!RST.cleared.bamboo)return'目標：穿過竹林小徑，去巖流島';return'目標：在巖流島挑戰佐佐木小次郎'}
let toastT=0;function toast(t){const e=$('toast');e.textContent=t;e.style.opacity=1;toastT=performance.now()}
function mcard(html,bind){const c=$('mcard');if(!html){c.hidden=true;return}c.innerHTML=html;c.hidden=false;bind&&bind(c)}
function showMap(){G.mode='road';running=false;RD.scene=null;RD.state='off';RD.kind=null;RD.inFight=0;RD.flank=null;$('card').hidden=true;$('walkP').hidden=true;$('mapView').hidden=false;$('goal').textContent=goal();mcard(null);if(MAP.at==='dojo'&&!MAP.flame)dojoCard()}
function walkTo(k,done){const a=ROUTE.indexOf(MAP.at),b=ROUTE.indexOf(k);let path;
  if(a<0||b<0){MAP.at=k;done();return}
  path=a<b?ROUTE.slice(a,b+1):ROUTE.slice(b,a+1).reverse();
  if(a<=2&&b===3&&!RST.cleared.bamboo){if(a===2){encounterCard();return}path=ROUTE.slice(a,3);MAP.walk={path,t0:performance.now(),dur:500*(path.length-1),done:()=>{MAP.at='bamboo';RST.at='bamboo';rsave();encounterCard()}};return}
  if(path.length<2){done();return}
  MAP.walk={path,t0:performance.now(),dur:500*(path.length-1),done:()=>{MAP.at=k;RST.at=k;rsave();done()}}}
mc.addEventListener('pointerdown',e=>{audioOn();if(MAP.walk||MAP.flame)return;const r=mc.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  const best=mapHit(e);
  if(!best)return;const N=NODES[best];if(N.deco){toast(RST.seen.ferry?'渡口：船夫每天清早撐船去巖流島':'前面好像有個渡口，還沒走到');return}
  if(N.lock){toast(`${N.d}在${N.n}，之後才打聽得到他的消息`);return}
  if(best==='beach'&&!RST.clues.boat){toast('還不知道小次郎在哪，先去茶屋打聽');return}
  if(!RST.tut&&best!=='dojo'){dojoCard();return}
  mcard(null);walkTo(best,()=>({dojo:dojoCard,tea:teaCard,bamboo:encounterCard,beach:duelCard})[best]())});
function soulsHTML(){const H=[['kojiro','小次郎'],['bokuden','卜傳'],['musashi','武藏'],['nobutsuna','信綱'],['ittosai','一刀齋']];return`<div class="souls">${H.map(([k,n])=>`<span class="${RST.souls.includes(k)?'on':''}"><i>魂</i>${n}</span>`).join('')}</div>`}
function dojoCard(){
  if(!RST.tut){mcard(`<b>道館</b><p class="q">師父留下的魂龕是空的，只留下一句話：「劍不在道館裡，在路上。」</p><p>路會自動帶你往前走，遇到人就停下來打。打法跟「一念：入道」一模一樣：左邊拖著走，右邊畫招式。</p><div class="row"><button class="go" id="t2">出門</button></div>`,c=>c.querySelector('#t2').onclick=()=>{RST.tut=1;rsave();mcard(null);$('goal').textContent=goal()});return}
  mcard(`<b>道館・魂龕</b><p>打贏英雄，就能把他的魂帶回這裡，之後在「一念：入道」裡跟他打。</p>${soulsHTML()}${RST.souls.includes('kojiro')?'<p class="q">小次郎的魂：「下次在這裡，換我先動。」</p>':''}<div class="row">${RST.souls.length?'<button id="t3">回入道</button>':''}<button class="go" id="t2">出門</button></div>`,c=>{c.querySelector('#t2').onclick=()=>{mcard(null);$('goal').textContent=goal()};const t3=c.querySelector('#t3');if(t3)t3.onclick=toIrudo})}
const NPC={
  owner:{n:'茶屋老闆',s:'見過很多劍客',q:'小次郎？那位長髮的先生啊，最愛站在你的刀尖剛好碰不到的地方。誰往前踏一步，他的刀就先到了。',c:'他守在你剛好砍不到的距離，等你踏進去。用頓步或假動作騙他先出手，再打他收招。'},
  boat:{n:'船夫',s:'每天往返巖流島',q:'我每天清早載他去巖流島。退潮時灘上有塊大岩石……他總是讓對手背對著海。',c:'你會背對著海：退進淺水，腳步只剩一半，被逼到水邊就退不開了。'},
  ronin:{n:'受傷的浪人',s:'手臂纏著布',q:'竹林那條路上還有我的同夥。他們不會一起上，一個上前，其他人繞到你旁邊等著。',c:'一次只有一個人上前，其他人繞到你旁邊。畫面邊的箭頭變紅就是有人舉刀：往他那邊閃身或點他就轉過去躲開。'}
};
function teaCard(){
  const n=Object.keys(RST.clues).length;
  mcard(`<b>茶屋</b><p>找人聊聊，打聽小次郎的消息。${n?`已打聽 ${n}/3`:''}</p><div class="npc">${Object.entries(NPC).map(([k,v])=>`<button data-k="${k}" class="${RST.clues[k]?'done':''}">${v.n}<small>${RST.clues[k]?'聊過了':v.s}</small></button>`).join('')}</div><div class="row"><button id="tx">離開</button></div>`,c=>{
    c.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>talk(b.dataset.k));c.querySelector('#tx').onclick=()=>{mcard(null);$('goal').textContent=goal()}})}
function talk(k){const v=NPC[k],first=!RST.clues[k];RST.clues[k]=1;rsave();$('goal').textContent=goal();
  mcard(`<b>${v.n}</b><p class="q">「${v.q}」</p><p style="color:#ffc94d;text-align:left;font-size:13.5px">記下：${v.c}</p>${k==='boat'&&first?'<p>地圖上的巖流島打開了。</p>':''}<div class="row"><button class="go" id="tb">好</button></div>`,c=>c.querySelector('#tb').onclick=teaCard)}
function encounterCard(){
  const done=RST.cleared.bamboo;
  mcard(`<b>竹林小徑</b><p>${done?'你已經走過一次了。':'沿著小路往前走，遇到人就停下來打，走到出口就過了。中途有岔路，選左或右會遇到不同的人。'}</p>${RST.clues.ronin&&!done?`<ul><li>${NPC.ronin.c}</li></ul>`:''}<div class="row"><button class="go" id="e1">${done?'再走一次':'出發'}</button>${done&&RST.clues.boat?'<button id="e2">去巖流島</button>':''}<button id="e0">先回去</button></div>`,c=>{c.querySelector('#e1').onclick=()=>startRoad('bamboo');const e2=c.querySelector('#e2');if(e2)e2.onclick=()=>{mcard(null);walkTo('beach',duelCard)};c.querySelector('#e0').onclick=()=>{mcard(null);walkTo('tea',teaCard)}})}
function duelCard(){
  const cl=Object.keys(NPC).filter(k=>RST.clues[k]&&k!=='ronin');
  mcard(`<b>巖流島・佐佐木小次郎</b><p>沿著海灘走過去，先拿兩回合的人贏。</p>${cl.length?`<ul>${cl.map(k=>`<li>${NPC[k].c}</li>`).join('')}</ul>`:'<p>你沒打聽到他的習慣。</p>'}<div class="row"><button class="go" id="d1">出發</button><button id="d0">先回去</button></div>`,c=>{c.querySelector('#d1').onclick=()=>startRoad('beach');c.querySelector('#d0').onclick=()=>{mcard(null);walkTo('tea',teaCard)}})}
function soulHome(){RST.souls.includes('kojiro')||RST.souls.push('kojiro');RST.at='beach';rsave();showMap();mcard(null);
  MAP.flame={t0:performance.now(),dur:2600,done:()=>{MAP.at='dojo';RST.at='dojo';rsave();$('goal').textContent=goal();toast('小次郎的魂回到道館了');dojoCard()}}}
(function mapLoop(){requestAnimationFrame(mapLoop);if($('mapView').hidden)return;try{drawMap(performance.now())}catch(e){console.error(e);const w=MAP.walk,f=MAP.flame;MAP.walk=MAP.flame=null;try{w&&w.done();f&&f.done()}catch(e2){}}if(performance.now()-toastT>2600)$('toast').style.opacity=0})();

/* ---------- the road: it walks you forward and stops you where someone waits ---------- */
function walkUI(on){$('walkP').hidden=!on;$('pA').style.visibility=$('pB').style.visibility=on||RD.kind==='fight'?'hidden':'visible'}
function sub(t){if(t){$('wsub').textContent=t}}
function startRoad(scene){mcard(null);if(typeof ROOMS!=='undefined')ROOMS.road={art:'dojo',n:SCN[scene].n};$('mapView').hidden=true;const R=ROAD[scene],S=SCN[scene],p=S.rail[R.start];
  RD.scene=scene;RD.node=R.start;RD.next=nextNode(scene,R.start);RD.via=null;RD.me={x:p[0],y:p[1]};const nx=S.rail[RD.next];RD.cam=Math.atan2(nx[1]-p[1],nx[0]-p[0]);
  RD.state='walk';RD.kind=null;RD.inFight=0;RD.foes=[];RD.eng=null;RD.flank=null;
  G.mode='road';G.tut=0;running=false;F=newFight(true,300);$('card').hidden=true;walkUI(true);
  $('meN').textContent='你';$('foeN').textContent=S.n;sub(R.sub[R.start]);$('wgoal').textContent=goal();say2('往前走','#ffd98a')}
function roadTick(dt){if(RD.state!=='walk')return;const S=SCN[RD.scene];
  const tg=RD.via||S.rail[RD.next],dx=tg[0]-RD.me.x,dy=tg[1]-RD.me.y,d=Math.hypot(dx,dy);
  /* the next stop's people are already standing there as you come up the path */
  const nst=ROAD[RD.scene].stops[RD.next];if(nst&&nst.kind==='fight'&&(!RD.foes.length||RD.foes[0].stop!==RD.next)&&Math.hypot(S.rail[RD.next][0]-RD.me.x,S.rail[RD.next][1]-RD.me.y)<330)spawn(RD.next);
  if(d<3){if(RD.via){RD.via=null;return}RD.me.x=tg[0];RD.me.y=tg[1];arrive(RD.next);return}
  const want=Math.atan2(dy,dx),off=angN(want-RD.cam);RD.cam=angN(RD.cam+clamp(off,-2.6*dt,2.6*dt));
  const k=clamp(1.15-Math.abs(off)/.7,0,1)*84*(RS.TERR[RS.terr(RD.scene,RD.me.x,RD.me.y)]||{sp:1}).sp*dt;RD.me.x+=dx/d*Math.min(d,k);RD.me.y+=dy/d*Math.min(d,k)}
function arrive(n){const st=ROAD[RD.scene].stops[n]||{};RD.node=n;const sb=ROAD[RD.scene].sub[n];if(sb)sub(sb);
  if(st.kind==='fight'){startStop(n);return}
  if(st.kind==='fork'){RD.state='fork';card(st.q,'往哪邊走？',st.opts.map(([k,l,dd])=>[`${l}<small style="display:block;font-weight:400;font-size:12px;color:#9aa3c4">${dd}</small>`,()=>pickFork(k)]));return}
  if(st.kind==='end'){RD.state='end';RST.cleared[RD.scene]=1;RST.at='bamboo';MAP.at='bamboo';rsave();card('走出竹林',RST.clues.boat?'前面就是海了。巖流島在地圖上可以去了。':'前面就是海了。去茶屋問問小次郎在哪吧。',[['回地圖',showMap,1]]);return}
  if(st.kind==='duel'){RD.state='duelcard';showKojiro();return}
  RD.next=nextNode(RD.scene,n)}
function pickFork(k){$('card').hidden=true;RD.next=nextNode(RD.scene,RD.node,k);RD.state='walk';sub(ROAD[RD.scene].sub[k])}
function startStop(n){const st=ROAD[RD.scene].stops[n];if(!RD.foes.length||RD.foes[0].stop!==n)spawn(n);
  RD.state='fight';RD.kind='fight';RD.flank=null;RD.flankT=4+Math.random()*2;RD.calm=0;RD.lost='';RD.flankHit='';
  /* the one in front steps up first */
  let best=null,bs=1e9;for(const f of RD.foes){if(!f.alive)continue;const b=Math.abs(angN(Math.atan2(f.y-RD.me.y,f.x-RD.me.x)-RD.cam))*200+Math.hypot(f.x-RD.me.x,f.y-RD.me.y);if(b<bs){bs=b;best=f}}
  RD.eng=best;RD.stopNote=st.note;G.mode='road';G.tut=0;G.lv=best.lv;walkUI(false);startMatch();say2(st.note,'#ffd98a')}
function retryStop(){const n=RD.node,p=SCN[RD.scene].rail[n];RD.me={x:p[0],y:p[1]};spawn(n);startStop(n)}
function showKojiro(){running=false;RD.inFight=0;walkUI(true);card('佐佐木小次郎','「你也是來看海的？……不，你是來拿我的距離的。」<br>先拿兩回合的人贏。',[['拔刀',startDuel,1],['先回去',showMap]])}
function startDuel(){$('card').hidden=true;RD.state='fight';RD.kind='duel';RD.duelAt={x:340,y:400};RD.me={...RD.duelAt};
  const lv=lvFor('佐佐木小次郎')??evoLv(8);RD.eng={lv,name:nameOf(lv),x:40,y:400,alive:true,side:1};RD.foes=[RD.eng];RD.flank=null;
  G.mode='road';G.tut=0;G.lv=lv;walkUI(false);startMatch()}
function lostCard(){running=false;RD.inFight=1;card(`被${RD.lost}砍倒了`,'這一段重來。之前打贏的路段不用重打。',[['從這裡再來',retryStop,1],['回地圖',showMap]])}
function stopCleared(){running=false;RD.kind=null;RD.inFight=0;RD.flank=null;RD.foes=[];RD.eng=null;RD.P0=null;
  RD.via=[...SCN[RD.scene].rail[RD.node]];RD.next=nextNode(RD.scene,RD.node);RD.state='walk';F=newFight(true,300);$('foeN').textContent=SCN[RD.scene].n;walkUI(true);say2('這段過了，繼續往前','#ffc94d');
  if(RD.next==null){const st=ROAD[RD.scene].stops[RD.node];if(st&&st.kind==='fork')arrive(RD.node)}}
const IRUDO=location.hostname.endsWith('github.io')?'../pen-blade-fp/':'https://stanley522.github.io/pen-blade-fp/';
function toIrudo(){try{if(location.hostname.endsWith('github.io'))location.href=IRUDO;else window.open(IRUDO,'_blank')}catch(e){}}
function keepSoul(){RST.souls.includes('kojiro')||RST.souls.push('kojiro');rsave()}
function kojiroWon(){running=false;keepSoul();card('一本','「原來是等我先動。好，這次算你的。」他會在道館等你。',[['帶他的魂回道館',soulHome,1],['回入道跟他打',()=>{keepSoul();toIrudo()}]])}
function kojiroLost(){running=false;card('小次郎贏了',`${G.sc.A} : ${G.sc.B}　他在你踏進來的那一步先到。`,[['再一次',startDuel,1],['回地圖',showMap]])}

/* ---------- glue into the dojo's own match flow ---------- */
const at2D=x=>({x:RD.P0.x+RD.u.x*(x-RD.Aref),y:RD.P0.y+RD.u.y*(x-RD.Aref)});
/* ---------- room to stand (Jan 2, Stanley: 不要撞到雜物 竹子石頭 / 人都要在路上): the path, the clearings and open sand; never inside a bamboo clump or a rock ---------- */
const OBG={},CELL=60;function obGrid(sc){if(OBG[sc])return OBG[sc];const g=new Map();for(const o of SCN[sc].obst){const k=((o.x/CELL)|0)+','+((o.y/CELL)|0);if(!g.has(k))g.set(k,[]);g.get(k).push(o)}return OBG[sc]=g}
function railD(sc,x,y){const S=SCN[sc];let m=1e9;for(const[a,bb]of S.route)for(const b of bb.split('|'))m=Math.min(m,RS.segD(x,y,[...S.rail[a],...S.rail[b]]));return m}
function free(x,y,rad=9){const sc=RD.scene,S=SCN[sc];if(!S)return true;if(x<15||y<15||x>S.w-15||y>S.h-15)return false;
  if(sc==='bamboo'){if(!(railD(sc,x,y)<30-rad*.3||S.clear.some(([cx,cy,cr])=>Math.hypot(x-cx,y-cy)<cr-rad)))return false}
  else if(S.ground(x,y)==='deep')return false;
  const g=obGrid(sc),gx=(x/CELL)|0,gy=(y/CELL)|0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=g.get((gx+i)+','+(gy+j));if(l)for(const o of l){const rr=(o.k==='bamboo'?o.r*.75+3:o.r)+rad;if((x-o.x)**2+(y-o.y)**2<rr*rr)return false}}
  return true}
function toFree(x,y,rad){if(free(x,y,rad))return{x,y};for(let r=8;r<300;r+=8)for(let k=0;k<24;k++){const a=k/24*TAU,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;if(free(px,py,rad))return{x:px,y:py}}return{x,y}}
function stepTo(w,tx,ty,sp){const dx=tx-w.x,dy=ty-w.y,d=Math.hypot(dx,dy);if(d<1)return;const k=Math.min(d,sp),nx=w.x+dx/d*k,ny=w.y+dy/d*k;
  if(free(nx,ny))w.x=nx,w.y=ny;else if(free(nx,w.y))w.x=nx;else if(free(w.x,ny))w.y=ny} /* slides along a stalk rather than through it */
const _newRound=newRound;newRound=function(){if(G.mode!=='road'){try{SHRINK_ON=!/[?&]ring=0/.test(location.search)}catch(e){}return _newRound()}
  try{SHRINK_ON=RD.kind==='duel'&&!/[?&]ring=0/.test(location.search)}catch(e){} /* the dojo's closing ring only in a hero duel, never in road fights */
  if(RD.nextEng){RD.eng=RD.nextEng;RD.nextEng=null}
  if(RD.kind==='duel')RD.me={...RD.duelAt};
  const e=RD.eng;G.lv=e.lv;setFoe();_newRound();G.asst=!!(FP&&store.assist);
  const dx=e.x-RD.me.x,dy=e.y-RD.me.y,dd=Math.hypot(dx,dy)||1,gap=RD.kind==='duel'?300:clamp(dd,RD.switched?110:150,260);RD.switched=0;
  const a=F.f[0],b=F.f[1];
  /* face him along open ground: try his direction first, then turn a little at a time, and keep room behind you to step back */
  const reach=(ux,uy,lim)=>{let L=0;for(let t=10;t<=lim;t+=10){if(!free(RD.me.x+ux*t,RD.me.y+uy*t,8))break;L=t}return L};let best=null;
  for(const da of[0,.2,-.2,.4,-.4,.6,-.6,.8,-.8,1.05,-1.05,1.3,-1.3,1.57,-1.57]){const an=Math.atan2(dy,dx)+da,ux=Math.cos(an),uy=Math.sin(an),Lf=reach(ux,uy,gap),Lb=reach(-ux,-uy,140),sc=Math.min(Lf,gap)+Math.min(Lb,140)*.6-Math.abs(da)*25;if(!best||sc>best.sc)best={ux,uy,Lf,sc};if(Lf>=gap&&Lb>=100)break}
  const g2=Math.max(60,Math.min(gap,best.Lf));a.x=a.px=300-g2/2;b.x=b.px=300+g2/2;
  RD.P0={x:RD.me.x,y:RD.me.y};RD.u={x:best.ux,y:best.uy};RD.Aref=a.x;e.x=RD.me.x+best.ux*g2;e.y=RD.me.y+best.uy*g2;RD.age=0;RD.inFight=1;
  if(RD.kind==='fight'){const left=RD.foes.filter(f=>f.alive).length;$('foeN').textContent=e.name+(left>1?` ＋${left-1}`:'')}
  walkUI(false)};
const _roundOver=roundOver;roundOver=function(){if(G.mode!=='road')return _roundOver();
  if(RD.kind==='duel')return _roundOver();
  const w=F.over;G.rd++;RD.flank=null;
  if(w==='A'){RD.eng.alive=false;RD.calm=2.5;const left=RD.foes.filter(f=>f.alive);
    if(left.length){let nb=null,bd=1e9;for(const f of left){const d=Math.hypot(f.x-RD.me.x,f.y-RD.me.y);if(d<bd){bd=d;nb=f}}RD.nextEng=nb;G.end=false;say2(`${RD.eng.name} 倒下，下一個上來了`,'#ff8a7f')}
    else{G.end=true;RD.win=1;say2('這段過了','#ffc94d')}}
  else if(w==='T'){G.end=false;RD.nextEng=RD.eng;say2('時間到，再來','#ffd98a')}
  else{RD.win=0;RD.lost=RD.flankHit||RD.eng.name;G.end=true;say2(w==='D'?'相打':'你被砍中了','#7fc8ff')}
  G.wait=F.kill?2.1:1.2};
const _finish=finish;finish=function(){if(G.mode!=='road')return _finish();running=false;
  if(RD.kind==='duel'){if(G.sc.A>=NEED())kojiroWon();else kojiroLost();return}
  if(RD.win)stopCleared();else lostCard()};
/* one blade up at a time: while someone at your side has his raised, the one in front holds his */
const _rulesNow=rulesNow;rulesNow=function(){const R=_rulesNow();if(G.mode==='road'&&RD.flank&&R&&Array.isArray(R.B))R.B=R.B.filter(x=>!(x&&ATK(x.act)));return R};
/* the place itself: shallow water and wet sand slow your feet (and his) */
const _step=step;step=function(F_,R,rng){if(G.mode!=='road'||!RD.P0||F_!==F)return _step(F_,R,rng);const x0=[F_.f[0].x,F_.f[1].x];_step(F_,R,rng);
  F_.f.forEach((f,i)=>{const p=at2D(f.x),t=RS.TERR[RS.terr(RD.scene,p.x,p.y)];if(t&&t.sp<1)f.x=x0[i]+(f.x-x0[i])*t.sp;
    if(f.x!==x0[i]){const q=at2D(f.x),o=at2D(x0[i]);if(!free(q.x,q.y,8)&&(free(o.x,o.y,8)||Math.abs(f.x-RD.Aref-(i?0:0))>Math.abs(x0[i]-RD.Aref)&&Math.abs(f.x-300)>Math.abs(x0[i]-300)))f.x=x0[i]}})}; /* a bamboo clump or a rock stops you like a wall */
const _heroNow=heroNow;heroNow=function(f){if(G.mode!=='road')return _heroNow(f);try{if(f&&f.id==='A')return null;const L=LV[G.lv];return RD.kind==='duel'&&L&&HEROES[L.foe]||null}catch(e){return null}};
const _bg=bg;bg=function(time,a){if(G.mode==='road'&&RD.scene)return roadBg(time);return _bg(time,a)};
const _draw=draw;draw=function(F_,time){if(G.mode!=='road')return _draw(F_,time);if(!RD.scene)return;
  const dt=Math.min(.1,Math.max(0,time-(RD.lt??time)));RD.lt=time;roadTick(dt);
  const d3=on3();if(d3){D3.roadOn=true;D3.roadBuild(RD.scene,spec3(RD.scene))}else if(window.D3)D3.roadOn=false;
  if(!RD.inFight||!RD.P0){if(d3)drawWalk3(time);else if(S.r3&&!(window.D3&&D3.ok)&&performance.now()<15000){ctx.fillStyle='#0d1020';ctx.fillRect(0,0,VW,VH)} /* the 3D scene is still loading: a dark frame, never the old flat drawing */ else drawWalk(time);miniMap();return}
  const a=F_.f[0],b=F_.f[1];RD.me=at2D(a.x);if(RD.eng&&b.hp>0){const q=at2D(b.x);RD.eng.x=q.x;RD.eng.y=q.y}
  RD.cam=angN(RD.cam+angN(Math.atan2(RD.u.y,RD.u.x)-RD.cam)*Math.min(1,dt*7));
  if(running&&!F_.over&&RD.kind==='fight')groupTick(dt);
  RD.hits=[];if(d3){D3.roadXf(RD.P0.x,RD.P0.y,Math.atan2(RD.u.y,RD.u.x),RD.Aref);D3.roadHideB=false;D3.roadOthers=others3()}_draw(F_,time);overlay(time)};
/* ---------- the 3D view (the dojo's own scene, with the road's places added by road3d.js) ---------- */
const camK=()=>(typeof store!=='undefined'&&store.pcam)||'A';
const on3=()=>!!(S.r3&&window.D3&&D3.ok&&D3.roadBuild&&D3.cams.includes(camK()));
const RKEYS=['m_kirishima','m_tesshin','m_hayate','m_shushin','m_akagi'],rkey=n=>{let h=0;for(const c of String(n||''))h=(h*31+c.charCodeAt(0))%997;return RKEYS[h%RKEYS.length]};
const OB3={};function obst3(sc){if(OB3[sc])return OB3[sc];const S3=SCN[sc],segs=[];for(const[a,bb]of S3.route)for(const b of bb.split('|'))segs.push([...S3.rail[a],...S3.rail[b]]);
  return OB3[sc]=S3.obst.filter(o=>o.k!=='bamboo'||segs.some(g=>RS.segD(o.x,o.y,g)<150))} /* the grove seen from the path: stalks deeper in are hidden by the nearer ones, so they are left out */
function spec3(sc){if(spec3.c&&spec3.c.sc===sc)return spec3.c.v;const S3=SCN[sc],Gc=RS.groundCanvas(sc),v={w:S3.w,h:S3.h,pad:Gc.pad,canvas:Gc,obst:obst3(sc),sky:sc==='beach'?0xd99a68:0x1d3424,fog:sc==='beach'?0xe0b08a:0x244030,fogNear:sc==='beach'?520:300,fogFar:sc==='beach'?2200:1300,ground:sc==='beach'?0xc2ab80:0x24402a,sea:sc==='beach'?RS.WATERX(400)+60:0};spec3.c={sc,v};return v}
const FAKE=new Map();
function fakeOf(w){let o=FAKE.get(w);if(!o){o={f:fighter('B',0),me:fighter('A',0)};o.f.rk=rkey(w.name);FAKE.set(w,o)}const f=o.f;
  if(RD.flank&&RD.flank.f===w){f.act='slash';f.phase='wind';f.el=ACT.slash.wind*.96*Math.min(1,RD.flank.t/RD.flank.dur);f.wm=1;f.mv=0}else{f.act='idle';f.phase=null;f.el=0;f.mv=RD.inFight?40:0}return o}
function others3(){const lim=RD.inFight?420:330;return RD.foes.filter(w=>w.alive&&!(RD.inFight&&w===RD.eng)&&Math.hypot(w.x-RD.me.x,w.y-RD.me.y)<lim).sort((p,q)=>Math.hypot(p.x-RD.me.x,p.y-RD.me.y)-Math.hypot(q.x-RD.me.x,q.y-RD.me.y)).slice(0,2).map(w=>{const o=fakeOf(w);return{x:w.x,y:w.y,f:o.f,me:o.me,w}})}
function drawWalk3(time){fit();const fa=fighter('A',150),fb=fighter('B',450);fa.mv=RD.state==='walk'?60:0;const FF={t:time%1000,f:[fa,fb],proj:[],fx:[],log:[],over:null,kill:null};
  D3.roadXf(RD.me.x,RD.me.y,RD.cam,150);D3.roadHideB=true;D3.roadOthers=others3();
  let ok=false;try{ok=D3.render(FF,time,camK(),false,VW,VH,{swing,TYPE,ACT,WOOD,heroNow,G,STAGES,shake:0})}catch(e){console.error(e)}
  if(!ok){drawWalk(time);return}RD.hits=[];ctx.drawImage(D3.canvas,0,0,VW,VH);
  const g=ctx.createRadialGradient(VW/2,VH*.48,Math.min(VW,VH)*.35,VW/2,VH*.48,Math.max(VW,VH)*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,8,.42)');ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH);
  $('clock').textContent=RD.state==='walk'?'行':'停'}

/* ---------- the others in a group: they circle to your sides; now and then one raises his blade ---------- */
function groupTick(dt){const a=F.f[0],b=F.f[1],th=Math.atan2(RD.u.y,RD.u.x);RD.age+=dt;RD.calm=Math.max(0,RD.calm-dt);
  const W=RD.foes.filter(f=>f.alive&&f!==RD.eng);
  W.forEach((w,i)=>{if(!free(w.x,w.y)){const q=toFree(w.x,w.y),dx=q.x-w.x,dy=q.y-w.y,d=Math.hypot(dx,dy)||1,k=Math.min(d,60*dt);w.x+=dx/d*k;w.y+=dy/d*k;return} /* out of the bamboo first */
    const hot=RD.flank&&RD.flank.f===w,a0=th+w.side*(hot?1.5:1.35+.5*Math.sin(RD.age*.4+w.i*2)),r0=hot?78:160;let tx=w.x,ty=w.y;
    const eg=RD.eng?at2D(F.f[1].x):null,roomy=(px,py)=>free(px,py)&&(!eg||Math.hypot(px-eg.x,py-eg.y)>55&&Math.abs(angN(Math.atan2(py-RD.me.y,px-RD.me.x)-th))>.45)&&W.every(o=>o===w||Math.hypot(px-o.x,py-o.y)>50||o.i>w.i);
    find:for(const rr of[r0,r0*1.2,r0*.85,r0*1.5])for(let k=0;k<16;k++){const ang=a0+(k%2?1:-1)*w.side*Math.ceil(k/2)*.2,px=RD.me.x+Math.cos(ang)*Math.max(85,rr),py=RD.me.y+Math.sin(ang)*Math.max(85,rr);if(roomy(px,py)){tx=px;ty=py;break find}} /* never on top of each other, never in your face */ /* no room beside you: he waits on the path, ahead or behind */
    stepTo(w,tx,ty,(hot?70:42)*dt)});
  if(a.act==='dodge'&&a.dgT!==RD.lastDg){RD.lastDg=a.dgT;const s=a.dside||1;let best=null,bb=9;for(const w of W){const bw=angN(Math.atan2(w.y-RD.me.y,w.x-RD.me.x)-RD.cam);if(Math.sign(bw)===s&&Math.abs(bw)<bb){bb=Math.abs(bw);best=w}}
    if(best&&(b.phase!=='wind'||(RD.flank&&RD.flank.f===best))){switchTo(best);return}} /* Jan 2 (Stanley: 換目標用左邊的閃去控制): a dodge toward a waiting man turns you to him */
  if(!W.length){RD.flank=null;return}
  if(!RD.flank){RD.flankT-=dt;if(RD.flankT<=0&&RD.age>3&&RD.calm<=0&&b.phase!=='wind'&&!(a.stun>0)&&a.hp>0&&b.hp>0){const w=W[Math.floor(Math.random()*W.length)];RD.flank={f:w,t:0,dur:1.8};
      say2(`${sideWord(w)}有人舉刀：往他那邊閃身或點他就轉過去`,'#ff8a7f');try{tone('sawtooth',180,120,.25,.12)}catch(e){}}return}
  const fl=RD.flank;fl.t+=dt;
  if(a.act==='dodge'&&fl.t>fl.dur-.55){say2('閃開了','#9fe3b8');RD.flank=null;RD.flankT=6+Math.random()*3;RD.calm=1.2;return}
  if(fl.t>=fl.dur){RD.flank=null;RD.flankHit=fl.f.name+'（從旁邊）';a.hp=0;F.over='B';F.kill={by:'B',t:0};running=true;roundOver()}}
function sideWord(w){const b=angN(Math.atan2(w.y-RD.me.y,w.x-RD.me.x)-RD.cam);return Math.abs(b)>2.1?(b<0?'左後方':'右後方'):b<0?'左邊':'右邊'}
function switchTo(w){if(!w||w===RD.eng||!w.alive)return;const b=F.f[1];if(b.phase==='wind'&&!(RD.flank&&RD.flank.f===w))return;
  if(RD.flank&&RD.flank.f===w){RD.flank=null;RD.flankT=7+Math.random()*3;say2('轉身迎上去','#ffd98a')}
  RD.nextEng=w;RD.switched=1;newRound()}
$('cv').addEventListener('pointerdown',e=>{if(G.mode!=='road'||RD.kind!=='fight'||!running||F.over)return;const r=$('cv').getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  let best=null,bd=1e9;for(const h of RD.hits){const d=Math.hypot(h.x-x,h.y-y);if(d<h.r&&d<bd){bd=d;best=h}}if(best)switchTo(best.w)});

/* ---------- drawing the road from your eyes, with the dojo's own camera (proj) ---------- */
const HZv=()=>typeof HZ!=='undefined'?HZ:.46,PX=()=>typeof PANX!=='undefined'?PANX:0,LC=()=>(typeof LATC!=='undefined'?LATC:0)*.92; /* the dojo's chase cameras: horizon height, sideways pan and offset */
function roadBg(time){const S=SCN[RD.scene],hz=VH*HZv(),px=PX(),lc=LC(),f=VH*1.3*FPZ,th=RD.cam,ux=Math.cos(th),uy=Math.sin(th),rx=-uy,ry=ux,C=RD.me;
  let g=ctx.createLinearGradient(0,0,0,hz);g.addColorStop(0,S.sky[0]);g.addColorStop(1,S.sky[1]);ctx.fillStyle=g;ctx.fillRect(-VW,-VH,VW*3,hz+VH);
  const bear=x=>th+Math.atan((x-VW/2-px)/f);
  if(RD.scene==='beach'){ /* evening sun over the sea to the east, the dunes to the west */
    const sb=angN(.35-th);if(Math.abs(sb)<1.2){const sx=VW/2+px+Math.tan(sb)*f,sy=hz*.62;const sg=ctx.createRadialGradient(sx,sy,VH*.01,sx,sy,VH*.2);sg.addColorStop(0,'rgba(255,240,200,.95)');sg.addColorStop(1,'rgba(255,200,140,0)');ctx.fillStyle=sg;ctx.fillRect(sx-VH*.2,sy-VH*.2,VH*.4,VH*.4);ctx.fillStyle='#fff3d6';ctx.beginPath();ctx.arc(sx,sy,VH*.03,0,TAU);ctx.fill()}
    for(let x=-8;x<VW+8;x+=4){const b=bear(x),sea=Math.cos(b)>.05;ctx.fillStyle=sea?'#4d6f8a':'#a88c62';const hh=sea?VH*.012:VH*(.03+.02*Math.abs(Math.sin(b*3.1))+.012*Math.sin(b*11));ctx.fillRect(x,hz-hh,4.5,hh+2)}}
  else{ /* the grove closes in at the far end */
    ctx.fillStyle='rgba(18,40,22,.9)';for(let i=0;i<70;i++){const b0=(i*.0897)%TAU,x=VW/2+px+Math.tan(angN(b0-th))*f;if(Math.abs(angN(b0-th))>1.2)continue;const w=3+(i%4);ctx.fillRect(x,hz-VH*(.18+.1*((i*37)%10)/10),w,VH*.3)}}
  ctx.fillStyle=RD.scene==='beach'?'#c2ab80':'#22402a';ctx.fillRect(-VW,hz,VW*3,VH*2);
  /* the ground, one thin strip at a time, at the same depth scale the dojo draws him with */
  const Gc=RS.groundCanvas(RD.scene),stp=3;
  for(let y=Math.floor(hz)+1;y<VH+4;y+=stp){const yc=y+stp/2,z=f*CAMH/(yc-hz),d=(z-18-ZB)/.9;if(d>760||z<4)continue;const s=f/z,k=-f*CAMH*.9/(z*z);
    const L=(VW*.75)/s+4,dd=stp/Math.abs(k)+4,cx=C.x+ux*d,cy=C.y+uy*d,xs=[cx+rx*L+ux*dd,cx+rx*L-ux*dd,cx-rx*L+ux*dd,cx-rx*L-ux*dd],ys=[cy+ry*L+uy*dd,cy+ry*L-uy*dd,cy-ry*L+uy*dd,cy-ry*L-uy*dd],P=Gc.pad;
    let sx=Math.max(0,Math.floor(Math.min(...xs)+P)),sy=Math.max(0,Math.floor(Math.min(...ys)+P)),ex=Math.min(Gc.width,Math.ceil(Math.max(...xs)+P)),ey=Math.min(Gc.height,Math.ceil(Math.max(...ys)+P));if(ex-sx<1||ey-sy<1)continue; /* only the part of the ground this strip shows */
    ctx.save();ctx.beginPath();ctx.rect(-VW,y,VW*3,stp+.7);ctx.clip();ctx.transform(s*rx,k*ux,s*ry,k*uy,VW/2+px-s*(rx*C.x+ry*C.y+lc),yc-k*(ux*C.x+uy*C.y)-k*d);ctx.drawImage(Gc,sx,sy,ex-sx,ey-sy,sx-P,sy-P,ex-sx,ey-sy);ctx.restore()}
  g=ctx.createLinearGradient(0,hz,0,hz+VH*.1);g.addColorStop(0,S.sky[1]);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(-VW,hz-1,VW*3,VH*.1);
  /* upright things and the swordsmen waiting their turn, far to near */
  const PR=(x,y,h)=>{const dx=x-C.x,dy=y-C.y,fw=dx*ux+dy*uy,lt=dx*rx+dy*ry;if(fw<8-ZB/.9)return null;const z=fw*.9+18+ZB,s=f/z;return{x:VW/2+px+(lt-lc)*s,y:hz+f*CAMH/z-h*s,s,z:fw}};
  const items=[];
  for(const o of S.obst){const p=PR(o.x,o.y,0);if(!p||p.z>720||p.x<-160||p.x>VW+160)continue;items.push({z:p.z,draw:()=>{if(p.z<34)ctx.globalAlpha=.22;RS.drawObst(ctx,o,p,PR,time);ctx.globalAlpha=1}})}
  for(const w of RD.foes){if(!w.alive||(RD.inFight&&w===RD.eng))continue;const p=PR(w.x,w.y,0);if(!p||p.z<10||p.z>700||p.x<-120||p.x>VW+120)continue;items.push({z:p.z,draw:()=>other(w,p,time)})}
  items.sort((a,b)=>b.z-a.z);for(const it of items)it.draw()}
function other(w,p,time){const fb=fighter('B',p.z),fa=fighter('A',0);fb.col=LV[w.lv]&&LV[w.lv].col;fb.mv=RD.inFight?30:0;
  if(RD.flank&&RD.flank.f===w){const k=Math.min(1,RD.flank.t/RD.flank.dur);fb.act='slash';fb.phase='wind';fb.el=ACT.slash.wind*.96*k;fb.wm=1}
  const FF={f:[fa,fb],kill:null,t:F.t,fx:[],proj:[],log:[],over:null},sv=FOEPOS;ctx.save();ctx.translate(p.x-VW/2,0);drawFoe(fb,FF,time);ctx.restore();FOEPOS=sv;
  if(p.z<420){ctx.font=`700 ${Math.round(clamp(9*p.s,10,14))}px "Noto Sans TC",sans-serif`;ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillText(w.name,p.x,p.y-70*p.s)}
  RD.hits.push({w,x:p.x,y:p.y-32*p.s,r:Math.max(30,30*p.s)})}
function drawWalk(time){fit();FPZ=1;ZB=0;CAMH=34;if(typeof HZ!=='undefined'){HZ=.46;PANX=0;LATC=0}RD.hits=[];ctx.save();ctx.translate(0,Math.sin(time*7)*VH*.005);roadBg(time);
  const fa=fighter('A',300),fb=fighter('B',900);fa.mv=RD.state==='walk'?60:0;drawMine(fa,{f:[fa,fb],kill:null,t:0,fx:[],proj:[],log:[],over:null},time);ctx.restore();
  const g=ctx.createRadialGradient(VW/2,VH*.48,Math.min(VW,VH)*.35,VW/2,VH*.48,Math.max(VW,VH)*.75);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,8,.42)');ctx.fillStyle=g;ctx.fillRect(0,0,VW,VH);
  $('clock').textContent=RD.state==='walk'?'行':'停'}
/* after the dojo has drawn the fight: anyone at your sides or behind, as an arrow at the edge (red when his blade is up) */
function overlay(time){const f=VH*1.3*FPZ,d3=on3(),ck=camK(),fv=ck==='T'?56:ck==='S'?50:(window.D3&&D3.fpFov)||40,half=d3?Math.atan(Math.tan(fv*Math.PI/360)*VW/VH):Math.atan(VW/2/f),used={'-1':0,'1':0};
  if(d3&&window.D3&&D3.road3)for(const w of RD.foes){if(!w.alive||w===RD.eng)continue;const[X,Z]=D3.road3(w.x,w.y),p=D3.project(X,70,Z);if(p[2]<1&&p[0]>-20&&p[0]<VW+20)RD.hits.push({w,x:p[0],y:p[1],r:Math.max(34,VW*.09)})}
  for(const w of RD.foes){if(!w.alive||w===RD.eng)continue;const dx=w.x-RD.me.x,dy=w.y-RD.me.y,b=angN(Math.atan2(dy,dx)-RD.cam),d=Math.hypot(dx,dy);if(Math.abs(b)<half*.92)continue;
    const side=b<0?-1:1,behind=Math.abs(b)>2.1,x=side<0?VW*.06:VW*.94,y=VH*(.4+.22*used[side]++),hot=RD.flank&&RD.flank.f===w,pul=hot?.6+.4*Math.sin(time*20):.85,sz=Math.min(VW,VH)*.055;
    if(hot){const k=Math.min(1,RD.flank.t/RD.flank.dur);const gr=ctx.createLinearGradient(side<0?0:VW,0,side<0?VW*.3:VW*.7,0);gr.addColorStop(0,`rgba(255,40,30,${.35+.35*k})`);gr.addColorStop(1,'rgba(255,40,30,0)');ctx.fillStyle=gr;ctx.fillRect(side<0?0:VW*.7,0,VW*.3,VH)}
    ctx.save();ctx.translate(x,y);ctx.scale(side,1);ctx.fillStyle=hot?`rgba(255,70,60,${pul})`:'rgba(235,235,245,.8)';ctx.beginPath();ctx.moveTo(sz,0);ctx.lineTo(-sz*.4,-sz*.8);ctx.lineTo(-sz*.4,sz*.8);ctx.closePath();ctx.fill();ctx.restore();
    ctx.fillStyle=hot?'#ffb3a8':'rgba(235,235,245,.85)';ctx.font=`800 ${Math.round(sz*.62)}px "Noto Sans TC",sans-serif`;ctx.textAlign='center';ctx.fillText(hot?'舉刀':behind?(side<0?'左後':'右後'):(side<0?'左':'右'),x-side*sz*.1,y+sz*1.5);
    RD.hits.push({w,x,y,r:sz*2.4})}}
/* the bottom panel while walking: a small map of this place, the goal and a line of the story */
function miniMap(){const c=$('wmini');if(!c||$('walkP').hidden)return;const d=Math.min(2,devicePixelRatio||1),r=c.getBoundingClientRect();if(c.width!==Math.round(r.width*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d)}
  const x=c.getContext('2d'),S=SCN[RD.scene],w=c.width,h=c.height,k=Math.min(w/S.w,h/S.h)*.92,ox=(w-S.w*k)/2,oy=(h-S.h*k)/2,P=([a,b])=>[ox+a*k,oy+b*k];
  if(!w||!h)return;x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,w,h);
  { /* the little map's ground is drawn once per place and size, not every frame */
    const key=RD.scene+w+'x'+h;if(miniMap.key!==key){const c2=miniMap.c||(miniMap.c=document.createElement('canvas'));c2.width=w;c2.height=h;const y=c2.getContext('2d'),Gc=RS.groundCanvas(RD.scene);y.globalAlpha=.9;y.drawImage(Gc,-Gc.pad*k+ox,-Gc.pad*k+oy,Gc.width*k,Gc.height*k);miniMap.key=key}x.drawImage(miniMap.c,0,0)}
  x.strokeStyle='rgba(255,230,180,.75)';x.lineWidth=2*d;x.setLineDash([4*d,4*d]);for(const[a,bb]of S.route)for(const b of bb.split('|')){const p=P(S.rail[a]),q=P(S.rail[b]);x.beginPath();x.moveTo(...p);x.lineTo(...q);x.stroke()}x.setLineDash([]);
  for(const n in ROAD[RD.scene].stops){const st=ROAD[RD.scene].stops[n],p=P(S.rail[n]);x.fillStyle=st.kind==='fight'||st.kind==='duel'?'#ff6b5e':st.kind==='end'?'#9fe3b8':'#ffc94d';x.beginPath();x.arc(p[0],p[1],4*d,0,TAU);x.fill()}
  const me=P([RD.me.x,RD.me.y]);x.save();x.translate(...me);x.rotate(RD.cam);x.fillStyle='#fff';x.beginPath();x.moveTo(8*d,0);x.lineTo(-5*d,-5*d);x.lineTo(-5*d,5*d);x.closePath();x.fill();x.restore()}

/* ---------- header: the 地圖 button ---------- */
$('homeBtn').textContent='地圖';
$('homeBtn').onclick=()=>{audioOn();if($('mapView').hidden===false)return;
  if(running&&!F.over){running=false;card('回地圖？','這一段要重新走。',[['繼續',()=>{$('card').hidden=true;running=true;last=0},1],['回地圖',showMap]]);return}showMap()};
/* ---------- the opening: the series' circle and 一念, with 行道 on the seal (Jan 2 title art; the seal is drawn here until a painted one comes) ---------- */
function titleCard(){const d=document.createElement('div');d.id='rTitle';
  d.style.cssText='position:fixed;inset:0;z-index:60;background:#050505;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;transition:opacity .6s;touch-action:manipulation;cursor:pointer';
  d.innerHTML='<div style="position:relative;width:min(84vw,56vh);aspect-ratio:820/740"><img src="title.webp" alt="一念" style="width:100%;height:100%;display:block;opacity:0;transition:opacity 1.2s"><canvas width="110" height="190" style="position:absolute;right:-1%;bottom:-4%;width:12%;height:auto;max-height:none;aspect-ratio:110/190;opacity:0;transition:opacity .8s .9s"></canvas></div><div style="font:500 15px InkKai,serif;letter-spacing:.5em;color:#cdbf9f;opacity:.0;transition:opacity .8s 1.6s">點一下上路</div>';
  document.body.appendChild(d);const img=d.querySelector('img'),cv=d.querySelector('canvas'),tip=d.lastChild;
  const seal=()=>{const x=cv.getContext('2d'),R='#c4262b';x.clearRect(0,0,110,190);x.strokeStyle=R;x.lineWidth=4;x.beginPath();x.rect(8,8,94,174);x.stroke();x.lineWidth=1.6;x.beginPath();x.rect(14,14,82,162);x.stroke();
    x.fillStyle=R;x.textAlign='center';x.textBaseline='middle';x.font='600 64px InkKai,"Noto Serif TC",serif';x.fillText('行',55,55);x.fillText('道',55,134);
    x.globalCompositeOperation='destination-out';let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647;for(let i=0;i<260;i++){x.globalAlpha=.25+r()*.6;x.fillRect(r()*110,r()*190,1+r()*2.4,1+r()*2.4)}x.globalAlpha=1;x.globalCompositeOperation='source-over'}; /* a worn stamp: paper showing through the red */
  const show=()=>{seal();img.style.opacity=1;cv.style.opacity=1;tip.style.opacity=.85};img.onload=show;img.onerror=show;
  try{document.fonts.load('64px InkKai','行道').then(seal)}catch(e){}
  d.addEventListener('click',()=>{d.style.opacity=0;setTimeout(()=>d.remove(),650)},{once:true})}
window.roadBoot=()=>{titleCard();$('wgoal').textContent=goal();try{calApply()}catch(e){}const w=()=>{if(window.D3&&D3.ok){D3.roadKey=f=>f.rk||rkey(RD.eng&&RD.eng.name);calApply();D3.gmWarm&&D3.gmWarm([...RKEYS,'kojiro'])}else setTimeout(w,300)};w();showMap()};
window.__road.dbg={free:(x,y,r)=>free(x,y,r),at2D:x=>at2D(x),forceWin:()=>{F.f[1].hp=0;F.over='A';F.kill={by:'A',t:0};roundOver()},forceLose:()=>{F.f[0].hp=0;F.over='B';F.kill={by:'B',t:0};roundOver()},get F(){return F},startRoad,teaCard,talk,soulHome,startDuel,retryStop,switchTo,showMap,pickFork};
})();
