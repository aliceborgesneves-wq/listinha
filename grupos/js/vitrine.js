"use strict";
/* Início: as listinhas como caderninhos que passam para o lado, a ordem de cada pessoa e a capa.
   Usa as utilidades de index.html, movimento.js e grupos.js. */
// A capa guardada tem até 2048 pontos e ocupa uns 12 MB aberta. Na tela vai uma cópia de 640, feita aqui.
/* Enquanto a versão reduzida não fica pronta, mostra a foto inteira (o navegador já
   está baixando ela para reduzir, então não baixa duas vezes). */
const mini=new Map(),capaDe=p=>p?(mini.get(p)||blob(p)):"";
/* Nomes compridos ficam com letra menor e mais linhas, para caber inteiros. */
const tamNome=n=>(n||"").length>34?"nl2":(n||"").length>18?"nl1":"";
/* As capas já reduzidas ficam guardadas no aparelho: ao abrir o app elas aparecem na
   hora, sem esperar o banco, o link assinado e o download da foto inteira. */
const CAPAS="listinha-capas",chaveCapa=p=>"/capa/"+encodeURIComponent(p);
async function capaGuardada(p){
  if(!p||mini.get(p))return !!p;
  try{const r=await (await caches.open(CAPAS)).match(chaveCapa(p));if(!r)return false;mini.set(p,URL.createObjectURL(await r.blob()));return true}catch(_){return false}
}
async function encolhe(ps){
  let mudou=false;
  for(const p of [...new Set(ps)].filter(p=>p&&!mini.has(p))){
    if(await capaGuardada(p)){mudou=true;continue}
    if(!blob(p))continue;
    let u="";try{const r=await fetch(blob(p));if(!r.ok)throw 0;const bm=await createImageBitmap(await r.blob()),k=Math.min(1,640/Math.min(bm.width,bm.height)),c=document.createElement("canvas");c.width=Math.round(bm.width*k);c.height=Math.round(bm.height*k);
      c.getContext("2d").drawImage(bm,0,0,c.width,c.height);bm.close?.();const b=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(),"image/jpeg",.86));u=URL.createObjectURL(b);c.width=c.height=0;
      caches.open(CAPAS).then(cc=>cc.put(chaveCapa(p),new Response(b,{headers:{"content-type":"image/jpeg"}}))).catch(()=>{})}catch(_){}
    mini.set(p,u);mudou=true}
  return mudou;
}
const fotoDe=l=>l.cover_path&&capaDe(l.cover_path)?`<img src="${esc(capaDe(l.cover_path))}" alt="" draggable="false" decoding="async" style="${capaStyle(l.cover_crop)}">`:`<span class="semfoto">${ic("Memorias",4)}</span>`;
const genteN=l=>l.n===1?"só você":pl(l.n,"pessoa","pessoas");
const miolo=(l,vazia)=>`<span class="foto"><span class="fi">${vazia?"":fotoDe(l)}</span></span><span class="ct"><b class="${tamNome(l.name)}">${esc(l.name)}</b><small>${genteN(l)}</small></span><i class="luz"></i>`;
const minhas=()=>(S.lists||[]).filter(l=>!l.deleted_at&&!l.arquivo);
const DIA=864e5,restam=l=>Math.ceil(30-(Date.now()-new Date(l.deleted_at))/DIA);

/* ---------- a ordem é só de quem escolheu: fica na conta da pessoa ---------- */
const curto=id=>id.slice(0,8),chaveOrdem=()=>"listinha-ordem-"+S.me;
function pegaOrdem(user){
  let o=user?.user_metadata?.ordem;if(!Array.isArray(o))try{o=JSON.parse(localStorage.getItem(chaveOrdem()))}catch(_){}
  S.ordem=Array.isArray(o)?o.filter(x=>typeof x==="string"):[];
}
function emOrdem(ls){const p=l=>{const i=(S.ordem||[]).indexOf(curto(l.id));return i<0?1e6:i};return ls.map((l,i)=>[l,i]).sort((a,b)=>p(a[0])-p(b[0])||a[1]-b[1]).map(x=>x[0])}
function openOrdem(){
  const ls=minhas();
  openSheet("Ordem das listinhas",`<p class="hint" style="margin:0 0 8px">A de cima aparece primeiro. A ordem é só sua, não muda para as outras pessoas.</p><ol class="ordem">${ls.map(l=>`<li class="${cor(l.color)}" data-o="${esc(l.id)}"><span class="mini1">${fotoDe(l)}</span><b><span class="gr">${esc(l.name)}</span></b><button class="frente" type="button" aria-label="Pôr ${esc(l.name)} na frente">Na frente</button><button class="punho" type="button" aria-label="Mover ${esc(l.name)}. Setas para cima e para baixo">${ic("Punho",8)}</button></li>`).join("")}</ol><p class="erro" id="er" role="alert"></p><div class="actions pe1"><button class="btn pri" type="button" id="sv">Pronto</button></div>`,(r,close)=>{
    const u=r.querySelector(".ordem"),lis=()=>[...u.children],pos=()=>new Map(lis().map(e=>[e,e.offsetTop]));let ja=false;
    const anda=(an,menos)=>lis().forEach(e=>{if(e!==menos&&an.get(e)!==e.offsetTop)A(e,[{transform:`translateY(${an.get(e)-e.offsetTop}px)`},{transform:"none"}],{duration:320})});
    const le=()=>lis().forEach((e,i)=>{e.querySelector(".frente").style.visibility=i?"":"hidden";if(!i&&ja&&!e.classList.contains("um"))nib(e.querySelector(".gr"));e.classList.toggle("um",!i)});le();ja=true;
    u.addEventListener("click",e=>{const b=e.target.closest(".frente");if(!b)return;const an=pos(),li=b.closest("li");u.prepend(li);anda(an);le();li.querySelector(".punho").focus({preventScroll:true})});
    u.addEventListener("keydown",e=>{const s={ArrowUp:-1,ArrowDown:1}[e.key],b=e.target.closest(".punho");if(!s||!b)return;e.preventDefault();const li=b.closest("li"),an=pos(),v=s<0?li.previousElementSibling:li.nextElementSibling;if(!v)return;s<0?v.before(li):v.after(li);anda(an);le();b.focus()});
    // Só a alça arrasta: o resto da linha continua rolando a folha.
    let g=null;
    u.addEventListener("pointerdown",e=>{const b=e.target.closest(".punho");if(!b||g)return;const li=b.closest("li");g={li,id:e.pointerId,y:e.clientY,t0:li.offsetTop};b.setPointerCapture(e.pointerId);li.classList.add("pega")});
    u.addEventListener("pointermove",e=>{if(!g||e.pointerId!==g.id)return;const y=Math.max(-12,Math.min(u.offsetHeight-g.li.offsetHeight+12,g.t0+e.clientY-g.y)),m=y+g.li.offsetHeight/2,an=pos(),vs=lis().filter(x=>x!==g.li),d=vs.filter(x=>x.offsetTop+x.offsetHeight/2<m).length;
      if(d!==lis().indexOf(g.li)){vs[d]?vs[d].before(g.li):u.append(g.li);anda(an,g.li);le()}g.li.style.transform=`translateY(${y-g.li.offsetTop}px) scale(1.02)`});
    const fim=e=>{if(!g||e.pointerId!==g.id)return;const {li}=g,m=li.style.transform;g=null;li.style.transform="";li.classList.remove("pega");A(li,[{transform:m||"none"},{transform:"none"}],{duration:300})};
    u.addEventListener("pointerup",fim);u.addEventListener("pointercancel",fim);
    r.querySelector("#sv").onclick=ev=>{
      const o=lis().map(e=>curto(e.dataset.o)).slice(0,60);if(o.join()===ls.map(l=>curto(l.id)).slice(0,60).join()){close();return}
      comBotao(ev.currentTarget,"Guardando…",async()=>{const {error}=await sb.auth.updateUser({data:{ordem:o}});if(error)throw error;
        S.ordem=o;localStorage.setItem(chaveOrdem(),JSON.stringify(o));S.lists=[...emOrdem(minhas()),...S.lists.filter(l=>l.deleted_at||l.arquivo)];V_.em=S.lists[0]?.id;close();renderHub();toast("Ordem guardada.")},r.querySelector("#er"))};
  });
}
function openGuardadas(){
  const arqs=S.lists.filter(l=>l.arquivo),fora=S.lists.filter(l=>l.deleted_at&&restam(l)>0);
  openSheet("Guardadas",`${arqs.length?`<h3 class="mon">Cópias que guardei ao sair</h3><ul class="pess">${arqs.map(l=>`<li class="arq ${cor(l.color)}"><button class="itb" type="button" data-arq="${esc(l.id)}"><span class="tx"><b>${esc(l.name)}</b><small>até ${esc(fmtShort(l.created_at.slice(0,10)))} ${esc(l.created_at.slice(0,4))}, só leitura</small></span><span aria-hidden="true">›</span></button></li>`).join("")}</ul>`:""}
  ${fora.length?`<h3 class="mon" style="margin-top:18px">Excluídas</h3><ul class="pess">${fora.map(l=>`<li><span class="tx"><b>${esc(l.name)}</b><small>${pl(restam(l),"dia","dias")} para recuperar</small></span><button class="btn" type="button" data-volta="${esc(l.id)}">Recuperar</button></li>`).join("")}</ul>`:""}`,(r,close)=>{
    r.querySelectorAll("[data-arq]").forEach(b=>b.onclick=()=>{close();irPara(b.dataset.arq)});
    r.querySelectorAll("[data-volta]").forEach(b=>b.onclick=()=>comBotao(b,"Recuperando…",async()=>{await rpc("restore_listinha",{p_listinha:b.dataset.volta});V_.em=b.dataset.volta;close();await loadHub();toast("Listinha recuperada.")}));
  });
}

/* ---------- o carrossel ---------- */
const V_={em:null,pal:null,albs:[],passo:200,cw:240,ent:0,perto:-1,moveu:false,ponta:false,arr:null,estreou:false};
const N_=()=>V_.albs.length;
function renderHub(){
  const el=$("#v-hub");
  const topo=`<header class="htop">${minhas().length>1?`<button class="ord" id="btnOrdem" type="button" aria-label="Mudar a ordem das listinhas">${ic("Ordem",8)}Ordem</button>`:""}<div class="logo${V_.estreou?"":S.lists?" desenha":" espera"}">${LOGO}<small class="arroba">${S.perfil?"@"+esc(S.perfil.username):"&nbsp;"}</small></div>${S.perfil?`<button class="eu" id="btnEu" type="button" aria-label="Meu perfil">${av(S.perfil)}</button>`:""}</header>`;
  const liga=()=>{const e=el.querySelector("#btnEu");if(e)e.onclick=openPerfil;const o=el.querySelector("#btnOrdem");if(o)o.onclick=openOrdem};
  if(!S.lists){V_.pal=null;if(poe(el,topo+(S.failed?`<div class="notice"><b>Não consegui abrir suas listinhas</b>Confere a internet e recarrega a página.</div>`:`<div class="loading">Abrindo suas listinhas…</div>`)))liga();return}
  const ls=minhas(),arqs=S.lists.filter(l=>l.arquivo).length,fora=S.lists.filter(l=>l.deleted_at&&restam(l)>0).length;
  const corpo=S.convites.map(c=>`<div class="chega">${av({name:c.by_name,avatar:c.by_avatar})}<span><b>${esc(c.name)}</b><br>${esc(c.by_name||"Alguém")} convidou você. ${c.full_history?"Você vai ver tudo o que já está guardado.":"Você vai ver o que for guardado depois da sua entrada."}</span><button class="btn pri" type="button" data-sim="${esc(c.id)}">Entrar</button><button class="btn" type="button" data-nao="${esc(c.id)}">Recusar</button></div>`).join("")+
  `<div class="tit"><h1>Minhas listinhas</h1></div><div class="pal" tabindex="0" role="group" aria-label="Suas listinhas, deslize para o lado"><div class="tri"><div class="palco">${ls.map(l=>`<div class="alb ${cor(l.color)}"><div class="incl"><i class="cc"></i><i class="pgs1"></i><button class="capa" type="button" data-l="${esc(l.id)}" aria-label="Abrir ${esc(l.name)}, ${genteN(l)}">${miolo(l,true)}</button></div></div>`).join("")}<div class="alb novo"><button class="capa" type="button" id="nova"><span>${ic("Mais")}Nova listinha</span></button></div></div>${"<i></i>".repeat(ls.length+1)}</div></div>
  <div class="pe"><div class="pts" aria-hidden="true">${"<i></i>".repeat(ls.length+1)}</div><p aria-live="polite"></p><div class="bts"></div>${arqs||fora?`<button class="liga" type="button" id="btnGuard">${junta([arqs&&pl(arqs,"cópia guardada","cópias guardadas"),fora&&pl(fora,"excluída","excluídas")].filter(Boolean))}</button>`:""}</div>`;
  const chave=corpo+topo.replace(" desenha","")+JSON.stringify(ls.map(l=>[l.ideias,l.mems,l.created_by,l.role]));
  // As fotos entram no lugar sem refazer a tela: quem está passando os caderninhos não é interrompido.
  const fotos=()=>ls.forEach((l,i)=>poe(V_.albs[i].querySelector(".fi"),fotoDe(l)));
  if(el._h===chave&&V_.pal?.isConnected){fotos();return}
  const estreia=!V_.estreou&&!S.g;el._h=chave;el.innerHTML=topo+corpo;liga();
  V_.pal=el.querySelector(".pal");V_.albs=[...el.querySelectorAll(".alb")];V_.perto=-1;V_.ls=ls;fotos();
  el.querySelectorAll("[data-l]").forEach((b,i)=>b.onclick=()=>toca(i,()=>irPara(b.dataset.l)));
  el.querySelector("#nova").onclick=()=>toca(ls.length,()=>openListaForm(null));
  const gd=el.querySelector("#btnGuard");if(gd)gd.onclick=openGuardadas;
  el.querySelectorAll("[data-sim]").forEach(b=>b.onclick=()=>comBotao(b,"Entrando…",async()=>{const l=await rpc("answer_invite",{p_invite:b.dataset.sim,p_accept:true});await loadHub();irPara(l)}));
  el.querySelectorAll("[data-nao]").forEach(b=>b.onclick=()=>comBotao(b,"Recusando…",async()=>{await rpc("answer_invite",{p_invite:b.dataset.nao,p_accept:false});await loadHub()}));
  ligaPal();centra(V_.em);
  if(estreia){V_.estreou=true;if(!reduced()){const t0=performance.now(),f=t=>{const k=Math.min(1,Math.max(0,(t-t0)/1000));V_.ent=Math.pow(1-k,4)*1.5;pinta();if(k<1)requestAnimationFrame(f)};V_.ent=1.5;requestAnimationFrame(f)}}
}
function toca(i,abre){if(V_.moveu)return;if(i!==V_.perto)passa(i);else abre()}
function medir(){
  const P=V_.pal,W=P?.clientWidth,h=P?.clientHeight;if(!W||!h)return false;
  const cw=Math.round(Math.max(130,Math.min(W*.7,(h-64)/1.42,W<700?330:460))),el=$("#v-hub");V_.cw=cw;V_.passo=Math.round(cw*.92);
  el.style.setProperty("--cw",cw+"px");el.style.setProperty("--ch",Math.round(cw*1.42)+"px");
  P.querySelector(".palco").style.width=W+"px";P.querySelector(".tri").style.width=W+(N_()-1)*V_.passo+"px";P.querySelectorAll(".tri>i").forEach((s,i)=>s.style.left=i*V_.passo+"px");
  // O título fica no meio do vão entre o topo e o caderninho, seja qual for a altura da tela.
  const t=el.querySelector(".tit"),ini=t.previousElementSibling,de=ini.offsetTop+ini.offsetHeight,ate=P.offsetTop+(h-cw*1.42)/2-4;
  t.style.transform=`translateY(${Math.max(0,Math.round((de+ate-t.offsetHeight)/2-t.offsetTop))}px)`;return true;
}
// Põe uma listinha no meio, sem animar.
function centra(id){
  if(!V_.pal||!medir())return;const i=id==="nova"?V_.ls.length:Math.max(0,V_.ls.findIndex(l=>l.id===id));
  V_.pal.scrollLeft=i*V_.passo;pinta();
}
const capaNoHub=id=>$("#v-hub").querySelector(`.capa[data-l="${CSS.escape(id)}"]`);
function pinta(){
  const P=V_.pal;if(!P)return;const p=P.scrollLeft/V_.passo,w=V_.cw,ate=Math.max(1.75,P.clientWidth/2/(w+22)+.6);
  V_.albs.forEach((e,i)=>{const d=i-p+V_.ent,a=Math.abs(d),m=Math.min(a,1),c=Math.max(-1,Math.min(1,d));
    e.style.transform=`translateX(${d*(w+22)}px) translateZ(${-m*60}px) rotateY(${-c*16}deg)`;e.style.zIndex=100-Math.round(a*10);if(!fimAbre)e.style.visibility=a>ate?"hidden":""});
  const j=Math.max(0,Math.min(N_()-1,Math.round(p)));if(j===V_.perto)return;
  V_.albs[V_.perto]?.classList.remove("meio");V_.perto=j;V_.albs[j].classList.add("meio");
  const el=$("#v-hub"),l=V_.ls[j];V_.em=l?l.id:"nova";
  el.querySelectorAll(".pts i").forEach((x,i)=>x.classList.toggle("on",i===j));V_.albs.forEach((e,i)=>e.querySelector(".capa").tabIndex=i===j?0:-1);
  el.querySelector(".pe p").textContent=l?`${pl(l.ideias,"ideia","ideias")}, ${pl(l.mems,"memória","memórias")}`:V_.ls.length?"Para outro grupo, outro caderno":"Crie a primeira. Pode ser só sua, do casal, da família, dos amigos ou de uma viagem.";
  const bts=el.querySelector(".bts");bts.innerHTML=l?(l.created_by===S.me&&l.role==="admin"?`<button class="btn" type="button">Trocar capa</button>`:""):`<button class="btn pri" type="button">Criar listinha</button>`;
  const b=bts.querySelector("button");if(b)b.onclick=()=>openListaForm(l||null);
}
function passa(i){
  i=Math.max(0,Math.min(N_()-1,i));const P=V_.pal,de=P.scrollLeft,pr=i*V_.passo,t0=performance.now();if(reduced()){P.scrollLeft=pr;pinta();return}
  P.classList.add("arrasta");const f=t=>{if(P!==V_.pal)return;if(V_.arr)return;const k=Math.min(1,Math.max(0,(t-t0)/520));P.scrollLeft=de+(pr-de)*(1-Math.pow(1-k,4));if(k<1)requestAnimationFrame(f);else P.classList.remove("arrasta")};requestAnimationFrame(f);
}
function ligaPal(){
  const P=V_.pal;let q=false;P.addEventListener("scroll",()=>{if(q)return;q=true;requestAnimationFrame(()=>{q=false;if(P===V_.pal)pinta()})},{passive:true});
  const solta=()=>{const s=V_.albs[V_.perto]?.style;for(const k of ["--rx","--ry","--lx","--ly"])s?.removeProperty(k)};
  // O caderninho inclina de leve na direção do dedo ou do mouse.
  const incl=e=>{const a=V_.albs[V_.perto];if(reduced()||!a)return;const r=P.getBoundingClientRect(),w=V_.cw,x=(e.clientX-r.left-r.width/2)/w,y=(e.clientY-r.top-r.height/2)/(w*1.42);
    if(Math.abs(x)<.56&&Math.abs(y)<.56){a.style.setProperty("--rx",x*15+"deg");a.style.setProperty("--ry",-y*11+"deg");a.style.setProperty("--lx",(x+.5)*100+"%");a.style.setProperty("--ly",(y+.5)*100+"%")}else solta()};
  P.addEventListener("pointerdown",e=>{V_.moveu=false;incl(e);if(e.pointerType==="mouse"&&e.button===0)V_.arr={x:e.clientX,s:P.scrollLeft,u:e.clientX,v:0}});
  P.addEventListener("pointermove",e=>{const a=V_.arr;if(!a){if(e.pointerType==="mouse")incl(e);return}
    const dx=e.clientX-a.x;if(Math.abs(dx)>5&&!V_.moveu){V_.moveu=true;solta();P.classList.add("arrasta");P.setPointerCapture(e.pointerId)}
    if(V_.moveu){a.v=a.v*.6+(e.clientX-a.u)*.4;a.u=e.clientX;P.scrollLeft=a.s-dx}});
  const fim=()=>{const a=V_.arr;V_.arr=null;if(a&&V_.moveu){const b=Math.round(a.s/V_.passo),i=Math.round((P.scrollLeft-a.v*9)/V_.passo);passa(Math.max(b-1,Math.min(b+1,i)));setTimeout(()=>V_.moveu=false,30)}};
  P.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")solta();fim()});P.addEventListener("pointercancel",()=>{solta();fim()});P.addEventListener("pointerleave",solta);
  P.addEventListener("keydown",e=>{const i={ArrowRight:V_.perto+1,ArrowLeft:V_.perto-1,Home:0,End:N_()-1}[e.key];if(i===undefined)return;e.preventDefault();passa(i)});
}
let tamHub="";
new ResizeObserver(()=>{const P=V_.pal;if(P&&P.clientHeight){const t=P.clientWidth+"x"+P.clientHeight;if(t!==tamHub){tamHub=t;const em=V_.em;centra(em)}}marcaAba()}).observe($("#v-hub"));

/* ---------- criar e editar listinha, com a capa ao vivo ---------- */
function openListaForm(g){
  const e={color:g?.color||"coral"},k=g?.cover_crop?{x:50,y:50,z:1,...g.cover_crop}:{x:50,y:50,z:1};let arquivo=null,busy=false;
  openSheet(g?"Capa e nome da listinha":"Nova listinha",`<div class="prev"><div class="${cor(e.color)}"><div class="capa">${miolo({name:g?.name||"Nome dela",n:g?.n||S.g&&S.membros.length||1,cover_path:g?.cover_path})}</div></div></div>
  <label class="f" style="margin-top:0">Foto</label><div class="fts" id="ft"><label class="arq"><input type="file" id="lf" accept="image/*" aria-label="Escolher uma foto do celular">${ic("Mais",8)}<span>Do celular</span></label></div>
  <div id="lc" ${g?.cover_path?"":"hidden"}><p class="hint">Arraste a foto no caderninho para enquadrar.</p><label class="f" for="lz">Zoom</label><input class="zoom" type="range" id="lz" min="1" max="3" step="0.01"></div>
  <label class="f">Cor</label><div class="cores" role="group" aria-label="Cor">${CORES.map(([c,n])=>`<button class="cor-${c}" type="button" data-c="${c}" aria-label="${n}" aria-pressed="${c===e.color}"></button>`).join("")}</div>
  <label class="f" for="ln">Nome</label><input class="t" id="ln" maxlength="60" value="${esc(g?.name||"")}" placeholder="Ex.: Família, Viagem pro Chile, Só minha">
  <label class="f" for="ld">Descrição</label><textarea class="t" id="ld" maxlength="280" placeholder="Opcional">${esc(g?.description||"")}</textarea>
  <label class="marca" id="lpq" ${g?.cover_path?"":"hidden"}><input type="checkbox" id="lp" ${g?.invite_cover?"checked":""}><span>Mostrar a capa no convite. Quem tiver o link vê essa foto antes de entrar.</span></label>
  <p class="erro" id="er" role="alert"></p><div class="actions pe1"><button class="btn pri" type="button" id="sv">${g?"Salvar":"Criar listinha"}</button></div>`,(r,close)=>{
    const pv=r.querySelector(".prev>div"),fo=pv.querySelector(".foto"),ft=r.querySelector("#ft"),centro=enquadrar(fo,r.querySelector("#lz"),k);
    const temFoto=()=>{r.querySelector("#lc").hidden=r.querySelector("#lpq").hidden=false;fo.classList.add("solta")};if(g?.cover_path)temFoto();
    const marca=b=>ft.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));
    const cola=url=>{const i=document.createElement("img");i.alt="";i.src=url;fo.querySelector(".fi").replaceChildren(i);centro();temFoto();
      A(fo,[{transform:"translateY(-46px) scale(1.24) rotate(9deg)",opacity:0},{opacity:1,offset:.35},{transform:"rotate(-1.4deg)",opacity:1}],{duration:620,easing:"cubic-bezier(.3,1.3,.5,1)"})};
    const poeFoto=(url,b,topo)=>{const x=document.createElement("button"),i=document.createElement("img");x.type="button";x.setAttribute("aria-label","Usar esta foto");x.setAttribute("aria-pressed","false");i.alt="";i.src=url;x.append(i);x.onclick=()=>b(x);topo?ft.children[0].after(x):ft.append(x);return x};
    r.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{e.color=b.dataset.c;pv.className=cor(e.color);r.querySelectorAll("[data-c]").forEach(o=>o.setAttribute("aria-pressed",String(o===b)))});
    r.querySelector("#ln").oninput=ev=>pv.querySelector(".ct b").textContent=ev.target.value||"Nome dela";
    r.querySelector("#lf").onchange=ev=>{const f=ev.target.files[0];ev.target.value="";if(!f)return;if(!f.type.startsWith("image/")){toast("Escolhe uma foto.");return}
      const u=URL.createObjectURL(f),usa=x=>{arquivo=f;cola(u);marca(x)};usa(poeFoto(u,usa,true))};
    // As fotos que já estão nas memórias também servem de capa.
    if(g)(async()=>{
      const {data}=await sb.from("media").select("path,thumb_path,memories!inner(listinha_id)").eq("memories.listinha_id",g.id).eq("kind","photo").order("created_at",{ascending:false}).limit(24);if(!data?.length)return;
      await signMissing(data.flatMap(m=>[m.path,m.thumb_path]));if(!r.isConnected)return;
      for(const m of data){if(!blob(m.path))continue;const url=blob(m.thumb_path||m.path)||blob(m.path);
        poeFoto(url,async x=>{const vez=marca.vez=(marca.vez||0)+1;marca(x);cola(url);const sv=r.querySelector("#sv");sv.disabled=true;
          try{const f=await fetch(blob(m.path));if(!f.ok)throw 0;const b=await f.blob();if(vez===marca.vez)arquivo=b}catch(_){if(vez===marca.vez){arquivo=null;toast("Não consegui abrir essa foto. Tenta outra.")}}
          if(vez===marca.vez)sv.disabled=false})}
    })().catch(()=>{});
    r.querySelector("#sv").onclick=ev=>{
      const er=r.querySelector("#er"),name=r.querySelector("#ln").value.trim(),description=r.querySelector("#ld").value.trim()||null;
      if(!name){er.textContent="Dá um nome pra listinha.";r.querySelector("#ln").focus();treme(r.querySelector("#ln"));return}
      busy=true;comBotao(ev.currentTarget,"Salvando…",async()=>{
        try{
          const novo=!g,id=g?g.id:await rpc("create_listinha",{p_name:name,p_description:description,p_color:e.color});
          if(novo)g={id,name,color:e.color};
          const muda=novo?{}:{name,description,color:e.color};let semCapa=false;const antiga=g.cover_path;
          if(arquivo||g.cover_path){try{
            const fonte=arquivo||await (await fetch(blob(g.cover_path))).blob();
            if(arquivo){const {full}=await resizeImage(arquivo);const p=`${id}/capa-${uid()}.jpg`;
              const {error}=await sb.storage.from("media").upload(p,full,{contentType:"image/jpeg",cacheControl:"31536000"});if(error)throw error;muda.cover_path=p}
            muda.cover_crop={x:Math.round(k.x),y:Math.round(k.y),z:Math.round(k.z*100)/100};
            muda.invite_cover=r.querySelector("#lp").checked?await fotoPequena(fonte,480,360,k):null;
          }catch(_){semCapa=true;delete muda.cover_path;delete muda.cover_crop;if(!r.querySelector("#lp").checked)muda.invite_cover=null}}
          if(Object.keys(muda).length){const {data,error}=await sb.from("listinhas").update(muda).eq("id",id).select("id");if(error)throw error;if(!data.length)throw new Error("SEM_PERMISSAO")}
          if(muda.cover_path&&antiga)try{await removeFiles([antiga])}catch(_){}
          busy=false;V_.em=id;close();await loadHub();if(novo)irPara(id);else scheduleLoad(0);
          toast(semCapa?"Salvei a listinha, mas a capa não subiu. Tenta a foto de novo.":novo?"Listinha criada!":"Listinha atualizada.");
        }finally{busy=false}
      },er)};
  },{busy:()=>busy});
}
