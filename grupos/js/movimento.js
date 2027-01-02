"use strict";
/* Movimentos: mola, foto que viaja, folhas, troca de aba, abrir e fechar o caderninho.
   Só fica parado para quem desliga o movimento em Meu perfil. */
const mola=(()=>{const p=[];for(let i=0;i<=40;i++){const t=i/40;p.push((1-Math.exp(-6.2*t)*Math.cos(9.2*t)).toFixed(3))}p[40]=1;return `linear(${p.join()})`})();
const MACIO="cubic-bezier(.22,.9,.24,1)",PASSO="cubic-bezier(.62,.02,.2,1)";
const espera=ms=>new Promise(r=>setTimeout(r,ms));
// Anima e devolve uma promessa que sempre termina, mesmo se o elemento sair da tela no meio.
function A(e,kf,o={}){
  if(!e||reduced())return Promise.resolve();
  o={duration:500,easing:MACIO,fill:"both",...o};let a;
  try{a=e.animate(kf,o)}catch(_){a=e.animate(kf,{...o,easing:MACIO})}
  o.guarda?.push(a);
  return Promise.race([a.finished.catch(()=>{}),espera(o.duration+(o.delay||0)+120)]).then(()=>{if(!o.fica)a.cancel()});
}
const TR=(x,y,s=1)=>`translate(${x}px,${y}px) scale(${s})`;
const R=e=>{const a=e.getBoundingClientRect(),b=$("#app").getBoundingClientRect();return {x:a.left-b.left,y:a.top-b.top,w:a.width,h:a.height}};
const naTela=e=>{if(!e?.isConnected||e.closest("[hidden]"))return false;const r=e.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth};
const curva=(x1,y1,x2,y2)=>{const f=(a,b,t)=>3*a*t*(1-t)**2+3*b*t*t*(1-t)+t**3;return x=>{let a=0,b=1;for(let i=0;i<20;i++){const t=(a+b)/2;if(f(x1,x2,t)<x)a=t;else b=t}return f(y1,y2,(a+b)/2)}};
const SUAVE=curva(.4,0,.2,1);
// A melhor versão já carregada da foto que está dentro de um lugar.
const fotoEm=e=>{const l=e.matches("img")?[e]:[...e.querySelectorAll("img")];return l.filter(i=>i.complete&&i.naturalWidth&&i.style.display!=="none").at(-1)||l[0]};
/* Uma foto que viaja de um lugar para outro, com o enquadramento de cada um.
   Só anda por transform, que o celular move sem refazer a página a cada quadro. A caixa
   estica e a foto dentro dela desfaz o esticado, então nada aparece deformado.
   A foto que viaja só some depois que a de chegada está pronta para aparecer.
   Devolve null quando não dá para viajar. */
let voo=null;
function voar(de,para,dur){
  const i=fotoEm(de),j=fotoEm(para);if(reduced()||!i?.naturalWidth)return null;
  const cx=e=>{const r=e.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height}};
  const cantos=e=>e.closest(".card,.gcard")?[8,8,0,0]:e.closest(".menor")?[8,0,0,8]:Array(4).fill(parseFloat(getComputedStyle(e).borderTopLeftRadius)||0);
  const corte=e=>{const p=(e?getComputedStyle(e).objectPosition:"50% 50%").split(" ").map(v=>parseFloat(v)/100);return [p[0],p[1]??.5,+(e?.style.transform.match(/scale\(([\d.]+)\)/)?.[1]||1)]};
  // Fechar no meio da abertura continua de onde a foto está.
  const r0=voo?.caixa()||cx(de),r1=cx(para);voo?.fim();
  const c0=corte(i),c1=corte(j),b0=cantos(de),b1=cantos(para),a=i.naturalWidth/i.naturalHeight,b=r0.w>r1.w?r0:r1,mix=(p,q,k)=>p+(q-p)*k;
  const gw=Math.max(b.w,b.h*a),gh=gw/a,v=document.createElement("div"),g=document.createElement("img");
  v.className="vfoto viaja";v.setAttribute("aria-hidden","true");v.style.cssText=`left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px;visibility:hidden`;
  g.alt="";g.decoding="sync";g.src=i.currentSrc||i.src;g.style.cssText=`width:${gw}px;height:${gh}px`;v.append(g);document.body.append(v);
  const caixa=[],foto=[],canto=[],N=36;
  for(let n=0;n<=N;n++){
    const k=n===N?1:SUAVE(n/N),x=mix(r0.x,r1.x,k),y=mix(r0.y,r1.y,k),w=mix(r0.w,r1.w,k),h=mix(r0.h,r1.h,k),sx=w/b.w,sy=h/b.h,[px,py,z]=c0.map((q,m)=>mix(q,c1[m],k)),fw=Math.max(w,h*a),fh=fw/a;
    caixa.push({transform:`translate(${x-b.x}px,${y-b.y}px) scale(${sx},${sy})`});
    foto.push({transform:`translate(${(px*w+((w-fw)*px-px*w)*z)/sx}px,${(py*h+((h-fh)*py-py*h)*z)/sy}px) scale(${fw*z/gw/sx},${fh*z/gh/sy})`});
    const q=b0.map((r,m)=>mix(r,b1[m],k));canto.push({borderRadius:q.map(r=>r/sx+"px").join(" ")+" / "+q.map(r=>r/sy+"px").join(" ")});
  }
  /* Quando uma ponta da viagem é um cartão, ele viaja junto, preso embaixo da foto: só a
     parte do título e da data, recortada. A sombra em volta da foto e o "7 fotos" vão por
     cima dela, numa moldura sem fundo. Assim não há quadro branco vazio em momento nenhum,
     e tudo chega (ou sai) no mesmo passo da foto, sem nada para aparecer depois do pouso. */
  const cartaoDe=e=>e.closest(".card,.gcard"),cd=cartaoDe(de),cp=cartaoDe(para),preso=[];let mold=null;
  const prende=(c,capa,chega)=>{
    const q=cx(c),f=cx(capa),dx=f.x-q.x,dy=f.y+f.h-q.y,dt=f.y-q.y,kf=[],km=[],s=getComputedStyle(c),n0=capa.querySelector(".cnt");
    c.style.transformOrigin="0 0";c.style.transition="none";c.style.zIndex=3;c.style.clipPath=`inset(${dy}px -40px -40px)`;if(s.position==="static")c.style.position="relative";
    mold=document.createElement("div");mold.className="vmold";mold.setAttribute("aria-hidden","true");
    mold.style.cssText=`width:${q.w}px;height:${dy}px;border:${s.borderTopWidth} solid ${s.borderTopColor};border-bottom:${getComputedStyle(capa).borderBottom};border-radius:${s.borderTopLeftRadius} ${s.borderTopRightRadius} 0 0;box-shadow:${s.boxShadow};clip-path:inset(-10px -40px 0);font-family:${s.fontFamily.replace(/"/g,"'")}`;
    if(n0)mold.append(n0.cloneNode(true));document.body.append(mold);
    for(let n=0;n<=N;n++){
      const u=n/N,k=n===N?1:SUAVE(u),w=mix(r0.w,r1.w,k),e=w/f.w,x=mix(r0.x,r1.x,k),y=mix(r0.y+r0.h,r1.y+r1.h,k),o=chega?(u-.45)/.45:1-u/.3;
      kf.push({transform:`translate(${x-dx*e-q.x}px,${y-dy*e-q.y}px) scale(${e})`,opacity:Math.max(0,Math.min(1,o))});
      const ey=mix(r0.h,r1.h,k)/f.h;km.push({transform:`translate(${x-dx*e}px,${mix(r0.y,r1.y,k)-dt*ey}px) scale(${e},${ey})`,opacity:kf[n].opacity});
    }
    A(mold,km,{duration:dur,easing:"linear",fica:1});
    A(c,kf,{duration:dur,easing:"linear",fica:1,guarda:preso});
  };
  const solta=c=>{if(c)for(const k of ["visibility","transformOrigin","transition","zIndex","clipPath","position"])c.style[k]=""};
  const eu=voo={caixa:()=>cx(v),fim(){if(voo===eu)voo=null;v.remove();mold?.remove();preso.forEach(x=>x.cancel());solta(cd);solta(cp);de.style.visibility=para.style.visibility=""}};
  (cp||para).style.visibility="hidden";const t={duration:dur,easing:"linear",fica:1},pronta=(f,ms)=>Promise.race([f?.decode?.().catch(()=>{}),espera(ms)]);
  return eu.chegou=(async()=>{
    await pronta(g,80);if(voo!==eu)return;
    const anda=[A(v,caixa,t),A(g,foto,t),A(v,canto,t)];v.style.visibility="";de.style.visibility="hidden";
    if(cd)prende(cd,de,false);
    if(cp){para.style.visibility="hidden";cp.style.visibility="";prende(cp,para,true)}
    await Promise.all(anda);if(voo!==eu)return;
    /* Cartão: a foto dele aparece por baixo da que voa (a mesma imagem, no mesmo lugar)
       e a que voa sai sem se ver a troca. Página: a foto se mistura. */
    if(cp){preso.forEach(x=>x.cancel());solta(cp);para.style.visibility="";await espera(40);if(voo===eu)eu.fim();return}
    await pronta(j,300);if(voo!==eu)return;
    para.style.visibility="";
    await A(v,[{opacity:1},{opacity:0}],{duration:140,easing:"linear",fica:1});if(voo===eu)eu.fim();
  })();
}
function nib(g){
  if(!g||reduced())return;const n=document.createElement("i");n.className="nib";g.append(n);
  A(n,[{left:"0%",opacity:1,transform:"translate(-50%,-50%) rotate(14deg)"},{opacity:1,offset:.86},{left:"100%",opacity:0,transform:"translate(-50%,-50%) rotate(6deg)"}],{duration:500,easing:"cubic-bezier(.5,.1,.3,1)"}).then(()=>n.remove());
}
const marcaTexto=b=>A(b,[{backgroundSize:"0% 100%"},{backgroundSize:"100% 100%"}],{duration:420,easing:"cubic-bezier(.5,.1,.3,1)"});
const treme=e=>A(e,[0,-7,6,-4,0].map(a=>({transform:`translateX(${a}px)`})),{duration:340});
/* Anima todos os que aparecem na tela (no iPad em pé cabem muitos), até 24; os de
   baixo, fora da tela, já ficam no lugar. */
const desdobra=(es,ini=0,passo=42,dur=560)=>[...es].filter((e,i)=>i<24&&e.getBoundingClientRect().top<innerHeight+20).forEach((e,i)=>A(e,[{opacity:0,transform:"translateY(26px)"},{opacity:1,offset:.5},{opacity:1,transform:"none"}],{duration:dur,delay:ini+i*passo}));

/* Escreve numa tela só quando mudou, sem perder a rolagem nem repetir animação. */
function poe(el,html){
  if(el._h===html)return false;const y=el.scrollTop,x=el.querySelector(".chips")?.scrollLeft||0;
  el._h=html;el.innerHTML=html;hidrata(el);el.scrollTop=y;const c=el.querySelector(".chips");if(c)c.scrollLeft=x;return true;
}

/* ---------- folhas ---------- */
// Quem sai é um retrato da tela: a de verdade já foi embora, então nada nela responde nem repete id.
function retrato(ov){
  const c=ov.cloneNode(true),a=ov.querySelectorAll("*"),b=c.querySelectorAll("*");
  document.body.append(c);a.forEach((e,i)=>{if(e.scrollTop)b[i].scrollTop=e.scrollTop;if(e.tagName==="CANVAS"&&e.width)b[i].getContext("2d").drawImage(e,0,0)});
  for(const e of [c,...b]){e.removeAttribute("id");e.removeAttribute("role");e.removeAttribute("for");for(const k of Object.keys(e.dataset))delete e.dataset[k]}
  c.inert=true;c.setAttribute("aria-hidden","true");c.classList.add("indo");c.style.animation="none";return c;
}
// O último lugar tocado: é dali que as folhas crescem e é para lá que elas voltam.
let toque=null;
document.addEventListener("click",e=>{const el=e.target.closest?.("button,label.btn,[role=button]");toque=el&&!el.closest(".tabs")?{el,r:el.getBoundingClientRect(),t:performance.now()}:null},true);
function deOnde(){
  if(!toque||performance.now()-toque.t>900||!toque.r.width)return null;const {x,y,width,height}=toque.r;
  // Os botões do topo (da listinha e do início) abrem a folha de baixo para cima, e ela sai por onde entrou.
  const baixo=!!toque.el.closest(".topo,.htop");
  return {x,y,width,height,baixo,el:baixo||toque.el.closest(".ov")?null:toque.el};
}
function tiraFolha(ov,volta){
  if(reduced()){ov.remove();corDaFaixa();return}
  const y=new DOMMatrix(getComputedStyle(ov.querySelector(".sheet")).transform).m42,c=retrato(ov),s=c.querySelector(".sheet");
  ov.remove();corDaFaixa();s.style.transform="";
  // Sem ter sido puxada, a folha encolhe de volta para o botão de onde saiu.
  if(y<4&&naTela(volta)){const f=s.getBoundingClientRect(),n=volta.getBoundingClientRect();
    A(c.querySelector(".sb"),[{opacity:1},{opacity:0}],{duration:170,fica:1});
    A(s,[{transform:"none",opacity:1},{opacity:1,offset:.6},{transform:`translate(${n.x+n.width/2-f.x-f.width/2}px,${n.y+n.height/2-f.y-f.height/2}px) scale(${n.width/f.width},${n.height/f.height})`,opacity:0}],{duration:340,easing:"cubic-bezier(.5,.05,.3,1)",fica:1}).then(()=>{c.remove();A(volta,[{transform:"scale(1.05)"},{transform:"none"}],{duration:380,easing:mola})});return}
  A(s,[{transform:`translateY(${Math.max(0,y)}px)`},{transform:"translateY(105%)"}],{duration:280,easing:"cubic-bezier(.5,0,.6,1)",fica:1}).then(()=>c.remove());
}
function tiraTela(ov){
  if(reduced()){ov.remove();return}
  const c=retrato(ov);ov.remove();A(c,[{opacity:1},{opacity:0}],{duration:260,fica:1}).then(()=>c.remove());
}
/* A memória some ela mesma, sem retrato: copiar a tela fazia as fotos serem montadas de
   novo, e elas piscavam. Perde só o que outra tela poderia encontrar por engano. */
function saiSuave(ov){
  if(reduced()){ov.remove();return}
  ov.inert=true;ov.setAttribute("aria-hidden","true");ov.classList.add("indo");delete ov.dataset.col;
  for(const e of [ov,...ov.querySelectorAll("*")]){for(const n of ["id","role","for","data-mem"])e.removeAttribute(n)}
  const o=getComputedStyle(ov).opacity;ov.style.animation="none";A(ov,[{opacity:o},{opacity:0}],{duration:300,easing:"cubic-bezier(.4,0,.2,1)",fica:1}).then(()=>ov.remove());
}
// A página sobe de leve e as partes chegam em ordem.
const entraPagina=ov=>{A(ov.querySelector(".pg"),[{transform:"translateY(46px) scale(.97)"},{transform:"none"}],{duration:460});desdobra(ov.querySelectorAll(".pg>*"),60)};
// Escolher uma opção, tocar num botão da barra ou num coração: tudo responde ao dedo.
document.addEventListener("click",e=>{
  const b=e.target.closest?.(".seg button,.catgrid button,.hearts button,.cores button,.chip,.fts button,.pick button");
  if(b)A(b.isConnected?b:null,[{transform:"scale(.88)"},{transform:"none"}],{duration:520,easing:mola});
});
// Sem isto o iPhone não mostra o botão afundando quando o dedo encosta.
document.addEventListener("touchstart",()=>{},{passive:true});
// No computador o grifo passa pela ideia com o mouse. No celular, passa quando o dedo toca nela.
document.addEventListener("click",e=>{const g=e.target.closest?.(".it:not(.done) .itb")?.querySelector(".gr");
  if(g){nib(g);A(g,[{backgroundSize:"0% 100%"},{backgroundSize:"100% 100%",offset:.3},{backgroundSize:"100% 100%",offset:.8},{backgroundSize:"0% 100%"}],{duration:1300})}},true);
// Puxar a folha para baixo fecha.
function puxa(ov,close){
  const s=ov.querySelector(".sheet"),c=ov.querySelector(".shd");let y0=null,d=0;
  c.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;y0=e.clientY;d=0;c.setPointerCapture(e.pointerId)});
  c.addEventListener("pointermove",e=>{if(y0===null)return;d=Math.max(0,e.clientY-y0);s.style.transition="none";s.style.transform=d?`translateY(${d}px)`:""});
  const fim=()=>{if(y0===null)return;y0=null;if(d>90)close();if(ov.isConnected){s.style.transition="transform .3s "+MACIO;s.style.transform=""}};
  c.addEventListener("pointerup",fim);c.addEventListener("pointercancel",fim);
}

/* ---------- dentro da listinha: cabeçalho, barra, abas e balões ---------- */
const ORDEM=["lista","mapa","mem","retro"],corpoDe=t=>$("#v-"+t);
function rolou(){
  const p=corpoDe(S.tab),y=p.scrollTop,t=$("#topo");
  const e=S.tab==="lista"?Math.max(0,Math.min(1,y/110)).toFixed(2):"0";if(t._e!==e){t._e=e;t.style.setProperty("--e",e);t.classList.toggle("enrolado",e>.3)}
  if(S.tab==="mem")sentido(p,y);
  t.style.transform=S.tab==="retro"||S.tab==="mem"&&!volta.on?`translateY(${-Math.min(y,140)}px)`:"";
  if(S.tab==="mem")reguaRola();
}
/* Em Memórias, o cabeçalho e a escolha de cima somem ao descer, como parte da página, e voltam assim que a pessoa sobe,
   em qualquer altura. Quem vai a um mês pela régua não mexe neles. y: última altura; vira: onde a rolagem mudou de lado. */
const volta={on:false,y:0,vira:0,anda:[]};
function sentido(p,y){
  const v=volta;y=Math.max(0,Math.min(y,p.scrollHeight-p.clientHeight)); // o elástico do iPhone não conta como rolagem
  if(y<=0&&!passaMes){mostraTopo(false,false);v.y=v.vira=0;return}
  if(mesAlvo!==null){v.y=v.vira=y;return}
  if((y>v.y)!==(v.y>v.vira))v.vira=v.y;
  v.y=y;if(y<v.vira-10)mostraTopo(true);else if(y>v.vira+10)mostraTopo(false);
}
function mostraTopo(on,anima=true){
  const v=volta;if(v.on===on)return;
  const p=corpoDe("mem"),t=$("#topo"),es=[t,p.querySelector(".fixo")].filter(Boolean),de=es.map(e=>e.getBoundingClientRect().top);
  v.anda.forEach(a=>a.cancel());v.anda=[];v.on=on;p.classList.toggle("volta",on);t.style.transform=on?"":`translateY(${-Math.min(p.scrollTop,140)}px)`;
  if(anima)es.forEach((e,i)=>{const d=de[i]-e.getBoundingClientRect().top,fim=getComputedStyle(e).transform;if(d)A(e,[{transform:`translateY(${d}px) ${fim==="none"?"":fim}`},{transform:fim}],{duration:on?480:460,easing:"cubic-bezier(.35,.05,.2,1)",guarda:v.anda})});
}
// Quem chega ao cabeçalho pelo teclado traz ele de volta para a tela.
$("#topo").addEventListener("focusin",()=>{if(S.tab==="retro"){corpoDe(S.tab).scrollTop=0;rolou()}else if(S.tab==="mem")mostraTopo(true)});
corpoDe("mem").addEventListener("focusin",e=>{if(e.target.closest(".modos")&&corpoDe("mem").scrollTop>0)mostraTopo(true)});
let ultimoY=0;
$("#livro").addEventListener("scroll",e=>{
  const p=e.target;if(!p.classList?.contains("corpo")||p.classList.contains("saindo")||$("#livro").classList.contains("fechando"))return;rolou();
  const y=p.scrollTop;if(Math.abs(y-ultimoY)<7)return;
  $("#abas").classList.toggle("curta",y>ultimoY&&y>24&&y+p.clientHeight<p.scrollHeight-20);ultimoY=y;
},{passive:true,capture:true});
/* O grifo desliza até a aba tocada com a mesma espessura o caminho todo, por trás do botão de mais.
   A ponta da frente sai primeiro e a de trás vem depois. Um toque no meio do caminho segue de onde ele está. */
const FRENTE=curva(.45,.05,.25,1),ATRAS=curva(.55,.02,.25,1),grifo={aba:null,a:0,b:0,quadro:0,espera:0};
function poeGrifo(a,b){grifo.a=a;grifo.b=b;const k=$("#abas .mk1").style;k.setProperty("--mx",a+"px");k.setProperty("--mw",Math.max(0,b-a)+"px")}
function marcaAba(anima){
  const s=$("#abas .tb[aria-current] span");if(!s||!s.offsetWidth)return;
  const t=s.parentNode.dataset.tab,a=s.parentNode.offsetLeft+s.offsetLeft-6,b=a+s.offsetWidth+12,g=grifo;clearTimeout(g.espera);
  const fixa=()=>{cancelAnimationFrame(g.quadro);g.quadro=0;g.aba=t;poeGrifo(a,b)};
  // renderAll passa aqui logo antes de vaiTab pedir o movimento: não pode pôr o grifo no lugar antes da hora.
  if(!anima){if(g.aba===null||t===g.aba&&!g.quadro)fixa();else if(t!==g.aba)g.espera=setTimeout(fixa,0);return}
  if(t===g.aba)return;
  if(reduced())return fixa();
  cancelAnimationFrame(g.quadro);g.aba=t;
  const a0=g.a,b0=g.b,dir=a+b>a0+b0,ida=Math.min(620,330+Math.abs(a+b-a0-b0)*.525),atraso=ida*.2;let ms=0,antes=0;
  // Se o celular engasgar, o grifo espera em vez de pular.
  const f=q=>{ms+=antes?Math.min(34,Math.max(0,q-antes)):0;antes=q;if(ms>=ida+atraso)return fixa();
    const x=FRENTE(ms/ida),y=ATRAS((ms-atraso)/ida);poeGrifo(a0+(a-a0)*(dir?y:x),b0+(b-b0)*(dir?x:y));g.quadro=requestAnimationFrame(f)};
  g.quadro=requestAnimationFrame(f);
  A($("#abas .tb[aria-current] .ic"),[{transform:"translateY(3px) scale(.78) rotate(-8deg)"},{transform:"none"}],{duration:680,delay:200,easing:mola,fill:"none"});
}
let fimAba=null;
async function vaiTab(t){
  baloes(false);
  if(t===S.tab){corpoDe(t).scrollTo({top:0,behavior:reduced()?"auto":"smooth"});return}
  fimAba?.();const de=S.tab,o=corpoDe(de),n=corpoDe(t),s=ORDEM.indexOf(t)>ORDEM.indexOf(de)?1:-1;
  S.tab=t;if(t==="mapa")Mapa.fecha();$("#abas").classList.remove("curta");renderAll();ultimoY=n.scrollTop;rolou();marcaAba(true);
  if(reduced()||!ready())return;
  const g=[],fim=fimAba=()=>{if(fimAba!==fim)return;fimAba=null;g.forEach(a=>a.cancel());o.classList.remove("saindo");o.style.zIndex=n.style.zIndex="";o.inert=false};
  o.classList.add("saindo");o.inert=true;
  if(t==="mapa"||de==="mapa"){
    // O mapa sobe por cima da aba, inteiro, numa camada só.
    const vai=t==="mapa",al=vai?n:o;al.style.zIndex=3;
    await A(al,[{transform:"translateY(100%)"},{transform:"none"}],{duration:vai?520:340,direction:vai?"normal":"reverse",easing:"cubic-bezier(.2,.75,.2,1)",fica:!vai,guarda:g});
  }else{
    if(t==="mem")desdobra(n.querySelectorAll(".card,.gcard"),0,16,340);
    await Promise.all([A(o,[{opacity:1,transform:"none"},{opacity:0,transform:`translateX(${-s*50}px)`}],{duration:200,fica:1,guarda:g}),A(n,[{opacity:0,transform:`translateX(${s*70}px)`},{opacity:1,transform:"none"}],{duration:320,guarda:g})]);
  }
  fim();
}
function baloes(v,foco){
  const l=$("#livro");if(v===l.classList.contains("aberto"))return;
  l.classList.toggle("aberto",v);l.classList.remove("escolhe");$("#duas").inert=true;const b=$("#btnMais"),g=$("#baloes");b.setAttribute("aria-expanded",String(v));b.setAttribute("aria-label",v?"Fechar":"Adicionar ideia ou memória");g.inert=!v;
  if(v){$("#abas").classList.remove("curta");const c=R(b),cx=c.x+c.w/2,cy=c.y+c.h/2;
    g.querySelectorAll("button").forEach((e,i)=>{const q=R(e);A(e,[{opacity:0,transform:TR(cx-q.x-q.w/2,cy-q.y-q.h/2,.2)},{opacity:1,offset:.25},{opacity:1,transform:"none"}],{duration:620,delay:i*55,easing:mola})});
    if(foco)g.querySelector("button").focus({preventScroll:true})}
  else if(foco)b.focus({preventScroll:true});
}
// Tocou em Ideia: Ideia e Memória dão lugar a Uma ideia e Uma lista de ideias, que saem de dentro do balão tocado.
function escolheIdeia(){
  const d=$("#duas"),o=R($("#fNew"));$("#livro").classList.add("escolhe");$("#baloes").inert=true;d.inert=false;
  d.querySelectorAll("button").forEach((e,i)=>{const q=R(e);A(e,[{opacity:0,transform:TR(o.x+o.w/2-q.x-q.w/2,o.y+o.h/2-q.y-q.h/2,.3)},{opacity:1,offset:.3},{opacity:1,transform:"none"}],{duration:520,delay:(1-i)*50,easing:mola})});
  $("#uma").focus({preventScroll:true});
}

/* ---------- a capa cresce e vira o cabeçalho; ao fechar, volta para o lugar ---------- */
let fimAbre=null;
/* Caixa da foto como ela aparece na tela, sem a inclinação: posição do centro,
   tamanho, borda, cantos e ângulo. */
function caixaFoto(e){
  const b=e.getBoundingClientRect(),c=getComputedStyle(e),m=new DOMMatrix(c.transform==="none"?undefined:c.transform);
  return {cx:b.left+b.width/2,cy:b.top+b.height/2,w:e.offsetWidth,h:e.offsetHeight,bd:parseFloat(c.borderTopWidth)||0,rd:parseFloat(c.borderTopLeftRadius)||0,ang:Math.atan2(m.b,m.a)*180/Math.PI};
}
/* De qualquer aba que não seja a lista, a página vai direto para a tela inicial:
   ela se afasta e some, e as listinhas chegam por baixo. */
async function fechaDireto(){
  fimAbre?.();const livro=$("#livro"),hub=$("#v-hub"),g=[],o={duration:380,easing:"cubic-bezier(.4,0,.2,1)",guarda:g,fica:1};
  const fim=fimAbre=()=>{if(fimAbre!==fim)return;fimAbre=null;g.forEach(a=>a.cancel());livro.inert=false;livro.classList.remove("fechando");livro.hidden=true;hub.classList.toggle("fora",!!S.g)};
  await Promise.all([A(livro,[{opacity:1,transform:"none"},{opacity:0,transform:"scale(.93)"}],o),A(hub,[{transform:"scale(1.05)"},{transform:"none"}],o)]);
  fim();
}
async function cresce(abre,c){
  fimAbre?.();
  /* Mesmo ritmo para abrir e fechar: sai e chega devagar, sem acelerar demais no meio. */
  const livro=$("#livro"),hub=$("#v-hub"),h=$("#topo"),alb=c.closest(".alb"),g=[],D=640,o={duration:D,direction:abre?"normal":"reverse",easing:"cubic-bezier(.4,0,.2,1)",guarda:g,fica:1};
  const hf=$(".hf"),hp=$("#hfoto"),ht=h.querySelector(".tt"),fo=c.querySelector(".foto");
  /* A foto voa numa cópia por cima de tudo, mudando de tamanho de verdade (e não
     esticada): o enquadramento acompanha o formato da caixa a cada quadro e chega
     igualzinho ao da foto de destino, sem pulo na troca. */
  const vf=document.createElement("div"),vi=document.createElement("img"),pi=hp.querySelector("img")||fo.querySelector("img");
  vf.className="vfoto";vf.setAttribute("aria-hidden","true");vf.style.cssText="background:var(--moldura,#fffefb);border-style:solid;border-color:var(--moldura,#fffefb);box-shadow:0 5px 9px -4px #32313b66;z-index:61";
  if(pi){vi.alt="";vi.src=pi.currentSrc||pi.src;vi.decoding="sync";vi.style.cssText=pi.getAttribute("style")||"";vf.append(vi)}
  const fim=fimAbre=()=>{if(fimAbre!==fim)return;fimAbre=null;g.forEach(a=>a.cancel());vf.remove();alb.style.visibility="";h.style.zIndex="";livro.style.backgroundColor="";hp.style.visibility=fo.style.visibility="";
    livro.inert=false;if(!abre){livro.classList.remove("fechando");livro.hidden=true}hub.classList.toggle("fora",!!S.g)};
  const r=R(c),H0={x:0,y:0,w:h.offsetWidth,h:h.offsetHeight},t=R(c.querySelector(".ct")),t1={x:ht.offsetLeft,y:ht.offsetTop},dy=R(livro).y;
  const ks=parseFloat(getComputedStyle(c.querySelector(".ct b")).fontSize)/parseFloat(getComputedStyle(ht.querySelector("h1")).fontSize);
  const A0=caixaFoto(fo),B0=caixaFoto(hp),qf=q=>({left:q.cx-q.w/2+"px",top:q.cy-q.h/2+"px",width:q.w+"px",height:q.h+"px",borderWidth:q.bd+"px",borderRadius:q.rd+"px",transform:`rotate(${q.ang}deg)`});
  /* A barra de baixo começa (ou termina) inteira fora da tela: antes descia só 130% da
     própria altura e ficava um pedaço aparecendo embaixo da tela inicial. */
  const ab=$("#abas"),desce=Math.ceil($("#app").getBoundingClientRect().bottom-ab.getBoundingClientRect().top+16);
  r.y-=dy;t.y-=dy;h.style.zIndex=8;
  /* O fundo do caderno aberto é da mesma cor da tela inicial; enquanto anima, fica
     transparente para a tela inicial sumir (ou voltar) aos poucos. O caderno de
     verdade e o que cresce trocam de lugar se misturando. */
  livro.style.backgroundColor="transparent";
  if(pi){document.body.append(vf);hp.style.visibility=fo.style.visibility="hidden"}
  await Promise.all([A(hf,[{transform:`translate(${r.x}px,${r.y}px) scale(${r.w/H0.w},${r.h/H0.h})`,opacity:0},{opacity:1,offset:.22},{transform:"none",opacity:1}],o),
    A(alb,[{opacity:1},{opacity:0,offset:.22},{opacity:0}],o),pi?A(vf,[qf(A0),qf(B0)],o):null,
    A(ht,[{transform:TR(t.x-t1.x,t.y-t1.y,ks),opacity:0},{opacity:0,offset:.8},{transform:"none",opacity:1}],o),A(livro.querySelector(".fundo"),[{opacity:0},{opacity:1,offset:.5},{opacity:1}],o),
    ...[...h.querySelectorAll(".bt")].map(b=>A(b,[{opacity:0},{opacity:0,offset:.6},{opacity:1}],o)),
    A(corpoDe("lista"),[{opacity:0,transform:"translateY(40px)"},{opacity:0,transform:"translateY(40px)",offset:.34},{opacity:1,transform:"none"}],o),
    A(ab,[{transform:`translateY(${desce}px)`},{transform:`translateY(${desce}px)`,offset:.3,easing:"cubic-bezier(.2,.7,.25,1)"},{transform:"none"}],o),A($("#fabs"),[{opacity:0},{opacity:0,offset:.6},{opacity:1}],o),
    A(hub,[{opacity:1},{opacity:0,offset:.6},{opacity:0}],o)]);
  fim();
}
