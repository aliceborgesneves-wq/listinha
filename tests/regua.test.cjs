// Aba Memórias: régua dos meses, ano em cima do primeiro mês, cartões brancos, claro e escuro, celular e iPad.
// Com FOTOS=pasta guarda as telas; com CENAS=pasta usa as fotos .jpg dela.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3048),FOTOS=process.env.FOTOS,CENAS=process.env.CENAS,id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const MEMS=[["Show da banda favorita","2026-12-19"],["Piquenique no parque","2026-12-13"],["Karaokê até tarde com a turma toda do trabalho e mais gente","2026-12-06"],["Jantar de aniversário","2026-12-05"],["Praia cedo","2026-11-21"],["Café novo","2026-10-18"],["Food truck","2026-08-02"],["Festa junina","2026-06-20"],["Quiosque à noite","2025-12-28"],["Uvas na serra","2025-09-07"],["Pedra do mar","2025-03-02"],["Sofá e pipoca","2024-07-14"]];
test("régua dos meses",{timeout:110000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`regua-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"reg"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"rosa"}));
  const fotos=CENAS?fs.readdirSync(CENAS).filter(f=>f.endsWith(".jpg")).sort().map(f=>fs.readFileSync(path.join(CENAS,f))):[fs.readFileSync(path.join(__dirname,"..","icons","icon-512.png"))];
  const ms=ok(await c.from("memories").insert(MEMS.map(([title,date])=>({listinha_id:l,title,date}))).select("id,title"));
  await Promise.all(MEMS.map(async([n],i)=>{const p=`${l}/${crypto.randomUUID()}.jpg`;ok(await c.storage.from("media").upload(p,fotos[i%fotos.length],{contentType:"image/jpeg"}));ok(await c.from("media").insert({memory_id:ms.find(m=>m.title===n).id,kind:"photo",path:p,thumb_path:p,sort:0}))}));
  const abre=async(w,h)=>{const x=await nav.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true,locale:"pt-BR",serviceWorkers:"block",deviceScaleFactor:FOTOS?2:1}),p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    await p.route(/fonts\.g|openstreetmap|openfreemap/,r=>process.env.FONTE&&/fonts\.g/.test(r.request().url())?r.continue():r.abort());
    await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").waitFor();
    await p.evaluate(i=>irPara(i),l);await p.waitForFunction(()=>S.g&&S.ready);await p.waitForTimeout(700);await p.tap('.tb[data-tab="mem"]');await p.locator(".regua").waitFor();await p.waitForTimeout(1500);return p};
  const foto=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,"regua-"+n+".png")})}};
  // O mês marcado, e se o grifo está mesmo embaixo dele e à vista.
  const vez=p=>p.evaluate(()=>{const r=e=>e.getBoundingClientRect(),b=document.querySelector(".rm[aria-current]"),m=r(document.querySelector(".mk")),q=r(b),c=r(document.querySelector(".rol"));return [b.getAttribute("aria-label"),document.querySelector(".ry[aria-current]").textContent,Math.abs(m.left-q.left)<2&&Math.abs(m.width-q.width)<2&&q.left>=c.left-1&&q.right<=c.right+1]});
  const larga=p=>p.evaluate(()=>{const e=document.querySelector("#v-mem");return e.scrollWidth-e.clientWidth});
  const rola=(p,y)=>p.evaluate(y=>{const e=document.querySelector("#v-mem");e.dispatchEvent(new WheelEvent("wheel",{bubbles:true}));e.scrollTop=y<0?e.scrollHeight:y},y);

  const p=await abre(390,780);await foto(p,"claro");
  A.deepEqual(await p.locator(".mg").evaluateAll(s=>s.map(e=>(e.querySelector(".sec")?.textContent||"")+" "+e.querySelector(".tgr").textContent.trim())),["2026 Dezembro"," Novembro"," Outubro"," Agosto"," Junho","2025 Dezembro"," Setembro"," Março","2024 Julho"]);
  A.deepEqual(await vez(p),["Dezembro de 2026","2026",true]);A.equal(await larga(p),0);
  A.equal(await p.locator("#v-mem .card").first().evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(252, 252, 250)","cartão com o branco");
  const letra=p=>p.evaluate(()=>["b","small"].map(t=>getComputedStyle(document.querySelector("#v-mem .card "+t)).color));
  A.deepEqual(await letra(p),["rgb(20, 21, 27)","rgb(58, 61, 71)"],"letra escura no claro");
  A.equal(await p.locator("#v-mem .card b").evaluateAll(b=>b.filter(e=>e.scrollWidth>e.clientWidth+1).length),0,"nome cortado");
  // Tocar no mês leva até ele, e o título fica logo abaixo da régua.
  await p.locator('[data-ir="5"].rm').evaluate(e=>e.click());await p.waitForTimeout(1300);A.deepEqual(await vez(p),["Dezembro de 2025","2025",true]);
  const d=await p.evaluate(()=>document.querySelectorAll(".mg")[5].getBoundingClientRect().top-document.querySelector(".regua").getBoundingClientRect().bottom);A.ok(d>=-2&&d<30,"mês longe da régua: "+d);await foto(p,"presa");
  // Dado novo não repete a entrada nem tira a pessoa do lugar.
  const y0=await p.evaluate(()=>document.querySelector("#v-mem").scrollTop);await p.evaluate(()=>{S.mems.find(m=>m.title==="Uvas na serra").title="Uvas na serra outra vez";renderMem()});
  A.deepEqual(await p.evaluate(()=>{const e=document.querySelector("#v-mem"),r=e.getBoundingClientRect(),na=x=>{const q=x.getBoundingClientRect();return q.bottom>0&&q.top<r.bottom*.9};return [e.scrollTop,[...e.querySelectorAll(".espera")].filter(na).length,[...e.querySelectorAll(".tgr")].filter(x=>na(x)&&!x.matches(".v")).length]}),[y0,0,0]);A.equal((await vez(p))[2],true);
  // Tocar de novo na aba volta ao topo e o grifo vai junto.
  await p.tap('.tb[data-tab="mem"]');await p.waitForTimeout(1300);A.deepEqual(await vez(p),["Dezembro de 2026","2026",true]);
  // Rolando, passa por todos, até o último, e nada fica escondido.
  const vistos=new Set(),alt=await p.evaluate(()=>document.querySelector("#v-mem").scrollHeight);for(let y=0;y<alt;y+=90){await rola(p,y);await p.waitForTimeout(40);vistos.add((await vez(p))[0])}
  await rola(p,-1);await p.waitForTimeout(1000);A.equal(vistos.size,9,[...vistos].join());A.deepEqual(await vez(p),["Julho de 2024","2024",true]);A.equal(await p.locator(".espera,.tgr:not(.v)").count(),0);
  // Abrir e fechar volta para o mesmo lugar.
  const y1=await p.evaluate(()=>document.querySelector("#v-mem").scrollTop);await p.locator(".card",{hasText:"Sofá e pipoca"}).tap();await p.locator(".mh h1").waitFor();await p.waitForTimeout(900);await p.locator(".full:not(#porta) #bk").tap();await p.waitForTimeout(900);A.equal(await p.evaluate(()=>document.querySelector("#v-mem").scrollTop),y1);
  // Na troca com o mapa, a régua fica por baixo dele, na ida e na volta. Quem sai não recebe toque, então o teste libera os dois para medir.
  await rola(p,0);for(const [t,ms] of [["mapa",200],["mem",150]]){A.equal(await p.evaluate(async([t,ms])=>{vaiTab(t);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    const m=document.querySelector("#v-mapa"),v=document.querySelector("#v-mem"),a=m.getAnimations()[0];a.pause();a.currentTime=ms;for(const e of [m,v]){e.inert=false;e.style.setProperty("pointer-events","auto","important")}
    const r=document.querySelector(".regua").getBoundingClientRect(),y=r.top+r.height/2;if(m.getBoundingClientRect().top>=r.top)return "o mapa ainda não chegou na régua";
    const e=document.elementFromPoint(30,y);for(const q of [m,v])q.style.pointerEvents="";a.play();return e.closest(".corpo").id},[t,ms]),"v-mapa","régua por cima do mapa: "+t);await p.waitForFunction(()=>!fimAba);await p.waitForTimeout(300)}
  // Com a faixa do iPhone em cima, a régua para abaixo dela e nada aparece por trás da hora.
  await p.evaluate(()=>{document.querySelector("#faixa").hidden=true;document.documentElement.style.setProperty("--sat","47px")});await rola(p,500);await p.waitForTimeout(900);
  const alto=s=>p.evaluate(s=>Math.round(document.querySelector(s).getBoundingClientRect().top),s);
  A.equal(await alto(".regua"),47);A.equal(await p.evaluate(()=>document.elementFromPoint(195,20).id),"livro","só a cor do fundo atrás da hora");await foto(p,"recorte");await p.evaluate(()=>document.documentElement.style.removeProperty("--sat"));
  // Com memória maior aparece a escolha de cima.
  const col=ok(await c.from("collections").insert({listinha_id:l,title:"Fim de ano juntos"}).select("id"))[0].id;ok(await c.from("memories").update({collection_id:col}).in("id",ms.slice(0,2).map(m=>m.id)).select("id"));
  await p.evaluate(()=>loadAll());await p.locator(".modos").waitFor();await rola(p,0);const b=n=>p.locator(".modos").getByRole("button",{name:n,exact:true});await p.waitForTimeout(700);await foto(p,"maior");
  await b("Memórias maiores").tap();A.equal(await p.locator("#v-mem .gcard").count(),1);A.equal(await p.locator("#v-mem .card").count(),0);A.equal(await p.locator(".rm").count(),1);await b("Uma a uma").tap();A.equal(await p.locator("#v-mem .card").count(),12);await b("Tudo").tap();A.equal(await p.locator("#v-mem .card").count(),10);
  // Descendo, o cabeçalho e a escolha somem; subindo um pouco, voltam em qualquer altura; descendo de novo, somem.
  const onde=()=>p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),v=s=>{const q=r(s),e=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return !!e?.closest(s)};return [v("#btnVolta"),v("#btnBusca"),v("#btnAjustes"),v('[data-md="uma"]'),v(".rol")]});
  const passo=async d=>{for(let i=0;i<5;i++){await rola(p,Math.max(0,d/5+await p.evaluate(()=>document.querySelector("#v-mem").scrollTop)));await p.waitForTimeout(30)}await p.waitForTimeout(450)};
  const TODOS=[true,true,true,true,true],SO=[false,false,false,false,true];await rola(p,0);await p.waitForTimeout(200);A.deepEqual(await onde(),TODOS,"no alto");
  for(const d of [400,500]){await passo(d);A.deepEqual(await onde(),SO,"descendo");await passo(-60);A.deepEqual(await onde(),TODOS,"subindo");await foto(p,"volta-"+d);await passo(60);A.deepEqual(await onde(),SO,"descendo de novo")}
  await passo(-60);const ya=await p.evaluate(()=>document.querySelector("#v-mem").scrollTop);await p.tap("#btnBusca");await p.locator("#q").waitFor();A.equal(await p.evaluate(()=>document.querySelector("#v-mem").scrollTop),ya,"a lupa não tira do lugar");await p.locator(".ov:not(.indo) .x").tap();await p.waitForTimeout(700);
  // O dedo passando de lado pelos meses leva o grifo e a tela junto, e ao soltar tudo assenta no mês mais perto.
  const cdp=await p.context().newCDPSession(p),dedo=(type,x,y)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
  const meio=m=>p.locator(`.rm[aria-label="${m}"]`).evaluate(e=>{const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}),est=()=>p.evaluate(()=>{const m=document.querySelector(".mk").getBoundingClientRect(),g=document.querySelector(".regua").getBoundingClientRect();return {y:document.querySelector("#v-mem").scrollTop,g:m.left+m.width/2,r:Math.round(g.top)}});
  const arrasta=async(de,ate,confere)=>{const [x0,y0]=await meio(de),[x1]=await meio(ate),l=[await est()];await dedo("touchStart",x0,y0);for(let i=1;i<=10;i++){await dedo("touchMove",x0+(x1-x0)*i/10,y0);await p.waitForTimeout(60);l.push(await est())}await p.waitForTimeout(300);const f=await est();A.ok(Math.abs(f.g-x1)<4,`grifo longe do dedo: ${f.g} e ${x1}`);confere(l);await dedo("touchEnd");await p.waitForTimeout(900);
    A.deepEqual(await vez(p),[ate,ate.slice(-4),true]);const i=await p.evaluate(m=>[...document.querySelectorAll(".rm")].findIndex(b=>b.getAttribute("aria-label")===m),ate),d=await p.evaluate(i=>document.querySelectorAll(".mg")[i].getBoundingClientRect().top-document.querySelector(".regua").getBoundingClientRect().bottom,i);if(i)A.ok(d>=-2&&d<30,"mês longe da régua: "+d)};
  await rola(p,0);await p.waitForTimeout(600);const r0=(await est()).r;
  await arrasta("Dezembro de 2026","Agosto de 2026",l=>{A.ok(l.every((v,i)=>!i||v.y>=l[i-1].y-1)&&new Set(l.map(v=>Math.round(v.y))).size>6,"a tela rola enquanto o dedo anda "+l.map(v=>v.y));A.ok(l.every(v=>v.r===r0),"a régua fica embaixo do dedo")});await foto(p,"dedo");
  await arrasta("Agosto de 2026","Outubro de 2026",l=>A.ok(l.at(-1).y<l[0].y));
  // Na beira, a régua anda sozinha até o último mês.
  {const [x,y]=await meio("Outubro de 2026");await dedo("touchStart",x,y);await dedo("touchMove",x+30,y);await dedo("touchMove",385,y);await p.waitForTimeout(1800);await dedo("touchEnd");await p.waitForTimeout(900);A.deepEqual(await vez(p),["Julho de 2024","2024",true]);await rola(p,0);await p.waitForTimeout(900)}
  // Modo escuro.
  await p.evaluate(()=>mudaAparencia("escuro"));await p.waitForTimeout(900);A.deepEqual(await letra(p),["rgb(255, 255, 255)","rgb(217, 213, 204)"],"letra clara no escuro");await foto(p,"escuro");await rola(p,500);await p.waitForTimeout(900);await foto(p,"escuro-presa");await p.close();
  for(const [n,w,h] of [["pequeno",320,568],["ipad",820,1180],["ipad-deitado",1180,820]]){const q=await abre(w,h);A.equal(await larga(q),0,n);A.equal((await vez(q))[2],true,n);await foto(q,n);await rola(q,500);await q.waitForTimeout(800);A.equal((await vez(q))[2],true,n);await foto(q,n+"-presa");await q.close()}
  A.deepEqual(erros,[]);
});
