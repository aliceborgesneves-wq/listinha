"use strict";
/* Avisos: o sininho do início, a notificação no celular e o lugar aonde o toque leva.
   Quem cria cada aviso, com o texto, é o banco (supabase/migrations, avisos). Aqui só se lê, se liga e se escolhe. */
const TIPOS_AVISO=[["vespera","Um dia antes da data marcada"],["ideia","Ideia nova"],["memoria","Memória nova"],["comentario","Comentário em memória"],["convite","Convite para uma listinha"],
  ["entrou","Alguém entrou na listinha"],["retro","Retrospectiva do mês e do ano"],["aniversario","Aniversários"],["voltar","Lembrete quando eu sumir"]];
const SINO=`<svg class="ic lisa" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.2 10.2a5.8 5.8 0 0 1 11.6 0c0 4.6 1.7 6.3 2.2 7H4c.5-.7 2.2-2.4 2.2-7M9.8 20.2c.5.6 1.3 1 2.2 1s1.7-.4 2.2-1M12 4.4V2.9"/></svg>`;
const NT_={lista:[],pronto:false},novos=()=>NT_.lista.filter(n=>!n.read_at).length;

/* ---------- sininho ---------- */
async function carregaAvisos(){
  if(!S.me)return;
  // O lembrete de quem sumiu e o aviso de teste não entram aqui: só servem no celular.
  const {data,error}=await sb.from("notices").select("id,kind,actor_id,title,body,go,created_at,read_at").not("kind","in","(voltar,teste)").order("created_at",{ascending:false}).limit(60);
  if(!error){NT_.lista=data;NT_.pronto=true;pintaSino()}
}
function pintaSino(){
  const b=$("#btnSino");if(!b)return;const n=novos(),t=n?`<em>${n>9?"9+":n}</em>`:"";
  if(b._n!==t){b._n=t;b.innerHTML=SINO+t}b.setAttribute("aria-label",n?`Avisos, ${pl(n,"novo","novos")}`:"Avisos");b.onclick=openAvisos;
}
const haQuanto=s=>{const m=Math.max(0,(Date.now()-new Date(s))/6e4);return m<1?"agora":m<60?`há ${Math.floor(m)} min`:m<1440?`há ${Math.floor(m/60)} h`:m<2880?"ontem":m<10080?`há ${Math.floor(m/1440)} dias`:fmtShort(s.slice(0,10))};
function openAvisos(){
  const vi=new Set(NT_.lista.filter(n=>!n.read_at).map(n=>n.id)),pessoas=new Map();
  const cara=n=>["vespera","retro"].includes(n.kind)||!n.actor_id?`<span class="av ico" aria-hidden="true">${n.kind==="retro"?traco("Retro"):ic(n.kind==="aniversario"?"Cora":"Data")}</span>`:av(pessoas.get(n.actor_id)||{name:n.kind==="aniversario"?n.title.replace("Hoje é aniversário de ",""):n.title});
  const html=()=>NT_.lista.length?`<ul class="avs">${NT_.lista.map((n,i)=>`<li><button type="button" data-n="${i}"${vi.has(n.id)?' class="novo"':""}>${cara(n)}<span class="tx"><b>${esc(n.title)}</b><small>${esc(n.body)}</small><small class="qd1">${esc(haQuanto(n.created_at))}</small></span>${vi.has(n.id)?'<i class="pt" role="img" aria-label="Novo"></i>':""}</button></li>`).join("")}</ul>`
    :`<div class="empty"><b>${NT_.pronto?"Nada por aqui ainda":"Não consegui abrir os avisos"}</b>${NT_.pronto?"Quando alguém puser uma ideia, guardar uma memória ou comentar, aparece aqui.":"Confere a internet e tenta de novo."}</div>`;
  openSheet("Avisos",`<div id="lg"></div><div id="ls">${html()}</div><div class="actions"><button class="btn" type="button" id="ec">Escolher o que chega no celular</button></div>`,(r,close)=>{
    const liga=()=>r.querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{const n=NT_.lista[+b.dataset.n];close();if(n)vaiAviso(n.go)});liga();
    r.querySelector("#ec").onclick=()=>{close();openEscolhas()};
    convite(r.querySelector("#lg"));
    const ids=[...new Set(NT_.lista.map(n=>n.actor_id).filter(Boolean))];
    if(ids.length)sb.from("profiles").select("id,name,avatar").in("id",ids).then(({data})=>{if(!data||!r.isConnected)return;data.forEach(p=>pessoas.set(p.id,p));r.querySelector("#ls").innerHTML=html();liga()});
    if(vi.size){const t=new Date().toISOString();sb.from("notices").update({read_at:t}).in("id",[...vi]).then(({error})=>{if(!error){NT_.lista.forEach(n=>{if(vi.has(n.id))n.read_at=t});pintaSino()}})}
  });
}

/* ---------- notificação no celular ---------- */
const ehApple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1;
const instalado=()=>navigator.standalone===true||matchMedia("(display-mode: standalone)").matches;
const temPush=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
const LIGOU=()=>"listinha-avisos:"+S.me,marca=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(_){}},le=k=>{try{return localStorage.getItem(k)}catch(_){return null}};
// ligado, desligado, bloqueado (a pessoa negou nos ajustes do aparelho), instalar (iPhone fora da tela de início) ou nao (aparelho sem suporte)
function estadoPush(){
  if(TREINO||!CFG.push)return "nao";
  if(!temPush())return ehApple&&!instalado()?"instalar":"nao";
  if(Notification.permission==="denied")return "bloqueado";
  return Notification.permission==="granted"&&le(LIGOU())==="sim"?"ligado":"desligado";
}
const chavePush=()=>Uint8Array.from(atob(CFG.push.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
// nova: joga fora a inscrição que o serviço de notificação já não aceita e pede outra.
async function assinatura(cria,nova){
  // Em internet lenta a primeira instalação demora: sem esperar, a pessoa autoriza e o aparelho fica de fora.
  if(cria)navigator.serviceWorker.register("sw.js").catch(()=>{});
  const reg=await Promise.race([navigator.serviceWorker.ready,espera(cria?30000:8000).then(()=>{throw new Error("sem service worker")})]);
  let s=await reg.pushManager.getSubscription();const k=chavePush(),tem=s?.options?.applicationServerKey&&new Uint8Array(s.options.applicationServerKey);
  if(s&&(nova||tem&&(tem.length!==k.length||tem.some((x,i)=>x!==k[i])))){await s.unsubscribe();s=null}
  return s||(cria?reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:k}):null);
}
async function guardaAparelho(s){const j=s.toJSON();await rpc("save_push",{p_endpoint:s.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth})}
// O banco esqueceu este aparelho porque o serviço de notificação recusou o endereço dele. Sem resposta, não é certeza.
const esquecido=async s=>{const {data,error}=await sb.rpc("push_ok",{p_endpoint:s.endpoint});return !error&&data===false};
// Deixa este aparelho pronto para receber: inscreve, troca a inscrição morta e guarda no banco.
let pushFalhou=false,conectando=null;
function conecta(){return conectando||=(async()=>{const k=LIGOU();try{
  let s=await assinatura(true);if(le(k)==="sim"&&await esquecido(s)){marca(k,null);s=await assinatura(true,true)}
  await guardaAparelho(s);marca(k,"sim");pushFalhou=false}catch(e){pushFalhou=true;throw e}finally{conectando=null}})()}
// O iPhone só mostra a pergunta se ela vier direto do toque: nada pode ser esperado antes de requestPermission.
async function ligaPush(){
  const p=await Notification.requestPermission();
  if(p!=="granted"){toast(p==="denied"?"Os avisos ficaram bloqueados neste celular.":"Tudo bem. Dá para ligar depois, no sininho.");return false}
  marca(LIGOU(),null);await conecta();toast("Avisos ligados neste celular.");return true;
}
async function desligaPush(){
  const s=await assinatura(false).catch(()=>null);if(s)await rpc("drop_push",{p_endpoint:s.endpoint});marca(LIGOU(),"nao");
}
// Ao sair da conta, este celular para de receber os avisos dela.
async function soltaPush(){if(estadoPush()!=="ligado")return;try{const s=await Promise.race([assinatura(false),espera(1500)]);if(s)await rpc("drop_push",{p_endpoint:s.endpoint})}catch(_){}marca(LIGOU(),null)}
// O aviso de teste faz o caminho inteiro: banco, serviço de notificação e celular. Se o endereço estava morto, troca e manda de novo.
async function testaPush(){
  await conecta();
  const manda=async()=>{if(!await rpc("test_push"))throw new Error("envio desligado")};
  await manda();toast("Aviso de teste a caminho. Pode fechar a Listinha e esperar um pouquinho.");
  espera(12000).then(async()=>{const s=await assinatura(false);if(s&&await esquecido(s)){await conecta();await manda()}}).catch(()=>{});
}
const COMO={instalar:"No iPhone, os avisos só chegam com a Listinha na tela de início. No Safari, toque em Compartilhar, depois em “Adicionar à Tela de Início”, e abra por lá.",
  bloqueado:"Os avisos da Listinha estão bloqueados nos ajustes deste celular. Libere por lá e volte aqui.",nao:"Este aparelho não recebe avisos. Eles continuam aparecendo no sininho."};
// Dentro do sininho: oferece ligar, ou explica o que falta.
function convite(el){
  const e=estadoPush();if(e==="ligado"||e==="nao"){el.innerHTML="";return}
  el.innerHTML=`<div class="notice avl"><b>Receber no celular</b>${esc(e==="desligado"?"Para saber na hora, mesmo com a Listinha fechada.":COMO[e])}${e==="desligado"?`<div class="actions"><button class="btn sun" type="button">Ligar avisos</button></div>`:""}</div>`;
  const b=el.querySelector("button");if(b)b.onclick=()=>comBotao(b,"Ligando…",async()=>{await ligaPush();convite(el);if(!S.g)renderHub()});
}
/* No início, uma vez só, para quem já tem listinha. */
const DISPENSOU=()=>"listinha-avisos-depois:"+S.me;
const chamaAvisos=()=>S.me&&minhas().length&&!verTutorial&&estadoPush()==="desligado"&&(Notification.permission==="default"?!le(DISPENSOU()):pushFalhou&&le(LIGOU())!=="nao")
  ?`<div class="chega avc"><span class="av ico" aria-hidden="true">${SINO}</span><span>${pushFalhou?"<b>Falta terminar de ligar os avisos</b><br>Este celular já deixou, mas a ligação não se completou.":"<b>Quer receber avisos?</b><br>De ideia nova, memória, comentário e da véspera do que tem data."}</span><button class="btn pri" type="button" data-avs="sim">Ligar avisos</button><button class="btn" type="button" data-avs="nao">Agora não</button></div>`:"";
document.addEventListener("click",e=>{const b=e.target.closest?.("[data-avs]");if(!b)return;
  if(b.dataset.avs==="nao"){if(pushFalhou)marca(LIGOU(),"nao");marca(DISPENSOU(),"1");renderHub();toast("Dá para ligar depois, no sininho.");return}
  comBotao(b,"Ligando…",async()=>{await ligaPush();renderHub()})});

function openEscolhas(){
  const e=estadoPush();
  openSheet("Avisos no celular",`<label class="marca"><input type="checkbox" id="cel" ${e==="ligado"?"checked":""} ${["ligado","desligado"].includes(e)?"":"disabled"}><span><b>Receber neste celular</b><br><small>${esc(COMO[e]||"Vale só para este aparelho. Das 23h às 8h ele fica quieto.")}</small></span></label><div class="actions" id="tst" ${e==="ligado"?"":"hidden"}><button class="btn" type="button" id="bt">Mandar um aviso de teste</button></div><p class="hint" id="tsh" ${e==="ligado"?"":"hidden"}>Se ele não aparecer, veja nos ajustes do celular se a Listinha pode mostrar notificações e se o modo Foco ou Não Perturbe está desligado.</p>
  <label class="f">O que chega</label><p class="hint" style="margin-top:0">O que você desmarcar para de tocar no celular, mas continua no sininho.</p><div id="tp" class="tps"><div class="loading">Um instante…</div></div>`,async r=>{
    const c=r.querySelector("#cel"),bt=r.querySelector("#bt");bt.onclick=()=>comBotao(bt,"Mandando…",testaPush);c.onchange=async()=>{const quer=c.checked;c.disabled=true;try{if(quer)c.checked=await ligaPush();else{await desligaPush();toast("Avisos desligados neste celular.")}}catch(x){c.checked=!quer;toast(msgErro(x))}c.disabled=Notification.permission==="denied";r.querySelector("#tst").hidden=r.querySelector("#tsh").hidden=!c.checked;if(!S.g)renderHub()};
    const {data,error}=await sb.from("notice_prefs").select("off").eq("user_id",S.me).maybeSingle(),tp=r.querySelector("#tp");if(!r.isConnected)return;
    if(error){tp.innerHTML=`<p class="hint">Não consegui abrir as suas escolhas. Confere a internet.</p>`;return}
    let fora=new Set(data?.off||[]),fila=Promise.resolve();
    tp.innerHTML=TIPOS_AVISO.map(([k,t])=>`<label class="marca"><input type="checkbox" data-t="${k}" ${fora.has(k)?"":"checked"}><span>${t}</span></label>`).join("");
    tp.querySelectorAll("[data-t]").forEach(x=>x.onchange=()=>{x.checked?fora.delete(x.dataset.t):fora.add(x.dataset.t);
      fila=fila.then(async()=>{const {error}=await sb.from("notice_prefs").upsert({user_id:S.me,off:[...fora]});if(error){x.checked=!x.checked;x.checked?fora.delete(x.dataset.t):fora.add(x.dataset.t);toast(msgErro(error))}})});
  });
}

/* ---------- aonde o toque leva ----------
   Endereço #ir/l/<listinha>[/i/<ideia> | /m[/<memória>] | /r/<ano>[-<mês>]]. Espera a listinha abrir e, se o que
   ele aponta ainda não veio, espera o banco responder antes de dizer que não existe mais. */
let ir=null;
function pegaIr(){
  if(!location.hash.startsWith("#ir/"))return false;
  const m=location.hash.match(/^#ir\/l\/([0-9a-f-]{36})(?:\/([imr])(?:\/([0-9a-f-]+))?)?$/);
  ir=m&&m[2]?{l:m[1],t:m[2],x:m[3]||""}:null;history.replaceState(null,"",BASE+(m?"#/l/"+m[1]:"#/"));return true;
}
function vaiAviso(go){if(TREINO)return;fechaTudo();history.replaceState(null,"","#ir/"+go);pegaIr();rota();chegaIr()}
async function chegaIr(fresco){
  if(!ir||!S.g||!ready())return;
  if(S.g.id!==ir.l){ir=null;return}
  const {t,x}=ir,item=t==="i"&&S.items.find(i=>i.id===x),mem=t==="m"&&x&&S.mems.find(m=>m.id===x);
  if((t==="i"&&!item||t==="m"&&x&&!mem)&&!fresco){scheduleLoad(0);return}
  const gid=ir.l;ir=null;
  // Deixa o caderninho terminar de abrir antes de trocar de aba ou subir uma folha.
  for(let i=0;fimAbre&&i<40;i++)await espera(50);if(S.g?.id!==gid)return;
  if(t==="i"){item?openItem(x):toast("Essa ideia não está mais na listinha.");return}
  if(t==="m"){await irAba("mem");if(x)mem?openMemory(x):toast("Essa memória não está mais na listinha.");return}
  const [ano,mes]=x.split("-").map(Number);S.retroYear=ano;await irAba("retro");
  if(mes)retroDoMes(ano,mes);
}
const irAba=async t=>{if(S.tab!==t){vaiTab(t);for(let i=0;fimAba&&i<30;i++)await espera(50)}else renderAll()};
function retroDoMes(ano,mes){
  const ms=retroData(ano).ms.filter(m=>parseD(m.date).getMonth()===mes-1);if(!ms.length){toast(`Nenhuma memória de ${MESES[mes-1]} por aqui.`);return}
  openStories({nome:MESES[mes-1][0].toUpperCase()+MESES[mes-1].slice(1),linha:`${pl(ms.length,"memória","memórias")} em ${S.g.name}`,capa:capaListinha(ms),ms,fim:"Que venham mais",fimLinha:`Até a retrospectiva de ${MESES[mes%12]}.`});
}
if(!TREINO)navigator.serviceWorker?.addEventListener("message",e=>{if(typeof e.data?.ir==="string"&&S.perfil&&S.lists)vaiAviso(e.data.ir);else if(typeof e.data?.ir==="string"){history.replaceState(null,"","#ir/"+e.data.ir);pegaIr()}});

/* ---------- ao abrir ---------- */
let vistoEm=0,religEm=0;
function avisosAbre(){
  if(TREINO||!S.me)return;carregaAvisos();
  if(Date.now()-vistoEm>30*6e4){vistoEm=Date.now();sb.rpc("seen").then(({error})=>{if(error)vistoEm=0})}
  // Quem já deixou e não desligou tem que estar recebendo. O endereço do aparelho muda ou morre sozinho, e a ligação pode ter
  // parado no meio: ao abrir, e de tempos em tempos, ele é conferido e guardado de novo.
  if(Date.now()-religEm>30*6e4&&CFG.push&&temPush()&&Notification.permission==="granted"&&le(LIGOU())!=="nao"){
    religEm=Date.now();const antes=estadoPush();conecta().catch(()=>{religEm=0}).then(()=>{if(!S.g&&(pushFalhou||estadoPush()!==antes))renderHub()})}
}
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&S.perfil)avisosAbre()});
