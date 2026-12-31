// O mosaico mostra todas as fotos do ano, e passar as listinhas com o dedo nunca deixa um vazio no lugar do caderninho.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3014),SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36)+PORTA%100,SENHA="senha-de-teste",MEMS=10,POR=9,TOTAL=MEMS*POR;
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("mosaico inteiro e passar com o dedo",{timeout:90000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`mosaico-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:"Ana",username:"q_"+id}));
  const ls=[];for(const [n,k] of [["Nós","coral"],["Família","mint"],["Amigos","sky"],["Viagem","sun"]])ls.push(ok(await c.rpc("create_listinha",{p_name:n,p_color:k})));const l=ls[0];
  const pint=await nav.newPage({viewport:{width:480,height:640}});
  const pinta=async n=>{await pint.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;font:700 220px sans-serif;color:#fff;background:hsl(${n*47},55%,45%)">${n+1}`);return pint.screenshot({type:"jpeg"})};
  for(let k=0;k<MEMS;k++){const m=uuid(),g=await pinta(k);ok(await c.from("memories").insert({id:m,listinha_id:l,title:"Passeio "+(k+1),date:`2026-${String(k+2).padStart(2,"0")}-10`}));
    ok(await c.from("media").insert(await Promise.all(Array.from({length:POR},async(_,i)=>{const p=`${l}/${uuid()}.jpg`;ok(await c.storage.from("media").upload(p,g,{contentType:"image/jpeg",cacheControl:"3600"}));return {memory_id:m,kind:"photo",path:p,thumb_path:p,sort:i}}))))}
  const x=await nav.newContext({...devices["iPhone 13"],locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());
  const p=await x.newPage();p.setDefaultTimeout(9000);p.on("pageerror",e=>erros.push(e.stack));
  const foto=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,n+".png")})}};
  await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").waitFor();await p.waitForTimeout(1500);

  await t.test("passando com o dedo, há sempre um caderninho no meio e a faixa ocupa a tela toda",async()=>{
    const cdp=await x.newCDPSession(p),q=await p.locator(".pal").boundingBox(),y=Math.round(q.y+q.height/2),W=p.viewportSize().width;
    await p.evaluate(()=>{window._q=[];const f=()=>{const k=document.querySelector(".palco").getBoundingClientRect(),d=[...document.querySelectorAll(".alb")].filter(e=>getComputedStyle(e).visibility!=="hidden").map(e=>{const r=e.getBoundingClientRect();return Math.max(r.left-innerWidth/2,innerWidth/2-r.right,0)});
      _q.push({e:Math.round(k.left),d:Math.round(k.right),vao:Math.round(Math.min(...d)),i:V_.perto});window._r=requestAnimationFrame(f)};f()});
    const dedo=async(de,ate,n)=>{await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:de,y}]});
      for(let i=1;i<=12;i++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:de+(ate-de)*i/12,y}]});await p.waitForTimeout(16);if(i===7&&n)await foto(n)}
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await p.waitForTimeout(700)};
    for(let k=0;k<5;k++)await dedo(W-50,60,"arrasta-"+k);await foto("ultimo");for(let k=0;k<5;k++)await dedo(60,W-50);
    const qs=await p.evaluate(()=>{cancelAnimationFrame(_r);return _q});
    A.deepEqual([...new Set(qs.map(q=>q.i))].sort(),[0,1,2,3,4],"não passou por todas");
    A.deepEqual(qs.filter(q=>q.e!==0||q.d!==W),[],"a faixa saiu do lugar");A.ok(Math.max(...qs.map(q=>q.vao))<=30,"vazio no meio da tela: "+Math.max(...qs.map(q=>q.vao)));
  });

  await t.test("o mosaico tem todas as fotos do ano, e elas aparecem ao rolar",async()=>{
    await p.evaluate(()=>passa(0));await p.waitForTimeout(800);await p.locator(".alb.meio [data-l]").click();await p.locator("#btnBusca").waitFor();await p.waitForFunction(n=>S.mems.length===n,MEMS);
    await p.click('[data-tab="retro"]');await p.locator(".mosaic").waitFor();
    A.equal(await p.locator(".mosaic button").count(),TOTAL);
    // As de longe só são abertas quando a pessoa chega perto: um ano cheio não pesa ao entrar.
    A.equal(await p.locator(".mosaic button:last-child img[src]").count(),0,"abriu a última sem precisar");
    const el=p.locator("#v-retro");
    await p.locator(".mosaic").evaluate(e=>e.scrollIntoView());await p.waitForTimeout(1500);await foto("mosaico-topo");
    await el.evaluate(e=>e.scrollTop=1e6);
    await p.waitForFunction(()=>{const is=[...document.querySelectorAll(".mosaic img")].filter(i=>{const r=i.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight});return is.length&&is.every(i=>i.complete&&i.naturalWidth&&+getComputedStyle(i).opacity>.95)});await foto("mosaico-fim");
    A.ok(await p.evaluate(()=>[...document.querySelectorAll(".mosaic button")].pop().getBoundingClientRect().bottom<=document.querySelector(".tabs").getBoundingClientRect().top),"a última foto ficou atrás da barra");
    for(let y=await el.evaluate(e=>e.scrollTop);y>0;y-=400){await el.evaluate((e,y)=>e.scrollTop=y,y);await p.waitForTimeout(80)}
    await p.waitForFunction(n=>[...document.querySelectorAll(".mosaic img")].filter(i=>i.complete&&i.naturalWidth).length===n,TOTAL);
    await el.evaluate(e=>e.scrollTop=1e6);await p.locator(".mosaic button").last().click();await p.getByRole("heading",{name:"Passeio "+MEMS}).first().waitFor();
  });
  A.deepEqual(erros,[]);
});
