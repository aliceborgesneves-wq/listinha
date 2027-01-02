"use strict";
/* Corações, memórias, comentários, curtidas, memórias maiores, busca, cópia e cartão. Usa as utilidades de index.html.
   Quem decide o que cada pessoa pode é o banco (supabase/migrations). */

/* ---------- dados ---------- */
// A foto da capa vem sempre primeiro: é ela que aparece em destaque ao abrir a memória.
const capaPrimeiro=m=>{const f=capaMedia(m);if(f&&f!==m.media[0])m.media=[f,...m.media.filter(x=>x!==f)];return m};
const mapMem=({media,memory_notes,memory_comments,memory_people,likes,...r})=>capaPrimeiro({...r,likes:likes||[],date:String(r.date).slice(0,10),
  media:media.sort((a,b)=>a.sort-b.sort||a.created_at.localeCompare(b.created_at)).map(x=>({id:x.path,thumb:x.thumb_path,kind:x.kind,row:x.id,sort:x.sort,by:x.created_by,autor:x.author_name})),
  notes:memory_notes.sort(porData),comments:memory_comments.sort(porData),people:memory_people.map(p=>p.user_id)});
const quando=o=>o.written_at||o.created_at;
const porData=(a,b)=>quando(a).localeCompare(quando(b));
const antesDasContas=o=>!o.created_by&&S.g.created_at&&o.created_at<S.g.created_at;
const autorDe=o=>o.author_name||(o.created_by?nomeDe(o.created_by):antesDasContas(o)?"De antes das contas":"ex-integrante");
// Tudo que alguém escreveu na memória é comentário. O texto que já vinha nela e os relatos de antes entram na mesma conversa.
const conversa=m=>[...(m.text?[{velho:true,k:"texto",text:m.text,created_by:m.created_by,created_at:m.created_at}]:[]),
  ...m.notes.map(n=>({...n,tb:"memory_notes",k:"note_id:"+n.id})),...m.comments.map(n=>({...n,tb:"memory_comments",k:"comment_id:"+n.id}))].sort(porData);
const resumo=m=>conversa(m)[0]?.text||"";
const meuTexto=m=>conversa(m).find(n=>!n.author_name&&n.created_by===S.me)?.text;
const colDe=id=>id&&S.cols.find(c=>c.id===id);
const filhas=c=>S.mems.filter(m=>m.collection_id===c.id).sort((a,b)=>a.date.localeCompare(b.date)||a.created_at.localeCompare(b.created_at));
// A memória maior mostra todas as fotos das menores. Sem capa escolhida, usa a da primeira que tiver foto.
function comoMem(c){
  const fs=filhas(c),media=fs.flatMap(m=>m.media);let cover=c.cover;
  if(!cover||!media.some(x=>x.id===cover.p)){const f=fs.find(m=>temImg(capaMedia(m)));cover=f?{x:50,y:50,z:1,...capaOf(f),p:capaMedia(f).id}:null}
  return {...c,media,cover,category_id:null};
}
function periodo(c){
  const fs=filhas(c),a=c.starts_on||fs[0]?.date,b=c.ends_on||(c.starts_on&&!fs.length?null:fs[fs.length-1]?.date);
  if(!a&&!b)return "";if(!b||a===b)return fmtDate(a||b);if(!a)return "até "+fmtDate(b);
  if(b<a)return fmtDate(a);
  return parseD(a).getFullYear()===parseD(b).getFullYear()?`${fmtShort(a)} a ${fmtShort(b)} de ${parseD(b).getFullYear()}`:`${fmtShort(a)} ${parseD(a).getFullYear()} a ${fmtShort(b)} ${parseD(b).getFullYear()}`;
}
const dataCol=c=>{const fs=filhas(c);return c.ends_on||fs[fs.length-1]?.date||c.starts_on||c.created_at.slice(0,10)};
const genteDe=m=>[...m.people.map(id=>({id,name:nomeDe(id),avatar:membro(id)?.avatar})),...(m.guests||[]).map(name=>({name}))];
const rostos=(g,max=4)=>g.length?`<span class="rostos" role="img" aria-label="${esc(junta(g.map(p=>p.name)))}">${g.slice(0,max).map(p=>av(p)).join("")}${g.length>max?`<span class="av mais1">+${g.length-max}</span>`:""}</span>`:"";
// Uma tela aberta se redesenha quando chega coisa nova, menos enquanto a pessoa escreve ou confirma algo.
function telaViva(ov,html,liga){
  const pg=ov.querySelector(".pg");let ultimo=null;
  const draw=()=>{const h=html();if(h===null||h===ultimo)return;
    if(ultimo!==null&&(pg.querySelector(".confirm")||[...pg.querySelectorAll("textarea,input")].some(i=>i.value&&i.value!==i.defaultValue)||pg.querySelector("button[disabled],.mexendo")))return;
    ultimo=h;const y=pg.scrollTop;pg.innerHTML=h;hidrata(pg);pg.scrollTop=y;liga(pg)};
  // Quem já trocou um pedacinho na tela avisa, para ela não se redesenhar inteira à toa.
  draw.troca=()=>{const igual=html()===ultimo;return ()=>{if(igual)ultimo=html()}};
  draw();S.telas.add(draw);ov._onclose=()=>S.telas.delete(draw);return draw;
}
const falhou=error=>{if(error)throw error};

/* ---------- curtidas ---------- */
// Alvo: "media_id:…", "comment_id:…", "note_id:…" ou "texto", o que já vinha escrito na memória.
const indo=new Map(),filaCurte=new Map();
const alvoLike=k=>{const [c,i]=k.split(":");return {media_id:null,comment_id:null,note_id:null,...(i?{[c]:i}:{})}};
function curtidas(m,k){
  const a=alvoLike(k),l=m.likes.filter(x=>["media_id","comment_id","note_id"].every(c=>(x[c]||null)===a[c])).sort((x,y)=>x.created_at.localeCompare(y.created_at)||x.id.localeCompare(y.id));
  return {eu:indo.get(m.id+k)??l.some(x=>x.user_id===S.me),outros:l.filter(x=>x.user_id!==S.me).map(x=>nomeDe(x.user_id))};
}
function quemCurtiu({eu,outros}){const n=outros.length+(eu?1:0),t=[...outros,...(eu?["você"]:[])];return n>4?`${t.slice(0,2).join(", ")} e mais ${n-2}`:junta(t)}
// Só aparece desenhado depois que alguém curtiu. Sem curtida, o botão existe para teclado e leitor de tela.
// tipo: "mini" (só o número, em cima da miniatura) ou "linha" (com os nomes).
function curteHtml(m,k,tipo,oque){
  const c=curtidas(m,k),n=c.outros.length+(c.eu?1:0),quem=quemCurtiu(c);if(soLeitura())return "";
  return `<span class="curte ${tipo}${n?"":" nada"}" data-m="${esc(m.id)}" data-k="${esc(k)}" data-t="${tipo}" data-o="${esc(oque)}"><button type="button" aria-pressed="${c.eu}" aria-label="Curtir ${esc(oque)}${quem?". Curtido por "+esc(quem):""}">${coracao(' aria-hidden="true"')}${tipo==="mini"&&n?`<b>${n}</b>`:""}</button>${tipo==="linha"&&n?`<small>${esc(quem)}</small>`:""}</span>`;
}
// Marca o que se curte com dois toques. Segurar também curte, mas só nos comentários: nas fotos, arrasta.
const toqueCurte=(m,k,oque)=>soLeitura()?"":` data-cu="${esc(k)}" data-m="${esc(m.id)}" data-o="${esc(oque)}"`;
function redesenhaCurte(id,k){
  const m=S.mems.find(x=>x.id===id);if(!m)return;
  document.querySelectorAll(`.curte[data-k="${CSS.escape(k)}"]`).forEach(e=>{if(e.dataset.m!==id)return;const foco=e.contains(document.activeElement);
    const t=document.createElement("template");t.innerHTML=curteHtml(m,k,e.dataset.t,e.dataset.o);const novo=t.content.firstChild;if(!novo)return;e.replaceWith(novo);if(foco)novo.querySelector("button").focus({preventScroll:true})});
}
function curte(id,k){
  const m=S.mems.find(x=>x.id===id);if(!m||soLeitura())return;
  const chave=id+k,quer=!curtidas(m,k).eu,alvo=alvoLike(k);
  const muda=f=>{const ok=[...S.telas].map(t=>t.troca?.());f();redesenhaCurte(id,k);ok.forEach(o=>o?.())};
  muda(()=>indo.set(chave,quer));
  if(quer)document.querySelectorAll(`.curte[data-k="${CSS.escape(k)}"] svg`).forEach(x=>A(x,[{transform:"scale(.5)"},{transform:"scale(1.25)",offset:.55},{transform:"none"}],{duration:460,easing:mola}));
  // Um pedido de cada vez por alvo: tocar rápido várias vezes termina no último toque.
  const vez=(filaCurte.get(chave)||Promise.resolve()).then(async()=>{
    if(indo.get(chave)!==quer)return;
    if(quer){const {error}=await sb.from("likes").insert({memory_id:id,...alvo});if(error&&error.code!=="23505")throw error}
    else{let q=sb.from("likes").delete().eq("user_id",S.me).eq("memory_id",id);for(const c in alvo)q=alvo[c]?q.eq(c,alvo[c]):q.is(c,null);falhou((await q).error)}
    await loadAll();if(indo.get(chave)===quer&&filaCurte.get(chave)===vez)indo.delete(chave);
  }).catch(()=>{if(filaCurte.get(chave)!==vez)return;muda(()=>indo.delete(chave));toast("Sua curtida não foi. Confere a internet e tenta de novo.")})
    .finally(()=>{if(filaCurte.get(chave)===vez)filaCurte.delete(chave)});
  filaCurte.set(chave,vez);
}
document.addEventListener("click",e=>{const b=e.target.closest?.(".curte button");if(!b)return;const c=b.parentElement;curte(c.dataset.m,c.dataset.k)});
// Dois toques curtem e nunca tiram, como no Instagram. Tirar é no balãozinho ou no coração que ficou.
function curteAqui(id,k,x,y){
  const m=S.mems.find(q=>q.id===id);if(!m||soLeitura())return;
  if(!curtidas(m,k).eu)curte(id,k);
  const h=document.createElement("div");h.className="estouro";h.style.left=x+"px";h.style.top=y+"px";h.innerHTML=coracao(' aria-hidden="true"');document.body.append(h);
  A(h.firstChild,[{opacity:0,transform:"scale(.3)"},{opacity:1,transform:"scale(1.15)",offset:.3},{opacity:1,transform:"none",offset:.7},{opacity:0,transform:"scale(1.2) translateY(-16px)"}],{duration:760});setTimeout(()=>h.remove(),740);
}
let balao=null;
function fechaBalao(){if(!balao)return;const {el,fecha}=balao;balao=null;const i=stack.indexOf(fecha);if(i>=0)stack.splice(i,1);el.remove()}
function abreBalao(alvo,x,y){
  fechaBalao();const {m:id,cu:k,o:oque}=alvo.dataset,m=S.mems.find(q=>q.id===id);if(!m||soLeitura())return;
  const eu=curtidas(m,k).eu,el=document.createElement("div");el.className="balao";
  el.innerHTML=`<button type="button" aria-pressed="${eu}" aria-label="${eu?"Tirar a curtida de":"Curtir"} ${esc(oque)}">${coracao(' aria-hidden="true"')}</button>`;document.body.append(el);
  const w=el.offsetWidth,h=el.offsetHeight,cima=y-h-22>8;el.style.left=Math.max(8,Math.min(innerWidth-w-8,x-w/2))+"px";el.style.top=(cima?y-h-22:Math.min(innerHeight-h-8,y+26))+"px";
  A(el,[{opacity:0,transform:`translateY(${cima?14:-14}px) scale(.4)`},{opacity:1,transform:"none"}],{duration:420,easing:mola});navigator.vibrate?.(12);
  balao={el,fecha:fechaBalao};stack.push(fechaBalao);
  el.firstChild.onclick=()=>{fechaBalao();if(curtidas(m,k).eu===eu)curte(id,k)};
}
// Segurar um comentário, parado, abre o balãozinho. Mexer o dedo, rolar a página ou encostar outro dedo cancela.
let segura=null,ultToque=null,engole=false;
const alvoCurte=e=>{const a=e.target.closest?.("[data-cu]");return a&&!e.target.closest(".curte,.xis,.liga,.confirm,.organiza,video")?a:null};
const soltaSegura=()=>{clearTimeout(segura?.t);segura=null};
document.addEventListener("pointerdown",e=>{
  engole=false;if(balao&&!balao.el.contains(e.target)){fechaBalao();engole=true}
  const outro=segura;soltaSegura();if(outro&&!e.isPrimary||e.button)return;const a=alvoCurte(e);if(!a||engole)return;
  if(!a.matches("li"))return;const s=segura={a,x:e.clientX,y:e.clientY};s.t=setTimeout(()=>{if(segura!==s||!a.isConnected)return;s.foi=true;engole=true;ultToque=null;abreBalao(a,s.x,s.y)},420);
},true);
document.addEventListener("pointermove",e=>{if(segura&&!segura.foi&&Math.hypot(e.clientX-segura.x,e.clientY-segura.y)>9)soltaSegura()},true);
document.addEventListener("pointercancel",()=>{soltaSegura();ultToque=null},true);
document.addEventListener("pointerup",e=>{
  const s=segura;soltaSegura();if(!s||s.foi)return;
  if(ultToque&&ultToque.k===s.a.dataset.cu&&e.timeStamp-ultToque.t<340){ultToque=null;curteAqui(s.a.dataset.m,s.a.dataset.cu,e.clientX,e.clientY)}else ultToque={k:s.a.dataset.cu,t:e.timeStamp};
},true);
// O toque que abriu ou fechou o balãozinho não abre a foto junto.
document.addEventListener("click",e=>{if(engole&&!e.target.closest?.(".balao")){engole=false;e.preventDefault();e.stopPropagation()}},true);
document.addEventListener("contextmenu",e=>{const a=alvoCurte(e);if(!a)return;e.preventDefault();if(a.matches("li")&&!balao&&e.pointerType!=="touch"){soltaSegura();abreBalao(a,e.clientX,e.clientY)}});

/* ---------- corações ---------- */
const vontade=it=>{const v=S.votos.get(it.id);return v?+v.average:it.desire||0};
const num=n=>String(Math.round(n*10)/10).replace(".",",");
const coracao=o=>`<svg viewBox="0 0 100 100" fill="currentColor"${o||""}><path d="${ICONES.Cora}"/></svg>`;
const cora=n=>`<span class="cora" aria-hidden="true">${[0,1,2].map(i=>`<i style="--v:${Math.round(Math.max(0,Math.min(1,n-i))*100)}%">${coracao()}${coracao()}</i>`).join("")}</span>`;
function coraLinha(it){
  const v=S.votos.get(it.id),so=S.membros.length===1;
  if(v)return `<span class="hvc" role="img" aria-label="Vontade ${num(+v.average)} de 3, ${pl(v.votes,"voto","votos")}">${cora(+v.average)}${so?"":`<small>${pl(v.votes,"voto","votos")}</small>`}</span>`;
  if(it.desire)return `<span class="hvc antes" role="img" aria-label="${it.desire} de 3, de antes dos votos">${cora(it.desire)}<small>sem votos</small></span>`;
  return `<span class="hvc" role="img" aria-label="Ninguém votou ainda">${cora(0)}<small>${so?"&nbsp;":"sem votos"}</small></span>`;
}
function bindCora(el,ler,mudar){
  const draw=()=>{const v=ler()||0;el.innerHTML=[1,2,3].map(n=>`<button type="button" data-h="${n}" aria-label="${n} de 3" aria-pressed="${v===n}"${n<=v?' class="on"':""}><svg viewBox="0 0 100 100" stroke="currentColor" stroke-width="7" stroke-linejoin="round" aria-hidden="true"><path d="${ICONES.Cora}"/></svg></button>`).join("");
    el.querySelectorAll("button").forEach(b=>b.onclick=()=>{const h=+b.dataset.h;mudar(h===ler()?null:h);draw();el.querySelector(`[data-h="${h}"]`)?.focus({preventScroll:true});el.querySelectorAll(".on svg").forEach((x,i)=>A(x,[{transform:"scale(.6)"},{transform:"none"}],{duration:560,delay:i*60,easing:mola}))})};draw();return draw;
}
function bindVoto(el,it){
  const so=S.membros.length===1;let gravando=Promise.resolve();
  const draw=()=>{
    const v=S.votos.get(it.id),meu=S.meus.get(it.id),sec=v?v.votes-v.named.length:0;
    el.innerHTML=`<div class="vmedia">${cora(vontade(it))}<span>${v?(so?"sua vontade":`<b>${num(+v.average)}</b> de média, ${pl(v.votes,"pessoa votou","pessoas votaram")}`):it.desire?"corações de antes, ainda sem votos":"ninguém votou ainda"}</span></div>
    ${soLeitura()?"":`<label class="f">Seu voto</label><div class="hearts row" id="mv"></div>${so?"":`<label class="marca"><input type="checkbox" id="vs" ${meu?.secret?"checked":""}><span>Votar sem mostrar meu nome${S.membros.length<4?`<br><small>Com pouca gente, dá para adivinhar.</small>`:""}</span></label>`}`}
    ${v&&!so&&!soLeitura()?`<details><summary>Quem votou</summary><ul class="pess">${v.named.map(n=>`<li>${av(membro(n.id))}<span class="tx"><b>${esc(nomeDe(n.id))}</b></span>${cora(n.hearts)}</li>`).join("")}${sec?`<li><span class="tx"><small>${pl(sec,"voto sem nome","votos sem nome")}</small></span></li>`:""}</ul></details>`:""}`;
    if(soLeitura())return;
    const manda=(h,secret)=>{
      if(h)S.meus.set(it.id,{item_id:it.id,hearts:h,secret});else S.meus.delete(it.id);
      gravando=gravando.then(async()=>{
        const {error}=h?await sb.from("idea_votes").upsert({item_id:it.id,hearts:h,secret}):await sb.from("idea_votes").delete().eq("item_id",it.id).eq("user_id",S.me);falhou(error);
        const r=await sb.rpc("idea_hearts",{p_listinha:it.listinha_id}).eq("item_id",it.id);falhou(r.error);
        if(r.data[0])S.votos.set(it.id,r.data[0]);else S.votos.delete(it.id);
        renderAll();if(el.isConnected){const ab=el.querySelector("details")?.open;draw();if(ab)el.querySelector("details")?.setAttribute("open","")}
      }).catch(()=>{toast("Seu voto não foi. Confere a internet e tenta de novo.");scheduleLoad(0)});
    };
    bindCora(el.querySelector("#mv"),()=>S.meus.get(it.id)?.hearts||null,h=>manda(h,!!el.querySelector("#vs")?.checked));
    const vs=el.querySelector("#vs");if(vs)vs.onchange=()=>{const h=S.meus.get(it.id)?.hearts;if(h)manda(h,vs.checked)};
  };draw();
}

/* ---------- memória nova / editar ---------- */
function openMemForm(item,mem,col,desiste){
  const e=mem?{...mem,media:[...mem.media]}:{id:uid(),item_id:item?item.id:null,category_id:item?item.category_id:null,collection_id:col?.id||null,title:item?item.title:"",
    date:col?(col.starts_on&&col.starts_on<=todayStr()?filhas(col).at(-1)?.date||col.starts_on:filhas(col).at(-1)?.date||todayStr()):todayStr(),place_name:item?item.place_name||"":"",lat:item?item.lat??null:null,lng:item?item.lng??null:null,again:null,guests:[],created_at:new Date().toISOString(),media:[],people:[S.me]};
  const removed=new Set(),newFiles=[],quem=new Set(e.people);let busy=false,feita=!!mem,notaFoi=false,pronta=false;
  const gente=[...S.membros.map(m=>[m.id,m.name]),...e.people.filter(i=>!membro(i)).map(i=>[i,nomeDe(i)])],so=gente.length===1;
  const html=`<label class="f">Fotos</label><div class="fts muitas"><label class="arq"><input type="file" id="mf" accept="image/*" multiple aria-label="Escolher fotos do celular">${ic("Mais",8)}<span>Do celular</span></label><div id="mth" style="display:contents"></div></div>
  <label class="f" for="mt">Título</label><input class="t" id="mt" value="${esc(e.title)}" maxlength="140" placeholder="O que aconteceu?">
  <label class="f" for="md">Data</label><input class="t" type="date" id="md" value="${esc(e.date)}" max="${todayStr()}"><p class="hint" id="mdh" role="status" hidden></p>
  ${mem?"":`<label class="f" for="mx">Comentário</label><textarea class="t" id="mx" maxlength="10000" placeholder="Opcional. Uma frase, uma piada interna, o que deu errado…"></textarea>`}
  <label class="f">Quem estava</label>${so?"":`<div class="seg" id="qe" role="group">${gente.map(([i,n])=>`<button type="button" data-q="${esc(i)}" aria-pressed="${quem.has(i)}">${esc(n)}</button>`).join("")}${gente.length>2?`<button type="button" id="qt">Todo mundo</button>`:""}</div>`}
  <input class="t" id="qo" maxlength="600" value="${esc((e.guests||[]).join(", "))}" aria-label="Quem mais estava, de fora da listinha" placeholder="${so?"Nomes separados por vírgula":"Mais alguém de fora? Separe por vírgula"}" autocomplete="off" style="margin-top:6px">
  <label class="f" for="mc">Faz parte de uma memória maior?</label><select class="t" id="mc"><option value="">Não, é avulsa</option>${S.cols.map(c=>`<option value="${esc(c.id)}" ${c.id===e.collection_id?"selected":""}>${esc(c.title)}</option>`).join("")}<option value="nova">＋ Criar uma memória maior</option></select>
  <input class="t" id="mcn" maxlength="140" aria-label="Nome da memória maior" placeholder="Ex.: Nossa viagem a Buenos Aires" style="margin-top:6px" hidden>
  ${placeHtml(e)}
  ${item?"":`<label class="f">Categoria</label>${catPickHtml(e.category_id)}`}
  <label class="f">Faria de novo?</label>${seg("ag",[["sim","Sim"],["nao","Uma vez bastou"]],e.again===true?"sim":e.again===false?"nao":"")}
  ${!item&&!mem&&!col?`<button class="liga larga" type="button" id="g">Foi uma viagem inteira? Criar uma memória maior</button>`:""}
  <div class="actions pe1"><button class="btn pri" type="button" id="ms">${mem?"Salvar":"Guardar memória"}</button></div>`;
  openSheet(mem?"Editar memória":col?"Nova memória em “"+col.title+"”":item?"Guardar memória":"Nova memória",html,(r,close)=>{
    const $r=s=>r.querySelector(s),th=$r("#mth");if($r("#g"))$r("#g").onclick=()=>{close();openColForm(null)};
    const draw=()=>{
      th.innerHTML=e.media.map((m,i)=>`<div class="th${removed.has(m.id)?" off":""}">${temImg(m)?`<img src="${esc(mediaThumb(m))}" alt="" loading="lazy">`:"vídeo"}${m.kind==="video"?`<span class="play">▶</span>`:""}${souAdmin()||m.by===S.me||!m.row?`<button class="rm" type="button" data-old="${i}" aria-label="${removed.has(m.id)?"Desfazer":"Tirar"}">${removed.has(m.id)?"↺":"✕"}</button>`:""}</div>`).join("")+
      newFiles.map((f,i)=>`<div class="th"><img src="${esc(f._url)}" alt=""><button class="rm" type="button" data-new="${i}" aria-label="Tirar">✕</button></div>`).join("");
      th.querySelectorAll("[data-old]").forEach(b=>b.onclick=()=>{const m=e.media[+b.dataset.old];removed.has(m.id)?removed.delete(m.id):removed.add(m.id);draw()});
      th.querySelectorAll("[data-new]").forEach(b=>b.onclick=()=>{const f=newFiles.splice(+b.dataset.new,1)[0];URL.revokeObjectURL(f._url);draw()});
    };draw();
    $r("#mf").onchange=ev=>{const fs=soFotos(ev.target.files);for(const f of fs){f._url=URL.createObjectURL(f);newFiles.push(f)}ev.target.value="";draw();dataDasFotos(fs)};
    /* Memória nova: enquanto ninguém mexer na data, ela segue a data em que a foto foi tirada. */
    let dataMexida=!!mem,dataVeio=false;const md=$r("#md");md.addEventListener("input",()=>{dataMexida=true});md.addEventListener("change",()=>{dataMexida=true});
    const dataDasFotos=async fs=>{
      if(dataMexida||!fs.length)return;
      const ds=[],dica=$r("#mdh");for(const f of fs){const d=await dataDaFoto(f);if(d&&d<=todayStr())ds.push(d)}ds.sort();
      if(dataMexida)return;
      if(!ds.length){if(!dataVeio){dica.textContent=fs.length>1?"Essas fotos vieram sem a data em que foram tiradas. Confira o dia.":"Essa foto veio sem a data em que foi tirada. Confira o dia.";dica.hidden=false}return}
      dataVeio=true;dica.hidden=true;
      if(md.value!==ds[0]){md.value=ds[0];toast("Data ajustada pela foto: "+fmtDate(ds[0]))}
    };
    const marca=(b,on)=>{b.setAttribute("aria-pressed",String(on));on?quem.add(b.dataset.q):quem.delete(b.dataset.q)};
    r.querySelectorAll("#qe [data-q]").forEach(b=>b.onclick=()=>marca(b,!quem.has(b.dataset.q)));
    const qt=$r("#qt");if(qt)qt.onclick=()=>r.querySelectorAll("#qe [data-q]").forEach(b=>membro(b.dataset.q)&&marca(b,true));
    $r("#mc").onchange=ev=>{const n=$r("#mcn");n.hidden=ev.target.value!=="nova";if(!n.hidden)n.focus()};
    bindPlace(r,e);
    if(!item)bindCatPick(r,v=>e.category_id=v);
    bindSeg(r,"ag",v=>e.again=v==="sim"?true:v==="nao"?false:null);
    const btn=$r("#ms"),rotulo=btn.textContent;
    btn.onclick=async()=>{
      if(busy)return;
      e.title=$r("#mt").value.trim();if(!e.title){toast("Dá um título pra memória.");$r("#mt").focus();treme($r("#mt"));return}
      let d=$r("#md").value||todayStr();if(d>todayStr())d=todayStr();e.date=d;
      e.place_name=$r("#pl").value.trim();e.guests=[...new Set($r("#qo").value.split(",").map(x=>x.trim().slice(0,60)).filter(Boolean))].slice(0,30);
      const mc=$r("#mc"),nova=$r("#mcn").value.trim();if(mc.value==="nova"&&!nova){toast("Dá um nome pra memória maior.");$r("#mcn").focus();return}
      busy=true;btn.disabled=true;
      const {fail,big}=await sobeFotos(newFiles,t=>btn.textContent=t,m=>e.media.push(m));
      const gone=e.media.filter(m=>removed.has(m.id)),fica=e.media.filter(m=>!removed.has(m.id));
      btn.textContent="Salvando…";
      try{
        if(mc.value==="nova"){const c={id:uid(),title:nova};await save("collections",c);
          S.cols.push({...c,listinha_id:S.g.id,created_by:S.me,created_at:new Date().toISOString()});mc.querySelector('[value="nova"]').insertAdjacentHTML("beforebegin",`<option value="${c.id}">${esc(nova)}</option>`);mc.value=c.id;$r("#mcn").hidden=true}
        e.collection_id=mc.value||null;
        await save("memories",e,feita?mem||undefined:undefined);feita=true;
        const era=new Set(mem?mem.people:[]),entra=[...quem].filter(i=>!era.has(i)&&membro(i)),sai=[...era].filter(i=>!quem.has(i));
        if(entra.length)falhou((await sb.from("memory_people").upsert(entra.map(user_id=>({memory_id:e.id,user_id})),{ignoreDuplicates:true})).error);
        if(sai.length)falhou((await sb.from("memory_people").delete().eq("memory_id",e.id).in("user_id",sai)).error);
        const nota=$r("#mx")?.value.trim();
        if(nota&&!notaFoi){falhou((await sb.from("memory_comments").insert({id:uid(),memory_id:e.id,text:nota})).error);notaFoi=true}
        if(gone.length){falhou((await sb.from("media").delete().in("path",gone.map(m=>m.id))).error);try{await removeFiles(gone.flatMap(m=>[m.id,m.thumb]))}catch(_){}e.media=fica;removed.clear()}
        await ligaFotos(e.id,fica);
        newFiles.forEach(f=>URL.revokeObjectURL(f._url));
        busy=false;pronta=true;close();if(!mem&&!item&&!document.querySelector(".full:not(#porta)")&&S.g?.id===gid&&S.tab!=="mem")vaiTab("mem");await loadAll();
        toast(fail?`Memória guardada, mas ${pl(fail,"arquivo não foi","arquivos não foram")}${big?" (grande demais)":""}.`:(mem?"Memória atualizada.":"Memória guardada!"));
        if(!mem)setTimeout(()=>{if(S.g?.id===gid)openMemory(e.id)},300);
      }catch(x){busy=false;btn.disabled=false;btn.textContent=rotulo;if(!document.querySelector(".toast"))toast(msgErro(x))}
    };
    const gid=S.g.id;
  },{busy:()=>busy,onClose:()=>{if(!pronta)desiste?.()}});
}
/* Data em que a foto foi tirada, lida dos dados EXIF que a câmera grava no arquivo
   (JPEG, HEIC, PNG ou WebP). Sem EXIF, devolve null. No JPEG eles ficam no começo; no HEIC do
   iPhone podem ficar em qualquer lugar, e o índice do arquivo também traz a palavra "Exif". Por isso
   vale o primeiro bloco TIFF ("II*" ou "MM*") que tenha mesmo uma data, e não a primeira palavra. */
async function dataDaFoto(f){
  try{
    const inicio=Math.min(f.size,512*1024);
    return achaData(await f.slice(0,inicio).arrayBuffer())||(f.size>inicio?achaData(await f.arrayBuffer()):null);
  }catch(_){return null}
}
function achaData(buf){
  const b=new Uint8Array(buf);
  for(let k=0;k<b.length-8;k++){
    const le=b[k]===0x49&&b[k+1]===0x49&&b[k+2]===0x2a&&b[k+3]===0,be=b[k]===0x4d&&b[k+1]===0x4d&&b[k+2]===0&&b[k+3]===0x2a;
    if(le||be)try{const d=dataDoTiff(new DataView(buf,k),le);if(d)return d}catch(_){}
  }
  return null;
}
function dataDoTiff(dv,le){
  const u16=o=>dv.getUint16(o,le),u32=o=>dv.getUint32(o,le);
  const tag=(ifd,want)=>{const n=u16(ifd);for(let j=0;j<n;j++){const e=ifd+2+j*12;if(u16(e)===want)return e}return -1};
  const dia=e=>{if(e<0||u32(e+4)<10)return null;const o=u32(e+8);let t="";for(let j=0;j<10;j++)t+=String.fromCharCode(dv.getUint8(o+j));
    const m=t.match(/^(\d{4}):(0[1-9]|1[0-2]):(0[1-9]|[12]\d|3[01])$/);return m&&m[1]!=="0000"?`${m[1]}-${m[2]}-${m[3]}`:null};
  const ifd0=u32(4),ex=tag(ifd0,0x8769);let d=null;
  if(ex>=0)try{const sub=u32(ex+8);d=dia(tag(sub,0x9003))||dia(tag(sub,0x9004))}catch(_){}
  return d||dia(tag(ifd0,0x0132));
}
const soFotos=fs=>[...fs].filter(f=>{if(f.type.startsWith("image/"))return true;toast(`“${f.name}” não é foto. A Listinha guarda só fotos.`);return false});
// Tira da fila o que já subiu: tentar de novo não manda a mesma foto duas vezes.
async function sobeFotos(fila,avisa,pronta){
  let fail=0,big=0,i=0;const n=fila.length;
  for(const f of [...fila]){avisa(`Enviando ${++i} de ${n}…`);
    try{pronta(await uploadOne(f));fila.splice(fila.indexOf(f),1);if(f._url)URL.revokeObjectURL(f._url)}catch(e){fail++;if(e?.code==="too_large")big++}}
  return {fail,big};
}
async function ligaFotos(memId,lista){
  let s=lista.reduce((a,m)=>m.row?Math.max(a,m.sort??0):a,-1);const add=lista.filter(m=>!m.row).map(m=>({m,l:{id:uid(),memory_id:memId,kind:"photo",path:m.id,thumb_path:m.thumb,sort:++s}}));
  if(!add.length)return;
  falhou((await sb.from("media").insert(add.map(a=>a.l))).error);add.forEach(a=>{a.m.row=a.l.id;a.m.sort=a.l.sort});scheduleLoad(50);
}

/* ---------- tela da memória ---------- */
function memCard(m){
  const n=conversa(m).length,x=n?pl(n,"comentário","comentários"):"";
  return `<button class="card" type="button" data-mem="${esc(m.id)}">${memCover(m)}<span class="ct"><b>${esc(m.title)}</b><small>${esc(fmtShort(m.date))} ${parseD(m.date).getFullYear()}</small>${x?`<small class="ex">${x}</small>`:""}</span></button>`;
}
/* As miniaturas das memórias que estão na tela chegam antes do toque, poucas por vez. */
function aquece(id,ja){
  const m=S.mems.find(x=>x.id===id);if(!m)return;
  const ks=m.media.slice(0,12).filter(temImg).map(chaveThumb);for(const k of ja?ks.reverse():ks)traz(k,{frente:ja});
}
const olho=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){olho.unobserve(e.target);if(!navigator.connection?.saveData)aquece(e.target.dataset.mem)}}));
document.addEventListener("pointerdown",e=>{const b=e.target.closest?.("[data-mem]");if(b)aquece(b.dataset.mem,true)},{passive:true});
function openMemory(id,de){
  const acha=()=>S.mems.find(x=>x.id===id);if(!acha())return;
  const grupo=()=>S.membros.length>1;
  const html=()=>{
    const m=acha();if(!m)return null;
    const c=cat(m.category_id),media=m.media,it=m.item_id&&S.items.find(i=>i.id===m.item_id),co=colDe(m.collection_id),g=genteDe(m),ns=conversa(m),ed=!soLeitura();
    const tags=[c?c.emoji+" "+c.name:"",m.again===true?"♥ faria de novo":m.again===false?"uma vez bastou":""].filter(Boolean);
    return `<button class="back" type="button" id="bk">${ic("Volta",8)}Voltar</button>
    ${co?`<button class="dentro" type="button" id="co"><small>dentro de</small> <b>${esc(co.title)}</b> <span aria-hidden="true">›</span></button>`:""}
    <div class="mh"><small>${esc(fmtLong(m.date))}</small><h1>${esc(m.title)}</h1>${m.place_name?`<span class="lug">${ic("Mapa",8)}<a href="${esc(mapsUrl(m))}" target="_blank" rel="noopener">${esc(m.place_name)}</a></span>`:""}${m.created_by&&grupo()?`<small>${m.copied_at?"Copiada":"Guardada"} por ${esc(nomeDe(m.created_by))}</small>`:""}${m.copied_at?`<small>Cópia de outra listinha, feita em ${esc(fmtDate(m.copied_at.slice(0,10)))}. O que mudar lá não muda aqui.</small>`:""}</div>
    ${g.length?`<div class="quem">${rostos(g,6)}<span>${esc(junta(g.map(p=>p.name)))}</span></div>`:""}
    ${media.length?`<div class="gal">${media.map((x,i)=>`<div class="ft${i?"":" um"}"${x.row?toqueCurte(m,"media_id:"+x.row,(x.kind==="video"?"vídeo ":"foto ")+(i+1)):""}><button type="button" data-v="${i}" aria-label="Abrir ${x.kind==="video"?"vídeo":"foto"} ${i+1}"${ed&&media.length>1?' aria-keyshortcuts="ArrowLeft ArrowRight"':""}>${temImg(x)?imgF(chaveThumb(x),i===0?capaStyle(capaOf(m)):"",' draggable="false"'):""}${x.kind==="video"?`<span class="th"><span class="play">▶</span></span>`:""}</button>${x.row?curteHtml(m,"media_id:"+x.row,"mini",(x.kind==="video"?"vídeo ":"foto ")+(i+1)):""}</div>`).join("")}</div>`:""}
    ${ed?`<div class="row" style="margin-top:10px"><label class="btn botao">＋ Fotos<input class="sr" type="file" id="mf" accept="image/*" multiple></label>${g.length||!grupo()?"":`<button class="btn" type="button" id="qm">Marcar quem estava</button>`}<span class="hint" id="up" role="status" style="margin:0"></span></div>`:""}
    <h2 class="sec">Comentários</h2>${ns.length?`<ul class="coms">${ns.map((n,i)=>{const meu=ed&&!n.author_name&&(n.created_by===S.me||n.velho&&!n.created_by&&souAdmin()),tira=ed&&(meu||!n.velho&&(souAdmin()||n.created_by===S.me)),de=esc(autorDe(n));
      return `<li${toqueCurte(m,n.k,"comentário de "+autorDe(n))}>${av(n.author_name?{name:n.author_name}:membro(n.created_by)||{name:n.created_by?"?":"♥"})}<div><b>${de}</b> <small>${esc(new Date(quando(n)).toLocaleDateString("pt-BR",{day:"numeric",month:"short"}))}${n.updated_at?" · editado":""}</small><p>${esc(n.text)}</p><div class="pec">${curteHtml(m,n.k,"linha","comentário de "+autorDe(n))}${meu?`<button class="liga" type="button" data-en="${i}">Editar</button>`:""}</div><div class="cfi"></div></div>${tira?`<button class="xis" type="button" data-tc="${i}" aria-label="Apagar comentário de ${de}">✕</button>`:""}</li>`}).join("")}</ul>${ed&&!S.mems.some(q=>q.likes.some(l=>l.user_id===S.me))?`<p class="hint">Dois toques num comentário ou numa foto para curtir.${media.length>1?" Segure uma foto para arrastar.":""}</p>`:""}`:ed?"":`<p class="hint">Nenhum comentário.</p>`}
    ${ed?`<form class="comenta" id="fc"><textarea class="t" id="cx" rows="1" maxlength="10000" aria-label="Escrever um comentário" placeholder="Escreve um comentário"></textarea><button class="btn pri" type="submit">Mandar</button></form>`:""}
    ${tags.length?`<div class="tags">${tags.map(t=>`<span>${esc(t)}</span>`).join("")}</div>`:""}
    <div class="actions">${ed?`<button class="btn sun" type="button" id="ct">Compartilhar</button><button class="btn" type="button" id="cl">Copiar pra outra listinha</button>${media.some(temImg)?`<button class="btn" type="button" id="rq">Mudar capa</button>`:""}<button class="btn" type="button" id="ed">Editar</button>`:""}${it?`<button class="btn" type="button" id="vi">Ver a ideia</button>`:""}${possoApagar(m)?`<button class="btn danger" type="button" id="ap">Apagar</button>`:""}</div><div id="cf"></div>`;
  };
  openFull(`<div class="pg"></div>`,(ov,close)=>{
    const fim=()=>{if(!acha())close()};S.telas.add(fim);let fotos=null,alta=null;
    /* A foto grande abre com a miniatura, que já está no aparelho, e a versão nítida entra
       por cima quando termina de chegar. Assim o lugar dela nunca fica vazio. */
    const nitida=(b,x)=>{
      if(!b||x.kind!=="photo"||!x.thumb||!blob(x.id))return;
      if(alta?.id!==x.id){const i=new Image();i.className="alta";i.alt="";i.draggable=false;i.src=foto(x.id);alta={id:x.id,i,ok:false}}
      const a=alta,poe=()=>{a.i.style.cssText=b.querySelector("img").style.cssText;b.append(a.i)};
      if(a.ok){poe();return}
      // Espera a foto terminar de crescer: abrir uma imagem grande no meio do movimento trava o quadro.
      (async()=>{await espera(0);await voo?.chegou;try{await a.i.decode()}catch(_){return}a.ok=true;if(alta===a&&b.isConnected&&!ov.inert&&!b.closest(".mexendo")){poe();A(a.i,[{opacity:0},{opacity:1}],{duration:260,easing:"linear"})}})();
    };
    const draw=telaViva(ov,html,pg=>{
      const m=acha(),on=(s,f)=>{const b=pg.querySelector(s);if(b)b.onclick=f},it=m.item_id&&S.items.find(i=>i.id===m.item_id),ns=conversa(m);
      on("#bk",close);on("#co",()=>{const c=colDe(m.collection_id);if(document.querySelector(`.full[data-col="${c.id}"]`))close();else{close();openColecao(c.id)}});
      fotos?.fecha();const gal=pg.querySelector(".gal");if(gal)nitida(gal.querySelector(".um [data-v]"),m.media[0]);
      fotos=gal&&ligaGaleria(gal,pg,m,(x,b)=>{const l=(acha()||m).media;openViewer(l,Math.max(0,l.findIndex(y=>y.id===x.id)),b)});
      const mf=pg.querySelector("#mf");if(mf)mf.onchange=async ev=>{
        const fila=soFotos(ev.target.files),up=pg.querySelector("#up"),novas=[];ev.target.value="";if(!fila.length)return;mf.disabled=true;
        const {fail}=await sobeFotos(fila,t=>up.textContent=t,x=>novas.push(x));
        try{await ligaFotos(m.id,[...m.media,...novas]);up.textContent="";toast(fail?`${pl(fail,"foto não foi","fotos não foram")}. Tenta de novo.`:"Fotos guardadas.")}catch(_){up.textContent="As fotos não entraram. Tenta de novo."}
        mf.disabled=false;await loadAll()};
      on("#qm",()=>openMemForm(it||null,m));
      pg.querySelectorAll("[data-en]").forEach(b=>b.onclick=()=>openComentario(m,ns[+b.dataset.en]));
      pg.querySelectorAll("[data-tc]").forEach(b=>b.onclick=()=>{const n=ns[+b.dataset.tc],cf=b.closest("li").querySelector(".cfi");
        confirma(cf,"Apagar este comentário? Não dá pra desfazer.","Apagar",async()=>{await apagaTexto(m,n);cf.innerHTML="";await loadAll()})});
      const fc=pg.querySelector("#fc"),cx=pg.querySelector("#cx");if(fc){const cresce=()=>{cx.style.height="auto";cx.style.height=Math.min(cx.scrollHeight+3,220)+"px"};cx.oninput=cresce;
        fc.onsubmit=ev=>{ev.preventDefault();const t=cx.value.trim();if(!t)return;
        comBotao(fc.querySelector("button"),"…",async()=>{falhou((await sb.from("memory_comments").insert({id:uid(),memory_id:m.id,text:t})).error);cx.value="";cresce();setTimeout(loadAll,0)})}}
      on("#rq",()=>openCrop(acha()));on("#ed",()=>openMemForm(it||null,acha()));on("#vi",()=>{fechaTudo();openItem(it.id)});on("#cl",()=>openCopiar(acha()));
      on("#ct",()=>{const x=acha();openCompartilhar({id:x.id,titulo:x.title,data:fmtDate(x.date),iso:x.date,lugar:x.place_name,media:x.media,capa:capaMedia(x),frase:meuTexto(x)})});
      on("#ap",()=>{const cf=pg.querySelector("#cf");
        if(!souAdmin()&&[...m.media.map(x=>x.by),...m.notes.map(x=>x.created_by),...m.comments.map(x=>x.created_by)].some(x=>x!==S.me)){cf.innerHTML=`<div class="confirm"><p>Tem foto ou comentário de outra pessoa aqui dentro. Só um administrador pode apagar a memória inteira.</p></div>`;cf.scrollIntoView({block:"nearest"});return}
        confirma(cf,`Apagar esta memória, com as fotos e os comentários dela? Não dá pra desfazer.`,"Apagar de vez",async()=>{await apagaCapas(m.id);await del("memories",m.id);try{await removeFiles(m.media.flatMap(x=>[x.id,x.thumb]))}catch(_){}close();toast("Memória apagada.")})});
    });
    ov._onclose=()=>{fotos?.fecha();S.telas.delete(draw);S.telas.delete(fim)};
    // A foto cresce do cartão até a página e, ao voltar, encolhe para o mesmo lugar.
    const cobre=b=>b?.querySelector(".cover")||b,um=()=>ov.querySelector('.gal .um [data-v]'),d=cobre(de);
    if(naTela(d)&&d.querySelector("img")&&um()&&naTela(um())&&voar(d,um(),500))[...ov.querySelectorAll(".pg>*:not(.gal)")].forEach((e,k)=>A(e,[{opacity:0,transform:"translateY(14px)"},{opacity:1,transform:"none"}],{duration:380,delay:160+Math.min(k,8)*28}));
    else entraPagina(ov);
    ov._sai=()=>{const h=um(),serve=x=>naTela(x)&&x.querySelector("img"),fora=serve(d)?d:[...document.querySelectorAll(`.corpo:not([hidden]) [data-mem="${CSS.escape(id)}"],.full [data-mem="${CSS.escape(id)}"]`)].filter(x=>!ov.contains(x)).map(cobre).filter(serve).at(-1);
      if(!(de&&fora&&h&&naTela(h)&&voar(h,fora,440)))voo?.fim();saiSuave(ov)};
  });
}
/* Mudar a ordem das fotos, na própria memória. Cada foto solta já fica
   guardada, e a primeira vira a capa.
   A posição muda por CSS (order): tirar do lugar a foto que está sob o dedo interrompe o toque no iPhone. */
// Guarda uma ordem por vez. fim(deu) só vem depois da última.
function guardaOrdem(id,lista,fim){
  let fila=Promise.resolve(),ultima=0;
  return nova=>{
    if(nova.every((x,i)=>x===lista[i]))return false;
    lista=nova;const vez=++ultima;
    fila=fila.then(async()=>{
      let deu=false;
      try{
        const v=S.mems.find(x=>x.id===id);if(!v)return;
        // Só troca a capa quando a primeira foto é outra: o enquadramento escolhido continua valendo.
        if(capaMedia(v)?.id!==nova[0].id){const cover={p:nova[0].id,x:50,y:50,z:1};falhou((await sb.from("memories").update({cover}).eq("id",id)).error);v.cover=cover}
        const rs=await Promise.all(nova.map((x,i)=>[x,i]).filter(([x,i])=>x.row&&x.sort!==i).map(async([x,i])=>{const r=await sb.from("media").update({sort:i}).eq("id",x.row);if(!r.error)x.sort=i;return r}));rs.forEach(r=>falhou(r.error));
        if(vez===ultima){const v=S.mems.find(x=>x.id===id);if(v){const lugar=new Map(nova.map((x,i)=>[x.row,i]));v.media=[...v.media].sort((a,b)=>(lugar.get(a.row)??1e6)-(lugar.get(b.row)??1e6));
          // A listinha pode ter sido relida no meio: sem isto, a próxima troca acharia que já está guardada.
          v.media.forEach(x=>{if(lugar.has(x.row))x.sort=lugar.get(x.row)})}}
        deu=true;
      }catch(_){if(vez===ultima)toast("A ordem não foi guardada. Confere a internet e arrasta de novo.");lista=[]}
      if(vez===ultima){fim?.(deu);renderAll();scheduleLoad(50)}
    });
    return true};
}
/* Arrastar com o dedo ou com o mouse. ordem = as fotos na ordem da tela, mudada aqui mesmo. espera = ms segurando
   até a foto soltar. prende = passar do começo ou do fim da lista conta como a primeira ou a última. */
function arrastaFotos({od,pg,ordem,poeOrdem,espera,cresce:escala=1.06,beira=()=>[90,innerHeight-90],prende,caixa,aoMirar,aoPegar,aoSoltar,aoEntrar}){
  const bs=[...ordem];
  // p = foto sob o dedo. vai = já está sendo arrastada. w = largura desenhada, que vai até a de uma foto pequena.
  let p=null,quadro=0;
  const muda=(b,para)=>{
    const antes=new Map(bs.map(x=>[x,x.getBoundingClientRect()]));ordem.splice(ordem.indexOf(b),1);ordem.splice(para,0,b);poeOrdem();
    for(const x of bs)if(x!==b||!p?.vai){x.getAnimations().forEach(a=>a.cancel());const r=x.getBoundingClientRect(),a=antes.get(x),dx=a.left+a.width/2-r.left-r.width/2,dy=a.top+a.height/2-r.top-r.height/2;if(dx||dy)A(x,[{transform:TR(dx,dy,a.width/r.width)},{transform:"none"}],{duration:240})}};
  const desenha=()=>{const r=od.getBoundingClientRect(),b=p.b,w=b.offsetWidth,h=b.offsetHeight,z=p.w/w,desce=caixa?46*Math.min(1,Math.max(0,(1-z)/.4)):0;b.style.transform=TR(p.x-p.fx*p.w-r.left-b.offsetLeft-w/2,p.y-p.fy*h*z-r.top-b.offsetTop-h/2+desce,z)};
  // Há linha que é uma caixa: quem passa pelo meio dela mira nela (encolhe e desce um pouco, para o nome aparecer) e só troca de lugar depois de atravessar.
  const mira=x=>{if(p.alvo===x)return;aoMirar(x,p.alvo);p.alvo=x};
  const segue=()=>{const r=od.getBoundingClientRect(),x=p.x-r.left,fundo=Math.max(...bs.map(b=>b.offsetTop+b.offsetHeight)),y=prende?Math.min(Math.max(p.y-r.top,0),fundo):p.y-r.top,alvo=bs.find(b=>b!==p.b&&x>=b.offsetLeft&&x<=b.offsetLeft+b.offsetWidth&&y>=b.offsetTop&&y<=b.offsetTop+b.offsetHeight);
    if(caixa){const f=alvo&&caixa(p.b,alvo)?(y-alvo.offsetTop)/alvo.offsetHeight:null;
      if(f!=null&&(ordem.indexOf(alvo)<ordem.indexOf(p.b)?f>.2:f<.8)){mira(alvo);desenha();return}mira(null)}
    if(alvo)muda(p.b,ordem.indexOf(alvo));desenha()};
  // Perto da borda de cima ou de baixo, a página rola sozinha, depois que o dedo sai do lugar.
  const rola=()=>{if(!p?.vai)return;p.andou||=Math.hypot(p.x-p.sx,p.y-p.sy)>12;const [ci,ba]=beira(),v=!p.andou?0:p.y<ci?p.y-ci:p.y>ba?p.y-ba:0,f=Math.min(...bs.map(b=>b.offsetWidth))*(p.alvo?.6:escala),y=pg.scrollTop;if(v)pg.scrollTop+=v/7;
    const cresce=Math.abs(f-p.w)>.5;p.w=cresce&&!reduced()?p.w+(f-p.w)*.25:f;if(pg.scrollTop!==y)segue();else if(cresce)desenha();quadro=requestAnimationFrame(rola)};
  const pega=()=>{clearTimeout(p.t);p.vai=true;p.b.getAnimations().forEach(a=>a.cancel());const r=p.b.getBoundingClientRect();p.w=r.width;p.fx=(p.sx-r.left)/r.width-.5;p.fy=(p.sy-r.top)/r.height-.5;p.b.classList.add("solta");od.setPointerCapture(p.id);navigator.vibrate?.(12);aoPegar?.();segue();quadro=requestAnimationFrame(rola)};
  const solta=dedo=>{if(!p)return;const {b,vai,t,alvo}=p;if(alvo)mira(null);clearTimeout(t);cancelAnimationFrame(quadro);p=null;if(!vai)return;if(alvo&&dedo===true){aoEntrar(b,alvo);return}const de=b.style.transform;b.style.transform="";b.classList.remove("solta");A(b,[{transform:de},{transform:"none"}],{duration:240});aoSoltar()};
  od.addEventListener("pointerdown",e=>{const b=bs.find(x=>x.contains(e.target));if(!b||p||e.button||e.target.closest(".curte"))return;p={b,id:e.pointerId,sx:e.clientX,sy:e.clientY,x:e.clientX,y:e.clientY,toque:e.pointerType!=="mouse",alvo:null};if(p.toque)p.t=setTimeout(pega,espera)});
  od.addEventListener("pointermove",e=>{if(!p||e.pointerId!==p.id)return;p.x=e.clientX;p.y=e.clientY;if(p.vai){segue();return}
    const ax=Math.abs(p.x-p.sx),ay=Math.abs(p.y-p.sy);if(!p.toque&&ax+ay>4)pega();else if(ay>10||ax>10){clearTimeout(p.t);p=null}});
  od.addEventListener("pointerup",e=>{if(p?.id===e.pointerId)solta(true)});od.addEventListener("pointercancel",e=>{if(p?.id===e.pointerId)solta()});
  od.addEventListener("touchmove",e=>{if(p?.vai&&e.cancelable)e.preventDefault()},{passive:false});
  return {muda,solta,get vai(){return !!p?.vai},get p(){return p}};
}
/* As fotos dentro da memória: um toque abre, dois curtem, segurar arrasta.
   O toque sozinho espera um instante antes de abrir, para saber se vem o segundo.
   No teclado, as setas mudam a foto de lugar. */
let focaFoto=null;// depois de guardar, a página se redesenha: a foto movida no teclado continua escolhida
function ligaGaleria(gal,pg,m,abre){
  const fotos=[...m.media],bs=[...gal.children],foto=new Map(bs.map((b,i)=>[b,fotos[i]])),so=soLeitura();
  let toque=null,curtiu=false,guardando=false;
  if(focaFoto){const b=bs.find(x=>foto.get(x).row===focaFoto);focaFoto=null;if(document.activeElement===document.body)b?.querySelector("[data-v]").focus({preventScroll:true})}
  const larga=()=>{clearTimeout(toque?.t);toque=null};
  bs.forEach(b=>b.querySelector("[data-v]").onclick=e=>{
    if(curtiu){curtiu=false;return}const vai=()=>{toque=null;abre(foto.get(b),b)};
    larga();if(!e.detail||so)vai();else toque={b,t:setTimeout(vai,300)}});
  if(so)return {fecha:larga};
  gal.addEventListener("pointerdown",e=>{curtiu=false;if(!toque)return;const b=toque.b;larga();if(e.isPrimary&&!e.button&&b.dataset.cu&&b.contains(e.target)&&!e.target.closest(".curte"))toque={b,dois:true}});
  gal.addEventListener("pointerup",e=>{if(!toque?.dois)return;const {m:id,cu}=toque.b.dataset;larga();curtiu=true;curteAqui(id,cu,e.clientX,e.clientY)},true);
  gal.addEventListener("pointercancel",larga);
  if(bs.length<2)return {fecha:larga};
  const estilo=bs[0].querySelector("img")?.getAttribute("style")||"",ordem=[...bs];
  const poeOrdem=()=>ordem.forEach((b,i)=>{b.style.order=i;b.classList.toggle("um",!i);b.querySelector("img")?.setAttribute("style",!i&&b===bs[0]?estilo:"");const a=b.querySelector(".alta");if(a)a.style.display=i?"none":""});
  // Enquanto arrasta ou guarda, a página não se redesenha por baixo do dedo.
  const livre=()=>{if(!guardando&&!arr.vai)gal.classList.remove("mexendo")};
  const guarda=guardaOrdem(m.id,fotos,deu=>{guardando=false;
    if(!deu&&!arr.vai){const v=S.mems.find(x=>x.id===m.id),lugar=x=>v?v.media.findIndex(y=>y.row===foto.get(x).row):0;ordem.sort((a,b)=>lugar(a)-lugar(b));poeOrdem()}
    livre()});
  const salva=()=>{const nova=ordem.map(b=>foto.get(b));if(temImg(nova[0]))new Image().src=blob(nova[0].id);if(guarda(nova))guardando=true;else if(!guardando){livre();renderAll()}};
  const arr=arrastaFotos({od:gal,pg,ordem,poeOrdem,espera:320,
    aoPegar(){larga();engole=true;gal.classList.add("mexendo")},
    aoSoltar(){setTimeout(()=>engole=false,350);salva()}});
  gal.addEventListener("keydown",e=>{const f=e.target.closest("[data-v]"),b=f?.closest(".ft"),d={ArrowLeft:-1,ArrowUp:-1,ArrowRight:1,ArrowDown:1}[e.key];if(!b||!d||arr.p||e.altKey||e.ctrlKey||e.metaKey)return;e.preventDefault();
    const j=ordem.indexOf(b)+d;if(j<0||j>=ordem.length)return;gal.classList.add("mexendo");focaFoto=foto.get(b).row;arr.muda(b,j);salva()});
  return {fecha(){larga();arr.solta()}};
}
const apagaTexto=async(m,n)=>{if(n.velho)falhou((await sb.from("memories").update({text:null}).eq("id",m.id)).error);else await del(n.tb,n.id)};
function openComentario(m,n){
  openSheet("Editar comentário",`<label class="f" for="rt">${esc(m.title)}</label><textarea class="t" id="rt" maxlength="10000" autofocus style="min-height:180px">${esc(n.text)}</textarea><p class="erro" id="er" role="alert"></p>
  <div class="actions"><button class="btn pri" type="button" id="sv">Salvar</button></div>`,(r,close)=>{
    r.querySelector("#sv").onclick=ev=>{const text=r.querySelector("#rt").value.trim(),er=r.querySelector("#er");if(!text){er.textContent="Escreve alguma coisa.";return}
      comBotao(ev.currentTarget,"Salvando…",async()=>{falhou((await (n.velho?sb.from("memories").update({text}).eq("id",m.id):sb.from(n.tb).update({text}).eq("id",n.id))).error);close();toast("Comentário salvo.");await loadAll()},er)};
  });
}

/* ---------- memória maior ---------- */
function openColForm(c){
  openSheet(c?"Editar memória maior":"Nova memória maior",`<label class="f" for="ct">Nome</label><input class="t" id="ct" maxlength="140" autofocus value="${esc(c?.title||"")}" placeholder="Ex.: Nossa viagem a Buenos Aires">
  <div class="dupla"><div><label class="f" for="c1">Começou</label><input class="t" type="date" id="c1" value="${esc(c?.starts_on||"")}"></div><div><label class="f" for="c2">Terminou</label><input class="t" type="date" id="c2" value="${esc(c?.ends_on||"")}"></div></div>
  <p class="hint">Pode deixar sem data. Aí vale a das memórias de dentro.</p>
  <label class="f" for="cd">Sobre</label><textarea class="t" id="cd" maxlength="1000" placeholder="Opcional">${esc(c?.description||"")}</textarea><p class="erro" id="er" role="alert"></p>
  <div class="actions"><button class="btn pri" type="button" id="sv">${c?"Salvar":"Criar"}</button></div>`,(r,close)=>{
    r.querySelector("#sv").onclick=ev=>{
      const v=s=>r.querySelector(s).value.trim(),er=r.querySelector("#er"),o={id:c?.id||uid(),title:v("#ct"),starts_on:v("#c1")||null,ends_on:v("#c2")||null,description:v("#cd")||null};
      if(!o.title){er.textContent="Dá um nome.";r.querySelector("#ct").focus();return}
      if(o.starts_on&&o.ends_on&&o.ends_on<o.starts_on){er.textContent="O fim ficou antes do começo.";return}
      comBotao(ev.currentTarget,"Salvando…",async()=>{await save("collections",o,c||undefined);close();await loadAll();if(!c)openColecao(o.id)},er)};
  });
}
/* Cartão da memória maior: o nome e a fileira de miniaturas ficam parados, e a foto grande é que troca. Arrastar a foto passa
   da capa para cada memória de dentro; a miniatura leva direto, e tocar na que está marcada volta para a capa. Embaixo do nome
   aparece qual memória está à vista. Tocar em qualquer foto abre a memória maior, nunca a memória de dentro direto. Na aba Memórias o ano já está escrito em cima, então o período vai sem ele. */
function colCard(c,semAno){
  const fs=filhas(c),m=comoMem(c),f=m.media.filter(x=>x.kind==="photo").length,tem=temImg(capaMedia(m));
  const um=c.starts_on||fs.map(x=>x.date).filter(Boolean).sort()[0],diaDe=d=>{const n=d?Math.round((parseD(d)-parseD(um))/864e5)+1:0;return n>0&&n<=60?`Dia ${n}`:d?fmtShort(d):""};
  const capa=mais=>`<button class="gs ${mais} type="button" data-col="${esc(c.id)}" aria-label="Abrir ${esc(c.title)}"><span class="cover">${tem?imgF(chaveThumb(capaMedia(m)),capaStyle(capaOf(m)),' draggable="false"'):`<span aria-hidden="true">${ic("Memorias",4)}</span>`}</span></button>`;
  return `<div class="gcard" role="group" aria-label="${esc(c.title)}" data-gc="${esc(c.id)}"><div class="folhas">${capa('vez"')}${fs.map(x=>`<button class="gs" type="button" data-col="${esc(c.id)}" data-de="${esc(x.id)}" aria-label="${esc(x.title)}" data-leg="${esc([diaDe(x.date),x.title].filter(Boolean).join(" · "))}">${memCover(x)}</button>`).join("")}${fs.length?capa('volta" tabindex="-1" aria-hidden="true"'):""}</div>
  <button class="ct" type="button" data-col="${esc(c.id)}"><b>${esc(c.title)}</b><span class="lg"><small>${esc([semAno?periodo(c).replace(/ de \d{4}$/,""):periodo(c),pl(fs.length,"memória dentro","memórias dentro"),f?pl(f,"foto","fotos"):""].filter(Boolean).join(" · "))}</small><small class="leg"></small></span></button>
  ${fs.length?`<div class="minis" aria-hidden="true">${fs.map(x=>{const k=capaMedia(x);return `<button type="button" tabindex="-1">${temImg(k)?imgF(chaveThumb(k),capaStyle(capaOf(x)),' draggable="false"'):(cat(x.category_id)?esc(cat(x.category_id).emoji):ic("Memorias",5))}</button>`}).join("")}</div>`:""}</div>`;
}
// Onde cada memória maior parou, para dado novo ou troca de aba não devolver a pessoa para a capa.
const folhaVez=new Map();
const olhoFolhas=new ResizeObserver(es=>es.forEach(({target:t})=>{if(t.clientWidth){t._cabe?.();t._volta?.()}}));
/* As fotos também passam sozinhas: cada uma fica um tempo e dá lugar à próxima, até voltar para a capa. Só passa o cartão com a
   foto à vista, sem nada aberto por cima. Mexer no cartão recomeça a contagem. Com movimento reduzido, não passa. */
const PASSA={fica:4000,mexeu:4000},passaEm=new Map(),adia=(id,t)=>passaEm.set(id,Math.max(passaEm.get(id)||0,Date.now()+t));
setInterval(()=>{
  if(reduced()||document.hidden)return;
  document.querySelectorAll("#v-mem .gcard,#v-retro .dcar").forEach((g,i)=>{if(!g._passa)return;
    const id=g.dataset.gc,c=g.querySelector(".folhas,.dfo").getBoundingClientRect(),aVista=c.width&&g.contains(document.elementFromPoint(c.left+c.width/2,c.top+c.height/2));
    if(!aVista||g.querySelector(":focus-visible")){adia(id,PASSA.fica+i%3*700);return}
    if(!passaEm.has(id))adia(id,PASSA.fica);else if(Date.now()>=passaEm.get(id))g._passa(passaEm.get(id))});
},300);
function ligaFolhas(g){
  const ms=[...g.querySelectorAll(".minis button")],lg=g.querySelector(".lg"),leg=g.querySelector(".leg");if(!ms.length)return;
  const fila=g.querySelector(".minis"),c=carrossel(g,g.querySelector(".folhas"),(i,f)=>{ms.forEach((b,k)=>b.classList.toggle("on",k===i-1));lg.classList.toggle("com",!!i);if(i){leg.textContent=f.dataset.leg;if(!reduced())leg.animate([{opacity:0,transform:"translateY(6px)"},{opacity:1,transform:"none"}],{duration:260,easing:"ease-out"})}
    const b=ms[i-1],t=b?.parentElement;if(t)t.scrollTo({left:b.offsetLeft+b.offsetWidth/2-t.clientWidth/2,behavior:suave()})},fila);
  ms.forEach((b,i)=>b.onclick=()=>c.vai(c.n===i+1?0:i+1));
}
/* O carrossel da memória maior e dos destaques da Retrô. g = cartão, com data-gc; r = a fileira de fotos, com a primeira repetida
   no fim (.volta); aoMarcar = o que muda junto com a foto; fila = miniaturas, se houver. */
function carrossel(g,r,aoMarcar,fila){
  const fs=[...r.querySelectorAll(".gs:not(.volta)")],N=fs.length,id=g.dataset.gc;let n=0,p=null;
  const marca=i=>{if(i===n)return;n=i;adia(id,PASSA.fica);folhaVez.set(id,fs[i].dataset.de||"");fs.forEach((f,k)=>f.classList.toggle("vez",k===i));aoMarcar(i,fs[i])};
  const vai=(i,como=suave())=>r.scrollTo({left:r.children[i].offsetLeft,behavior:como});
  r._volta=()=>{const i=Math.max(0,fs.findIndex(f=>f.dataset.de&&f.dataset.de===folhaVez.get(id)));vai(i,"instant");marca(i)};
  // Depois da última vem a capa de novo: ela está repetida no fim e, quando o cartão para nela, troca pela do começo sem ninguém ver.
  const emenda=()=>{if(!p&&r.clientWidth&&r.scrollLeft>N*r.clientWidth-2)vai(0,"instant")};
  r.addEventListener("scroll",()=>{if(!r.clientWidth)return;marca(Math.max(0,Math.round(r.scrollLeft/r.clientWidth))%N);emenda()},{passive:true});
  // Dedo e mouse arrastam do mesmo jeito, sem depender da rolagem de cada aparelho, e no cartão inteiro. Para cima e para baixo
  // continua sendo a rolagem da aba. Quando as miniaturas não cabem, arrastar em cima delas rola a fileira.
  const cabe=()=>fila.scrollWidth<=fila.clientWidth+1;
  g.onpointerdown=e=>{if(e.button||!e.isPrimary||fila?.contains(e.target)&&!cabe())return;const w=r.clientWidth;if(r.scrollLeft>(N-.5)*w)r.scrollTo({left:Math.max(0,r.scrollLeft-N*w),behavior:"instant"});p={x:e.clientX,y:e.clientY,t:e.timeStamp,s:r.scrollLeft,n,d:0}};
  g.onpointermove=e=>{if(p&&e.pointerType==="mouse"&&!e.buttons)p=null;if(!p)return;p.d=e.clientX-p.x;if(!p.foi){if(Math.abs(p.d)<=6||Math.abs(p.d)<Math.abs(e.clientY-p.y))return;p.foi=true;g.setPointerCapture(e.pointerId);r.classList.add("pega")}r.scrollLeft=p.s-p.d};
  const larga=e=>{const q=p;p=null;if(!q?.foi)return;const i=Math.abs(q.d)>(e.timeStamp-q.t<300?18:40)?q.n-Math.sign(q.d):q.n;vai(Math.max(0,Math.min(N,i)));emenda();g._arrastou=true;setTimeout(()=>{g._arrastou=false},80);setTimeout(()=>{if(!p)r.classList.remove("pega")},reduced()?0:450)};
  g.onpointerup=g.onpointercancel=larga;g.ondragstart=e=>e.preventDefault();
  g.addEventListener("click",e=>{if(g._arrastou){e.preventDefault();e.stopPropagation()}},true);
  if(fila)r._cabe=()=>fila.classList.toggle("cabe",cabe());
  // A próxima só entra com a foto pronta, mas não espera para sempre por uma que não chega.
  g._passa=desde=>{if(p||r.classList.contains("pega"))return;const im=r.children[n+1].querySelector("img");if(im&&!im.naturalWidth&&Date.now()<desde+6000)return;adia(id,PASSA.fica);vai(n+1)};
  for(const t of["pointerdown","pointerup","pointercancel","wheel"])g.addEventListener(t,()=>adia(id,PASSA.mexeu),{passive:true});
  olhoFolhas.observe(r);r._volta();return {vai,get n(){return n}};
}
function openColecao(id){
  const acha=()=>colDe(id);if(!acha())return;
  const html=()=>{
    const c=acha();if(!c)return null;const fs=filhas(c),m=comoMem(c),k=capaMedia(m),ed=!soLeitura(),dias=[...new Set(fs.map(x=>x.date))];
    const um=c.starts_on||dias[0],diaN=d=>{const n=Math.round((parseD(d)-parseD(um))/864e5)+1;return n>0&&n<=60&&(dias.length>1||c.starts_on)?`<b>Dia ${n}</b> · `:""};
    const vistos=new Set(),g=fs.flatMap(genteDe).filter(p=>!vistos.has(p.id||p.name)&&vistos.add(p.id||p.name));
    return `<button class="back" type="button" id="bk">${ic("Volta",8)}Voltar</button>
    ${temImg(k)?`<div class="cover capona"><img src="${esc(blob(k.id)||mediaThumb(k))}" alt="" style="${capaStyle(capaOf(m))}"></div>`:""}
    <div class="mh"><small>${esc(periodo(c)||"memória maior")}</small><h1>${esc(c.title)}</h1></div>
    ${c.description?`<p class="desc">${esc(c.description)}</p>`:""}
    ${g.length?`<div class="quem">${rostos(g,6)}<span>${esc(junta(g.map(p=>p.name)))}</span></div>`:""}
    ${ed?`<div class="actions" style="margin-top:12px"><button class="btn pri" type="button" id="nm">＋ Memória</button><button class="btn" type="button" id="jt">Juntar as que já existem</button></div>`:""}
    ${fs.length?`<h2 class="sec">${pl(fs.length,"memória dentro","memórias dentro")}</h2>${dias.map(d=>`<h3 class="mon">${diaN(d)}${esc(fmtDate(d))}</h3>${fs.filter(x=>x.date===d).map(x=>`<button class="menor" type="button" data-mem="${esc(x.id)}">${memCover(x)}<span class="ct"><b>${esc(x.title)}</b>${x.place_name?`<small>${esc(x.place_name)}</small>`:""}${resumo(x)?`<small class="res1">${esc(resumo(x))}</small>`:""}${rostos(genteDe(x))}</span></button>`).join("")}`).join("")}`
      :`<div class="empty"><b>Ainda está vazia</b>Cada passeio, jantar ou perrengue entra como uma memória aqui dentro, com as fotos, os comentários e quem estava.</div>`}
    <div class="actions">${fs.length?`<button class="btn sun" type="button" id="as">${ic("Retro")}Assistir</button>`:""}${ed?`${m.media.some(temImg)?`<button class="btn" type="button" id="ig">Compartilhar</button><button class="btn" type="button" id="rq">Mudar capa</button>`:""}<button class="btn" type="button" id="ed">Editar</button>`:""}${possoApagar(c)?`<button class="btn danger" type="button" id="ap">Desfazer memória maior</button>`:""}</div><div id="cf"></div>`;
  };
  openFull(`<div class="pg"></div>`,(ov,close)=>{
    ov.dataset.col=id;const fim=()=>{if(!acha())close()};S.telas.add(fim);
    const draw=telaViva(ov,html,pg=>{
      const c=acha(),on=(s,f)=>{const b=pg.querySelector(s);if(b)b.onclick=f};
      on("#bk",close);on("#nm",()=>openMemForm(null,null,acha()));on("#jt",()=>openJuntar(acha()));on("#ed",()=>openColForm(acha()));on("#rq",()=>openCrop(comoMem(acha()),"collections"));
      pg.querySelectorAll("[data-mem]").forEach(b=>{b.onclick=()=>openMemory(b.dataset.mem,b);olho.observe(b)});
      on("#as",()=>{const c=acha(),fs=filhas(c);openStories({nome:c.title,capa:fotoStory(comoMem(c))||null,linha:[periodo(c),pl(fs.length,"memória","memórias")].filter(Boolean).join(", "),ms:fs,fim:"Foi assim",fimLinha:c.title})});
      on("#ig",()=>{const m=comoMem(acha());openCompartilhar({titulo:c.title,data:periodo(c),lugar:"",media:m.media,capa:capaMedia(m),frase:c.description})});
      on("#ap",()=>confirma(pg.querySelector("#cf"),`Desfazer “${c.title}”? As ${filhas(c).length||""} memórias de dentro continuam guardadas, só ficam avulsas.`.replace("As 1 memórias de dentro continuam guardadas, só ficam avulsas","A memória de dentro continua guardada, só fica avulsa").replace("As  memórias","As memórias"),"Desfazer",async()=>{await del("collections",c.id);await loadAll();close();toast("Pronto. As memórias continuam guardadas.")}));
    });
    ov._sai=()=>saiSuave(ov);ov._onclose=()=>{S.telas.delete(draw);S.telas.delete(fim)};entraPagina(ov);
  });
}
function openJuntar(c){
  const ms=[...S.mems].sort((a,b)=>b.date.localeCompare(a.date)),esta=new Set(filhas(c).map(m=>m.id)),sel=new Set(esta);
  openSheet("Juntar em “"+c.title+"”",ms.length?`<p class="hint" style="margin-top:0">Marque as que fazem parte. As fotos e os comentários continuam em cada uma.</p><ul class="pess">${ms.map(m=>{const o=colDe(m.collection_id);return `<li><label class="lin"><input type="checkbox" value="${esc(m.id)}" ${sel.has(m.id)?"checked":""}><span class="mini">${memCover({...m,media:m.media.slice()}).replace(/<span class="cnt">.*?<\/span>/,"")}</span><span class="tx"><b>${esc(m.title)}</b><small>${esc(fmtDate(m.date))}${o&&o.id!==c.id?" · hoje em "+esc(o.title):""}</small></span></label></li>`}).join("")}</ul><p class="erro" id="er" role="alert"></p><div class="actions pe1"><button class="btn pri" type="button" id="sv">Salvar</button></div>`:`<div class="empty"><b>Nenhuma memória ainda</b>Guarde a primeira aqui dentro.</div>`,(r,close)=>{
    r.querySelectorAll("input").forEach(i=>i.onchange=()=>i.checked?sel.add(i.value):sel.delete(i.value));
    const sv=r.querySelector("#sv");if(sv)sv.onclick=()=>comBotao(sv,"Salvando…",async()=>{
      const entra=[...sel].filter(i=>!esta.has(i)),sai=[...esta].filter(i=>!sel.has(i));
      if(entra.length)falhou((await sb.from("memories").update({collection_id:c.id}).in("id",entra)).error);
      if(sai.length)falhou((await sb.from("memories").update({collection_id:null}).in("id",sai)).error);
      close();await loadAll()},r.querySelector("#er"));
  });
}

/* ---------- aba de memórias ---------- */
/* Em cima fica a régua, com os anos e os meses que têm memória: tocar leva até o mês, e o grifo, na cor da listinha,
   acompanha a rolagem. O ano aparece escrito em cima do primeiro mês que ele tiver. */
const MODOS=[["tudo","Tudo","Tudo"],["maiores","Maiores","Memórias maiores"],["uma","Uma a uma","Uma a uma"]];
const suave=()=>reduced()?"auto":"smooth";
let olhoMem=null,modoAntes=0,mesAlvo=null;
function renderMem(){
  const el=$("#v-mem"),ed=!soLeitura();
  if(!S.mems.length&&!S.cols.length){poe(el,`<div class="empty"><b>Nenhuma memória ainda</b>Quando algo da lista acontecer, toque no quadradinho. A ideia vira memória, com fotos e o que mais quiser contar. Dá pra guardar algo que nem estava na lista no botão de mais, ali embaixo.</div>`);return}
  if(!S.cols.length&&S.memMode==="maiores")S.memMode="tudo";
  const modo=S.memMode,convida=!S.cols.length&&ed,meses=[];
  const coisas=[...(modo!=="uma"?S.cols.map(c=>({c,d:dataCol(c)})):[]),...(modo==="maiores"?[]:S.mems.filter(m=>modo==="uma"||!colDe(m.collection_id)).map(m=>({m,d:m.date})))].sort((a,b)=>b.d.localeCompare(a.d));
  for(const x of coisas){const k=x.d.slice(0,7),ant=meses.at(-1);if(ant?.k===k){ant.l.push(x);continue}
    const ano=k.slice(0,4);meses.push({k,ano,nome:Mes(+k.slice(5)-1),novo:ant?.ano!==ano,l:[x]})}
  const n=MODOS.findIndex(x=>x[0]===modo);
  const escolha=S.cols.length?`<div class="modos" role="toolbar" aria-label="Como ver"><i class="pil" style="transform:translateX(${n*100}%)"></i>${MODOS.map(([v,t,a])=>`<button type="button" data-md="${v}" aria-label="${a}" aria-pressed="${modo===v}">${t}${v==="maiores"?` (${S.cols.length})`:""}</button>`).join("")}</div>`:"";
  const mudou=poe(el,(convida?`<div class="notice"><b>Foi uma viagem inteira?</b>Junte os passeios numa memória maior. Cada um continua com as suas fotos e comentários.<div class="row" style="margin-top:10px"><button class="btn" type="button" id="cc">Criar memória maior</button></div></div>`:"")+
    `<div class="fixo">${escolha}<nav class="regua" aria-label="Meses e anos"><div class="rol"><i class="mk"></i>${meses.map((g,i)=>`${g.novo?`<button type="button" class="ry" data-ir="${i}" data-a="${g.ano}" aria-label="Ir para ${g.ano}">${g.ano}</button>`:""}<button type="button" class="rm" data-ir="${i}" data-a="${g.ano}" aria-label="${g.nome} de ${g.ano}">${g.nome.slice(0,3).toLowerCase()}</button>`).join("")}</div></nav></div>`+
    meses.map(g=>`<section class="mg" data-k="${g.k}">${g.novo?`<h2 class="sec">${g.ano}</h2>`:""}<div class="cab">${titGrifo(g.nome,"h3")}<small>${pl(g.l.length,"memória","memórias")}</small></div><div class="cards">${g.l.map(x=>x.c?colCard(x.c,true):memCard(x.m)).join("")}</div></section>`).join(""));
  if(!mudou){reguaRola();return}
  if(modoAntes!==n){A(el.querySelector(".pil"),[{transform:`translateX(${modoAntes*100}%)`},{transform:`translateX(${n*100}%)`}],{duration:420,easing:"cubic-bezier(.62,.02,.2,1)"});modoAntes=n}
  el.querySelectorAll("[data-md]").forEach(b=>b.onclick=()=>{if(S.memMode===b.dataset.md)return;S.memMode=b.dataset.md;mesAlvo=null;el.scrollTop=0;renderMem();rolou();el.querySelector(`[data-md="${S.memMode}"]`)?.focus({preventScroll:true});desdobra(el.querySelectorAll(".card,.gcard"))});
  el.querySelectorAll("[data-mem]").forEach(b=>{b.onclick=()=>openMemory(b.dataset.mem,b);olho.observe(b)});
  el.querySelectorAll("[data-col]").forEach(b=>b.onclick=()=>openColecao(b.dataset.col));
  olhoFolhas.disconnect();el.querySelectorAll(".gcard").forEach(ligaFolhas);document.querySelectorAll("#v-retro .dcar .dfo").forEach(r=>olhoFolhas.observe(r));
  el.querySelectorAll("[data-ir]").forEach(b=>b.onclick=()=>{mesAlvo=+b.dataset.ir;reguaRola();el.scrollTo({top:alturasMes()[mesAlvo],behavior:suave()})});
  ligaRegua(el);
  const cc=el.querySelector("#cc");if(cc)cc.onclick=()=>openColForm(null);
  revelaMem(el);reguaRola();
}
/* Cada grifo se risca e cada cartão sobe na primeira vez que aparece. Quando a lista é refeita (chegou dado novo), o que já
   foi visto fica parado no lugar. */
const memVistos=new Set();
function revelaMem(el){
  olhoMem?.disconnect();olhoMem=new IntersectionObserver(es=>{let n=0;for(const x of es){if(!x.isIntersecting)continue;const e=x.target;olhoMem.unobserve(e);memVistos.add(e._k);
    if(e.matches(".tgr"))e.classList.add("v");else{e.classList.remove("espera");A(e,[{opacity:0,transform:"translateY(30px)"},{opacity:1,offset:.45},{opacity:1,transform:"none"}],{duration:600,delay:Math.min(n++,5)*60})}}},{root:el,rootMargin:"0px 0px -4% 0px"});
  const fim=el.getBoundingClientRect().bottom;
  el.querySelectorAll(".cards>*").forEach(e=>{e._k=S.g?.id+(e.dataset.mem||e.dataset.gc);if(memVistos.has(e._k))return;
    if(reduced()||!el.clientHeight||e.getBoundingClientRect().top<fim)memVistos.add(e._k);else{e.classList.add("espera");olhoMem.observe(e)}});
  el.querySelectorAll(".tgr").forEach(e=>{e._k=S.g?.id+S.memMode+e.closest(".mg").dataset.k;if(reduced()||memVistos.has(e._k))e.classList.add("v","ja");else olhoMem.observe(e)});
}
// Onde a tela para em cada mês: o título dele logo abaixo da régua.
function alturasMes(){const el=$("#v-mem"),r=el.querySelector(".fixo"),c=r.offsetHeight+parseFloat(getComputedStyle(r).top)+6;return [...el.querySelectorAll(".mg")].map((s,i)=>i?Math.max(0,s.offsetTop-c):0)}
/* Passar o dedo de lado pelos meses: o grifo anda embaixo do dedo e a tela rola junto, na hora. Entre um mês e outro, a
   tela para no meio do caminho entre os dois. Perto da beira, a régua anda sozinha para mostrar os outros meses. Ao soltar,
   tudo assenta no mês mais perto. */
let passaMes=null;
function ligaRegua(el){
  const r=el.querySelector(".rol"),mk=r.querySelector(".mk"),bs=[...r.querySelectorAll(".rm")];let p=null,solto=false;
  const comeca=()=>{
    // A régua não pode sair de baixo do dedo: perto do alto, o cabeçalho fica parado enquanto o dedo anda.
    const fx=el.querySelector(".fixo"),cima=()=>parseFloat(getComputedStyle(fx).top);if(el.scrollTop<fx.offsetHeight+72)mostraTopo(true);
    const max=el.scrollHeight-el.clientHeight,piso=volta.on?0:Math.max(0,el.querySelector(".mg").offsetTop-fx.offsetHeight-cima());
    passaMes=p;p.anda=true;p.alt=alturasMes().map(y=>Math.min(max,Math.max(piso,y)));p.pos=bs.map(b=>[b.offsetLeft+b.offsetWidth/2,b.offsetWidth]);p.caixa=r.getBoundingClientRect();
    p.y=el.scrollTop;const m=new DOMMatrix(getComputedStyle(mk).transform);p.w=mk.offsetWidth;p.g=m.e+p.w/2;mk.style.transition="none";try{r.setPointerCapture(p.id)}catch(_){}p.quadro=requestAnimationFrame(segue)};
  const segue=()=>{
    if(!r.isConnected){if(passaMes===p)passaMes=null;p=null;return}
    const a=p.x-p.caixa.left,beira=40,v=a<beira?a-beira:a>p.caixa.width-beira?a-p.caixa.width+beira:0;if(v)r.scrollLeft+=Math.max(-beira,Math.min(beira,v))/5;
    const n=p.pos.length-1,x=Math.max(p.pos[0][0],Math.min(p.pos[n][0],a+r.scrollLeft));let i=0;while(i<n-1&&p.pos[i+1][0]<x)i++;
    const j=Math.min(n,i+1),t=j>i?(x-p.pos[i][0])/(p.pos[j][0]-p.pos[i][0]):0,meio=(a,b)=>a+(b-a)*t,k=reduced()?1:.4;
    p.g+=(x-p.g)*k;p.w+=(meio(p.pos[i][1],p.pos[j][1])-p.w)*k;p.y+=(meio(p.alt[i],p.alt[j])-p.y)*k;
    mesAlvo=t<.5?i:j;mk.style.transform=`translateX(${p.g-p.w/2}px)`;mk.style.width=p.w+"px";marcaMes(bs[mesAlvo]);el.scrollTop=p.y;p.quadro=requestAnimationFrame(segue)};
  const fim=e=>{
    if(!p||e.pointerId!==p.id)return;const q=p;p=null;if(!q.anda)return;
    cancelAnimationFrame(q.quadro);passaMes=null;solto=true;setTimeout(()=>solto=false,60);mk._x="";reguaRola();el.scrollTo({top:alturasMes()[mesAlvo],behavior:suave()})};
  r.onpointerdown=e=>{if(!e.isPrimary||e.button||p||bs.length<2)return;p={id:e.pointerId,x:e.clientX,x0:e.clientX,y0:e.clientY}};
  r.onpointermove=e=>{if(!p||e.pointerId!==p.id)return;p.x=e.clientX;if(p.anda)return;const dx=Math.abs(e.clientX-p.x0),dy=Math.abs(e.clientY-p.y0);if(dx>7&&dx>dy)comeca()};
  r.onpointerup=r.onpointercancel=fim;r.onpointerleave=e=>{if(p&&!p.anda)p=null};
  // Soltar em cima de um mês não conta como toque nele.
  r.addEventListener("click",e=>{if(solto){e.stopPropagation();e.preventDefault()}},true);
}
const marcaMes=b=>b.closest(".rol").querySelectorAll("[data-ir]").forEach(e=>e===b||e.matches(".ry")&&e.dataset.a===b.dataset.a?e.setAttribute("aria-current","true"):e.removeAttribute("aria-current"));
// Põe o grifo da régua no mês que está na tela. Ele espera o mês virar e desliza; não para no meio do caminho.
function reguaRola(){
  const el=$("#v-mem"),fx=el.querySelector(".fixo"),rg=fx?.querySelector(".regua");if(!rg||!el.clientHeight)return;
  if(passaMes){fx.classList.toggle("presa",el.scrollTop>4);return}
  const r=rg.querySelector(".rol"),mk=rg.querySelector(".mk"),bs=rg.querySelectorAll(".rm"),y=el.scrollTop,cima=parseFloat(getComputedStyle(fx).top)||0;
  // Perto do fim a linha de leitura desce, para os últimos meses também terem a vez deles.
  const max=el.scrollHeight-el.clientHeight,ln=y+cima+fx.offsetHeight+22+Math.max(0,1-(max-y)/260)*el.clientHeight*.45;
  let n=0;el.querySelectorAll(".mg").forEach((s,i)=>{if(s.offsetTop<=ln)n=i});if(max<=0)n=0;if(mesAlvo!==null&&mesAlvo<bs.length)n=mesAlvo;
  const b=bs[n],x=b.offsetLeft,w=b.offsetWidth,chave=[x,w,r.clientWidth].join();
  if(mk._x!==chave){const anda=mk._x!=null&&!reduced();mk.style.transition=anda?"":"none";mk.style.transform=`translateX(${x}px)`;mk.style.width=w+"px";mk._x=chave;r.scrollTo({left:x+w/2-r.clientWidth/2,behavior:anda?"smooth":"auto"});
    marcaMes(b)}
  fx.classList.toggle("presa",y>4&&y+cima>=fx.offsetTop-1);
}
// Quem toca num mês vê o grifo ir direto para ele. Qualquer outro gesto devolve o grifo à rolagem.
for(const t of ["touchmove","wheel","keydown","pointerdown"])addEventListener(t,e=>{if(mesAlvo!==null&&!passaMes&&((t!=="pointerdown"&&t!=="keydown")||!e.target.closest?.(".regua")))mesAlvo=null},{passive:true,capture:true});
new ResizeObserver(()=>{if(S.tab==="mem")reguaRola()}).observe($("#v-mem"));document.fonts?.ready.then(()=>reguaRola());

/* ---------- procurar ---------- */
const liso=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
function openBusca(){
  const nomeCat=o=>cat(o.category_id)?.name;
  const tudo=[...S.cols.map(c=>({tipo:"Memória maior",t:c.title,d:dataCol(c),abre:()=>openColecao(c.id),x:[c.title,c.description,periodo(c)],cats:filhas(c).map(m=>m.category_id)})),
    ...S.mems.map(m=>({tipo:"Memória",t:m.title,d:m.date,lugar:m.place_name,abre:()=>openMemory(m.id),cats:[m.category_id],x:[m.title,m.place_name,nomeCat(m),fmtDate(m.date),colDe(m.collection_id)?.title,...conversa(m).map(n=>n.text),...genteDe(m).map(p=>p.name)]})),
    ...S.items.map(i=>({tipo:i.is_list?"Ideia maior":isDone(i)?"Ideia feita":"Ideia",t:i.title,d:i.planned_on||"",lugar:i.place_name,abre:()=>openItem(i.id),cats:[i.category_id],x:[i.title,i.notes,i.place_name,nomeCat(i),paiDe(i)?.title,quemSugeriu(i),i.planned_on&&fmtDate(i.planned_on)]}))].map(o=>({...o,x:liso(o.x.filter(Boolean).join(" "))}));
  const anos=[...new Set(tudo.map(o=>o.d.slice(0,4)).filter(Boolean))].sort().reverse();
  openSheet("Procurar",`<input class="t" type="search" id="q" autofocus aria-label="Procurar" placeholder="Palavra, lugar, pessoa, mês…" autocomplete="off" enterkeyhint="search">
  <div class="dupla" style="margin-top:12px"><select class="t" id="qc" aria-label="Categoria"><option value="">Toda categoria</option>${S.cats.map(c=>`<option value="${esc(c.id)}">${esc(c.emoji+" "+c.name)}</option>`).join("")}</select><select class="t" id="qa" aria-label="Ano"><option value="">Todo ano</option>${anos.map(a=>`<option>${a}</option>`).join("")}</select></div>
  <div id="rs" aria-live="polite"></div>`,(r,close)=>{
    const q=r.querySelector("#q"),qc=r.querySelector("#qc"),qa=r.querySelector("#qa"),rs=r.querySelector("#rs");
    const draw=()=>{const ps=liso(q.value).split(/\s+/).filter(Boolean);
      if(!ps.length&&!qc.value&&!qa.value){rs.innerHTML=`<p class="hint">Procura nos títulos, comentários, lugares e em quem estava.</p>`;return}
      const l=tudo.filter(o=>ps.every(p=>o.x.includes(p))&&(!qc.value||o.cats.includes(qc.value))&&(!qa.value||o.d.startsWith(qa.value))).sort((a,b)=>b.d.localeCompare(a.d));
      rs.innerHTML=l.length?`<p class="hint">${pl(l.length,"resultado","resultados")}</p><ul class="pess">${l.slice(0,60).map((o,i)=>`<li><button class="itb" type="button" data-i="${i}"><span class="tx"><b>${esc(o.t)}</b><small>${esc([o.tipo,o.d&&fmtDate(o.d),o.lugar].filter(Boolean).join(" · "))}</small></span><span aria-hidden="true">›</span></button></li>`).join("")}</ul>${l.length>60?`<p class="hint">Mostrando 60. Escreve mais alguma palavra para achar o resto.</p>`:""}`:`<div class="empty"><b>Não achei nada</b>Tenta outra palavra ou tira o filtro.</div>`;
      rs.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{close();l[+b.dataset.i].abre()})};
    /* A folha tem o tamanho do que mostra. Com resultados ela cresce de uma vez só, de leve, e não encolhe a cada letra:
       só volta ao tamanho do começo quando a procura fica vazia. */
    const fo=r.closest(".sheet");let anda=[];
    const muda=()=>{const h=fo.offsetHeight;anda.forEach(a=>a.cancel());anda=[];fo.style.minHeight=q.value.trim()||qc.value||qa.value?`min(${h}px,92vh,92dvh)`:"";draw();
      const n=fo.offsetHeight;if(n!==h)A(fo,[{height:h+"px",minHeight:0},{height:n+"px",minHeight:0}],{duration:260,guarda:anda})};
    q.oninput=qc.onchange=qa.onchange=muda;draw();
  });
}
$("#btnBusca").onclick=()=>{if(ready())openBusca()};

/* ---------- copiar para outra listinha ---------- */
function openCopiar(m){
  const alvos=(S.lists||[]).filter(l=>!l.deleted_at&&!l.arquivo&&l.id!==S.g.id);let busy=false;
  openSheet("Copiar pra outra listinha",alvos.length?`<p class="hint" style="margin-top:0">Vai uma cópia do jeito que a memória está agora. Depois, cada uma segue sozinha.</p><label class="f">Pra onde?</label><div class="escolha">${alvos.map(l=>`<button class="btn ${cor(l.color)} lista" type="button" data-l="${esc(l.id)}"><b>${esc(l.name)}</b><small>${l.n===1?"só você":pl(l.n,"pessoa","pessoas")}</small></button>`).join("")}</div>`:`<div class="empty"><b>Você só tem esta listinha</b>Crie outra na tela inicial e volte aqui.</div>`,(r,close)=>{
    r.querySelectorAll("[data-l]").forEach(b=>b.onclick=()=>comBotao(b,"Abrindo…",async()=>{const pv=await rpc("copy_preview",{p_memory:m.id,p_target:b.dataset.l});passo2(alvos.find(l=>l.id===b.dataset.l),pv)}));
    const passo2=(l,pv)=>{
      const fotos=m.media.filter(x=>pv.media.includes(x.row)),todos=conversa(m),coms=todos.filter(n=>n.velho?pv.text:(n.tb==="memory_notes"?pv.notes:pv.comments).includes(n.id));
      const gente=pv.people.map(nomeDe).concat(m.guests||[]),sel=new Set(fotos.map(f=>f.row));
      const fora=[m.media.length-fotos.length&&pl(m.media.length-fotos.length,"foto","fotos"),todos.length-coms.length&&pl(todos.length-coms.length,"comentário","comentários")].filter(Boolean);
      const lin=(id,on,b,s)=>`<label class="marca"><input type="checkbox" ${id} ${on?"checked":""}><span><b>${b}</b>${s?`<br><small>${s}</small>`:""}</span></label>`,curto=t=>esc(t.length>90?t.slice(0,88)+"…":t);
      r.innerHTML=`<div class="convite ${cor(l.color)}"><small>Vai aparecer em</small><br><b style="font-size:20px">${esc(l.name)}</b><p class="hint">${l.n===1?"Só você vê.":pl(l.n,"pessoa vai ver.","pessoas vão ver.")} O título, a data e o lugar vão junto.</p></div>
      ${fotos.length?`<label class="f">Fotos que vão</label><div class="pick" id="cp">${fotos.map((f,i)=>`<button type="button" data-f="${esc(f.row)}" aria-label="Foto ${i+1}" aria-pressed="true"><img src="${esc(mediaThumb(f))}" alt=""></button>`).join("")}</div>`:""}
      ${coms.length?`<label class="f">Comentários que vão</label>`:""}${coms.map((n,i)=>lin(`data-n="${i}"`,n.created_by===S.me,esc(autorDe(n)),curto(n.text))).join("")}
      ${gente.length?lin('id="cpe"',true,"Quem estava",esc(junta(gente))):""}
      ${fora.length?`<p class="hint">Fica de fora: ${esc(junta(fora))} de quem não está em “${esc(l.name)}” e não liberou cópia. Cada pessoa libera em Ajustes da listinha.</p>`:""}
      <p class="erro" id="er" role="alert"></p><div class="actions"><button class="btn pri" type="button" id="go">Copiar</button></div>`;
      r.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{const f=b.dataset.f,on=!sel.has(f);on?sel.add(f):sel.delete(f);b.setAttribute("aria-pressed",String(on))});
      const go=r.querySelector("#go");go.onclick=()=>{busy=true;comBotao(go,"Copiando…",async()=>{
        const feitos=[];
        try{
          const copia=async p=>{const n=`${l.id}/${uid()}.${p.split(".").pop()}`;falhou((await sb.storage.from("media").copy(p,n)).error);feitos.push(n);return n};
          const lista=[],vai=fotos.filter(f=>sel.has(f.row));let i=0;
          for(const f of vai){go.textContent=`Copiando ${++i} de ${vai.length}…`;lista.push({id:f.row,path:await copia(f.id),thumb:f.thumb?await copia(f.thumb):null})}
          const vao=[...r.querySelectorAll("[data-n]:checked")].map(x=>coms[+x.dataset.n]),ids=tb=>vao.filter(n=>n.tb===tb).map(n=>n.id);
          await rpc("copy_memory",{p_memory:m.id,p_target:l.id,p_media:lista,p_notes:ids("memory_notes"),p_comments:ids("memory_comments"),p_text:vao.some(n=>n.velho),p_people:!!r.querySelector("#cpe")?.checked});
          busy=false;close();toast(`Copiada para “${l.name}”.`);
        }catch(e){busy=false;try{await removeFiles(feitos)}catch(_){}throw e}
      },r.querySelector("#er"))};
    };
  },{busy:()=>busy});
}

/* ---------- compartilhar ---------- */
// Cada lugar tem o seu tamanho e as suas capas, desenhadas em capas.js.
const FORMATOS={stories:{n:"Stories",dica:"Em pé. Serve também para o Status do WhatsApp.",H:1920},post:{n:"Post do Instagram",dica:"Para o feed, sozinho ou abrindo um carrossel.",H:1350},
  whats:{n:"WhatsApp",dica:"Quadrado, para mandar numa conversa.",H:1080},tiktok:{n:"TikTok",dica:"Em pé, com o texto longe dos botões do TikTok.",H:1920}};
function openCompartilhar({id,titulo,data,iso,lugar,media,capa,frase}){
  const fotos=media.filter(x=>x.kind==="photo"&&blob(x.id)),sel=fotos.length?[fotos.includes(capa)?capa:fotos[0]]:[],bm=new Map(),capaDe={};let vez=0,formato="stories";
  const manda=(()=>{try{return !!navigator.canShare?.({files:[new File([""],"a.png",{type:"image/png"})]})}catch(_){return false}})();
  openSheet("Compartilhar",`<label class="f">Onde vai aparecer?</label>${seg("fo",Object.entries(FORMATOS).map(([v,f])=>[v,f.n]),formato)}
  <label class="f" id="qc">Escolha a capa</label><div class="capas5" id="cs" role="group" aria-labelledby="qc"></div>
  <canvas class="cartao" id="cv" role="img" aria-label="Prévia da imagem"></canvas><p class="hint" id="fd" style="text-align:center">${FORMATOS[formato].dica}</p>
  ${fotos.length>1?`<label class="f">Fotos da capa, até 4</label><div class="pick" id="cp">${fotos.map((f,i)=>`<button type="button" data-i="${i}" aria-label="Foto ${i+1}" aria-pressed="${sel.includes(f)}"><img src="${esc(mediaThumb(f))}" alt="" loading="lazy"></button>`).join("")}</div>`:""}
  <label class="f" for="tt">Título</label><input class="t" id="tt" maxlength="80" value="${esc(titulo.slice(0,80))}">
  <label class="marca"><input type="checkbox" id="kd" checked><span>Mostrar a data</span></label>${lugar?`<label class="marca" style="margin-top:0"><input type="checkbox" id="kl"><span>Mostrar o lugar</span></label>`:""}
  <label class="f" for="tr">Frase</label><textarea class="t" id="tr" maxlength="120" placeholder="Opcional"></textarea>${frase?`<button class="liga" type="button" id="ur">Usar o texto que já está aqui</button>`:""}
  ${id&&fotos.some(f=>f.row)?`<div id="lk" hidden><label class="f" for="mz">Mensagem</label><textarea class="t" id="mz" maxlength="300" rows="3"></textarea><p class="hint">O link entra sozinho no fim.</p>
    <label class="f" id="ql">Fotos que aparecem no link</label><div class="pick" id="fl" role="group" aria-labelledby="ql">${fotos.map((f,i)=>`<button type="button" data-l="${i}" aria-label="Foto ${i+1}" aria-pressed="true"><img src="${esc(mediaThumb(f))}" alt="" loading="lazy"></button>`).join("")}</div>
    <p class="hint">Quem tiver o link vê o título, estas fotos e o seu nome, sem precisar de conta. A data e o lugar só aparecem se estiverem marcados acima. Não vê comentários nem o resto da listinha. Dá para desligar o link depois, aqui mesmo.</p><div id="la"></div></div>`:""}
  <p class="hint" id="hi">${manda?"Em Compartilhar, você escolhe o aplicativo ou a pessoa. ":""}A imagem é feita no seu celular e só sai daqui se você mandar. Se aparece mais gente na foto, vale perguntar antes.</p><p class="erro" id="er" role="alert"></p>
  <div class="actions pe1"><button class="btn pri" type="button" id="gl" hidden>Mandar com link</button>${manda?`<button class="btn pri" type="button" id="go">Compartilhar</button><button class="btn" type="button" id="bx">Baixar imagem</button>`:`<button class="btn pri" type="button" id="bx">Baixar imagem</button>`}</div>`,(r,close)=>{
    const cv=r.querySelector("#cv"),v=s=>r.querySelector(s);
    const pega=async f=>{if(!bm.has(f.id))bm.set(f.id,(async()=>{const x=await fetch(blob(f.id));if(!x.ok)throw new Error("foto");return createImageBitmap(await x.blob())})().catch(e=>{bm.delete(f.id);throw e}));return bm.get(f.id)};
    const draw=async()=>{const my=++vez;v("#er").textContent="";
      try{const [fs]=await Promise.all([Promise.all(sel.map(pega)),CAPAS_.letras()]);if(my!==vez||!r.isConnected)return;
        const o={fotos:fs,titulo:v("#tt").value.trim()||titulo,data:v("#kd").checked?data:"",iso,lugar:v("#kl")?.checked?lugar:"",frase:v("#tr").value.trim(),nome:S.g?.name},{H}=FORMATOS[formato],i=capaDe[formato]||0;
        cv.style.setProperty("--r",1080/H);CAPAS_.desenha(cv,formato,i,o,H);cv.dataset.pronto=formato;cv.dataset.capa=i;
        // As miniaturas usam a foto e o texto da pessoa, uma por quadro para não prender a tela.
        for(const b of v("#cs").children){await new Promise(k=>setTimeout(k));if(my!==vez||!r.isConnected)return;CAPAS_.desenha(b.querySelector("canvas"),formato,+b.dataset.k,o,H,216)}}
      catch(_){if(my===vez)v("#er").textContent="Não consegui abrir a foto. Confere a internet."}};
    const capas=()=>{const cs=v("#cs"),{H}=FORMATOS[formato];cs.scrollLeft=0;cs.style.setProperty("--r",1080/H);cs.innerHTML=CAPAS_.nomes(formato).map((n,i)=>`<button type="button" data-k="${i}" aria-pressed="${i===(capaDe[formato]||0)}"><canvas width="216" height="${Math.round(H/5)}" aria-hidden="true"></canvas><span>${n}</span></button>`).join("");
      cs.querySelectorAll("button").forEach(b=>b.onclick=()=>{capaDe[formato]=+b.dataset.k;cs.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));draw()})};capas();draw();
    bindSeg(r,"fo",x=>{formato=x;v("#fd").textContent=FORMATOS[x].dica;capas();draw();modo()},false);
    r.querySelectorAll("#cp [data-i]").forEach(b=>b.onclick=()=>{const f=fotos[+b.dataset.i],k=sel.indexOf(f);
      if(k>=0){if(sel.length===1)return;sel.splice(k,1)}else{if(sel.length===4){toast("Cabem 4 fotos. Tira uma antes.");return}sel.push(f)}b.setAttribute("aria-pressed",String(k<0));draw()});
    let tm;for(const s of ["#tt","#tr"])v(s).oninput=()=>{clearTimeout(tm);tm=setTimeout(draw,200)};for(const s of ["#kd","#kl"])if(v(s))v(s).onchange=draw;
    if(v("#ur"))v("#ur").onclick=()=>{const t=frase.replace(/\s+/g," ").trim();v("#tr").value=t.length>120?t.slice(0,119).replace(/\s+\S*$/,"")+"…":t;draw()};
    const imagem=async()=>{clearTimeout(tm);await draw();const b=await new Promise(k=>cv.toBlob(k,"image/png"));return new File([b],`listinha-${formato}.png`,{type:"image/png"})};
    const baixa=f=>{const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);toast("Imagem baixada.")};
    // No WhatsApp, a capa vai com uma mensagem e um link que abre a memória só para ver.
    const vaoL=new Set(fotos.map((_,i)=>i)),pronta=()=>mensagemLink(v("#tt").value.trim()||titulo);let mexeu=false;
    const modo=()=>{const lk=v("#lk");if(!lk)return;const w=formato==="whats";lk.hidden=v("#gl").hidden=!w;for(const [s,a,b] of [["#go","Compartilhar","Só a imagem"],["#bx","Baixar imagem","Baixar imagem"]]){const e=v(s);if(!e)continue;e.textContent=w?b:a;e.classList.toggle("pri",!w&&(s==="#go"||!manda))}
      v("#hi").hidden=w;if(w){if(!mexeu)v("#mz").value=pronta();listaLinks(v("#la"),id)}};
    if(v("#lk")){
      v("#mz").oninput=()=>{mexeu=true};v("#tt").addEventListener("input",()=>{if(!mexeu)v("#mz").value=pronta()});
      r.querySelectorAll("#fl [data-l]").forEach(b=>b.onclick=()=>{const i=+b.dataset.l;if(vaoL.has(i)){if(vaoL.size===1){toast("Deixa pelo menos uma foto.");return}vaoL.delete(i)}else vaoL.add(i);b.setAttribute("aria-pressed",String(vaoL.has(i)))});
      const gl=v("#gl");gl.onclick=()=>comBotao(gl,"Criando o link…",async()=>{
        clearTimeout(tm);await draw();const texto=v("#mz").value.trim(),capaJpg=await jpegAte(cv,580000);
        const k=await criaLink({id,titulo:v("#tt").value.trim()||titulo,data:v("#kd").checked?iso:null,lugar:v("#kl")?.checked?lugar:null,fotos:[...vaoL].sort((a,b)=>a-b).map(i=>fotos[i].row).filter(Boolean),capa:capaJpg});
        close();openLinkPronto(k,texto,capaJpg)},v("#er"));
    }
    const go=v("#go"),bx=v("#bx");bx.onclick=()=>comBotao(bx,"Preparando…",async()=>baixa(await imagem()),v("#er"));
    if(go)go.onclick=()=>comBotao(go,"Preparando…",async()=>{const f=await imagem();try{await navigator.share({files:[f]})}catch(e){if(e.name!=="AbortError")baixa(f)}},v("#er"));
  });
}

/* ---------- link para ver uma memória sem conta ---------- */
const mensagemLink=t=>`Olha que legal essa memória que a gente guardou: “${t}”. Confere aqui:`;
const enderecoLink=code=>CFG.link?`${CFG.link}/m/${code}`:new URL("../m/?c="+code,location.href).href;
// O WhatsApp só mostra a capa com menos de 600 KB.
async function jpegAte(cv,max){let b;for(const q of [.88,.78,.66,.5]){b=await new Promise(k=>cv.toBlob(k,"image/jpeg",q));if(b.size<=max)break}return b}
async function criaLink({id,titulo,data,lugar,fotos,capa}){
  const {data:k,error}=await sb.from("memory_links").insert({id:uid(),memory_id:id,title:titulo,happened_on:data,place:lugar||null,photos:fotos}).select("id,code").single();falhou(error);
  const e=(await sb.storage.from("links").upload(k.id+".jpg",capa,{contentType:"image/jpeg"})).error;if(e){await sb.from("memory_links").delete().eq("id",k.id);throw e}
  return k;
}
// A capa sai antes da linha: sem a linha, o banco não deixa mais mexer no arquivo.
async function desligaLink(k){await sb.storage.from("links").remove([k+".jpg"]);falhou((await sb.from("memory_links").delete().eq("id",k)).error)}
async function apagaCapas(mem){try{const ks=(await sb.from("memory_links").select("id").eq("memory_id",mem)).data||[];if(ks.length)await sb.storage.from("links").remove(ks.map(k=>k.id+".jpg"))}catch(_){}}
async function listaLinks(el,mem){
  const {data:todos}=await sb.from("memory_links").select("id,created_by,created_at,photos").eq("memory_id",mem).order("created_at",{ascending:false});if(!el.isConnected)return;
  // Link de quem saiu da listinha já não abre.
  const ks=(todos||[]).filter(k=>membro(k.created_by));
  el.innerHTML=ks.length?`<label class="f">Links abertos desta memória</label><ul class="coms">${ks.map((k,i)=>`<li><div><b>${esc(k.created_by===S.me?"Você":nomeDe(k.created_by))}</b> <small>${esc(new Date(k.created_at).toLocaleDateString("pt-BR",{day:"numeric",month:"short"}))}, ${pl(k.photos.length,"foto","fotos")}</small><div class="cfi"></div></div>${k.created_by===S.me||souAdmin()?`<button class="liga" type="button" data-dl="${i}">Desligar</button>`:""}</li>`).join("")}</ul>`:"";
  el.querySelectorAll("[data-dl]").forEach(b=>b.onclick=()=>confirma(b.closest("li").querySelector(".cfi"),"Desligar este link? Quem recebeu não consegue mais abrir a memória. A capa que já está na conversa continua lá.","Desligar",async()=>{await desligaLink(ks[+b.dataset.dl].id);toast("Link desligado.");await listaLinks(el,mem)}));
}
function openLinkPronto(k,texto,capa){
  const u=enderecoLink(k.code),img=URL.createObjectURL(capa),t=(texto?texto+" ":"")+u;
  // O botão é um link de verdade: o celular abre o WhatsApp direto, na escolha da pessoa ou do grupo.
  openSheet("Pronto para mandar",`<img class="cartao" style="--r:1" src="${img}" alt="Capa escolhida"><p style="overflow-wrap:anywhere">${esc(texto)} <a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\//,""))}</a></p><p class="hint">No WhatsApp você escolhe a pessoa ou o grupo e ainda pode mudar o texto.</p><p class="erro" id="er" role="alert"></p>
    <div class="actions pe1"><a class="btn pri" id="az" style="text-decoration:none" href="https://wa.me/?text=${encodeURIComponent(t)}" target="_blank" rel="noopener">Abrir o WhatsApp</a><button class="btn" type="button" id="cc">Copiar mensagem</button></div>`,r=>{
    r.querySelector("#cc").onclick=async()=>{try{await navigator.clipboard.writeText(t);toast("Mensagem copiada.")}catch(_){r.querySelector("#er").textContent="Não consegui copiar. Segura o dedo no link para copiar."}};
  },{onClose:()=>URL.revokeObjectURL(img)});
}

/* ---------- cópia guardada ao sair ---------- */
async function abreArquivo(gid,meu){
  const {data:a,error}=await sb.from("archives").select("*").eq("id",gid).maybeSingle();if(error)throw error;if(!meu())return;
  if(!a){sairDaTela("Essa cópia não existe mais.");return}
  const d=a.data;S.g={id:a.id,arquivo:true,name:a.name,color:a.color,description:d.description,quando:a.created_at,created_at:S.g.created_at};
  Object.assign(S,{membros:d.members||[],cats:d.categories,items:d.items,mems:d.memories.map(mapMem),cols:d.collections,votos:new Map(d.hearts.map(v=>[v.item_id,v])),meus:new Map()});
  await signMissing(S.mems.flatMap(x=>x.media.flatMap(y=>[y.id,y.thumb])));if(!meu())return;
  // Foto apagada no original some daqui também.
  for(const m of S.mems)m.media=m.media.filter(x=>blob(x.id));
  S.ready=true;S.failed=false;renderAll();
}
function openArquivo(){
  openSheet("Cópia guardada",`${S.g.description?`<p class="desc">${esc(S.g.description)}</p>`:""}<p>Você saiu desta listinha em ${esc(fmtDate(S.g.quando.slice(0,10)))}. Isto é o que você via naquele dia, só para ler.</p><p class="hint">Se alguém apagar uma foto no original, ela some daqui também.</p><div class="actions"><button class="btn danger" type="button" id="ap">Apagar esta cópia</button></div><div id="cf"></div>`,(r,close)=>{
    r.querySelector("#ap").onclick=()=>confirma(r.querySelector("#cf"),"Apagar a sua cópia? A listinha original não muda, mas você não consegue mais rever o que estava aqui.","Apagar",async()=>{const {error}=await sb.from("archives").delete().eq("id",S.g.id);falhou(error);await loadHub();sairDaTela("Cópia apagada.")});
  });
}
