// Avisos nas telas de celular: sininho, ligar, escolher, aniversário, o toque na notificação e a retrospectiva do mês. Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),{randomUUID:uuid}=require("node:crypto"),{execFileSync}=require("node:child_process");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js"),{URL_,PUB,SECRET,DB}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3053,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste",cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET);
const ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data},sql=q=>execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atq"],{encoding:"utf8",input:q}).trim();
async function conta(nome){const email=`at-${nome}-${id}@exemplo.test`.toLowerCase(),u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;c.email=email;return c}
const FCM=`https://fcm.googleapis.com/fcm/send/tela-${id}`;
test("avisos nas telas",{timeout:150000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const [nina,teo]=await Promise.all(["Nina","Téo"].map(async n=>{const c=await conta(n.normalize("NFD").replace(/[^\w]/g,""));await c.from("profiles").update({name:n}).eq("id",c.uid);return c}));
  const l=ok(await nina.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"rosa"}));ok(await teo.rpc("accept_invite_link",{p_token:ok(await nina.rpc("create_invite_link",{p_listinha:l,p_full_history:true}))[0].token}));
  const it=uuid(),m=uuid();ok(await teo.from("items").insert({id:it,listinha_id:l,title:"Show no parque",place_name:"Parque da cidade"}));
  ok(await teo.from("memories").insert([{id:m,listinha_id:l,title:"Piquenique no parque",date:"2026-11-14"},{id:uuid(),listinha_id:l,title:"Karaokê até tarde",date:"2026-11-28"}]));ok(await teo.from("memory_comments").insert({memory_id:m,text:"Quero de novo"}));
  const abrir=async(c,o={})=>{const x=await nav.newContext({...devices[o.ap||"Pixel 7"],...(o.tela?{viewport:o.tela}:{}),locale:"pt-BR",timezoneId:"America/Sao_Paulo",permissions:[],serviceWorkers:o.sw?"allow":"block"});
    await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());if(!o.semPush)await x.addInitScript(fcm=>{
      // O navegador de teste não fala com o Google: a inscrição é de mentira, o resto é o app de verdade.
      let p=localStorage.getItem("p")||"default",s=JSON.parse(localStorage.getItem("s")||"null");const fim=()=>"-"+s,sub=()=>s&&{endpoint:s>1?fcm+fim():fcm,options:{},toJSON:()=>({keys:{p256dh:"B".repeat(87),auth:"A".repeat(22)}}),unsubscribe:async()=>{localStorage.setItem("nova",s+1);s=null}};
      Object.defineProperty(Notification,"permission",{get:()=>p});Notification.requestPermission=async()=>{p=window.__resp||"granted";localStorage.setItem("p",p);return p};
      const reg={pushManager:{getSubscription:async()=>sub(),subscribe:async()=>{if(localStorage.getItem("quebra"))throw new Error("sem rede");s=+(localStorage.getItem("nova")||1);localStorage.setItem("s",s);return sub()}},update:async()=>{}};
      if(!window.__sw)Object.defineProperty(navigator.serviceWorker,"ready",{get:()=>Promise.resolve(reg)})},FCM);
    const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));await p.goto(SITE+(o.hash||""));await p.fill("#em",c.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.waitForFunction(()=>S.lists);await p.waitForTimeout(1500);return p};
  const shot=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.waitForTimeout(700);await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  let p,parou=false;const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(erros.length)console.log(erros.join("\n"));if(p&&FOTOS)await p.screenshot({path:`${FOTOS}/erro.png`}).catch(()=>{});throw e}});
  await passo("o início oferece ligar os avisos e o sininho conta os novos",async()=>{
    p=await abrir(nina);await p.getByText("Quer receber avisos?").waitFor();A.equal(await p.locator("#btnSino em").textContent(),"4");await shot(p,"01-inicio");
    await p.locator("[data-avs=sim]").click();await p.getByText("Avisos ligados neste celular.").waitFor();await p.locator(".avc").waitFor({state:"detached"});
    A.equal(sql(`select user_id from private.push_devices where endpoint='${FCM}'`),nina.uid);
  });
  await passo("abrir o sininho mostra os avisos e marca como lidos",async()=>{
    await p.locator("#btnSino").click();await p.getByText("Téo comentou em “Piquenique no parque”").waitFor();await p.getByText("Téo guardou 2 memórias").waitFor();await shot(p,"02-sininho");
    await p.waitForFunction(()=>!document.querySelector("#btnSino em"));A.equal(ok(await nina.from("notices").select("id").is("read_at",null)).length,0);
  });
  await passo("tocar no aviso abre a memória, a ideia e a aba certa",async()=>{
    await p.getByText("Téo comentou em “Piquenique no parque”").click();await p.locator(".full").getByText("Quero de novo").waitFor();A.equal(await p.evaluate(()=>S.tab),"mem");await shot(p,"03-memoria");
    await p.evaluate(x=>vaiAviso(x),`l/${l}/i/${it}`);await p.locator(".sheet").getByText("Show no parque").first().waitFor();await p.evaluate(()=>{fechaTudo();irPara(null)});await p.waitForTimeout(1500);
    await p.evaluate(x=>vaiAviso(x),`l/${l}/r/2026-11`);await p.locator(".st .cpa h2").getByText("Novembro").waitFor();await p.waitForTimeout(1200);await shot(p,"04-retro-novembro");await p.evaluate(()=>fechaTudo());
    await p.evaluate(x=>vaiAviso(x),`l/${l}/r/2026`);A.equal(await p.evaluate(()=>S.tab+S.retroYear),"retro2026");
    await p.evaluate(x=>vaiAviso(x),`l/${l}/i/${uuid()}`);await p.getByText("Essa ideia não está mais na listinha.").waitFor();await p.evaluate(()=>irPara(null));await p.waitForTimeout(1200);
  });
  await passo("aviso novo chega ao vivo, sem recarregar",async()=>{
    ok(await teo.from("items").insert({listinha_id:l,title:"Fondue"}));await p.locator("#btnSino em").waitFor();
  });
  await passo("escolher o que chega, desligar e o aniversário no perfil",async()=>{
    await p.locator("#btnEu").click();await p.selectOption("#nd","31");await p.selectOption("#nm","02");await p.click("#sv");await p.getByText("Esse dia não existe nesse mês.").waitFor();await p.selectOption("#nd","14");await p.locator("#nd").scrollIntoViewIfNeeded();await shot(p,"05-perfil");await p.click("#sv");await p.getByText("Perfil salvo.").waitFor();
    A.equal(ok(await nina.from("profiles").select("birthday").eq("id",nina.uid))[0].birthday,"02-14");
    await p.locator("#btnEu").click();A.equal(await p.inputValue("#nd"),"14");await p.click("#as");await p.locator("[data-t=ideia]").waitFor();A.equal(await p.locator("[data-t]").count(),9);await shot(p,"06-escolhas");
    await p.locator("[data-t=ideia]").click();await p.locator("[data-t=voltar]").click();await p.waitForTimeout(500);A.deepEqual(ok(await nina.from("notice_prefs").select("off"))[0].off.sort(),["ideia","voltar"]);
    await p.click("#cel");await p.getByText("Avisos desligados neste celular.").waitFor();A.equal(sql(`select count(*) from private.push_devices where endpoint='${FCM}'`),"0");
    await p.click("#cel");await p.getByText("Avisos ligados neste celular.").waitFor();await p.evaluate(()=>fechaTudo());
  });
  const ligados=()=>sql(`select coalesce(string_agg(endpoint,','),'') from private.push_devices where user_id='${nina.uid}'`),reabre=async()=>{await p.reload();await p.waitForFunction(()=>S.lists)},
    ate=async(q,v)=>{for(let i=0;i<60&&q()!==v;i++)await p.waitForTimeout(100);A.equal(q(),v)};
  await passo("celular esquecido troca a inscrição morta ao abrir; o vivo fica como está",async()=>{
    await reabre();await p.waitForTimeout(1500);A.equal(ligados(),FCM);
    sql(`delete from private.push_devices where endpoint='${FCM}'`);await reabre();await ate(ligados,FCM+"-2");
  });
  await passo("autorizou e a ligação parou no meio: o início mostra, e reabrir termina sozinho",async()=>{
    sql(`delete from private.push_devices where user_id='${nina.uid}'`);await p.evaluate(()=>{localStorage.removeItem(LIGOU());localStorage.removeItem("s");localStorage.setItem("nova","1");localStorage.setItem("quebra","1")});
    await reabre();await p.getByText("Falta terminar de ligar os avisos").waitFor();await shot(p,"06b-falta");A.equal(ligados(),"");
    await p.evaluate(()=>localStorage.removeItem("quebra"));await reabre();await ate(ligados,FCM);await p.waitForFunction(()=>estadoPush()==="ligado");A.equal(await p.locator(".avc").count(),0);
  });
  await passo("aviso de teste sai para o celular e não entra no sininho; quem desligou continua desligado",async()=>{
    sql("update private.push_config set url='http://127.0.0.1:9/'");
    try{await p.evaluate(()=>openEscolhas());await p.locator("[data-t=ideia]").waitFor();await shot(p,"06c-teste");await p.click("#bt");await p.getByText("Aviso de teste a caminho.").waitFor();A.equal(sql(`select count(*) from notices where kind='teste' and user_id='${nina.uid}'`),"1")}finally{sql("update private.push_config set url=null")}
    A.ok(!await p.evaluate(async()=>{await carregaAvisos();return NT_.lista.some(n=>n.kind==="teste")}));
    await p.click("#cel");await p.getByText("Avisos desligados neste celular.").waitFor();A.ok(!await p.locator("#bt").isVisible());await reabre();await p.waitForTimeout(1500);A.equal(ligados(),"");
    await p.evaluate(()=>openEscolhas());await p.click("#cel");await p.getByText("Avisos ligados neste celular.").waitFor();await p.evaluate(()=>fechaTudo());
  });
  await passo("sair da conta solta o aparelho",async()=>{
    await p.waitForTimeout(600);await p.locator("#btnEu").click();await p.click("#out");await p.locator("#em").waitFor();A.equal(sql(`select count(*) from private.push_devices where endpoint='${FCM}'`),"0");await p.context().close();
  });
  await passo("entrar pelo endereço da notificação, sem estar na conta",async()=>{
    p=await abrir(nina,{hash:`#ir/l/${l}/m/${m}`});await p.locator(".full").getByText("Quero de novo").waitFor();await p.context().close();
  });
  await passo("iPhone fora da tela de início explica o que fazer; tela estreita cabe",async()=>{
    p=await abrir(teo,{ap:"iPhone 13",semPush:true});await p.evaluate(()=>{delete window.PushManager});A.equal(await p.evaluate(()=>estadoPush()),"instalar");A.equal(await p.locator(".avc").count(),0);await p.locator("#btnSino").click();await p.getByText("Adicionar à Tela de Início").waitFor();await shot(p,"07-iphone");await p.context().close();
    p=await abrir(teo,{tela:{width:320,height:568}});const b=await p.evaluate(()=>["#btnSino","#btnEu",".arroba"].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return[r.left,r.right]}));A.ok(b[0][1]<=b[1][0],"sininho por cima da foto");await shot(p,"08-estreita");
    await p.locator("[data-avs=nao]").click();await p.locator(".avc").waitFor({state:"detached"});await p.context().close();
  });
  await passo("a notificação aparece com o app fechado e o toque leva ao lugar",async()=>{
    // O navegador leve dos testes não mostra notificação; o completo mostra.
    const cheio=await chromium.launch({channel:"chromium"}),x=await cheio.newContext({locale:"pt-BR"});await x.grantPermissions(["notifications"],{origin:`http://127.0.0.1:${PORTA}`});p=await x.newPage();await p.goto(SITE);await p.evaluate(()=>navigator.serviceWorker.ready);
    const s=await x.newCDPSession(p),reg=new Promise(r=>s.on("ServiceWorker.workerRegistrationUpdated",e=>e.registrations[0]&&r(e.registrations[0].registrationId)));await s.send("ServiceWorker.enable");
    await s.send("ServiceWorker.deliverPushMessage",{origin:`http://127.0.0.1:${PORTA}`,registrationId:await reg,data:JSON.stringify({web_push:8030,notification:{title:"Téo adicionou uma ideia",body:"“Fondue”, em Nina e Téo",navigate:`https://x/#ir/l/${l}/i/${it}`,tag:"a"}})});
    let n;for(let i=0;i<30&&!n;i++){await p.waitForTimeout(100);n=await p.evaluate(async()=>{const [n]=await (await navigator.serviceWorker.ready).getNotifications();return n&&{t:n.title,b:n.body,ir:n.data.ir}})}
    A.deepEqual(n,{t:"Téo adicionou uma ideia",b:"“Fondue”, em Nina e Téo",ir:`l/${l}/i/${it}`});await cheio.close();
  });
  A.deepEqual(erros,[]);
});
