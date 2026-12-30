"use strict";
/* Mudar a ordem das ideias: segurar uma linha e arrastar, como nas fotos. No teclado, as setas para cima e para baixo.
   A ordem vale para todo mundo da listinha. Ideia que ninguém arrastou fica antes, na regra dos corações. */
const OI={pend:new Map(),arr:null,foca:null,fila:Promise.resolve()};
// O lugar de cada ideia. Enquanto a ordem nova está sendo guardada, vale a da tela.
const lugarIdeia=it=>{for(const ids of OI.pend.values()){const i=ids.indexOf(it.id);if(i>=0)return i+1}return it.sort??-1};
// Cada lista (a de fora e a de cada ideia maior) espera a sua vez: uma ordem mais nova da mesma lista dispensa a anterior.
function guardaIdeias(ids){
  const gid=S.g.id,qual=gid+"/"+(maiorAberta()?.id||""),vale=()=>OI.pend.get(qual)===ids;OI.pend.set(qual,ids);
  OI.fila=OI.fila.then(async()=>{
    if(!vale())return;
    let deu=false;
    try{const {error}=await sb.rpc("order_items",{p_ids:ids});if(error)throw error;deu=true}catch(_){}
    if(deu&&S.g?.id===gid){ids.forEach((id,i)=>{const it=S.items.find(x=>x.id===id);if(it)it.sort=i+1});await loadAll()}
    if(!vale())return;
    OI.pend.delete(qual);
    if(!deu){toast("A ordem não foi guardada. Confere a internet e arrasta de novo.");renderAll()}
  });
}
function ligaIdeias(el){
  OI.arr?.solta();OI.arr=null;
  const ul=el.querySelector(".items");if(!ul||soLeitura())return;
  const idDe=li=>li.querySelector("[data-open]").dataset.open,bs=[...ul.children].filter(li=>!li.classList.contains("done"));
  if(OI.foca){const b=bs.find(x=>idDe(x)===OI.foca);OI.foca=null;if(document.activeElement===document.body)b?.querySelector("[data-open]").focus({preventScroll:true})}
  if(bs.length<2)return;
  const ordem=[...bs],poeOrdem=()=>{[...ul.children].forEach(x=>x.style.order=bs.length);ordem.forEach((x,i)=>x.style.order=i)};
  const salva=b=>{
    const i=ordem.indexOf(b),id=idDe(b);
    if(ordem.some((x,k)=>x!==bs[k])){
      /* Com um filtro ligado, só a ideia arrastada muda de lugar na lista inteira: fica logo depois da que está em cima dela. */
      const ids=ideiasAbertas().map(x=>x.id).filter(x=>x!==id);
      ids.splice(i?ids.indexOf(idDe(ordem[i-1]))+1:ids.indexOf(idDe(ordem[1])),0,id);guardaIdeias(ids);
    }
    // A linha termina de pousar antes de a lista se redesenhar.
    const fim=()=>{if(!ul.isConnected)return;if(arr.p){setTimeout(fim,120);return}ul.classList.remove("mexendo");if(S.g)renderAll();
      // Não redesenhou: a ordem escrita já é a certa, sem os lugares do arrastar.
      if(ul.isConnected)[...ul.children].forEach(x=>x.style.order="")};setTimeout(fim,260)};
  let pega=null;
  const arr=OI.arr=arrastaFotos({od:ul,pg:el,ordem,poeOrdem,espera:320,cresce:1.02,prende:true,beira:()=>{const r=el.getBoundingClientRect();return [r.top+190,r.bottom-170]},
    aoPegar(){engole=true;ul.classList.add("mexendo");pega=arr.p.b},
    aoSoltar(){setTimeout(()=>engole=false,350);salva(pega)}});
  ul.addEventListener("keydown",e=>{const b=e.target.closest("[data-open]")?.closest(".it"),d={ArrowUp:-1,ArrowDown:1}[e.key],j=ordem.indexOf(b)+d;
    if(!d||!ordem.includes(b)||arr.p||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();if(j<0||j>=ordem.length)return;
    ul.classList.add("mexendo");OI.foca=idDe(b);arr.muda(b,j);salva(b)});
}
