"use strict";
/* Treino: o app aberto dentro do tutorial. Aqui estão o banco de exemplo, que vive só na memória desta
   moldura, e os passos com os balõezinhos. Nada daqui chega no banco nem fica no aparelho. */
const MOLDURA=window.frameElement?.dataset||{};
document.documentElement.style.setProperty("--sat",MOLDURA.sat||"0px");document.documentElement.style.setProperty("--borda",MOLDURA.sab||"0px");
document.head.insertAdjacentHTML("beforeend",'<link rel="stylesheet" href="js/treino.css">');
for(const n of["localStorage","sessionStorage"]){
  // Em memória, para não encostar no que o app de verdade guarda neste aparelho.
  const m=new Map(),f={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{m.set(k,String(v))},removeItem:k=>{m.delete(k)},clear:()=>m.clear(),key:i=>[...m.keys()][i]??null,get length(){return m.size}};
  Object.defineProperty(window,n,{value:f,configurable:true})}
Object.defineProperty(window,"caches",{configurable:true,value:{open:async()=>({put:async()=>{},match:async()=>undefined,keys:async()=>[],delete:async()=>true}),keys:async()=>[],delete:async()=>true,match:async()=>undefined}});
const Banco=(()=>{
  let n=0;const id=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,"0")}`,dia=d=>new Date(Date.UTC(2026,11,30,12)-d*864e5).toISOString();
  const [nina,teo,bia]=[["Nina","ninaluz"],["Téo","teo.m"],["Bia","bia.r"]].map(([name,username])=>({id:id(),name,username,avatar:null}));
  const T={profiles:[nina,teo,bia],listinhas:[],memberships:[],categories:[],items:[],memories:[],media:[],memory_notes:[],memory_comments:[],memory_people:[],likes:[],collections:[],places:[],idea_votes:[],archives:[],goodbyes:[],notices:[],notice_prefs:[],invites:[],memory_links:[]};
  const CATS=[["Comer e beber","🍝"],["Passeios","🎟️"],["Viagens","✈️"],["Filmes e séries","🎬"],["Em casa","🏡"],["Outras","✨"]];
  function lista(name,color,foto,y,gente,d){const l={id:id(),name,color,description:null,cover_path:foto,cover_crop:{x:50,y,z:1},invite_cover:null,created_by:nina.id,created_at:dia(d),deleted_at:null};T.listinhas.push(l);
    gente.forEach((p,i)=>T.memberships.push({listinha_id:l.id,user_id:p.id,role:i?"member":"admin",joined_at:dia(d),history_from:null,allow_copy:true}));
    CATS.forEach(([name,emoji],sort)=>T.categories.push({id:id(),listinha_id:l.id,name,emoji,sort,created_at:dia(d)}));return l}
  const ideia=(l,title,c,cost,duration,a,b,i)=>{const it={id:id(),listinha_id:l.id,title,category_id:T.categories.filter(x=>x.listinha_id===l.id)[c].id,cost,duration,suggested_ids:[i%2?teo.id:nina.id],suggested_by:null,place_name:null,lat:null,lng:null,link:null,notes:null,planned_on:null,parent_id:null,is_list:false,list_cats:null,created_by:nina.id,created_at:dia(20+i)};T.items.push(it);
    [[nina,a],[teo,b]].forEach(([p,h])=>h&&T.idea_votes.push({item_id:it.id,user_id:p.id,hearts:h,secret:false}));return it};
  const mem=(l,title,date,fotos,c,o={})=>{const m={id:id(),listinha_id:l.id,item_id:null,collection_id:null,title,date,category_id:T.categories.filter(x=>x.listinha_id===l.id)[c].id,place_name:null,lat:null,lng:null,again:true,guests:null,text:null,cover_id:null,created_by:nina.id,created_at:date+"T20:00:00Z",...o};T.memories.push(m);
    fotos.forEach((path,sort)=>T.media.push({id:id(),memory_id:m.id,kind:"photo",path,thumb_path:path,sort,created_by:nina.id,author_name:null,created_at:m.created_at}));
    [nina,teo].forEach(p=>T.memory_people.push({memory_id:m.id,user_id:p.id}));return m};
  const casal=lista("Nina e Téo","rosa","casal-piquenique-1",55,[nina,teo],300);
  const its=[["Fondue na primeira noite fria",0,2,"horas",3,3],["Pôr do sol na praia",1,0,"tarde",3,2],["Karaokê com a turma",1,1,"horas",1,3],["Trilha da cachoeira",1,1,"dia",2,3],["Maratona de filmes de terror",3,0,"horas",3,1],["Aula de cerâmica",1,2,"tarde",2,2],["Feira de antiguidades",1,0,"tarde",1,2]].map((a,i)=>ideia(casal,...a,i));
  const feita=ideia(casal,"Piquenique no parque",1,0,"tarde",3,3,8);
  mem(casal,"Noite no quiosque","2026-10-11",["quiosque-noite"],0,{place_name:"Quiosque da praia",lat:-23.98,lng:-46.3});mem(casal,"Domingo de coberta e pipoca","2026-10-25",["sofa-pipoca"],4);mem(casal,"Karaokê até tarde","2026-11-14",["karaoke"],1);
  mem(casal,"Fim de tarde nas pedras","2026-11-29",["pedra-mar","casal-praia"],1);
  const pic=mem(casal,"Piquenique no parque","2026-12-13",["casal-piquenique-2","casal-piquenique-5","casal-piquenique-1"],1,{item_id:feita.id,place_name:"Parque da cidade",lat:-23.58,lng:-46.66});
  T.memory_comments.push({id:id(),memory_id:pic.id,text:"Os copos ficaram em casa. Dividimos um pote de vidro.",created_by:nina.id,author_name:null,written_at:null,created_at:"2026-12-13T21:00:00Z"});

  const enderecos=new Map(),url=p=>enderecos.get(p)||(/^[a-z0-9-]+$/.test(p)?`treino/${p}.jpg`:"");
  const de=(t,m)=>T[t].filter(x=>x.memory_id===m.id).map(x=>({...x}));
  const junta=(t,r)=>t==="listinhas"?{...r,memberships:[{count:T.memberships.filter(m=>m.listinha_id===r.id).length}]}:t==="memberships"?{...r,profiles:{...T.profiles.find(p=>p.id===r.user_id)}}:
    t==="memories"?{...r,media:de("media",r),memory_notes:de("memory_notes",r),memory_comments:de("memory_comments",r),memory_people:de("memory_people",r),likes:de("likes",r)}:t==="idea_votes"?{...r,items:{listinha_id:T.items.find(i=>i.id===r.item_id)?.listinha_id}}:{...r};
  const val=(r,k)=>k.split(".").reduce((a,b)=>a?.[b],r),CHAVE={idea_votes:["item_id","user_id"],memory_people:["memory_id","user_id"]};
  function consulta(t,linhas){
    let modo="ler",dados,um=0,ini,fim;const fs=[],os=[];
    const roda=()=>{
      const casa=r=>fs.every(f=>f(r));let out;
      if(modo==="por"){out=[].concat(dados).map(d=>{const ch=CHAVE[t]||["id"],novo={created_at:new Date().toISOString(),created_by:nina.id,...(CHAVE[t]||t==="likes"?{user_id:nina.id}:{}),...d};if(ch[0]==="id")novo.id||=id();const a=T[t].find(r=>ch.every(c=>r[c]===novo[c]));if(a){Object.assign(a,d);return a}
          const cheio=t==="memories"?{item_id:null,collection_id:null,text:null,place_name:null,lat:null,lng:null,again:null,guests:null,...novo}:t==="items"?{suggested_ids:[],suggested_by:null,...novo}:novo;T[t].push(cheio);return cheio})}
      else if(modo==="mudar"){out=T[t].filter(r=>casa(junta(t,r)));out.forEach(r=>Object.assign(r,dados));if(t==="listinhas"&&dados.color)avisa(dados.color)}
      else if(modo==="apagar"){out=T[t].filter(r=>casa(junta(t,r)));T[t]=T[t].filter(r=>!out.includes(r))}
      else out=(linhas||T[t].map(r=>junta(t,r))).filter(casa);
      out=out.map(r=>modo==="ler"?r:junta(t,r));for(const[k,asc]of[...os].reverse())out.sort((a,b)=>{const x=val(a,k),y=val(b,k);return(x<y?-1:x>y?1:0)*(asc?1:-1)});
      if(ini!=null)out=out.slice(ini,fim+1);return{data:um?(out[0]??null):out,error:null,count:out.length}};
    const q={select:()=>q,eq:(k,v)=>(fs.push(r=>val(r,k)===v),q),neq:(k,v)=>(fs.push(r=>val(r,k)!==v),q),is:(k,v)=>(fs.push(r=>(val(r,k)??null)===v),q),in:(k,v)=>(fs.push(r=>v.includes(val(r,k))),q),match:o=>(Object.entries(o).forEach(([k,v])=>q.eq(k,v)),q),
      gt:()=>q,gte:()=>q,lt:()=>q,not:()=>q,or:()=>q,filter:()=>q,limit:x=>(ini=0,fim=x-1,q),order:(k,o)=>(os.push([k,o?.ascending!==false]),q),range:(a,b)=>(ini=a,fim=b,q),single:()=>(um=1,q),maybeSingle:()=>(um=1,q),
      insert:d=>(modo="por",dados=d,q),upsert:d=>(modo="por",dados=d,q),update:d=>(modo="mudar",dados=d,q),delete:()=>(modo="apagar",q),then:(a,b)=>new Promise(r=>setTimeout(r,20)).then(roda).then(a,b),catch(f){return this.then(x=>x,f)},finally(f){return this.then(x=>{f();return x})}};
    return q}
  const avisa=c=>{};
  const RPC={my_invites:()=>[],create_listinha:a=>{const l=lista(a.p_name,a.p_color,null,50,[nina],0);l.description=a.p_description;return l.id},my_trash:()=>[],delete_listinha_forever:a=>{for(const t in T)T[t]=T[t].filter(r=>(t==="listinhas"?r.id:r.listinha_id)!==a.p_listinha)}};
  const sessao={user:{id:nina.id,email:"nina@exemplo.test",user_metadata:{}}},ok=async d=>({data:d,error:null});
  const balde={createSignedUrls:async ps=>({data:ps.map(p=>({path:p,signedUrl:url(p)})),error:null}),createSignedUrl:async p=>({data:{signedUrl:url(p)},error:null}),upload:async(p,b)=>{enderecos.set(p,URL.createObjectURL(b));return{data:{path:p},error:null}},remove:()=>ok([])};
  const cliente={from:t=>consulta(t),rpc:(nome,a={})=>{
      if(nome==="idea_hearts"){const r=T.items.filter(i=>i.listinha_id===a.p_listinha).map(i=>{const v=T.idea_votes.filter(x=>x.item_id===i.id);return{item_id:i.id,average:v.reduce((s,x)=>s+x.hearts,0)/(v.length||1),votes:v.length,named:v.filter(x=>!x.secret).map(x=>({id:x.user_id,hearts:x.hearts}))}}).filter(x=>x.votes);return consulta("idea_hearts",r)}
      return ok(null).then(()=>RPC[nome]?{data:RPC[nome](a)??null,error:null}:{data:null,error:{message:"No tutorial isso não funciona."}})},
    storage:{from:()=>balde},channel:()=>({on(){return this},subscribe(){return this}}),auth:{getSession:()=>ok({session:sessao}),getUser:()=>ok({user:sessao.user}),updateUser:()=>ok({user:sessao.user}),signOut:()=>ok(null),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})}};
  return{T,casal:casal.id,cliente};
})();
if(MOLDURA.parado)localStorage.setItem("listinha-movimento","nao");
window.supabase={createClient:()=>Banco.cliente};window.LISTINHA={url:"teste",key:"teste",link:""};
/* ---------- os balõezinhos ----------
   Cada passo ilumina um lugar. Nos passos com toque, quem avança é a própria pessoa, tocando onde o app pede. */
{
  const q=s=>document.querySelector(s),ov=s=>()=>q(".ov:not(.indo) "+s),IDEIA="Tomar café da manhã fora",FOTO="treino/cafe-da-manha.jpg";
  const linha=t=>[...document.querySelectorAll("#v-lista .it")].find(e=>e.querySelector(".gr")?.textContent===t);
  const PARTES=["Listinha","Ideias","Memórias","Abas","Convidar"];
  /* alvo: o que fica iluminado. toca: a pessoa toca ali para seguir. antes: arruma a tela. faz: troca o toque por outra coisa. */
  const PASSOS=[
    {t:"Boas-vindas à Listinha",x:"Quer ver como funciona? É rápido, e você treina numa listinha de exemplo.",b:"Começar"},
    {p:0,t:"Esta é uma listinha",x:"Cada caderninho é um grupo: o casal, a família, os amigos. Toque nele para abrir.",alvo:()=>q("#v-hub .capa[data-l]"),toca:1,r:18},
    {p:1,t:"Aqui ficam as ideias",x:"É tudo o que vocês querem fazer algum dia. Os corações mostram a vontade de cada um.",alvo:()=>q("#v-lista .it"),b:"Próximo"},
    {p:1,t:"Toque no mais",x:"É por ele que entra tudo o que é novo.",alvo:()=>q("#btnMais .bola"),clica:"#btnMais",toca:1,r:40},
    {p:1,t:"Agora toque em Ideia",x:"Ideia é o que vocês ainda querem fazer. Memória é o que já aconteceu.",alvo:()=>q("#livro.aberto #fNew"),toca:1,r:25},
    {p:1,t:"Toque em Uma ideia",x:"A opção de baixo junta várias ideias num lugar só, como uma viagem ou uma festa.",alvo:()=>q("#livro.escolhe #uma"),toca:1,r:20,cima:1},
    {p:1,t:"Só o nome já basta",x:"Escrevemos um exemplo para você. Toque em Pôr na lista.",alvo:ov("#sv"),toca:1,r:14,leve:1,antes:()=>escreve(q(".ov:not(.indo) #ti"),IDEIA)},
    {p:1,t:"Na dúvida, sorteie",x:"O Sortear escolhe uma ideia da lista por vocês.",alvo:()=>linha(IDEIA)&&q("#fSort"),b:"Próximo",r:14},
    {p:2,t:"Já fizeram? Marque aqui",x:"Toque no quadradinho. A ideia é riscada e vira memória.",alvo:()=>linha(IDEIA)?.querySelector(".ck"),toca:1,r:14},
    {p:2,t:"Ponha as fotos",x:"Toque aqui para escolher do celular. Neste treino, a foto já vem pronta.",alvo:ov(".arq"),clica:".arq",toca:1,r:14,leve:1,faz:poeFoto},
    {p:2,t:"Guarde a memória",x:"Data, lugar e comentário são opcionais. Toque em Guardar memória.",alvo:ov("#ms"),toca:1,r:14,leve:1},
    {p:2,t:"Virou memória",x:"Aqui dentro vocês comentam, curtem e compartilham com quem quiserem.",alvo:()=>q(".full:not(.indo) .gal .ft"),b:"Próximo",r:12,leve:1,depois:()=>fechaTudo()},
    {p:3,t:"Toque em Memórias",x:"Todas ficam guardadas nesta aba, da mais nova para a mais antiga.",alvo:()=>q(".full")?null:q('.tb[data-tab="mem"]'),toca:1,leve:1},
    {p:3,t:"Agora toque em Mapa",x:"Ele mostra onde vocês já foram e aonde ainda querem ir.",alvo:()=>q('.tb[data-tab="mapa"]'),toca:1,leve:1},
    {p:3,t:"E toque em Retrô",x:"É a retrospectiva: os números, os destaques e as fotos do ano.",alvo:()=>q('.tb[data-tab="retro"]'),toca:1,leve:1},
    {p:3,t:"Assistam ao ano de vocês",x:"Este botão passa as memórias em tela cheia, como stories.",alvo:()=>S.tab==="retro"?q("#play"):null,b:"Próximo",r:14,leve:1},
    {p:4,t:"Falta chamar gente",x:"Toque nos ajustes da listinha.",alvo:()=>q("#btnAjustes"),toca:1,r:24},
    {p:4,t:"Convide por aqui",x:"Dá para chamar pelo @ da pessoa ou mandar um link.",alvo:ov("#cv"),b:"Próximo",r:14,depois:()=>fechaTudo()},
    {t:"Pronto, é com você",x:"A listinha de exemplo some agora. Se quiser rever o tutorial, ele fica em Meu perfil.",...(MOLDURA.tem?{b:"Abrir a Listinha"}:{b:"Criar minha listinha",so:"Só olhar por enquanto"})},
  ];
  let raiz,furo,bal,cena,n=-1,vivo=false,solto=true,pos=null,caixa=null,parado_=0,ult="",t0=0,preparado=false,sinal=0;
  const pausa=ms=>new Promise(r=>setTimeout(r,ms));

  async function escreve(i,texto){if(!i)return;i.blur();for(let k=1;k<=texto.length&&i.isConnected;k++){i.value=texto.slice(0,k);await pausa(reduced()?0:28)}if(i.isConnected)i.value=texto}
  async function poeFoto(){
    try{const b=await (await fetch(FOTO)).blob(),d=new DataTransfer(),i=q(".ov:not(.indo) #mf");d.items.add(new File([b],"cafe.jpg",{type:"image/jpeg"}));i.files=d.files;i.dispatchEvent(new Event("change",{bubbles:true}))}catch(e){console.warn("foto do exemplo",e)}
    await pausa(500)}

  function monta(){
    raiz=document.createElement("div");raiz.className="tt-t";
    raiz.innerHTML=`<div class="tt-cena"><div class="tt-furo"></div><section class="tt-b" role="dialog" aria-label="Tutorial" tabindex="-1"></section></div><div class="tt-faixa"><button class="tt-pula" type="button">Pular tutorial</button></div>`;
    document.body.append(raiz);document.documentElement.classList.add("tut");
    [cena,furo,bal]=[".tt-cena",".tt-furo",".tt-b"].map(s=>raiz.querySelector(s));
    raiz.querySelector(".tt-pula").onclick=()=>acaba(false);
  }
  function passo(k){
    n=k;solto=false;preparado=false;parado_=0;ult="";t0=performance.now();bal.classList.remove("liga");furo.classList.remove("toca");if(!PASSOS[k].alvo){pos=null;Object.assign(furo.style,{width:0,height:0,transform:"none"})}furo.classList.toggle("nada",!PASSOS[k].alvo);
  }
  function mostra(){
    const s=PASSOS[n],meio=!s.alvo;preparado=true;
    furo.classList.toggle("toca",!!s.toca);furo.classList.toggle("leve",!!s.leve);furo.classList.add("liga");
    const doPasso=PASSOS.filter(x=>x.p===s.p),ate=doPasso.indexOf(s)+1;
    const barra=s.p==null?"":`<span class="tt-partes" role="img" aria-label="Parte ${s.p+1} de ${PARTES.length}: ${PARTES[s.p]}">${PARTES.map((_,i)=>`<u style="--p:${i<s.p?100:i>s.p?0:ate/doPasso.length*100}%"></u>`).join("")}</span>`;
    bal.innerHTML=`<i class="bico"></i><h2><span>${s.t}</span></h2><p>${s.x}</p><div class="tt-pe">${barra}${s.b?`<button class="vai" type="button">${s.b}</button>`:""}${s.so?`<button class="so" type="button">${s.so}</button>`:""}</div>`;
    bal.classList.toggle("meio",meio);
    const v=bal.querySelector(".vai"),so=bal.querySelector(".so");
    if(v)v.onclick=()=>{if(solto)return;if(n===PASSOS.length-1)return acaba(!MOLDURA.tem,true);solto=true;s.depois?.();passo(n+1)};
    if(so)so.onclick=()=>acaba(false,true);
    raiz.querySelector(".tt-pula").hidden=n===PASSOS.length-1;
    poeBalao(true);bal.classList.add("liga");
    const de=bal.classList.contains("cima")?14:-14;
    A(bal,[{opacity:0,transform:bal.style.transform+` translateY(${de}px) scale(.96)`},{opacity:1,transform:bal.style.transform}],{duration:380,easing:mola});
    A(bal.querySelector("h2 span"),[{backgroundSize:"0% 100%"},{backgroundSize:"100% 100%"}],{duration:520,delay:160,easing:"cubic-bezier(.5,.1,.3,1)",fill:"backwards"});
    (v||bal).focus({preventScroll:true});
  }
  function poeBalao(){
    const c=cena.getBoundingClientRect(),w=bal.offsetWidth,h=bal.offsetHeight,s=PASSOS[n];
    if(!s.alvo){bal.style.transform=`translate(${(c.width-w)/2}px,${Math.max(14,(c.height-h)*.46)}px)`;return}
    const f=caixa,cx=f.x+f.w/2,x=Math.max(14,Math.min(c.width-w-14,cx-w/2)),emCima=f.y,emBaixo=c.height-f.y-f.h,folga=h+30;
    const cima=(s.cima&&emCima>=folga)||emBaixo<folga&&emCima>emBaixo;let y=cima?f.y-h-18:f.y+f.h+18;y=Math.max(10,Math.min(c.height-h-10,y));
    bal.classList.toggle("cima",cima);bal.classList.toggle("baixo",!cima);
    // Alvo grande demais para caber o balão fora dele: o balão entra na borda de baixo, sem bico.
    bal.querySelector(".bico").style.cssText=`left:${Math.max(28,Math.min(w-28,cx-x))}px;${Math.max(emCima,emBaixo)<folga?"display:none":""}`;
    bal.style.transform=`translate(${x}px,${y}px)`;
  }
  function quadro(){
    if(!vivo)return;requestAnimationFrame(quadro);const s=PASSOS[n];
    if(!s.alvo){if(!preparado&&performance.now()-t0>250)mostra();else if(preparado)poeBalao();return}
    const e=s.alvo(),r=e?.getBoundingClientRect(),c=cena.getBoundingClientRect();
    if(!e||!r.width){if(preparado&&!solto){bal.classList.remove("liga");preparado=false;t0=performance.now()}
      // O lugar não apareceu: melhor seguir do que prender a pessoa.
      if(performance.now()-t0>9000&&!solto){console.warn("tutorial: sem alvo no passo",n);fechaTudo();passo(n+1)}return}
    if(!preparado&&!solto&&parado_===0&&(r.top<8||r.bottom>c.height-8))e.scrollIntoView({block:"center"});
    const g=s.toca&&!s.r?2:6,alvo={x:r.left-g,y:Math.max(4,r.top-g),w:r.width+2*g,h:r.height+2*g};alvo.h=Math.min(alvo.h,c.height-alvo.y-4);alvo.x=Math.max(3,alvo.x);alvo.w=Math.min(alvo.w,c.width-alvo.x-3);
    const chave=[r.left,r.top,r.width,r.height].map(Math.round).join();parado_=chave===ult?parado_+1:1;ult=chave;caixa=alvo;
    const k=!pos||reduced()?1:.2;pos=pos||alvo;for(const d in alvo)pos[d]+=(alvo[d]-pos[d])*k;
    Object.assign(furo.style,{transform:`translate(${pos.x}px,${pos.y}px)`,width:pos.w+"px",height:pos.h+"px",borderRadius:(s.r?s.r+4:20)+"px"});
    furo.style.setProperty("--px",1+22/pos.w);furo.style.setProperty("--py",1+22/pos.h);
    if(solto)return;
    if(!preparado&&parado_>10){s.antes?.();mostra()}else if(preparado)poeBalao();
  }
  /* Só passa o toque simples no lugar iluminado: segurar e arrastar não valem no treino. */
  const dentro=e=>raiz?.contains(e.target),noAlvo=e=>{const s=PASSOS[n];if(!s?.toca||!preparado||solto)return false;const a=s.clica?s.alvo()?.closest(s.clica):s.alvo();return !!a&&(a===e.target||a.contains(e.target))};
  for(const t of["pointerdown","pointerup","mousedown","mouseup","touchstart","touchend","dblclick","contextmenu","wheel","touchmove"])addEventListener(t,e=>{if(vivo&&!dentro(e)){e.stopPropagation();if(e.cancelable&&/wheel|move|menu/.test(t))e.preventDefault()}},{capture:true,passive:false});
  addEventListener("click",e=>{
    if(!vivo||dentro(e))return;
    if(!noAlvo(e)){e.preventDefault();e.stopPropagation();if(preparado&&performance.now()-sinal>500){sinal=performance.now();A(bal.querySelector("h2"),[0,-6,5,-3,0].map(a=>({transform:`translateX(${a}px)`})),{duration:340})}return}
    const s=PASSOS[n];solto=true;bal.classList.remove("liga");furo.classList.remove("toca");
    if(s.faz){e.preventDefault();e.stopPropagation();s.faz().then(()=>vivo&&passo(n+1))}
    else setTimeout(()=>vivo&&passo(n+1),60);
  },true);
  addEventListener("keydown",e=>{
    if(!vivo)return;if(e.key==="Escape"){e.preventDefault();e.stopPropagation();acaba(false);return}
    if(e.key==="Tab"){e.preventDefault();e.stopPropagation();const s=PASSOS[n],a=s.toca&&preparado?(s.clica?q(s.clica):s.alvo()):null,l=[a?.matches?.("label")?a.querySelector("input"):a,...raiz.querySelectorAll("button")].filter(x=>x&&x.offsetParent!==null&&getComputedStyle(x).visibility!=="hidden"),i=l.indexOf(document.activeElement);l[(i+(e.shiftKey?-1:1)+l.length)%l.length]?.focus({preventScroll:true});return}
    if(!dentro(e)&&!noAlvo(e)){e.preventDefault();e.stopPropagation()}
  },true);

  /* Quem fecha a moldura é o app de verdade, em grupos.js. */
  const avisa=m=>parent.postMessage(m,location.origin);
  function acaba(criar,ateOFim){if(!vivo)return;vivo=false;solto=true;avisa({tutorial:"fim",criar,pulou:!ateOFim})}
  addEventListener("load",async()=>{
    for(let i=0;i<200&&!(S.lists&&S.perfil&&!q("#porta"));i++)await pausa(50);
    monta();vivo=true;avisa({tutorial:"pronto"});await pausa(500);passo(0);quadro();
  });
}
