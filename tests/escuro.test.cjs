// Modo escuro: começa claro, muda em Meu perfil, continua ao reabrir, segue o celular e tem letra legível. Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3047),FOTOS=process.env.FOTOS,id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
// Letra com contraste menor que 4,5 contra o fundo de cor lisa mais próximo.
const apagadas=()=>{
  const g=Object.assign(document.createElement("canvas"),{width:1,height:1}).getContext("2d",{willReadFrequently:true}),cor=s=>{g.clearRect(0,0,1,1);g.fillStyle=s;g.fillRect(0,0,1,1);const d=g.getImageData(0,0,1,1).data;return[d[0],d[1],d[2],d[3]/255]};
  const luz=c=>{const f=c.slice(0,3).map(v=>(v/=255)<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*f[0]+.7152*f[1]+.0722*f[2]},ruins=[];
  for(const e of document.querySelectorAll("body *")){
    // Capa, filtro marcado e fotos têm fundo em degradê ou imagem, que esta conta não enxerga.
    if(![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim())||!e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest(".capa,.chip[aria-pressed=true],.cnt,svg"))continue;
    const camadas=[];for(let p=e;p;p=p.parentElement){const c=cor(getComputedStyle(p).backgroundColor);if(c[3])camadas.push(c);if(c[3]===1)break}
    let f=[0,0,0];for(const c of camadas.reverse())f=f.map((v,i)=>c[i]*c[3]+v*(1-c[3]));
    const a=luz(cor(getComputedStyle(e).color)),b=luz(f),k=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(k<4.5)ruins.push(`${e.className||e.tagName}: ${e.textContent.trim().slice(0,30)} (${k.toFixed(1)})`)}
  return ruins};
test("modo escuro",{timeout:90000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`escuro-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"esc"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"rosa"}));
  ok(await c.from("items").insert({listinha_id:l,title:"Ver o mar"}));ok(await c.from("memories").insert({listinha_id:l,title:"Piquenique",date:new Date().toISOString().slice(0,10)}));
  const x=await nav.newContext({viewport:{width:390,height:780},hasTouch:true,isMobile:true,locale:"pt-BR",colorScheme:"dark",serviceWorkers:"block"}),p=await x.newPage();
  p.on("pageerror",e=>erros.push(e.message));await p.route(/fonts\.g|openstreetmap|openfreemap/,r=>r.abort());
  const foto=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,"escuro-"+n+".png")})}};
  const fundo=()=>p.evaluate(()=>getComputedStyle(document.querySelector("#app")).backgroundColor),PRETO="rgb(0, 0, 0)",tema=()=>p.evaluate(()=>document.querySelector("meta[name=theme-color]").content);
  await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").waitFor();
  // Sem escolher nada fica claro, mesmo num celular escuro.
  A.notEqual(await fundo(),PRETO);
  await p.click("#btnEu");const botao=n=>p.locator("#ap").getByRole("button",{name:n,exact:true});A.equal(await botao("Claro").getAttribute("aria-pressed"),"true");
  await botao("Escuro").click();A.equal(await fundo(),PRETO);A.equal(await tema(),"#000000");A.equal(await botao("Escuro").getAttribute("aria-pressed"),"true");await p.waitForTimeout(500);A.deepEqual(await p.evaluate(apagadas),[]);await foto("perfil");
  // Reabrir: já nasce escuro, antes do primeiro desenho do app.
  await p.addInitScript(()=>{new MutationObserver((_,o)=>{if(document.body){window.nasceu=document.documentElement.hasAttribute("data-escuro");o.disconnect()}}).observe(document,{childList:true,subtree:true})});
  await p.reload();await p.locator(".alb.meio").waitFor();A.equal(await p.evaluate(()=>window.nasceu),true);await p.waitForTimeout(900);A.deepEqual(await p.evaluate(apagadas),[]);await foto("inicio");
  await p.evaluate(i=>irPara(i),l);await p.waitForFunction(()=>S.g&&S.ready);
  for(const a of["lista","mem","retro"]){await p.locator(`.tb[data-tab="${a}"]`).click();await p.waitForTimeout(1300);A.deepEqual(await p.evaluate(apagadas),[],a);await foto(a)}
  // No iPhone, --alto guarda a altura da tela: as barras têm de continuar com fundo cheio.
  await p.evaluate(()=>document.documentElement.style.setProperty("--alto","844px"));await p.locator('.tb[data-tab="mapa"]').click();await p.waitForTimeout(700);
  for(const s of[".tabs","#topo"])A.equal(await p.locator(s).evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(26, 26, 26)",s);await foto("mapa");
  // Igual ao celular: acompanha o ajuste do aparelho sem reabrir.
  await p.evaluate(()=>mudaAparencia("celular"));A.equal(await fundo(),PRETO);await p.emulateMedia({colorScheme:"light"});await p.waitForFunction(()=>!document.documentElement.hasAttribute("data-escuro"));A.equal(await tema(),"#f8f2e6");
  await p.emulateMedia({colorScheme:"dark"});await p.waitForFunction(()=>document.documentElement.hasAttribute("data-escuro"));
  // E volta ao claro.
  await p.evaluate(()=>mudaAparencia("claro"));A.notEqual(await fundo(),PRETO);
  A.deepEqual(erros,[]);
});
