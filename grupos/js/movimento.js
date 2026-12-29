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
// Uma foto que viaja de um lugar para outro, com o enquadramento de cada um.
function voar(de,para,o={}){
  const i=de.matches("img")?de:de.querySelector("img"),j=para.matches("img")?para:para.querySelector("img");if(!i||reduced())return Promise.resolve();
  const v=document.createElement("div"),g=document.createElement("img");v.className="vfoto";v.setAttribute("aria-hidden","true");g.alt="";g.src=i.currentSrc||i.src;v.append(g);document.body.append(v);
  const q=(e,b,l)=>{const r=e.getBoundingClientRect();return {left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",borderRadius:b+"px",border:`${l||0}px solid #fffefb`}};
  const f=e=>{const c=e&&getComputedStyle(e);return {objectPosition:c?.objectPosition||"50% 50%",transform:e?.style.transform||"none",transformOrigin:e?.style.transformOrigin||"50% 50%"}};
  const t={duration:520,easing:PASSO,...o.t};de.style.visibility=para.style.visibility="hidden";
  return Promise.all([A(v,[q(de,o.r0??6,o.b0),q(para,o.r1??6,o.b1)],{...t,fica:1}),A(g,[f(i),f(j)],{...t,fica:1})]).then(()=>{v.remove();de.style.visibility=para.style.visibility=""});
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
  el._h=html;el.innerHTML=html;el.scrollTop=y;const c=el.querySelector(".chips");if(c)c.scrollLeft=x;return true;
}

/* ---------- folhas ---------- */
const recua=()=>$("#app").classList.toggle("atras",!!document.querySelector(".ov:not(.indo)"));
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
  return {x,y,width,height,el:toque.el.closest(".ov")?null:toque.el};
}
function tiraFolha(ov,volta){
  if(reduced()){ov.remove();recua();return}
  const y=new DOMMatrix(getComputedStyle(ov.querySelector(".sheet")).transform).m42,c=retrato(ov),s=c.querySelector(".sheet");
  ov.remove();recua();s.style.transform="";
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
  t.style.transform=S.tab==="mem"||S.tab==="retro"?`translateY(${-Math.min(y,140)}px)`:"";
}
// Quem chega ao cabeçalho pelo teclado traz ele de volta para a tela.
$("#topo").addEventListener("focusin",()=>{if(S.tab==="mem"||S.tab==="retro"){corpoDe(S.tab).scrollTop=0;rolou()}});
let ultimoY=0;
$("#livro").addEventListener("scroll",e=>{
  const p=e.target;if(!p.classList?.contains("corpo")||p.classList.contains("saindo"))return;rolou();
  const y=p.scrollTop;if(Math.abs(y-ultimoY)<7)return;
  $("#abas").classList.toggle("curta",y>ultimoY&&y>24&&y+p.clientHeight<p.scrollHeight-20);ultimoY=y;
},{passive:true,capture:true});
function marcaAba(anima){
  const s=$("#abas .tb[aria-current] span"),k=$("#abas .mk1");if(!s||!s.offsetWidth)return;
  const x1=s.parentNode.offsetLeft+s.offsetLeft-6,w1=s.offsetWidth+12,x0=parseFloat(k.style.getPropertyValue("--mx"))||x1,w0=parseFloat(k.style.getPropertyValue("--mw"))||w1;
  k.style.setProperty("--mx",x1+"px");k.style.setProperty("--mw",w1+"px");
  if(anima&&x0!==x1){const e=Math.min(x0,x1),f=Math.max(x0+w0,x1+w1);
    A(k,[{transform:`translateX(${x0}px)`,width:w0+"px"},{transform:`translateX(${e}px)`,width:f-e+"px",offset:.42},{transform:`translateX(${x1}px)`,width:w1+"px"}],{duration:520,easing:"cubic-bezier(.5,.1,.3,1)"});
    A($("#abas .tb[aria-current] .ic"),[{transform:"translateY(3px) scale(.78) rotate(-8deg)"},{transform:"none"}],{duration:680,easing:mola})}
}
let fimAba=null;
async function vaiTab(t){
  baloes(false);
  if(t===S.tab){corpoDe(t).scrollTo({top:0,behavior:reduced()?"auto":"smooth"});return}
  fimAba?.();const de=S.tab,o=corpoDe(de),n=corpoDe(t),s=ORDEM.indexOf(t)>ORDEM.indexOf(de)?1:-1;
  S.tab=t;$("#abas").classList.remove("curta");renderAll();ultimoY=n.scrollTop;rolou();marcaAba(true);
  if(reduced()||!ready())return;
  const g=[],fim=fimAba=()=>{if(fimAba!==fim)return;fimAba=null;g.forEach(a=>a.cancel());o.classList.remove("saindo");o.style.zIndex=n.style.zIndex="";o.inert=false};
  o.classList.add("saindo");o.inert=true;
  if(t==="mapa"||de==="mapa"){
    // O mapa sobe por cima da aba, inteiro, numa camada só.
    const vai=t==="mapa",al=vai?n:o;al.style.zIndex=3;
    await A(al,[{transform:"translateY(100%)"},{transform:"none"}],{duration:vai?520:340,direction:vai?"normal":"reverse",easing:"cubic-bezier(.2,.75,.2,1)",fica:!vai,guarda:g});
  }else{
    if(t==="mem")desdobra(n.querySelectorAll(".card,.gcard"),60);
    await Promise.all([A(o,[{opacity:1,transform:"none"},{opacity:0,transform:`translateX(${-s*50}px)`}],{duration:200,fica:1,guarda:g}),A(n,[{opacity:0,transform:`translateX(${s*70}px)`},{opacity:1,transform:"none"}],{duration:440,guarda:g})]);
  }
  fim();
}
function baloes(v,foco){
  const l=$("#livro");if(v===l.classList.contains("aberto"))return;
  l.classList.toggle("aberto",v);const b=$("#btnMais"),g=$("#baloes");b.setAttribute("aria-expanded",String(v));b.setAttribute("aria-label",v?"Fechar":"Adicionar ideia ou memória");g.inert=!v;
  if(v){$("#abas").classList.remove("curta");const c=R(b),cx=c.x+c.w/2,cy=c.y+c.h/2;
    g.querySelectorAll("button").forEach((e,i)=>{const q=R(e);A(e,[{opacity:0,transform:TR(cx-q.x-q.w/2,cy-q.y-q.h/2,.2)},{opacity:1,offset:.25},{opacity:1,transform:"none"}],{duration:620,delay:i*55,easing:mola})});
    if(foco)g.querySelector("button").focus({preventScroll:true})}
  else if(foco)b.focus({preventScroll:true});
}

/* ---------- a capa cresce e vira o cabeçalho; ao fechar, volta para o lugar ---------- */
let fimAbre=null;
/* Caixa da foto como ela aparece na tela, sem a inclinação: posição do centro,
   tamanho, borda, cantos e ângulo. */
function caixaFoto(e){
  const b=e.getBoundingClientRect(),c=getComputedStyle(e),m=new DOMMatrix(c.transform==="none"?undefined:c.transform);
  return {cx:b.left+b.width/2,cy:b.top+b.height/2,w:e.offsetWidth,h:e.offsetHeight,bd:parseFloat(c.borderTopWidth)||0,rd:parseFloat(c.borderTopLeftRadius)||0,ang:Math.atan2(m.b,m.a)*180/Math.PI};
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
  vf.className="vfoto";vf.setAttribute("aria-hidden","true");vf.style.cssText="background:#fffefb;border-style:solid;border-color:#fffefb;box-shadow:0 5px 9px -4px #32313b66;z-index:61";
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
