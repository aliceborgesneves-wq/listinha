"use strict";
/* Contas, hub, listinhas, integrantes e convites. Usa as utilidades de index.html.
   Aqui só se escondem botões: quem decide o que cada pessoa pode é o banco (supabase/migrations). */
const CORES=[["coral","Coral"],["sun","Amarelo"],["mint","Verde"],["sky","Azul"],
  ["rosa","Rosa"],["laranja","Laranja"],["pessego","Pêssego"],["pistache","Pistache"],["verdinho","Verde claro"],["ceu","Azul claro"],["lilas","Lilás"],["cinza","Cinza"]];
const ERROS={ULTIMO_ADMIN:"Você é a única pessoa que administra. Escolha outro administrador antes.",SOZINHO:"Só tem você aqui. Se não quiser mais, exclua a listinha.",
  SEM_PERMISSAO:"Só administradores podem fazer isso.",NAO_E_MEMBRO:"Essa pessoa não está mais na listinha.",JA_E_MEMBRO:"Essa pessoa já está na listinha.",NAO_ACHEI:"Não achei ninguém com esse @.",
  SEM_APARELHO:"Ligue os avisos neste celular primeiro.",MUITAS_TENTATIVAS:"Muitas tentativas seguidas. Espere alguns minutos.",CONVITE_VENCIDO:"Esse convite venceu. Peça um novo.",CONVITE_CANCELADO:"Esse convite foi cancelado. Peça um novo.",
  CONVITE_REMOVIDO:"Esse convite não vale mais para você. Peça um novo a um administrador.",CONVITE_INVALIDO:"Esse convite não existe mais.",SEM_AUTORIZACAO:"Alguma coisa que você escolheu não pode mais ser copiada. Feche e tente de novo.",
  "Invalid login credentials":"E-mail ou senha não conferem.","Email not confirmed":"Confirme seu e-mail pelo link que mandamos.","already registered":"Esse e-mail já tem conta. Toque em “Já tenho conta”.",
  "Password should":"A senha precisa de pelo menos 8 caracteres.","different from the old":"Escolha uma senha diferente da atual.","not authorized":"O envio de e-mails ainda não funciona. Fale com a Alice para trocar a senha.","rate limit":"Muitos pedidos seguidos. Espere alguns minutos."};
const msgErro=e=>{const t=String(e?.message||e);const k=Object.keys(ERROS).find(k=>t.includes(k));return k?ERROS[k]:"Não deu certo. Confere a internet e tenta de novo."};
async function rpc(nome,args){const {data,error}=await sb.rpc(nome,args);if(error)throw error;return data}
const av=(p,g)=>`<span class="av${g?" g":""}" aria-hidden="true">${p?.avatar?`<img src="${esc(p.avatar)}" alt="">`:esc((p?.name||"?").trim()[0])}</span>`;
const cor=c=>"cor-"+(CORES.some(([k])=>k===c)?c:"coral");
// Trava o botão enquanto trabalha e mostra o erro no lugar certo.
async function comBotao(b,texto,fn,onde){
  if(b.disabled)return;const t=b.textContent;b.disabled=true;b.textContent=texto;if(onde)onde.textContent="";
  try{await fn()}catch(e){onde?onde.textContent=msgErro(e):toast(msgErro(e))}
  if(b.isConnected){b.disabled=false;b.textContent=t}
}
function confirma(el,texto,sim,fn){
  el.innerHTML=`<div class="confirm"><p>${esc(texto)}</p><div class="row"><button class="btn danger full" type="button">${esc(sim)}</button><button class="btn" type="button">Deixa quieto</button></div></div>`;
  const [y,n]=el.querySelectorAll("button");n.onclick=()=>el.innerHTML="";y.onclick=()=>comBotao(y,"Um instante…",fn);
  el.scrollIntoView({block:"nearest"});
}
const fechaTudo=()=>{while(stack.length){const n=stack.length;stack[n-1]();if(stack.length===n)break}};

/* ---------- porta de entrada ---------- */
const BASE=location.origin+location.pathname;
const guardado={get:()=>localStorage.getItem("listinha-convite"),set:t=>localStorage.setItem("listinha-convite",t),del:()=>localStorage.removeItem("listinha-convite")};
function porta(html,mount){
  document.getElementById("porta")?.remove();
  const el=document.createElement("div");el.className="full";el.id="porta";el.innerHTML=`<div class="pg porta">${html}</div>`;
  document.body.appendChild(el);mount&&mount(el);return el;
}
const fechaPorta=()=>document.getElementById("porta")?.remove();
const senhaHtml=(id,auto)=>`<span class="senha"><input class="t" type="password" id="${id}" autocomplete="${auto}" autocapitalize="none" spellcheck="false" minlength="8" required><button type="button" data-olho aria-label="Mostrar a senha">${ic("Olho",5)}</button></span>`;
document.addEventListener("click",e=>{const b=e.target.closest("[data-olho]");if(!b)return;const i=b.previousElementSibling,v=i.type==="password";i.type=v?"text":"password";b.innerHTML=ic(v?"OlhoFecha":"Olho",5);b.setAttribute("aria-label",v?"Ocultar a senha":"Mostrar a senha")});
const cartaoConvite=p=>`<div class="convite ${cor(p.color)}">${p.cover?`<span class="cover"><img src="${esc(p.cover)}" alt=""></span>`:""}<div class="pessoa" style="margin:0 0 8px">${av({name:p.by_name,avatar:p.by_avatar})}<span>${esc(p.by_name||"Alguém")} convidou você para</span></div><b style="font-size:22px;overflow-wrap:anywhere">${esc(p.name)}</b><p class="hint" style="margin-top:6px">${p.full_history?"Você vai ver tudo o que já está guardado.":"Você vai ver o que for guardado depois da sua entrada."}</p></div>`;

async function telaEntrar(modo,aviso){
  let pv=null;const tk=guardado.get();
  if(tk){try{pv=await rpc("preview_invite",{p_token:tk})}catch(_){}
    if(pv&&pv.state!=="ok"){guardado.del();aviso=ERROS["CONVITE_"+pv.state.toUpperCase()]||aviso;pv=null}}
  modo=modo||(pv?"criar":"entrar");const criar=modo==="criar",esqueci=modo==="esqueci";
  porta(`<h1 class="logo">${LOGO}</h1>${pv?cartaoConvite(pv):`<p class="sub">o caderno do que a gente vive junto</p>`}
  <form id="fe" novalidate><label class="f" for="em">E-mail</label><input class="t" type="email" id="em" autocomplete="email" inputmode="email" required>
  ${esqueci?"":`<label class="f" for="pw">Senha</label>${senhaHtml("pw",criar?"new-password":"current-password")}${criar?`<p class="hint">Pelo menos 8 caracteres.</p>`:""}`}
  <p class="erro" id="er" role="alert">${esc(aviso||"")}</p>
  <div class="actions"><button class="btn pri" type="submit" id="ir">${esqueci?"Mandar link por e-mail":criar?"Criar minha conta":"Entrar"}</button></div></form>
  <div class="row" style="justify-content:space-between;margin-top:14px"><button class="liga" type="button" data-m="${criar||esqueci?"entrar":"criar"}">${criar||esqueci?"Já tenho conta":"Criar uma conta"}</button>${criar||esqueci?"":`<button class="liga" type="button" data-m="esqueci">Esqueci a senha</button>`}</div>`,el=>{
    const er=el.querySelector("#er"),em=el.querySelector("#em"),pw=el.querySelector("#pw");
    el.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>telaEntrar(b.dataset.m));
    el.querySelector("#fe").onsubmit=ev=>{ev.preventDefault();
      const email=em.value.trim();if(!/^\S+@\S+\.\S+$/.test(email)){er.textContent="Confere o e-mail.";em.focus();return}
      if(pw&&(criar?pw.value.length<8:!pw.value)){er.textContent=criar?"A senha precisa de pelo menos 8 caracteres.":"Escreve a senha.";pw.focus();return}
      comBotao(el.querySelector("#ir"),"Um instante…",async()=>{
        if(esqueci){const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:BASE});if(error)throw error;telaRecado("Olhe seu e-mail",`Se ${email} tiver conta, o link para criar uma senha nova chega em instantes.`);return}
        if(criar){
          // O convite vai junto da conta: funciona mesmo se o e-mail for aberto em outro aparelho.
          const {data,error}=await sb.auth.signUp({email,password:pw.value,options:{emailRedirectTo:BASE,data:pv?{convite:tk}:{}}});if(error)throw error;
          if(!data.session){telaRecado("Falta confirmar o e-mail",`Mandamos um link para ${email}. Toque nele para continuar${pv?" e entrar na listinha":""}.`);return}
        }else{const {error}=await sb.auth.signInWithPassword({email,password:pw.value});if(error)throw error}
        await entrou();
      },er)};
  });
}
function telaRecado(titulo,texto){porta(`<h1 class="logo txt1">${esc(titulo)}</h1><p>${esc(texto)}</p><div class="actions"><button class="btn" type="button" id="vt">Voltar</button></div>`,el=>el.querySelector("#vt").onclick=()=>telaEntrar("entrar"))}
function telaNovaSenha(){
  porta(`<h1 class="logo txt1">Senha nova</h1><form id="fs" novalidate><label class="f" for="pw">Escolha a senha</label>${senhaHtml("pw","new-password")}<p class="hint">Pelo menos 8 caracteres.</p><p class="erro" id="er" role="alert"></p><div class="actions"><button class="btn pri" type="submit" id="ir">Salvar e entrar</button></div></form>`,el=>{
    el.querySelector("#fs").onsubmit=ev=>{ev.preventDefault();const v=el.querySelector("#pw").value,er=el.querySelector("#er");if(v.length<8){er.textContent=ERROS["Password should"];return}
      comBotao(el.querySelector("#ir"),"Salvando…",async()=>{const {error}=await sb.auth.updateUser({password:v});if(error)throw error;toast("Senha trocada.");await entrou()},er)}});
}
async function logout(){await soltaPush();try{localStorage.removeItem(HUBG+S.me);apagaDados();await caches.delete(CAPAS);await caches.delete(FUNDO);await apagaFotos()}catch(_){}await sb.auth.signOut({scope:"local"});location.hash="";location.reload()}

/* ---------- perfil ---------- */
async function fotoPequena(src,w,h,k){
  const bmp=src instanceof Blob?await createImageBitmap(src,{imageOrientation:"from-image"}):src;
  const c=document.createElement("canvas");c.width=w;c.height=h;
  // Mesmo recorte que object-fit: cover com o enquadramento escolhido
  const {x,y,z}=k||{x:50,y:50,z:1},s=Math.max(w/bmp.width,h/bmp.height)*z,W=bmp.width*s,H=bmp.height*s;
  c.getContext("2d").drawImage(bmp,(w-W)*x/100,(h-H)*y/100,W,H);
  for(let q=.82;q>.2;q-=.15){const u=c.toDataURL("image/jpeg",q);if(u.length<80000)return u}
  throw new Error("foto grande demais");
}
const limpaArroba=v=>v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9_.]/g,"").replace(/^[_.]+/,"").slice(0,20);
function perfilForm(p){return `<div class="pessoa"><span id="avv">${av(p,true)}</span><label class="btn botao">Escolher foto<input class="sr" type="file" id="fo" accept="image/*"></label></div>
  <label class="f" for="no">Nome</label><input class="t" id="no" maxlength="40" autocomplete="name" value="${esc(p.name||"")}">
  <label class="f" for="ar">Seu @</label><input class="t" id="ar" maxlength="21" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="${esc(p.username?"@"+p.username:"")}" placeholder="@">
  <p class="hint">É por ele que te convidam. Seu perfil não é público e seu e-mail não aparece para ninguém.</p>
  <label class="f" for="nd">Aniversário</label><div class="row niver"><select class="t" id="nd" aria-label="Dia do aniversário"><option value="">Dia</option>${Array.from({length:31},(_,i)=>`<option value="${pad(i+1)}"${(p.birthday||"").slice(3)===pad(i+1)?" selected":""}>${i+1}</option>`).join("")}</select><select class="t" id="nm" aria-label="Mês do aniversário"><option value="">Mês</option>${MESES.map((m,i)=>`<option value="${pad(i+1)}"${(p.birthday||"").slice(0,2)===pad(i+1)?" selected":""}>${m}</option>`).join("")}</select></div>
  <p class="hint">Opcional, e sem o ano. No dia, quem divide uma listinha com você recebe um aviso.</p><p class="erro" id="er" role="alert"></p>`}
function bindPerfil(r,p,novo){
  const no=r.querySelector("#no"),ar=r.querySelector("#ar"),er=r.querySelector("#er");let mexeu=!!p.username,avatar=p.avatar||null;
  no.oninput=()=>{if(!mexeu)ar.value=limpaArroba(no.value)?"@"+limpaArroba(no.value):"";if(!avatar)r.querySelector("#avv").innerHTML=av({name:no.value||"?"},true)};
  ar.oninput=()=>{mexeu=true;const v=limpaArroba(ar.value);if(ar.value!=="@"+v)ar.value=v||ar.value.startsWith("@")?"@"+v:""};
  r.querySelector("#fo").onchange=async ev=>{const f=ev.target.files[0];ev.target.value="";if(!f)return;try{avatar=await fotoPequena(f,256,256);r.querySelector("#avv").innerHTML=av({avatar},true)}catch(_){toast("Não consegui abrir essa foto. Tenta outra.")}};
  return async()=>{
    const nd=r.querySelector("#nd"),nm=r.querySelector("#nm"),o={name:no.value.trim(),username:limpaArroba(ar.value),avatar,birthday:nd.value&&nm.value?nm.value+"-"+nd.value:null};
    if(!o.name){er.textContent="Escreve seu nome.";no.focus();return false}
    if(o.username.length<3){er.textContent="O @ precisa de pelo menos 3 letras ou números.";ar.focus();return false}
    if(!nd.value!==!nm.value){er.textContent="Escolhe o dia e o mês do aniversário, ou deixa os dois vazios.";(nd.value?nm:nd).focus();return false}
    if(o.birthday&&+nd.value>[31,29,31,30,31,30,31,31,30,31,30,31][nm.value-1]){er.textContent="Esse dia não existe nesse mês.";nd.focus();return false}
    const {error}=novo?await sb.from("profiles").insert({id:S.me,...o}):await sb.from("profiles").update(o).eq("id",S.me);
    if(error){if(error.code==="23505"&&/username/.test(error.message)){er.textContent="Esse @ já é de outra pessoa. Tenta outro.";ar.focus();return false}throw error}
    S.perfil={id:S.me,...o};return true};
}
function telaPerfilNovo(){
  porta(`<h1 class="logo txt1">Como te chamam?</h1><form id="fp" novalidate>${perfilForm({})}<div class="actions"><button class="btn pri" type="submit" id="ir">Continuar</button></div></form>`,el=>{
    const salvar=bindPerfil(el,{},true);el.querySelector("#fp").onsubmit=ev=>{ev.preventDefault();comBotao(el.querySelector("#ir"),"Salvando…",async()=>{if(await salvar()){await sb.auth.updateUser({data:{tutorial:"ver"}}).catch(()=>{});await entrou()}},el.querySelector("#er"))}});
}
function openPerfil(){
  openSheet("Meu perfil",`${perfilForm(S.perfil)}<label class="f">Aparência</label><div class="seg apar" id="ap" role="group" aria-label="Aparência">${[["claro","Claro"],["escuro","Escuro"],["celular","Igual ao celular"]].map(([v,t])=>`<button type="button" data-v="${v}" aria-pressed="${aparencia===v}">${t}</button>`).join("")}</div><p class="hint">Vale só neste aparelho.</p><label class="marca"><input type="checkbox" id="mv" ${reduced()?"":"checked"}><span>Movimento na Listinha. Vale só neste aparelho.</span></label><div class="actions"><button class="btn pri" type="button" id="sv">Salvar</button><button class="btn" type="button" id="as">Avisos no celular</button><button class="btn" type="button" id="tu">Ver o tutorial</button><button class="btn" type="button" id="out">Sair deste celular</button></div>`,(r,close)=>{
    const salvar=bindPerfil(r,S.perfil,false);
    r.querySelectorAll("#ap button").forEach(b=>b.onclick=()=>{mudaAparencia(b.dataset.v);r.querySelectorAll("#ap button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)))});
    r.querySelector("#mv").onchange=ev=>mudaMovimento(ev.target.checked);
    r.querySelector("#sv").onclick=ev=>comBotao(ev.currentTarget,"Salvando…",async()=>{if(await salvar()){close();renderAll();toast("Perfil salvo.")}},r.querySelector("#er"));
    r.querySelector("#as").onclick=()=>{close();openEscolhas()};
    r.querySelector("#tu").onclick=()=>{close();abreTutorial()};
    r.querySelector("#out").onclick=logout});
}

/* ---------- tutorial da primeira vez ---------- */
/* Só abre sozinho para quem acabou de criar a conta; a conta guarda se já foi visto. Roda numa moldura
   à parte, com dados de exemplo (js/treino.js): nada do que se faz ali chega no banco nem no aparelho. */
let verTutorial=false;
const VISTO=()=>"listinha-tutorial-"+S.me,tutorialVisto=()=>{try{return localStorage.getItem(VISTO())==="visto"}catch(_){return false}};
function abreTutorial(){
  if(TREINO||document.getElementById("tutorial"))return;
  const el=document.createElement("div"),f=document.createElement("iframe"),app=$("#app"),foi=document.activeElement;
  el.id="tutorial";el.innerHTML='<p role="status">Abrindo o tutorial…</p>';f.title="Tutorial da Listinha";
  /* Dentro da moldura o iPhone não informa as bordas da tela, então elas vão daqui. */
  const m=document.createElement("i");m.style.cssText="position:absolute;visibility:hidden;padding:var(--sat) 0 var(--sab)";app.append(m);const cm=getComputedStyle(m);
  Object.assign(f.dataset,{sat:cm.paddingTop,sab:cm.paddingBottom,parado:reduced()?"1":"",tem:minhas().length?"1":""});m.remove();
  f.src="index.html?treino";el.append(f);document.body.append(el);app.inert=true;
  const sai=criar=>{removeEventListener("message",ouve);clearTimeout(tempo);app.inert=false;A(el,[{opacity:1},{opacity:0}],{duration:260,fica:1}).then(()=>el.remove());if(criar)openListaForm(null);else foi?.isConnected&&foi.focus({preventScroll:true})};
  const ouve=e=>{
    if(e.source!==f.contentWindow||e.origin!==location.origin||!e.data)return;
    if(e.data.tutorial==="pronto"){clearTimeout(tempo);el.classList.add("abriu");f.focus()}
    if(e.data.tutorial==="fim"){
      if(verTutorial){verTutorial=false;try{localStorage.setItem(VISTO(),"visto")}catch(_){}sb.auth.updateUser({data:{tutorial:"visto"}}).catch(()=>{})}
      sai(e.data.criar);if(e.data.pulou)toast("O tutorial fica guardado em Meu perfil.")}};
  // Sem internet a moldura pode não abrir: o app volta, e o tutorial tenta de novo na próxima vez.
  const tempo=setTimeout(()=>{const tentou=!verTutorial;sai();if(tentou)toast("Não consegui abrir o tutorial. Confere a internet.")},12000);
  addEventListener("message",ouve);
}

/* ---------- hub ---------- */
async function loadHub(){
  try{
    /* As capas começam a ser buscadas assim que chega a lista de listinhas, sem esperar
       as contagens de ideias e memórias: na primeira abertura do app a foto aparece antes. */
    const lsP=todas(()=>sb.from("listinhas").select("*, memberships(count)").order("created_at").order("id"));
    lsP.then(async ls=>{const cs=ls.filter(l=>!l.deleted_at).map(l=>l.cover_path);if(await signMissing(cs)&&S.lists&&!S.g)renderAll();if(await encolhe(cs)&&S.lists&&!S.g)renderAll()}).catch(()=>{});
    const [ls,ms,cv,ar,it,me,gb]=await Promise.all([lsP,
      todas(()=>sb.from("memberships").select("listinha_id,role").eq("user_id",S.me).order("listinha_id")),rpc("my_invites"),todas(()=>sb.from("archives").select("id,name,color,created_at").order("created_at",{ascending:false}).order("id")),
      todas(()=>sb.from("items").select("id,listinha_id,is_list").order("id")),todas(()=>sb.from("memories").select("id,listinha_id,item_id").order("id")),todas(()=>sb.from("goodbyes").select("id,name,by_name").order("created_at").order("id"))]);
    const feitas=new Set(me.map(m=>m.item_id)),conta=(a,f)=>{const r=new Map();for(const x of a)if(f(x))r.set(x.listinha_id,(r.get(x.listinha_id)||0)+1);return r},ni=conta(it,x=>!x.is_list&&!feitas.has(x.id)),nm=conta(me,()=>true);
    const papel=new Map(ms.map(m=>[m.listinha_id,m.role]));
    S.lists=emOrdem(ls.map(({memberships:c,...l})=>({...l,n:c[0]?.count||1,ideias:ni.get(l.id)||0,mems:nm.get(l.id)||0,role:papel.get(l.id)})).filter(l=>l.role)).concat(ar.map(a=>({...a,arquivo:true})));S.convites=cv;S.avisos=gb;S.failed=false;
    try{localStorage.setItem(HUBG+S.me,JSON.stringify(S.lists))}catch(_){}
    // O que foi excluído, ou de onde a pessoa saiu, some do aparelho também.
    apagaFotos(minhas().map(l=>l.id));apagaDados(minhas().map(l=>l.id));tiraCapas(minhas().map(l=>l.cover_path));preCarrega();
    if(!S.g){renderAll();const cs=S.lists.filter(l=>!l.deleted_at).map(l=>l.cover_path),a=await signMissing(cs),b=await encolhe(cs);if((a||b)&&!S.g)renderAll()}
  }catch(e){if(S.lists)toast("Sem internet agora. Mostrando o que já tinha carregado.");else{S.failed=true;if(!S.g)renderAll()}}
}
/* ---------- navegação: cada listinha tem endereço próprio, então o botão voltar do celular funciona ---------- */
// No tutorial o endereço troca sem criar passos no botão voltar do celular.
const irPara=id=>{const h=id?"#/l/"+id:"#/";if(TREINO){history.replaceState(null,"",h);rota();return}if(location.hash===h)rota();else location.hash=h};
function sairDaTela(msg){fechaTudo();if(msg)toast(msg);irPara(null)}
let rotou=false;
function rota(){
  if(!S.me||!S.perfil||!S.lists)return;
  const [,id,dentro=null]=location.hash.match(/^#\/l\/([0-9a-f-]{36})(?:\/([0-9a-f-]{36}))?$/)||[],l=id&&S.lists.find(x=>x.id===id&&!x.deleted_at);
  if(id&&!l){toast("Você não participa dessa listinha.");irPara(null);return}
  if((l?.id||null)===(S.g?.id||null)&&(l||!S.g)){rotou=true;if(!l)renderAll();else if(dentro!==alvo)mudaDentro(dentro);return}
  fechaTudo();baloes(false);fimAba?.();fimAbre?.();
  // Só anima quando a pessoa estava mesmo vendo a tela de onde sai.
  const era=S.g,vendo=rotou&&!document.getElementById("porta")&&!reduced(),livro=$("#livro"),direto=S.tab!=="lista"||!!S.dentro;let c=null;
  if(!l&&era&&vendo&&!era.arquivo&&S.lists.some(x=>x.id===era.id&&!x.deleted_at)){
    if(!direto){corpoDe("lista").scrollTop=0;rolou()}
    livro.classList.add("fechando");livro.inert=true}
  if(l&&!dentro&&!era&&vendo&&!l.arquivo&&!$("#v-hub").classList.contains("fora")){centra(l.id);c=capaNoHub(l.id)}
  if(!l&&era&&!era.arquivo)V_.em=era.id;
  S.g=l||null;zeraDentro(l?dentro:null);
  Object.assign(S,{cats:[],items:[],mems:[],cols:[],votos:new Map(),meus:new Map(),memMode:"tudo",membros:[],ready:false,failed:false,tab:"lista",filter:"all",showDone:false,retroYear:null});
  if(l&&!l.arquivo){leFotos(l.id).then(()=>{if(S.g?.id===l.id)hidrata(document)});if(dadosGuardados(l.id))signMissing(capasDe(S.mems)).then(()=>{if(S.g?.id===l.id)hidrata(document)}).catch(()=>{})}
  /* A lista sempre entra com as ideias se desdobrando, mesmo quando já vem do aparelho. */
  if(l){const cl=corpoDe("lista");cl._h=null;cl.innerHTML='<div class="loading"></div>'}
  if(l)for(const t of ORDEM)corpoDe(t).scrollTop=0;
  mapaSig="";renderAll();if(l)rolou();$("#abas").classList.remove("curta");
  if(!l&&era){centra(V_.em);c=capaNoHub(V_.em||"");if(livro.classList.contains("fechando")){if(direto)fechaDireto();else if(naTela(c))cresce(false,c);else{livro.classList.remove("fechando");livro.inert=false;livro.hidden=true}}c?.focus({preventScroll:true})}
  else if(naTela(c)){cresce(true,c);$("#btnVolta").focus({preventScroll:true})}
  rotou=true;scheduleLoad(0);chegaIr();
}
window.addEventListener("hashchange",()=>{if(pegaIr()){fechaTudo();rota();chegaIr()}else if(!pegaConvite())rota();else entrou()});
$("#btnVolta").onclick=()=>S.tab==="lista"&&S.dentro?voltaLista():irPara(null);
$("#btnAjustes").onclick=()=>{if(S.g)S.tab==="lista"&&maiorAberta()?openAjustesMaior():openGrupo()};

/* ---------- ajustes da listinha ---------- */
function openGrupo(){
  if(!ready()){toast("A listinha ainda não abriu.");return}
  if(soLeitura()){openArquivo();return}
  const adm=souAdmin(),so=S.membros.length===1;
  openSheet("Ajustes da listinha",`${S.g.description?`<p class="desc">${esc(S.g.description)}</p>`:""}
  <label class="f">${pl(S.membros.length,"pessoa","pessoas")}</label><ul class="pess">${S.membros.map(m=>{const dentro=`${av(m)}<span class="tx"><b>${esc(m.name)}${m.id===S.me?" (você)":""}</b><small>@${esc(m.username)}${adm&&m.history_from?" · vê a partir de "+esc(new Date(m.history_from).toLocaleDateString("pt-BR")):""}</small></span>${m.role==="admin"?`<span class="selo">administra</span>`:""}`;
    return `<li>${adm&&!so?`<button class="itb" type="button" data-p="${esc(m.id)}">${dentro}<span aria-hidden="true">›</span></button>`:dentro}</li>`}).join("")}</ul>
  ${adm?`<div class="actions"><button class="btn pri" type="button" id="cv">${so?"Só você por aqui. Convidar alguém":"Convidar"}</button></div>`:`<p class="hint">Só administradores convidam pessoas.</p>`}
  <div class="actions">${adm?`<button class="btn" type="button" id="ed">Editar nome, cor e capa</button>`:""}<button class="btn" type="button" id="ct">Categorias</button></div>
  ${so?"":`<label class="marca"><input type="checkbox" id="ac" ${membro(S.me)?.allow_copy?"checked":""}><span>Deixar que copiem para outras listinhas as fotos e os comentários que eu guardei aqui.</span></label>`}
  <div class="actions">${so?"":`<button class="btn danger" type="button" id="sa">Sair da listinha</button>`}${adm?`<button class="btn danger" type="button" id="ex">Excluir listinha</button>`:""}</div><div id="cf"></div>`,(r,close)=>{
    const on=(id,fn)=>{const b=r.querySelector(id);if(b)b.onclick=fn},cf=r.querySelector("#cf");
    on("#cv",()=>{close();openConvidar()});on("#ed",()=>{close();openListaForm(S.g)});on("#ct",()=>{close();openCategorias()});
    r.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>{close();openPessoa(membro(b.dataset.p))});
    const ac=r.querySelector("#ac");if(ac)ac.onchange=async()=>{ac.disabled=true;try{await rpc("set_allow_copy",{p_listinha:S.g.id,p_allow:ac.checked});const eu=membro(S.me);if(eu)eu.allow_copy=ac.checked;toast(ac.checked?"Liberado.":"Ninguém copia mais o que é seu.")}catch(e){ac.checked=!ac.checked;toast(msgErro(e))}ac.disabled=false};
    on("#sa",()=>{
      if(adm&&S.membros.filter(m=>m.role==="admin").length===1){cf.innerHTML=`<div class="confirm"><p>${esc(ERROS.ULTIMO_ADMIN)} Toque no nome da pessoa e em “Tornar administrador”.</p></div>`;cf.scrollIntoView({block:"nearest"});return}
      cf.innerHTML=`<div class="confirm"><p>O que você guardou continua na listinha. Quer levar uma cópia do que você vê hoje? Fica só para ler, só para você, e não recebe nada novo.</p><div class="escolha"><button class="btn pri" type="button">Guardar uma cópia e sair</button><button class="btn danger" type="button">Sair sem cópia</button><button class="btn" type="button">Deixa quieto</button></div></div>`;
      const [c1,c2,c3]=cf.querySelectorAll("button");c3.onclick=()=>cf.innerHTML="";cf.scrollIntoView({block:"nearest"});
      c1.onclick=()=>comBotao(c1,"Guardando…",async()=>{await rpc("archive_and_leave",{p_listinha:S.g.id});await loadHub();sairDaTela("Você saiu. A cópia está no pé de Minhas listinhas.")});
      c2.onclick=()=>comBotao(c2,"Saindo…",async()=>{await rpc("leave_listinha",{p_listinha:S.g.id});await loadHub();sairDaTela("Você saiu da listinha.")})});
    on("#ex",()=>confirma(cf,`Excluir “${S.g.name}” para sempre? ${oQueSome({ideias:S.items.filter(i=>!i.is_list&&!isDone(i)).length,mems:S.mems.length,n:S.membros.length})}`,"Excluir para sempre",async()=>{await excluiDeVez(S.g.id);await loadHub();sairDaTela("Listinha excluída para sempre.")}));
  });
}
function openPessoa(m){
  if(!m)return;const adm=m.role==="admin",eu=m.id===S.me,unico=adm&&S.membros.filter(x=>x.role==="admin").length===1;
  openSheet(m.name,`<div class="pessoa">${av(m,true)}<span><b>${esc(m.name)}</b><br>@${esc(m.username)}<br><small>${adm?"Administra a listinha":"Participa da listinha"}</small></span></div>
  <div class="actions">${adm?(unico?"":`<button class="btn" type="button" id="pa">Deixar de administrar</button>`):`<button class="btn pri" type="button" id="pa">Tornar administrador</button>`}${eu?"":`<button class="btn danger" type="button" id="re">Remover</button>`}</div>${unico?`<p class="hint">Toda listinha precisa de pelo menos um administrador.</p>`:""}<div id="cf"></div>`,(r,close)=>{
    const cf=r.querySelector("#cf"),pa=r.querySelector("#pa"),re=r.querySelector("#re");
    const muda=async(f,ok)=>{await f();close();toast(ok);await loadAll();if(S.g)openGrupo()};
    const papel=()=>muda(()=>rpc("set_role",{p_listinha:S.g.id,p_user:m.id,p_role:adm?"membro":"admin"}),adm?"Pronto, agora é membro.":m.name+" agora administra.");
    if(pa)pa.onclick=()=>adm?confirma(cf,"Os convites em aberto que essa pessoa criou também são cancelados.","Deixar de administrar",papel)
      :confirma(cf,`${m.name} vai poder convidar, remover pessoas, editar e excluir a listinha.${m.history_from?" Também passa a ver todo o histórico.":""}`,"Tornar administrador",papel);
    if(re)re.onclick=()=>confirma(cf,`${m.name} perde o acesso na hora. O que guardou continua na listinha.`,"Remover",()=>muda(()=>rpc("remove_member",{p_listinha:S.g.id,p_user:m.id}),m.name+" foi removido da listinha."));
  });
}

/* ---------- convidar ---------- */
function openConvidar(){
  let tudo=true;const gid=S.g.id;
  openSheet("Convidar",`<label class="f">O que a pessoa vai ver</label>${seg("hi",[["tudo","Tudo o que já existe"],["novo","Só daqui pra frente"]],"tudo")}
  <label class="f" for="ar">Pelo @</label><form class="row" id="fa" style="flex-wrap:nowrap"><input class="t" id="ar" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="@ completo" style="min-width:0"><button class="btn" type="submit" id="pr">Procurar</button></form><div id="ac" aria-live="polite"></div>
  <label class="f">Por link</label><p class="hint" style="margin-top:0">Vale 7 dias e serve para mais de uma pessoa. Quem tiver o link consegue entrar.</p><div class="actions" style="margin-top:10px"><button class="btn pri" type="button" id="cl">Criar link</button></div><div id="ln"></div>
  <div id="ab"></div>`,(r,close)=>{
    bindSeg(r,"hi",v=>{tudo=v!=="novo";r.querySelector("#ln").innerHTML=""},false);
    const ac=r.querySelector("#ac"),ab=r.querySelector("#ab");
    const abertos=async()=>{
      const {data,error}=await sb.from("invites").select("id,invited_user,full_history,created_at,expires_at,uses").eq("listinha_id",gid).is("revoked_at",null).is("closed_at",null).gt("expires_at",new Date().toISOString()).order("created_at",{ascending:false}).limit(50);
      if(error||!r.isConnected)return;
      ab.innerHTML=data.length?`<label class="f">Convites em aberto</label><ul class="pess">${data.map(i=>`<li><span class="tx"><b>${i.invited_user?"Convite por @":"Link"} de ${esc(new Date(i.created_at).toLocaleDateString("pt-BR",{day:"numeric",month:"short"}))}</b><small>${i.full_history?"vê tudo":"só daqui pra frente"} · até ${esc(new Date(i.expires_at).toLocaleDateString("pt-BR",{day:"numeric",month:"short"}))}${i.uses?" · "+pl(i.uses,"pessoa entrou","pessoas entraram"):""}</small></span><button class="btn" type="button" data-x="${esc(i.id)}">Cancelar</button></li>`).join("")}</ul>`:"";
      ab.querySelectorAll("[data-x]").forEach(b=>b.onclick=()=>comBotao(b,"…",async()=>{await rpc("revoke_invite",{p_invite:b.dataset.x});r.querySelector("#ln").innerHTML="";toast("Convite cancelado.");await abertos()}));
    };abertos();
    r.querySelector("#fa").onsubmit=ev=>{ev.preventDefault();const u=r.querySelector("#ar").value.trim();if(!u)return;ac.innerHTML="";
      comBotao(r.querySelector("#pr"),"…",async()=>{
        const [p]=await rpc("find_profile",{p_username:u});if(!p){ac.innerHTML=`<p class="hint">Não achei ninguém com esse @. Precisa ser o @ completo.</p>`;return}
        ac.innerHTML=`<div class="pessoa">${av(p)}<span class="tx"><b>${esc(p.name)}</b><small>@${esc(p.username)}</small></span><button class="btn pri" type="button">Convidar</button></div>`;
        const b=ac.querySelector("button");b.onclick=()=>comBotao(b,"…",async()=>{await rpc("invite_by_username",{p_listinha:gid,p_username:p.username,p_full_history:tudo});ac.innerHTML=`<p class="hint">Convite enviado. Ele aparece quando ${esc(p.name)} abrir a Listinha.</p>`;r.querySelector("#ar").value="";await abertos()});
      })};
    r.querySelector("#cl").onclick=ev=>comBotao(ev.currentTarget,"Criando…",async()=>{
      const [c]=await rpc("create_invite_link",{p_listinha:gid,p_full_history:tudo}),url=new URL("../grupos/",BASE).href+"#convite="+c.token,ln=r.querySelector("#ln");
      ln.innerHTML=`<label class="f" for="lk">Link do convite</label><input class="lk" id="lk" readonly value="${esc(url)}"><p class="hint">Mande agora: por segurança, o link não aparece de novo depois.</p><div class="actions"><button class="btn sun" type="button" id="co">${navigator.share?"Mandar":"Copiar link"}</button></div>`;
      ln.querySelector("#lk").onfocus=e=>e.target.select();
      ln.querySelector("#co").onclick=async()=>{
        if(navigator.share){try{await navigator.share({title:"Listinha",text:`Entra na nossa listinha “${S.g.name}”`,url});return}catch(e){if(e.name==="AbortError")return}}
        try{await navigator.clipboard.writeText(url);toast("Link copiado.")}catch(_){ln.querySelector("#lk").focus();toast("Segura no link e copia.")}};
      await abertos();
    });
  });
}

/* ---------- categorias ---------- */
function openCategorias(){
  const rows=S.cats.map(c=>({...c,_del:false}));
  openSheet("Categorias",`<div id="cr"></div>${souAdmin()?"":`<p class="hint">Você pode criar categorias e mexer nas que criou.</p>`}<div class="actions"><button class="btn" type="button" id="ac">＋ Nova categoria</button><button class="btn pri" type="button" id="sc">Salvar</button></div><div id="cf"></div>`,(r,close)=>{
    const cr=r.querySelector("#cr");
    const draw=()=>{cr.innerHTML=rows.map((c,i)=>{const pode=c._new||possoApagar(c),ro=pode?"":"disabled";return `<div class="catrow${c._del?" off":""}"><input class="em" data-e="${i}" value="${esc(c.emoji)}" maxlength="4" aria-label="Emoji" ${ro}><input data-n="${i}" value="${esc(c.name)}" maxlength="40" aria-label="Nome da categoria" ${ro}>${pode?`<button type="button" data-d="${i}" aria-label="${c._del?"Desfazer":"Apagar"} ${esc(c.name)}">${c._del?"↺":"✕"}</button>`:""}</div>`}).join("");
      cr.querySelectorAll("[data-e]").forEach(x=>x.oninput=()=>rows[+x.dataset.e].emoji=x.value);
      cr.querySelectorAll("[data-n]").forEach(x=>x.oninput=()=>rows[+x.dataset.n].name=x.value);
      cr.querySelectorAll("[data-d]").forEach(x=>x.onclick=()=>{const c=rows[+x.dataset.d];if(c._new)rows.splice(+x.dataset.d,1);else c._del=!c._del;draw()})};draw();
    r.querySelector("#ac").onclick=()=>{rows.push({id:uid(),name:"",emoji:"✨",_new:true});draw();cr.querySelector(`[data-n="${rows.length-1}"]`).focus()};
    r.querySelector("#sc").onclick=ev=>{
      const b=ev.currentTarget,dels=rows.filter(c=>c._del),used=dels.filter(c=>[...S.items,...S.mems].some(i=>i.category_id===c.id));
      const doIt=async()=>{
        for(const c of dels)await del("categories",c.id);
        let sort=S.cats.reduce((m,x)=>Math.max(m,x.sort??0),-1)+1;
        for(const c of rows){const name=(c.name||"").trim(),emoji=(c.emoji||"").trim()||"✨";if(c._del||!name)continue;const old=S.cats.find(x=>x.id===c.id);
          if(!old)await save("categories",{id:c.id,name,emoji,sort:sort++});else if(old.name!==name||old.emoji!==emoji)await save("categories",{id:c.id,name,emoji,sort:old.sort})}
        close();toast("Categorias salvas.")};
      if(used.length)confirma(r.querySelector("#cf"),`${used.map(c=>c.emoji+" "+c.name).join(", ")}: o que está dentro fica sem categoria. Pode apagar?`,"Apagar",doIt);else comBotao(b,"Salvando…",doIt)};
  });
}

/* ---------- início ---------- */
function pegaConvite(){
  const m=location.hash.match(/^#convite=([0-9a-f]{64})$/);if(!m)return false;
  guardado.set(m[1]);history.replaceState(null,"",BASE);return true;
}
async function entrou(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session){await telaEntrar();return}
  if(session.user.email==="casal@listinha.app"){await sb.auth.signOut({scope:"local"});await telaEntrar("criar","A senha compartilhada não abre mais a Listinha. Agora cada pessoa entra com a sua conta.");return}
  S.me=session.user.id;
  const {data:p,error}=await sb.from("profiles").select("*").eq("id",S.me).maybeSingle();
  if(error){porta(`<h1 class="logo">${LOGO}</h1><div class="notice"><b>Não consegui abrir</b>Confere a internet e tenta de novo.</div><div class="actions"><button class="btn pri" type="button">Tentar de novo</button></div>`,el=>el.querySelector("button").onclick=ev=>comBotao(ev.currentTarget,"Abrindo…",entrou));return}
  if(!p){telaPerfilNovo();return}
  S.perfil=p;pegaOrdem(session.user);verTutorial=session.user.user_metadata?.tutorial==="ver"&&!tutorialVisto();
  // O convite guardado na conta só vale uma vez: depois de respondido, não volta a aparecer.
  const daConta=session.user.user_metadata?.convite,visto=localStorage.getItem("listinha-visto"),tk=guardado.get()||(daConta!==visto&&daConta)||null;
  if(tk){
    let pv=null;try{pv=await rpc("preview_invite",{p_token:tk})}catch(_){toast("Não consegui abrir o convite. Confere a internet.")}
    const feito=()=>{guardado.del();localStorage.setItem("listinha-visto",tk);if(daConta)sb.auth.updateUser({data:{convite:null}}).catch(()=>{})};
    if(pv?.state==="ok"){
      porta(`<h1 class="logo">${LOGO}</h1>${cartaoConvite(pv)}<p class="erro" id="er" role="alert"></p><div class="actions"><button class="btn pri" type="button" id="si">Entrar na listinha</button><button class="btn" type="button" id="na">Agora não</button></div>`,el=>{
        el.querySelector("#si").onclick=ev=>comBotao(ev.currentTarget,"Entrando…",async()=>{const l=await rpc("accept_invite_link",{p_token:tk});feito();history.replaceState(null,"",BASE+"#/l/"+l);await abre()},el.querySelector("#er"));
        el.querySelector("#na").onclick=()=>{feito();abre()}});return}
    if(pv){feito();if(pv.state==="ja_membro")history.replaceState(null,"",BASE+"#/l/"+pv.listinha_id);else toast(ERROS["CONVITE_"+pv.state.toUpperCase()]||ERROS.CONVITE_INVALIDO)}
  }
  await abre();
}
let aoVivo=false;
/* Mostra na hora os caderninhos da última vez (com as capas guardadas no aparelho) e
   atualiza quando o banco responder. */
const HUBG="listinha-hub:";
async function hubGuardado(){
  if(S.lists||/^#\/l\//.test(location.hash))return;
  let ls=null;try{ls=JSON.parse(localStorage.getItem(HUBG+S.me)||"null")}catch(_){}
  if(!Array.isArray(ls)||!ls.length)return;
  await Promise.all(ls.filter(l=>!l.deleted_at).map(l=>capaGuardada(l.cover_path)));
  if(S.lists||S.g)return;S.lists=emOrdem(ls);S.convites=S.convites||[];renderAll();fechaPorta();
}
async function abre(){S.g=null;renderAll();await hubGuardado();await loadHub();fechaPorta();rota();avisosAbre();limpaLixo();if(verTutorial)abreTutorial();
  // A ordem pode ter mudado em outro aparelho.
  const vez=OL.vez;sb.auth.getUser().then(({data})=>{if(!data?.user||vez!==OL.vez)return;const o=S.ordem.join();pegaOrdem(data.user);if(o!==S.ordem.join()&&S.lists){S.lists=[...emOrdem(minhas()),...S.lists.filter(l=>l.deleted_at||l.arquivo)];if(!S.g)renderHub()}}).catch(()=>{});
  if(!aoVivo){aoVivo=true;startRealtime()}}
(async function boot(){
  $("#faixa").hidden=!CFG.teste;
  if(!sb){porta(`<h1 class="logo">${LOGO}</h1><div class="notice"><b>Versão em construção</b>Este endereço ainda não está ligado a um banco. A Listinha de sempre continua no endereço de sempre.</div>`);return}
  const h=location.hash,senha=/type=recovery/.test(h),linkRuim=/error_code=/.test(h);
  pegaConvite();pegaIr();renderAll();
  await sb.auth.getSession();
  if(linkRuim){history.replaceState(null,"",BASE);await telaEntrar("entrar","Esse link do e-mail venceu ou já foi usado. Entre ou peça outro.");return}
  if(senha){telaNovaSenha();return}
  await entrou();
})();
