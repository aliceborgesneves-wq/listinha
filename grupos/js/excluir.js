"use strict";
/* Segurar uma listinha no início abre o balão "Excluir listinha". Segurar e arrastar muda a ordem (ordem-listinhas.js). Excluiu, acabou: nada fica guardado.
   Quem decide se a pessoa pode é o banco (delete_listinha_forever). */
const LIXO=`<svg class="ic lisa" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M9.5 7V4.8c0-.5.4-.8.8-.8h3.4c.4 0 .8.3.8.8V7M6.5 7l.8 11.6c.1.8.7 1.4 1.5 1.4h6.4c.8 0 1.4-.6 1.5-1.4L17.5 7M10.2 10.8v5.4M13.8 10.8v5.4"/></svg>`;
const SAIR=`<svg class="ic lisa" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 4H6.8C5.8 4 5 4.8 5 5.8v12.4c0 1 .8 1.8 1.8 1.8h6.7M10.5 12H20M16.5 8.3 20.2 12l-3.7 3.7"/></svg>`;
function oQueSome(l){
  const q=[l.ideias&&pl(l.ideias,"ideia","ideias"),l.mems&&pl(l.mems,"memória","memórias")].filter(Boolean),tem=q.length?junta([...q,...(l.mems?["as fotos"]:[])]):"Ela";
  const so=tem==="Ela"||q.length===1&&!l.mems&&l.ideias===1;
  return `${tem} ${so?"some":"somem"}${l.n>1?` para as ${l.n} pessoas da listinha`:""}. Não dá para recuperar.`;
}
/* Quem estava na listinha fica sabendo por que ela sumiu. */
function avisosHtml(){
  return (S.avisos||[]).map(a=>`<div class="chega">${av({name:a.by_name})}<span><b>${esc(a.name)}</b><br>${esc(a.by_name)} excluiu esta listinha para sempre.</span><button class="btn" type="button" data-ciente="${esc(a.id)}">Entendi</button></div>`).join("");
}
document.addEventListener("click",e=>{const b=e.target.closest?.("[data-ciente]");if(b)comBotao(b,"Entendi",async()=>{
  const {error}=await sb.from("goodbyes").delete().eq("id",b.dataset.ciente);if(error)throw error;S.avisos=S.avisos.filter(a=>a.id!==b.dataset.ciente);renderHub()})});

/* Os arquivos das fotos saem logo depois da listinha. O banco guarda o que falta: se o app fechar
   no meio ou a internet cair, continua na próxima vez que abrir. */
let limpando=null;
const limpaLixo=()=>limpando||=(async()=>{
  try{for(let volta=0;volta<20;volta++){const ls=await rpc("my_trash");if(!ls.length)break;
    for(const balde of new Set(ls.map(x=>x.bucket))){const ns=ls.filter(x=>x.bucket===balde).map(x=>x.name);
      for(let i=0;i<ns.length;i+=100){const {error}=await sb.storage.from(balde).remove(ns.slice(i,i+100));if(error)throw error}}
  }}catch(_){}
})().finally(()=>limpando=null);
async function excluiDeVez(id){await rpc("delete_listinha_forever",{p_listinha:id});limpaLixo()}

let exAberto=null;
function abreExcluir(id){
  const l=S.lists.find(x=>x.id===id),capa=capaNoHub(id);if(!l||!capa||exAberto)return;
  const alb=capa.closest(".alb"),adm=l.role==="admin",r=alb.getBoundingClientRect(),v=document.createElement("div");
  // A cópia sobe para a frente do véu; a de verdade espera escondida.
  const c=alb.cloneNode(true);c.className="solto "+cor(l.color);c.style.cssText=`left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--cw:${V_.cw}px`;c.inert=true;c.setAttribute("aria-hidden","true");
  v.className="exv";v.setAttribute("role","dialog");v.setAttribute("aria-modal","true");v.setAttribute("aria-label",l.name);v.append(c);
  const b=document.createElement("div");b.className="exb";v.append(b);document.body.append(v);corDaFaixa();alb.style.opacity=0;navigator.vibrate?.(12);
  const nasceu=performance.now();let foi=false;
  const ajeita=()=>{const h=b.offsetHeight,H=innerHeight,k=Math.min(1,(H-h-24-16-20)/r.height),alt=r.height*k,y=Math.max(16,Math.min(r.top+(r.height-alt)/2,H-16-h-24-alt));c.style.transform=`translateY(${y-r.top}px) scale(${k})`;b.style.top=y+alt+22+"px"};
  const limpa=()=>{v.remove();if(alb.isConnected)alb.style.opacity="";exAberto=null;const i=stack.indexOf(fecha);if(i>=0)stack.splice(i,1)};
  const clareia=()=>{v.classList.add("indo");corDaFaixa()};
  const fecha=()=>{if(foi)return;foi=true;clareia();const t=getComputedStyle(c).transform;A(b,[{opacity:1},{opacity:0,transform:"scale(.8)"}],{duration:160,fica:1});
    Promise.all([A(c,[{transform:t},{transform:"none"}],{duration:260,fica:1}),A(v,[{backgroundColor:"#1e1e246b"},{backgroundColor:"#1e1e2400"}],{duration:260,fica:1})]).then(()=>{limpa();capa.focus({preventScroll:true})})};
  // O dedo que segurou começou a arrastar: o balão sai na hora e o caderninho vai para a mão.
  const vira=()=>{if(foi)return null;foi=true;const q=c.getBoundingClientRect();c.remove();b.remove();clareia();alb.style.opacity="";stack.splice(stack.indexOf(fecha),1);
    A(v,[{backgroundColor:getComputedStyle(v).backgroundColor},{backgroundColor:"#1e1e2400"}],{duration:200,fica:1}).then(limpa);return q};
  exAberto={fecha,vira};stack.push(fecha);
  // O dedo que segurou ainda vai soltar: esse toque não escolhe nada.
  v.addEventListener("click",e=>{if(e.target===v&&performance.now()-nasceu>350)fecha()});
  v.addEventListener("contextmenu",e=>e.preventDefault());
  const pergunta=()=>{
    b.innerHTML=adm?`<div class="exc"><b>Excluir “${esc(l.name)}” para sempre?</b><p>${oQueSome(l)}</p><button class="btn danger full" type="button">Excluir para sempre</button><button class="btn" type="button">Deixa quieto</button></div>`
      :`<div class="exc"><b>Sair de “${esc(l.name)}”?</b><p>A listinha continua para as outras pessoas, com o que você guardou nela. Só quem administra pode excluir.</p><button class="btn danger full" type="button">Sair da listinha</button><button class="btn" type="button">Deixa quieto</button></div>`;
    ajeita();A(b,[{opacity:.2,transform:"scale(.86)"},{opacity:1,transform:"none"}],{duration:380,easing:mola});
    const [sim,nao]=b.querySelectorAll("button");nao.onclick=fecha;nao.focus({preventScroll:true});
    sim.onclick=async()=>{if(foi)return;foi=true;sim.disabled=nao.disabled=true;
      try{await (adm?excluiDeVez(id):rpc("leave_listinha",{p_listinha:id}))}catch(e){foi=false;sim.disabled=nao.disabled=false;toast(msgErro(e));return}
      clareia();const t=getComputedStyle(c).transform,i=V_.ls.findIndex(x=>x.id===id),viz=V_.ls[i+1]||V_.ls[i-1];
      A(b,[{opacity:1},{opacity:0,transform:"scale(.8)"}],{duration:180,fica:1});
      await Promise.all([A(c,[{transform:t,opacity:1},{transform:t+" translateY(-14px) rotate(-2deg)",opacity:1,offset:.28},{transform:t+" translateY(120px) rotate(9deg) scale(.55)",opacity:0}],{duration:620,easing:"cubic-bezier(.5,0,.7,1)",fica:1}),A(v,[{backgroundColor:"#1e1e246b"},{backgroundColor:"#1e1e2400"}],{duration:620,fica:1})]);
      V_.em=viz?.id||"nova";await loadHub();limpa();toast(adm?"Listinha excluída para sempre.":"Você saiu da listinha.");
      // Quem ficou chega do lado e ocupa o lugar vazio.
      A(V_.albs[V_.perto]?.querySelector(".incl"),[{transform:"translateX(70px)",opacity:.3},{transform:"none",opacity:1}],{duration:460});
      V_.pal?.focus({preventScroll:true})};
  };
  b.innerHTML=`<button class="um" type="button">${adm?LIXO+"Excluir listinha":SAIR+"Sair da listinha"}</button>`;b.firstChild.onclick=()=>{if(performance.now()-nasceu>250)pergunta()};
  ajeita();A(b,[{opacity:0,transform:"translateY(-14px) scale(.5)"},{opacity:1,transform:"none"}],{duration:440,easing:mola});b.firstChild.focus({preventScroll:true});
}
/* Segurar parado. Deslizar para o lado, mexer o dedo ou encostar outro dedo cancela, então passar os caderninhos segue igual.
   Depois de PEGA ms o caderninho está preso ao dedo: mexeu, arrasta; ficou parado até BALAO ms, abre o balão. */
const PEGA=320,BALAO=600;
let pego=null,seg_=null,engoleEx=false;
const soltaEx=()=>{if(!seg_)return;clearTimeout(seg_.t);clearTimeout(seg_.a);clearTimeout(seg_.p);seg_.alb.classList.remove("aperta");seg_=null};
const hub_=$("#v-hub");
hub_.addEventListener("pointerdown",e=>{
  soltaEx();if(e.isPrimary&&!V_.ord)pego=null;engoleEx=false;const b=e.target.closest(".capa[data-l]");if(!b||!e.isPrimary||e.button||exAberto||V_.ord)return;
  const alb=b.closest(".alb"),s=seg_={x:e.clientX,y:e.clientY,alb};
  s.a=setTimeout(()=>alb.classList.contains("meio")&&alb.classList.add("aperta"),110);
  s.p=setTimeout(()=>{if(V_.ls.length>1){V_.arr=null;engoleEx=true;pego={id:e.pointerId,x:s.x,y:s.y,alb,vai:null}}},PEGA);
  s.t=setTimeout(async()=>{if(seg_!==s)return;const g=pego;engoleEx=true;V_.arr=null;soltaEx();for(const k of ["--rx","--ry","--lx","--ly"])alb.style.removeProperty(k);
    if(!alb.classList.contains("meio")){passa(V_.albs.indexOf(alb));await espera(reduced()?0:560);if(g?.vai||!alb.isConnected)return}abreExcluir(b.dataset.l)},BALAO);
});
document.addEventListener("pointermove",e=>{const g=pego;
  if(g&&e.pointerId===g.id){if(g.vai){g.vai.move(e);return}if(Math.hypot(e.clientX-g.x,e.clientY-g.y)<=(exAberto?14:9))return;
    soltaEx();if(!g.alb.isConnected||stack.length&&!exAberto){pego=null;return}const r=exAberto?exAberto.vira():g.alb.getBoundingClientRect();if(!r){pego=null;return}
    try{V_.pal.setPointerCapture(g.id)}catch(_){}g.vai=arrastaListinha(g.alb,e,r);return}
  if(seg_&&Math.hypot(e.clientX-seg_.x,e.clientY-seg_.y)>9)soltaEx()},true);
for(const n of ["pointerup","pointercancel"])document.addEventListener(n,e=>{soltaEx();const g=pego;if(g?.id!==e.pointerId)return;pego=null;if(g.vai&&g.vai===V_.ord)n==="pointerup"?g.vai.solta():g.vai.cancela()},true);
// Com o caderninho preso ao dedo, a estante não rola junto.
hub_.addEventListener("touchmove",e=>{if(pego&&e.cancelable)e.preventDefault()},{passive:false});
hub_.addEventListener("scroll",soltaEx,{passive:true,capture:true});
document.addEventListener("click",e=>{if(engoleEx){engoleEx=false;if(e.target.closest(".capa,.exv")){e.preventDefault();e.stopPropagation()}}},true);
// No computador, o botão direito faz o mesmo. No teclado, Delete.
hub_.addEventListener("contextmenu",e=>{const b=e.target.closest(".capa[data-l]");if(!b)return;e.preventDefault();if(V_.ord)return;if(e.pointerType!=="touch"&&b.closest(".meio")){soltaEx();abreExcluir(b.dataset.l)}});
hub_.addEventListener("keydown",e=>{const b=e.target.closest(".capa[data-l]");if(b&&e.key==="Delete"){e.preventDefault();abreExcluir(b.dataset.l)}});
