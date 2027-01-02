(()=>{
'use strict';

const {CONTACT,DL,PLACE_INFO,plain:PLAIN,s:say,loc,track}=window.TOLIE;

/* =====================================================================
   helpers
   ===================================================================== */
const T=32, WT=52, HT=38, WPX=WT*T, HPX=HT*T;
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hash2(x,y){let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))|0;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function noise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);const a=hash2(xi,yi),b=hash2(xi+1,yi),c=hash2(xi,yi+1),d=hash2(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;}
function hex2rgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(x=>x+x).join('');const n=parseInt(h,16);return[n>>16,(n>>8)&255,n&255];}
function shade(h,a){const [r,g,b]=hex2rgb(h);const f=v=>Math.round(clamp(a<0?v*(1+a):v+(255-v)*a,0,255));return 'rgb('+f(r)+','+f(g)+','+f(b)+')';}
function mix(h1,h2,k){const A=hex2rgb(h1),B=hex2rgb(h2);return 'rgb('+Math.round(lerp(A[0],B[0],k))+','+Math.round(lerp(A[1],B[1],k))+','+Math.round(lerp(A[2],B[2],k))+')';}
function rrect(c,x,y,w,h,r){r=Math.max(0,Math.min(r,w/2,h/2));c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath();}
function ell(c,x,y,rx,ry,rot){c.beginPath();c.ellipse(x,y,rx,ry,rot||0,0,Math.PI*2);}
function fs(c,fill,stroke,lw){if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw||1;c.stroke();}}
function shadowE(c,x,y,rx,ry,a){c.fillStyle='rgba(10,12,30,'+(a==null?.28:a)+')';ell(c,x,y,rx,ry);c.fill();}
const FONT='Fredoka, "Trebuchet MS", sans-serif';

/* =====================================================================
   canvas + state
   ===================================================================== */
const cv=$('c'), ctx=cv.getContext('2d');
const lightCv=document.createElement('canvas'), lctx=lightCv.getContext('2d');
let VW=1,VH=1,DPR=1;
function resize(){DPR=Math.min(window.devicePixelRatio||1,2);VW=window.innerWidth;VH=window.innerHeight;cv.width=Math.round(VW*DPR);cv.height=Math.round(VH*DPR);lightCv.width=Math.ceil(VW/2);lightCv.height=Math.ceil(VH/2);}
window.addEventListener('resize',resize);resize();

/* night between 18:00 and 06:00 on the visitor’s clock, day otherwise (N still toggles) */
const NIGHT0=(h=>h<6||h>=18?1:0)(new Date().getHours());
const G={ready:false,started:false,scene:'world',night:NIGHT0,nightT:NIGHT0,t:0,goals:0,shake:0,trans:null,dlg:null,loc:'',locT:0,helpT:0};
const keys={}, joy={x:0,y:0,run:false};
const P={x:26*T,y:9.4*T,vx:0,vy:0,dir:'down',ph:0,mv:false,acc:0};
const cam={x:0,y:0};

/* =====================================================================
   audio (tiny synth, no files)
   ===================================================================== */
let AC=null, soundOn=true, ambTimer=null;
function audio(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==='suspended'){try{AC.resume();}catch(e){}}return AC;}
function tone(f,d,type,vol,slide,delay){if(!soundOn)return;const a=audio();if(!a)return;const t0=a.currentTime+(delay||0);const o=a.createOscillator(),g=a.createGain();o.type=type||'sine';o.frequency.setValueAtTime(f,t0);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t0+d);g.gain.setValueAtTime(vol||.05,t0);g.gain.exponentialRampToValueAtTime(.0001,t0+d);o.connect(g);g.connect(a.destination);o.start(t0);o.stop(t0+d+.03);}
const sfx={tick:()=>tone(560+Math.random()*120,.04,'square',.02),kick:()=>tone(150,.13,'triangle',.13,-95),goal:()=>{[523,659,784,1047].forEach((f,i)=>tone(f,.2,'triangle',.08,0,i*.09));},door:()=>{tone(220,.12,'sine',.07,-60);tone(330,.16,'sine',.05,0,.09);},step:()=>tone(80+Math.random()*30,.05,'sine',.025),blip:()=>tone(880,.08,'sine',.05),meow:()=>tone(720,.28,'sawtooth',.03,-320)};
function startAmbient(){if(ambTimer)return;const sc=[196,220,261.6,293.7,329.6,392,440];ambTimer=setInterval(()=>{if(!soundOn||document.hidden)return;const n=sc[Math.floor(Math.random()*sc.length)];tone(n,2.4,'sine',.017);if(Math.random()<.35)tone(n*1.5,2.8,'sine',.009,0,.14);},1500);}

/* =====================================================================
   world layout
   ===================================================================== */
const B={
  home:{id:'home',label:'Home',sign:'HOME',x:23,y:3,w:6,h:5,wall:'#f0e4ca',roof:'#c8553d',trim:'#7a4a2b',chimney:true},
  work:{id:'work',label:'Office',sign:'OFFICE',x:7,y:5,w:8,h:6,wall:'#dbe4f0',roof:'#3f6aa8',trim:'#34455e'},
  blog:{id:'blog',label:'Blog',sign:'BLOG',x:7,y:26,w:6,h:5,wall:'#f4ddc2',roof:'#7a8f3d',trim:'#6b4a2a'},
  lab:{id:'lab',label:'Lab',sign:'LAB',x:39,y:26,w:8,h:5,wall:'#d0e7e2',roof:'#2f7f86',trim:'#2d4b4f',chimney:true},
  den:{id:'den',label:'Den',sign:'DEN',x:17,y:26,w:6,h:5,wall:'#e8dcf2',roof:'#8a4a8f',trim:'#4a2f55'}
};
const BL=Object.values(B);
const colliders=[];
function solid(x,y,w,h){colliders.push({x,y,w,h});}
BL.forEach(b=>{
  b.px=b.x*T;b.py=b.y*T;b.pw=b.w*T;b.ph=b.h*T;b.doorX=b.x+b.w/2-1;b.win=[];
  solid(b.px,b.py,b.pw,b.ph-T);
  solid(b.px,b.py+b.ph-T,(b.doorX-b.x)*T,T);
  solid((b.doorX+2)*T,b.py+b.ph-T,(b.x+b.w-b.doorX-2)*T,T);
  b.door={x:b.doorX*T,y:b.py+b.ph-T,w:2*T,h:T};
});

/* futsal court */
const FX0=35*T,FX1=49*T,FY0=8*T,FY1=15*T,GCY=(FY0+FY1)/2,GH=1.7*T,GD=1.5*T;
const FEX0=33*T,FEX1=51*T,FEY0=6*T,FEY1=17*T;
solid(FEX0,FEY0,FEX1-FEX0,6);solid(FEX0,FEY0,6,FEY1-FEY0);solid(FEX1-6,FEY0,6,FEY1-FEY0);
solid(FEX0,FEY1-6,41*T-FEX0,6);solid(43*T,FEY1-6,FEX1-43*T,6);

/* pond */
const pond={x:32*T,y:26.5*T,rx:3.5*T,ry:2.3*T};
const inPond=(x,y)=>Math.pow((x-pond.x)/(pond.rx+6),2)+Math.pow((y-pond.y)/(pond.ry+4),2)<1;

/* paths */
const pathMask=new Uint8Array(WT*HT);
function pr(x,y,w,h){for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(i>=0&&j>=0&&i<WT&&j<HT)pathMask[j*WT+i]=1;}
pr(4,19,44,2);pr(4,32,44,2);pr(25,8,2,26);pr(10,11,2,8);pr(9,31,2,1);pr(19,31,2,1);pr(42,31,2,1);pr(41,17,2,2);
for(let j=0;j<HT;j++)for(let i=0;i<WT;i++){if(Math.pow(i+.5-26,2)+Math.pow(j+.5-20,2)<=4.7*4.7)pathMask[j*WT+i]=1;}
const isPath=(i,j)=>i>=0&&j>=0&&i<WT&&j<HT&&pathMask[j*WT+i]===1;

/* lamps */
const LAMPS=[[22.4,17.2],[29.6,17.2],[22.4,23.0],[29.6,23.0],[24,8.7],[28,8.7],[9,12.2],[13,12.2],[8,31.6],[12,31.6],[41,31.6],[45,31.6],[24,33.8],[28,33.8],[17,21.4],[35,21.4]].map(p=>({x:p[0]*T,y:p[1]*T}));
LAMPS.forEach(l=>solid(l.x-3,l.y-4,6,6));

/* props */
const SIGN={x:26*T,y:17.5*T};solid(SIGN.x-5,SIGN.y-5,10,7);
const MAIL={x:23.2*T,y:21.8*T};solid(MAIL.x-4,MAIL.y-4,8,6);
const CAT={x:13.6*T,y:31.3*T,follow:false,mv:false,hop:0,stuck:0};
const BENCHES=[{x:30.6*T,y:23.5*T},{x:21.2*T,y:22.6*T}];
BENCHES.forEach(b=>solid(b.x-14,b.y-6,28,8));
const MAP={x:28.3*T,y:10.7*T};solid(MAP.x-19,MAP.y-6,38,8);
const FRIEND={x:44.4*T,y:18.3*T};solid(FRIEND.x-6,FRIEND.y-5,12,7);
const worldInter=[
  {x:SIGN.x,y:SIGN.y-6,r:34,dlg:'sign',m:52},
  {x:MAIL.x,y:MAIL.y-6,r:30,dlg:'mail',m:40},
  {x:CAT.x,y:CAT.y-6,r:30,dlg:'cat',m:26},
  {x:MAP.x,y:MAP.y-6,r:38,dlg:'map',m:60},
  {x:FRIEND.x,y:FRIEND.y-8,r:32,dlg:'friend',m:50}
];
const catInter=worldInter[2];

/* trees */
const TREEL=[];
(function(){
  const R=mulberry(2026);
  const near=(tx,ty)=>{
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(isPath(tx+i,ty+j))return true;
    for(const b of BL){if(tx>=b.x-1&&tx<=b.x+b.w&&ty>=b.y-1&&ty<=b.y+b.h+2)return true;}
    if(tx>=32&&tx<=51&&ty>=5&&ty<=17)return true;
    if(Math.pow((tx+.5-32)/4.8,2)+Math.pow((ty+.5-26.5)/3.6,2)<1)return true;
    if(Math.abs(tx-13.6)<2&&Math.abs(ty-31.3)<2)return true;
    return false;
  };
  const taken=new Set();
  for(let ty=0;ty<HT;ty++)for(let tx=0;tx<WT;tx++){
    const edge=tx<2||ty<2||tx>=WT-2||ty>=HT-2;
    const p=edge?.9:(tx<4||ty<4||tx>=WT-4||ty>=HT-4)?.35:.055;
    if(R()<p&&!near(tx,ty)){
      let ok=true;
      for(let j=-1;j<=1&&ok;j++)for(let i=-1;i<=1;i++){if(taken.has((tx+i)+','+(ty+j))&&!edge){ok=false;break;}}
      if(!ok)continue;
      taken.add(tx+','+ty);
      const kind=R()<.2?3:R()<.45?2:R()<.5?1:0;
      const tr={x:tx*T+T/2,y:ty*T+T,k:kind,s:.9+R()*.3,ph:R()*6};
      TREEL.push(tr);
      solid(tr.x-6,tr.y-9,12,8);
    }
  }
})();

/* fireflies */
const FF=[];
(function(){const R=mulberry(11);for(let i=0;i<46;i++)FF.push({x:R()*WPX,y:R()*HPX,a:R()*6.28,sp:6+R()*10,ph:R()*6,r:2+R()*1.6});})();

/* lights (static, world) */
const LIGHTS=[];
function addLight(x,y,r,c,a,fl){LIGHTS.push({x,y,r,c,a:a||1,fl:fl||0,ph:Math.random()*6});}
LAMPS.forEach(l=>addLight(l.x,l.y-30,120,'255,196,110',1,.05));
BL.forEach(b=>{addLight(b.px+b.pw/2,b.py+b.ph+8,86,'255,190,100',.9,.03);});
[[33.5,6.5],[50.5,6.5],[33.5,16.5],[50.5,16.5],[42,6.5],[42,16.5]].forEach(p=>addLight(p[0]*T,p[1]*T,170,'190,220,255',.95,0));
addLight(SIGN.x,SIGN.y-20,70,'255,200,120',.7,.04);
addLight(MAIL.x,MAIL.y-10,40,'255,200,120',.5,0);
addLight(MAP.x,MAP.y-26,64,'255,200,120',.65,0);

/* =====================================================================
   interiors
   ===================================================================== */
const INT={
  home:{w:12,h:9,floor:'#c9a070',wall:'#ead8b8',obj:[
    {t:'window',x:1.4,y:.5,w:2,h:2},{t:'window',x:8.6,y:.5,w:2,h:2},
    {t:'poster',x:5.2,y:.5,w:1.7,h:1.4,dlg:'poster'},
    {t:'rug',x:3.6,y:5.2,w:5,h:2.6},
    {t:'bed',x:.8,y:2.6,w:2.6,h:3.4,dlg:'bed',col:[0,.9,2.6,2.5]},
    {t:'trophy',x:4.4,y:1.9,w:2.6,h:1.9,dlg:'trophy',col:[0,.7,2.6,1.2]},
    {t:'desk',x:8,y:2.5,w:3,h:2,dlg:'homeDesk',screen:'code',seed:3},
    {t:'plant',x:10.7,y:5.8,w:1,h:1.2,col:[.1,.5,.8,.7]},
    {t:'plant',x:.7,y:7,w:1,h:1.2,col:[.1,.5,.8,.7]},
    {t:'diploma',x:7.15,y:.65,w:1.2,h:1.1,dlg:'edu'},
    {t:'cardtable',x:8.9,y:6.2,w:1.5,h:1.3,dlg:'card',col:[0,.4,1.5,.9]},
    {t:'putri',x:4.1,y:3.9,w:1,h:1.3,dlg:'putri',col:[.05,.95,.9,.35]}]},
  work:{w:15,h:10,floor:'#bfa07a',wall:'#dfe5ee',obj:[
    {t:'window',x:1.2,y:.5,w:2,h:2},{t:'window',x:11,y:.5,w:2,h:2},
    {t:'board',x:5.2,y:.5,w:4.6,h:1.8,dlg:'board'},
    {t:'rug',x:4.4,y:6.4,w:6.2,h:2.6},
    {t:'desk',x:1,y:3.2,w:3.2,h:2,screen:'code',dlg:'career',seed:1},
    {t:'desk',x:5.7,y:3.2,w:3.2,h:2,screen:'chart',dlg:'workDesk',seed:2},
    {t:'desk',x:10.4,y:3.2,w:3.2,h:2,screen:'code',dlg:'projects',seed:5},
    {t:'rack',x:13.4,y:1.2,w:1.3,h:2.3,dlg:'rack',col:[0,1,1.3,1.3]},
    {t:'coffee',x:.8,y:6.6,w:1.3,h:1.4,dlg:'coffee',col:[0,.4,1.3,1]},
    {t:'sofa',x:5.3,y:7.1,w:3.6,h:1.3,col:[0,.2,3.6,1.1]},
    {t:'plant',x:13.1,y:6.8,w:1,h:1.2,col:[.1,.5,.8,.7]}]},
  blog:{w:13,h:9,floor:'#c4a276',wall:'#f2e1c8',obj:[
    {t:'shelf',x:.7,y:.9,w:2.6,h:2.5,dlg:'books',col:[0,1.2,2.6,1.3]},
    {t:'shelf',x:3.6,y:.9,w:2.6,h:2.5,col:[0,1.2,2.6,1.3]},
    {t:'window',x:6.9,y:.5,w:2,h:2},
    {t:'shelf',x:9.9,y:.9,w:2.6,h:2.5,col:[0,1.2,2.6,1.3]},
    {t:'rug',x:2,y:5,w:4.8,h:2.6},
    {t:'desk',x:7.4,y:3.3,w:3.2,h:2,screen:'text',dlg:'blogDesk',seed:7},
    {t:'sofa',x:2.6,y:5.3,w:3.2,h:1.3,dlg:'nook',col:[0,.2,3.2,1.1]},
    {t:'plant',x:11.2,y:6.2,w:1,h:1.2,col:[.1,.5,.8,.7]}]},
  lab:{w:15,h:10,floor:'#9aa3ad',wall:'#cfe2e0',obj:[
    {t:'window',x:12.5,y:.5,w:2,h:2},
    {t:'rack',x:.8,y:1.2,w:1.3,h:2.3,dlg:'compute',col:[0,1,1.3,1.3]},
    {t:'rack',x:2.3,y:1.2,w:1.3,h:2.3,col:[0,1,1.3,1.3]},
    {t:'rack',x:3.8,y:1.2,w:1.3,h:2.3,col:[0,1,1.3,1.3]},
    {t:'screen',x:6.2,y:.5,w:5.2,h:2.1,dlg:'labScreen'},
    {t:'rug',x:3,y:6.2,w:9,h:2.6},
    {t:'bench',x:1.6,y:4.6,w:5,h:2,dlg:'bench',col:[0,.9,5,1.1]},
    {t:'bench',x:8.6,y:4.6,w:5,h:2,col:[0,.9,5,1.1]},
    {t:'plant',x:13.3,y:7.2,w:1,h:1.2,col:[.1,.5,.8,.7]}]}
,
  den:{w:14,h:9,floor:'#b79a74',wall:'#eadff2',obj:[
    {t:'shelf',x:.6,y:.9,w:2.4,h:2.5,dlg:'readshelf'},
    {t:'jersey',x:3.5,y:.5,w:1.3,h:1.55,dlg:'barca'},
    {t:'tv',x:5.3,y:.6,w:3.4,h:1.9,dlg:'tv'},
    {t:'movieposter',x:9.1,y:.5,w:1.6,h:1.5,dlg:'movies'},
    {t:'window',x:11.4,y:.5,w:2,h:2},
    {t:'rug',x:4.6,y:5.2,w:5.6,h:2.7},
    {t:'sofa',x:5.6,y:5.5,w:3.6,h:1.3,col:[0,.2,3.6,1.1]},
    {t:'sofa',x:1,y:5,w:1.9,h:1.3,dlg:'readnook',col:[0,.2,1.9,1.1]},
    {t:'desk',x:10.4,y:3.3,w:2.8,h:2,screen:'chart',dlg:'techdesk',seed:4},
    {t:'plant',x:12.4,y:6.2,w:1,h:1.2,col:[.1,.5,.8,.7]},
    {t:'plant',x:.8,y:7.2,w:1,h:1.2,col:[.1,.5,.8,.7]}]}
};
const WALL_T={window:1,poster:1,board:1,screen:1,diploma:1,jersey:1,tv:1,movieposter:1};
Object.keys(INT).forEach(k=>{INT[k].id=k;INT[k].label=B[k].label;});
let intCol=[];
function buildIntCol(I){intCol=[];I.obj.forEach(o=>{if(o.col){intCol.push({x:(o.x+o.col[0])*T,y:(o.y+o.col[1])*T,w:o.col[2]*T,h:o.col[3]*T});}else if(['desk','bed','trophy','shelf','rack','coffee','sofa','bench','plant'].indexOf(o.t)>=0){intCol.push({x:o.x*T,y:(o.y+o.h*.45)*T,w:o.w*T,h:o.h*.55*T});}});}

/* =====================================================================
   discoveries: what the visitor has opened, kept across visits
   ===================================================================== */
const PLACES=[{id:'world',label:'Around town',keys:worldInter.map(o=>o.dlg)}].concat(BL.map(b=>({id:b.id,label:b.label,keys:INT[b.id].obj.filter(o=>o.dlg).map(o=>o.dlg)})));
const ALLK=[];PLACES.forEach(p=>p.keys.forEach(k=>{if(ALLK.indexOf(k)<0)ALLK.push(k);}));
const seen=new Set();
try{JSON.parse(localStorage.getItem('tolie.seen')||'[]').forEach(k=>{if(ALLK.indexOf(k)>=0)seen.add(k);});}catch(e){}
function updFound(){
  $('foundN').textContent=seen.size+'/'+ALLK.length;
  BL.forEach((b,i)=>{b.todo=PLACES[i+1].keys.some(k=>!seen.has(k));});
}
function found(key){
  if(seen.has(key)||ALLK.indexOf(key)<0)return;
  seen.add(key);try{localStorage.setItem('tolie.seen',JSON.stringify(Array.from(seen)));}catch(e){}
  updFound();
  if(seen.size===ALLK.length){sfx.goal();if(G.scene==='world')confetti(P.x,P.y-20);showLoc('You found everything!');G.locT=5;track('found-all');}
}
/* futsal buddy’s challenge: 3 goals after you talk to him */
const quest={on:false,base:0,done:false};
try{quest.done=localStorage.getItem('tolie.quest')==='1';}catch(e){}
function talkFriend(){
  if(quest.done)openDlg('friendDone');
  else if(!quest.on){quest.on=true;quest.base=G.goals;openDlg('friend');}
  else openDlg('friendGo',{n:G.goals-quest.base});
}

/* =====================================================================
   ground prerender (the “tilemap”)
   ===================================================================== */
const GS=1.5, SPR=2;
let ground=null, TSPR=[];
function buildGround(){
  ground=document.createElement('canvas');ground.width=Math.round(WPX*GS);ground.height=Math.round(HPX*GS);
  const g=ground.getContext('2d');g.scale(GS,GS);
  const R=mulberry(7);
  for(let ty=0;ty<HT;ty++)for(let tx=0;tx<WT;tx++){
    const n=noise(tx*.2,ty*.2),n2=noise(tx*.9+40,ty*.9+9);
    g.fillStyle='hsl('+(96+n*22)+','+(36+n*10)+'%,'+(32+n*11+n2*3)+'%)';
    g.fillRect(tx*T-.5,ty*T-.5,T+1,T+1);
  }
  for(let ty=0;ty<HT;ty++)for(let tx=0;tx<WT;tx++){
    if(isPath(tx,ty))continue;
    for(let k=0;k<3;k++){
      const x=tx*T+R()*T,y=ty*T+R()*T,l=R()<.5?'rgba(190,230,120,.35)':'rgba(20,70,30,.35)';
      g.strokeStyle=l;g.lineWidth=1.1;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.lineTo(x-2,y-4);g.moveTo(x,y);g.lineTo(x+.5,y-5);g.moveTo(x,y);g.lineTo(x+2.5,y-3.5);g.stroke();
    }
    if(R()<.11){
      const cols=['#fff6d8','#ffd86b','#ff9ab8','#c9a6ff'];const x=tx*T+R()*T,y=ty*T+R()*T;
      for(let k=0;k<3;k++){g.fillStyle=cols[Math.floor(R()*4)];ell(g,x+R()*8-4,y+R()*6-3,1.8,1.8);g.fill();}
    }
  }
  /* cobblestone paths */
  for(let ty=0;ty<HT;ty++)for(let tx=0;tx<WT;tx++){
    if(!isPath(tx,ty))continue;
    const n=noise(tx*.5,ty*.5);
    g.fillStyle='hsl('+(34+n*8)+',32%,'+(66+n*8)+'%)';g.fillRect(tx*T-.5,ty*T-.5,T+1,T+1);
    for(let k=0;k<6;k++){
      const x=tx*T+(k%3)*11+R()*4+3,y=ty*T+Math.floor(k/3)*16+R()*4+4;
      g.fillStyle='hsl('+(30+R()*14)+',28%,'+(60+R()*16)+'%)';rrect(g,x-4,y-3,9+R()*3,7,3);g.fill();
      g.strokeStyle='rgba(110,80,46,.28)';g.lineWidth=.8;g.stroke();
    }
    const edges=[[0,-1,0,0,T,0],[0,1,0,T,T,T],[-1,0,0,0,0,T],[1,0,T,0,T,T]];
    for(const e of edges){
      if(!isPath(tx+e[0],ty+e[1])){
        g.strokeStyle='rgba(96,70,40,.55)';g.lineWidth=3;g.beginPath();g.moveTo(tx*T+e[2],ty*T+e[3]);g.lineTo(tx*T+e[4],ty*T+e[5]);g.stroke();
        g.strokeStyle='rgba(40,90,40,.5)';g.lineWidth=1.5;g.beginPath();g.moveTo(tx*T+e[2]-e[0]*2,ty*T+e[3]-e[1]*2);g.lineTo(tx*T+e[4]-e[0]*2,ty*T+e[5]-e[1]*2);g.stroke();
      }
    }
  }
  /* plaza mosaic */
  g.strokeStyle='rgba(120,86,52,.45)';g.lineWidth=2;
  [1.6*T,3.1*T].forEach(r=>{g.beginPath();g.arc(26*T,20*T,r,0,Math.PI*2);g.stroke();});
  for(let a=0;a<8;a++){const an=a*Math.PI/4;g.beginPath();g.moveTo(26*T+Math.cos(an)*1.6*T,20*T+Math.sin(an)*1.6*T);g.lineTo(26*T+Math.cos(an)*3.1*T,20*T+Math.sin(an)*3.1*T);g.stroke();}
  g.fillStyle='rgba(232,116,79,.5)';g.beginPath();g.arc(26*T,20*T,.7*T,0,Math.PI*2);g.fill();
  /* futsal court */
  for(let ty=6;ty<17;ty++)for(let tx=33;tx<51;tx++){const n=noise(tx*.4,ty*.4);g.fillStyle='hsl(212,'+(12+n*8)+'%,'+(46+n*6)+'%)';g.fillRect(tx*T-.5,ty*T-.5,T+1,T+1);}
  for(let i=0;i<14;i++){g.fillStyle=i%2?'#3f9a5c':'#47a863';g.fillRect(FX0+i*T,FY0,T,FY1-FY0);}
  g.strokeStyle='rgba(255,255,255,.92)';g.lineWidth=2.4;g.strokeRect(FX0,FY0,FX1-FX0,FY1-FY0);
  g.beginPath();g.moveTo((FX0+FX1)/2,FY0);g.lineTo((FX0+FX1)/2,FY1);g.stroke();
  g.beginPath();g.arc((FX0+FX1)/2,GCY,1.5*T,0,Math.PI*2);g.stroke();
  g.fillStyle='#fff';g.beginPath();g.arc((FX0+FX1)/2,GCY,3,0,Math.PI*2);g.fill();
  g.beginPath();g.arc(FX0,GCY,2.5*T,-Math.PI/2,Math.PI/2);g.stroke();
  g.beginPath();g.arc(FX1,GCY,2.5*T,Math.PI/2,Math.PI*1.5);g.stroke();
  [[FX0-GD,-1],[FX1,1]].forEach(gl=>{
    const x0=gl[0],y0=GCY-GH/2;
    g.fillStyle='rgba(255,255,255,.14)';g.fillRect(x0,y0,GD,GH);
    g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=.8;
    for(let i=0;i<=GD;i+=6){g.beginPath();g.moveTo(x0+i,y0);g.lineTo(x0+i,y0+GH);g.stroke();}
    for(let j=0;j<=GH;j+=6){g.beginPath();g.moveTo(x0,y0+j);g.lineTo(x0+GD,y0+j);g.stroke();}
    g.strokeStyle='#fff';g.lineWidth=3.2;g.strokeRect(x0,y0,GD,GH);
  });
  /* boards */
  const board=(x,y,w,h)=>{g.fillStyle='#2f5d8a';g.fillRect(x,y,w,h);g.fillStyle='#e9f1fb';g.fillRect(x,y,w,2);};
  board(FEX0,FEY0,FEX1-FEX0,7);board(FEX0,FEY0,6,FEY1-FEY0);board(FEX1-6,FEY0,6,FEY1-FEY0);
  board(FEX0,FEY1-7,41*T-FEX0,7);board(43*T,FEY1-7,FEX1-43*T,7);
  g.fillStyle='#ffd24a';g.fillRect(41*T-4,FEY1-12,5,12);g.fillRect(43*T-1,FEY1-12,5,12);
  /* pond */
  g.fillStyle='#8d8f8a';ell(g,pond.x,pond.y,pond.rx+7,pond.ry+6);g.fill();
  for(let a=0;a<28;a++){const an=a/28*Math.PI*2;g.fillStyle='hsl(40,6%,'+(52+R()*18)+'%)';ell(g,pond.x+Math.cos(an)*(pond.rx+4),pond.y+Math.sin(an)*(pond.ry+3),5+R()*2,4,an);g.fill();}
  const wg=g.createRadialGradient(pond.x-20,pond.y-14,6,pond.x,pond.y,pond.rx);wg.addColorStop(0,'#8fd8f0');wg.addColorStop(1,'#3a86b8');
  g.fillStyle=wg;ell(g,pond.x,pond.y,pond.rx,pond.ry);g.fill();
  for(let i=0;i<5;i++){const x=pond.x+(R()-.5)*pond.rx*1.3,y=pond.y+(R()-.5)*pond.ry*1.2;g.fillStyle='#4f9b4a';ell(g,x,y,8,5.5);g.fill();g.strokeStyle='#2d6a32';g.lineWidth=1;g.stroke();if(i%2===0){g.fillStyle='#ffb3c8';ell(g,x+1,y-1,2.8,2.8);g.fill();}}
  /* bushes near building corners */
  BL.forEach(b=>{[[b.px-8,b.py+b.ph-4],[b.px+b.pw+8,b.py+b.ph-4]].forEach(p=>{
    for(let i=0;i<3;i++){g.fillStyle=['#3f8a42','#4f9b4a','#3a7a3c'][i];ell(g,p[0]+(i-1)*7,p[1]-i%2*4,9,8);g.fill();g.strokeStyle='rgba(20,60,30,.5)';g.lineWidth=1;g.stroke();}
    for(let i=0;i<5;i++){g.fillStyle=['#ff9ab8','#fff6d8','#ffd86b'][i%3];ell(g,p[0]+R()*18-9,p[1]-R()*10,1.8,1.8);g.fill();}
  });});
}

/* =====================================================================
   sprites: buildings and trees (prerendered once)
   ===================================================================== */
const BPAD=20;
function renderBuilding(b){
  const W=b.pw+BPAD*2,H=b.ph+BPAD*2;
  const c=document.createElement('canvas');c.width=W*SPR;c.height=H*SPR;
  const g=c.getContext('2d');g.scale(SPR,SPR);g.translate(BPAD,BPAD);
  const bw=b.pw,bh=b.ph,wallH=2*T,roofH=bh-wallH;
  g.fillStyle='rgba(10,14,30,.3)';rrect(g,4,bh-8,bw+6,16,8);g.fill();
  const wg=g.createLinearGradient(0,roofH,0,bh);wg.addColorStop(0,shade(b.wall,.06));wg.addColorStop(1,shade(b.wall,-.12));
  g.fillStyle=wg;g.fillRect(0,roofH,bw,wallH);
  g.strokeStyle='rgba(60,40,30,.1)';g.lineWidth=1;for(let x=10;x<bw;x+=12){g.beginPath();g.moveTo(x,roofH+8);g.lineTo(x,bh-9);g.stroke();}
  g.fillStyle=b.trim;g.fillRect(0,roofH,5,wallH);g.fillRect(bw-5,roofH,5,wallH);
  g.fillStyle='#7d7468';g.fillRect(0,bh-9,bw,9);g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=1;for(let x=0;x<bw;x+=14){g.beginPath();g.moveTo(x,bh-9);g.lineTo(x,bh);g.stroke();}
  g.strokeStyle='rgba(0,0,0,.3)';g.strokeRect(.5,roofH+.5,bw-1,wallH-1);
  /* windows */
  const cx=bw/2,wy=roofH+22,ww=22,wh=24,pos=[cx-T*2.1,cx+T*2.1];if(b.w>=8){pos.push(cx-T*3.4,cx+T*3.4);}
  pos.forEach(px=>{
    const x=px-ww/2;
    rrect(g,x-3,wy-3,ww+6,wh+6,3);fs(g,b.trim,'rgba(0,0,0,.45)',1);
    const pg=g.createLinearGradient(0,wy,0,wy+wh);pg.addColorStop(0,'#cfeaf7');pg.addColorStop(1,'#86b9dc');g.fillStyle=pg;g.fillRect(x,wy,ww,wh);
    g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.moveTo(x,wy);g.lineTo(x+9,wy);g.lineTo(x,wy+12);g.closePath();g.fill();
    g.strokeStyle=b.trim;g.lineWidth=2;g.beginPath();g.moveTo(x+ww/2,wy);g.lineTo(x+ww/2,wy+wh);g.moveTo(x,wy+wh/2);g.lineTo(x+ww,wy+wh/2);g.stroke();
    g.fillStyle='#7a4a2b';g.fillRect(x-4,wy+wh+3,ww+8,6);
    for(let i=0;i<5;i++){g.fillStyle=['#ff9ab8','#fff6d8','#ffd86b','#ff7a8a','#c9a6ff'][i];ell(g,x-1+i*(ww+2)/4.5,wy+wh+2,2.4,2.4);g.fill();}
    g.fillStyle='#3f8a42';g.fillRect(x-3,wy+wh+3,ww+6,2);
    b.win.push({x:b.px+x,y:b.py+wy,w:ww,h:wh});
  });
  /* door */
  const dx=cx-20,dh=44,dy=bh-9-dh;
  g.fillStyle='#a79d8c';rrect(g,dx-7,bh-9,54,9,3);g.fill();
  rrect(g,dx,dy,40,dh,17);fs(g,'#8a5a34','#2f1d10',1.5);g.fillStyle='#8a5a34';g.fillRect(dx+1,dy+24,38,dh-24);
  g.strokeStyle='rgba(40,20,10,.4)';g.lineWidth=1;for(let i=1;i<4;i++){g.beginPath();g.moveTo(dx+i*10,dy+6);g.lineTo(dx+i*10,bh-9);g.stroke();}
  g.strokeStyle=b.trim;g.lineWidth=3;g.beginPath();g.moveTo(dx,bh-9);g.lineTo(dx,dy+17);g.arc(dx+20,dy+17,20,Math.PI,0);g.lineTo(dx+40,bh-9);g.stroke();
  g.fillStyle='#ffd24a';ell(g,dx+32,dy+30,2.2,2.2);g.fill();
  /* chimney */
  if(b.chimney){const chx=bw*.72;g.fillStyle='#a5543d';g.fillRect(chx,-14,16,38);g.fillStyle='rgba(0,0,0,.16)';g.fillRect(chx+10,-14,6,38);g.fillStyle='#6d3426';g.fillRect(chx-2,-18,20,6);g.strokeStyle='rgba(0,0,0,.35)';g.lineWidth=1;g.strokeRect(chx,-14,16,38);b.smoke={x:b.px+chx+8,y:b.py-20};}
  /* roof */
  g.save();g.beginPath();g.moveTo(-10,roofH+10);g.lineTo(bw+10,roofH+10);g.lineTo(bw-13,5);g.lineTo(13,5);g.closePath();
  const rg=g.createLinearGradient(0,5,0,roofH+10);rg.addColorStop(0,shade(b.roof,.22));rg.addColorStop(1,shade(b.roof,-.14));g.fillStyle=rg;g.fill();g.clip();
  for(let r=0;r<12;r++){const y0=5+r*11;const off=(r%2)*7;for(let x=-14;x<bw+16;x+=14){g.beginPath();g.arc(x+off,y0+6,7,0,Math.PI);g.fillStyle=r%2?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';g.fill();g.strokeStyle='rgba(0,0,0,.24)';g.lineWidth=1.1;g.stroke();}}
  g.restore();
  g.beginPath();g.moveTo(-10,roofH+10);g.lineTo(bw+10,roofH+10);g.lineTo(bw-13,5);g.lineTo(13,5);g.closePath();g.strokeStyle=shade(b.roof,-.5);g.lineWidth=1.6;g.stroke();
  g.strokeStyle=shade(b.roof,.35);g.lineWidth=3;g.beginPath();g.moveTo(14,6.5);g.lineTo(bw-14,6.5);g.stroke();
  g.strokeStyle=shade(b.roof,-.45);g.lineWidth=3.5;g.beginPath();g.moveTo(-10,roofH+10);g.lineTo(bw+10,roofH+10);g.stroke();
  const eg=g.createLinearGradient(0,roofH+11,0,roofH+22);eg.addColorStop(0,'rgba(0,0,0,.3)');eg.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=eg;g.fillRect(0,roofH+11,bw,11);
  /* sign board */
  g.font='600 11px '+FONT;const tw=g.measureText(b.sign).width,sw=tw+22,sx=cx-sw/2,sy=roofH-18;
  g.strokeStyle='#3a2616';g.lineWidth=1.4;g.beginPath();g.moveTo(sx+8,sy);g.lineTo(sx+8,sy-6);g.moveTo(sx+sw-8,sy);g.lineTo(sx+sw-8,sy-6);g.stroke();
  rrect(g,sx,sy,sw,19,5);fs(g,'#7a4a2b','#3a2616',1.6);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(sx+3,sy+3,sw-6,3);
  g.fillStyle='#fff4dc';g.textAlign='center';g.textBaseline='middle';g.fillText(b.sign,cx,sy+10.5);
  return c;
}
function leafBlob(g,cx,cy,r,base){const gr=g.createRadialGradient(cx-r*.35,cy-r*.4,r*.1,cx,cy,r);gr.addColorStop(0,shade(base,.34));gr.addColorStop(.6,base);gr.addColorStop(1,shade(base,-.32));g.fillStyle=gr;ell(g,cx,cy,r,r*.92);g.fill();g.strokeStyle=shade(base,-.55);g.lineWidth=1;g.stroke();}
function treeSprite(kind){
  const W=84,H=112,c=document.createElement('canvas');c.width=W*SPR;c.height=H*SPR;
  const g=c.getContext('2d');g.scale(SPR,SPR);
  const bx=W/2,by=H-8;
  g.fillStyle='rgba(10,14,30,.3)';ell(g,bx+3,by+1,24,7);g.fill();
  if(kind===2){
    g.fillStyle='#6b4527';rrect(g,bx-4,by-18,8,20,2);fs(g,'#6b4527','#2f1d10',1);
    const tiers=[[by-14,by-50,28],[by-34,by-68,22],[by-52,by-90,16]];
    const cols=['#2a6448','#2f7753','#388a60'];
    tiers.forEach((t,i)=>{const base=t[0],ap=t[1],hw=t[2];g.beginPath();g.moveTo(bx,ap);g.quadraticCurveTo(bx+hw*.7,base-12,bx+hw,base);g.quadraticCurveTo(bx,base+6,bx-hw,base);g.quadraticCurveTo(bx-hw*.7,base-12,bx,ap);g.closePath();
      const lg=g.createLinearGradient(bx-hw,0,bx+hw,0);lg.addColorStop(0,shade(cols[i],.18));lg.addColorStop(1,shade(cols[i],-.28));g.fillStyle=lg;g.fill();g.strokeStyle='rgba(10,40,26,.7)';g.lineWidth=1.1;g.stroke();});
  } else {
    g.beginPath();g.moveTo(bx-7,by+2);g.quadraticCurveTo(bx-3,by-20,bx-4,by-36);g.lineTo(bx+4,by-36);g.quadraticCurveTo(bx+3,by-20,bx+7,by+2);g.closePath();fs(g,'#7a4f2e','#2f1d10',1.1);
    g.fillStyle='rgba(0,0,0,.18)';g.fillRect(bx+1,by-34,3,32);
    const base=kind===3?'#f0a6c0':kind===1?'#7db04c':'#4f9b4a';
    const bl=[[bx,by-62,24],[bx-18,by-48,17],[bx+18,by-48,17],[bx-8,by-40,16],[bx+10,by-38,16]];
    bl.forEach(b=>leafBlob(g,b[0],b[1],b[2],base));
    g.fillStyle=kind===3?'rgba(255,255,255,.35)':'rgba(255,255,255,.14)';[[bx-9,by-70,6],[bx+4,by-74,4],[bx-20,by-52,4],[bx+16,by-56,4]].forEach(p=>{ell(g,p[0],p[1],p[2],p[2]*.8);g.fill();});
    if(kind===3){for(let i=0;i<14;i++){g.fillStyle=i%2?'#fff0f5':'#ff9ab8';ell(g,bx-22+(i*37%44),by-80+(i*29%46),1.8,1.8);g.fill();}}
  }
  return {c:c,W:W,H:H,ax:bx,ay:by};
}

/* =====================================================================
   chibi (the player) — drawn procedurally, 4 directions, walk cycle
   ===================================================================== */
const K={ol:'#2b1810',skin:'#f6d2a6',skinS:'#e4b184',hair:'#4b2c17',hairD:'#33200f',hairL:'#80502c',shirt:'#f7f0dd',shirtS:'#ddd0b2',short:'#2f3441',shoe:'#22222c',sole:'#e9e4da'};
function limb(c,x1,y1,x2,y2,w,fill){c.lineCap='round';c.strokeStyle=K.ol;c.lineWidth=w+2;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();c.strokeStyle=fill;c.lineWidth=w;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();}
function arm(c,x,y,ang,shirtCol){c.save();c.translate(x,y);c.rotate(ang);limb(c,0,0,0,5.4,5.6,shirtCol);limb(c,0,5.4,0,11,3.8,K.skin);c.fillStyle=K.skin;ell(c,0,12,2.4,2.4);c.fill();c.strokeStyle=K.ol;c.lineWidth=1;c.stroke();c.restore();}
function drawChibi(c,x,y,dir,ph,mv,t){
  c.save();c.translate(x,y);
  shadowE(c,0,0,11,4,.32);
  if(dir==='left')c.scale(-1,1);
  const bob=mv?-Math.abs(Math.sin(ph))*2.4:Math.sin(t*2)*-.7;
  const sq=mv?1+Math.sin(ph*2)*.03:1+Math.sin(t*2)*.012;
  c.translate(0,bob);c.scale(1/sq,sq);
  const s=Math.sin(ph),front=dir==='down',back=dir==='up';
  const blink=(t%3.8)<.12;
  if(front||back){
    for(let i=-1;i<=1;i+=2){
      const lift=mv?Math.max(0,Math.sin(ph+(i>0?Math.PI:0)))*3.4:0;
      limb(c,i*3.6,-12,i*3.6,-3.4-lift,4.4,K.skin);
      c.fillStyle=K.shoe;ell(c,i*3.6,-1.8-lift,3.9,2.5);c.fill();c.strokeStyle=K.ol;c.lineWidth=1;c.stroke();
      c.fillStyle=K.sole;c.fillRect(i*3.6-3,-.8-lift,6,.9);
    }
    rrect(c,-8,-17.5,16,8.5,3.2);fs(c,K.short,K.ol,1.1);c.strokeStyle='rgba(0,0,0,.4)';c.beginPath();c.moveTo(0,-15);c.lineTo(0,-9.4);c.stroke();
    rrect(c,-7.7,-27.5,15.4,15.5,4.6);fs(c,K.shirt,K.ol,1.2);
    c.fillStyle='rgba(120,100,70,.14)';rrect(c,3.2,-26.5,4.1,13,2);c.fill();
    if(front){
      c.fillStyle=K.skin;c.beginPath();c.moveTo(-3.3,-27.4);c.lineTo(3.3,-27.4);c.lineTo(0,-21.8);c.closePath();c.fill();
      c.fillStyle=K.shirtS;c.strokeStyle=K.ol;c.lineWidth=.9;
      c.beginPath();c.moveTo(-3.3,-27.4);c.lineTo(-6.4,-24.2);c.lineTo(-1.3,-21.2);c.closePath();c.fill();c.stroke();
      c.beginPath();c.moveTo(3.3,-27.4);c.lineTo(6.4,-24.2);c.lineTo(1.3,-21.2);c.closePath();c.fill();c.stroke();
      c.strokeStyle='rgba(90,70,50,.5)';c.lineWidth=.8;c.beginPath();c.moveTo(0,-21.5);c.lineTo(0,-12.5);c.stroke();
      c.fillStyle='#b9ab8f';for(let i=0;i<3;i++){ell(c,.9,-19+i*3.2,.8,.8);c.fill();}
      rrect(c,2.6,-23.5,4,4,1);c.strokeStyle='rgba(90,70,50,.45)';c.lineWidth=.8;c.stroke();
    } else {c.strokeStyle='rgba(90,70,50,.35)';c.lineWidth=.8;c.beginPath();c.moveTo(0,-27);c.lineTo(0,-12.5);c.stroke();}
    for(let i=-1;i<=1;i+=2){arm(c,i*8.4,-24.6,(mv?Math.sin(ph+(i>0?0:Math.PI))*.5:Math.sin(t*2+i)*.03)+i*.1,K.shirt);}
    /* ears */
    for(let i=-1;i<=1;i+=2){ell(c,i*11.4,-31.2,2.5,3.4);fs(c,K.skin,K.ol,1);}
    if(front){
      ell(c,0,-32,11.9,10.9);fs(c,K.skin,K.ol,1.2);
      c.fillStyle='rgba(240,120,100,.28)';ell(c,-7.8,-27.4,2.5,1.4);c.fill();ell(c,7.8,-27.4,2.5,1.4);c.fill();
      c.beginPath();c.moveTo(-12.2,-31);c.bezierCurveTo(-13.6,-44,-4,-47.6,0,-47);c.bezierCurveTo(5,-47.6,13.6,-44,12.2,-31);
      c.bezierCurveTo(11.2,-32,10.5,-34,9.8,-35.5);c.quadraticCurveTo(8.2,-31,6.2,-29.4);c.quadraticCurveTo(5.2,-33,3,-35.4);c.quadraticCurveTo(1.6,-31,.4,-28.8);
      c.quadraticCurveTo(-.6,-33,-2.8,-35.2);c.quadraticCurveTo(-4.2,-31.4,-6.4,-29.8);c.quadraticCurveTo(-7.4,-33,-9.6,-35.4);c.bezierCurveTo(-10.4,-34,-11.2,-32.5,-12.2,-31);c.closePath();
      fs(c,K.hair,K.ol,1.3);
      c.strokeStyle='rgba(150,100,60,.7)';c.lineWidth=1.6;c.beginPath();c.arc(-1,-40,8.6,Math.PI*1.1,Math.PI*1.6);c.stroke();
      c.strokeStyle=K.ol;c.lineWidth=3.6;c.lineCap='round';c.beginPath();c.moveTo(1,-47);c.quadraticCurveTo(4,-52,8,-50);c.stroke();
      c.strokeStyle=K.hair;c.lineWidth=2;c.beginPath();c.moveTo(1,-47);c.quadraticCurveTo(4,-52,8,-50);c.stroke();
      for(let i=-1;i<=1;i+=2){
        const ex=i*5.4;c.fillStyle='rgba(215,238,255,.24)';ell(c,ex,-30.6,4.6,4.6);c.fill();
        c.fillStyle='#241410';ell(c,ex,-30.4,1.55,blink?.35:2.1);c.fill();
        if(!blink){c.fillStyle='#fff';ell(c,ex-.55,-31.2,.62,.62);c.fill();}
        c.strokeStyle='#3a2a20';c.lineWidth=1.3;ell(c,ex,-30.6,4.6,4.6);c.stroke();
        c.lineWidth=1;c.beginPath();c.moveTo(i*9.9,-31);c.lineTo(i*11.7,-31.6);c.stroke();
      }
      c.strokeStyle='#3a2a20';c.lineWidth=1.2;c.beginPath();c.moveTo(-.9,-31);c.quadraticCurveTo(0,-32,.9,-31);c.stroke();
      c.fillStyle='#d79a72';ell(c,0,-28.2,1,.8);c.fill();
      c.strokeStyle='#8a4a3a';c.lineWidth=1.2;c.beginPath();c.moveTo(-1.7,-25.6);c.quadraticCurveTo(0,-24.3,1.7,-25.6);c.stroke();
    } else {
      ell(c,0,-33,12.4,11.8);fs(c,K.hair,K.ol,1.3);
      c.strokeStyle='rgba(150,100,60,.65)';c.lineWidth=1.6;c.beginPath();c.arc(-1,-38,8,Math.PI*1.15,Math.PI*1.7);c.stroke();
      c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=1.2;c.beginPath();c.moveTo(0,-44);c.quadraticCurveTo(3,-36,0,-26);c.stroke();
      c.fillStyle=K.hairD;rrect(c,-5,-25.4,10,3.4,1.6);c.fill();
    }
  } else {
    /* side view (right-facing, left is mirrored) */
    for(let i=-1;i<=1;i+=2){
      const lx=mv?i*Math.sin(ph)*4.6:i*1.6,lift=mv?Math.max(0,Math.sin(ph+(i>0?Math.PI/2:-Math.PI/2)))*3:0;
      limb(c,lx*.8,-12,lx,-3.4-lift,4.4,i>0?K.skin:K.skinS);
      c.fillStyle=K.shoe;ell(c,lx+1.4,-1.8-lift,4.3,2.5);c.fill();c.strokeStyle=K.ol;c.lineWidth=1;c.stroke();
      c.fillStyle=K.sole;c.fillRect(lx-2.4,-.8-lift,7.6,.9);
    }
    arm(c,0,-24.6,mv?-s*.9:.03,K.shirtS);
    rrect(c,-6.6,-17.5,13.2,8.5,3.6);fs(c,K.short,K.ol,1.1);
    rrect(c,-5.8,-27.5,11.6,15.5,4.6);fs(c,K.shirt,K.ol,1.2);
    c.fillStyle='rgba(120,100,70,.14)';rrect(c,-5.2,-26.5,3,13,2);c.fill();
    c.fillStyle=K.shirtS;c.strokeStyle=K.ol;c.lineWidth=.9;c.beginPath();c.moveTo(1.6,-27.4);c.lineTo(5.6,-25.2);c.lineTo(2,-21.4);c.closePath();c.fill();c.stroke();
    arm(c,0,-24.6,mv?s*.9:-.03,K.shirt);
    ell(c,-1.6,-31.2,2.3,3.2);fs(c,K.skin,K.ol,1);
    ell(c,1.4,-32,11.2,10.9);fs(c,K.skin,K.ol,1.2);
    ell(c,12.4,-28.8,1.7,1.5);fs(c,K.skin,K.ol,1);
    c.fillStyle='rgba(240,120,100,.28)';ell(c,5,-27.2,2.4,1.4);c.fill();
    c.beginPath();c.moveTo(12,-33.5);c.bezierCurveTo(13,-44,2,-48,-4,-46.5);c.bezierCurveTo(-13.4,-44,-14.8,-33,-10.8,-24.6);c.quadraticCurveTo(-6,-27,-3.6,-29.4);c.quadraticCurveTo(-3.4,-34,-.4,-36.4);
    c.quadraticCurveTo(3,-31.6,5.4,-29.8);c.quadraticCurveTo(6.2,-33.6,8.4,-35.4);c.quadraticCurveTo(9.4,-32.6,11,-31.6);c.quadraticCurveTo(11.7,-33,12,-33.5);c.closePath();fs(c,K.hair,K.ol,1.3);
    c.strokeStyle='rgba(150,100,60,.7)';c.lineWidth=1.6;c.beginPath();c.arc(1,-40,8.4,Math.PI*1.15,Math.PI*1.6);c.stroke();
    c.strokeStyle=K.ol;c.lineWidth=3.6;c.lineCap='round';c.beginPath();c.moveTo(3,-47);c.quadraticCurveTo(6,-52,10,-50);c.stroke();
    c.strokeStyle=K.hair;c.lineWidth=2;c.beginPath();c.moveTo(3,-47);c.quadraticCurveTo(6,-52,10,-50);c.stroke();
    c.fillStyle='rgba(215,238,255,.24)';ell(c,6.4,-30.6,3.7,4.5);c.fill();
    c.fillStyle='#241410';ell(c,7.6,-30.4,1.4,blink?.35:2.1);c.fill();if(!blink){c.fillStyle='#fff';ell(c,7.1,-31.2,.6,.6);c.fill();}
    c.strokeStyle='#3a2a20';c.lineWidth=1.3;ell(c,6.4,-30.6,3.7,4.5);c.stroke();
    c.lineWidth=1;c.beginPath();c.moveTo(2.8,-31);c.lineTo(-2.2,-31.4);c.stroke();
    c.strokeStyle='#8a4a3a';c.lineWidth=1.2;c.beginPath();c.moveTo(8.2,-25.5);c.quadraticCurveTo(9.6,-25,10.6,-25.8);c.stroke();
  }
  c.restore();
}
function drawCat(c,x,y,t){
  shadowE(c,x,y,10,3.5,.28);
  const sw=Math.sin(t*2)*3;
  c.lineCap='round';c.strokeStyle=K.ol;c.lineWidth=5.8;c.beginPath();c.moveTo(x+7,y-3);c.bezierCurveTo(x+16,y-2,x+17,y-14+sw,x+11,y-17+sw);c.stroke();
  c.strokeStyle='#e8984a';c.lineWidth=3.6;c.beginPath();c.moveTo(x+7,y-3);c.bezierCurveTo(x+16,y-2,x+17,y-14+sw,x+11,y-17+sw);c.stroke();
  ell(c,x,y-8,8.6,9);fs(c,'#e8984a',K.ol,1.2);
  c.fillStyle='#fff0d6';ell(c,x,y-6,4.8,6);c.fill();
  c.strokeStyle='rgba(150,80,30,.55)';c.lineWidth=1.2;for(let i=0;i<3;i++){c.beginPath();c.moveTo(x-7+i*0,y-12+i*3);c.lineTo(x-4.4,y-11.4+i*3);c.stroke();}
  ell(c,x-3,y-.8,3,1.8);fs(c,'#fff0d6',K.ol,1);ell(c,x+3,y-.8,3,1.8);fs(c,'#fff0d6',K.ol,1);
  ell(c,x,y-20,8.2,7.4);fs(c,'#e8984a',K.ol,1.2);
  for(let i=-1;i<=1;i+=2){c.beginPath();c.moveTo(x+i*3,y-26);c.lineTo(x+i*8.4,y-31);c.lineTo(x+i*7.6,y-23);c.closePath();fs(c,'#e8984a',K.ol,1.1);c.fillStyle='#ffb3a0';c.beginPath();c.moveTo(x+i*4.2,y-25.6);c.lineTo(x+i*7.2,y-28.6);c.lineTo(x+i*6.8,y-24.2);c.closePath();c.fill();}
  const bl=(t%4)<.14;c.fillStyle='#241410';ell(c,x-3.2,y-20.4,1.3,bl?.3:1.8);c.fill();ell(c,x+3.2,y-20.4,1.3,bl?.3:1.8);c.fill();
  c.fillStyle='#ff8fa0';ell(c,x,y-18,1,.8);c.fill();
  c.strokeStyle='rgba(60,30,20,.6)';c.lineWidth=.8;c.beginPath();c.moveTo(x-9,y-18);c.lineTo(x-4.5,y-18.6);c.moveTo(x+9,y-18);c.lineTo(x+4.5,y-18.6);c.stroke();
}

/* =====================================================================
   particles, popups, ball
   ===================================================================== */
const parts=[], pops=[];
function puff(x,y,n,col,sp,life,size){for(let i=0;i<n;i++){const a=Math.random()*6.28,s=Math.random()*sp;parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-sp*.3,l:life*(.6+Math.random()*.6),m:life,c:col,s:size||2,k:'dot'});}}
function confetti(x,y){const cols=['#ffd24a','#ff7a8a','#7ad6ff','#8fe3a6','#c9a6ff','#fff'];for(let i=0;i<44;i++){const a=Math.random()*6.28,s=60+Math.random()*180;parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-140,l:1.6,m:1.6,c:cols[i%6],s:3+Math.random()*2,k:'conf',r:Math.random()*6,vr:(Math.random()-.5)*14});}}
const ball={x:(FX0+FX1)/2,y:GCY,vx:0,vy:0,r:6.5,rot:0,reset:0,last:0};
function ballCenter(){ball.x=(FX0+FX1)/2;ball.y=GCY;ball.vx=ball.vy=0;}
function goal(side){
  G.goals++;$('goals').textContent=G.goals;ball.reset=1.7;ball.vx=ball.vy=0;
  confetti(ball.x,ball.y);sfx.goal();G.shake=.7;
  pops.push({x:(FX0+FX1)/2,y:GCY-30,txt:say('GOAL!'),l:1.8,m:1.8});track('goal');
  if(quest.on&&!quest.done&&G.goals-quest.base>=3){quest.done=true;try{localStorage.setItem('tolie.quest','1');}catch(e){}showLoc('Challenge complete!');G.locT=4;track('quest-done');}
}
function updateBall(dt,can){
  const b=ball;
  if(b.reset>0){b.reset-=dt;if(b.reset<=0)ballCenter();return;}
  b.x+=b.vx*dt;b.y+=b.vy*dt;const f=Math.exp(-dt*1.2);b.vx*=f;b.vy*=f;b.rot+=(b.vx/b.r)*dt;
  const r=b.r,inG=Math.abs(b.y-GCY)<GH/2-2;
  if(b.y<FY0+r){b.y=FY0+r;b.vy=Math.abs(b.vy)*.82;}
  if(b.y>FY1-r){b.y=FY1-r;b.vy=-Math.abs(b.vy)*.82;}
  if(b.x<FX0+r){if(inG){if(b.x<FX0-5){goal(-1);return;}}else{b.x=FX0+r;b.vx=Math.abs(b.vx)*.82;}}
  if(b.x>FX1-r){if(inG){if(b.x>FX1+5){goal(1);return;}}else{b.x=FX1-r;b.vx=-Math.abs(b.vx)*.82;}}
  if(G.scene!=='world')return;
  const dx=b.x-P.x,dy=b.y-(P.y-3),d=Math.hypot(dx,dy),md=r+7;
  if(d<md&&d>.01){
    const nx=dx/d,ny=dy/d;b.x=P.x+nx*md;b.y=P.y-3+ny*md;
    const sp=Math.hypot(P.vx,P.vy),imp=Math.max(50,sp*1.15);
    b.vx=P.vx*1.12+nx*imp*.5;b.vy=P.vy*1.12+ny*imp*.5;
    if(G.t-b.last>.14&&sp>22){sfx.kick();b.last=G.t;puff(b.x,b.y,3,'rgba(255,255,255,.6)',30,.3,2);}
  }
}
const DIRV={right:[1,0],left:[-1,0],up:[0,-1],down:[0,1]};
function ballNear(){return G.scene==='world'&&ball.reset<=0&&Math.hypot(P.x-ball.x,(P.y-3)-ball.y)<30&&P.x>FEX0&&P.x<FEX1&&P.y>FEY0&&P.y<FEY1;}
function shoot(){const v=DIRV[P.dir];const d=Math.hypot(P.x-ball.x,(P.y-3)-ball.y);const toB=[ball.x-P.x,ball.y-(P.y-3)];
  const dot=toB[0]*v[0]+toB[1]*v[1];let vx=v[0],vy=v[1];if(dot<0){vx=toB[0]/(d||1);vy=toB[1]/(d||1);}
  ball.vx=vx*430;ball.vy=vy*430;sfx.kick();puff(ball.x,ball.y,8,'rgba(255,255,255,.7)',70,.35,2.2);G.shake=Math.max(G.shake,.12);}

/* =====================================================================
   dialog
   ===================================================================== */
function openDlg(key,vars){
  let d=DL[key];if(!d||!d.pages.length)return;
  if(vars)d={name:d.name,links:d.links,pages:d.pages.map(p=>{for(const n in vars)p=p.split('{'+n+'}').join(vars[n]);return p;})};
  track('open',{item:key});
  G.dlg={d:d,page:0,shown:0,done:false,acc:0};
  $('dName').textContent=d.name;$('dText').textContent='';$('dLinks').innerHTML='';$('dNext').style.visibility='hidden';
  $('dlg').classList.add('on');sfx.blip();if(key==='cat')sfx.meow();
}
function closeDlg(){G.dlg=null;$('dlg').classList.remove('on');}
function advanceDlg(){
  const D=G.dlg;if(!D)return;
  const txt=D.d.pages[D.page];
  if(!D.done){D.shown=txt.length;return;}
  if(D.page<D.d.pages.length-1){D.page++;D.shown=0;D.done=false;D.acc=0;$('dLinks').innerHTML='';sfx.blip();}
  else closeDlg();
}
function updateDlg(dt){
  const D=G.dlg;if(!D||D.done)return;
  const txt=D.d.pages[D.page];
  const before=Math.floor(D.shown);D.shown=Math.min(txt.length,D.shown+dt*52);
  if(Math.floor(D.shown)!==before&&Math.floor(D.shown)%3===0)sfx.tick();
  $('dText').textContent=txt.slice(0,Math.floor(D.shown));
  if(D.shown>=txt.length){
    D.done=true;$('dText').textContent=txt;$('dNext').style.visibility='visible';
    if(D.page===D.d.pages.length-1&&D.d.links){const L=$('dLinks');L.innerHTML='';D.d.links.forEach(l=>{const a=document.createElement('a');a.textContent=l.t;a.href=l.u;a.target='_blank';a.rel='noopener';L.appendChild(a);});}
  }
}

/* =====================================================================
   movement + scenes
   ===================================================================== */
function blockedAt(x,y,list,extra){
  const hx=6,top=y-4,bot=y+2;
  for(let i=0;i<list.length;i++){const c=list[i];if(x+hx>c.x&&x-hx<c.x+c.w&&bot>c.y&&top<c.y+c.h)return true;}
  return extra?extra(x,y):false;
}
function movePlayer(dt,list,bd,extra,can){
  let ix=0,iy=0;
  if(can){
    if(keys.a||keys.arrowleft)ix-=1;if(keys.d||keys.arrowright)ix+=1;if(keys.w||keys.arrowup)iy-=1;if(keys.s||keys.arrowdown)iy+=1;
    if(Math.hypot(joy.x,joy.y)>.18){ix+=joy.x;iy+=joy.y;}
  }
  const m=Math.hypot(ix,iy);if(m>1){ix/=m;iy/=m;}
  const sp=(keys.shift||joy.run)?170:108;
  const k=1-Math.exp(-dt*(m>0?11:15));
  P.vx+=(ix*sp-P.vx)*k;P.vy+=(iy*sp-P.vy)*k;
  const nx=P.x+P.vx*dt;if(!blockedAt(nx,P.y,list,extra))P.x=nx;else P.vx=0;
  const ny=P.y+P.vy*dt;if(!blockedAt(P.x,ny,list,extra))P.y=ny;else P.vy=0;
  P.x=clamp(P.x,bd.x0,bd.x1);P.y=clamp(P.y,bd.y0,bd.y1);
  const spd=Math.hypot(P.vx,P.vy);P.mv=spd>14;
  if(m>.15){if(Math.abs(ix)>Math.abs(iy)+.01)P.dir=ix>0?'right':'left';else P.dir=iy>0?'down':'up';}
  P.ph+=spd*dt*.17;
  if(P.mv){P.acc+=spd*dt;if(P.acc>24){P.acc=0;sfx.step();if(G.scene==='world')puff(P.x,P.y,2,'rgba(220,200,160,.55)',14,.4,2.2);}}
}
function go(cb){if(G.trans)return;G.trans={a:0,dir:1,cb:cb};}
function enterBuilding(b){
  sfx.door();go(()=>{G.scene=b.id;const I=INT[b.id];buildIntCol(I);P.x=I.w*T/2;P.y=I.h*T-14;P.vx=P.vy=0;P.dir='up';showLoc(b.label);track('enter',{place:b.id});});
}
function exitBuilding(){
  const b=B[G.scene];sfx.door();go(()=>{G.scene='world';P.x=b.door.x+T;P.y=b.py+b.ph+18;P.vx=P.vy=0;P.dir='down';showLoc(areaName());});
}
function showLoc(name){G.loc=name;const el=$('loc');el.textContent=say(name);el.classList.add('on');G.locT=2.6;}
const AREAS=[{n:'Futsal court',x:42,y:11.5,r:9},{n:'The plaza',x:26,y:20,r:6},{n:'Lily pond',x:32,y:26.5,r:5},{n:'Home street',x:26,y:9,r:5},{n:'Office row',x:11,y:13,r:7},{n:'Blog lane',x:10,y:29,r:6},{n:'Hobby den',x:20,y:29,r:4},{n:'Lab yard',x:43,y:30,r:7}];
function areaName(){for(const a of AREAS){if(Math.hypot(P.x/T-a.x,P.y/T-a.y)<a.r)return a.n;}return 'Tolie town';}
function nearestInter(){
  let best=null,bd=1e9;
  if(G.scene==='world'){for(const o of worldInter){const d=Math.hypot(P.x-o.x,(P.y-4)-o.y);if(d<o.r&&d<bd){best=o;bd=d;}}}
  else{const I=INT[G.scene];for(const o of I.obj){if(!o.dlg)continue;const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;const dx=Math.max(X-P.x,0,P.x-(X+W)),dy=Math.max(Y-P.y,0,P.y-(Y+H));const d=WALL_T[o.t]?Math.hypot(dx*2.5,dy):Math.hypot(dx,dy);const lim=WALL_T[o.t]?72:28;if(d>=lim)continue;const vx=X+W/2-P.x,vy=Y+H/2-P.y,vm=Math.hypot(vx,vy)||1,fv=DIRV[P.dir]||[0,0];const sc=d+(((vx*fv[0]+vy*fv[1])/vm>.45)?0:40);if(sc<bd){best={x:X+W/2,y:Y+(o.t==='desk'||o.t==='bed'?0:o.h*T*.4),dlg:o.dlg};bd=sc;}}}
  return best;
}
function action(){
  if(!G.started){startGame();return;}
  if(G.trans||G.modal)return;
  if(G.dlg){advanceDlg();return;}
  if(ballNear()){shoot();return;}
  const o=nearestInter();if(o){found(o.dlg);if(o.dlg==='cat')CAT.follow=true;if(o.dlg==='mail')openModal('form');else if(o.dlg==='card')openModal('card');else if(o.dlg==='map')openModal('guide');else if(o.dlg==='friend')talkFriend();else openDlg(o.dlg);}
}

/* =====================================================================
   update
   ===================================================================== */
/* once you’ve said hi, the cat tags along (outdoors only) */
function updateCat(dt){
  if(!CAT.follow)return;
  const dx=P.x-CAT.x,dy=P.y-CAT.y,d=Math.hypot(dx,dy),ok=(x,y)=>!blockedAt(x,y,colliders,inPond);
  CAT.mv=d>34;
  if(CAT.mv){
    const sp=Math.min(190,60+d*1.6),vx=dx/d*sp*dt,vy=dy/d*sp*dt;
    if(ok(CAT.x+vx,CAT.y+vy)){CAT.x+=vx;CAT.y+=vy;CAT.stuck=0;}
    else if(Math.abs(vx)>.05&&ok(CAT.x+vx,CAT.y)){CAT.x+=vx;CAT.stuck=0;}
    else if(Math.abs(vy)>.05&&ok(CAT.x,CAT.y+vy)){CAT.y+=vy;CAT.stuck=0;}
    else CAT.stuck+=dt;
    CAT.hop+=dt*14;
  }
  /* too far away, or stuck behind a wall: pop up right behind the player */
  if(d>340||CAT.stuck>1.2){const v=DIRV[P.dir];CAT.x=P.x-v[0]*22;CAT.y=P.y-v[1]*22+1;CAT.stuck=0;puff(CAT.x,CAT.y-8,6,'rgba(255,240,210,.7)',26,.5,2.4);}
  catInter.x=CAT.x;catInter.y=CAT.y-6;
}
function worldScale(){return clamp(Math.min(VH/520,VW/430),.9,2.4);}
function update(dt){
  G.night+=(G.nightT-G.night)*Math.min(1,dt*2.2);
  const can=G.started&&!G.dlg&&!G.trans&&!G.modal;
  if(G.scene==='world'){
    movePlayer(dt,colliders,{x0:T,y0:T,x1:WPX-T,y1:HPX-T},inPond,can);
    updateBall(dt,can);updateCat(dt);
    if(can){for(const b of BL){const d=b.door;if(P.x>d.x+4&&P.x<d.x+d.w-4&&P.y>d.y+4&&P.y<d.y+T-6){enterBuilding(b);break;}}}
    const S=worldScale(),vw=VW/S,vh=VH/S;
    let tx=P.x+P.vx*.3-vw/2,ty=P.y-14+P.vy*.3-vh/2;
    tx=WPX<=vw?(WPX-vw)/2:clamp(tx,0,WPX-vw);ty=HPX<=vh?(HPX-vh)/2:clamp(ty,0,HPX-vh);
    const k=1-Math.exp(-dt*5);if(!G.camInit){cam.x=tx;cam.y=ty;G.camInit=true;}cam.x+=(tx-cam.x)*k;cam.y+=(ty-cam.y)*k;
    const inCourt=P.x>FEX0&&P.x<FEX1&&P.y>FEY0&&P.y<FEY1;$('score').classList.toggle('on',inCourt&&G.started);
    if(G.started){G.areaT=(G.areaT||0)-dt;if(G.areaT<=0){G.areaT=.4;const n=areaName();if(n!==G.area){G.area=n;showLoc(n);}}}
    BL.forEach(b=>{if(b.smoke&&Math.random()<dt*2.2)parts.push({x:b.smoke.x+(Math.random()-.5)*4,y:b.smoke.y,vx:6+Math.random()*6,vy:-16-Math.random()*8,l:2.4,m:2.4,c:'rgba(230,230,240,.5)',s:3,k:'smoke'});});
    for(const f of FF){f.a+=(Math.random()-.5)*dt*3;f.x+=Math.cos(f.a)*f.sp*dt;f.y+=Math.sin(f.a)*f.sp*dt*.7;if(f.x<0)f.x=WPX;if(f.x>WPX)f.x=0;if(f.y<0)f.y=HPX;if(f.y>HPX)f.y=0;}
  } else {
    const I=INT[G.scene],Wp=I.w*T,Hp=I.h*T,d0=Wp/2-T,d1=Wp/2+T;
    movePlayer(dt,intCol,{x0:T*.8,y0:3*T+8,x1:Wp-T*.8,y1:Hp+14},(x,y)=>(y>Hp-8&&(x<d0+6||x>d1-6)),can);
    if(can&&P.y>Hp+6&&P.x>d0&&P.x<d1)exitBuilding();
    $('score').classList.remove('on');
  }
  if(G.trans){const T2=G.trans;T2.a+=dt*3.4*T2.dir;if(T2.dir===1&&T2.a>=1){T2.a=1;T2.dir=-1;T2.cb();}else if(T2.dir===-1&&T2.a<=0){G.trans=null;}}
  updateDlg(dt);
  G.shake=Math.max(0,G.shake-dt*1.6);
  if(G.locT>0){G.locT-=dt;if(G.locT<=0)$('loc').classList.remove('on');}
  if(G.helpT>0){G.helpT-=dt;if(G.helpT<=0)$('help').classList.remove('on');}
  for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.l-=dt;if(p.l<=0){parts.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.k==='conf'){p.vy+=360*dt;p.r+=p.vr*dt;}else if(p.k==='smoke'){p.s+=dt*4;}else{p.vy+=30*dt;}}
  for(let i=pops.length-1;i>=0;i--){pops[i].l-=dt;if(pops[i].l<=0)pops.splice(i,1);}
}

/* =====================================================================
   render: world
   ===================================================================== */
const objs=[];
function drawTree(tr,t){const s=TSPR[tr.k];ctx.save();ctx.translate(tr.x,tr.y);ctx.transform(1,0,Math.sin(t*.9+tr.ph)*.025,1,0,0);ctx.scale(tr.s,tr.s);ctx.drawImage(s.c,-s.ax,-s.ay,s.W,s.H);ctx.restore();}
function drawLamp(l){
  const x=l.x,y=l.y;shadowE(ctx,x+1,y,6,2.4,.3);
  ctx.fillStyle='#2b2f3d';rrect(ctx,x-2,y-34,4,34,1.5);ctx.fill();ctx.fillRect(x-4,y-2,8,3);
  ctx.fillStyle='#2b2f3d';rrect(ctx,x-6,y-42,12,9,3);ctx.fill();
  ctx.fillStyle=mix('#fff0c0','#ffd070',G.night);rrect(ctx,x-4.5,y-40.5,9,6,2);ctx.fill();
}
function drawSign(){
  const x=SIGN.x,y=SIGN.y;shadowE(ctx,x,y,12,4,.3);
  ctx.fillStyle='#6b4527';rrect(ctx,x-3,y-46,6,46,2);fs(ctx,'#6b4527','#2f1d10',1);
  const arrows=[['OFFICE',-1,-40,'#3f6aa8'],['BLOG',-1,-29,'#7a8f3d'],['LAB',1,-40,'#2f7f86'],['COURT',1,-29,'#c8553d'],['DEN',-1,-18,'#8a4a8f']];
  ctx.font='600 8.5px '+FONT;ctx.textBaseline='middle';
  arrows.forEach(a=>{const w=40,dir=a[1],bx=dir<0?x-w-2:x+2;ctx.beginPath();ctx.moveTo(bx+(dir<0?0:w),a[2]-5);ctx.lineTo(bx+(dir<0?w:0),a[2]-5);ctx.lineTo(bx+(dir<0?w:0),a[2]+5);ctx.lineTo(bx+(dir<0?0:w),a[2]+5);ctx.lineTo(bx+(dir<0?-6:w+6),a[2]);ctx.closePath();fs(ctx,a[3],'#1b1426',1.2);ctx.fillStyle='#fff4dc';ctx.textAlign='center';ctx.fillText(a[0],bx+w/2+(dir<0?2:-2),a[2]);});
}
function drawMail(){
  const x=MAIL.x,y=MAIL.y;shadowE(ctx,x,y,8,3,.3);
  ctx.fillStyle='#6b4527';rrect(ctx,x-2,y-20,4,20,1);ctx.fill();
  rrect(ctx,x-9,y-33,18,14,5);fs(ctx,'#3f6aa8','#1b2c48',1.3);ctx.fillStyle='rgba(255,255,255,.2)';ctx.fillRect(x-7,y-31,14,3);
  ctx.fillStyle='#1b2c48';rrect(ctx,x-4,y-27,8,2.4,1);ctx.fill();
  ctx.fillStyle='#e8744f';ctx.fillRect(x+9,y-36,2,9);ctx.fillRect(x+9,y-36,6,4);
}
function drawBench(b){
  shadowE(ctx,b.x,b.y+1,16,4,.28);
  ctx.fillStyle='#4a3020';ctx.fillRect(b.x-13,b.y-8,3,9);ctx.fillRect(b.x+10,b.y-8,3,9);
  rrect(ctx,b.x-15,b.y-16,30,5,2);fs(ctx,'#b07a4a','#3a2616',1);rrect(ctx,b.x-15,b.y-9,30,5,2);fs(ctx,'#c28a56','#3a2616',1);
}
function drawBallSprite(c,b){
  shadowE(c,b.x,b.y+1,b.r*.95,b.r*.42,.32);
  c.save();c.translate(b.x,b.y-b.r*.75);
  ell(c,0,0,b.r,b.r);fs(c,'#fdfdfb','#1d1d26',1.2);
  c.rotate(b.rot);c.fillStyle='#22232e';
  const pent=(px,py,s)=>{c.beginPath();for(let i=0;i<5;i++){const a=i/5*6.283-1.57;c.lineTo(px+Math.cos(a)*s,py+Math.sin(a)*s);}c.closePath();c.fill();};
  pent(0,0,2.5);for(let i=0;i<5;i++){const a=i/5*6.283;pent(Math.cos(a)*b.r*.78,Math.sin(a)*b.r*.78,1.6);}
  c.restore();
}
function drawMap(){
  ctx.save();ctx.translate(MAP.x,MAP.y);ctx.scale(1.35,1.35);
  const x=0,y=0;shadowE(ctx,x,y,17,4,.3);
  ctx.fillStyle='#6b4527';ctx.fillRect(x-13,y-30,3,30);ctx.fillRect(x+10,y-30,3,30);
  rrect(ctx,x-17,y-42,34,26,3);fs(ctx,'#8a5a34','#2f1d10',1.2);
  ctx.fillStyle='#fff1d2';ctx.fillRect(x-14,y-39,28,20);
  ctx.strokeStyle='#d9c39a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x-12,y-29);ctx.lineTo(x+12,y-29);ctx.moveTo(x,y-37);ctx.lineTo(x,y-21);ctx.stroke();
  [[-10,-37,'#c8553d'],[-11,-26,'#7a8f3d'],[4,-37,'#3f6aa8'],[5,-26,'#2f7f86'],[-4,-26,'#8a4a8f']].forEach(q=>{ctx.fillStyle=q[2];ctx.fillRect(x+q[0],y+q[1],6,5);});
  ctx.fillStyle='#e8744f';ell(ctx,x+1,y-29,1.8,1.8);ctx.fill();
  ctx.restore();
}
const KF={shirt:'#2d5fa8',shirtS:'#234a85',hair:'#1f1a22',hairD:'#141018',hairL:'#3a3040',short:'#a8324a'};
/* Putri Ayu Astari, tolie's fiancée: the same chibi with long hair, glasses and a dress */
const KP={shirt:'#e9a0b0',shirtS:'#d4849a',short:'#e9a0b0',hair:'#3f2415',hairD:'#2c180d',hairL:'#74462a',shoe:'#8a3a4e'};
function drawPutri(c,x,y,t){
  const bob=Math.sin(t*2+.8)*-.7;
  c.save();c.translate(x,y+bob);
  /* long hair behind the body */
  c.beginPath();c.moveTo(-12.6,-34);c.bezierCurveTo(-15.6,-24,-14.6,-17,-11.4,-13.2);c.quadraticCurveTo(0,-10.6,11.4,-13.2);c.bezierCurveTo(14.6,-17,15.6,-24,12.6,-34);c.closePath();
  fs(c,KP.hair,K.ol,1.3);
  c.restore();
  const sv={};for(const k in KP){sv[k]=K[k];K[k]=KP[k];}drawChibi(c,x,y,'down',0,false,t+.8);
  c.save();c.translate(x,y+bob);
  /* skirt over the shorts */
  c.beginPath();c.moveTo(-7.6,-17.6);c.lineTo(7.6,-17.6);c.lineTo(10.6,-7.6);c.quadraticCurveTo(0,-5.8,-10.6,-7.6);c.closePath();fs(c,K.shirt,K.ol,1.1);
  c.strokeStyle='rgba(120,40,60,.28)';c.lineWidth=.9;[-4.6,0,4.6].forEach(px=>{c.beginPath();c.moveTo(px*.7,-16.4);c.lineTo(px,-8);c.stroke();});
  c.fillStyle=K.shirtS;rrect(c,-7.6,-18.6,15.2,2.2,1);c.fill();
  /* strands framing the face, over the shoulders */
  for(let i=-1;i<=1;i+=2){c.beginPath();c.moveTo(i*11.6,-35);c.bezierCurveTo(i*13.8,-28,i*13,-22,i*10.4,-18.4);c.quadraticCurveTo(i*9.2,-23,i*9.6,-30);c.closePath();fs(c,K.hair,K.ol,1.1);}
  /* hair clip */
  c.fillStyle='#f4c542';c.strokeStyle=K.ol;c.lineWidth=.9;c.save();c.translate(-7.6,-41.6);c.rotate(-.5);rrect(c,-3,-1.2,6,2.4,1.1);c.fill();c.stroke();c.restore();
  c.restore();
  for(const k in sv)K[k]=sv[k];
}
function drawFriend(t){const sv={};for(const k in KF){sv[k]=K[k];K[k]=KF[k];}drawChibi(ctx,FRIEND.x,FRIEND.y,'down',0,false,t+1.3);for(const k in sv)K[k]=sv[k];}
/* the little star above anything not opened yet */
function drawMark(x,y,t){
  ctx.save();ctx.translate(x,y+Math.sin(t*3+x)*2);ctx.globalAlpha=.8+.2*Math.sin(t*4+x);
  ctx.beginPath();for(let i=0;i<8;i++){const r=i%2?2.2:6.5,a=i/8*6.283-1.571;ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);}ctx.closePath();
  fs(ctx,'#ffd24a','#5a2a12',1);ctx.restore();
}
function renderWorld(dt){
  const S=worldScale(),vw=VW/S,vh=VH/S,t=G.t;
  let cx=cam.x,cy=cam.y;if(G.shake>0){cx+=(Math.random()-.5)*G.shake*7;cy+=(Math.random()-.5)*G.shake*7;}
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#0a1020';ctx.fillRect(0,0,VW,VH);
  ctx.setTransform(S*DPR,0,0,S*DPR,-cx*S*DPR,-cy*S*DPR);
  const sx=Math.max(0,cx),sy=Math.max(0,cy),ex=Math.min(WPX,cx+vw),ey=Math.min(HPX,cy+vh);
  if(ex>sx&&ey>sy)ctx.drawImage(ground,sx*GS,sy*GS,(ex-sx)*GS,(ey-sy)*GS,sx,sy,ex-sx,ey-sy);
  /* pond shimmer */
  ctx.save();ctx.beginPath();ctx.ellipse(pond.x,pond.y,pond.rx,pond.ry,0,0,Math.PI*2);ctx.clip();
  ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=1.2;
  for(let i=0;i<9;i++){const px=pond.x+Math.sin(t*.4+i*2.1)*pond.rx*.75,py=pond.y+Math.cos(t*.3+i*1.7)*pond.ry*.7;ctx.beginPath();ctx.ellipse(px,py,10+Math.sin(t+i)*3,3,0,0,Math.PI*2);ctx.stroke();}
  if(G.night>.4){ctx.fillStyle='rgba(255,244,200,'+(.22*G.night)+')';ell(ctx,pond.x+30,pond.y-12,16,6);ctx.fill();}
  ctx.restore();
  /* scoreboard */
  ctx.fillStyle='#1b2438';rrect(ctx,41*T-26,FEY0-22,52+T,22,5);fs(ctx,'#1b2438','#e9f1fb',1.5);
  ctx.font='600 13px '+FONT;ctx.fillStyle='#ffd24a';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(say('GOALS')+'  '+G.goals,42*T-10+10,FEY0-11);
  /* sorted objects */
  objs.length=0;
  const m=70;
  for(const tr of TREEL){if(tr.x<cx-m||tr.x>cx+vw+m||tr.y<cy-10||tr.y>cy+vh+130)continue;objs.push({y:tr.y,f:()=>drawTree(tr,t)});}
  for(const l of LAMPS){if(l.x<cx-m||l.x>cx+vw+m||l.y<cy||l.y>cy+vh+60)continue;objs.push({y:l.y,f:()=>drawLamp(l)});}
  for(const b of BL){if(b.px+b.pw<cx-m||b.px>cx+vw+m||b.py+b.ph<cy-10||b.py>cy+vh+40)continue;objs.push({y:b.py+b.ph,f:()=>ctx.drawImage(b.spr,b.px-BPAD,b.py-BPAD,b.pw+BPAD*2,b.ph+BPAD*2)});}
  objs.push({y:SIGN.y,f:drawSign},{y:MAIL.y,f:drawMail},{y:CAT.y,f:()=>drawCat(ctx,CAT.x,CAT.y-(CAT.mv?Math.abs(Math.sin(CAT.hop))*3:0),t)});
  BENCHES.forEach(b=>objs.push({y:b.y,f:()=>drawBench(b)}));
  objs.push({y:MAP.y,f:drawMap},{y:FRIEND.y,f:()=>drawFriend(t)});
  objs.push({y:ball.y,f:()=>drawBallSprite(ctx,ball)});
  objs.push({y:P.y,f:()=>drawChibi(ctx,P.x,P.y,P.dir,P.ph,P.mv,t)});
  objs.sort((a,b)=>a.y-b.y);
  for(const o of objs)o.f();
  drawParts();
  drawPops();
  /* night lighting */
  if(G.night>.02)lightPass(S,cx,cy,vw,vh);
  /* fireflies */
  if(G.night>.05){ctx.save();for(const f of FF){if(f.x<cx-10||f.x>cx+vw+10||f.y<cy-10||f.y>cy+vh+10)continue;const a=(.5+.5*Math.sin(t*2+f.ph))*G.night;const gr=ctx.createRadialGradient(f.x,f.y,0,f.x,f.y,f.r*5);gr.addColorStop(0,'rgba(255,240,140,'+(a*.9)+')');gr.addColorStop(1,'rgba(255,240,140,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(f.x,f.y,f.r*5,0,6.3);ctx.fill();}ctx.restore();}
  /* interaction prompt */
  if(G.started&&!G.trans){
    const near=G.dlg?null:nearestInter();
    for(const o of worldInter){if(!seen.has(o.dlg)&&o!==near)drawMark(o.x,o.y-o.m,t);}
    for(const b of BL){if(b.todo)drawMark(b.door.x+T,b.py-6,t);}
    if(!G.dlg){
      let pt=null;
      if(ballNear())pt={x:ball.x,y:ball.y-22};else if(near)pt={x:near.x,y:near.y-30};
      if(pt)drawPrompt(pt.x,pt.y+Math.sin(t*5)*2);
    }
  }
}
function drawPrompt(x,y){
  ctx.fillStyle='rgba(255,246,226,.97)';rrect(ctx,x-11,y-11,22,22,7);fs(ctx,'rgba(255,246,226,.97)','#5a3b2e',2);
  ctx.beginPath();ctx.moveTo(x-4,y+11);ctx.lineTo(x,y+16);ctx.lineTo(x+4,y+11);ctx.closePath();ctx.fillStyle='rgba(255,246,226,.97)';ctx.fill();
  ctx.font='600 14px '+FONT;ctx.fillStyle='#5a3b2e';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('E',x,y+.5);
}
function drawParts(){
  for(const p of parts){const a=clamp(p.l/p.m,0,1);
    if(p.k==='conf'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.globalAlpha=Math.min(1,a*2);ctx.fillStyle=p.c;ctx.fillRect(-p.s,-p.s*.5,p.s*2,p.s);ctx.restore();}
    else if(p.k==='smoke'){ctx.globalAlpha=a*.5;ctx.fillStyle='#d8dae6';ell(ctx,p.x,p.y,p.s,p.s);ctx.fill();ctx.globalAlpha=1;}
    else{ctx.globalAlpha=a;ctx.fillStyle=p.c;ell(ctx,p.x,p.y,p.s*a+.5,p.s*a+.5);ctx.fill();ctx.globalAlpha=1;}
  }
}
function drawPops(){
  for(const p of pops){const a=clamp(p.l/p.m,0,1),k=1-a;ctx.save();ctx.globalAlpha=Math.min(1,a*3);ctx.font='600 '+(26+Math.sin(k*5)*3)+'px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=5;ctx.strokeStyle='#5a2a12';ctx.strokeText(p.txt,p.x,p.y-k*26);ctx.fillStyle='#ffd24a';ctx.fillText(p.txt,p.x,p.y-k*26);ctx.restore();}
}
function lightPass(S,cx,cy,vw,vh){
  const k=G.night,w=lightCv.width,h=lightCv.height;
  lctx.setTransform(1,0,0,1,0,0);lctx.globalCompositeOperation='source-over';lctx.clearRect(0,0,w,h);
  lctx.fillStyle='rgba(10,14,48,'+(.66*k)+')';lctx.fillRect(0,0,w,h);
  lctx.globalCompositeOperation='destination-out';
  const sc=S/2;lctx.setTransform(sc,0,0,sc,-cx*sc,-cy*sc);
  const vis=[];
  const consider=(x,y,r,c,a,fl,ph)=>{if(x<cx-r||x>cx+vw+r||y<cy-r||y>cy+vh+r)return;const rr=r*(fl?1+Math.sin(G.t*7+ph)*fl:1);vis.push({x:x,y:y,r:rr,c:c,a:a});};
  for(const L of LIGHTS)consider(L.x,L.y,L.r,L.c,L.a,L.fl,L.ph);
  consider(P.x,P.y-20,96,'255,214,150',.85,.02,0);
  consider(ball.x,ball.y,30,'255,255,255',.35,0,0);
  for(const f of FF)consider(f.x,f.y,22,'255,240,140',.4*(.5+.5*Math.sin(G.t*2+f.ph)),0,0);
  if(G.t%1>-1){for(const L of vis){const gr=lctx.createRadialGradient(L.x,L.y,L.r*.08,L.x,L.y,L.r);gr.addColorStop(0,'rgba(0,0,0,'+L.a+')');gr.addColorStop(1,'rgba(0,0,0,0)');lctx.fillStyle=gr;lctx.beginPath();lctx.arc(L.x,L.y,L.r,0,6.3);lctx.fill();}}
  lctx.globalCompositeOperation='source-over';
  ctx.setTransform(1,0,0,1,0,0);ctx.drawImage(lightCv,0,0,cv.width,cv.height);
  ctx.globalCompositeOperation='lighter';
  ctx.setTransform(S*DPR,0,0,S*DPR,-cx*S*DPR,-cy*S*DPR);
  for(const L of vis){const gr=ctx.createRadialGradient(L.x,L.y,0,L.x,L.y,L.r);gr.addColorStop(0,'rgba('+L.c+','+(.26*k*L.a)+')');gr.addColorStop(1,'rgba('+L.c+',0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(L.x,L.y,L.r,0,6.3);ctx.fill();}
  for(const b of BL){for(const wn of b.win){if(wn.x<cx-40||wn.x>cx+vw+40||wn.y<cy-40||wn.y>cy+vh+40)continue;ctx.fillStyle='rgba(255,196,104,'+(.62*k)+')';ctx.fillRect(wn.x,wn.y,wn.w,wn.h);}}
  ctx.globalCompositeOperation='source-over';
}

/* =====================================================================
   render: interiors
   ===================================================================== */
function monitor(c,x,y,w,h,kind,seed){
  rrect(c,x,y,w,h,3);fs(c,'#2a2f3d','#14161e',1.2);
  const sx=x+3,sy=y+3,sw=w-6,sh=h-8;c.fillStyle=kind==='text'?'#f6f1e4':'#10192e';c.fillRect(sx,sy,sw,sh);
  c.save();c.beginPath();c.rect(sx,sy,sw,sh);c.clip();
  const pal=['#7ad6ff','#ffd37a','#c3a6ff','#8fe3a6'];
  if(kind==='chart'){for(let i=0;i<6;i++){const bh=(.3+.6*Math.abs(Math.sin(G.t*.8+i*1.3+seed)))*sh*.8;c.fillStyle=pal[i%4];c.fillRect(sx+4+i*(sw/6.4),sy+sh-bh-3,sw/9,bh);}}
  else{const rows=Math.floor(sh/5);for(let i=0;i<rows;i++){const wd=(hash2(i,seed)*.6+.2)*sw*(i%3===0?.7:1);c.fillStyle=kind==='text'?'#7a6a7e':pal[i%4];c.fillRect(sx+3+(i%4===2?6:0),sy+3+i*5,wd,2.2);}
    if(Math.sin(G.t*5)>0){c.fillStyle=kind==='text'?'#34243a':'#fff';c.fillRect(sx+4+(hash2(7,seed)*sw*.5),sy+3+Math.floor((G.t*1.5)%rows)*5,3,3);}}
  c.restore();
  c.fillStyle='#1b1e29';c.fillRect(x+w/2-3,y+h,6,4);rrect(c,x+w/2-10,y+h+3,20,3,1.5);c.fill();
}
function flask(c,x,y,col,t,ph){
  c.beginPath();c.moveTo(x-2.5,y-14);c.lineTo(x+2.5,y-14);c.lineTo(x+2.5,y-8);c.lineTo(x+8,y);c.lineTo(x-8,y);c.lineTo(x-2.5,y-8);c.closePath();fs(c,'rgba(220,240,255,.35)','#6b8a9a',1.2);
  c.fillStyle=col;c.beginPath();c.moveTo(x-5.5,y-3);c.lineTo(x+5.5,y-3);c.lineTo(x+8,y);c.lineTo(x-8,y);c.closePath();c.fill();
  c.fillStyle='rgba(255,255,255,.7)';for(let i=0;i<2;i++){const by=y-1-((t*8+i*5+ph)%9);ell(c,x-2+i*4,by,.9,.9);c.fill();}
}
const FUR={
  jersey(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T,cx=X+W/2;
    c.strokeStyle='#3a2616';c.lineWidth=1.6;c.beginPath();c.moveTo(cx,Y);c.lineTo(cx,Y+6);c.stroke();
    c.fillStyle='#7a4a2b';c.fillRect(cx-10,Y+5,20,2.5);
    const path=()=>{c.beginPath();c.moveTo(X+W*.3,Y+8);c.quadraticCurveTo(cx,Y+14,X+W*.7,Y+8);c.lineTo(X+W,Y+16);c.lineTo(X+W*.9,Y+25);c.lineTo(X+W*.8,Y+21);c.lineTo(X+W*.8,Y+H);c.lineTo(X+W*.2,Y+H);c.lineTo(X+W*.2,Y+21);c.lineTo(X+W*.1,Y+25);c.lineTo(X,Y+16);c.closePath();};
    c.save();path();c.clip();for(let i=0;i<9;i++){c.fillStyle=i%2?'#a8203f':'#1c4a9a';c.fillRect(X+i*W/9,Y,W/9+.5,H);}c.restore();
    path();c.strokeStyle='#1b1426';c.lineWidth=1.3;c.stroke();
    c.fillStyle='#f4c542';c.textAlign='center';c.textBaseline='middle';c.font='700 7px '+FONT;c.fillText('MESSI',cx,Y+22);c.font='700 17px '+FONT;c.fillText('10',cx,Y+36);},
  tv(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T,t=G.t;
    rrect(c,X-5,Y-5,W+10,H+10,6);fs(c,'#232838','#0e1018',1.6);
    c.save();rrect(c,X,Y,W,H,3);c.clip();
    const g=c.createLinearGradient(0,Y,0,Y+H);g.addColorStop(0,'#2a3a7a');g.addColorStop(.55,'#e88a8a');g.addColorStop(1,'#ffd27a');c.fillStyle=g;c.fillRect(X,Y,W,H);
    c.fillStyle='#fff4c8';ell(c,X+W*.78,Y+H*.3,7,7);c.fill();
    for(let i=0;i<3;i++){const cxp=X+((t*8+i*W*.4)%(W+40))-20,cyp=Y+H*(.25+i*.17);c.fillStyle='rgba(255,255,255,.55)';ell(c,cxp,cyp,16,5);c.fill();ell(c,cxp+10,cyp-3,10,5);c.fill();}
    c.fillStyle='#2f5a54';c.beginPath();c.moveTo(X,Y+H);c.lineTo(X,Y+H*.78);c.quadraticCurveTo(X+W*.25,Y+H*.58,X+W*.5,Y+H*.78);c.quadraticCurveTo(X+W*.75,Y+H*.96,X+W,Y+H*.7);c.lineTo(X+W,Y+H);c.closePath();c.fill();
    c.fillStyle='rgba(255,182,204,.9)';for(let i=0;i<8;i++){c.fillRect(X+((i*37+t*10)%W),Y+((i*23+t*14)%H),2,2);}
    c.restore();c.fillStyle='rgba(255,255,255,.08)';c.fillRect(X,Y,W,H*.35);
    c.fillStyle='#1b1e29';c.fillRect(X+W/2-14,Y+H+5,28,3);},
  movieposter(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;
    rrect(c,X-3,Y-3,W+6,H+6,3);fs(c,'#3a2616','#1b1208',1.5);
    c.fillStyle='#14151f';c.fillRect(X,Y,W,H);
    c.fillStyle='#2b2d3d';for(let i=0;i<5;i++){c.fillRect(X+2,Y+4+i*(H-8)/5,3,4);c.fillRect(X+W-5,Y+4+i*(H-8)/5,3,4);}
    const bx=X+W*.2,by=Y+H*.36,bw=W*.6,bh=H*.4;
    c.fillStyle='#e9e4da';c.fillRect(bx,by+7,bw,bh-7);
    c.save();c.translate(bx,by);c.rotate(-.12);c.fillStyle='#22232e';c.fillRect(0,0,bw,7);c.fillStyle='#e9e4da';for(let i=0;i<5;i++)c.fillRect(i*bw/5+2,0,bw/10,7);c.restore();
    c.fillStyle='#ffd24a';c.beginPath();for(let i=0;i<10;i++){const a=i/10*6.283-1.57,r=i%2?2.4:5.4;c.lineTo(X+W/2+Math.cos(a)*r,Y+H*.17+Math.sin(a)*r);}c.closePath();c.fill();},
  diploma(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;
    rrect(c,X-3,Y-3,W+6,H+6,3);fs(c,'#7a4a2b','#3a2616',1.5);
    c.fillStyle='#fff6e0';c.fillRect(X,Y,W,H);
    c.strokeStyle='#c9a24a';c.lineWidth=1.2;c.strokeRect(X+3,Y+3,W-6,H-6);
    c.fillStyle='#8a7a66';c.fillRect(X+W*.22,Y+H*.2,W*.56,2);c.fillRect(X+W*.12,Y+H*.36,W*.76,1.5);c.fillRect(X+W*.12,Y+H*.48,W*.76,1.5);c.fillRect(X+W*.12,Y+H*.6,W*.46,1.5);
    const sx=X+W*.76,sy=Y+H*.7;
    c.fillStyle='#c8432f';c.beginPath();c.moveTo(sx-3,sy+3);c.lineTo(sx-5,sy+10);c.lineTo(sx,sy+7);c.lineTo(sx+5,sy+10);c.lineTo(sx+3,sy+3);c.closePath();c.fill();
    ell(c,sx,sy,5,5);fs(c,'#d94a35','#7a2216',1);},
  cardtable(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;
    shadowE(c,X+W/2,Y+H,W*.5,5);
    c.fillStyle='#6b4527';rrect(c,X+W/2-3,Y+H*.55,6,H*.45,2);c.fill();
    ell(c,X+W/2,Y+H*.6,W*.48,H*.26);fs(c,'#a06f40','#3a2616',1.4);
    ell(c,X+W/2,Y+H*.52,W*.48,H*.26);fs(c,'#c99560','#3a2616',1.4);
    for(let i=0;i<3;i++){c.save();c.translate(X+W/2-8+i*8,Y+H*.42);c.rotate(-.28+i*.28);
      rrect(c,-9,-6,18,11,2);const g=c.createLinearGradient(-9,-6,9,5);g.addColorStop(0,'#1b2a5e');g.addColorStop(1,'#f2b27a');fs(c,g,'#fff4dc',.8);c.restore();}
    const s=.5+.5*Math.sin(G.t*3);c.fillStyle='rgba(255,236,170,'+(.4+.5*s)+')';c.fillRect(X+W/2+10,Y+H*.1,2,7);c.fillRect(X+W/2+7.5,Y+H*.1+2.5,7,2);},
  window(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T,k=G.night;
    rrect(c,X-4,Y-4,W+8,H+8,4);fs(c,'#7a4a2b','#3a2616',1.5);
    const g=c.createLinearGradient(0,Y,0,Y+H);g.addColorStop(0,mix('#8fd0ff','#0b1236',k));g.addColorStop(1,mix('#e1f3ff','#2a2f6a',k));c.fillStyle=g;c.fillRect(X,Y,W,H);
    if(k>.3){c.fillStyle='rgba(255,246,206,'+k+')';ell(c,X+W*.7,Y+H*.28,5,5);c.fill();for(let i=0;i<7;i++){c.fillStyle='rgba(255,255,255,'+(.5*k)+')';c.fillRect(X+hash2(i,9)*W,Y+hash2(i,4)*H*.7,1.5,1.5);}}
    c.fillStyle=mix('#2f3a5a','#0a0c1e',.6);for(let i=0;i<5;i++){const bw=W/5,bh=8+hash2(i,3)*16;c.fillRect(X+i*bw,Y+H-bh,bw-1,bh);}
    c.strokeStyle='#7a4a2b';c.lineWidth=3;c.beginPath();c.moveTo(X+W/2,Y);c.lineTo(X+W/2,Y+H);c.moveTo(X,Y+H/2);c.lineTo(X+W,Y+H/2);c.stroke();
    c.fillStyle='rgba(232,116,79,.9)';rrect(c,X-6,Y-6,9,H+12,4);c.fill();rrect(c,X+W-3,Y-6,9,H+12,4);c.fill();},
  poster(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;rrect(c,X-3,Y-3,W+6,H+6,3);fs(c,'#8a5a34','#3a2616',1.5);
    const g=c.createLinearGradient(0,Y,0,Y+H);g.addColorStop(0,'#1b2a5e');g.addColorStop(.6,'#5b6fb8');g.addColorStop(1,'#f2b27a');c.fillStyle=g;c.fillRect(X,Y,W,H);
    c.fillStyle='#fff4c8';ell(c,X+W*.72,Y+H*.28,5,5);c.fill();c.fillStyle='#16183a';for(let i=0;i<6;i++){const bw=W/6,bh=8+hash2(i,3)*14;c.fillRect(X+i*bw,Y+H-bh,bw-1,bh);}
    c.fillStyle='#ffd070';for(let i=0;i<9;i++)c.fillRect(X+4+hash2(i,1)*(W-8),Y+H-4-hash2(i,2)*14,2,2);},
  board(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;rrect(c,X-3,Y-3,W+6,H+6,3);fs(c,'#9aa3ad','#3a4350',1.5);c.fillStyle='#f8f9fb';c.fillRect(X,Y,W,H);
    c.strokeStyle='#3f6aa8';c.lineWidth=1.6;for(let i=0;i<3;i++){rrect(c,X+8+i*(W/3.1),Y+8,W/4.4,H*.32,3);c.stroke();}
    c.strokeStyle='#e8744f';c.beginPath();c.moveTo(X+8+W/4.4,Y+8+H*.16);c.lineTo(X+8+(W/3.1),Y+8+H*.16);c.moveTo(X+8+W/3.1+W/4.4,Y+8+H*.16);c.lineTo(X+8+2*(W/3.1),Y+8+H*.16);c.stroke();
    c.strokeStyle='#5a5a6a';c.lineWidth=1.2;for(let i=0;i<3;i++){c.beginPath();c.moveTo(X+10,Y+H*.62+i*7);c.lineTo(X+10+W*(.5+hash2(i,5)*.4),Y+H*.62+i*7);c.stroke();}},
  screen(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;rrect(c,X-4,Y-4,W+8,H+8,5);fs(c,'#232838','#0e1018',1.5);c.fillStyle='#0c1426';c.fillRect(X,Y,W,H);
    c.strokeStyle='#7ad6ff';c.lineWidth=1.6;c.beginPath();for(let x=0;x<=W;x+=3){const y=Y+H*.4+Math.sin(x*.07+G.t*3)*H*.18+Math.sin(x*.19+G.t*1.3)*H*.08;x?c.lineTo(X+x,y):c.moveTo(X+x,y);}c.stroke();
    c.strokeStyle='#ffd37a';c.beginPath();for(let x=0;x<=W;x+=3){const y=Y+H*.75+Math.sin(x*.05-G.t*2)*H*.1;x?c.lineTo(X+x,y):c.moveTo(X+x,y);}c.stroke();
    c.fillStyle='rgba(122,214,255,.7)';c.font='600 9px '+FONT;c.textAlign='left';c.textBaseline='top';c.fillText('EXPERIMENTS  //  running',X+6,Y+5);},
  rug(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;rrect(c,X,Y,W,H,10);fs(c,'#b8553f','#6d2c20',1.5);rrect(c,X+6,Y+6,W-12,H-12,7);fs(c,'#f0d9a8','#6d2c20',1);rrect(c,X+14,Y+14,W-28,H-28,5);fs(c,'#3f6aa8',null);
    c.strokeStyle='rgba(255,255,255,.3)';c.lineWidth=1;for(let i=0;i<5;i++){c.beginPath();c.moveTo(X+18+i*(W-36)/4,Y+16);c.lineTo(X+18+i*(W-36)/4,Y+H-16);c.stroke();}},
  bed(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.6,5);
    rrect(c,X,Y,W,H,6);fs(c,'#8a5a34','#3a2616',1.5);rrect(c,X+4,Y+7,W-8,H-11,5);fs(c,'#f4efe6','#b9ad98',1);
    rrect(c,X+9,Y+10,W-18,14,6);fs(c,'#fffaf0','#c9bda8',1);rrect(c,X+4,Y+H*.4,W-8,H*.6-5,5);fs(c,'#5b86c4','#2f4f82',1.2);
    c.strokeStyle='rgba(255,255,255,.28)';c.lineWidth=2;for(let i=1;i<4;i++){c.beginPath();c.moveTo(X+8,Y+H*.4+i*11);c.lineTo(X+W-8,Y+H*.4+i*11);c.stroke();}},
  desk(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.55,6);
    rrect(c,X,Y+H*.48,W,H*.52,4);fs(c,'#8a5a34','#3a2616',1.4);c.strokeStyle='rgba(0,0,0,.3)';c.lineWidth=1;c.beginPath();c.moveTo(X+W/2,Y+H*.55);c.lineTo(X+W/2,Y+H*.95);c.stroke();
    c.fillStyle='#d9b878';ell(c,X+W*.25,Y+H*.76,2,2);c.fill();ell(c,X+W*.75,Y+H*.76,2,2);c.fill();
    rrect(c,X-3,Y+H*.24,W+6,H*.3,5);fs(c,'#b88050','#3a2616',1.4);
    const mw=Math.min(W*.4,40),mh=mw*.68;monitor(c,X+W/2-mw/2,Y-mh*.35,mw,mh,o.screen||'code',o.seed||1);
    c.fillStyle='#d8d8e2';rrect(c,X+W/2-13,Y+H*.4,26,6,2);c.fill();c.strokeStyle='#6a6a7a';c.lineWidth=1;c.stroke();
    c.fillStyle='#e8744f';rrect(c,X+W*.82,Y+H*.3,7,8,2);c.fill();c.strokeStyle='rgba(255,255,255,.4)';c.beginPath();c.moveTo(X+W*.82+3.5,Y+H*.3-2);c.quadraticCurveTo(X+W*.82+6,Y+H*.3-6,X+W*.82+3,Y+H*.3-9);c.stroke();},
  trophy(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.55,5);
    rrect(c,X,Y,W,H,4);fs(c,'#8a5a34','#3a2616',1.5);c.fillStyle='#2a1c12';c.fillRect(X+4,Y+4,W-8,H*.55);c.fillStyle='#6a4426';c.fillRect(X+4,Y+4+H*.28,W-8,3);
    c.fillStyle='#ffd24a';c.beginPath();c.moveTo(X+10,Y+8);c.lineTo(X+22,Y+8);c.lineTo(X+19,Y+22);c.lineTo(X+13,Y+22);c.closePath();fs(c,'#ffd24a','#8a6a10',1);c.fillRect(X+14,Y+22,4,5);c.fillRect(X+11,Y+27,10,3);
    ell(c,X+W-18,Y+H*.42,7,7);fs(c,'#fdfdfb','#1d1d26',1.2);c.fillStyle='#22232e';ell(c,X+W-18,Y+H*.42,2.4,2.4);c.fill();
    c.fillStyle='#2f3441';rrect(c,X+W*.4,Y+H*.62,16,8,3);c.fill();rrect(c,X+W*.4+18,Y+H*.62,16,8,3);c.fill();},
  shelf(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.55,5);
    rrect(c,X,Y,W,H,4);fs(c,'#7a4a2b','#3a2616',1.5);c.fillStyle='#2a1c12';c.fillRect(X+4,Y+4,W-8,H-8);
    const cols=['#c8553d','#3f6aa8','#7a8f3d','#e8b04a','#8a5aa8','#2f7f86','#d9d1c0'];
    for(let r=0;r<3;r++){const ry=Y+6+r*((H-12)/3);let bx=X+6;let i=0;while(bx<X+W-10){const bw=4+hash2(i+r*9,o.x*10)*4,bh=(H-12)/3-6-hash2(i,r+o.y*7)*7;c.fillStyle=cols[(i+r*3)%7];c.fillRect(bx,ry+((H-12)/3-4)-bh,bw,bh);bx+=bw+.8;i++;}c.fillStyle='#6a4426';c.fillRect(X+4,ry+(H-12)/3-4,W-8,3);}},
  plant(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,10,3.5);
    c.beginPath();c.moveTo(X+W/2-8,Y+H-12);c.lineTo(X+W/2+8,Y+H-12);c.lineTo(X+W/2+6,Y+H);c.lineTo(X+W/2-6,Y+H);c.closePath();fs(c,'#c2703f','#5a2c14',1.2);
    const sw=Math.sin(G.t*1.4+o.x)*1.5;for(let i=0;i<6;i++){const a=-1.2+i*.48;c.save();c.translate(X+W/2,Y+H-12);c.rotate(a+sw*.02);ell(c,0,-11,4.2,11);fs(c,i%2?'#4f9b4a':'#3f8a42','#1f4a24',1);c.restore();}},
  rack(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.55,5);
    rrect(c,X,Y,W,H,3);fs(c,'#2a2f3d','#0e1018',1.5);for(let i=0;i<7;i++){c.fillStyle='#1b1e29';c.fillRect(X+4,Y+5+i*(H-10)/7,W-8,(H-10)/7-3);
      for(let j=0;j<3;j++){const on=Math.sin(G.t*(3+j)+i*1.7+(o.x*3))>0;c.fillStyle=on?['#6cf09a','#ffd37a','#7ad6ff'][j]:'#26323a';ell(c,X+9+j*6,Y+5+i*(H-10)/7+(H-10)/14-1.5,1.6,1.6);c.fill();}}},
  coffee(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.55,4);rrect(c,X+3,Y,W-6,H-3,4);fs(c,'#3a3f52','#14161e',1.4);c.fillStyle='#14161e';c.fillRect(X+9,Y+8,W-18,8);
    c.fillStyle='#e8744f';ell(c,X+W-9,Y+6,2,2);c.fill();c.fillStyle='#f4efe6';rrect(c,X+W/2-4,Y+H-10,8,7,2);c.fill();c.strokeStyle='rgba(255,255,255,.4)';c.beginPath();c.moveTo(X+W/2,Y+H-12);c.quadraticCurveTo(X+W/2+3,Y+H-17,X+W/2,Y+H-20+Math.sin(G.t*3)*2);c.stroke();},
  sofa(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.55,5);
    rrect(c,X,Y,W,H*.7,8);fs(c,'#5b6fb8','#2b3568',1.5);rrect(c,X-4,Y+H*.2,12,H*.8,6);fs(c,'#4a5ea8','#2b3568',1.5);rrect(c,X+W-8,Y+H*.2,12,H*.8,6);fs(c,'#4a5ea8','#2b3568',1.5);
    rrect(c,X+8,Y+H*.35,W-16,H*.55,6);fs(c,'#7285cf','#2b3568',1.2);c.strokeStyle='rgba(0,0,0,.2)';c.beginPath();c.moveTo(X+W/2,Y+H*.4);c.lineTo(X+W/2,Y+H*.85);c.stroke();},
  bench(c,o){const X=o.x*T,Y=o.y*T,W=o.w*T,H=o.h*T;shadowE(c,X+W/2,Y+H,W*.55,5);
    rrect(c,X,Y+H*.4,W,H*.6,4);fs(c,'#6a6f80','#2a2f3d',1.4);rrect(c,X-3,Y+H*.2,W+6,H*.3,4);fs(c,'#a9b0bd','#2a2f3d',1.4);
    const cols=['#5b9be8','#e85b7a','#6cf09a','#ffd37a','#c9a6ff'];[.1,.3,.5,.7,.9].forEach((f,i)=>flask(c,X+W*f,Y+H*.3,cols[i],G.t,i*2));},
};
FUR.putri=(c,o)=>drawPutri(c,(o.x+o.w/2)*T,(o.y+o.h)*T,G.t);
function renderInterior(){
  const I=INT[G.scene],Wp=I.w*T,Hp=I.h*T,t=G.t;
  const Si=clamp(Math.min(VW/(Wp+56),VH/(Hp+56)),.8,3),ox=(VW/Si-Wp)/2,oy=(VH/Si-Hp)/2;
  ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#090c1c';ctx.fillRect(0,0,VW,VH);
  ctx.setTransform(Si*DPR,0,0,Si*DPR,ox*Si*DPR,oy*Si*DPR);
  ctx.fillStyle='#2a1c26';ctx.fillRect(-10,-10,Wp+20,Hp+22);
  /* floor */
  for(let ty=3;ty<I.h;ty++)for(let tx=0;tx<I.w;tx++){const n=hash2(tx,ty);ctx.fillStyle=shade(I.floor,(n-.5)*.12);ctx.fillRect(tx*T,ty*T,T,T);}
  ctx.strokeStyle='rgba(60,36,20,.28)';ctx.lineWidth=1;for(let ty=3;ty<=I.h;ty++){ctx.beginPath();ctx.moveTo(0,ty*T);ctx.lineTo(Wp,ty*T);ctx.stroke();}
  for(let ty=3;ty<I.h;ty++)for(let tx=0;tx<I.w;tx++){const off=hash2(tx,ty+50)*T;ctx.beginPath();ctx.moveTo(tx*T+off,ty*T);ctx.lineTo(tx*T+off,ty*T+T);ctx.stroke();}
  /* wall */
  const wg=ctx.createLinearGradient(0,0,0,3*T);wg.addColorStop(0,shade(I.wall,-.1));wg.addColorStop(1,I.wall);ctx.fillStyle=wg;ctx.fillRect(0,0,Wp,3*T);
  ctx.strokeStyle='rgba(120,80,60,.08)';ctx.lineWidth=6;for(let x=8;x<Wp;x+=22){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,2*T);ctx.stroke();}
  ctx.fillStyle=shade(I.floor,-.25);ctx.fillRect(0,2*T,Wp,T);ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=1;for(let x=0;x<Wp;x+=T*1.5){ctx.strokeRect(x+4,2*T+5,T*1.5-8,T-10);}
  ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(0,3*T-3,Wp,3);ctx.fillStyle=shade(I.floor,.15);ctx.fillRect(0,2*T-2,Wp,3);
  ctx.fillStyle='#1c1220';ctx.fillRect(0,0,Wp,5);
  /* doorway */
  const d0=Wp/2-T,dg=ctx.createLinearGradient(0,Hp-4,0,Hp+14);dg.addColorStop(0,'rgba(120,160,220,.1)');dg.addColorStop(1,mix('#8fb8ff','#1b2a5e',G.night));
  ctx.fillStyle='#14101c';ctx.fillRect(-10,Hp,Wp+20,16);ctx.fillStyle=dg;ctx.fillRect(d0,Hp-4,2*T,18);
  ctx.fillStyle='#8a4a2e';rrect(ctx,d0+6,Hp-8,2*T-12,7,3);ctx.fill();ctx.fillStyle='#fff4dc';ctx.font='600 9px '+FONT;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('EXIT',Wp/2,Hp-4.5);
  /* wall decor, rugs, then sorted */
  const wallT=WALL_T;
  I.obj.forEach(o=>{if(wallT[o.t])FUR[o.t](ctx,o);});
  I.obj.forEach(o=>{if(o.t==='rug')FUR.rug(ctx,o);});
  const list=[];I.obj.forEach(o=>{if(!wallT[o.t]&&o.t!=='rug')list.push({y:(o.y+o.h)*T,f:()=>FUR[o.t](ctx,o)});});
  list.push({y:P.y,f:()=>drawChibi(ctx,P.x,P.y,P.dir,P.ph,P.mv,t)});
  list.sort((a,b)=>a.y-b.y);list.forEach(o=>o.f());
  /* ambience */
  ctx.globalCompositeOperation='lighter';
  I.obj.forEach(o=>{if(o.t==='desk'||o.t==='screen'){const cx=(o.x+o.w/2)*T,cy=(o.y+o.h*.5)*T;const gr=ctx.createRadialGradient(cx,cy,0,cx,cy,70);gr.addColorStop(0,'rgba(120,190,255,'+(.16*(.5+G.night*.5))+')');gr.addColorStop(1,'rgba(120,190,255,0)');ctx.fillStyle=gr;ctx.fillRect(cx-70,cy-70,140,140);}});
  ctx.globalCompositeOperation='source-over';
  const vg=ctx.createRadialGradient(Wp/2,Hp/2,Hp*.35,Wp/2,Hp/2,Wp*.75);vg.addColorStop(0,'rgba(20,10,40,0)');vg.addColorStop(1,'rgba(20,10,40,.5)');ctx.fillStyle=vg;ctx.fillRect(0,0,Wp,Hp);
  ctx.fillStyle='rgba(255,170,90,.05)';ctx.fillRect(0,0,Wp,Hp);ctx.fillStyle='rgba(20,30,90,'+(.2*G.night)+')';ctx.fillRect(0,0,Wp,Hp);
  if(G.started&&!G.trans){
    const near=G.dlg?null:nearestInter();
    I.obj.forEach(o=>{if(o.dlg&&!seen.has(o.dlg)&&!(near&&near.dlg===o.dlg))drawMark((o.x+o.w/2)*T,o.y*T+(WALL_T[o.t]?o.h*T*.4-12:-8),t);});
    if(near)drawPrompt(near.x,near.y-14+Math.sin(t*5)*2);
  }
}

/* =====================================================================
   frame
   ===================================================================== */
let last=0;
function render(dt){
  if(G.scene==='world')renderWorld(dt);else renderInterior();
  if(G.trans){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='rgba(5,7,15,'+clamp(G.trans.a,0,1)+')';ctx.fillRect(0,0,VW,VH);}
}
function frame(now){
  const dt=Math.min(.05,((now-last)/1000)||.016);last=now;G.t+=dt;
  if(PLAIN.isOpen()){for(const k in keys)keys[k]=false;}else{update(dt);render(dt);}
  requestAnimationFrame(frame);
}

/* =====================================================================
   input + start
   ===================================================================== */
function startGame(){
  if(G.started||!G.ready)return;
  G.started=true;document.body.classList.add('play');$('title').classList.add('off');
  audio();startAmbient();sfx.blip();G.helpT=7;$('help').classList.add('on');showLoc('Home street');G.area='Home street';track('start');
}
window.addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(G.modal){if(k==='escape'||(k==='m'&&G.modal==='guide'))closeModal();return;}
  if(PLAIN.isOpen()){if(k==='escape')PLAIN.close();return;}
  if(['arrowup','arrowdown','arrowleft','arrowright',' '].indexOf(k)>=0)e.preventDefault();
  if(k==='shift'){keys.shift=true;return;}
  if(!G.started){if(k==='enter'||k===' '||k==='e')startGame();return;}
  if(k==='e'||k==='enter'||k===' '){if(!e.repeat)action();return;}
  if(k==='n'){toggleNight();return;}
  if(k==='m'){openModal('guide');return;}
  if(k==='v'){toggleSound();return;}
  keys[k]=true;
});
window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();keys[k]=false;if(k==='shift')keys.shift=false;});
window.addEventListener('blur',()=>{for(const k in keys)keys[k]=false;joy.x=joy.y=0;});
$('title').addEventListener('click',startGame);$('start').addEventListener('click',e=>{e.stopPropagation();startGame();});
$('dlg').addEventListener('click',e=>{if(e.target.tagName==='A')return;advanceDlg();});
function toggleNight(){G.nightT=G.nightT>.5?0:1;sfx.blip();}
function toggleSound(){soundOn=!soundOn;$('bSnd').style.opacity=soundOn?1:.45;}
$('bNight').addEventListener('click',toggleNight);$('bSnd').addEventListener('click',toggleSound);
if(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches)document.body.classList.add('touch');
(function(){
  const j=$('joy'),kn=$('knob');let id=null,cx=0,cy=0;const R=44;
  const mv=e=>{let dx=e.clientX-cx,dy=e.clientY-cy;const m=Math.hypot(dx,dy);if(m>R){dx=dx/m*R;dy=dy/m*R;}kn.style.transform='translate('+dx+'px,'+dy+'px)';joy.x=dx/R;joy.y=dy/R;joy.run=m>R*.96;};
  j.addEventListener('pointerdown',e=>{id=e.pointerId;try{j.setPointerCapture(id);}catch(x){}const r=j.getBoundingClientRect();cx=r.left+r.width/2;cy=r.top+r.height/2;mv(e);});
  j.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e);});
  const up=e=>{if(e.pointerId!==id)return;id=null;joy.x=joy.y=0;joy.run=false;kn.style.transform='translate(0,0)';};
  j.addEventListener('pointerup',up);j.addEventListener('pointercancel',up);
  $('act').addEventListener('pointerdown',e=>{e.preventDefault();action();});
})();

/* =====================================================================
   init
   ===================================================================== */
async function init(){
  try{await Promise.race([document.fonts.load('600 14px Fredoka'),new Promise(r=>setTimeout(r,1600))]);}catch(e){}
  await new Promise(r=>requestAnimationFrame(()=>r()));
  buildGround();BL.forEach(b=>{b.spr=renderBuilding(b);});TSPR=[0,1,2,3].map(treeSprite);
  G.ready=true;const s=$('start');s.disabled=false;s.setAttribute('data-i18n','Press Enter or tap to start');s.textContent=say('Press Enter or tap to start');updFound();
  last=performance.now();requestAnimationFrame(frame);
}
/* =====================================================================
   modals: contact form + business card
   ===================================================================== */
const ovForm=$('ovForm'),ovCard=$('ovCard'),ovGuide=$('ovGuide'),OV={form:ovForm,card:ovCard,guide:ovGuide};
function openModal(kind){
  if(G.modal||!OV[kind])return;
  for(const k in keys)keys[k]=false;
  joy.x=joy.y=0;joy.run=false;G.modal=kind;
  const ov=OV[kind];if(kind==='guide')renderGuide();
  ov.scrollTop=0;
  ov.classList.add('on');ov.setAttribute('aria-hidden','false');sfx.blip();
  setTimeout(()=>{const t=kind==='form'?$('cfEmail'):kind==='card'?$('bcard'):$('gdClose');if(t&&t.focus)t.focus();},60);
  if(kind==='card'){const b=$('bcard');if(b)b.classList.remove('flip');}
}
function closeModal(){
  if(!G.modal)return;
  const ov=OV[G.modal];
  ov.classList.remove('on');ov.setAttribute('aria-hidden','true');G.modal=null;
  if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();
}
[ovForm,ovCard,ovGuide].forEach(ov=>ov.addEventListener('pointerdown',e=>{if(e.target===ov)closeModal();}));
$('cfClose').addEventListener('click',closeModal);
$('ccClose').addEventListener('click',closeModal);
$('gdClose').addEventListener('click',closeModal);
function renderGuide(){
  $('gdSub').textContent=say('{n} of {m} found. A star marks what you haven’t opened yet.',{n:seen.size,m:ALLK.length});
  drawGuideMap();
  const L=$('gdList');L.textContent='';
  PLACES.forEach(p=>{
    const h=document.createElement('h3'),c=document.createElement('span'),ul=document.createElement('ul'),d=document.createElement('p');
    h.textContent=say(p.label);c.textContent=p.keys.filter(k=>seen.has(k)).length+'/'+p.keys.length;h.appendChild(c);
    if(PLACE_INFO[p.id])d.textContent=loc(PLACE_INFO[p.id],'d');
    p.keys.forEach(k=>{const li=document.createElement('li');if(seen.has(k))li.className='ok';li.textContent=DL[k].name;ul.appendChild(li);});
    L.appendChild(h);if(d.textContent)L.appendChild(d);L.appendChild(ul);
  });
}
/* the picture at the top of the guide: the real ground, buildings and trees, scaled down */
function drawGuideMap(){
  const cvm=$('gdMap'),c=cvm.getContext('2d'),k=cvm.width/WPX;
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#3c7a4a';c.fillRect(0,0,cvm.width,cvm.height);
  if(ground)c.drawImage(ground,0,0,cvm.width,cvm.height);
  c.setTransform(k,0,0,k,0,0);
  const list=[];
  TREEL.forEach(tr=>{const s=TSPR[tr.k];if(s)list.push({y:tr.y,f:()=>{c.save();c.translate(tr.x,tr.y);c.scale(tr.s,tr.s);c.drawImage(s.c,-s.ax,-s.ay,s.W,s.H);c.restore();}});});
  BL.forEach(b=>{if(b.spr)list.push({y:b.py+b.ph,f:()=>c.drawImage(b.spr,b.px-BPAD,b.py-BPAD,b.pw+BPAD*2,b.ph+BPAD*2)});});
  list.sort((a,b)=>a.y-b.y).forEach(o=>o.f());
  /* labels: a star in front of the name means there is still something unopened there */
  const tag=(txt,x,y,todo,fill,ink)=>{
    c.font='600 40px '+FONT;c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(txt).width+(todo?46:0)+36,h=58;
    rrect(c,x-w/2,y-h/2,w,h,29);c.fillStyle=fill||'rgba(255,246,226,.95)';c.fill();c.strokeStyle='#5a3b2e';c.lineWidth=4;c.stroke();
    c.fillStyle=ink||'#34243a';c.fillText(txt,x+(todo?23:0),y+2);
    if(todo){c.save();c.translate(x-w/2+34,y);c.beginPath();for(let i=0;i<10;i++){const r=i%2?7:16,a=i/10*6.283-1.571;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fillStyle='#e39a1c';c.fill();c.restore();}
  };
  BL.forEach(b=>tag(say(b.label),b.px+b.pw/2,b.py+b.ph/2-8,b.todo));
  tag(say('Futsal court'),(FX0+FX1)/2,GCY,!seen.has('friend'));
  const here=G.scene==='world'?{x:P.x,y:P.y-10}:{x:B[G.scene].door.x+T,y:B[G.scene].py+B[G.scene].ph+26};
  c.beginPath();c.arc(here.x,here.y,20,0,6.3);c.fillStyle='#e8442f';c.fill();c.lineWidth=7;c.strokeStyle='#fff';c.stroke();
  tag(say('You are here'),clamp(here.x,190,WPX-190),here.y+(here.y>HPX-150?-62:62),false,'#e8442f','#fff');
}
window.addEventListener('tolie:lang',()=>{if(G.modal==='guide')renderGuide();});
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-modal]');if(t){e.preventDefault();if(t.blur)t.blur();openModal(t.dataset.modal);}});

async function sendContact(d){
  if(CONTACT.web3formsKey){
    const r=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({access_key:CONTACT.web3formsKey,subject:'[tolie.space] '+d.subject,from_name:'tolie.space contact form',name:d.email.split('@')[0],email:d.email,message:d.message,botcheck:''})});
    let j={};try{j=await r.json();}catch(e){}
    if(!r.ok||j.success===false)throw new Error(say('Couldn’t send that. Please try again in a moment.'));
    return;
  }
  if(CONTACT.endpoint){
    const r=await fetch(CONTACT.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});
    if(!r.ok)throw new Error(say('Couldn’t send that. Please try again in a moment.'));
    return;
  }
  location.href='mailto:'+CONTACT.to+'?subject='+encodeURIComponent(d.subject)+'&body='+encodeURIComponent(d.message+'\n\n'+d.email);
  throw new Error(say('The form isn’t connected yet, so I opened your email app instead.'));
}
(function(){
  const f=$('contactForm'),st=$('cfStatus'),btn=$('cfSend');
  const err=(id,m)=>{$(id).textContent=m||'';};
  const clear=()=>{err('cfEmailErr');err('cfSubjectErr');err('cfMsgErr');st.textContent='';st.className='';};
  ['cfEmail','cfSubject','cfMsg'].forEach(id=>$(id).addEventListener('input',clear));
  let busy=false,lastSent=0;
  f.addEventListener('submit',async e=>{
    e.preventDefault();if(busy)return;
    const email=($('cfEmail').value||'').trim(),subject=($('cfSubject').value||'').trim(),msg=($('cfMsg').value||'').trim();
    clear();let bad=false;
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){err('cfEmailErr',say('Enter a valid email so I can reply.'));bad=true;}
    if(subject.length<2){err('cfSubjectErr',say('Add a short subject.'));bad=true;}
    if(msg.length<5){err('cfMsgErr',say('Write a message of at least a few words.'));bad=true;}
    if(bad)return;
    if($('cfBot').value){st.textContent=say('Sent. Thanks, I’ll get back to you soon.');st.className='ok';return;}
    if(Date.now()-lastSent<30000){st.textContent=say('Give it a few seconds before sending another.');st.className='bad';return;}
    busy=true;btn.disabled=true;btn.textContent=say('Sending…');
    try{
      await sendContact({email:email,subject:subject,message:msg});
      lastSent=Date.now();f.reset();st.textContent=say('Sent. Thanks, I’ll get back to you soon.');st.className='ok';sfx.goal();track('contact-sent');
    }catch(ex){
      st.className='bad';
      if(ex&&ex.name==='TypeError'){
        st.textContent=say('Couldn’t reach the mail service. ');
        const a=document.createElement('a');a.href='mailto:'+CONTACT.to+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(msg+'\n\n'+email);a.textContent=say('Email me directly instead.');st.appendChild(a);
      }else st.textContent=(ex&&ex.message)||say('Couldn’t send that. Please try again in a moment.');
    }
    busy=false;btn.disabled=false;btn.textContent=say('Send');
  });
})();
(function(){
  const bc=$('bcard'),call=$('ccCall'),parts=['+65','9471','9641'];let shown=false;
  const flip=()=>{bc.classList.toggle('flip');sfx.tick();};
  bc.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('a,button'))return;flip();});
  bc.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target===bc){e.preventDefault();flip();}});
  $('ccFlip').addEventListener('click',flip);
  call.addEventListener('click',e=>{if(shown)return;e.preventDefault();shown=true;call.setAttribute('href','tel:'+parts.join(''));call.removeAttribute('role');call.removeAttribute('data-i18n');call.textContent=parts.join(' ');sfx.blip();});
})();
window.__tolie={CAT:CAT,G:G,CONTACT:CONTACT,openModal:openModal,closeModal:closeModal,P:P,B:B,INT:INT,ball:ball,enterBuilding:enterBuilding,action:action,startGame:startGame};
init();
})();
