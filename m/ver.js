"use strict";
/* Desenha uma memória só para ver. m: {titulo,de,data,lugar,frase,fotos:[{g:grande,p:pequena}]}. O texto entra como texto, nunca como HTML. */
function verMemoria(el,m){
  const n=m.fotos.length,img=(i,x)=>`<button type="button" data-i="${i}" aria-label="Abrir foto ${i+1} de ${n}"><img alt="" src="${x}"></button>`;
  el.innerHTML=`<div class="ver" tabindex="-1">${n?`<div class="um">${img(0,m.fotos[0].g)}</div>`:""}<div class="tx"><p class="de"></p><h2><span></span></h2><p class="dt"></p><p class="fr"></p></div>
  <div class="mos">${m.fotos.slice(1).map((x,i)=>img(i+1,x.p)).join("")}</div><footer>${LOGO}<p>Uma memória guardada na Listinha.</p></footer></div>
  <div class="vgr" hidden role="dialog" aria-label="Fotos"><span class="n"></span><div class="fx">${m.fotos.map((x,i)=>`<div><img alt="Foto ${i+1}" data-g="${i}"></div>`).join("")}</div><button class="x" type="button" aria-label="Fechar">×</button>${n>1?`<button class="a" type="button" aria-label="Foto anterior">‹</button><button class="p" type="button" aria-label="Próxima foto">›</button>`:""}</div>`;
  const q=s=>el.querySelector(s),g=q(".vgr"),fx=q(".fx");let i=0,volta;
  const poe=(s,t)=>{q(s).textContent=t||"";q(s).hidden=!t};poe(".de",m.de);q("h2 span").textContent=m.titulo;poe(".dt",[m.data,m.lugar].filter(Boolean).join(", "));poe(".fr",m.frase);
  const conta=()=>{i=Math.round(fx.scrollLeft/(fx.clientWidth||1));q(".n").textContent=`${i+1} de ${n}`;for(const k of [i,i+1,i-1]){const f=el.querySelector(`[data-g="${k}"]`);if(f&&!f.src)f.src=m.fotos[k].g}};
  const vai=(k,liso)=>fx.scrollTo({left:Math.max(0,Math.min(n-1,k))*fx.clientWidth,behavior:liso&&!matchMedia("(prefers-reduced-motion:reduce)").matches?"smooth":"instant"});
  const fecha=()=>{g.hidden=true;volta?.focus({preventScroll:true})};
  el.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{volta=b;g.hidden=false;vai(+b.dataset.i);conta();q(".x").focus({preventScroll:true})});
  fx.onscroll=conta;q(".x").onclick=fecha;if(n>1){q(".a").onclick=()=>vai(i-1,1);q(".p").onclick=()=>vai(i+1,1)}
  g.onkeydown=e=>{if(e.key==="Escape")fecha();if(e.key==="ArrowLeft"){e.preventDefault();vai(i-1,1)}if(e.key==="ArrowRight"){e.preventDefault();vai(i+1,1)}};
}

/* Lê o código do endereço (/m/CODIGO ou ?c=CODIGO) e pede a memória ao servidor. Os endereços das fotos valem 1 hora. */
async function abreLink(el){
  const MES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  const code=new URLSearchParams(location.search).get("c")||(/\/m\/([0-9a-f]{24})\/?$/.exec(location.pathname)||[])[1]||"",base=window.LISTINHA.url;
  const aviso=(t,denovo)=>{el.innerHTML=`<div class="aviso">${LOGO}<span></span>${denovo?'<button type="button">Tentar de novo</button>':""}</div>`;el.querySelector("span").textContent=t;if(denovo)el.querySelector("button").onclick=()=>abreLink(el)};
  let r,d;try{r=await fetch(`${base}/functions/v1/memoria?c=${encodeURIComponent(code)}`);d=await r.json()}catch(_){aviso("Não consegui abrir agora. Confere a internet.",true);return}
  if(r.status===404){aviso("Este link não está mais aberto. Pede um novo para quem te mandou.");return}
  if(!r.ok||!d.fotos.length){aviso("Não consegui abrir agora.",true);return}
  const [a,m,x]=(d.data||"").split("-").map(Number);
  document.title=d.titulo;verMemoria(el,{titulo:d.titulo,de:`${d.de} mandou esta memória`,data:x?`${x} de ${MES[m-1]} de ${a}`:"",lugar:d.lugar,fotos:d.fotos.map(f=>({g:base+f.g,p:base+f.p}))});
}
