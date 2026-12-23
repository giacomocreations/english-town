/* =====================================================================
   📚 QUESTTOWN COMICS — il disegnatore dei fumetti (23 dic 2026)
   Giacomo: «migliorare i comics, con vere storie», «la grafica deve essere al
   top», «non si deve caricare tutto all'avvio». Questo file, le storie
   (stories.js) e i due font si scaricano SOLO la prima volta che si apre un
   fumetto (vedi comicLib in index.html).
   Tutto e' disegnato a vettori su canvas: personaggi con corpo, braccia
   snodate, espressioni e vestiti; ambienti; balloon, didascalie e rumori.
   Cosi' le tavole sono nitide a ogni misura (foglio in mano e lettore a
   schermo intero) e non pesano: nessuna immagine da scaricare.

   La sceneggiatura di una vignetta e' una riga di testo, a pezzi divisi da |
     "class:m | tom happy wave | grace smile point=book | n: Monday. | tom: Hello!"
     1° pezzo  ambiente:inquadratura[:atmosfera]
               w = figura intera, m = mezzo busto, c = primo piano
               atmosfere: night, dusk, rain, storm, snow, focus, dots, red, love
     attore    nome espressione posa[=oggetto][@x][^ = rivolto dall'altra parte]
     nome: ... balloon    nome? ... pensiero    nome! ... urlo    n: ... didascalia
     *BANG     rumore     +oggetto@x,y,misura   oggetto nella scena
   ===================================================================== */
(function(){
"use strict";
const INK="#1c1628", TAU=Math.PI*2;
const P=d=>new Path2D(d);
let g=null;                                   // il contesto su cui si disegna adesso

/* ---- colori ---- */
function rgb(h){ h=h.replace("#",""); if(h.length===3) h=h.split("").map(x=>x+x).join(""); const n=parseInt(h,16); return [n>>16,(n>>8)&255,n&255]; }
function mix(a,b,t){ const A=rgb(a),B=rgb(b); return "#"+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,"0")).join(""); }
const dark=(c,t)=>mix(c,"#2a1550",t==null?0.28:t), light=(c,t)=>mix(c,"#fff7e0",t==null?0.3:t);
/* numeri a caso ma sempre uguali (la tavola non cambia da un'apertura all'altra) */
function rnd(seed){ let s=seed*9301+49297; return ()=>{ s=(s*9301+49297)%233280; return s/233280; }; }

/* ---- mattoncini ---- */
function fs(path,fill,lw,ink){ if(fill){ g.fillStyle=fill; g.fill(path); } if(lw!==0){ g.lineWidth=lw||3; g.strokeStyle=ink||INK; g.stroke(path); } }
/* forma col colore, l'ombra (un'altra forma ritagliata dentro) e il contorno */
function cel(path,fill,shade,lw,k){ g.fillStyle=fill; g.fill(path); if(shade){ g.save(); g.clip(path); g.fillStyle=k||dark(typeof fill==="string"?fill:"#888888"); g.fill(shade); g.restore(); } if(lw!==0){ g.lineWidth=lw||3; g.strokeStyle=INK; g.stroke(path); } }
function R(x,y,w,h,r){ const p=new Path2D(); if(r) p.roundRect(x,y,w,h,r); else p.rect(x,y,w,h); return p; }
function C(x,y,r,ry,rot){ const p=new Path2D(); p.ellipse(x,y,r,ry==null?r:ry,rot||0,0,TAU); return p; }
function poly(a){ const p=new Path2D(); a.forEach((q,i)=>i?p.lineTo(q[0],q[1]):p.moveTo(q[0],q[1])); p.closePath(); return p; }
function line(pts,w,col){ g.beginPath(); pts.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1])); g.lineWidth=w; g.strokeStyle=col||INK; g.stroke(); }
function curve(d,w,col){ g.lineWidth=w; g.strokeStyle=col||INK; g.stroke(P(d)); }
function grad(x0,y0,x1,y1,cs){ const G=g.createLinearGradient(x0,y0,x1,y1); cs.forEach((c,i)=>G.addColorStop(i/(cs.length-1),c)); return G; }
function rect(x,y,w,h,f){ g.fillStyle=f; g.fillRect(x,y,w,h); }
function at(x,y,s,rot,fn){ g.save(); g.translate(x,y); if(rot) g.rotate(rot); g.scale(s,s); fn(); g.restore(); }
function star(x,y,r,r2,n,rot){ const a=[]; for(let i=0;i<n*2;i++){ const q=i%2?r2:r, t=(rot||0)-Math.PI/2+i*Math.PI/n; a.push([x+Math.cos(t)*q,y+Math.sin(t)*q]); } return poly(a); }
/* il retino dei fumetti stampati */
function dots(x,y,w,h,col,step,rMax,dir){ g.fillStyle=col; for(let j=0,yy=y;yy<y+h;yy+=step*0.86,j++) for(let xx=x+(j%2?step/2:0);xx<x+w;xx+=step){
  const t=dir==="up"?1-(yy-y)/h:dir==="right"?(xx-x)/w:(yy-y)/h, r=rMax*Math.max(0,t); if(r>0.4){ g.beginPath(); g.arc(xx,yy,r,0,TAU); g.fill(); } } }

/* =====================================================================
   PERSONAGGI. Coordinate del corpo: centro della testa (0,0), mento a 56,
   spalle a 88, vita a 196, piedi a ~400. Si disegna sempre rivolto a destra;
   per la sinistra si specchia.
   ===================================================================== */
const SK={ a:"#ffd9bd", b:"#f3bd92", c:"#d99a6c", d:"#a9683f", e:"#7a4a2e" };
const EXP={
  /* occhi (apertura), pupilla dx/dy, sopracciglia (alzata, inclinazione), bocca */
  ok:{ e:1, b:[0,0], m:"smile" }, smile:{ e:1, b:[-1,0], m:"smile" }, happy:{ e:1, b:[-4,-.05], m:"open", bl:1 }, laugh:{ e:0, up:1, b:[-5,-.05], m:"laugh", bl:1 },
  sad:{ e:.85, dy:3, b:[-3,-.38], m:"sad" }, cry:{ e:0, b:[-2,-.4], m:"wail", tear:1 }, worry:{ e:1.02, b:[-5,-.32], m:"wavy", sw:1 }, shock:{ e:1.28, pu:.55, b:[-10,-.08], m:"o", sw:1 },
  angry:{ e:.85, b:[4,.4], m:"grit" }, cross:{ e:.7, b:[4,.34], m:"flat" }, think:{ e:.92, dx:2, dy:-5, b:[-4,.12], m:"side" }, sly:{ e:.58, dx:3, b:[1,.18], m:"smirk" },
  sleep:{ e:0, b:[0,-.05], m:"small" }, tired:{ e:.42, b:[-1,-.18], m:"flat", bag:1 }, love:{ heart:1, e:1, b:[-5,-.05], m:"open", bl:1 }, wink:{ e:1, wk:1, b:[-3,0], m:"smile", bl:1 },
  talk:{ e:1, b:[-2,0], m:"talk" }, wow:{ e:1.2, b:[-9,-.05], m:"open", bl:1, spark:1 }, ill:{ e:.55, b:[-3,-.36], m:"wavy", green:1 }, calm:{ e:.95, b:[0,0], m:"small" } };

function eye(x,y,w,h,ex,col,far,lash){
  const o=ex.e;
  if(ex.heart){ g.fillStyle="#ff3b6b"; const p=P(`M${x} ${y+10} C${x-16} ${y-2} ${x-9} ${y-14} ${x} ${y-5} C${x+9} ${y-14} ${x+16} ${y-2} ${x} ${y+10}Z`); fs(p,"#ff3b6b",2.4); return; }
  if(!o || (ex.wk && !far)){ const up=ex.up||ex.wk; curve(up?`M${x-w} ${y+3} Q${x} ${y-h*.95} ${x+w} ${y+3}`:`M${x-w} ${y-1} Q${x} ${y+h*.7} ${x+w} ${y-1}`,3.6); if(lash) curve(`M${x+w-1} ${y+(up?1:-1)} l4 ${up?-3:3}`,2.4); return; }
  const hh=h*Math.min(1.25,o), p=C(x,y,w,hh);
  g.fillStyle="#fff"; g.fill(p); g.save(); g.clip(p);
  const px=x+(ex.dx||0)+1.4, py=y+(ex.dy||0)+.6, k=ex.pu||1, ir=w*.86*k;
  g.fillStyle=col; g.fill(C(px,py,ir,ir*1.16)); g.fillStyle=dark(col,.5); g.fill(C(px,py-ir*.45,ir,ir*.75)); g.fillStyle="#120c1c"; g.fill(C(px,py,ir*.55,ir*.68));
  g.fillStyle="#fff"; g.fill(C(px-ir*.38,py-ir*.5,ir*.36)); g.globalAlpha=.75; g.fill(C(px+ir*.42,py+ir*.52,ir*.2)); g.globalAlpha=1;
  g.fillStyle="rgba(60,30,90,.22)"; g.fillRect(x-w,y-hh,2*w,hh*.42);
  if(o<.9){ g.fillStyle=ex._sk; g.fillRect(x-w-2,y-hh-3,2*w+4,hh*(1-o)*1.6+3); }
  g.restore();
  const top=o<.9?y-hh+hh*(1-o)*1.6:y-hh*.2;
  if(o<.9) curve(`M${x-w-1} ${top+1} L${x+w+1} ${top+1}`,3.4); else curve(`M${x-w-.6} ${y-1} C${x-w*.9} ${y-hh*1.28} ${x+w*.9} ${y-hh*1.28} ${x+w+.6} ${y-1}`,3.6);
  curve(`M${x-w*.7} ${y+hh*.82} Q${x} ${y+hh*1.12} ${x+w*.7} ${y+hh*.82}`,1.5);
  if(lash){ const d=far?1:1; curve(`M${x+w*d} ${y-4} l5 -4 M${x+w*.75} ${y-hh*.75} l4 -4.5`,2.4); }
}
function mouth(kind,x,y,L){
  const lip=L.lip, w=11;
  const open=(d,tongue)=>{ const p=P(d); g.fillStyle="#6b1230"; g.fill(p); g.save(); g.clip(p); g.fillStyle="#fff"; g.fillRect(x-20,y-9,40,8); if(tongue){ g.fillStyle="#ff7b8a"; g.fill(C(x,y+17,10,8)); } g.restore(); g.lineWidth=lip?3.6:2.8; g.strokeStyle=lip||INK; g.stroke(p); };
  switch(kind){
    case "smile": curve(`M${x-w} ${y} Q${x+1} ${y+9} ${x+w+1} ${y-2}`,3,lip?dark(lip,.25):INK); curve(`M${x+w-1} ${y-4} q3 1 3 4`,2); break;
    case "small": curve(`M${x-6} ${y+1} Q${x} ${y+4} ${x+7} ${y}`,3); break;
    case "open": open(`M${x-13} ${y-4} Q${x} ${y} ${x+14} ${y-5} Q${x+11} ${y+16} ${x} ${y+16} Q${x-11} ${y+15} ${x-13} ${y-4}Z`,1); break;
    case "laugh": open(`M${x-17} ${y-7} Q${x} ${y-2} ${x+18} ${y-8} Q${x+16} ${y+21} ${x} ${y+21} Q${x-15} ${y+20} ${x-17} ${y-7}Z`,1); break;
    case "talk": open(`M${x-9} ${y-2} Q${x} ${y-5} ${x+10} ${y-2} Q${x+8} ${y+11} ${x} ${y+11} Q${x-8} ${y+11} ${x-9} ${y-2}Z`,1); break;
    case "o": { const p=C(x,y+5,7.5,11); fs(p,"#6b1230",2.8); g.save(); g.clip(p); g.fillStyle="#ff7b8a"; g.fill(C(x,y+15,8,6)); g.restore(); break; }
    case "wail": open(`M${x-15} ${y+10} Q${x-12} ${y-9} ${x} ${y-9} Q${x+13} ${y-9} ${x+16} ${y+9} Q${x} ${y+3} ${x-15} ${y+10}Z`); break;
    case "sad": curve(`M${x-9} ${y+6} Q${x} ${y-4} ${x+10} ${y+5}`,3); break;
    case "wavy": curve(`M${x-12} ${y+3} q4 -6 8 0 t8 0 t8 -1`,2.8); break;
    case "flat": curve(`M${x-8} ${y+2} L${x+9} ${y+1}`,3); break;
    case "side": curve(`M${x-3} ${y+3} Q${x+4} ${y} ${x+10} ${y+3}`,3); break;
    case "smirk": curve(`M${x-8} ${y+3} Q${x+4} ${y+7} ${x+13} ${y-4}`,3); break;
    case "grit": { const p=R(x-13,y-4,27,13,4); fs(p,"#fff",2.8); curve(`M${x-13} ${y+2.5} h27 M${x-5} ${y-4} v13 M${x+4} ${y-4} v13`,1.6); break; }
  }
}
/* capigliature: b = dietro la testa, f = davanti. s = lucentezza */
const HAIR={
  short:{ f:h=>{ cel(P("M-52 8 C-60 -30 -52 -66 -8 -72 C2 -80 26 -78 36 -66 C54 -58 60 -26 50 2 C46 -10 44 -20 38 -28 C30 -22 22 -24 16 -32 C8 -20 -8 -20 -16 -30 C-22 -18 -34 -18 -38 -22 C-44 -14 -46 0 -47 10Z"),h,P("M-60 20 L-60 -80 L-30 -80 C-48 -50 -44 -20 -40 20Z")); curve("M-20 -58 Q6 -68 28 -56",4,light(h,.4)); } },
  messy:{ f:h=>{ cel(P("M-52 10 L-62 -8 L-54 -18 L-66 -36 L-50 -42 L-56 -64 L-34 -60 L-30 -80 L-10 -68 L6 -86 L16 -68 L38 -78 L38 -60 L58 -56 L50 -38 L62 -22 L50 -12 L48 4 L40 -22 L30 -14 L20 -32 L8 -14 L-6 -32 L-16 -12 L-28 -30 L-38 -10 L-44 -16Z"),h,P("M-70 20 L-70 -90 L-26 -90 L-44 -50 L-36 -20 L-44 20Z")); curve("M-14 -58 L4 -66 M14 -58 L30 -62",4,light(h,.4)); } },
  side:{ f:h=>{ cel(P("M-51 12 C-62 -34 -46 -72 0 -74 C40 -76 60 -48 50 0 C48 -12 46 -18 42 -26 C16 -20 -6 -30 -24 -48 C-26 -30 -40 -18 -44 -12Z"),h,P("M-64 20 L-64 -84 L-20 -84 C-44 -56 -42 -14 -42 20Z")); curve("M-8 -60 Q22 -62 36 -44",4,light(h,.4)); } },
  buzz:{ f:h=>{ cel(P("M-50 0 C-56 -44 -36 -66 2 -66 C40 -66 56 -40 48 -4 C44 -22 40 -30 34 -34 C10 -42 -16 -40 -34 -32 C-42 -26 -44 -12 -46 0Z"),h,P("M-60 10 L-60 -80 L-28 -80 C-44 -50 -44 -20 -42 10Z")); } },
  afro:{ b:h=>{ cel(blob(0,-26,66,60,15),h,P("M-90 40 L-90 -100 L-36 -100 C-62 -60 -50 0 -20 40Z")); }, f:h=>{ cel(P("M-50 0 C-54 -20 -48 -44 -30 -50 C-20 -60 20 -62 32 -48 C48 -42 54 -18 47 -2 C44 -14 40 -22 32 -26 C24 -20 16 -28 8 -30 C-2 -22 -12 -32 -20 -28 C-32 -26 -42 -18 -45 2Z"),h,null,0); curve("M-47 0 C-44 -18 -32 -28 -20 -28 C-12 -32 -2 -22 8 -30 C16 -28 24 -20 32 -26 C42 -22 44 -14 47 -2",3); g.globalAlpha=.5; [[-20,-66],[4,-72],[26,-62],[-38,-46],[42,-42]].forEach(q=>curve(`M${q[0]-5} ${q[1]} q5 -7 10 0`,3,light(h,.45))); g.globalAlpha=1; } },
  long:{ b:h=>{ cel(P("M-50 -20 C-66 30 -62 90 -70 128 C-40 140 -20 126 0 128 C24 126 46 138 66 122 C56 84 62 30 50 -20Z"),dark(h,.12),P("M-34 30 L36 30 L30 140 L-30 140Z")); }, f:h=>{ cel(P("M-46 62 C-64 20 -64 -40 -34 -62 C-12 -80 30 -78 46 -54 C64 -26 58 22 50 60 C44 40 48 4 40 -22 C24 -20 2 -30 -6 -46 C-14 -26 -34 -14 -42 -8 C-46 20 -42 40 -46 62Z"),h,P("M-70 70 L-70 -84 L-30 -84 C-56 -40 -50 10 -44 70Z")); curve("M-30 -46 Q-20 -62 4 -64 M18 -62 Q34 -56 40 -42",4,light(h,.45)); } },
  wavy:{ b:h=>{ cel(P("M-48 -24 C-78 6 -58 26 -74 50 C-88 74 -64 86 -70 112 C-46 128 -30 108 -14 118 L18 118 C34 108 48 126 70 108 C62 86 86 72 72 48 C60 26 76 4 48 -24Z"),dark(h,.12),P("M-30 30 L34 30 L28 140 L-28 140Z")); }, f:h=>{ cel(P("M-48 56 C-70 36 -54 12 -62 -12 C-66 -46 -40 -76 0 -76 C42 -76 66 -44 60 -12 C54 12 70 34 50 54 C44 34 50 6 40 -20 C26 -14 14 -26 8 -40 C-4 -20 -28 -14 -42 -12 C-46 10 -40 36 -48 56Z"),h,P("M-80 60 L-80 -84 L-28 -84 C-58 -40 -50 10 -46 60Z")); curve("M-34 -44 Q-22 -62 0 -62 M20 -60 Q36 -54 44 -38",4,light(h,.45)); } },
  pony:{ b:h=>{ cel(P("M-30 -52 C-78 -72 -104 -20 -88 30 C-84 56 -96 70 -104 78 C-74 78 -58 48 -58 14 C-58 -10 -50 -24 -34 -30Z"),h,P("M-120 90 L-120 -80 L-80 -70 C-84 -20 -76 30 -90 90Z")); fs(R(-52,-58,17,22,6),"#ff4f7b",3); }, f:h=>{ cel(P("M-50 6 C-60 -40 -40 -74 2 -74 C44 -74 60 -42 50 4 C47 -12 45 -20 40 -28 C28 -14 -2 -20 -14 -38 C-22 -22 -40 -14 -45 -4Z"),h,P("M-64 20 L-64 -84 L-24 -84 C-48 -54 -46 -14 -44 20Z")); curve("M-10 -60 Q20 -64 34 -46",4,light(h,.45)); } },
  bob:{ b:h=>{ cel(P("M-52 -20 C-70 20 -66 52 -58 64 L58 64 C68 46 66 16 50 -20Z"),dark(h,.15),null); }, f:h=>{ cel(P("M-58 64 C-72 10 -64 -76 0 -76 C64 -76 70 6 58 62 C48 62 42 48 44 20 C44 2 44 -10 40 -20 C14 -10 -20 -10 -42 -20 C-46 0 -44 20 -44 36 C-44 50 -48 62 -58 64Z"),h,P("M-76 70 L-76 -84 L-32 -84 C-58 -40 -58 20 -52 70Z")); curve("M-36 -44 Q0 -64 38 -44",5,light(h,.45)); } },
  bun:{ b:h=>{ cel(C(-14,-82,25,23),h,P("M-50 -60 L-50 -110 L-20 -110 C-34 -90 -30 -70 -20 -60Z")); }, f:h=>{ cel(P("M-50 10 C-60 -38 -40 -72 2 -72 C42 -72 58 -40 50 6 C48 -10 44 -20 36 -30 C20 -34 -4 -36 -18 -44 C-26 -30 -42 -20 -46 0Z"),h,P("M-64 20 L-64 -84 L-24 -84 C-48 -54 -46 -14 -44 20Z")); curve("M-14 -58 Q16 -62 32 -46",4,light(h,.45)); } },
  braids:{ b:h=>{ [-1,1].forEach(s=>{ for(let i=0;i<5;i++) cel(C(s*(56+i*1.5),22+i*20,13-i*.8,12),i%2?h:light(h,.08),null); fs(R(s*63-7,114,14,9,3),"#ffcf3f",2.4); cel(P(`M${s*63-7} 122 L${s*63+7} 122 L${s*66} 142Z`),h,null); }); }, f:h=>{ HAIR.pony.f(h); } },
  bald:{ f:h=>{ [-1,1].forEach(s=>cel(P(`M${s*46} -22 C${s*62} -20 ${s*60} 16 ${s*48} 20 C${s*46} 6 ${s*46} -8 ${s*43} -16Z`),h,null)); curve("M-14 -42 Q2 -48 18 -42",5,"rgba(255,255,255,.6)"); } },
  spiky:{ f:h=>{ cel(P("M-50 6 L-60 -30 L-46 -34 L-50 -74 L-22 -58 L-6 -98 L10 -62 L38 -90 L38 -54 L62 -58 L50 -26 L50 2 L42 -24 L26 -28 L12 -18 L0 -30 L-16 -18 L-30 -30 L-42 -14Z"),h,P("M-70 20 L-70 -110 L-20 -110 L-40 -50 L-40 20Z")); curve("M-4 -62 L4 -76 M22 -58 L32 -70",4,light(h,.45)); } },
  hijab:{ b:h=>{ cel(P("M-60 -10 C-70 60 -82 96 -74 128 L70 128 C80 92 68 50 58 -10Z"),h,P("M-40 40 L40 40 L30 140 L-30 140Z")); }, f:h=>{ const p=new Path2D(); p.addPath(P("M-60 50 C-76 -20 -60 -78 0 -80 C62 -78 76 -20 58 48 C50 74 24 84 0 84 C-26 84 -52 74 -60 50Z")); p.addPath(P("M0 -46 C-34 -46 -46 -20 -43 10 C-40 44 -20 60 2 60 C24 60 42 42 44 10 C46 -22 32 -46 0 -46Z")); g.fillStyle=h; g.fill(p,"evenodd"); g.lineWidth=3; g.strokeStyle=INK; g.stroke(p); curve("M-52 -20 C-46 -50 -26 -66 -4 -68",4,light(h,.45)); curve("M-38 62 Q0 82 40 58",3,dark(h,.3)); } } };
function blob(x,y,rx,ry,n){ const p=new Path2D(); for(let i=0;i<=n;i++){ const t=i/n*TAU, X=x+Math.cos(t)*rx, Y=y+Math.sin(t)*ry; if(!i) p.moveTo(X,Y); else { const m=(i-.5)/n*TAU; p.quadraticCurveTo(x+Math.cos(m)*rx*1.24,y+Math.sin(m)*ry*1.24,X,Y); } } p.closePath(); return p; }

const HB=/^(long|wavy|bob)$/;
function drawHead(L,ex){
  const sk=ex.green?mix(L.skin,"#9fce7a",.35):L.skin, sh=dark(sk,.2), t=7, k=L.kid?1:0, H=HAIR[L.hair]||HAIR.short; ex=Object.assign({ _sk:sk },ex);
  if(H.b && !HB.test(L.hair)) H.b(L.hc);
  /* orecchio */
  if(L.hair!=="hijab" && L.hair!=="bob"){ cel(C(-46,8,10,14),sk,C(-43,10,5,8),3,sh); if(L.ring){ g.fillStyle="#ffcf3f"; g.fill(C(-48,25,4)); g.lineWidth=1.6; g.stroke(C(-48,25,4)); } }
  /* il viso */
  const jaw=L.kid?"M-46 -20 C-50 10 -46 34 -26 48 C-10 58 16 58 30 47 C46 34 50 12 47 -20 C44 -58 -44 -60 -46 -20Z"
    :L.f?"M-45 -20 C-48 8 -44 28 -24 47 C-10 60 14 61 26 48 C44 30 48 8 46 -20 C44 -58 -43 -60 -45 -20Z"
    :"M-46 -20 C-48 8 -47 34 -30 50 C-14 63 20 64 34 50 C47 36 49 10 47 -20 C44 -58 -44 -60 -46 -20Z";
  const F=P(jaw); cel(F,sk,P("M-60 -70 L-32 -70 C-48 -20 -42 36 4 60 L-60 70Z"),3.2,sh);
  g.save(); g.clip(F); g.fillStyle="rgba(60,20,60,.16)"; g.fillRect(-60,-46,120,14); g.restore();
  if(L.old){ curve("M-34 26 q-3 8 1 14 M36 24 q3 8 -1 14",2,sh); curve("M-16 -34 q12 -4 26 0",2,sh); }
  if(L.freck){ g.fillStyle=sh; [[-24,20],[-17,24],[-28,27],[26,20],[33,25],[21,25]].forEach(q=>g.fill(C(q[0]+t*.6,q[1],1.7))); }
  if(ex.bl||L.f||L.kid){ g.fillStyle=ex.bl?"rgba(255,90,90,.34)":"rgba(255,110,110,.18)"; g.fill(C(-23+t*.6,22,10,6)); g.fill(C(33+t*.6,21,8.5,6)); }
  if(L.beard){ g.save(); g.clip(F); g.fillStyle=L.beard; g.fill(P("M-60 6 C-44 14 -34 24 -20 20 C-6 12 24 12 32 20 C42 22 48 12 60 2 L60 80 L-60 80Z")); g.restore(); g.stroke(F); }
  /* occhi e sopracciglia */
  const col=L.eye||"#5a3b1e", ey=1, ew=L.kid?9.4:8.4, eh=L.kid?12:10.6;
  eye(-14+t,ey,ew,eh,ex,col,false,false); eye(25+t*.8,ey,ew*.84,eh,ex,col,true,L.f);
  if(L.f && !(ex.e<.9)) curve(`M${-14+t-ew} ${ey-4} l-4 -4`,2.4);
  if(ex.bag) curve("M-16 16 q9 5 17 0 M22 16 q8 4 14 0",2,sh);
  const bc=L.hair==="hijab"?"#2a1c18":(L.old?L.hc:dark(L.hc,.35)), by=-20+ex.b[0], bi=ex.b[1], bw=L.f?3.8:5.6;
  curve(`M${-25+t} ${by+(-bi)*14+1} Q${-14+t} ${by-5} ${-3+t} ${by+bi*14}`,bw,bc); curve(`M${17+t} ${by+bi*14} Q${26+t*.8} ${by-5} ${36+t*.6} ${by+(-bi)*12+1}`,bw,bc);
  /* naso */
  if(L.nose==="big") cel(P(`M${8+t} 2 C${16+t} 10 ${22+t} 18 ${16+t} 23 C${10+t} 26 ${2+t} 24 ${t} 20`),sk,null,2.8); else curve(L.kid||L.f?`M${8+t} 14 q5 3 0 6`:`M${8+t} 6 q8 9 5 13 q-4 3 -8 1`,2.6,dark(sk,.5));
  if(L.stache){ cel(P(`M${5+t} 26 C${-4+t} 22 ${-18+t} 28 ${-22+t} 36 C${-10+t} 38 ${t} 36 ${6+t} 32 C${12+t} 36 ${22+t} 38 ${32+t} 34 C${28+t} 26 ${14+t} 22 ${5+t} 26Z`),L.stache,null,2.6); mouth(ex.m,6+t,43,L); } else mouth(ex.m,5+t,35,L);
  if(ex.tear){ g.fillStyle="#7fd3ff"; [[-20,14],[36,14]].forEach(q=>{ const p=P(`M${q[0]} ${q[1]-6} q9 14 0 20 q-9 -6 0 -20Z`); fs(p,"#8fdcff",2); }); }
  if(ex.sw) fs(P("M50 -44 q10 15 0 20 q-10 -5 0 -20Z"),"#9fe2ff",2.2);
  if(H.f && !(L.hat==="hood")) H.f(L.hc);
  if(L.glasses){ const c=L.glasses; g.save(); g.globalAlpha=.28; g.fillStyle="#cfefff"; g.fill(C(-14+t,2,15,14)); g.fill(C(26+t*.8,2,13,14)); g.restore(); g.lineWidth=3.6; g.strokeStyle=c; g.stroke(C(-14+t,2,15,14)); g.stroke(C(26+t*.8,2,13,14)); curve(`M${1+t} 0 q5 -4 ${11} 0 M${-29+t} -1 L-46 -4`,3.4,c); }
  if(L.hat) HAT[L.hat](L.hatc||"#d6382f",L);
}
const HAT={
  cap:c=>{ cel(P("M-54 -20 C-58 -66 -34 -84 0 -84 C38 -84 58 -62 54 -24 C20 -32 -20 -30 -54 -20Z"),c,P("M-70 0 L-70 -100 L-26 -100 C-48 -70 -50 -40 -48 0Z")); cel(P("M10 -34 C40 -40 78 -34 90 -18 C70 -20 40 -22 14 -22Z"),dark(c,.15),null); fs(C(0,-84,5),c,2.6); },
  fire:c=>{ cel(P("M-56 -22 C-58 -78 -30 -96 0 -96 C32 -96 60 -76 56 -22Z"),c,P("M-70 0 L-70 -110 L-28 -110 C-50 -80 -48 -40 -46 0Z")); cel(P("M-66 -26 C-30 -42 40 -42 74 -24 C70 -12 60 -14 52 -18 C20 -28 -20 -28 -50 -18 C-60 -14 -66 -16 -66 -26Z"),dark(c,.15),null); fs(P("M-4 -76 L18 -76 L20 -50 L8 -40 L-6 -50Z"),"#ffcf3f",2.8); curve("M-20 -94 Q-36 -60 -34 -36",3,dark(c,.4)); },
  chef:()=>{ cel(blob(0,-94,46,26,7),"#ffffff",P("M-70 -60 L-70 -130 L-20 -130 C-40 -100 -40 -80 -30 -60Z"),3,"#d9dcec"); cel(R(-46,-78,92,40,6),"#ffffff",R(-46,-78,24,40),3,"#d9dcec"); },
  beanie:c=>{ cel(P("M-54 -26 C-58 -72 -30 -90 0 -90 C34 -90 58 -70 54 -28Z"),c,P("M-70 0 L-70 -100 L-26 -100 C-50 -70 -50 -40 -46 0Z")); cel(R(-58,-42,116,22,9),light(c,.25),null); fs(C(0,-94,11),light(c,.5),3); },
  helmet:c=>{ cel(P("M-56 -14 C-62 -76 -34 -92 0 -92 C36 -92 62 -74 56 -16 C30 -34 -26 -34 -56 -14Z"),c,P("M-70 0 L-70 -100 L-26 -100 C-50 -70 -50 -40 -46 0Z")); fs(R(-12,-78,26,20,6),"#e9f7ff",3); g.fillStyle="#fff3a0"; g.fill(C(1,-68,6)); curve("M-50 -16 Q-44 40 -10 58",3.4,"#333"); },
  nurse:()=>{ cel(P("M-34 -66 L-28 -92 L32 -92 L38 -66 Q0 -76 -34 -66Z"),"#fff",null); g.fillStyle="#e23b3b"; g.fillRect(-3,-90,8,18); g.fillRect(-8,-85,18,8); },
  phones:c=>{ curve("M-50 0 C-60 -92 62 -92 50 0",9); curve("M-50 0 C-60 -92 62 -92 50 0",4,c); cel(R(-62,-10,20,34,8),c,null); },
  straw:()=>{ cel(P("M-86 -24 C-40 -46 50 -46 90 -22 C60 -8 -50 -10 -86 -24Z"),"#e8c46a",null); cel(P("M-46 -34 C-46 -80 46 -80 46 -34 C20 -40 -20 -40 -46 -34Z"),"#f2d27c",P("M-50 -20 L-50 -90 L-20 -90 C-34 -60 -34 -40 -30 -20Z")); curve("M-46 -36 Q0 -44 46 -36",8,"#d6382f"); },
  guide:()=>{ HAT.straw(); }, police:c=>{ cel(P("M-52 -30 C-70 -70 -30 -88 4 -88 C46 -88 72 -66 54 -30Z"),c,null); cel(P("M-52 -32 Q0 -46 54 -32 L58 -18 Q0 -34 -50 -18Z"),dark(c,.4),null); fs(star(4,-60,13,6,5),"#ffcf3f",2.4); } };

/* ---- braccia, gambe, mani ---- */
function limb(pts,w0,w1,col){ /* un tubo che si assottiglia, con contorno e ombra */
  const [A,B,D]=pts, seg=(p,q,a,b)=>{ const an=Math.atan2(q[1]-p[1],q[0]-p[0]), nx=-Math.sin(an), ny=Math.cos(an); const o=new Path2D(); o.moveTo(p[0]+nx*a,p[1]+ny*a); o.lineTo(q[0]+nx*b,q[1]+ny*b); o.arc(q[0],q[1],b,an+Math.PI/2,an-Math.PI/2,true); o.lineTo(p[0]-nx*a,p[1]-ny*a); o.arc(p[0],p[1],a,an-Math.PI/2,an+Math.PI/2,true); o.closePath(); return o; };
  const m=(w0+w1)/2, s1=seg(A,B,w0,m), s2=seg(B,D,m,w1);
  g.lineWidth=6; g.strokeStyle=INK; g.stroke(s1); g.stroke(s2); g.fillStyle=col; g.fill(s1); g.fill(s2);
  g.save(); const u=new Path2D(); u.addPath(s1); u.addPath(s2); g.clip(u); g.strokeStyle=dark(col,.24); g.lineWidth=w0*.8; g.beginPath(); g.moveTo(A[0]-w0*.85,A[1]); g.lineTo(B[0]-m*.7,B[1]+m*.75); g.lineTo(D[0]-w1*.3,D[1]+w1*.95); g.stroke(); g.restore(); }
function ik(S,H,l1,l2,bend){ let dx=H[0]-S[0], dy=H[1]-S[1], d=Math.hypot(dx,dy); const m=(l1+l2)*.985; if(d>m){ H=[S[0]+dx/d*m,S[1]+dy/d*m]; d=m; } d=Math.max(d,Math.abs(l1-l2)+4);
  const a=Math.atan2(H[1]-S[1],H[0]-S[0]), c=Math.acos(Math.max(-1,Math.min(1,(l1*l1+d*d-l2*l2)/(2*l1*d)))); return [[S[0]+Math.cos(a+c*bend)*l1,S[1]+Math.sin(a+c*bend)*l1],H]; }
function hand(x,y,an,kind,sk,flip){ g.save(); g.translate(x,y); g.rotate(an); if(flip) g.scale(1,-1);
  const f=(a,b,c,d,w)=>{ line([[a,b],[c,d]],w+5); }, f2=(a,b,c,d,w)=>{ line([[a,b],[c,d]],w,sk); };
  if(kind==="open"){ const F=[[8,-8,25,-15],[11,-3,30,-5],[11,3,30,5],[8,8,24,14],[2,-9,8,-24]]; F.forEach(q=>f(...q,6.6)); fs(C(5,0,12,12),sk,3); F.forEach(q=>f2(...q,6.6)); g.fillStyle=sk; g.fill(C(5,0,10.6,10.6)); }
  else if(kind==="point"){ f(8,-5,33,-7,7); fs(R(-6,-11,23,22,9),sk,3); f2(6,-5,33,-7,7); curve("M9 0 h8 M9 5 h7",2); f(4,-8,12,-17,6); f2(4,-7,12,-17,6); }
  else if(kind==="thumb"){ f(5,-6,7,-24,7.4); fs(R(-6,-10,24,21,9),sk,3); f2(5,-4,7,-24,7.4); curve("M10 -3 h7 M10 2 h7 M10 7 h6",2); }
  else { fs(R(-7,-11,24,22,10),sk,3); curve("M9 -5 h7 M9 0 h8 M9 5 h7",2); f(0,-8,9,-10,5.6); f2(0,-8,9,-10,5.6); }
  g.restore(); }
/* pose: [braccio davanti], [braccio dietro] = [x, y, mano, piega del gomito], poi inclinazione del busto e della testa */
const POSE={
  idle:[[64,206,"fist",-1],[-66,206,"fist",1]], wave:[[104,2,"open",-1],[-66,206,"fist",1],0,.06], hi:[[104,2,"open",-1],[-66,206,"fist",1],0,.06],
  point:[[152,92,"point",-1],[-66,206,"fist",1],.05,0], up:[[84,-66,"point",-1],[-66,206,"fist",1],0,-.08], back:[[60,206,"fist",-1],[-140,70,"point",-1],0,0],
  hips:[[46,182,"fist",-1],[-48,182,"fist",1],0,.03], think:[[26,66,"fist",1],[34,150,"fist",-1],.03,.1], cheer:[[92,-62,"fist",-1],[-92,-62,"fist",1],0,-.05],
  shock:[[80,52,"open",1],[-80,52,"open",-1],-.07,-.04], cheeks:[[46,46,"open",1],[-46,46,"open",-1],0,0], hold:[[84,132,"fist",1],[-66,206,"fist",1]], show:[[104,60,"fist",1],[-66,206,"fist",1],.03,0],
  both:[[52,150,"fist",-1],[-30,152,"fist",1]], cross:[[-32,132,"fist",-1],[34,140,"fist",1]], thumb:[[88,96,"thumb",1],[-48,182,"fist",1],0,.06], open:[[112,130,"open",1],[-112,130,"open",-1],0,.05],
  run:[[70,120,"fist",1],[-62,150,"fist",1],.2,-.1], phone:[[56,18,"fist",1],[-66,206,"fist",1],0,.1], read:[[58,132,"fist",-1],[-34,132,"fist",1],0,.12], tummy:[[24,172,"fist",-1],[-20,176,"fist",1],.12,.1],
  write:[[70,176,"fist",-1],[-20,186,"fist",1],.08,.14], shrug:[[104,104,"open",1],[-104,104,"open",-1],0,.12], hug:[[118,120,"open",1],[84,128,"open",1],.1,.06], guitar:[[2,176,"fist",-1],[-92,128,"fist",1],0,.08],
  throw:[[96,-40,"open",-1],[-40,150,"fist",1],-.12,-.05], shh:[[30,52,"point",1],[-66,206,"fist",1],.05,.03], sit:[[60,196,"fist",-1],[-40,196,"fist",1]], pray:[[30,112,"open",1],[14,116,"open",-1],0,.05], head:[[46,-44,"open",1],[-48,182,"fist",1],0,.08] };

function torso(L){
  const w=L.w, c=L.top, f=L.f&&!L.kid, waist=f?w*.68:w*.9, hip=f?w*.92:w*.92;
  const p=P(`M-22 68 C-${w*.7} 72 -${w} 82 -${w+4} 104 C-${w} 140 -${waist} 158 -${waist} 184 L-${hip} 222 L${hip} 222 L${waist} 184 C${waist} 158 ${w} 140 ${w+4} 104 C${w} 82 ${w*.7} 72 22 68Z`);
  const sh=P(`M-${w+20} 60 L-${w*.45} 60 C-${w*.2} 120 -${w*.55} 170 -${w*.3} 240 L-${w+20} 240Z`);
  cel(p,c,sh);
  g.save(); g.clip(p);
  const T=L.ty||"tee";
  if(L.pat==="stripes"){ g.globalAlpha=.9; for(let y=104;y<230;y+=26) rect(-90,y,180,11,L.top2||"#fff"); g.fillStyle="rgba(42,21,80,.2)"; g.fill(sh); g.globalAlpha=1; }
  if(L.pat==="dots"){ g.fillStyle=L.top2||"#fff"; for(let j=0;j<7;j++) for(let i=-3;i<4;i++) g.fill(C(i*22+(j%2?11:0),92+j*21,4.6)); }
  if(L.pat==="check"){ g.globalAlpha=.35; g.fillStyle=L.top2||"#1c1628"; for(let x=-80;x<80;x+=24) g.fillRect(x,60,10,180); for(let y=80;y<240;y+=24) g.fillRect(-90,y,180,10); g.globalAlpha=1; }
  if(L.pat==="star"){ fs(star(4,132,24,10,5),L.top2||"#ffcf3f",2.6); }
  if(L.pat==="bolt"){ fs(P("M10 104 L-16 140 L2 140 L-8 168 L24 128 L6 128 L18 104Z"),L.top2||"#ffcf3f",2.6); }
  if(T==="hoodie"){ curve("M-12 84 v30 M14 84 v28",3.4,"#fff"); curve("M-34 178 Q0 166 34 178 L42 214 L-42 214Z",3,dark(c,.45)); }
  if(T==="shirt"||T==="coat"||T==="uniform"||T==="lab"){ curve("M2 78 V230",2.8); g.fillStyle=T==="lab"?"#9aa3b5":(L.btn||"#fff"); [112,142,172,202].forEach(y=>{ const q=C(9,y,3.4); g.fill(q); g.lineWidth=1.4; g.strokeStyle=INK; g.stroke(q); }); }
  if(T==="lab"||T==="coat"){ fs(P(`M2 128 L-24 74 L-44 80 L-22 118Z`),light(c,.4),2.6); fs(P(`M2 128 L26 74 L46 80 L26 118Z`),light(c,.4),2.6); fs(R(22,142,24,20,3),c,2.4); }
  if(T==="uniform"){ rect(-90,150,180,9,L.top2||"#ffe14d"); rect(-90,196,180,9,L.top2||"#ffe14d"); }
  if(T==="suit"){ g.fillStyle="#fff"; const q=P("M-20 66 L3 142 L24 66Z"); g.fill(q); g.lineWidth=2.6; g.strokeStyle=INK; g.stroke(q); fs(P("M-5 84 L9 84 L12 124 L3 138 L-6 124Z"),L.tie||"#d6382f",2.4); curve("M3 142 V230",2.8); }
  if(T==="apron"){ const q=P("M-26 92 L28 92 L34 150 L46 230 L-46 230 L-34 150Z"); fs(q,L.top2||"#fff",3); curve("M-26 92 L-34 68 M28 92 L34 68",5,L.top2||"#fff"); fs(P("M-22 172 h44 v22 q-22 14 -44 0Z"),light(L.top2||"#ffffff",.1),2.4); }
  if(T==="vest"){ [-1,1].forEach(s=>{ const q=P(`M${s*8} 86 L${s*60} 66 L${s*76} 230 L${s*8} 230Z`); fs(q,L.top2||"#2f6db5",3); }); }
  g.restore();
  /* colletto */
  if(T==="shirt"||T==="uniform"||T==="apron"){ fs(P("M2 92 L-24 66 L-30 84 L-10 100Z"),light(c,.45),2.6); fs(P("M2 92 L26 66 L32 84 L14 100Z"),light(c,.45),2.6); }
  else if(T==="hoodie"){ cel(P("M-34 74 C-30 58 30 58 36 74 C30 92 -26 94 -34 74Z"),dark(c,.12),null); }
  else if(T==="scarf"){ cel(P("M-32 62 C-20 54 24 54 34 62 C38 78 24 88 0 88 C-22 88 -38 78 -32 62Z"),L.top2||"#d6382f",null); cel(P("M10 82 L30 80 L34 136 L16 138Z"),L.top2||"#d6382f",null); }
  else if(T!=="suit"&&T!=="lab"&&T!=="coat") curve("M-24 70 Q2 92 26 70",5,dark(c,.35));
  if(L.neck){ curve("M-20 76 Q2 104 24 76",2.6,"#ffcf3f"); fs(C(3,96,6),L.neck,2); }
}
function legs(L,pose){
  const c=L.bot||"#33508f", sh=L.shoe||"#f4f4f4", w=L.w*.45, len=L.kid?150:176, y0=214, foot=(x,y,r)=>{ g.save(); g.translate(x,y); g.rotate(r||0); cel(P("M-15 -10 L13 -10 C32 -4 40 4 38 13 L-16 13Z"),sh,R(-16,6,60,9),3); g.restore(); };
  const one=(pts,ft)=>{ if(L.skirt||L.shorts){ limb(pts,15,11,L.sock||L.skin); if(L.shorts){ const [A,B]=pts; limb([A,[A[0]+(B[0]-A[0])*.4,A[1]+(B[1]-A[1])*.4],[A[0]+(B[0]-A[0])*.85,A[1]+(B[1]-A[1])*.85]],22,21,c); } } else limb(pts,21,15,c); foot(...ft); };
  if(pose==="run"){ one([[-8,y0],[-52,y0+len*.42],[-104,y0+len*.3]],[-112,y0+len*.33,1.25]); one([[10,y0],[60,y0+len*.36],[46,y0+len*.86]],[52,y0+len*.92,-.1]); }
  else if(pose==="sit"||pose==="write"){ one([[-8,y0],[66,y0+10],[62,y0+len*.62]],[68,y0+len*.7,0]); one([[14,y0+4],[92,y0+16],[88,y0+len*.66]],[94,y0+len*.74,0]); }
  else if(pose==="cheer"){ one([[-w,y0],[-w-18,y0+len*.4],[-w-6,y0+len*.86]],[-w-6,y0+len*.92,.3]); one([[w,y0],[w+26,y0+len*.36],[w+4,y0+len*.72]],[w+6,y0+len*.8,.3]); }
  else { one([[-w,y0],[-w-3,y0+len*.5],[-w-4,y0+len]],[-w-2,y0+len+8,0]); one([[w,y0],[w+4,y0+len*.5],[w+4,y0+len]],[w+8,y0+len+8,0]); }
  if(L.skirt) cel(P(`M-${L.w*.86} 206 L${L.w*.86} 206 L${L.w*1.3} 296 Q0 314 -${L.w*1.3} 296Z`),c,P(`M-90 200 L-20 200 L-34 320 L-100 320Z`)); else cel(R(-L.w*.84,204,L.w*1.68,22,6),c,null,3);
}
/* un personaggio intero */
function drawChar(L,exName,poseName,prop,full){
  if(L.draw) return L.draw(exName,poseName,prop);
  const ex=EXP[exName]||EXP.ok, Q=POSE[poseName]||POSE.idle, F=Q[0], B=Q[1], lean=Q[2]||0, tilt=Q[3]||0, w=L.w, sk=ex.green?mix(L.skin,"#9fce7a",.35):L.skin;
  g.lineJoin="round"; g.lineCap="round";
  if(full) legs(L,poseName);
  g.save(); g.translate(0,214); g.rotate(lean); g.translate(0,-214);
  const l1=L.kid?60:68, l2=L.kid?56:64, Sf=[w-3,102], Sb=[-w+3,102], longS=L.sl!=="s", th=L.kid?14:16;
  const arm=(S,q,front)=>{ const [E,H]=ik(S,[q[0],q[1]],l1,l2,q[3]); const an=Math.atan2(H[1]-E[1],H[0]-E[0]);
    if(longS){ limb([S,E,H],th,th*.78,L.sleeve||L.top); const cx=H[0]-Math.cos(an)*2, cy=H[1]-Math.sin(an)*2; return ()=>hand(cx+Math.cos(an)*6,cy+Math.sin(an)*6,an,q[2],sk,!front); }
    limb([S,E,H],th*.74,th*.62,sk); limb([S,[S[0]+(E[0]-S[0])*.4,S[1]+(E[1]-S[1])*.4],[S[0]+(E[0]-S[0])*.78,S[1]+(E[1]-S[1])*.78]],th+1,th+1,L.sleeve||L.top); return ()=>hand(H[0]+Math.cos(an)*6,H[1]+Math.sin(an)*6,an,q[2],sk,!front); };
  /* il braccio dietro sta dietro il busto, a meno che la mano non sia davanti */
  const bf=/^(both|cross|think|read|tummy|write|hug|cheeks|pray|guitar)$/.test(poseName);
  if(L.cape) cel(P(`M-${w} 84 C-${w+50} 180 -${w+40} 320 -${w+60} 380 L${w+40} 380 C${w+20} 300 ${w+30} 180 ${w} 84Z`),L.cape,null);
  if(L.pack) cel(P(`M-${w+2} 84 C-${w+40} 90 -${w+42} 200 -${w-8} 206 L${w-8} 206 L${w-8} 84Z`),L.pack,P(`M-${w+60} 60 L-${w+14} 60 L-${w+10} 220 L-${w+60} 220Z`));
  let hb=null; if(!bf){ hb=arm(Sb,B,false); hb(); }
  if(HB.test(L.hair)){ g.save(); g.translate(0,50); g.rotate(tilt); g.translate(0,-50); HAIR[L.hair].b(L.hc); g.restore(); }
  /* collo */
  cel(P("M-17 40 L-19 80 Q0 92 21 80 L19 40Z"),sk,P("M-24 40 L30 40 L30 58 Q4 74 -24 62Z"),3,dark(sk,.3));
  torso(L);
  if(L.pack) curve(`M-${w*.62} 74 Q-${w*.8} 120 -${w*.7} 158 M${w*.62} 74 Q${w*.84} 120 ${w*.74} 158`,9,INK), curve(`M-${w*.62} 74 Q-${w*.8} 120 -${w*.7} 158 M${w*.62} 74 Q${w*.84} 120 ${w*.74} 158`,5,dark(L.pack,.1));
  const headTop=/^(shock|wave|hi|cheer|up|cheeks|think|phone|throw|shh|head)$/.test(poseName);
  const doHead=()=>{ g.save(); g.translate(0,50); g.rotate(tilt); g.translate(0,-50); drawHead(L,ex); g.restore(); };
  if(headTop) doHead();
  if(poseName==="guitar"){ at(0,168,1,-.3,()=>PROP.guitar()); }
  if(bf){ hb=arm(Sb,B,false); hb(); }
  if(prop && (poseName==="both"||poseName==="read"||poseName==="write")){ const hf=arm(Sf,F,true); at(12,poseName==="read"?118:138,1,0,()=>PROP[prop]&&PROP[prop]()); hf(); if(hb) hb(); }
  else { const hf=arm(Sf,F,true); if(prop&&PROP[prop]){ const q=F; at(q[0]+(q[0]>90?8:2),q[1]-14,.86,0,()=>PROP[prop]()); } hf(); }
  if(!headTop) doHead();
  g.restore();
}

/* =====================================================================
   OGGETTI: centrati in (0,0), grandi circa 60-100 unita' del corpo
   ===================================================================== */
const PROP={
  book(){ cel(P("M-40 -26 Q-20 -36 0 -26 Q20 -36 40 -26 L40 26 Q20 16 0 26 Q-20 16 -40 26Z"),"#fffdf2",P("M0 -26 L12 -30 L12 22 L0 26Z"),3,"#d9d2c0"); curve("M0 -26 V26 M-32 -16 q12 -5 24 0 M-32 -6 q12 -5 24 0 M-32 4 q12 -5 24 0 M10 -16 q12 -5 22 0 M10 -6 q12 -5 22 0",2,"#8d86a0"); curve("M-42 -22 V30 Q-20 20 0 30 Q20 20 42 30 V-22",4,"#c2452f"); },
  paper(){ at(0,0,1,-.08,()=>{ fs(R(-28,-36,56,72,2),"#fffef6",3); curve("M-18 -22 h36 M-18 -10 h36 M-18 2 h30 M-18 14 h34",2.4,"#7d86a8"); }); },
  letter(){ at(0,0,1,-.1,()=>{ fs(R(-34,-23,68,46,3),"#fff3d6",3); curve("M-34 -22 L0 6 L34 -22",3); fs(C(0,6,8),"#d6382f",2.4); }); },
  map(){ fs(P("M-46 -28 L-16 -34 L16 -26 L46 -34 L46 28 L16 34 L-16 26 L-46 32Z"),"#f7e7b4",3); curve("M-16 -34 V26 M16 -26 V34",2,"#b39a5a"); g.setLineDash([6,5]); curve("M-36 18 Q-14 -10 6 8 T34 -16",3.4,"#d6382f"); g.setLineDash([]); curve("M28 -22 l12 12 M40 -22 l-12 12",4,"#d6382f"); },
  phone(){ fs(R(-14,-28,28,54,6),"#23263a",3); rect(-10,-22,20,38,"#6fd0ff"); g.fillStyle="#fff"; g.fill(C(0,21,2.6)); },
  bag(){ cel(R(-32,-26,64,62,14),"#3fa34d",R(-32,-26,18,62)); cel(R(-22,4,44,26,7),"#57c267",null); curve("M-14 -26 C-14 -46 14 -46 14 -26",7); curve("M-14 -26 C-14 -46 14 -46 14 -26",3,"#2d7a39"); curve("M-10 12 h20",3); },
  redbag(){ cel(R(-32,-26,64,62,14),"#d94141",R(-32,-26,18,62)); cel(R(-22,4,44,26,7),"#ef6a5c",null); curve("M-14 -26 C-14 -46 14 -46 14 -26",7); curve("M-14 -26 C-14 -46 14 -46 14 -26",3,"#a32626"); curve("M-10 12 h20",3); },
  suitcase(){ curve("M-14 -30 V-50 H14 V-30",7); curve("M-14 -30 V-50 H14 V-30",3,"#c9ccd6"); cel(R(-34,-30,68,74,9),"#f08a24",R(-34,-30,18,74)); curve("M-14 -30 V44 M14 -30 V44",3,dark("#f08a24",.35)); fs(C(22,-12,8),"#5ac8fa",2); fs(star(-24,24,9,4,5),"#ffe14d",2); },
  suitblack(){ curve("M-14 -30 V-50 H14 V-30",7); curve("M-14 -30 V-50 H14 V-30",3,"#c9ccd6"); cel(R(-34,-30,68,74,9),"#3a3f55",R(-34,-30,18,74)); curve("M-14 -30 V44 M14 -30 V44",3,"#1c1f30"); },
  key(){ at(0,0,1,-.5,()=>{ const p=new Path2D(); p.addPath(C(-18,0,16)); p.addPath(C(-18,0,7)); g.fillStyle="#ffcf3f"; g.fill(p,"evenodd"); g.lineWidth=3; g.strokeStyle=INK; g.stroke(p); fs(P("M-3 -5 H40 V14 H31 V5 H24 V12 H16 V5 H-3Z"),"#ffcf3f",3); }); },
  torch(){ at(0,0,1,-.25,()=>{ g.save(); g.globalAlpha=.55; g.fillStyle=grad(30,0,170,0,["#fff7a8","rgba(255,247,168,0)"]); g.fill(P("M34 -14 L170 -70 L170 70 L34 14Z")); g.restore(); cel(R(-30,-9,46,18,4),"#d6382f",R(-30,2,46,8)); cel(P("M14 -11 L34 -17 V17 L14 11Z"),"#e8eaf2",null); }); },
  star(){ fs(star(0,0,30,13,5),"#ffd23f",3.2); g.fillStyle="#fff3b0"; g.fill(star(-3,-4,13,6,5)); }, bluestar(){ fs(star(0,0,30,13,5),"#3f7bff",3.2); g.fillStyle="#a9c4ff"; g.fill(star(-3,-4,13,6,5)); },
  cake(){ cel(R(-44,0,88,36,6),"#f7a8bf",R(-44,18,88,18)); cel(P("M-44 6 Q-44 -8 -30 -8 H30 Q44 -8 44 6 Q34 18 26 6 Q16 20 6 6 Q-6 20 -16 6 Q-28 20 -44 6Z"),"#fff",null); [-24,0,24].forEach((x,i)=>{ fs(R(x-4,-32,8,24,2),["#5ac8fa","#ffe14d","#7be07b"][i],2.4); g.fillStyle="#ff9a1f"; g.fill(P(`M${x} -52 q9 12 0 18 q-9 -6 0 -18Z`)); g.fillStyle="#fff3a0"; g.fill(C(x,-38,3,4)); }); fs(R(-56,34,112,8,4),"#e6e9f4",3); },
  burnt(){ cel(P("M-44 30 L-40 -4 Q-20 -18 0 -8 Q24 -20 40 -2 L44 30Z"),"#3b2a26",null); g.fillStyle="#6b4a3a"; [[-20,8],[6,2],[24,14]].forEach(q=>g.fill(C(q[0],q[1],5,3))); curve("M-20 -24 q-8 -10 0 -18 q8 -8 0 -18 M10 -26 q-8 -10 0 -18 q8 -8 0 -18",4,"#8c8798"); fs(R(-56,30,112,8,4),"#e6e9f4",3); },
  gift(){ cel(R(-32,-18,64,50,3),"#7a5cff",R(-32,-18,18,50)); rect(-6,-18,12,50,"#ffcf3f"); cel(R(-38,-30,76,16,3),"#8f76ff",null); rect(-6,-29,12,14,"#ffcf3f"); fs(P("M0 -30 C-34 -34 -24 -62 0 -32 C24 -62 34 -34 0 -30Z"),"#ffcf3f",3); },
  photo(){ at(0,0,1,.06,()=>{ fs(R(-34,-30,68,62,2),"#fffef6",3); const p=R(-28,-24,56,42); g.fillStyle="#9ed8ff"; g.fill(p); g.save(); g.clip(p); [[-12,"#f3bd92","#4a2f1e"],[10,"#ffd9bd","#d9b25a"]].forEach(q=>{ g.fillStyle=q[2]; g.fill(C(q[0],-3,11,12)); g.fillStyle=q[1]; g.fill(C(q[0],0,8,9)); g.fillStyle="#d6382f"; g.fill(C(q[0],22,14,12)); }); g.restore(); }); },
  ball(){ fs(C(0,0,28),"#fff",3.2); g.save(); g.clip(C(0,0,28)); g.fillStyle=INK; g.fill(star(0,0,12,9.7,5)); for(let i=0;i<5;i++){ const t=-Math.PI/2+i*TAU/5; g.fill(C(Math.cos(t)*28,Math.sin(t)*28,9)); line([[Math.cos(t)*10,Math.sin(t)*10],[Math.cos(t)*24,Math.sin(t)*24]],2.4); } g.fillStyle="rgba(60,30,90,.18)"; g.fill(P("M-30 0 A30 30 0 0 0 30 10 A34 34 0 0 1 -30 0Z")); g.restore(); },
  tshirt(){ cel(P("M-20 -34 L-48 -18 L-38 4 L-26 -4 V36 H26 V-4 L38 4 L48 -18 L20 -34 Q0 -20 -20 -34Z"),"#ff5b8a",R(-50,-34,30,80)); fs(star(0,6,14,6,5),"#ffe14d",2.4); },
  jeans(){ cel(P("M-24 -38 H24 L30 40 H6 L0 -8 L-6 40 H-30Z"),"#3b67b8",R(-32,-40,16,90)); curve("M-24 -28 H24 M0 -28 V-10",2.6,"#1f3b74"); },
  jacket(){ cel(P("M-20 -38 L-50 -20 L-42 26 L-28 24 V40 H28 V24 L42 26 L50 -20 L20 -38 L0 -24Z"),"#ffb21f",R(-52,-38,30,80)); curve("M0 -24 V40",3); fs(R(-22,10,16,14,2),"#ffd373",2.4); fs(R(8,10,16,14,2),"#ffd373",2.4); },
  apple(){ cel(P("M0 -16 C-14 -30 -34 -18 -32 4 C-30 26 -12 36 0 28 C12 36 30 26 32 4 C34 -18 14 -30 0 -16Z"),"#e8413c",P("M-40 40 L-40 -30 L-18 -30 C-30 0 -18 24 10 40Z")); curve("M0 -16 Q0 -30 8 -36",4,"#6b3f1f"); fs(P("M6 -26 Q22 -42 32 -30 Q20 -18 6 -26Z"),"#5cc24a",2.4); g.fillStyle="rgba(255,255,255,.7)"; g.fill(C(14,-8,5,8,.4)); },
  basket(){ curve("M-40 -4 C-36 -60 36 -60 40 -4",9); curve("M-40 -4 C-36 -60 36 -60 40 -4",5,"#b9803f"); at(-18,-10,.62,0,()=>PROP.apple()); at(14,-12,.62,0,()=>PROP.carrot()); at(24,-2,.55,0,()=>PROP.apple()); cel(P("M-46 -6 H46 L36 38 H-36Z"),"#d9a05b",P("M-50 14 H50 V40 H-50Z")); curve("M-42 8 H42 M-39 22 H39 M-22 -6 L-18 38 M0 -6 V38 M22 -6 L18 38",2.2,"#8a5a26"); },
  carrot(){ at(0,0,1,.5,()=>{ cel(P("M-12 -20 Q0 -28 12 -20 L2 38 Q0 42 -2 38Z"),"#ff8a1f",null); curve("M0 -22 Q-10 -36 -14 -40 M0 -22 V-42 M0 -22 Q10 -36 14 -40",4.5,"#3fa34d"); }); },
  fish(){ cel(P("M-38 0 Q-10 -26 24 -4 L42 -18 L40 16 L24 4 Q-10 26 -38 0Z"),"#6fb8e8",P("M-40 4 H44 V30 H-40Z")); g.fillStyle="#fff"; g.fill(C(-22,-4,5)); g.fillStyle=INK; g.fill(C(-23,-4,2.6)); curve("M-8 -10 q6 10 0 20",2.4); },
  guitar(){ cel(R(-150,-7,120,14,3),"#7a4a24",null); fs(R(-172,-11,26,22,4),"#3a2414",3); cel(P("M-34 -26 C-14 -40 0 -16 14 -22 C46 -36 66 -14 62 6 C60 34 34 42 14 26 C2 18 -14 40 -34 26 C-50 14 -48 -14 -34 -26Z"),"#e0402f",P("M-50 8 H70 V50 H-50Z")); g.fillStyle="#fff"; g.fill(P("M-10 -18 C10 -22 20 0 10 20 C0 14 -14 14 -14 0Z")); fs(R(24,-12,8,24,2),"#23263a",2); curve("M-170 -3 H30 M-170 3 H30",1.4,"#f4f0e0"); },
  drum(){ cel(R(-34,-16,68,40,6),"#2f7de0",R(-34,-16,20,40)); fs(C(0,-16,34,10),"#fff8e8",3); curve("M-30 -4 L-16 22 L0 -2 L16 22 L30 -4",2.4,"#ffcf3f"); curve("M-10 -20 L-46 -44 M10 -20 L46 -44",6); curve("M-10 -20 L-46 -44 M10 -20 L46 -44",3,"#e0b070"); },
  mic(){ at(0,0,1,.4,()=>{ cel(P("M-6 0 H6 L4 40 H-4Z"),"#3a3f55",null); cel(C(0,-10,13,14),"#c9ccd6",null); curve("M-12 -12 H12 M-10 -4 H10 M-5 -22 V2 M5 -22 V2",1.6,"#6d7288"); }); },
  ticket(){ at(0,0,1,-.12,()=>{ fs(P("M-38 -20 H38 V-6 A6 6 0 0 0 38 6 V20 H-38 V6 A6 6 0 0 0 -38 -6Z"),"#ffd98a",3); g.setLineDash([4,4]); curve("M16 -18 V18",2); g.setLineDash([]); curve("M-28 -8 H6 M-28 2 H0 M-28 11 H4",3,"#a8662a"); }); },
  popcorn(){ cel(P("M-26 -10 H26 L18 40 H-18Z"),"#fff",null); [-16,0,16].forEach(x=>{ g.fillStyle="#e23b3b"; g.fill(P(`M${x-5} -10 H${x+5} L${x*.75+4} 40 H${x*.75-4}Z`)); }); [[-18,-16],[-6,-22],[8,-20],[20,-14],[0,-10],[-12,-8],[12,-8]].forEach(q=>fs(blob(q[0],q[1],8,7,5),"#fff3c0",2.2)); },
  egg(){ cel(P("M0 -26 C20 -26 28 4 20 18 C12 30 -12 30 -20 18 C-28 4 -20 -26 0 -26Z"),"#fff4e2",P("M-30 40 V-30 H-10 C-20 0 -10 20 20 40Z")); },
  bowl(){ cel(P("M-46 -10 H46 C44 26 24 38 0 38 C-24 38 -44 26 -46 -10Z"),"#5ac8fa",P("M-50 12 H50 V40 H-50Z")); fs(C(0,-10,46,10),"#fff1c4",3); curve("M14 -8 L46 -52",9); curve("M14 -8 L46 -52",5,"#d9a05b"); },
  pan(){ curve("M34 4 L88 -8",13); curve("M34 4 L88 -8",8,"#3a3f55"); fs(C(0,6,42,14),"#555b75",3); fs(C(0,2,30,9),"#f2c477",2.6); },
  pancakes(){ fs(C(0,34,54,10),"#fff",3); [24,12,0].forEach(y=>{ cel(P(`M-38 ${y} A38 11 0 0 1 38 ${y} V${y+8} A38 11 0 0 1 -38 ${y+8}Z`),"#e6a34a",null); fs(C(0,y,38,11),"#f7cd84",2.6); }); fs(R(-8,-10,17,12,2),"#ffe76b",2.4); curve("M22 0 q10 6 6 20",5,"#8a4a1c"); },
  phone2(){ PROP.phone(); }, broom(){ curve("M0 -90 V40",9); curve("M0 -90 V40",5,"#d9a05b"); cel(P("M-10 38 H10 L26 84 H-26Z"),"#ffcf5a",null); curve("M-10 56 L-14 82 M0 50 V82 M10 56 L14 82",2,"#a8762a"); },
  rubbish(){ cel(P("M-10 -30 C-44 -20 -46 36 -28 40 H28 C46 36 44 -20 10 -30Z"),"#3a3f55",P("M-50 50 V-40 H-20 C-36 0 -30 30 -10 50Z")); fs(P("M-12 -28 L-20 -46 L0 -36 L20 -46 L12 -28Z"),"#3a3f55",3); curve("M14 -14 q10 12 8 26",3,"#7f86a5"); },
  tv(){ cel(R(-46,-34,92,60,8),"#3a3f55",null); fs(R(-38,-27,76,46,5),"#7fe0c9",2.4); curve("M-16 -34 L-30 -56 M16 -34 L30 -56 M-24 26 L-30 38 M24 26 L30 38",4); },
  badge(){ fs(star(0,0,30,23,10),"#ffcf3f",3); fs(C(0,0,17),"#fff",2.4); g.fillStyle="#d6382f"; g.fill(star(0,0,11,5,5)); },
  chip(){ fs(R(-20,-20,40,40,4),"#2f7d5a",3); fs(R(-9,-9,18,18,2),"#ffcf3f",2.4); curve("M-20 -10 h-8 M-20 0 h-8 M-20 10 h-8 M20 -10 h8 M20 0 h8 M20 10 h8",3); },
  spoon(){ curve("M-20 26 L10 -8",8); curve("M-20 26 L10 -8",4,"#c9ccd6"); fs(C(17,-16,11,15,.7),"#dfe3ee",3); },
  pasta(){ cel(P("M-46 0 H46 C42 34 20 40 0 40 C-20 40 -42 34 -46 0Z"),"#fff",P("M-50 18 H50 V44 H-50Z"),3,"#d9dcec"); fs(blob(0,-6,36,16,9),"#ffd76b",2.8); curve("M-26 -8 q10 -12 20 0 t20 0 M-16 -16 q12 -8 24 2",2.4,"#c98a1f"); g.fillStyle="#d6382f"; g.fill(blob(2,-16,15,8,6)); },
  tent(){ cel(P("M0 -70 L-86 40 H86Z"),"#ff8a3d",P("M-100 50 L-20 -80 L-40 50Z")); fs(P("M0 -70 L-22 40 H22Z"),"#5a2a1a",3); curve("M0 -70 L0 -84 M-86 40 l-16 10 M86 40 l16 10",3.4); },
  rope(){ [18,12].forEach(r=>{ g.lineWidth=9; g.strokeStyle=INK; g.stroke(C(0,0,r+10,r+4)); g.lineWidth=5; g.strokeStyle="#e8b04a"; g.stroke(C(0,0,r+10,r+4)); }); curve("M24 12 q20 10 14 30",5,"#e8b04a"); },
  hose(){ curve("M-50 24 Q-20 34 0 10",15); curve("M-50 24 Q-20 34 0 10",10,"#d6382f"); fs(P("M-6 2 L22 -16 L30 -4 L6 18Z"),"#ffcf3f",3); },
  sweets(){ [[-20,6,"#ff5b8a",-.3],[16,-10,"#5ac8fa",.4],[10,18,"#8be05a",0]].forEach(q=>at(q[0],q[1],.8,q[3],()=>{ fs(P("M-14 0 L-32 -11 V11Z"),q[2],2.6); fs(P("M14 0 L32 -11 V11Z"),q[2],2.6); fs(C(0,0,16,13),q[2],3); curve("M-6 -9 q8 9 0 18 M4 -10 q8 10 0 20",2.4,"#fff"); })); },
  pill(){ cel(R(-22,-18,44,50,6),"#ffffff",null); rect(-20,-4,40,20,"#5ac8fa"); g.fillStyle="#fff"; g.fillRect(-3,-1,7,15); g.fillRect(-8,3,17,7); fs(R(-18,-32,36,14,4),"#e8413c",3); },
  water(){ cel(P("M-18 -30 H18 L14 32 H-14Z"),"#e8f8ff",null); g.fillStyle="#7fd3ff"; g.fill(P("M-16 -10 H16 L13 30 H-13Z")); curve("M-10 -22 V20",3,"#fff"); },
  thermo(){ at(0,0,1,.6,()=>{ fs(R(-5,-34,10,54,5),"#fff",3); fs(C(0,24,10),"#e23b3b",3); line([[0,20],[0,-14]],4,"#e23b3b"); }); },
  clock(){ fs(C(0,0,34),"#ffefc2",5); curve("M0 0 V-22 M0 0 L15 8",4.4); [0,1,2,3].forEach(i=>g.fill(C(Math.cos(i*Math.PI/2)*26,Math.sin(i*Math.PI/2)*26,2.6))); },
  alarm(){ PROP.clock(); fs(C(-24,-32,11,9,-.6),"#e8413c",3); fs(C(24,-32,11,9,.6),"#e8413c",3); curve("M-20 30 l-8 12 M20 30 l8 12",5); curve("M-48 -24 l-10 -6 M-48 -10 h-12 M48 -24 l10 -6 M48 -10 h12",3.4,"#e8413c"); },
  crown(){ fs(P("M-34 20 L-40 -20 L-16 0 L0 -30 L16 0 L40 -20 L34 20Z"),"#ffcf3f",3); fs(C(0,6,6),"#e8413c",2); },
  scissors(){ curve("M-6 4 L22 -34 M6 4 L-22 -34",9); curve("M-6 4 L22 -34 M6 4 L-22 -34",5,"#dfe3ee"); g.lineWidth=8; g.strokeStyle=INK; g.stroke(C(-12,18,10,12)); g.stroke(C(12,18,10,12)); g.lineWidth=4; g.strokeStyle="#e8413c"; g.stroke(C(-12,18,10,12)); g.stroke(C(12,18,10,12)); },
  net(){ curve("M-40 50 L10 -20",8); curve("M-40 50 L10 -20",4,"#d9a05b"); g.save(); g.globalAlpha=.6; fs(C(26,-36,26,20,-.6),"#e8f8ff",0); g.restore(); g.lineWidth=4; g.strokeStyle="#d6382f"; g.stroke(C(26,-36,26,20,-.6)); },
  flower(){ curve("M0 40 Q4 10 0 -6",6,"#3fa34d"); for(let i=0;i<6;i++){ const t=i*TAU/6; fs(C(Math.cos(t)*14,-14+Math.sin(t)*14,10),"#ff7bb0",2.4); } fs(C(0,-14,9),"#ffe14d",2.4); },
  dino(){ cel(P("M-60 40 C-66 10 -40 -6 -14 0 C0 -20 4 -44 26 -50 C48 -54 60 -44 58 -34 C50 -26 38 -28 34 -20 C32 6 30 30 10 40Z"),"#e9dfc4",P("M-70 20 H70 V60 H-70Z")); g.fillStyle=INK; g.fill(C(38,-40,4)); curve("M-40 40 V56 M-20 40 V56 M-2 40 V56 M-60 36 Q-90 30 -104 10",5); },
  sign(){ curve("M0 10 V80",9); curve("M0 10 V80",5,"#9aa3b5"); fs(P("M-52 -26 H34 L56 -8 L34 10 H-52Z"),"#2f7de0",3); },
  heart(){ fs(P("M0 28 C-46 -4 -26 -40 0 -14 C26 -40 46 -4 0 28Z"),"#ff3b6b",3.2); g.fillStyle="rgba(255,255,255,.7)"; g.fill(C(-14,-12,6,4,-.6)); }, note(){ curve("M-12 22 V-26 L20 -34 V14",5); g.fillStyle=INK; g.fill(C(-20,22,10,8)); g.fill(C(12,14,10,8)); },
  comic(){ at(0,0,1,-.06,()=>{ fs(R(-28,-38,56,76,3),"#ffcf3f",3); rect(-23,-33,46,16,"#d6382f"); fs(star(0,10,18,9,8),"#fff",2.4); g.fillStyle="#2f7de0"; g.fill(C(0,10,6)); }); },
  box(){ cel(R(-44,-20,88,50,4),"#a8662a",R(-44,-20,26,50)); cel(P("M-46 -20 C-46 -50 46 -50 46 -20Z"),"#c4803a",null); fs(R(-10,-24,20,20,3),"#ffcf3f",3); g.fillStyle=INK; g.fill(C(0,-14,3.4)); curve("M-30 -44 V30 M30 -44 V30",4,"#6b3f1f"); },
  boat(){ cel(P("M-70 10 H70 L48 44 H-50Z"),"#e8413c",P("M-80 28 H80 V50 H-80Z")); curve("M0 10 V-76",7); curve("M0 10 V-76",3,"#8a5a26"); cel(P("M6 -74 L58 -4 H6Z"),"#fff",null); cel(P("M-6 -60 L-44 -4 H-6Z"),"#ffe9b8",null); },
  bearshadow(){ g.save(); g.globalAlpha=.62; g.fillStyle="#140c26"; g.fill(C(0,-60,46,42)); g.fill(C(-36,-98,17)); g.fill(C(36,-98,17)); g.fill(P("M-70 -40 C-110 -60 -120 -110 -104 -120 C-84 -112 -84 -70 -44 -40Z")); g.fill(P("M70 -40 C110 -60 120 -110 104 -120 C84 -112 84 -70 44 -40Z")); g.fill(C(0,40,78,100)); g.restore(); },
  pancakehat(){ cel(P("M-40 0 C-40 -14 40 -16 42 0 C44 14 34 10 28 6 C10 14 -20 12 -30 8 C-38 14 -44 10 -40 0Z"),"#f2bd6b",null); g.fillStyle="#d9963a"; g.fill(C(-8,-3,12,4)); },
  photo2(){ at(0,0,1,.06,()=>{ fs(R(-32,-38,64,78,2),"#fffef6",3); const p=R(-26,-32,52,56); g.save(); g.clip(p); rect(-26,-32,52,56,"#ffd98a"); g.translate(0,-4); g.scale(.36,.36); drawHead(CAST.holly2,EXP.happy); g.restore(); g.lineWidth=2.4; g.stroke(p); }); },
  robothand(){ fs(C(0,0,17),"#3fb6e8",3); [[-10,-14,-18,-34],[0,-16,0,-40],[10,-14,18,-34],[-16,2,-34,-4]].forEach(q=>{ line([[q[0],q[1]],[q[2],q[3]]],13); line([[q[0],q[1]],[q[2],q[3]]],8,"#b9c6d8"); }); fs(R(-9,14,18,20,3),"#8794aa",3); },
  kitten(){ at(0,-40,.42,0,()=>cat("happy","#8a8fa3","#eef0f6")); }, kitten2(){ at(0,-40,.42,0,()=>cat("smile","#f0a04b","#fff1dc")); },
  shades(){ fs(R(-30,-10,26,20,8),"#1c1628",3); fs(R(4,-10,26,20,8),"#1c1628",3); curve("M-5 -4 H5",4); }, cap(){ at(0,52,1,0,()=>HAT.cap("#d6382f")); }, feather(){ at(0,0,1,.5,()=>{ cel(P("M0 -46 C22 -26 18 14 0 34 C-18 14 -22 -26 0 -46Z"),"#8fd0ff",P("M0 -50 H-30 V40 H0Z")); curve("M0 -38 V52",3); }); } };

/* =====================================================================
   CAST. Chi compare in piu' storie resta uguale. w = mezze spalle.
   ===================================================================== */
function ch(o){ return Object.assign({ skin:SK.a, hair:"short", hc:"#4a2f1e", top:"#3f7bff", bot:"#33508f", w:o.kid?44:(o.f?46:56), size:o.kid?.86:1 },o); }
const CAST={
  tom:ch({ kid:1, hair:"messy", hc:"#c4682a", freck:1, ty:"hoodie", top:"#2f7de0", eye:"#2f7d5a" }), grace:ch({ f:1, hair:"bun", hc:"#3a2218", skin:SK.d, ty:"shirt", top:"#8a4fd0", bot:"#2b2f45", glasses:"#d6382f", skirt:1, lip:"#b8374f" }),
  ana:ch({ kid:1, f:1, skin:SK.c, hair:"wavy", hc:"#2a1a14", top:"#ffd23f", sl:"s", bot:"#2f8f5a", eye:"#3a2414", ring:1 }), marco:ch({ kid:1, hair:"side", hc:"#1f1712", skin:SK.b, ty:"shirt", top:"#4aa3df", glasses:"#23263a" }),
  officer:ch({ hair:"buzz", hc:"#1d1512", skin:SK.e, hat:"police", hatc:"#24365f", ty:"uniform", top:"#2b4a86", top2:"#ffcf3f", bot:"#24365f" }), mrlee:ch({ hair:"side", hc:"#8b8f99", old:1, ty:"suit", top:"#4b5063", skin:SK.b, bot:"#363a4a", glasses:"#333" }),
  mia:ch({ kid:1, f:1, hair:"pony", hc:"#7a3f1c", top:"#ff5b8a", pat:"star", eye:"#3b6fb5" }), sam:ch({ kid:1, hair:"spiky", hc:"#7a3f1c", ty:"tee", top:"#7be07b", top2:"#fff", pat:"stripes", sl:"s", eye:"#3b6fb5" }),
  gran:ch({ f:1, old:1, hair:"bun", hc:"#dcdfe8", ty:"scarf", top:"#c46ad6", top2:"#ffd98a", skirt:1, bot:"#6b4a8f", glasses:"#a0702a", size:.94 }), grandad:ch({ old:1, hair:"bald", hc:"#e6e8ee", stache:"#e6e8ee", nose:"big", ty:"vest", top:"#fff3d6", top2:"#7a5a3a", bot:"#5a4a3a", size:.97 }),
  dad:ch({ hair:"side", hc:"#4a2f1e", beard:"#6b442b", ty:"shirt", top:"#e06a3a", pat:"check", bot:"#3a4a6a" }), mum:ch({ f:1, hair:"long", hc:"#8f4a22", top:"#29a39a", bot:"#3a3f63", lip:"#d0405a", neck:"#5ac8fa" }),
  lily:ch({ kid:1, f:1, hair:"bob", hc:"#17131c", skin:SK.b, top:"#ff8a3d", pat:"dots", eye:"#3a2414" }), leo:ch({ kid:1, hair:"afro", hc:"#241812", skin:SK.e, ty:"hoodie", top:"#ffb21f", bot:"#2b2f45", eye:"#3a2414" }),
  keeper:ch({ hair:"bald", hc:"#6b442b", stache:"#6b442b", nose:"big", ty:"apron", top:"#e6e9f4", top2:"#3fa34d" }), ben:ch({ kid:1, hair:"short", hc:"#e2b45a", ty:"tee", top:"#e8413c", pat:"bolt", eye:"#3b6fb5", freck:1 }),
  seller:ch({ f:1, hair:"braids", hc:"#b5462a", freck:1, ty:"apron", top:"#fff", top2:"#e8413c", hat:"straw", eye:"#2f7d5a" }), kim:ch({ kid:1, f:1, hair:"pony", hc:"#17131c", skin:SK.b, top:"#ffe14d", pat:"stripes", top2:"#3fa34d", shorts:1, bot:"#23263a", eye:"#3a2414" }),
  coach:ch({ hair:"buzz", hc:"#1d1512", skin:SK.d, ty:"tee", top:"#d6382f", bot:"#23263a", hat:"cap", hatc:"#d6382f", w:62 }), max:ch({ kid:1, hair:"spiky", hc:"#e2b45a", top:"#3a3f55", ty:"tee", pat:"stripes", top2:"#8f96b3", w:52, shorts:1, bot:"#23263a" }),
  nina:ch({ kid:1, f:1, hair:"wavy", hc:"#d9643a", freck:1, top:"#7a5cff", pat:"dots", eye:"#2f7d5a" }), clerk:ch({ hair:"side", hc:"#23263a", ty:"vest", top:"#fff", top2:"#7a2f55", skin:SK.c, glasses:"#ffb21f" }),
  holly:ch({ kid:1, f:1, hair:"long", hc:"#f0c75a", top:"#ff7bb0", ty:"hoodie", eye:"#3b8fd5" }), holly2:ch({ kid:1, f:1, hair:"bob", hc:"#f0c75a", top:"#ff7bb0", ty:"hoodie", eye:"#3b8fd5", ring:1 }), rick:ch({ hair:"spiky", hc:"#c94ad6", ty:"vest", top:"#fff", top2:"#23263a", ring:1, sl:"s", skin:SK.b }),
  zoe:ch({ kid:1, f:1, hair:"spiky", hc:"#e8413c", ty:"tee", top:"#23263a", pat:"bolt", sl:"s", skin:SK.b, eye:"#2f7d5a", ring:1 }), dan:ch({ kid:1, hair:"afro", hc:"#5a2f1a", skin:SK.d, top:"#29a39a", ty:"tee", sl:"s", glasses:"#ffcf3f" }),
  maya:ch({ kid:1, f:1, hair:"braids", hc:"#17131c", skin:SK.d, top:"#ffe14d", sl:"s", shorts:1, bot:"#3f7bff" }), pilot:ch({ hair:"side", hc:"#23263a", skin:SK.d, beard:"#23263a", ty:"tee", top:"#fff", pat:"stripes", top2:"#2f7de0", shorts:1, bot:"#d9a05b", sl:"s" }),
  lucy:ch({ kid:1, f:1, hair:"bob", hc:"#8f2f4a", top:"#5ac8fa", glasses:"#8f2f4a", eye:"#3b6fb5" }), emma:ch({ f:1, hair:"wavy", hc:"#c4682a", ty:"coat", top:"#2f8f7a", eye:"#2f7d5a", lip:"#d0405a" }),
  oldman:ch({ old:1, hair:"side", hc:"#e6e8ee", beard:"#e6e8ee", ty:"coat", top:"#7a5a3a", nose:"big", hat:"beanie", hatc:"#3a5a8f" }), guard:ch({ hair:"short", hc:"#1d1512", skin:SK.c, ty:"suit", top:"#24365f", tie:"#ffcf3f", hat:"police", hatc:"#24365f" }),
  kai:ch({ kid:1, hair:"messy", hc:"#17131c", skin:SK.b, ty:"apron", top:"#5ac8fa", top2:"#fff3d6", eye:"#3a2414" }), kmum:ch({ f:1, hair:"bob", hc:"#17131c", skin:SK.b, top:"#c46ad6", eye:"#3a2414", lip:"#d0405a" }),
  rita:ch({ kid:1, f:1, hair:"wavy", hc:"#3a2218", skin:SK.c, ty:"hoodie", top:"#8be05a", eye:"#3a2414" }), pete:ch({ kid:1, hair:"short", hc:"#3a2218", skin:SK.c, ty:"tee", top:"#ff8a3d", pat:"star", eye:"#3a2414", size:.78 }), rmum:ch({ f:1, hair:"bun", hc:"#3a2218", skin:SK.c, top:"#e8413c", lip:"#b8374f" }),
  nico:ch({ kid:1, hair:"side", hc:"#6b442b", ty:"tee", top:"#fff", pat:"stripes", top2:"#e8413c", pack:"#2f7de0" }), lady:ch({ f:1, hair:"hijab", hc:"#29a39a", skin:SK.c, ty:"coat", top:"#e0a83a", lip:"#b8374f" }),
  sara:ch({ f:1, hair:"pony", hc:"#d9a05b", ty:"shirt", top:"#5ac8fa", eye:"#3b8fd5" }), vet:ch({ hair:"short", hc:"#8b8f99", ty:"lab", top:"#ffffff", skin:SK.d, glasses:"#23263a", btn:"#9aa3b5" }),
  uncle:ch({ hair:"messy", hc:"#e6e8ee", ty:"lab", top:"#ffffff", glasses:"#3fa34d", stache:"#e6e8ee" }), lea:ch({ kid:1, f:1, hair:"braids", hc:"#c4682a", freck:1, top:"#c46ad6", pat:"star", eye:"#2f7d5a" }),
  vik:ch({ hair:"messy", hc:"#c9843a", beard:"#c9843a", ty:"coat", top:"#d6382f", hat:"beanie", hatc:"#2f7de0", w:60, pack:"#3a5a3a" }), joy:ch({ kid:1, f:1, hair:"afro", hc:"#241812", skin:SK.e, ty:"coat", top:"#5ac8fa", hat:"helmet", hatc:"#ffb21f", eye:"#3a2414" }),
  chief:ch({ hair:"short", hc:"#5a4a3a", stache:"#5a4a3a", ty:"uniform", top:"#c9a23a", top2:"#eef26b", bot:"#b08a2a", hat:"fire", hatc:"#d6382f", w:62 }), fay:ch({ f:1, hair:"pony", hc:"#17131c", skin:SK.d, ty:"uniform", top:"#c9a23a", top2:"#eef26b", bot:"#b08a2a", hat:"fire", hatc:"#ffcf3f", w:50 }),
  ruby:ch({ kid:1, f:1, hair:"wavy", hc:"#a8322a", freck:1, top:"#ff7bb0", pat:"dots", eye:"#2f7d5a" }), doc:ch({ f:1, hair:"hijab", hc:"#5a7bd6", skin:SK.b, ty:"lab", top:"#ffffff" }),
  ninaj:ch({ kid:1, f:1, hair:"wavy", hc:"#d9643a", freck:1, ty:"coat", top:"#ffb21f", eye:"#2f7d5a" }), hollyh:ch({ kid:1, f:1, hair:"bob", hc:"#f0c75a", top:"#ff7bb0", ty:"hoodie", eye:"#3b8fd5", hat:"beanie", hatc:"#5a4ac8" }),
  hmum:ch({ f:1, hair:"long", hc:"#f0c75a", top:"#5a7bd6", eye:"#3b8fd5", lip:"#d0405a" }), hmum2:ch({ f:1, hair:"bob", hc:"#f0c75a", top:"#5a7bd6", eye:"#3b8fd5", lip:"#d0405a", ring:1 }), leog:ch({ kid:1, hair:"afro", hc:"#241812", skin:SK.e, ty:"vest", top:"#ffffff", top2:"#d6382f", sl:"s", bot:"#2b2f45", eye:"#3a2414" }),
  sister:ch({ f:1, hair:"bun", hc:"#c4682a", top:"#ffffff", skirt:1, bot:"#ffffff", eye:"#2f7d5a", lip:"#d0405a", neck:"#5ac8fa", sl:"s" }), saram:ch({ f:1, hair:"messy", hc:"#d9a05b", ty:"shirt", top:"#8fa9b0", pat:"dots", top2:"#7a5230", eye:"#3b8fd5", freck:1 }), sarav:ch({ f:1, hair:"pony", hc:"#d9a05b", ty:"lab", top:"#ffffff", eye:"#3b8fd5" }),
  smoky:{ size:.8, draw:(e)=>cat(e,"#8a8fa3","#c9ccd8") }, cat2:{ size:.8, draw:(e)=>cat(e,"#f0a04b","#fff1dc") }, rex:{ size:.95, draw:(e,p)=>dog(e,"#b9773a","#f6e2c4",p) }, chip:{ size:.95, draw:(e,p,o)=>robot(e,p,o) },
  ghost:{ size:1, draw:e=>{ const x=EXP[e]||EXP.ok; g.save(); g.globalAlpha=.94; cel(P("M-60 170 C-74 20 -60 -72 0 -74 C62 -72 76 20 62 170 Q46 146 32 170 Q16 192 0 170 Q-16 146 -32 170 Q-46 192 -60 170Z"),"#eef4ff",P("M-90 200 L-90 -90 L-30 -90 C-54 0 -40 100 -30 200Z"),3.4,"#b9c4ea"); g.restore(); eye(-14,-6,10,14,Object.assign({_sk:"#eef4ff"},x),"#5a4ac8"); eye(24,-6,9,14,Object.assign({_sk:"#eef4ff"},x),"#5a4ac8"); mouth(x.m,6,34,{}); } } };
function cat(e,c,c2){ const x=Object.assign({ _sk:c },EXP[e]||EXP.ok); g.lineJoin=g.lineCap="round";
  curve("M-46 190 C-120 190 -120 90 -84 84",22); curve("M-46 190 C-120 190 -120 90 -84 84",16,c);
  cel(P("M-44 60 C-72 120 -66 206 -40 214 H46 C70 206 72 120 42 60Z"),c,P("M-90 40 L-30 40 C-46 110 -40 170 -24 230 L-90 230Z")); g.fillStyle=c2; g.fill(C(4,130,26,48));
  cel(C(-20,212,20,12),c2,null); cel(C(26,212,20,12),c2,null);
  cel(P("M-60 -10 L-58 -72 L-22 -46 Q4 -54 28 -46 L62 -72 L64 -8 C66 38 38 58 2 58 C-36 58 -64 36 -60 -10Z"),c,P("M-80 80 V-80 H-40 C-56 -20 -50 30 -10 80Z")); g.fillStyle="#ff9fb0"; g.fill(P("M-50 -56 L-50 -34 L-34 -44Z")); g.fill(P("M54 -56 L54 -34 L38 -44Z"));
  g.fillStyle=c2; g.fill(C(8,30,27,20)); curve("M-10 -44 v14 M4 -48 v16 M18 -44 v14",4,dark(c,.35));
  eye(-20,-4,12,14,x,"#7ed04a"); eye(34,-4,11,14,x,"#7ed04a"); fs(P("M2 16 H15 L8 24Z"),"#ff7b8a",2.4);
  if(/open|laugh|o|wail|talk/.test(x.m)) mouth("talk",8,33,{}); else curve("M8 24 V29 M8 29 q-7 9 -14 2 M8 29 q7 9 14 2",2.6);
  curve("M-26 24 L-64 16 M-26 31 L-62 36 M40 24 L76 16 M40 31 L74 36",2.2); }
function dog(e,c,c2,p){ const x=Object.assign({ _sk:c },EXP[e]||EXP.ok); g.lineJoin=g.lineCap="round";
  curve("M-40 180 C-100 160 -96 110 -84 92",24); curve("M-40 180 C-100 160 -96 110 -84 92",18,c);
  cel(P("M-44 60 C-70 120 -66 206 -42 214 H48 C70 206 72 120 44 60Z"),c,P("M-90 40 L-30 40 C-46 110 -40 170 -24 230 L-90 230Z")); g.fillStyle=c2; g.fill(C(6,140,28,54)); cel(C(-20,212,22,13),c2,null); cel(C(30,212,22,13),c2,null);
  cel(P("M-52 -10 C-52 -60 60 -62 58 -8 C60 40 40 62 6 62 C-30 62 -54 40 -52 -10Z"),c,P("M-80 80 V-80 H-36 C-50 -20 -44 30 -4 80Z"));
  g.fillStyle=c2; g.fill(P("M0 -52 C14 -52 16 -20 22 0 C46 10 46 52 10 58 C-26 54 -24 10 -4 0 C0 -20 -4 -40 0 -52Z"));
  cel(P("M-46 -44 C-84 -44 -88 24 -64 40 C-48 34 -44 0 -38 -28Z"),dark(c,.3),null); cel(P("M52 -44 C88 -44 92 22 70 38 C54 32 50 0 44 -28Z"),dark(c,.3),null);
  eye(-18,-8,11,13,x,"#5a3b1e"); eye(34,-8,10,13,x,"#5a3b1e"); fs(P("M-6 12 Q9 4 24 12 Q22 26 9 28 Q-4 26 -6 12Z"),INK,2); g.fillStyle="#fff"; g.fill(C(4,14,4,2.4));
  curve("M9 28 V36 M-12 34 Q0 46 9 36 Q18 46 30 34",3); if(/open|laugh|talk|smile/.test(x.m)) fs(P("M2 42 Q9 38 17 42 V56 Q9 66 2 56Z"),"#ff7b8a",2.6);
  fs(R(-34,62,78,14,6),"#d6382f",3); fs(C(6,82,9),"#ffcf3f",2.4); }
function robot(e,p,o){ const x=Object.assign({},EXP[e]||EXP.ok); g.lineJoin=g.lineCap="round"; const m="#b9c6d8", b="#3fb6e8";
  const Q=POSE[p]||POSE.idle; [[Q[1],-1],[Q[0],1]].forEach(([q,s])=>{ const S=[s*58,108],[E,H]=ik(S,[q[0],q[1]],66,62,q[3]); [[S,E],[E,H]].forEach(k=>{ line(k,18); line(k,12,"#8794aa"); }); fs(C(E[0],E[1],10),b,3); if(o&&s>0&&PROP[o]) at(H[0]+4,H[1]-14,.9,0,()=>PROP[o]()); fs(C(H[0],H[1],13),b,3); curve(`M${H[0]+6} ${H[1]-8} l10 -9 M${H[0]+9} ${H[1]+4} l12 3`,7); curve(`M${H[0]+6} ${H[1]-8} l10 -9 M${H[0]+9} ${H[1]+4} l12 3`,3,b); });
  line([[0,60],[0,90]],22); line([[0,60],[0,90]],15,"#8794aa"); cel(R(-58,82,116,118,20),m,R(-58,82,34,118)); fs(R(-34,104,68,44,8),"#23384f",3); curve("M-26 128 h12 l6 -12 l8 22 l6 -10 h18",3,"#7dffb0"); [-20,0,20].forEach((X,i)=>fs(C(X,170,7),["#e8413c","#ffcf3f","#5cc24a"][i],2.4));
  cel(R(-40,200,80,22,8),"#8794aa",null); [-24,24].forEach(X=>{ line([[X,222],[X,330]],22); line([[X,222],[X,330]],15,"#8794aa"); cel(R(X-24,326,52,24,10),b,null); });
  line([[0,-56],[0,-84]],5); fs(C(0,-90,9),"#e8413c",3); cel(R(-70,-18,18,40,7),b,null); cel(R(52,-18,18,40,7),b,null); cel(R(-56,-56,112,112,26),m,R(-56,-56,30,112)); fs(R(-42,-34,88,66,18),"#15263a",3);
  const y=-8; g.fillStyle=x.m==="grit"?"#ff6b5a":"#7df0ff"; if(!x.e||x.up){ curve(`M-26 ${y+4} q10 -14 20 0 M10 ${y+4} q10 -14 20 0`,5,g.fillStyle); } else { g.fill(C(-14,y,9,11*x.e)); g.fill(C(22,y,9,11*x.e)); g.fillStyle="#fff"; g.fill(C(-17,y-4,3)); g.fill(C(19,y-4,3)); }
  const mc="#7df0ff"; if(/open|laugh|talk/.test(x.m)){ g.fillStyle=mc; g.fill(P("M-12 12 H20 Q16 26 4 26 Q-8 26 -12 12Z")); } else if(/sad|wavy|wail/.test(x.m)) curve("M-10 22 Q4 10 18 22",4,mc); else if(x.m==="o"){ g.fillStyle=mc; g.fill(C(4,18,6,7)); } else curve("M-10 14 Q4 26 18 14",4,mc); }

window.QTC=window.QTC||{}; Object.assign(window.QTC,{ _:{ INK,TAU,P,fs,cel,R,C,poly,line,curve,grad,rect,at,star,dots,mix,dark,light,rnd,blob,PROP,CAST,EXP,POSE,drawChar,set:c=>{ g=c; } } });
})();
