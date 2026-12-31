// Excluir uma listinha segurando o caderninho, com toque de verdade.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3041,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const JPG=Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z","base64");
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase();const u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;c.email=email;return c}
test("excluir listinha",{timeout:150000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const [ana,rui]=await Promise.all(["Ana","Rui"].map(conta)),ids={};
  for(const n of ["Família","Viagem","Cafés"]){const l=ids[n]=ok(await ana.rpc("create_listinha",{p_name:n,p_color:"mint"}));ok(await rui.rpc("accept_invite_link",{p_token:ok(await ana.rpc("create_invite_link",{p_listinha:l,p_full_history:true}))[0].token}));
    ok(await ana.from("items").insert([{listinha_id:l,title:"Um"},{listinha_id:l,title:"Dois"}]));const m=uuid(),p=`${l}/${uuid()}.jpg`;ok(await ana.from("memories").insert({id:m,listinha_id:l,title:"Foi bom",date:"2026-05-01"}));ok(await ana.storage.from("media").upload(p,JPG,{contentType:"image/jpeg"}));ok(await ana.from("media").insert({memory_id:m,kind:"photo",path:p}))}
  const arquivos=async l=>ok(await adm.storage.from("media").list(l)).length;
  const abrir=async(c,ap)=>{const x=await nav.newContext({...(typeof ap==="string"?devices[ap]:ap),locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    await p.goto(SITE);await p.fill("#em",c.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").waitFor();await p.waitForTimeout(1800);
    const s=await x.newCDPSession(p);p.t=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
    p.meio=async()=>{const b=await p.locator(".alb.meio .capa").boundingBox();return [b.x+b.width/2,b.y+b.height/2]};
    p.segura=async()=>{await p.t("touchStart",...await p.meio());await p.waitForTimeout(900);await p.t("touchEnd");await p.locator(".exb .um").waitFor();await p.waitForTimeout(500)};
    p.nomes=()=>p.evaluate(()=>minhas().map(l=>l.name).join());return p};
  const shot=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const [pa,pr]=await Promise.all([abrir(ana,"iPhone 13"),abrir(rui,"iPhone 13")]);let parou=false;
  const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(erros.length)console.log(erros.join("\n"));await shot(pa,"erro").catch(()=>{});throw e}});
  await passo("deslizar passa o caderninho e não abre o balão",async()=>{
    const [x,y]=await pa.meio();await pa.t("touchStart",x,y);for(let i=1;i<=10;i++){await pa.t("touchMove",x-i*15,y);await pa.waitForTimeout(60)}await pa.t("touchEnd");await pa.waitForTimeout(1000);
    A.equal(await pa.locator(".exv").count(),0);A.equal(await pa.locator(".alb.meio b").textContent(),"Viagem");
  });
  await passo("segurar abre o balão sem abrir a listinha, e dá para desistir",async()=>{
    await pa.segura();await shot(pa,"01-balao");A.equal(await pa.evaluate(()=>S.g),null);await pa.getByRole("button",{name:"Excluir listinha"}).click();await pa.getByText("2 ideias, 1 memória e as fotos somem para as 2 pessoas da listinha. Não dá para recuperar.").waitFor();await pa.waitForTimeout(500);await shot(pa,"02-pergunta");
    await pa.getByRole("button",{name:"Deixa quieto"}).click();await pa.locator(".exv").waitFor({state:"detached"});await pa.segura();await pa.keyboard.press("Escape");await pa.locator(".exv").waitFor({state:"detached"});await pa.segura();await pa.touchscreen.tap(8,8);await pa.locator(".exv").waitFor({state:"detached"});A.equal(await pa.nomes(),"Família,Viagem,Cafés");
  });
  await passo("sem internet, avisa e nada some",async()=>{
    await pa.segura();await pa.locator(".exb .um").click();await pa.context().setOffline(true);await pa.locator(".exc .full").click();await pa.getByText("Confere a internet").waitFor();await pa.context().setOffline(false);await pa.locator(".exc .full").waitFor();A.equal(ok(await adm.from("listinhas").select("id").eq("id",ids.Viagem)).length,1);
    await pa.getByRole("button",{name:"Deixa quieto"}).click();await pa.locator(".exv").waitFor({state:"detached"});await pa.waitForTimeout(2600);
  });
  await passo("excluir apaga do banco, os arquivos e do aparelho; o outro recebe o aviso",async()=>{
    await pr.evaluate(i=>irPara(i),ids.Viagem);await pr.locator("#v-lista .it").first().waitFor();
    await pa.waitForFunction(i=>localStorage.getItem("listinha-dados:"+i),ids.Viagem);
    await pa.segura();await pa.locator(".exb .um").click();await pa.waitForTimeout(400);await pa.locator(".exc .full").click();await pa.getByText("Listinha excluída para sempre.").waitFor();await shot(pa,"03-excluida");A.equal(await pa.nomes(),"Família,Cafés");
    for(let i=0;i<40&&await arquivos(ids.Viagem);i++)await pa.waitForTimeout(100);A.equal(await arquivos(ids.Viagem),0);A.equal(await arquivos(ids["Cafés"]),1);A.equal(await arquivos(ids["Família"]),1);
    A.equal(ok(await adm.from("listinhas").select("id").eq("id",ids.Viagem)).length,0);A.equal(await pa.evaluate(i=>localStorage.getItem("listinha-dados:"+i),ids.Viagem),null);A.ok(!(await pa.evaluate(()=>caches.keys())).some(k=>k.includes(ids.Viagem)));
    await pr.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));await pr.getByText("Ana excluiu esta listinha para sempre.").waitFor();await pr.waitForTimeout(700);await shot(pr,"04-aviso");await pr.getByRole("button",{name:"Entendi"}).click();await pr.locator("[data-ciente]").waitFor({state:"detached"});await pr.reload();await pr.locator(".alb.meio [data-l]").waitFor();await pr.waitForTimeout(1500);A.equal(await pr.locator("[data-ciente]").count(),0);
  });
  await passo("quem só participa sai, e a listinha continua",async()=>{
    await pr.segura();A.equal(await pr.locator(".exb .um").textContent(),"Sair da listinha");await pr.locator(".exb .um").click();await pr.waitForTimeout(500);await shot(pr,"05-sair");await pr.locator(".exc .full").click();await pr.getByText("Você saiu da listinha.").waitFor();
    A.equal((await pr.nomes()).split(",").length,1);A.equal(ok(await adm.from("listinhas").select("id").in("id",Object.values(ids))).length,2);
  });
  await passo("se os arquivos não saírem na hora, saem na próxima vez que abrir",async()=>{
    await pa.route("**/storage/v1/object/media",r=>r.request().method()==="DELETE"?r.abort():r.continue());await pa.evaluate(()=>centra(S.lists.find(l=>l.name==="Cafés").id));await pa.locator(".alb.meio .capa").click();await pa.locator("#v-lista .it").first().waitFor();await pa.waitForTimeout(900);
    await pa.click("#btnAjustes");await pa.getByRole("button",{name:"Excluir listinha"}).click();await pa.getByText("Não dá para recuperar").waitFor();await pa.locator(".confirm .full").click();await pa.getByText("Listinha excluída para sempre.").waitFor();await pa.waitForTimeout(600);A.equal(await arquivos(ids["Cafés"]),1);
    await pa.unroute("**/storage/v1/object/media");await pa.reload();for(let i=0;i<60&&await arquivos(ids["Cafés"]);i++)await pa.waitForTimeout(100);A.equal(await arquivos(ids["Cafés"]),0);A.equal(await arquivos(ids["Família"]),1);
  });
  await passo("no computador, clicar e segurar ou botão direito",async()=>{
    const p=await abrir(ana,{viewport:{width:1280,height:720}}),[x,y]=await p.meio();await p.mouse.move(x,y);await p.mouse.down();await p.waitForTimeout(800);await p.mouse.up();await p.locator(".exb .um").waitFor();await p.waitForTimeout(500);await shot(p,"06-computador");await p.keyboard.press("Escape");await p.locator(".exv").waitFor({state:"detached"});
    await p.mouse.click(x,y,{button:"right"});await p.locator(".exb .um").waitFor();await p.keyboard.press("Escape");await p.locator(".exv").waitFor({state:"detached"});await p.locator(".alb.meio .capa").click();await p.locator("#v-lista .it").first().waitFor();await p.context().close();
  });
  A.deepEqual(erros,[]);
});
