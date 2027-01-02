// Rede lenta: na segunda vez que o app abre, memórias, mosaico e retrospectiva aparecem na hora, sem baixar foto de novo.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3011),SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36)+PORTA%100,SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("memórias, mosaico e retrospectiva em rede lenta",{timeout:110000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`rapida-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:"Ana",username:"r_"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nós",p_color:"coral"})),grandes=[],M=[];ok(await c.from("items").insert({listinha_id:l,title:"Ideia que não pode aparecer"}));
  const pint=await nav.newPage(),pinta=async(n,w,h)=>{await pint.setViewportSize({width:w,height:h});await pint.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;font:700 ${h/3}px sans-serif;color:#fff;background:repeating-linear-gradient(45deg,hsl(${n*47},55%,45%) 0 ${w/12}px,hsl(${n*47},55%,38%) 0 ${w/6}px)">${n+1}`);return pint.screenshot({type:"jpeg"})};
  for(let k=0;k<8;k++){const m=uuid();M.push(m);ok(await c.from("memories").insert({id:m,listinha_id:l,title:"Passeio "+(k+1),date:`2026-${String(k+3).padStart(2,"0")}-10`}));
    const g=await pinta(k,960,1280),p=await pinta(k,640,853);await Promise.all([0,1,2].map(async i=>{const a=`${l}/${uuid()}.jpg`,b=`${l}/${uuid()}.jpg`;grandes.push(a);
      for(const [q,x] of [[a,g],[b,p]])ok(await c.storage.from("media").upload(q,x,{contentType:"image/jpeg",cacheControl:"3600"}));ok(await c.from("media").insert({memory_id:m,kind:"photo",path:a,thumb_path:b,sort:i}))}))}
  const x=await nav.newContext({...devices["iPhone 13"],locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());
  let pedidas=[];await x.route(/\/storage\/v1\/object\/sign\/media\//,async r=>{if(r.request().method()!=="GET")return r.continue();const g=grandes.some(p=>r.request().url().includes(p));pedidas.push(g);await new Promise(k=>setTimeout(k,g?1500:600));await r.continue().catch(()=>{})});
  const p=await x.newPage();p.setDefaultTimeout(9000);p.on("pageerror",e=>erros.push(e.stack));
  const abre=async()=>{await p.locator(".alb.meio [data-l]").click();await p.locator("#btnBusca").waitFor()},foto=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,n+".png")})}};
  await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await abre();
  // Primeira vez: baixa tudo sozinho, sem ninguém tocar.
  await p.waitForTimeout(process.env.MEDE?6000:0);if(!process.env.MEDE)await p.waitForFunction(()=>S.mems.length&&mosaicoDe(retroData(2026).ms).every(({x})=>locais.has("m:"+x.thumb)),null,{timeout:20000});
  // Segunda vez, com o app aberto do zero.
  pedidas=[];await p.goto("about:blank");await p.goto(SITE);await p.locator(".alb.meio [data-l]").waitFor();await p.waitForTimeout(1200);await abre();await p.waitForTimeout(900);
  const pronto=async(sel,tab)=>{const t0=await p.evaluate(tab=>{const t=performance.now();document.querySelector(`[data-tab="${tab}"].tb`).click();return t},tab);
    if(tab==="retro")await p.evaluate(()=>document.querySelector(".mosaic").scrollIntoView());
    return p.evaluate(async([sel,t0])=>{const cheia=i=>i.complete&&i.naturalWidth&&+getComputedStyle(i).opacity>.95;for(;;){const is=[...document.querySelectorAll(sel)].filter(i=>i.getBoundingClientRect().top<innerHeight);if(is.length&&is.every(cheia))return Math.round(performance.now()-t0);if(performance.now()-t0>8000)return 8000;await new Promise(requestAnimationFrame)}},[sel,t0])};
  const mem=await pronto("#v-mem .cover img","mem");await p.waitForTimeout(500);await foto("memorias");const mos=await pronto("#v-retro .mosaic img","retro");await foto("mosaico");
  // Retrospectiva passada depressa: guarda o que aparece em cada quadro.
  await p.locator("#play").click();await p.waitForTimeout(600);
  const st=await p.evaluate(async()=>{const r=[];for(let k=0;k<6;k++){const t0=performance.now();document.querySelector(".tapr").click();let falta=null,zoom=0;while(performance.now()-t0<900){await new Promise(requestAnimationFrame);const is=[...document.querySelectorAll(".st .qd img")],ok=document.querySelector(".st .cap h2")?.textContent==="Passeio "+(k+1)&&[...(document.querySelectorAll(".st .qd")[document.querySelectorAll(".st .qd").length-1]?.querySelectorAll("img")||[])].some(i=>i.complete&&i.naturalWidth);if(ok&&falta===null)falta=Math.round(performance.now()-t0);for(const i of is){const m=new DOMMatrix(getComputedStyle(i).transform);zoom=Math.max(zoom,m.a)}}r.push({falta:falta??900,zoom:+zoom.toFixed(3),t:document.querySelector(".st .cap h2").textContent})}return r});
  await foto("retrospectiva");await p.keyboard.press("Escape");await p.waitForTimeout(400);
  // Da aba de memórias, a setinha vai direto para as listinhas.
  await p.click('[data-tab="mem"]');await p.waitForTimeout(500);
  const volta=await p.evaluate(async()=>{let lista=0,meio=0;const t0=performance.now();document.querySelector("#btnVolta").click();while(performance.now()-t0<900){await new Promise(requestAnimationFrame);const v=document.querySelector("#v-lista"),h=document.querySelector("#livro");if(!h.hidden&&v.getClientRects().length)lista++;if(!h.hidden&&document.querySelector("#v-mem").getClientRects().length)meio++}return {lista,meio,hub:!document.querySelector("#v-hub").classList.contains("fora")&&document.querySelector("#livro").hidden}});
  await foto("inicio");
  console.log(JSON.stringify({mem,mos,st,volta,baixou:{miniaturas:pedidas.filter(g=>!g).length,grandes:pedidas.filter(g=>g).length}}));if(process.env.MEDE)return;
  A.ok(mem<450,"memórias: "+mem);A.ok(mos<450,"mosaico: "+mos);A.equal(pedidas.filter(g=>!g).length,0,"baixou miniatura de novo");
  st.forEach((s,i)=>{A.ok(s.falta<150,`foto ${i+1} da retrospectiva demorou ${s.falta} ms`);A.equal(s.zoom,1,"a foto não aumenta");A.equal(s.t,"Passeio "+(i+1))});
  A.equal(volta.lista,0,"passou pela tela das ideias");A.ok(volta.meio>5);A.ok(volta.hub);
  // Abrir de novo cai na lista, inteira. E sair no meio da ida não deixa nada pela metade.
  await abre();await p.waitForTimeout(900);A.equal(await p.locator("#livro").getAttribute("data-tab"),"lista");await p.getByText("Ideia que não pode aparecer").waitFor();
  await p.click('[data-tab="retro"]');await p.waitForTimeout(500);await p.evaluate(()=>{document.querySelector("#v-retro").scrollTop=0});await p.waitForTimeout(100);await p.click("#btnVolta");await p.waitForTimeout(120);await p.evaluate(l=>location.hash="#/l/"+l,l);await p.waitForTimeout(1100);A.equal(await p.evaluate(()=>!livro.hidden&&!livro.inert&&!livro.classList.contains("fechando")&&getComputedStyle(livro).opacity),"1");
  // Memória apagada some do aparelho; sair da conta apaga o resto.
  const n=()=>p.evaluate(async()=>{let t=0;for(const k of await caches.keys())if(k.startsWith("listinha-fotos:"))t+=(await (await caches.open(k)).keys()).length;return t});
  const antes=await n();ok(await c.from("memories").delete().eq("id",M[0]));await p.evaluate(()=>loadAll());await p.waitForTimeout(400);A.ok(await n()<antes,"a foto apagada continuou guardada");
  await Promise.all([p.waitForEvent("load"),p.evaluate(()=>{logout()})]);await p.locator("#em").waitFor();A.equal(await n(),0);A.deepEqual(erros,[]);
});
