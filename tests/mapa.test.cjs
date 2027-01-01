// Aba Mapa: abre na região com mais lugares e sem cartão, tocar abre e tocar fora fecha, V no mesmo lugar, cartões que passam com o dedo, fotos que se juntam, ideias, dado novo e listinha sem lugar.
// O fundo do mapa fica bloqueado de propósito: sem ele, fotos e cartões têm de funcionar. Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3061),FOTOS=process.env.FOTOS;
const id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),ok=r=>{A.equal(r.error,null,r.error?.message);return r.data};
for(const [W,H] of [[390,844],[320,568],[820,1180]])test(`mapa, ${W}x${H}`,{timeout:60000},async t=>{
  const porta=PORTA+W%7,srv=await servidor(porta),nav=await chromium.launch({args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]}),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`mapa-${id}-${W}@exemplo.test`,u=ok(await cli(SECRET).auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:`m.${id}.${W}`}));
  const nova=async n=>ok(await c.rpc("create_listinha",{p_name:n,p_color:"coral",p_description:null})),l=await nova("Nina e Téo"),vazia=await nova("Sem lugar");
  const cats=ok(await c.from("categories").select("id").eq("listinha_id",l).order("sort"));
  // Três lugares em São Paulo, um deles com duas memórias, e uma viagem longe, que é a mais nova. Duas padarias a uns 45 m uma da outra.
  const ms=[["Viagem","2026-12-01",-8.05,-34.88,"Recife"],["Café de novo","2026-04-01",-23.55,-46.633,"Café"],["Primeiro café","2026-03-01",-23.55,-46.633,"Café"],["Piquenique","2026-09-20",-23.587,-46.657,"Parque"],["Praça","2026-02-20",-23.61,-46.70,"Praça"],["Padaria A","2026-01-02",-23.64,-46.64,"Padaria A"],["Padaria B","2026-01-01",-23.6404,-46.64,"Padaria B"]];
  ok(await c.from("memories").insert(ms.map(([title,date,lat,lng,place_name],i)=>({listinha_id:l,title,date,lat,lng,place_name,category_id:cats[i%cats.length].id}))));
  ok(await c.from("items").insert({listinha_id:l,title:"Pedalinho",lat:-23.587,lng:-46.657,place_name:"Parque"}));
  const x=await nav.newContext({viewport:{width:W,height:H},hasTouch:true,isMobile:true,deviceScaleFactor:1,locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());
  const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.message));const cdp=await x.newCDPSession(p);
  const shot=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:`${FOTOS}/mapa-${W}-${n}.png`})}},parado=()=>p.waitForFunction(()=>!document.querySelector(".indo,.vfoto,.saindo,.fechando"));
  const passa=async(a,b)=>{const y=await p.locator(".mct").first().evaluate(e=>{const r=e.getBoundingClientRect();return r.top+r.height/2});for(let k=0;k<=10;k++){await cdp.send("Input.dispatchTouchEvent",{type:k?"touchMove":"touchStart",touchPoints:[{x:W/2+(a>b?1:-1)*(120-24*k),y}]});await p.waitForTimeout(16)}await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await p.waitForTimeout(2300)};
  // O cartão do meio, a foto acesa e onde ela está na tela
  const agora=()=>p.evaluate(()=>{const v=document.querySelector("#v-mapa").getBoundingClientRect(),b=[...document.querySelectorAll(".mct")].find(e=>{const r=e.getBoundingClientRect();return Math.abs(r.left+r.width/2-v.left-v.width/2)<3}),s=document.querySelector(".pino.sel"),r=s?.querySelector(".pp").getBoundingClientRect();return {cartao:b?.querySelector("b").textContent,foto:s?.getAttribute("aria-label"),x:r&&r.left+r.width/2,y:r&&r.top+r.height/2}});
  const livre=async n=>{const q=await p.evaluate(()=>({t:document.querySelector("#mapChips").getBoundingClientRect().bottom,c:document.querySelector(".mct").getBoundingClientRect().top})),a=await agora();A.ok(a.y>q.t&&a.y<q.c&&a.x>0&&a.x<W,n+": a foto acesa fica à vista "+JSON.stringify([a,q]))};
  await p.goto(`http://127.0.0.1:${porta}/grupos/#/l/${l}`);if(!await p.locator("#em").isVisible().catch(()=>0)){const b=p.getByRole("button",{name:"Já tenho conta"});await p.locator("#em").or(b).first().waitFor();if(await b.isVisible())await b.tap()}
  await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await p.locator("form button[type=submit]").tap();await p.waitForFunction(l=>typeof S!=="undefined"&&S.g?.id===l||document.querySelector(`[data-l="${l}"]`),l);if(!await p.evaluate(l=>S.g?.id===l,l))await p.evaluate(l=>irPara(l),l);await p.locator("#v-lista .it").first().waitFor();await parado();
  await p.tap('.tb[data-tab="mapa"]');await p.locator(".pino").first().waitFor();await p.waitForTimeout(2200);await shot("1-abre");
  const aberta=()=>p.locator("#v-mapa.aberta").count(),fora=async()=>{const q=await p.evaluate(()=>{for(let y=innerHeight*.25;y<innerHeight*.6;y+=9)for(let x=20;x<innerWidth-90;x+=9)if(document.elementFromPoint(x,y)?.classList.contains("maplibregl-canvas"))return[x,y]});await p.touchscreen.tap(...q);await p.waitForTimeout(700)};
  // Abre sem cartão, com cada lugar da região separado, e o lugar de duas memórias com a outra atrás, no alto
  A.equal(await aberta(),0);A.equal(await p.locator(".pino.sel,.mct").count(),0);A.equal(await p.locator(".pino.atr").count(),0,"na altura da cidade ninguém se junta");
  const v=await p.locator('.pino[aria-label="Café, 2 memórias"]').evaluate(e=>{const c=q=>{const b=e.querySelector(q).getBoundingClientRect();return[b.x+b.width/2,b.y+b.height/2]};return{f:c(".fr"),d:c(".dir"),n:c(".qt")}});A.ok(v.d[0]>v.f[0]+8&&v.d[1]<v.f[1]-5&&v.n[1]>v.f[1]+8,"não é um V: "+JSON.stringify(v));
  await p.locator('.pino[aria-label="Piquenique"] .fr').tap();await p.waitForTimeout(1500);A.equal(await aberta(),1);
  A.deepEqual(await p.locator(".mct b").allTextContents(),["Piquenique","Café de novo","Primeiro café","Praça","Padaria A","Padaria B","Viagem"],"a região vem antes da viagem, da mais nova para a mais antiga");
  let a=await agora();A.equal(a.cartao,"Piquenique");await livre("abre");
  await passa(.8,.2);a=await agora();A.equal(a.cartao,"Café de novo");A.equal(a.foto,"Café, 2 memórias");await livre("passou");await shot("2-passou");
  A.equal(await p.locator(".rot").count(),0);const frente=()=>p.locator(".pino.sel").evaluate(e=>[...e.querySelectorAll(".pf")].findIndex(x=>x.classList.contains("fr")));A.equal(await frente(),0);
  await passa(.8,.2);A.equal((await agora()).cartao,"Primeiro café");A.equal(await frente(),1,"a do cartão vem para a frente");await passa(.2,.8);A.equal((await agora()).cartao,"Café de novo");
  // Ver todos junta São Paulo numa foto só; tocar nela aproxima e separa
  await p.tap("#v-mapa .tudo");await p.waitForTimeout(2600);await shot("3-todos");A.equal(await p.locator(".pino:not(.atr)").count(),2);A.equal(await p.locator(".pino.lid .qt").textContent(),"6");
  await p.locator(".pino.lid .fr").tap();await p.waitForTimeout(2200);A.ok(await p.locator(".pino:not(.atr)").count()>2,"a turma se separa");
  // Lugares quase colados: na altura da cidade já dá para tocar em cada um, e tocar no outro leva ao cartão dele
  await p.locator(".mct",{hasText:"Padaria A"}).evaluate(e=>e.click());await p.waitForTimeout(2400);A.equal((await agora()).cartao,"Padaria A");
  await shot("3b-colados");await p.locator('.pino[aria-label="Padaria B"] .fr').tap();await p.waitForTimeout(2400);A.equal((await agora()).cartao,"Padaria B");
  // Dado novo não tira a pessoa do lugar
  const antes=await agora();ok(await c.from("memories").insert({listinha_id:l,title:"Cinema",date:"2026-10-01",lat:-23.56,lng:-46.66,place_name:"Cinema",category_id:cats[0].id}));await p.evaluate(()=>loadAll());await p.waitForTimeout(700);const depois=await agora();A.equal(depois.cartao,"Padaria B");A.ok(Math.abs(depois.x-antes.x)<2&&Math.abs(depois.y-antes.y)<2);A.equal(await p.locator(".mct").count(),8);
  // O cartão abre a memória e a volta encontra tudo igual, também trocando de aba
  await p.locator(".mct",{hasText:"Padaria B"}).tap();await p.locator(".mh h1",{hasText:"Padaria B"}).waitFor();await parado();await p.locator("#bk").tap();await parado();A.equal((await agora()).cartao,"Padaria B");
  await p.tap('.tb[data-tab="mem"]');await p.waitForTimeout(900);await p.tap('.tb[data-tab="mapa"]');await p.waitForTimeout(1300);A.equal(await aberta(),0,"voltar para a aba vem sem cartão");
  await p.locator('.pino[aria-label="Padaria B"] .fr').tap();await p.waitForTimeout(1200);await livre("toca de novo");await fora();A.equal(await aberta(),0,"tocar fora fecha");A.equal(await p.locator(".pino.sel").count(),0);
  await p.tap('[data-m="queremos"]');await p.waitForTimeout(1500);A.equal(await aberta(),0);await p.locator(".pino .fr").first().tap();await p.waitForTimeout(1200);A.equal((await agora()).cartao,"Pedalinho");await livre("ideias");await shot("4-ideias");await p.locator(".mct").tap();await p.locator(".sheet").waitFor();await p.keyboard.press("Escape");await parado();await p.waitForTimeout(500);
  await p.evaluate(l=>irPara(l),vazia);await p.waitForFunction(l=>S.g?.id===l,vazia);await parado();await p.evaluate(()=>vaiTab("mapa"));await p.locator(".mapmsg").waitFor();await p.waitForTimeout(900);await shot("5-vazia");A.equal(await p.locator(".mct,.pino").count(),0);
  // Abrir os dedos em cima de duas fotos aproxima o mapa, e nunca a página
  await p.evaluate(l=>irPara(l),l);await p.waitForFunction(l=>S.g?.id===l&&S.ready,l);await parado();await p.evaluate(()=>vaiTab("mapa"));await p.waitForTimeout(2000);
  const q=await p.locator(".pino:not(.atr) .fr").evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}}).filter(a=>document.elementFromPoint(a.x,a.y)?.closest(".pino")).slice(0,2)),vao=()=>p.evaluate(()=>{const r=s=>document.querySelector(`.pino[aria-label="${s}"] .fr`).getBoundingClientRect(),a=r("Piquenique"),b=r("Café, 2 memórias");return Math.hypot(a.x-b.x,a.y-b.y)}),d0=await vao(),mx=(q[0].x+q[1].x)/2,my=(q[0].y+q[1].y)/2;
  for(let k=0;k<=12;k++){await cdp.send("Input.dispatchTouchEvent",{type:k?"touchMove":"touchStart",touchPoints:q.map((a,id)=>({x:mx+(a.x-mx)*(1+k*.06),y:my+(a.y-my)*(1+k*.06),id}))});await p.waitForTimeout(16)}await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  A.equal(await p.evaluate(()=>visualViewport.scale),1);A.ok(await vao()>d0*1.2,"a pinça chega ao mapa");
  A.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0);A.deepEqual(erros,[]);
});
