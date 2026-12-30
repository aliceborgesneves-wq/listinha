/* As imagens de Compartilhar: cinco desenhos para cada lugar. Tudo é feito no aparelho, num canvas.
   Medidas em 1080 de largura. o: fotos (1 a 4 bitmaps), titulo, data, lugar, frase, nome (da listinha). */
const CAPAS_=(()=>{
const SERIFA='"Instrument Serif",Georgia,serif',ALTA='Anton,Impact,"Arial Narrow",sans-serif',GORDA='"Bricolage Grotesque","Hanken Grotesk",sans-serif',CANETA='"Gochi Hand","Segoe Print",cursive',LISA='"Hanken Grotesk",-apple-system,"Helvetica Neue",Arial,sans-serif';
const TINTA="#1f1c1a",CREME="#fffaf0",BEGE="#f6efe2",MEL="#ffd569",ROSA="#f7c6cc",AZUL="#cfdaff",MENTA="#c3e4cd",CORAL="#e2583e",MUDO="#7a736a";
const serifa=s=>`400 ${s}px ${SERIFA}`,italica=s=>`italic 400 ${s}px ${SERIFA}`,alta=s=>`400 ${s}px ${ALTA}`,gorda=s=>`800 ${s}px ${GORDA}`,caneta=s=>`400 ${s}px ${CANETA}`,lisa=(s,p=500)=>`${p} ${s}px ${LISA}`;
let pronto;
const letras=()=>pronto||(pronto=Promise.race([Promise.all([serifa(40),italica(40),alta(40),gorda(40),caneta(40),lisa(40),lisa(40,600)].map(f=>document.fonts.load(f,"Aáç"))),new Promise((_,n)=>setTimeout(n,4000))]).catch(()=>{pronto=null}));

/* ---------- peças ---------- */
let K=1; // escala do desenho: a sombra do canvas não acompanha o scale
const sombra=(c,b=40,y=16,cor="rgba(31,28,26,.28)")=>{c.shadowColor=cor;c.shadowBlur=b*K;c.shadowOffsetY=y*K};
function caixa(c,x,y,w,h,r,cor,sm){c.save();if(sm)sombra(c);c.fillStyle=cor;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();c.restore()}
function gira(c,x,y,g,f){c.save();c.translate(x,y);c.rotate(g*Math.PI/180);f();c.restore()}
// zoom e foco deixam repetir a mesma foto em pedaços diferentes quando só tem uma.
function foto(c,b,x,y,w,h,r=0,{z=1,fx=.5,fy=.42}={}){c.save();c.beginPath();c.roundRect(x,y,w,h,r);c.clip();const s=Math.max(w/b.width,h/b.height)*z,sw=w/s,sh=h/s;c.imageSmoothingQuality="high";c.drawImage(b,(b.width-sw)*fx,(b.height-sh)*fy,sw,sh,x-.5,y-.5,w+1,h+1);c.restore()}
const PEDACOS=[{},{z:2.1,fx:.5,fy:.5},{z:1.7,fx:.08,fy:.85},{z:1.9,fx:.95,fy:.2}];
const pega=(o,i)=>o.fotos[i]?[o.fotos[i],{}]:[o.fotos[i%o.fotos.length],PEDACOS[i]];
function desfoca(c,b,W,H){const p=document.createElement("canvas");p.width=18;p.height=Math.round(18*H/W);foto(p.getContext("2d"),b,0,0,p.width,p.height);const m=document.createElement("canvas");m.width=90;m.height=Math.round(90*H/W);const g=m.getContext("2d");g.imageSmoothingQuality="high";g.drawImage(p,0,0,m.width,m.height);c.imageSmoothingQuality="high";c.drawImage(m,-20,-20,W+40,H+40)}
function veu(c,W,y0,y1,f=.72){const g=c.createLinearGradient(0,y0,0,y1);g.addColorStop(0,`rgba(20,13,8,${f})`);g.addColorStop(.5,`rgba(20,13,8,${f*.62})`);g.addColorStop(1,"rgba(20,13,8,0)");c.fillStyle=g;c.fillRect(0,Math.min(y0,y1),W,Math.abs(y1-y0))}
// Onde a foto tem menos coisa, em cima ou embaixo: é ali que o texto fica, para não cair no rosto de alguém.
function calmo(b,W,H,pede=1.25){const w=24,h=Math.round(24*H/W),p=document.createElement("canvas");p.width=w;p.height=h;const g=p.getContext("2d",{willReadFrequently:true});foto(g,b,0,0,w,h);let d;try{d=g.getImageData(0,0,w,h).data}catch(_){return"baixo"}
  const luz=(x,y)=>{const i=(y*w+x)*4;return d[i]*.3+d[i+1]*.59+d[i+2]*.11},soma=(a,z)=>{let s=0,n=0;for(let y=Math.floor(a*h);y<Math.floor(z*h)-1;y++)for(let x=0;x<w-1;x++){s+=Math.abs(luz(x,y)-luz(x+1,y))+Math.abs(luz(x,y)-luz(x,y+1));n++}return s/n};
  return soma(.05,.36)*pede<soma(.64,.95)?"cima":"baixo"}
function risco(c,x,y,w,h,cor){c.fillStyle=cor;c.beginPath();c.moveTo(x,y+h*.1);c.bezierCurveTo(x+w*.3,y-h*.05,x+w*.7,y+h*.1,x+w,y);c.lineTo(x+w-h*.08,y+h*.95);c.bezierCurveTo(x+w*.7,y+h*1.06,x+w*.3,y+h*.9,x+h*.06,y+h);c.closePath();c.fill()}
function traco(c,ps,cor,w=7){c.save();c.strokeStyle=cor;c.lineWidth=w;c.lineCap=c.lineJoin="round";c.beginPath();c.moveTo(...ps[0]);for(let i=1;i<ps.length-1;i++){const[x,y]=ps[i],[u,v]=ps[i+1];c.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2)}c.lineTo(...ps.at(-1));c.stroke();c.restore()}
function volta(c,x,y,rx,ry,cor,w=6){const p=[];for(let i=0;i<=44;i++){const a=-2.2+i/44*6.9,k=1+.04*Math.sin(i*.55)+i*.0016;p.push([x+Math.cos(a)*rx*k,y+Math.sin(a)*ry*k])}traco(c,p,cor,w)}
function onda(c,x,y,w,cor,l=8){const n=Math.max(3,Math.round(w/80)),p=[];for(let i=0;i<=n*2;i++)p.push([x+w*i/(n*2),y+(i%2?11:-11)]);traco(c,p,cor,l)}
function brilho(c,x,y,r,cor){c.save();c.translate(x,y);c.fillStyle=cor;c.beginPath();c.moveTo(0,-r);for(let i=0;i<4;i++){const a=i*Math.PI/2;c.quadraticCurveTo(Math.sin(a+.785)*r*.13,-Math.cos(a+.785)*r*.13,Math.sin(a+Math.PI/2)*r,-Math.cos(a+Math.PI/2)*r)}c.fill();c.restore()}
function coracao(c,x,y,r,cor,borda){c.save();c.translate(x,y);c.beginPath();c.moveTo(0,r*.9);c.bezierCurveTo(-r*1.5,-r*.1,-r*.8,-r*1.2,0,-r*.4);c.bezierCurveTo(r*.8,-r*1.2,r*1.5,-r*.1,0,r*.9);c.closePath();c.lineJoin="round";if(borda){c.save();sombra(c,14,5);c.strokeStyle="#fff";c.lineWidth=r*.4;c.stroke();c.restore()}c.fillStyle=cor;c.fill();c.restore()}
function pino(c,x,y,r,cor,furo="#fff"){c.save();c.fillStyle=cor;c.beginPath();c.arc(x,y-r*.35,r*.72,Math.PI*.82,Math.PI*2.18);c.lineTo(x,y+r);c.closePath();c.fill();c.fillStyle=furo;c.beginPath();c.arc(x,y-r*.35,r*.27,0,7);c.fill();c.restore()}
function clipe(c,x,y){c.save();c.translate(x,y);c.rotate(.1);c.strokeStyle="#8d9096";c.lineWidth=9;c.lineCap="round";c.beginPath();c.moveTo(12,118);c.lineTo(12,30);c.arc(32,30,20,Math.PI,0);c.lineTo(52,140);c.arc(24,140,28,0,Math.PI);c.lineTo(-4,24);c.arc(32,20,36,Math.PI,0);c.lineTo(68,112);c.stroke();c.restore()}
let tracos;
function logo(c,x,y,w,claro,al="c"){tracos||(tracos=[...LOGO.matchAll(/<path class="(\w+)"[^>]*? d="([^"]+)"([^>]*)/g)].map(m=>({g:m[1]==="gf",p:new Path2D(m[2]),w:+(m[3].match(/stroke-width="([\d.]+)"/)||[])[1]||13})));
  const s=w/1070;c.save();c.translate(al==="c"?x-w/2:al==="d"?x-w:x,y);c.scale(s,s);c.translate(42,-56);c.lineCap=c.lineJoin="round";for(const t of tracos){if(claro&&t.g)continue;c.lineWidth=t.g?t.w:claro?21:17;c.lineCap=t.g?"butt":"round";c.strokeStyle=t.g?MEL:claro?"#fffaf0":TINTA;c.stroke(t.p)}c.restore()}

/* ---------- texto ---------- */
// Escreve no espaço dado, diminuindo a letra até caber. fim: letra das últimas palavras. Devolve a altura.
function texto(c,t,{x=90,y=0,w=900,h=400,max=150,min=46,n=9,lh=1.02,f=serifa,fim,cor=TINTA,corFim,grifo,al="c",caixaAlta,mede,fundo,corFundo}){
  t=String(t||"").replace(/\s+/g," ").trim();if(!t)return 0;if(caixaAlta)t=t.toLocaleUpperCase("pt-BR");
  const ps=t.split(" ");if(ps.length>2&&ps.at(-1).length<4&&ps.at(-2).length<8)ps.push(ps.splice(-2).join(" "));const ult=ps.length-1,mk=(p,i)=>({t:p,g:(fim||corFim||grifo)&&i>=ult});
  let s=max,ls;const F=(g,z)=>(g&&fim||f)(z);
  const monta=()=>{ls=[];let l=[],q=0;c.font=f(s);const e=c.measureText(" ").width||s*.25;ps.map(mk).forEach(p=>{c.font=F(p.g,s);let a=c.measureText(p.t).width;const u=l.at(-1),v=!u?0:e*(p.g!==u.g&&grifo?1.35:1);if(u&&q+v+a>w){ls.push(l);l=[];q=0}const x0=l.length?q+v:0;l.push({...p,x:x0,l:a});q=x0+a});ls.push(l)};
  const largo=()=>ls.some(l=>l.at(-1).x+l.at(-1).l>w+1);
  for(;;s-=2){monta();if(s<=min||ls.length<=n&&ls.length*s*lh<=h&&!largo())break}
  const cabe=Math.max(1,Math.min(n,Math.floor(h/(s*lh)+.01)));
  if(ls.length>cabe){ls.length=cabe;ls.at(-1).at(-1).t+="…"}
  for(const l of ls)for(const p of l){c.font=F(p.g,s);if(p.x+(p.l=c.measureText(p.t).width)>w){let q=p.t.replace(/…$/,"");while(q.length>1&&p.x+c.measureText(q+"…").width>w)q=q.slice(0,-1);p.t=q+"…";p.l=c.measureText(p.t).width}}
  const H=ls.length*s*lh;if(mede)return H;
  c.textBaseline="alphabetic";c.textAlign="left";
  const pos=ls.map((l,i)=>{const lw=l.at(-1).x+l.at(-1).l;return{l,lw,x:x+(al==="c"?(w-lw)/2:al==="d"?w-lw:0),b:y+s*lh*(i+.5)+s*.33}});
  // fundo: cada linha com a sua caixa, como o texto dos próprios aplicativos
  if(fundo)for(const p of pos)caixa(c,p.x-s*.3,p.b-s*.93,p.lw+s*.6,s*lh+2,s*.2,corFundo);
  if(grifo)for(const p of pos){const g=p.l.filter(a=>a.g);if(g.length)risco(c,p.x+g[0].x-s*.09,p.b-s*.76,g.at(-1).x+g.at(-1).l-g[0].x+s*.18,s*.99,grifo)}
  for(const p of pos)for(const a of p.l){c.font=F(a.g,s);c.fillStyle=a.g&&corFim||cor;c.fillText(a.t,p.x+a.x,p.b)}
  return H}
function linha(c,t,x,y,f,z,cor,{al="left",w=900,g=0}={}){if(!t)return 0;c.save();c.font=f(z);while(c.measureText(t).width>w&&z>22)c.font=f(--z);if(c.measureText(t).width>w){while(t.length>1&&c.measureText(t+"…").width>w)t=t.slice(0,-1);t+="…"}const l=c.measureText(t).width;c.translate(x,y);c.rotate(g*Math.PI/180);c.textAlign=al;c.textBaseline="alphabetic";c.fillStyle=cor;c.fillText(t,0,0);c.restore();return l}
function etiqueta(c,t,x,y,g,fundo,cor=TINTA,z=38,{p,w=640,al="c"}={}){if(!t)return 0;c.font=lisa(z,600);while(c.measureText(t).width>w&&z>24)c.font=lisa(--z,600);let u=t;while(u.length>2&&c.measureText(u).width>w)u=u.slice(0,-1);if(u!==t)t=u.trim()+"…";const l=c.measureText(t).width+z*1.5+(p?z*.95:0),h=z*1.95;
  gira(c,al==="c"?x:x+l/2,y,g,()=>{c.save();sombra(c,18,6,"rgba(31,28,26,.2)");c.fillStyle=fundo;c.beginPath();c.roundRect(-l/2,-h/2,l,h,h*.28);c.fill();c.restore();if(p)pino(c,-l/2+z*1.05,z*.02,z*.52,CORAL,fundo);c.font=lisa(z,600);c.fillStyle=cor;c.textAlign="left";c.textBaseline="alphabetic";c.fillText(t,-l/2+z*.75+(p?z*.95:0),z*.35)});return l}
// A frase da pessoa sempre aparece: até 3 linhas. Sem y, só mede.
function frase(c,o,x,y,w,cor,{f=lisa,z=38,n=3,al="left",...r}={}){return o.frase?texto(c,o.frase,{x,y:y??0,w,h:n*z*1.28+2,max:z,min:26,n,lh:1.26,f,cor,al,mede:y==null,...r}):0}
const junta=o=>[o.data,o.lugar].filter(Boolean).join(", ");
// Bloco de título com as linhas de baixo, medido antes para encostar onde precisa.
function bloco(c,o,{y0,y1,lado,x=90,w=900,al="c",sub=caneta,zs=54,gs=-1.2,cor=CREME,...t}){const s=junta(o),fr=o.frase,hs=s?zs*1.55:0,hf=fr?texto(c,fr,{w,h:150,max:38,min:28,n:3,lh:1.3,f:lisa,mede:1})+26:0,ht=texto(c,o.titulo,{x,w,h:y1-y0-hs-hf,al,...t,mede:1}),H=ht+hs+hf,y=lado==="cima"?y0:lado==="meio"?(y0+y1-H)/2:y1-H;
  texto(c,o.titulo,{x,y,w,h:y1-y0-hs-hf,al,cor,...t});if(s)linha(c,s,al==="c"?x+w/2:x,y+ht+zs*1.24,sub,zs,cor,{al:al==="c"?"center":"left",w,g:gs});if(fr)texto(c,fr,{x,y:y+ht+hs+22,w,h:150,max:38,min:28,n:3,lh:1.3,f:lisa,cor,al});return{y,H}}

/* ---------- Stories: em pé, com folga em cima e embaixo para os botões do Instagram ---------- */
const stories=[
 {n:"Foto inteira",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);const l=calmo(o.fotos[0],W,H);veu(c,W,0,l==="cima"?1050:430,l==="cima"?.72:.45);if(l!=="cima")veu(c,W,H,H-1050,.8);logo(c,540,190,210,1);
  bloco(c,o,{y0:320,y1:l==="cima"?860:1640,lado:l,max:170,fim:italica,grifo:MEL,corFim:TINTA,...(l==="cima"?{}:{y0:1080})})}},
 {n:"Figurinha",d(c,o,W,H){desfoca(c,o.fotos[0],W,H);c.fillStyle="rgba(20,13,8,.34)";c.fillRect(0,0,W,H);
  gira(c,540,850,-2.5,()=>{caixa(c,-400,-540,800,1080,56,"#fff",1);foto(c,o.fotos[0],-378,-518,756,1036,38)});
  const h=texto(c,o.titulo,{w:820,x:130,h:250,max:92,min:44,n:3,lh:1.3,f:gorda,mede:1});texto(c,o.titulo,{x:130,y:1310,w:820,h:250,max:92,min:44,n:3,lh:1.3,f:gorda,fundo:1,corFundo:"#fff",cor:TINTA});
  let y=1310+h+66;if(o.data)etiqueta(c,o.data,o.lugar?330:540,y,-3,MEL,TINTA,36,{w:400});if(o.lugar)etiqueta(c,o.lugar,o.data?745:540,y+14,3,"#fff",TINTA,36,{p:1,w:360});frase(c,o,140,y+(junta(o)?62:-30),800,"#fff",{al:"c"});logo(c,540,180,190,1)}},
 {n:"Três cenas",d(c,o,W,H){c.fillStyle=BEGE;c.fillRect(0,0,W,H);[[0,0,1080,860],[0,1310,534,610],[546,1310,534,610]].forEach((q,i)=>{const[b,k]=pega(o,i);foto(c,b,...q,0,k)});
  bloco(c,o,{y0:882,y1:1236,lado:"meio",cor:TINTA,max:140,fim:italica,grifo:MEL,sub:lisa,zs:36,gs:0});logo(c,540,1252,150)}},
 {n:"Escrito à mão",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);const cima=calmo(o.fotos[0],W,H)==="cima";veu(c,W,cima?0:H,cima?980:H-980,.7);if(!cima)veu(c,W,0,420,.45);
  const t={x:100,w:880,h:380,max:158,min:64,n:3,lh:.98,f:caneta,cor:CREME},h=texto(c,o.titulo,{...t,mede:1}),y=cima?280:1500-h-(o.frase?90:0);gira(c,540,y+h/2,-3,()=>texto(c,o.titulo,{...t,x:-440,y:-h/2}));onda(c,290,y+h+34,500,MEL);
  if(o.data){c.font=caneta(56);const l=Math.min(c.measureText(o.data).width,800);linha(c,o.data,540,y+h+136,caneta,56,CREME,{al:"center",w:800,g:-2});volta(c,540,y+h+118,l/2+52,58,CREME,5)}
  let q=y+h+(o.data?226:92);if(o.lugar){linha(c,o.lugar,540,q,caneta,46,CREME,{al:"center",w:860,g:-1});q+=20}frase(c,o,120,q-(o.lugar?0:24),840,CREME,{f:caneta,z:42,al:"c"});logo(c,540,cima?H-330:190,190,1)}},
 {n:"Página do dia",d(c,o,W,H){c.fillStyle=MEL;c.fillRect(0,0,W,H);const[a,b]=o.dia||[];let y=240;
  if(a){linha(c,a,90,y+290,serifa,380,TINTA);c.font=serifa(380);const l=c.measureText(a).width;linha(c,b,90+l+34,y+176,italica,112,TINTA,{w:860-l});linha(c,o.ano,90+l+38,y+282,lisa,46,TINTA);y+=350}else if(o.data){linha(c,o.data,90,y+90,italica,104,TINTA);y+=150}
  const h=texto(c,o.titulo,{x:90,w:900,h:a||o.data?210:330,max:104,min:46,n:a||o.data?2:3,al:"left",mede:1});const hf=frase(c,o,0,null,900),f=1650-(o.lugar?66:0)-(hf?hf+12:0);foto(c,o.fotos[0],90,y,900,f-32-h-y,[450,450,28,28]);texto(c,o.titulo,{x:90,y:f+4-h,w:900,h:a||o.data?210:330,max:104,min:46,n:a||o.data?2:3,al:"left"});
  if(o.lugar)linha(c,o.lugar,90,f+56,lisa,40,TINTA);frase(c,o,90,f+(o.lugar?72:12),900,TINTA);logo(c,540,120,190)}}];

/* ---------- Post do Instagram: 4 por 5, com cara de capa de carrossel ---------- */
const post=[
 {n:"Revista",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);const cima=calmo(o.fotos[0],W,H,1)==="cima";veu(c,W,0,cima?760:300,cima?.7:.5);veu(c,W,H,H-(cima?300:820),cima?.55:.82);
  c.strokeStyle="rgba(255,250,240,.75)";c.lineWidth=3;c.strokeRect(44,44,W-88,H-88);logo(c,540,cima?H-138:84,190,1);bloco(c,o,{y0:cima?100:760,y1:cima?620:1256,lado:cima?"cima":"baixo",max:176,fim:italica,sub:lisa,zs:34,gs:0})}},
 {n:"Moldura",d(c,o,W,H){c.fillStyle=BEGE;c.fillRect(0,0,W,H);const t={x:110,w:860,h:230,max:112,min:46,n:2,f:italica},s=junta(o),h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,860,TINTA,{z:34,n:2}),b=h+(s?56:0)+(hf?hf+14:0);foto(c,o.fotos[0],110,110,860,1350-110-54-40-b-88,4);let y=1350-54-40-b-54;texto(c,o.titulo,{...t,y});y+=h;if(s)linha(c,s,540,y+46,lisa,34,MUDO,{al:"center",w:860});frase(c,o,110,y+(s?66:12),860,TINTA,{z:34,n:2,al:"c"});logo(c,540,H-76,150)}},
 {n:"Quatro fotos",d(c,o,W,H){c.fillStyle=CREME;c.fillRect(0,0,W,H);[[0,0,534,669],[546,0,534,669],[0,681,534,669],[546,681,534,669]].forEach((q,i)=>{const[b,k]=pega(o,i);foto(c,b,...q,0,k)});
  const s=junta(o),t={x:180,w:720,h:230,max:120,min:44,n:3,f:serifa,fim:italica},h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,740,TINTA,{z:32,n:2}),A=h+(s?56:0)+(hf?hf+10:0)+80;gira(c,540,675,-2,()=>{caixa(c,-430,-A/2,860,A,20,CREME,1);texto(c,o.titulo,{...t,x:-360,y:-A/2+38,grifo:MEL});if(s)linha(c,s,0,-A/2+38+h+44,lisa,32,MUDO,{al:"center",w:740});frase(c,o,-370,-A/2+38+h+(s?62:8),740,TINTA,{z:32,n:2,al:"c"})});veu(c,W,H,H-260,.6);logo(c,W-50,H-92,160,1,"d")}},
 {n:"Bilhete",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);const cima=calmo(o.fotos[0],W,H,1.1)==="cima",s=junta(o),t={w:560,h:230,max:88,min:42,n:4,lh:1,f:caneta,al:"left"},h=texto(c,o.titulo,{...t,mede:1}),hf=o.frase?texto(c,o.frase,{w:560,h:120,max:38,min:28,n:3,lh:1.25,f:caneta,mede:1})+16:0,A=h+hf+(s?64:0)+130;
  gira(c,cima?640:430,cima?130+A/2:H-110-A/2,cima?2.4:-2.6,()=>{caixa(c,-340,-A/2,680,A,6,"#fffdf6",1);c.save();c.strokeStyle="#efb3b8";c.lineWidth=3;c.beginPath();c.moveTo(-340,-A/2+62);c.lineTo(340,-A/2+62);c.stroke();c.restore();clipe(c,190,-A/2-62);texto(c,o.titulo,{...t,x:-280,y:-A/2+84,cor:TINTA});if(hf)texto(c,o.frase,{x:-280,y:-A/2+96+h,w:560,h:120,max:38,min:28,n:3,lh:1.25,f:caneta,al:"left",cor:TINTA});if(s)linha(c,s,-280,A/2-34,caneta,40,CORAL,{w:560})});logo(c,cima?540:W-70,cima?H-110:64,170,1,cima?"c":"d")}},
 {n:"Etiquetas",d(c,o,W,H){c.fillStyle=ROSA;c.fillRect(0,0,W,H);const t={x:70,w:940,h:330,max:168,min:58,n:3,lh:.96,f:gorda,al:"left"},h=texto(c,o.titulo,{...t,mede:1});texto(c,o.titulo,{...t,y:80});const hf=frase(c,o,70,80+h+16,o.data?900:940,TINTA,{z:36}),y=80+h+44+(hf?hf+14:0);foto(c,o.fotos[0],70,y,940,H-70-y,44);
  let e=y+4;if(o.data)etiqueta(c,o.data,760,e,3,MEL,TINTA,38,{w:420});if(o.lugar)etiqueta(c,o.lugar,96,H-140,-3,"#fff",TINTA,38,{p:1,al:"left"});logo(c,W-104,H-128,160,1,"d")}}];

/* ---------- WhatsApp: quadrado, com cara de conversa ---------- */
function papelParede(c,W,H,cor,tr){c.fillStyle=cor;c.fillRect(0,0,W,H);c.save();c.globalAlpha=.5;for(let i=0;i<7;i++)for(let j=0;j<7;j++){const x=60+i*165+(j%2)*80,y=60+j*165;[()=>coracao(c,x,y,17,tr),()=>brilho(c,x,y,24,tr),()=>volta(c,x,y,17,15,tr,4),()=>onda(c,x-28,y,56,tr,4)][(i+j*3)%4]()}c.restore()}
const whats=[
 {n:"Conversa",d(c,o,W,H){papelParede(c,W,H,"#efe7da","#dccfb9");if(o.data){c.font=lisa(30,600);etiqueta(c,o.data,540,68,0,"#fff",MUDO,30,{w:560})}
  const top=o.data?122:70,t={w:620,h:180,max:66,min:38,n:3,lh:1.14,f:lisa,al:"left"},h=texto(c,o.titulo,{...t,mede:1}),s=o.lugar,hf=frase(c,o,0,null,600,MUDO,{z:34}),A=h+(s?54:0)+(hf?hf+8:0)+(hf&&!s?20:0)+56,fh=H-top-A-20-64;
  caixa(c,70,top,780,fh,[12,44,44,44],"#fff",1);foto(c,o.fotos[0],84,top+14,752,fh-28,[6,34,34,34]);coracao(c,810,top+fh-2,38,CORAL,1);
  const y=top+fh+26;caixa(c,310,y,700,A,[44,12,44,44],"#dff3cf",1);texto(c,o.titulo,{...t,x:350,y:y+26});frase(c,o,350,y+h+34,600,MUDO,{z:34});if(s)linha(c,s,350,y+A-34,lisa,36,MUDO,{w:500});
  c.save();c.strokeStyle="#4f9bd8";c.lineWidth=5;c.lineCap=c.lineJoin="round";for(const d of [0,15]){c.beginPath();c.moveTo(938+d,y+A-32);c.lineTo(948+d,y+A-22);c.lineTo(966+d,y+A-46);c.stroke()}c.restore();logo(c,70,H-86,150,0,"e")}},
 {n:"Adesivo",d(c,o,W,H){c.fillStyle=AZUL;c.fillRect(0,0,W,H);c.fillStyle="#dde5ff";for(let i=0;i<8;i++)for(let j=0;j<8;j++)if((i+j)%2)c.fillRect(i*135,j*135,135,135);
  gira(c,540,400,2,()=>{caixa(c,-390,-360,780,720,96,"#fff",1);foto(c,o.fotos[0],-358,-328,716,656,70)});coracao(c,190,190,58,CORAL,1);c.save();sombra(c,14,5);brilho(c,900,170,82,"#fff");c.restore();brilho(c,900,170,56,MEL);
  const s=junta(o),t={x:120,w:840,h:210,max:104,min:42,n:3,lh:1.24,f:gorda},h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,860,TINTA,{z:34,n:2}),y=925-h-(s?20:-20)-(hf?hf+8:0);texto(c,o.titulo,{...t,y,fundo:1,corFundo:MEL});if(s)etiqueta(c,s,540,y+h+50,-1.5,"#fff",TINTA,34,{w:760});frase(c,o,110,y+h+(s?92:14),860,TINTA,{z:34,n:2,al:"c"});logo(c,540,H-66,150)}},
 {n:"Aviso na tela",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);veu(c,W,0,420,.5);veu(c,W,H,H-520,.55);const[a,b]=o.dia||[];if(a){linha(c,`${a} de ${b}`,540,128,italica,80,CREME,{al:"center"});linha(c,o.ano,540,178,lisa,34,CREME,{al:"center"})}else linha(c,o.data,540,128,italica,76,CREME,{al:"center"});
  const s=o.lugar,t={w:690,h:160,max:58,min:36,n:3,lh:1.12,f:z=>lisa(z,600),al:"left"},h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,690,MUDO,{z:34}),A=Math.max(158,h+(s?52:0)+(hf?hf+8:0)+104),y=H-70-A;caixa(c,60,y,960,A,48,"rgba(255,252,246,.94)",1);caixa(c,92,y+A/2-55,110,110,28,MEL);logo(c,147,y+A/2-13,92);
  linha(c,o.nome||"Listinha",236,y+58,lisa,30,MUDO,{w:640});texto(c,o.titulo,{...t,x:236,y:y+72});frase(c,o,236,y+h+80,690,MUDO,{z:34});if(s)linha(c,s,236,y+h+(hf?hf+8:0)+108,lisa,34,MUDO,{w:690});if(!junta(o))logo(c,540,70,190,1)}},
 {n:"Cartão-postal",d(c,o,W,H){c.fillStyle=MENTA;c.fillRect(0,0,W,H);gira(c,540,540,-1.6,()=>{caixa(c,-480,-460,960,920,10,"#fffdf6",1);foto(c,o.fotos[0],-450,-430,900,520,4);
   const t={x:-430,w:500,h:o.frase?165:210,max:86,min:36,n:4,lh:1,f:caneta,al:"left"},h=texto(c,o.titulo,{...t,mede:1});texto(c,o.titulo,{...t,y:124});if(o.frase)frase(c,o,-430,124+h+10,500,CORAL,{f:caneta,z:36});else if(o.data)linha(c,o.data,-430,124+h+58,caneta,40,CORAL,{w:500});
   c.save();c.strokeStyle="#d9cfbd";c.lineWidth=3;c.beginPath();c.moveTo(106,130);c.lineTo(106,420);for(const y of [330,384,438]){c.moveTo(146,y);c.lineTo(440,y)}c.stroke();c.restore();if(o.lugar)linha(c,o.lugar,148,318,caneta,38,TINTA,{w:290});if(o.frase&&o.data)linha(c,o.data,148,372,caneta,34,TINTA,{w:290});
   // selo
   c.save();sombra(c,8,3,"rgba(31,28,26,.25)");c.fillStyle="#fff";c.fillRect(300,118,140,166);c.restore();c.fillStyle="#fffdf6";for(let i=0;i<=7;i++)for(const x of [300,440]){c.beginPath();c.arc(x,118+i*23.7,6,0,7);c.fill()}for(let i=0;i<=6;i++)for(const y of [118,284]){c.beginPath();c.arc(300+i*23.3,y,6,0,7);c.fill()}caixa(c,314,132,112,138,2,MEL);logo(c,370,186,92);
   c.strokeStyle="rgba(31,28,26,.45)";c.lineWidth=3;for(const r of [50,38]){c.beginPath();c.arc(262,190,r,0,7);c.stroke()}for(let i=0;i<4;i++)onda(c,150,164+i*17,86,"rgba(31,28,26,.35)",3)})}},
 {n:"Riscado da lista",d(c,o,W,H){desfoca(c,o.fotos[0],W,H);caixa(c,80,80,920,920,56,"#fffdf6",1);foto(c,o.fotos[0],80,80,920,560,[56,56,0,0]);
  const s=junta(o),t={x:236,w:700,h:o.frase?120:170,max:82,min:42,n:2,lh:1.06,f:serifa,fim:italica,grifo:MEL,al:"left"},h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,700,TINTA,{z:32,n:2}),tot=h+(s?56:0)+(hf?hf+10:0),y=640+(270-tot)/2+8;
  caixa(c,126,y+h/2-37,74,74,20,TINTA);c.save();c.strokeStyle=MEL;c.lineWidth=10;c.lineCap=c.lineJoin="round";c.beginPath();c.moveTo(146,y+h/2+1);c.lineTo(159,y+h/2+15);c.lineTo(182,y+h/2-15);c.stroke();c.restore();
  texto(c,o.titulo,{...t,y});if(s)linha(c,s,236,y+h+46,lisa,34,MUDO,{w:700});frase(c,o,236,y+h+(s?62:10),700,TINTA,{z:32,n:2});logo(c,540,924,160)}}];

/* ---------- TikTok: em pé, longe dos botões da direita e da legenda embaixo; o meio aparece na grade do perfil ---------- */
const tiktok=[
 {n:"Legenda",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);veu(c,W,0,420,.55);const cima=calmo(o.fotos[0],W,H)==="cima",t={x:110,w:780,h:380,max:104,min:50,n:4,lh:1.28,f:z=>lisa(z,600),fundo:1,corFundo:"#fff",cor:"#111"},s=junta(o),h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,740,"#fff",{lh:1.36}),y=cima?290:1450-h-(s?90:0)-(hf?hf+16:0);texto(c,o.titulo,{...t,y});
  if(s)texto(c,s,{x:110,y:y+h+26,w:780,h:66,max:46,min:28,n:1,lh:1.35,f:z=>lisa(z,600),fundo:1,corFundo:"#111",cor:"#fff"});frase(c,o,130,y+h+(s?104:24),740,"#fff",{al:"c",lh:1.36,fundo:1,corFundo:"#111"});logo(c,500,170,180,1)}},
 {n:"Letra gigante",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);const cima=calmo(o.fotos[0],W,H)==="cima";veu(c,W,cima?0:H,cima?1150:H-1250,.86);if(!cima)veu(c,W,0,420,.55);const s=junta(o),t={x:64,w:870,h:500,max:240,min:80,n:4,lh:1.13,f:alta,caixaAlta:1,cor:"#fff",corFim:MEL,al:"left"},h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,850),y=cima?270:1500-h-(s?80:0)-(hf?hf+10:0);
  texto(c,o.titulo,{...t,y});if(s)linha(c,s,68,y+h+66,italica,66,"#fff",{w:850});frase(c,o,68,y+h+(s?92:14),850,"#fff");logo(c,68,cima?H-560:180,190,1,"e")}},
 {n:"Tela dividida",d(c,o,W,H){[0,1].forEach(i=>{const[b,k]=pega(o,i);foto(c,b,0,i*966,W,954,0,k)});veu(c,W,0,420,.5);c.fillStyle="#fff";c.fillRect(0,954,W,12);const s=junta(o),t={x:120,w:780,h:300,max:124,min:52,n:3,lh:1.24,f:gorda,fundo:1,corFundo:MEL},h=texto(c,o.titulo,{...t,mede:1});gira(c,510,960,-2.5,()=>{texto(c,o.titulo,{...t,x:-390,y:-h/2});if(s)etiqueta(c,s,0,h/2+52,0,"#fff",TINTA,36,{w:700});frase(c,o,-370,h/2+(s?104:20),740,TINTA,{al:"c",lh:1.4,fundo:1,corFundo:"#fff",z:34})});logo(c,510,170,180,1)}},
 {n:"Gravando",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);c.fillStyle="rgba(20,13,8,.16)";c.fillRect(0,0,W,H);veu(c,W,H,H-1100,.75);veu(c,W,0,420,.5);c.save();c.strokeStyle="#fff";c.lineWidth=7;c.lineCap="round";for(const[x,y,a,b]of [[84,200,1,1],[900,200,-1,1],[84,1490,1,-1],[900,1490,-1,-1]]){c.beginPath();c.moveTo(x+a*90,y);c.lineTo(x,y);c.lineTo(x,y+b*90);c.stroke()}c.restore();
  c.fillStyle="#ff4b3e";c.beginPath();c.arc(146,266,17,0,7);c.fill();linha(c,"REC",180,282,z=>lisa(z,600),46,"#fff");logo(c,850,236,170,1,"d");
  const s=junta(o),t={x:130,w:730,h:430,max:150,min:58,n:4,lh:1,f:serifa,fim:italica,cor:"#fff",al:"left"},h=texto(c,o.titulo,{...t,mede:1}),hf=frase(c,o,0,null,730),y=1450-h-(s?74:0)-(hf?hf+10:0);texto(c,o.titulo,{...t,y});if(s)linha(c,s,132,y+h+58,z=>lisa(z,600),42,MEL,{w:720});frase(c,o,132,y+h+(s?78:10),730,"#fff")}},
 {n:"Busca",d(c,o,W,H){foto(c,o.fotos[0],0,0,W,H);const cima=calmo(o.fotos[0],W,H)==="cima";veu(c,W,cima?0:H,cima?760:H-1060,.5);veu(c,W,0,420,.5);const s=[o.data,o.lugar].filter(Boolean),hf=frase(c,o,0,null,670),t={w:640,h:210,max:72,min:42,n:3,lh:1.14,f:z=>lisa(z,600),al:"left"},h=texto(c,o.titulo,{...t,mede:1}),A=h+68+s.length*76+(hf?hf+34:0),y=cima?290:1450-A;caixa(c,70,y,860,A,46,"rgba(255,253,248,.97)",1);
  c.save();c.strokeStyle="#8b8680";c.lineWidth=7;c.lineCap="round";const m=y+34+h/2;c.beginPath();c.arc(134,m-5,19,0,7);c.moveTo(148,m+10);c.lineTo(163,m+25);c.stroke();c.restore();texto(c,o.titulo,{...t,x:200,y:y+34});
  s.forEach((q,i)=>{const b=y+h+68+i*76;c.fillStyle="#e9e3d8";c.fillRect(110,b-6,780,2);linha(c,q,200,b+46,lisa,38,MUDO,{w:670});if(q===o.lugar)pino(c,137,b+32,17,"#b7b0a5","#fffdf8");else{c.strokeStyle="#b7b0a5";c.lineWidth=5;c.beginPath();c.roundRect(120,b+17,34,32,6);c.moveTo(120,b+29);c.lineTo(154,b+29);c.stroke()}});if(hf){const b=y+h+68+s.length*76;c.fillStyle="#e9e3d8";c.fillRect(110,b-6,780,2);coracao(c,137,b+34,14,"#b7b0a5");frase(c,o,200,b+10,670,MUDO)};logo(c,500,170,180,1)}}];

const TODAS={stories,tiktok,post,whats};
// Sem foto: um degradê da marca no lugar, para todo desenho continuar de pé.
let vazia;function semFoto(){if(vazia)return vazia;const v=document.createElement("canvas");v.width=720;v.height=960;const c=v.getContext("2d"),g=c.createLinearGradient(0,0,500,960);g.addColorStop(0,"#ffcf7a");g.addColorStop(.55,"#f39a78");g.addColorStop(1,"#c9607a");c.fillStyle=g;c.fillRect(0,0,720,960);return vazia=v}
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
function desenha(cv,lugar,i,o,H,larg=1080){K=larg/1080;cv.width=larg;cv.height=Math.round(H*K);const c=cv.getContext("2d");c.scale(K,K);const m=/^(\d{4})-(\d\d)-(\d\d)/.exec(o.data&&o.iso||"");
  TODAS[lugar][i].d(c,{...o,fotos:o.fotos.length?o.fotos:[semFoto()],dia:m&&[String(+m[3]),MESES[m[2]-1]],ano:m?.[1]||""},1080,H)}
return{letras,desenha,nomes:l=>TODAS[l].map(x=>x.n)}})();
