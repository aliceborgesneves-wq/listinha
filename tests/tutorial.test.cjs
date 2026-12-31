// Tutorial da primeira vez: conta nova, do começo ao fim, pular, convite, rever e conta antiga. Nada do treino pode chegar no banco. Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3047),FOTOS=process.env.FOTOS,id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const SENHA="senha-de-teste";let srv,nav;
test.before(async()=>{srv=await servidor(PORTA);nav=await chromium.launch()});
test.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
const conta=async n=>{const email=`tu-${n}-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user;return{email,id:u.id,arroba:`t${n}${id}`}};
const meta=async u=>ok(await adm.auth.admin.getUserById(u.id)).user.user_metadata.tutorial;
async function abre(u,{tela={width:390,height:844},hash=""}={}){
  const erros=[],pedidos=[],c=await nav.newContext({viewport:tela,hasTouch:true,isMobile:true,locale:"pt-BR",serviceWorkers:"block"}),p=await c.newPage();
  p.on("pageerror",e=>erros.push(e.message));p.on("console",m=>{if(/tutorial:/.test(m.text()))erros.push(m.text())});
  p.on("request",r=>{if(r.url().startsWith(URL_)&&r.frame()!==p.mainFrame())pedidos.push(r.url())});await p.route(/fonts\.g|openstreetmap|openfreemap/,r=>r.abort());
  await p.goto(`http://127.0.0.1:${PORTA}/grupos/${hash}`);if(hash){await p.getByRole("button",{name:"Já tenho conta"}).click();await p.getByRole("button",{name:"Entrar",exact:true}).waitFor()}await p.fill("#em",u.email);await p.fill("#pw",SENHA);await p.locator("form button[type=submit]").click();
  return{p,c,erros,pedidos,f:p.frameLocator("#tutorial iframe")};
}
const perfil=async(p,u)=>{await p.fill("#no","Pessoa "+u.arroba);await p.fill("#ar","@"+u.arroba);await p.click("#ir")};
const foto=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,n+".png")})}};
async function percorre(p,f,nome){
  const vistos=[];
  for(let i=0;i<19;i++){
    const h=f.locator(".tt-b.liga h2");await h.waitFor({timeout:12000});await p.waitForTimeout(650);const t=await h.textContent();vistos.push(t);if(nome)await foto(p,`${nome}-${String(i).padStart(2,"0")}`);
    const furo=f.locator(".tt-furo.toca");if(await furo.count()){const b=await furo.boundingBox();await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)}else await f.locator(".tt-b .vai").tap();
    if(i<18)await p.waitForFunction(t=>{const e=document.querySelector("#tutorial iframe").contentDocument.querySelector(".tt-b.liga h2");return !e||e.textContent!==t},t,{timeout:6000});
  }
  return vistos;
}
test("conta nova vê tudo, cria a primeira listinha e nada vai para o banco",{timeout:90000},async()=>{
  const u=await conta("a"),{p,c,erros,pedidos,f}=await abre(u);await perfil(p,u);
  await f.locator(".tt-b.liga").waitFor();A.equal(await meta(u),"ver");
  const antes=await p.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort()));
  const v=await percorre(p,f,"cel");A.equal(new Set(v).size,19);
  await p.locator("#ln").waitFor();await p.locator("#tutorial").waitFor({state:"detached"});await foto(p,"cel-fim");
  A.deepEqual(pedidos,[]);A.equal(ok(await adm.from("memberships").select("listinha_id").eq("user_id",u.id)).length,0);A.equal(ok(await adm.from("items").select("id").eq("created_by",u.id)).length,0);
  const depois=JSON.parse(await p.evaluate(()=>JSON.stringify(Object.keys(localStorage).sort()))).filter(k=>!JSON.parse(antes).includes(k));A.deepEqual(depois,["listinha-tutorial-"+u.id]);
  A.equal(await p.evaluate(async()=>(await caches.keys()).some(k=>k.includes("00000000-0000-4000"))),false);
  await p.fill("#ln","De verdade");await p.click("#sv");await p.locator(".prev").waitFor({state:"detached"});await p.waitForTimeout(600);A.equal(await meta(u),"visto");
  await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.locator(".alb.meio").waitFor();await p.waitForTimeout(800);A.equal(await p.locator("#tutorial").count(),0);
  A.deepEqual(erros,[]);await c.close();
});
test("pular no começo e no meio, fechar sem terminar, rever pelo perfil",{timeout:90000},async()=>{
  const u=await conta("b"),{p,c,erros,f}=await abre(u);await perfil(p,u);await f.locator(".tt-b.liga").waitFor();
  await p.reload();await f.locator(".tt-b.liga .vai").tap();await f.locator(".tt-furo.toca").waitFor();await f.locator(".tt-pula").tap();
  await p.locator("#tutorial").waitFor({state:"detached"});await p.waitForTimeout(500);A.equal(await meta(u),"visto");await foto(p,"pulou");
  await p.reload();await p.locator("#btnEu").waitFor();await p.waitForTimeout(700);A.equal(await p.locator("#tutorial").count(),0);
  await p.click("#btnEu");await p.waitForTimeout(600);await foto(p,"perfil");await p.click("#tu");await f.locator(".tt-b.liga").waitFor();await f.locator(".tt-pula").tap();await p.locator("#tutorial").waitFor({state:"detached"});
  A.deepEqual(erros,[]);await c.close();
});
test("quem já tinha conta não vê sozinho; quem tem listinha volta para ela, no iPad também",{timeout:90000},async()=>{
  const u=await conta("c"),x=cli(PUB);ok(await x.auth.signInWithPassword({email:u.email,password:SENHA}));ok(await x.from("profiles").insert({id:u.id,name:"Antiga",username:u.arroba}));ok(await x.rpc("create_listinha",{p_name:"Já existia",p_color:"sun"}));
  const {p,c,erros,pedidos,f}=await abre(u,{tela:{width:820,height:1180}});await p.locator(".alb.meio").waitFor();await p.waitForTimeout(1000);A.equal(await p.locator("#tutorial").count(),0);
  await p.click("#btnEu");await p.waitForTimeout(500);await p.click("#tu");await percorre(p,f,"ipad");await p.locator("#tutorial").waitFor({state:"detached"});
  A.equal(await p.locator("#ln").count(),0);A.equal(await p.locator(".alb.meio .ct b").textContent(),"Já existia");A.deepEqual(pedidos,[]);A.deepEqual(erros,[]);await c.close();
});
test("convite por link: a pessoa aceita, vê o tutorial e cai na listinha",{timeout:90000},async()=>{
  const d=await conta("d"),x=cli(PUB);ok(await x.auth.signInWithPassword({email:d.email,password:SENHA}));ok(await x.from("profiles").insert({id:d.id,name:"Dona",username:d.arroba}));
  const l=ok(await x.rpc("create_listinha",{p_name:"Da Dona",p_color:"mint"})),k=ok(await x.rpc("create_invite_link",{p_listinha:l,p_full_history:true}))[0].token;
  const u=await conta("e"),{p,c,erros,f}=await abre(u,{hash:"#convite="+k});await perfil(p,u);await p.click("#si");await f.locator(".tt-b.liga").waitFor();await f.locator(".tt-pula").tap();
  await p.locator("#tutorial").waitFor({state:"detached"});A.equal(await p.locator("#titulo").textContent(),"Da Dona");A.deepEqual(erros,[]);await c.close();
});
