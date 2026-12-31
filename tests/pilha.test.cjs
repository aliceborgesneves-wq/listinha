// Mapa simples, de aparelho sem WebGL 2: memórias do mesmo lugar viram uma bolinha só, em V, com o número embaixo e a lista ao tocar.
// Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3016),FOTOS=process.env.FOTOS;
const id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),ok=r=>{A.equal(r.error,null,r.error?.message);return r.data};
for(const [W,H] of [[390,844],[375,667]])test(`mapa em pilha, ${W}x${H}`,{timeout:60000},async t=>{
  const porta=PORTA+(H===667?1:0),SITE=`http://127.0.0.1:${porta}/grupos/`,srv=await servidor(porta),nav=await chromium.launch({args:["--disable-3d-apis"]}),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`pilha-${id}-${H}@exemplo.test`,u=ok(await cli(SECRET).auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:`p.${id}.${H}`}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"coral",p_description:null}));
  // 4 no parque (uma a uns 150 m, com o mesmo nome), 2 no café, 9 na praia e 1 sozinha perto do café, com outro nome.
  const P=[-23.587,-46.657],C=[-23.55,-46.633],R=[-23.61,-46.70],S=[-23.552,-46.633];
  const ms=[["Passeio de barco","2026-05-03",...P,"Parque do Lago"],["Show ao ar livre","2026-08-08",...P,"Parque do Lago"],["Piquenique","2026-09-20",P[0]+.0013,P[1]," parque do lago"],["Tarde no parque","2026-10-12",...P,"Parque do Lago"],
    ["Primeiro café","2026-03-01",...C,"Café"],["Café de novo","2026-04-01",...C,"Café"],["Padaria","2026-04-02",...S,"Padaria"],...Array.from({length:9},(_,i)=>["Praia "+(i+1),`2026-0${i+1}-10`,...R,"Praia"])];
  const cats=ok(await c.from("categories").select("id").eq("listinha_id",l).order("sort"));
  const feitas=ok(await c.from("memories").insert(ms.map(([title,date,lat,lng,place_name],i)=>({listinha_id:l,title,date,lat,lng,place_name,category_id:cats[i%cats.length].id}))).select("id,title"));
  // Uma foto lisa de cada cor, feita no próprio navegador
  const x=await nav.newContext({viewport:{width:W,height:H},hasTouch:true,isMobile:true,deviceScaleFactor:2,locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());
  const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.message));
  const jpgs=await p.evaluate(()=>[20,90,160,220,290].map(h=>{const c=document.createElement("canvas");c.width=c.height=300;const g=c.getContext("2d");g.fillStyle=`hsl(${h} 55% 60%)`;g.fillRect(0,0,300,300);g.fillStyle=`hsl(${h} 55% 40%)`;g.fillRect(0,180,300,120);return c.toDataURL("image/jpeg").split(",")[1]}));
  await Promise.all(feitas.map(async(m,i)=>{if(m.title==="Praia 1")return;const path=`${l}/${crypto.randomUUID()}.jpg`;ok(await c.storage.from("media").upload(path,Buffer.from(jpgs[i%5],"base64"),{contentType:"image/jpeg"}));ok(await c.from("media").insert({memory_id:m.id,kind:"photo",path,thumb_path:path,sort:0}))}));
  ok(await c.from("items").insert(["Pedalinho","Corrida"].map(title=>({listinha_id:l,title,lat:P[0],lng:P[1],place_name:"Parque do Lago"}))));
  const shot=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:`${FOTOS}/${H}-${n}.png`})}},pino=n=>p.locator(`.leaflet-marker-icon[title="${n}"]`);
  const parado=()=>p.waitForFunction(()=>!document.querySelector(".indo,.vfoto,.saindo,.fechando"));
  await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await p.getByRole("button",{name:"Entrar",exact:true}).tap();await p.locator(".alb.meio .capa").tap();await p.locator("#v-lista .it").first().waitFor();await parado();
  await p.tap('[data-tab="mapa"]');await pino("Praia, 9 memórias").waitFor();await p.waitForTimeout(1600);await shot("1-mapa");
  A.deepEqual((await p.locator(".leaflet-marker-icon").evaluateAll(es=>es.map(e=>[e.title,e.querySelectorAll(".tras").length,e.querySelector(".qt")?.textContent||""].join("|")))).sort(),["Café, 2 memórias|1|2","Padaria|0|","Parque do Lago, 4 memórias|2|4","Praia, 9 memórias|2|9"]);
  // V: as de trás saem no alto, uma de cada lado, e o número fica embaixo e no meio
  const v=await pino("Praia, 9 memórias").evaluate(e=>{const r=q=>{const b=e.querySelector(q).getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}};return {f:r(".mkf>span:not(.tras)"),e:r(".esq"),d:r(".dir"),n:r(".qt")}});
  A.ok(v.e.x<v.f.x-20&&v.d.x>v.f.x+20&&v.e.y<v.f.y-5&&Math.abs(v.e.y-v.d.y)<1&&Math.abs(v.f.x-v.e.x-(v.d.x-v.f.x))<1.5,"não é um V: "+JSON.stringify(v));A.ok(v.n.y>v.f.y+20&&Math.abs(v.n.x-v.f.x)<1);
  // A lista vem da mais recente para a mais antiga, e o cartão não cobre a bolinha
  const cabe=async n=>{await p.waitForTimeout(1100);const q=await pino(n).evaluate(e=>{const m=[...e.querySelectorAll(".mkf>*")].map(x=>x.getBoundingClientRect()),l=document.querySelector(".lugar").getBoundingClientRect(),z=document.querySelector(".leaflet-control-zoom").getBoundingClientRect(),c=document.querySelector("#mapChips").getBoundingClientRect();return {folga:l.top-Math.max(...m.map(r=>r.bottom)),alto:Math.min(...m.map(r=>r.top))-c.bottom,zoom:l.top-z.bottom,zt:z.top-c.bottom}});A.ok(Object.values(q).every(x=>x>=0),n+" "+JSON.stringify(q))};
  await pino("Parque do Lago, 4 memórias").tap();await cabe("Parque do Lago, 4 memórias");await shot("2-quatro");
  A.deepEqual(await p.locator(".varias li b").allTextContents(),["Tarde no parque","Piquenique","Show ao ar livre","Passeio de barco"]);
  await p.locator(".varias li button").nth(1).tap();await p.locator(".mh h1",{hasText:"Piquenique"}).waitFor();await parado();await p.locator("#bk").tap();await parado();A.equal(await p.locator(".varias").count(),1,"a lista continua ali na volta");
  await p.evaluate(()=>loadAll());A.equal(await p.locator(".varias").count(),1);
  await p.evaluate(()=>fechaLugar(true));await p.waitForTimeout(900);await pino("Praia, 9 memórias").tap();await cabe("Praia, 9 memórias");await shot("3-nove");
  await p.locator(".varias li button").last().scrollIntoViewIfNeeded();await p.locator(".varias li button").last().tap();await p.locator(".mh h1",{hasText:"Praia 1"}).waitFor();await parado();await p.locator("#bk").tap();await parado();
  // Lugar com uma memória só continua como era
  await p.evaluate(()=>fechaLugar(true));await p.waitForTimeout(900);await pino("Padaria").tap();await cabe("Padaria");await shot("4-uma");A.equal(await p.locator(".varias").count(),0);await p.getByRole("button",{name:"Ver memória",exact:true}).tap();await p.locator(".mh h1",{hasText:"Padaria"}).waitFor();await parado();await p.locator("#bk").tap();await parado();
  await p.locator('[data-m="queremos"]').tap();await pino("Parque do Lago, 2 ideias").waitFor();await p.waitForTimeout(1300);await pino("Parque do Lago, 2 ideias").tap();await cabe("Parque do Lago, 2 ideias");await shot("5-ideias");
  await p.locator(".varias li button").first().tap();await p.locator(".sheet").waitFor();
  A.deepEqual(erros,[]);
});
