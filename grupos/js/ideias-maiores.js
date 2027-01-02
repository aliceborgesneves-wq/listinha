"use strict";
/* ---------- ideia maior: uma viagem, uma festa, uma casa, com outras ideias dentro ----------
   É uma linha de items com is_list. As de dentro apontam para ela em parent_id, e list_cats guarda a barra
   de categorias dela. A página de dentro é a própria lista (renderLista), com S.dentro dizendo de quem é. */
const PILHA=`<svg class="pilha" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M8 5.2C8 3.6 8.8 3 10.2 3H22c1.700 0 2.800 1 2.800 2.700v11.500c0 1.500-.7 2.300-2.200 2.300"/><rect x="3" y="8" width="17" height="17" rx="4" fill="#fffefb"/><path d="M7.500 14h8M7.500 19h5"/></svg>`;
const maiores=()=>S.items.filter(i=>i.is_list);
// Quem não enxerga a ideia maior (entrou depois, por exemplo) vê as de dentro soltas na lista.
const paiDe=it=>it.parent_id&&S.items.find(i=>i.id===it.parent_id&&i.is_list)||null;
const maiorAberta=()=>S.dentro&&S.items.find(i=>i.id===S.dentro&&i.is_list)||null;
const dentroDe=g=>S.items.filter(i=>i.parent_id===g.id);
const catsDe=g=>{const usa=new Set(dentroDe(g).map(i=>i.category_id)),l=(g.list_cats||[]).map(cat).filter(Boolean);return [...l,...S.cats.filter(c=>usa.has(c.id)&&!l.includes(c))]};
function linhaMaior(g){
  const c=cat(g.category_id),l=dentroDe(g),n=l.filter(i=>!isDone(i)).length;
  return `<li class="it cl maior"><button class="itb" type="button" data-open="${esc(g.id)}">${PILHA}<span class="tx"><b><span class="gr">${esc(g.title)}</span></b><small>${c?esc(c.emoji+" "+c.name)+" · ":""}${!l.length?"vazia ainda":n?pl(n,"ideia","ideias")+" dentro":"tudo feito"}</small></span><span class="seta" aria-hidden="true">${ic("Volta",8)}</span></button></li>`;
}

/* ---------- entrar e sair: a página tem endereço, então o botão voltar do celular também funciona ---------- */
let alvo=null,veio=false,vez=0;
const endereco=id=>history.replaceState(null,"","#/l/"+S.g.id+(id?"/"+id:""));
function abreMaior(id){
  if(S.tab!=="lista")vaiTab("lista");
  if(S.dentro===id)return;
  if(S.dentro){endereco(id);rota()}else{veio=true;irPara(S.g.id+"/"+id)}
}
function voltaLista(){if(veio)history.back();else{endereco(null);rota()}}
function zeraDentro(id=null){vez++;alvo=S.dentro=id;S.fora=null;veio=false}
// Volta para a lista sem animação: a ideia maior deixou de existir ou a pessoa foi escrever fora dela.
function soltaDentro(){const f=S.fora;zeraDentro();Object.assign(S,{filter:f?.filter||"all",showDone:!!f?.showDone});endereco(null)}
async function mudaDentro(id){
  fechaTudo();baloes(false);alvo=id;const eu=++vez,el=corpoDe("lista"),livro=$("#livro");
  document.querySelectorAll(".abrindo").forEach(e=>e.remove());
  const linha=i=>el.querySelector(`[data-open="${CSS.escape(i||"")}"]`)?.closest(".it"),anima=S.tab==="lista"&&ready()&&!reduced()&&!fimAba;
  const caixa=e=>{const a=e.getBoundingClientRect(),b=livro.getBoundingClientRect();return `inset(${Math.max(0,a.top-b.top)}px ${Math.max(0,b.right-a.right-8)}px ${Math.max(0,b.bottom-a.bottom)}px ${Math.max(0,a.left-b.left-8)}px round 12px)`};
  const folha=()=>{const p=document.createElement("i");p.className="abrindo";livro.append(p);return p};
  const troca=()=>{
    const y=id?0:S.fora?.y||0;if(id&&!S.dentro)S.fora={filter:S.filter,showDone:S.showDone,y:el.scrollTop};
    const f=id?null:S.fora;Object.assign(S,{dentro:id,filter:f?.filter||"all",showDone:!!f?.showDone});if(!id){S.fora=null;veio=false}
    $("#abas").classList.remove("curta");renderAll();el.scrollTop=y;ultimoY=y;rolou();
  };
  if(!anima){troca();return}
  if(id){
    // A linha tocada cresce e vira a página.
    const l=linha(id),p=folha();
    await A(p,l&&naTela(l)?[{clipPath:caixa(l),opacity:.4},{opacity:1,offset:.3},{clipPath:"inset(0px 0px 0px 0px round 0px)",opacity:1}]:[{opacity:0},{opacity:1}],{duration:300,easing:"cubic-bezier(.3,.1,.2,1)",fica:1});
    if(eu!==vez){p.remove();return}
    troca();A(p,[{opacity:1},{opacity:0}],{duration:180,fica:1}).then(()=>p.remove());
    A($(".tt"),[{opacity:0,transform:"translateY(16px)"},{opacity:1,transform:"none"}],{duration:360});desdobra(el.querySelectorAll(".chip"),40,24,320);desdobra(el.querySelectorAll(".it"),90);
    $("#btnVolta").focus({preventScroll:true});
  }else{
    // Na volta, a página encolhe para a linha de onde saiu.
    const de=S.dentro,p=folha();troca();const l=linha(de);
    A(p,l&&naTela(l)?[{clipPath:"inset(0px 0px 0px 0px round 0px)",opacity:1},{opacity:1,offset:.6},{clipPath:caixa(l),opacity:0}]:[{opacity:1},{opacity:0}],{duration:320,easing:"cubic-bezier(.4,.05,.3,1)",fica:1}).then(()=>p.remove());
    l?.querySelector(".itb").focus({preventScroll:true});
  }
}

/* ---------- criar ---------- */
const EMOJIS=[[/^com(er|ida)|jant|restaur|cozin/,"🍝"],[/pass|trilh|conhec/,"🎟️"],[/esport|corr|pedal/,"⚽"],[/compr/,"🛍️"],[/film|seri|cinema/,"🎬"],[/mala|levar/,"🧳"],[/musi|show/,"🎵"],[/convid|gente|amig/,"👥"],[/decor/,"🎈"],[/conser|arrum/,"🔧"],[/viag/,"✈️"],[/fest/,"🎉"],[/casa/,"🏡"],[/praia/,"🏖️"],[/livro/,"📚"],[/hotel|dorm/,"🛏️"]];
const emojiDe=n=>(EMOJIS.find(([r])=>r.test(liso(n)))||[0,"✨"])[1];
// As categorias são as da própria listinha: "Comer" usa "Comer e beber" se já existir, em vez de criar outra parecida.
const catParecida=n=>{const p=liso(n).slice(0,5),limpo=c=>liso(c.name).replace(/^em /,"");return S.cats.find(c=>limpo(c)===liso(n))||S.cats.find(c=>limpo(c).startsWith(p))};
async function garanteCat(nome,emoji){
  const ja=S.cats.find(c=>liso(c.name)===liso(nome));if(ja)return ja;
  const c={id:uid(),name:nome,emoji:emoji||emojiDe(nome),sort:S.cats.reduce((m,x)=>Math.max(m,x.sort??0),-1)+1,created_at:new Date().toISOString()};
  await save("categories",c);if(!S.cats.some(x=>x.id===c.id))S.cats.push(c);return c;
}
// A própria lista entra numa categoria da listinha que combina com o nome, se já tiver uma.
const PALPITES_LISTA=[["Viagens",/\b(viag|viaj|ferias)/],["Festas",/\b(festa|aniversario|casamento)/],["Casa",/\b(casa|varanda|sala|cozinha|quarto)\b/]];
const palpite=(t,l)=>{const p=l.find(([,r])=>r.test(liso(t)));return p&&catParecida(p[0])?.id||null};
function openNovaLista(){
  // marc = categorias tocadas. quais = ideias escolhidas: a categoria delas entra junto. novas = categorias que só nascem quando a lista é criada.
  const gid=S.g.id,id=uid(),marc=new Set(),quais=new Set(),novas=[];let busy=false;
  const soltas=()=>sortedItems().filter(i=>!i.is_list&&!paiDe(i)&&!isDone(i)),escolhidas=()=>soltas().filter(i=>quais.has(i.id));
  openSheet("Lista de ideias",`<label class="f" for="gt">Nome</label><input class="t" id="gt" maxlength="140" autofocus autocomplete="off" placeholder="Ex.: Viagem a Buenos Aires">
  <label class="f">Categorias</label><div class="catgrid" id="gc"></div><div class="catadd" id="ga" hidden><input class="t" id="gn" maxlength="40" aria-label="Nome da categoria" placeholder="Ex.: Praias" autocomplete="off" enterkeyhint="done" style="flex:1"><button class="btn" type="button" id="go">Criar</button></div>
  ${soltas().length?`<button class="linhao" type="button" id="gq">${ic("Lista")}<span><b></b><small></small></span><span class="seta" aria-hidden="true">${ic("Volta",8)}</span></button>`:""}
  <div class="actions pe1"><button class="btn pri" type="button" id="cr">Criar lista</button></div>`,(r,close)=>{
    const $r=s=>r.querySelector(s),ti=$r("#gt"),go=$r("#cr"),gn=$r("#gn"),gq=$r("#gq");
    const daIdeia=()=>new Set(escolhidas().map(i=>i.category_id));
    const desenha=()=>{
      const l=escolhidas(),usa=daIdeia(),n=l.length,bot=(k,t,on)=>`<button type="button" data-c="${esc(k)}" aria-pressed="${on}">${esc(t)}</button>`;
      $r("#gc").innerHTML=S.cats.map(c=>bot(c.id,c.emoji+" "+c.name,marc.has(c.id)||usa.has(c.id))).join("")+novas.map(x=>bot("nova:"+x,emojiDe(x)+" "+x,marc.has("nova:"+x))).join("")+`<button type="button" class="catnew" aria-expanded="${!$r("#ga").hidden}">＋ Nova categoria</button>`;
      r.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{if(busy)return;const k=b.dataset.c;
        if(usa.has(k)){toast("Tem ideia escolhida nessa categoria.");return}marc.has(k)?marc.delete(k):marc.add(k);b.setAttribute("aria-pressed",String(marc.has(k)))});
      const nv=$r(".catnew");nv.onclick=()=>{const a=$r("#ga");a.hidden=!a.hidden;nv.setAttribute("aria-expanded",String(!a.hidden));if(!a.hidden)gn.focus()};
      if(gq){gq.querySelector("b").textContent=n?pl(n,"ideia escolhida","ideias escolhidas"):"Adicionar ideias que já existem";
        gq.querySelector("small").textContent=n?l.slice(0,2).map(i=>i.title).join(", ")+(n>2?" e mais "+(n-2):""):pl(soltas().length,"ideia solta","ideias soltas")+" na lista"}
      if(!busy)go.textContent=n?"Criar com "+pl(n,"ideia","ideias"):"Criar lista"};
    const cria=()=>{const n=gn.value.trim();if(!n){toast("Escreve o nome da categoria.");gn.focus();treme(gn);return}
      const ja=S.cats.find(c=>liso(c.name)===liso(n)),nova=novas.find(x=>liso(x)===liso(n));if(!ja&&!nova)novas.push(n);marc.add(ja?ja.id:"nova:"+(nova||n));
      gn.value="";$r("#ga").hidden=true;desenha();$r(".catnew").focus({preventScroll:true})};
    gn.onkeydown=ev=>{if(ev.key==="Enter"&&!ev.isComposing){ev.preventDefault();cria()}};$r("#go").onclick=cria;
    if(gq)gq.onclick=()=>{if(!busy)openQuais(soltas,quais,marc,desenha)};
    desenha();
    go.onclick=()=>{
      const t=ti.value.trim();if(!t){toast("Dá um nome primeiro.");ti.focus();treme(ti);return}
      // O nome de categoria que ficou escrito no campo também vale.
      if(gn.value.trim())cria();
      const ids=escolhidas().map(i=>i.id);busy=true;comBotao(go,"Criando…",async()=>{
        try{
          // Os ids não mudam: se a internet cair no meio, tentar de novo não repete nada.
          const feitas=new Map();for(const x of novas)if(marc.has("nova:"+x))feitas.set("nova:"+x,(await garanteCat(x)).id);
          const usa=daIdeia(),tem=new Set([...marc].map(k=>feitas.get(k)||k).concat([...usa])),list_cats=S.cats.filter(c=>tem.has(c.id)).map(c=>c.id);
          const g={listinha_id:gid,id,title:t,category_id:palpite(t,PALPITES_LISTA),is_list:true,list_cats,created_at:new Date().toISOString()};
          await save("items",g);
          for(let i=0;i<ids.length;i+=100){const {error}=await sb.from("items").update({parent_id:id}).in("id",ids.slice(i,i+100));if(error){toast("A lista foi criada, mas as ideias não entraram. Toca em Criar de novo.");throw error}}
          if(S.g?.id===gid)await loadAll();if(S.g?.id!==gid)return;
          if(!S.items.some(i=>i.id===id))S.items.push(g);ids.forEach(i=>trocaPai(i,id));
          busy=false;close();abreMaior(id);
        }catch(_){}finally{busy=false}
      }).then(()=>{if(go.isConnected)desenha()});
    };
  },{busy:()=>busy});
}
// As ideias soltas da listinha, para marcar quais entram. As das categorias já marcadas vêm primeiro.
function openQuais(soltas,quais,marc,muda){
  const l=soltas(),cs=S.cats.filter(c=>l.some(i=>i.category_id===c.id));let filtro="all";
  openSheet("Quais entram?",`<div class="chips" role="toolbar" aria-label="Filtrar">${[["all","Tudo"],...cs.map(c=>[c.id,c.emoji+" "+c.name])].map(([k,n])=>`<button class="chip" type="button" data-f="${esc(k)}" aria-pressed="${k==="all"}">${esc(n)}</button>`).join("")}</div><div class="quais"></div>
  <div class="actions pe1"><button class="btn pri" type="button" id="pr">Pronto</button></div>`,(r,close)=>{
    const ul=r.querySelector(".quais"),pr=r.querySelector("#pr"),rotulo=()=>pr.textContent=quais.size?"Pronto, "+pl(quais.size,"ideia","ideias"):"Pronto";
    const linha=i=>{const c=cat(i.category_id);return `<button type="button" data-i="${esc(i.id)}" aria-pressed="${quais.has(i.id)}"><i class="qd">${ic("Visto",11)}</i><span><b>${esc(i.title)}</b><small>${c?esc(c.emoji+" "+c.name):"Sem categoria"}</small></span></button>`};
    const desenha=()=>{const v=l.filter(i=>filtro==="all"||i.category_id===filtro),a=v.filter(i=>marc.has(i.category_id)),o=v.filter(i=>!marc.has(i.category_id));
      ul.innerHTML=(a.length?`<h3>Das categorias marcadas</h3>${a.map(linha).join("")}`:"")+(o.length?(a.length?"<h3>Outras ideias</h3>":"")+o.map(linha).join(""):"");
      ul.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{const k=b.dataset.i,on=!quais.has(k);on?quais.add(k):quais.delete(k);b.setAttribute("aria-pressed",String(on));rotulo()})};
    r.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{filtro=b.dataset.f;r.querySelectorAll("[data-f]").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));desenha()});
    pr.onclick=close;desenha();rotulo();
  },{volta:true,onClose:muda});
}

/* ---------- categorias da ideia maior ---------- */
async function mudaMaior(g,novo){const antes={...g};await save("items",{...g,...novo},antes);Object.assign(S.items.find(i=>i.id===g.id)||{},novo)}
function openCatDentro(){
  const g=maiorAberta();if(!g)return;const tem=catsDe(g),outras=S.cats.filter(c=>!tem.includes(c)&&c.id!==g.category_id);
  openSheet("Nova categoria",`<label class="f" for="cn">Como vai chamar?</label><div class="catadd"><input class="t em" id="ce" maxlength="4" placeholder="✨" aria-label="Emoji"><input class="t" id="cn" maxlength="40" autofocus autocomplete="off" placeholder="Ex.: Praias" style="flex:1"><button class="btn pri" type="button" id="co">Criar</button></div>
  ${outras.length?`<label class="f">Ou use uma que vocês já têm</label><div class="catgrid">${outras.map(c=>`<button type="button" data-c="${esc(c.id)}">${esc(c.emoji)} ${esc(c.name)}</button>`).join("")}</div>`:""}`,(r,close)=>{
    const poeCat=async c=>{const at=maiorAberta();if(!at){close();return}if(!catsDe(at).includes(c))await mudaMaior(at,{list_cats:[...(at.list_cats||[]).filter(cat),c.id]});S.filter=c.id;close();renderLista()};
    const n=r.querySelector("#cn"),b=r.querySelector("#co");n.onkeydown=ev=>{if(ev.key==="Enter"){ev.preventDefault();b.click()}};
    b.onclick=()=>{const nm=n.value.trim();if(!nm){toast("Escreve o nome da categoria.");n.focus();treme(n);return}comBotao(b,"…",async()=>{try{await poeCat(await garanteCat(nm,r.querySelector("#ce").value.trim()))}catch(_){}})};
    r.querySelectorAll("[data-c]").forEach(x=>x.onclick=async()=>{x.disabled=true;try{await poeCat(cat(x.dataset.c))}catch(_){x.disabled=false}});
  });
}

/* ---------- ajustes da ideia maior ---------- */
function openAjustesMaior(){
  const g=maiorAberta();if(!g)return;const l=dentroDe(g),usa=new Set(l.map(i=>i.category_id)),sel=new Set(catsDe(g).map(c=>c.id));
  openSheet("Ajustes",`<label class="f" for="gt">Nome</label><input class="t" id="gt" maxlength="140" autocomplete="off" value="${esc(g.title)}">
  <label class="f">Categorias de dentro</label><div class="catgrid">${S.cats.filter(c=>c.id!==g.category_id||sel.has(c.id)).map(c=>`<button type="button" data-c="${esc(c.id)}" aria-pressed="${sel.has(c.id)}">${esc(c.emoji)} ${esc(c.name)}</button>`).join("")}</div>
  <div class="actions"><button class="btn pri" type="button" id="sv">Salvar</button>${possoApagar(g)?`<button class="btn danger" type="button" id="df">${l.length?"Desfazer":"Apagar"}</button>`:""}</div><div id="cf"></div>`,(r,close)=>{
    r.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{const c=b.dataset.c,on=!sel.has(c);
      if(!on&&usa.has(c)){toast("Ainda tem ideia nessa categoria.");return}on?sel.add(c):sel.delete(c);b.setAttribute("aria-pressed",String(on))});
    const ti=r.querySelector("#gt"),sv=r.querySelector("#sv"),df=r.querySelector("#df");
    sv.onclick=()=>{const t=ti.value.trim();if(!t){toast("Dá um nome primeiro.");ti.focus();treme(ti);return}
      comBotao(sv,"Salvando…",async()=>{try{const at=maiorAberta()||g,ordem=(at.list_cats||[]).filter(c=>sel.has(c));await mudaMaior(at,{title:t,list_cats:[...ordem,...[...sel].filter(c=>!ordem.includes(c))]});close();renderAll()}catch(_){}})};
    if(df)df.onclick=()=>confirma(r.querySelector("#cf"),l.length?`Desfazer “${g.title}”? ${l.length===1?"A ideia de dentro volta":`As ${l.length} ideias de dentro voltam`} para a lista. Nenhuma é apagada.`:`Apagar “${g.title}” da lista?`,l.length?"Desfazer":"Apagar",async()=>{
      await del("items",g.id);S.items=S.items.filter(i=>i.id!==g.id).map(i=>i.parent_id===g.id?{...i,parent_id:null}:i);close();soltaDentro();renderAll();corpoDe("lista").scrollTop=0;rolou();toast(l.length?"Pronto, as ideias voltaram para a lista.":"Apagada.")});
  });
}
