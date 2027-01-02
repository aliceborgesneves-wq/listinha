// Endereços favoritos: guardar, usar em ideia e memória, tirar, desfazer, regras do banco e banco sem a tabela. Tudo inventado.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3063,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase();const u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.email=email;return c}
const ACHADO={features:[{properties:{osm_type:"N",osm_id:1,name:"Padaria Pãozinho",street:"Rua das Flores",housenumber:"12",district:"Centro",city:"Santos"},geometry:{coordinates:[-46.333331,-23.961119]}}]};
test("endereços favoritos",{timeout:120000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const [alice,lucas,bia,fora]=await Promise.all(["Alice","Lucas","Bia","Fora"].map(conta));
  const l=ok(await alice.rpc("create_listinha",{p_name:"Nossa turma",p_color:"sun"}));
  const entra=async(c,tudo)=>ok(await c.rpc("accept_invite_link",{p_token:ok(await alice.rpc("create_invite_link",{p_listinha:l,p_full_history:tudo}))[0].token}));
  await entra(lucas,true);
  const abrir=async(u,ap={},semTabela=false)=>{const x=await nav.newContext({...devices["iPhone 13"],...ap,locale:"pt-BR",serviceWorkers:"block"});
    await x.route(/fonts\.g|openstreetmap|openfreemap/,r=>r.abort());await x.route(/komoot/,r=>r.fulfill({json:ACHADO,headers:{"access-control-allow-origin":"*"}}));
    if(semTabela)await x.route(/rest\/v1\/places/,r=>r.fulfill({status:404,json:{code:"PGRST205",message:"Could not find the table",details:null,hint:null},headers:{"access-control-allow-origin":"*"}}));
    const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));await p.goto(SITE+"#/l/"+l);await p.fill("#em",u.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();
    await p.locator("#titulo",{hasText:"Nossa turma"}).waitFor();await p.waitForFunction(()=>S.ready);return p};
  const shot=async(p,n)=>{A.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(".sheet,.sb")].every(e=>e.scrollWidth<=e.clientWidth+1)),"tela larga demais: "+n);
    if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.locator("#pl").evaluate(e=>e.scrollIntoView({block:"center"}));await p.waitForTimeout(700);await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const ideia=async p=>{await p.click("#btnMais");await p.click("#fNew");await p.click("#uma");await p.locator("#ti").waitFor()},memoria=async p=>{await p.click("#btnMais");await p.click("#fNewM");await p.locator("#mt").waitFor()};
  const places=async c=>ok(await c.from("places").select("*").eq("listinha_id",l)),chip=(p,n)=>p.locator("#plFavs button",{hasText:n});
  const pa=await abrir(alice);
  await t.test("favoritar na ideia, com apelido",async()=>{
    await ideia(pa);await pa.fill("#ti","Café da manhã");A.equal(await pa.locator("#plFav").isVisible(),false,"sem ponto no mapa não há o que favoritar");A.equal(await pa.locator("#plFavs").isVisible(),false);
    await pa.fill("#pl","padaria");await pa.locator("#plRes button").click();await shot(pa,"01-marcado");
    await pa.click("#plFav");A.equal(await pa.inputValue("#plNm"),"Padaria Pãozinho, Rua das Flores, 12, Centro");await pa.fill("#plNm","Padaria da esquina");await shot(pa,"02-nome");
    await pa.click("#plNmOk");await chip(pa,"Padaria da esquina").waitFor();A.equal(await pa.inputValue("#pl"),"Padaria da esquina");A.equal(await pa.locator("#plFav").innerText(),"Favorito");await shot(pa,"03-favorito");
    await pa.click("#sv");await pa.locator("#v-lista .it",{hasText:"Café da manhã"}).waitFor();
    const [f]=await places(alice);A.deepEqual([f.name,f.lat,f.lng],["Padaria da esquina",-23.96112,-46.33333]);
    const [i]=ok(await alice.from("items").select("place_name,lat,lng").eq("listinha_id",l));A.deepEqual(i,{place_name:"Padaria da esquina",lat:f.lat,lng:f.lng});
  });
  await t.test("usar o favorito na memória, com um toque, e desmarcar",async()=>{
    await memoria(pa);await pa.fill("#mt","Pão na chapa");await chip(pa,"Padaria").click();A.equal(await pa.inputValue("#pl"),"Padaria da esquina");await pa.locator(".pinok").waitFor();A.equal(await chip(pa,"Padaria").getAttribute("aria-pressed"),"true");await shot(pa,"04-memoria");
    await chip(pa,"Padaria").click();A.equal(await pa.inputValue("#pl"),"");A.equal(await pa.locator(".pinok").count(),0);
    await chip(pa,"Padaria").click();await pa.locator("#pl").press("End");await pa.locator("#pl").pressSequentially("!");A.equal(await chip(pa,"Padaria").getAttribute("aria-pressed"),"false","escrever por cima solta o favorito");
    await chip(pa,"Padaria").click();await pa.click("#ms");await pa.waitForFunction(()=>S.mems.length===1);
    const [m]=ok(await alice.from("memories").select("place_name,lat,lng").eq("listinha_id",l));A.deepEqual(m,{place_name:"Padaria da esquina",lat:-23.96112,lng:-46.33333});
  });
  await t.test("o Lucas vê e usa, mas não tira o da Alice; ela tira e desfaz",async()=>{
    const pl=await abrir(lucas,{colorScheme:"dark"});await pl.evaluate(()=>document.documentElement.setAttribute("data-escuro",""));await ideia(pl);await chip(pl,"Padaria").click();await shot(pl,"05-escuro");await pl.click("#plFav");await pl.getByText("Só quem favoritou").waitFor();A.equal((await places(alice)).length,1);await pl.context().close();
    const p=await abrir(alice);await ideia(p);await chip(p,"Padaria").click();await p.click("#plFav");await p.getByText("Saiu dos favoritos.").waitFor();A.equal(await p.locator("#plFavs").isVisible(),false);A.equal(await p.inputValue("#pl"),"Padaria da esquina");A.equal((await places(alice)).length,0);
    await p.getByRole("button",{name:"Desfazer"}).click();await chip(p,"Padaria").waitFor();A.equal((await places(alice)).length,1);
    await p.click("#plFav");await p.getByText("Saiu dos favoritos.").waitFor();await p.getByRole("button",{name:"Desfazer"}).click();await chip(p,"Padaria").waitFor();
    await p.fill("#pl","outra");await p.locator("#plRes button").waitFor();await p.evaluate(()=>{S.favs.push({id:"x",name:"Casa",lat:1,lng:1,created_by:S.me})});await p.locator("#plRes button").click();await p.context().close();
  });
  await t.test("regras do banco",async()=>{
    const [f]=await places(alice);A.equal((await places(fora)).length,0);A.ok((await fora.from("places").insert({listinha_id:l,name:"x",lat:0,lng:0})).error);
    A.equal(ok(await lucas.from("places").delete().eq("id",f.id).select()).length,0);A.ok((await alice.from("places").insert({listinha_id:l,name:" ",lat:0,lng:0})).error);A.ok((await alice.from("places").insert({listinha_id:l,name:"x",lat:91,lng:0})).error);
    await entra(bia,false);A.equal((await places(bia)).length,0,"só daqui pra frente não vê endereço antigo");
    const novo=ok(await bia.from("places").insert({listinha_id:l,name:"Praça",lat:1,lng:1}).select())[0];A.equal((await places(bia)).length,1);A.equal((await places(lucas)).length,2);A.equal(ok(await bia.from("places").delete().eq("id",novo.id).select()).length,1);
  });
  await t.test("banco ainda sem a tabela: o app abre e o lugar funciona como antes",async()=>{
    const p=await abrir(alice,{},true);await ideia(p);await p.fill("#pl","padaria");await p.locator("#plRes button").click();await p.locator(".pinok").waitFor();A.equal(await p.locator("#plFav").isVisible(),false);A.equal(await p.locator("#plFavs").isVisible(),false);
  });
  A.deepEqual(erros,[]);
});
