// A aba Retrô: ano cheio, ano com uma memória só e sem foto, grifo nos títulos, cartões que abrem a memória, celular e iPad.
// Com FOTOS=pasta guarda as telas; com CENAS=pasta usa as fotos .jpg dela.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3019),SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,CENAS=process.env.CENAS,id=Date.now().toString(36)+PORTA%100,SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const ANO=[["Praia no fim da tarde","01-17","Ipanema",["praia"]],["Show da banda favorita","02-28","Parque da Cidade",["show"]],["Food truck na praça","03-21","Praça da Matriz",["truck1","truck2","truck3","truck4"]],["Maratona de filmes","04-18",null,["sofa"]],["Churrasco com a turma","05-09","Sítio do Téo",["churras1","churras2"]],["Café na cama","07-12","Pousada do Lago",["cafe"]],["Estrada com os amigos","07-25","Serra",["carro"]],["Tarde na beira do rio","08-08","Porto",["rio"]],["Piquenique no campo","08-15","Serra",["campo1","campo2","campo3"]],["Karaokê até tarde","08-29","Bar da Lia",["karaoke"]],["Jantar de aniversário","09-19",null,["jantar1","jantar2"]],["Vento nas pedras","10-11","Ipanema",["pedra"]],["Quiosque à noite","11-14","Ipanema",["quiosque"]],["Piquenique no parque","12-13","Parque da Cidade",["parque1","parque2","parque3","parque4","parque5"]]];
test("aba Retrô",{timeout:150000,concurrency:4},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`retro-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"r_"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"mint"})),cats=ok(await c.from("categories").select("id").eq("listinha_id",l).order("sort"));
  const padrao=fs.readFileSync(path.join(__dirname,"..","icons","icon-512.png")),cena=n=>CENAS?fs.readFileSync(path.join(CENAS,n+".jpg")):padrao;
  const guarda=async(title,date,place_name,fotos,k)=>{const m=uuid();ok(await c.from("memories").insert({id:m,listinha_id:l,title,date,place_name,category_id:k==null?null:cats[k%cats.length].id}));
    for(const [i,f] of fotos.entries()){const p=`${l}/${uuid()}.jpg`;ok(await c.storage.from("media").upload(p,cena(f),{contentType:"image/jpeg"}));ok(await c.from("media").insert({memory_id:m,kind:"photo",path:p,thumb_path:p,sort:i}))}};
  for(const [i,[n,d,lugar,f]] of ANO.entries())await guarda(n,"2026-"+d,lugar,f,[0,1,0,2,0,3][i%6]);
  await guarda("Primeira volta de bicicleta","2025-06-07",null,[],null);
  await guarda("Um passeio com um nome bem comprido que quase não cabe no cartão","2024-03-02","Ipanema",["pedra"],1);await guarda("Café de domingo","2024-03-09","ipanema ",[],1);
  await Promise.all([["celular",390,844],["pequeno",375,667],["ipad-em-pe",820,1180],["ipad-deitado",1180,820]].map(([tela,w,h])=>t.test(tela,async()=>{
    const x=await nav.newContext({viewport:{width:w,height:h},deviceScaleFactor:2,hasTouch:true,isMobile:w<700,locale:"pt-BR",serviceWorkers:"block"});if(!FOTOS)await x.route(/fonts\.g/,r=>r.abort());await x.route(/openstreetmap|openfreemap|komoot/,r=>r.abort());
    const p=await x.newPage();p.setDefaultTimeout(9000);p.on("pageerror",e=>erros.push(e.stack));
    const foto=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,tela+"-"+n+".png")})}};
    await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").click();await p.waitForFunction(n=>S.mems.length===n,ANO.length+3);
    await p.click('[data-tab="retro"]');await p.locator("#v-retro .tgr.v").first().waitFor();await p.waitForTimeout(2600);await foto("1");
    const el=p.locator("#v-retro"),largura=()=>el.evaluate(e=>e.scrollWidth-e.clientWidth);
    A.deepEqual(await p.locator(".stat b").allTextContents(),["14","25","0","8"]);A.ok(await largura()<=0,"passa da largura");
    A.deepEqual(await p.locator("#v-retro .tgr").allTextContents(),["Memórias por mês","Destaques","Mosaico"]);
    A.ok(await p.evaluate(async()=>{await document.fonts.ready;return document.fonts.check('30px "Letra da Listinha"')&&getComputedStyle(document.querySelector("#v-retro .tgr")).fontFamily.startsWith('"Letra da Listinha"')}),"título fora da letra da logo");
    A.equal(await p.locator(".bar i").evaluateAll(es=>es.filter(e=>getComputedStyle(e).backgroundColor==="rgb(154, 214, 180)").length),1,"só o mês mais cheio fica na cor forte da listinha");
    // O sublinhado do ano, o grifo dos títulos e o quadro das memórias têm a cor da listinha.
    A.deepEqual(await p.evaluate(()=>[getComputedStyle(document.querySelector(".ranos [aria-pressed=true]"),":after").backgroundColor,getComputedStyle(document.querySelector("#v-retro .tgr path")).stroke,getComputedStyle(document.querySelector(".stat.c0")).backgroundColor]),Array(3).fill("rgb(154, 214, 180)"));
    if(h>=800)A.ok(await p.evaluate(()=>document.querySelector("#v-retro .bl").getBoundingClientRect().bottom<=document.querySelector(".tabs").getBoundingClientRect().top),"o gráfico não aparece inteiro ao abrir");
    // O grifo só se desenha quando o título chega à tela.
    if(w<700)A.equal(await p.locator("#v-retro .tgr").last().evaluate(e=>e.classList.contains("v")),false);
    for(const i of [1,2]){await p.locator("#v-retro .tgr").nth(i).evaluate(e=>e.closest("#v-retro").scrollTop+=e.getBoundingClientRect().top-90);await p.waitForTimeout(1900);A.ok(await p.locator("#v-retro .tgr").nth(i).evaluate(e=>e.classList.contains("v")));await foto(String(i+1))}
    for(let y=0;y<2400;y+=300){await el.evaluate((e,y)=>e.scrollTop=y,y);await p.waitForTimeout(60)}
    A.equal(await p.locator(".sobe:not(.v)").count(),0,"cartão ficou escondido");A.equal(await p.locator(".dcard").count(),8);A.equal(await p.locator(".mosaic button").count(),25);
    A.equal(await p.locator(".stat.cf img").count(),1);A.equal(await p.locator(".bolas img").count(),4);A.equal(await p.locator(".qds").count(),0);
    A.deepEqual(await p.locator(".dcard").evaluateAll(es=>es.slice(6).map(e=>[...e.querySelectorAll("small,strong,em")].map(x=>x.textContent).join("|"))),["O dia de vocês|Sábado|11 de 14 memórias","Sem pular nenhum|6 meses seguidos|de julho a dezembro"]);
    const srcs=await p.locator(".dcard").evaluateAll(es=>es.map(e=>e.querySelector("img").dataset.f));A.equal(new Set(srcs).size,8,"foto repetida nos destaques");
    // Destaque com várias memórias é um carrossel; com uma só, continua parado.
    A.deepEqual(await p.locator(".dcar").evaluateAll(es=>es.map(e=>e.querySelector("small").textContent+" "+e.querySelectorAll(".gs:not(.volta)").length)),["O que mais teve 7","Mês mais animado 3","Lugar que mais se repetiu 3","A mais fotografada 5","O dia de vocês 11","Sem pular nenhum 9"]);
    A.equal((await p.locator(".dcar .dfo").allTextContents()).join("").trim(),"","texto em cima da foto do destaque");
    const car=p.locator(".dcar",{hasText:"Mês mais animado"}),vez=()=>car.locator(".gs.vez").getAttribute("aria-label"),foto1=car.locator(".dfo");await p.evaluate(()=>{PASSA.fica=PASSA.mexeu=60000;passaEm.clear();for(const g of document.querySelectorAll(".dcar"))adia(g.dataset.gc,60000)});await p.waitForTimeout(900);
    await foto1.evaluate(e=>e.scrollIntoView({block:"center"}));await p.waitForTimeout(500);
    const leva=async d=>{const b=await foto1.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;await p.mouse.move(x-d/2,y);await p.mouse.down();await p.mouse.move(x,y,{steps:4});await p.mouse.move(x+d/2,y,{steps:4});await p.mouse.up();await p.waitForTimeout(900)};
    const ordem=[await vez()];for(let i=0;i<3;i++){await leva(-90);ordem.push(await vez())}
    A.equal(new Set(ordem.slice(0,3).map(t=>t.replace(/, .*/,""))).size,3,"não passou por todas: "+ordem);const num=t=>+t.match(/(\d+) de 3$/)[1];A.equal(num(ordem[1]),num(ordem[0])%3+1,"fora de ordem: "+ordem);A.equal(ordem[3],ordem[0],"depois da última, volta a primeira");A.equal(await p.locator(".full").count(),0,"arrastar não abre memória");
    await p.evaluate(()=>{PASSA.fica=400;passaEm.clear()});await p.waitForFunction(v=>document.querySelectorAll(".dcar")[1].querySelector(".gs.vez").getAttribute("aria-label")!==v,ordem[0]);await p.evaluate(()=>{PASSA.fica=60000;for(const g of document.querySelectorAll(".dcar"))adia(g.dataset.gc,60000)});await p.waitForTimeout(900);await foto("carrossel");
    const nome=(await vez()).replace(/, \d+ de 3$/,"");await foto1.click();await p.getByRole("heading",{name:nome}).first().waitFor();await p.waitForTimeout(700);await p.keyboard.press("Escape");await p.waitForTimeout(900);
    await p.locator(".dcard",{hasText:"Primeira do ano"}).click();await p.getByRole("heading",{name:"Praia no fim da tarde"}).first().waitFor();await p.waitForTimeout(700);await p.keyboard.press("Escape");await p.waitForTimeout(900);
    // Ano com uma memória só, sem lugar e sem foto; e ano com duas.
    for(const [a,cartoes,mosaico] of [[2025,2,0],[2024,7,1]]){await el.evaluate(e=>e.scrollTop=0);await p.locator(`[data-y="${a}"]`).click();await p.waitForTimeout(2300);await foto(String(a));A.equal(await p.locator(".dcard").count(),cartoes);A.equal(await p.locator(".mosaic button").count(),mosaico);A.ok(await largura()<=0);for(let y=300;y<2400;y+=300){await el.evaluate((e,y)=>e.scrollTop=y,y);await p.waitForTimeout(60)}await p.waitForTimeout(1300);await foto(a+"-fim");A.equal(await p.locator(".sobe:not(.v)").count(),0);A.equal(await p.locator("#v-retro .tgr").last().evaluate(e=>e.classList.contains("v")),true)}
    await x.close();
  })));
  A.deepEqual(erros,[]);
});
