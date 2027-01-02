// Mudar a ordem das listinhas no início segurando e arrastando o caderninho, com toque de verdade.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3057,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("ordem das listinhas",{timeout:150000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`ana-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,ana=cli(PUB);
  ok(await ana.auth.signInWithPassword({email,password:SENHA}));ok(await ana.from("profiles").insert({id:u.id,name:"Ana",username:"ana_"+id}));
  for(const [n,c] of [["Casal","coral"],["Família","mint"],["Viagem","sky"],["Cafés","sun"],["Amigos","lilac"]]){const r=await ana.rpc("create_listinha",{p_name:n,p_color:c});ok(r.error?await ana.rpc("create_listinha",{p_name:n,p_color:"mint"}):r);await new Promise(r=>setTimeout(r,15))}
  const abrir=async ap=>{const x=await nav.newContext({...(typeof ap==="string"?devices[ap]:ap),locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").waitFor();await p.waitForTimeout(1800);
    const s=await x.newCDPSession(p);p.t=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"||type==="touchCancel"?[]:[{x,y}]});
    p.meio=async()=>{const b=await p.locator(".alb.meio .capa").boundingBox();return [b.x+b.width/2,b.y+b.height/2]};
    p.nomes=()=>p.evaluate(()=>[...document.querySelectorAll("#v-hub [data-l] b")].map(b=>b.textContent).join());
    p.leva=async(de,ate,y,n=12)=>{for(let i=1;i<=n;i++){await p.t("touchMove",de+(ate-de)*i/n,y);await p.waitForTimeout(20)}};
    p.noLugar=async nome=>{await p.waitForFunction(()=>!V_.ord);await p.waitForTimeout(150);A.equal(await p.locator(".alb.meio b").textContent(),nome);
      const [x]=await p.meio(),W=await p.evaluate(()=>innerWidth);A.ok(Math.abs(x-W/2)<3,`fora do meio: ${x}`);A.equal(await p.locator(".hub.arruma,.alb.namao,.pal.arrasta").count(),0);A.equal(await p.evaluate(()=>stack.length),0)};
    return p};
  const shot=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const naConta=async()=>ok(await adm.auth.admin.getUserById(u.id)).user.user_metadata.ordem;
  const p=await abrir("iPhone 13");let parou=false;
  const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(erros.length)console.log(erros.join("\n"));await shot(p,"erro").catch(()=>{});throw e}});
  const inicio=await p.nomes();
  await passo("deslizar rápido só passa o caderninho",async()=>{
    const [x,y]=await p.meio();await p.t("touchStart",x,y);await p.leva(x,x-150,y);await p.t("touchEnd");await p.waitForTimeout(900);A.equal(await p.nomes(),inicio);A.equal(await p.locator(".alb.meio b").textContent(),inicio.split(",")[1]);await p.evaluate(()=>centra(V_.ls[0].id));
  });
  await passo("segurar e arrastar troca de lugar, sem balão, sem abrir e sem refazer a tela",async()=>{
    const [a,b,c,d,e]=inicio.split(","),[x,y]=await p.meio();await p.evaluate(()=>window.no=document.querySelector(".alb.meio"));
    await p.t("touchStart",x,y);await p.waitForTimeout(430);await p.leva(x,x+110,y+20);await p.waitForTimeout(350);await shot(p,"01-na-mao");
    A.equal(await p.locator(".exv").count(),0);A.equal(await p.locator(".pe p").textContent(),"Lugar 2 de 5");await p.t("touchEnd");await p.noLugar(a);await shot(p,"02-solto");
    A.equal(await p.nomes(),[b,a,c,d,e].join());A.equal(await p.evaluate(()=>S.g),null);A.ok(await p.evaluate(()=>no.isConnected&&no.matches(".meio")));
    const ids=await p.evaluate(()=>V_.ls.map(l=>l.id.slice(0,8)));for(let i=0;i<40&&(await naConta())?.join()!==ids.join();i++)await p.waitForTimeout(100);A.deepEqual(await naConta(),ids);
    await p.reload();await p.locator(".alb.meio [data-l]").waitFor();await p.waitForTimeout(1500);A.equal(await p.nomes(),[b,a,c,d,e].join());
  });
  await passo("segurar até o balão e então arrastar: o balão sai e a estante anda na beirada até o fim",async()=>{
    const v=(await p.nomes()).split(","),[x,y]=await p.meio(),W=await p.evaluate(()=>innerWidth);await p.t("touchStart",x,y);await p.locator(".exb .um").waitFor();await p.waitForTimeout(200);await p.leva(x,W-12,y);await p.waitForTimeout(250);await shot(p,"03-beirada");
    await p.getByText("Lugar 5 de 5").waitFor();A.equal(await p.locator(".exv").count(),0);await p.waitForTimeout(500);await shot(p,"04-fim");await p.t("touchEnd");await p.noLugar(v[0]);A.equal(await p.nomes(),[...v.slice(1),v[0]].join());
  });
  await passo("dados novos no meio do arrasto esperam, e voltar ao mesmo lugar não muda nada",async()=>{
    const v=await p.nomes(),[x,y]=await p.meio();await p.t("touchStart",x,y);await p.waitForTimeout(430);await p.leva(x,x-110,y);await p.evaluate(()=>loadHub());A.ok(await p.evaluate(()=>!!V_.ord));await p.waitForTimeout(200);await p.leva(x-110,x,y);await p.waitForTimeout(400);await p.t("touchEnd");await p.noLugar(v.split(",")[4]);A.equal(await p.nomes(),v);
  });
  await passo("interrompido pelo celular, volta para onde estava",async()=>{
    const v=await p.nomes(),[x,y]=await p.meio();await p.t("touchStart",x,y);await p.waitForTimeout(430);await p.leva(x,x-110,y);await p.waitForTimeout(200);await p.t("touchCancel");await p.noLugar(v.split(",")[4]);A.equal(await p.nomes(),v);
  });
  await passo("sem internet, avisa e a ordem de antes volta",async()=>{
    const v=await p.nomes(),[x,y]=await p.meio();await p.context().setOffline(true);await p.t("touchStart",x,y);await p.waitForTimeout(430);await p.leva(x,x-110,y);await p.waitForTimeout(300);await p.t("touchEnd");await p.getByText("A ordem não foi guardada").waitFor({timeout:40000});await p.context().setOffline(false);A.equal(await p.nomes(),v);
  });
  await passo("segurar parado continua abrindo o balão",async()=>{
    await p.waitForTimeout(600);const [x,y]=await p.meio();await p.t("touchStart",x,y);await p.waitForTimeout(900);await p.t("touchMove",x+4,y+3);await p.t("touchEnd");await p.locator(".exb .um").waitFor();await p.waitForTimeout(400);A.equal(await p.locator(".exv").count(),1);await p.keyboard.press("Escape");await p.locator(".exv").waitFor({state:"detached"});
    await p.locator(".alb.meio .capa").tap();await p.waitForFunction(()=>S.g);
  });
  await passo("no computador: clicar, segurar e arrastar, e Esc desiste",async()=>{
    const q=await abrir({viewport:{width:1280,height:720}}),v=(await q.nomes()).split(","),[x,y]=await q.meio();
    await q.mouse.move(x,y);await q.mouse.down();await q.waitForTimeout(430);await q.mouse.move(x+230,y,{steps:10});await q.waitForTimeout(400);await shot(q,"05-computador");await q.keyboard.press("Escape");await q.mouse.up();await q.noLugar(v[0]);A.equal(await q.nomes(),v.join());
    await q.mouse.move(x,y);await q.mouse.down();await q.waitForTimeout(430);await q.mouse.move(x+230,y,{steps:10});await q.waitForTimeout(400);await q.mouse.up();await q.noLugar(v[0]);A.equal(await q.nomes(),[v[1],v[0],...v.slice(2)].join());A.equal(await q.evaluate(()=>S.g),null);await q.context().close();
  });
  A.deepEqual(erros,[]);
});
