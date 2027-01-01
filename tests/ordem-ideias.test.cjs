// Mudar a ordem das ideias segurando e arrastando, com toque de verdade.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3037,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase();const u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;c.email=email;return c}
test("ordem das ideias",{timeout:180000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const [ana,rui,eva]=await Promise.all(["Ana","Rui","Eva"].map(conta));
  const l=ok(await ana.rpc("create_listinha",{p_name:"Nossa turma",p_color:"sun"})),k=ok(await ana.rpc("create_invite_link",{p_listinha:l,p_full_history:true}))[0].token;ok(await rui.rpc("accept_invite_link",{p_token:k}));
  const cs=ok(await ana.from("categories").select("id,name").eq("listinha_id",l).order("sort")),NOMES=["Andar de bicicleta","Boliche","Cinema na praça","Doces da vila","Escalada","Feira de livros","Gelato novo","Horta","Ilha","Jogos de mesa","Karaokê","Lago"],ids={};
  // As de cima foram criadas por último: a regra de sempre mostra a mais nova primeiro.
  for(const [i,n] of [...NOMES.entries()].reverse()){ids[n[0]]=uuid();ok(await ana.from("items").insert({id:ids[n[0]],listinha_id:l,title:n,category_id:cs[i%2].id}))}
  const banco=async()=>ok(await adm.from("items").select("title,sort").eq("listinha_id",l).order("sort").order("title")).filter(x=>x.sort!=null).map(x=>x.title[0]).join("");
  const abrir=async(c,ap)=>{const x=await nav.newContext({...(typeof ap==="string"?devices[ap]:ap),locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    await p.goto(SITE);await p.fill("#em",c.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").click();await p.locator(".it").first().waitFor();await p.waitForTimeout(2200);
    const s=await x.newCDPSession(p);p.t=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
    p.meio=async n=>{const b=await p.locator(".it",{hasText:n}).boundingBox();return [b.x+b.width*.4,b.y+b.height/2]};
    p.vai=async(a,b)=>{for(let i=1;i<=12;i++){await p.t("touchMove",a[0]+(b[0]-a[0])*i/12,a[1]+(b[1]-a[1])*i/12);await p.waitForTimeout(16)}await p.waitForTimeout(300)};
    p.leva=async(n,m,foto)=>{const a=await p.meio(n),b=await p.meio(m);await p.t("touchStart",...a);await p.waitForTimeout(420);await p.vai(a,b);if(foto)await shot(p,foto);await p.t("touchEnd")};
    // O que se vê, de cima para baixo e da esquerda para a direita
    p.ve=()=>p.locator(".it").evaluateAll(es=>es.map(e=>[e.offsetTop,e.offsetLeft,e.querySelector(".gr").textContent[0]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]).join(""));
    p.quer=async q=>{for(let i=0;i<50&&(await p.ve()!==q||await p.locator(".mexendo").count());i++)await p.waitForTimeout(100);A.equal(await p.ve(),q)};return p};
  const shot=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const espera=async q=>{for(let i=0;i<50&&await banco()!==q;i++)await new Promise(r=>setTimeout(r,100));A.equal(await banco(),q)};
  const pa=await abrir(ana,"iPhone 13");let parou=false;
  const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(erros.length)console.log(erros.join("\n"));await shot(pa,"erro").catch(()=>{});throw e}});
  const nadaAbriu=async()=>{await pa.waitForTimeout(500);A.equal(await pa.locator(".sheet,.full").count(),0)};

  await passo("segurar e arrastar muda, guarda e não abre a ideia",async()=>{
    A.equal(await pa.ve(),"ABCDEFGHIJKL");await shot(pa,"01-antes");
    await pa.leva("Andar","Doces","02-arrastando");await nadaAbriu();await espera("BCDAEFGHIJKL");await pa.quer("BCDAEFGHIJKL");await shot(pa,"03-depois");
    await pa.leva("Escalada","Boliche");await nadaAbriu();await espera("EBCDAFGHIJKL");await pa.quer("EBCDAFGHIJKL");
  });
  await passo("tocar abre, passar o dedo só rola, e segurar no quadradinho não marca como feita",async()=>{
    await pa.touchscreen.tap(...await pa.meio("Boliche"));await pa.locator(".sheet").waitFor();await pa.keyboard.press("Escape");await pa.waitForTimeout(600);
    const a=await pa.meio("Cinema");await pa.t("touchStart",...a);await pa.vai(a,[a[0],a[1]-180]);await pa.t("touchEnd");await pa.waitForTimeout(500);A.ok(await pa.locator("#v-lista").evaluate(e=>e.scrollTop)>50);A.equal(await banco(),"EBCDAFGHIJKL");
    await pa.locator("#v-lista").evaluate(e=>e.scrollTop=0);const b=await pa.locator(".it",{hasText:"Boliche"}).locator(".ck").boundingBox(),c=[b.x+b.width/2,b.y+b.height/2];
    await pa.t("touchStart",...c);await pa.waitForTimeout(420);await pa.vai(c,[c[0],c[1]+60]);await pa.t("touchEnd");await nadaAbriu();A.equal(await pa.locator(".it.done").count(),0);await espera("ECBDAFGHIJKL");await pa.quer("ECBDAFGHIJKL");
    await pa.leva("Cinema","Boliche");await espera("EBCDAFGHIJKL");await pa.quer("EBCDAFGHIJKL");
  });
  await passo("perto da borda a lista rola sozinha, até a última",async()=>{
    const a=await pa.meio("Escalada"),h=pa.viewportSize().height;await pa.t("touchStart",...a);await pa.waitForTimeout(420);await pa.vai(a,[a[0],h-110]);await pa.waitForTimeout(2500);await shot(pa,"04-rolando");
    await pa.t("touchEnd");await espera("BCDAFGHIJKLE");await pa.quer("BCDAFGHIJKLE");await pa.locator("#v-lista").evaluate(e=>e.scrollTop=0);
  });
  await passo("com filtro, só a arrastada muda de lugar na lista inteira",async()=>{
    await pa.locator(".chip",{hasText:cs[0].name}).click();await pa.waitForTimeout(900);A.equal(await pa.ve(),"CAGIKE");// ímpares: A C E G I K
    await pa.leva("Gelato","Cinema");await espera("BGCDAFHIJKLE");await pa.quer("GCAIKE");await pa.locator('.chip[data-f="all"]').click();await pa.quer("BGCDAFHIJKLE");await pa.waitForTimeout(800);
  });
  await passo("ideia nova entra em cima, e corações não desfazem a ordem",async()=>{
    ok(await rui.from("items").insert({listinha_id:l,title:"Museu"}));ok(await ana.from("idea_votes").upsert({item_id:ids.L,hearts:3}));await pa.evaluate(()=>loadAll());await pa.quer("MBGCDAFHIJKLE");
    await pa.leva("Museu","Gelato");await espera("BGMCDAFHIJKLE");await pa.quer("BGMCDAFHIJKLE");
  });
  await passo("ideia feita continua embaixo e não é arrastada",async()=>{
    ok(await ana.from("memories").insert({listinha_id:l,title:"Boliche",date:"2026-05-01",item_id:ids.B}));await pa.evaluate(()=>loadAll());await pa.quer("GMCDAFHIJKLE");await pa.locator("[data-done]").click();await pa.quer("GMCDAFHIJKLEB");await pa.waitForTimeout(800);
    await pa.leva("Museu","Gelato");await pa.quer("MGCDAFHIJKLEB");await pa.locator("[data-done]").click();await pa.quer("MGCDAFHIJKLE");await pa.waitForTimeout(800);
  });
  await passo("sem internet, avisa e volta",async()=>{
    await pa.route(/rpc\/order_items/,r=>r.abort());await pa.leva("Museu","Cinema");await pa.getByText("A ordem não foi guardada").waitFor();await pa.quer("MGCDAFHIJKLE");await pa.unroute(/rpc\/order_items/);await pa.waitForFunction(()=>!document.querySelector(".toast"));
    // Resposta demorada: a ordem da tela não pisca de volta, e vale a última
    await pa.route(/rpc\/order_items/,async r=>{await new Promise(z=>setTimeout(z,1200));await r.continue()});await pa.leva("Museu","Gelato");await pa.waitForTimeout(400);await pa.leva("Doces","Cinema");await pa.waitForTimeout(400);
    for(let i=0;i<30;i++){A.equal(await pa.ve(),"GMDCAFHIJKLE");await pa.waitForTimeout(100)}await pa.unroute(/rpc\/order_items/);await pa.quer("GMDCAFHIJKLE");
  });
  await passo("setas do teclado mudam e a ideia continua escolhida",async()=>{
    await pa.locator(".it",{hasText:"Museu"}).locator(".itb").press("ArrowDown");await pa.quer("GDMCAFHIJKLE");await pa.waitForTimeout(500);A.equal(await pa.evaluate(()=>document.activeElement.querySelector(".gr")?.textContent),"Museu");
    await pa.keyboard.press("ArrowUp");await pa.quer("GMDCAFHIJKLE");
  });
  await passo("a outra pessoa vê a mesma ordem e também muda, no iPad em duas colunas",async()=>{
    const pr=await abrir(rui,"iPad Pro 11 landscape");await pr.quer("GMDCAFHIJKLE");await pr.leva("Gelato","Doces","05-ipad");await pr.quer("MDGCAFHIJKLE");await pa.evaluate(()=>loadAll());await pa.quer("MDGCAFHIJKLE");
  });
  await passo("ideia maior também sai do lugar, e as de dentro têm a própria ordem",async()=>{
    const v=uuid();ok(await ana.from("items").insert({id:v,listinha_id:l,title:"Viagem",is_list:true}));for(const n of ["Zoológico","Yoga","Xadrez"])ok(await ana.from("items").insert({listinha_id:l,title:n,parent_id:v}));
    await pa.evaluate(()=>loadAll());await pa.quer("VMDGCAFHIJKLE");await pa.leva("Viagem","Doces","06-ideia-maior");await nadaAbriu();await pa.quer("MDVGCAFHIJKLE");
    // Sem esperar a primeira ordem ser guardada, muda a de dentro: valem as duas
    await pa.route(/rpc\/order_items/,async r=>{await new Promise(z=>setTimeout(z,1500));await r.continue()});await pa.leva("Viagem","Museu");await pa.waitForTimeout(500);
    await pa.locator(".it.maior .itb").click();await pa.quer("XYZ");await pa.waitForTimeout(600);await pa.leva("Zoológico","Xadrez");await pa.quer("ZXY");await pa.waitForTimeout(3800);await pa.unroute(/rpc\/order_items/);await pa.evaluate(()=>loadAll());await pa.quer("ZXY");
    A.deepEqual(ok(await adm.from("items").select("title").eq("parent_id",v).order("sort")).map(x=>x.title[0]).join(""),"ZXY");await pa.locator("#btnVolta").click();await pa.quer("VMDGCAFHIJKLE");
  });
  await passo("soltar em cima de uma lista põe a ideia dentro, desfaz, e passar direto só muda a ordem",async()=>{
    const pai=async n=>ok(await adm.from("items").select("parent_id").eq("id",ids[n]))[0].parent_id,v=ok(await adm.from("items").select("id").eq("listinha_id",l).eq("is_list",true))[0].id,ate=async(n,q)=>{for(let i=0;i<50&&await pai(n)!==q;i++)await pa.waitForTimeout(100);A.equal(await pai(n),q)};
    const antes=await banco();await pa.leva("Gelato","Viagem","07-mirando");A.equal(await pa.locator(".alvo,.leva").count(),0);await pa.getByText("Foi para “Viagem”.").waitFor();await nadaAbriu();await pa.quer("VMDCAFHIJKLE");await ate("G",v);await pa.getByText("4 ideias dentro").waitFor();A.equal(await banco(),antes);await shot(pa,"08-entrou");
    await pa.getByRole("button",{name:"Desfazer"}).click();await pa.getByText("Voltou para a lista.").waitFor();await pa.quer("VMDGCAFHIJKLE");await ate("G",null);
    // Atravessa a lista inteira e para acima dela; depois volta para baixo.
    const a=await pa.meio("Museu"),b=await pa.meio("Viagem");await pa.t("touchStart",...a);await pa.waitForTimeout(420);await pa.vai(a,[b[0],b[1]-27]);await pa.t("touchEnd");await pa.quer("MVDGCAFHIJKLE");await pa.leva("Museu","Doces");await pa.quer("VDMGCAFHIJKLE");await pa.leva("Museu","Doces");await pa.quer("VMDGCAFHIJKLE");
    // Uma lista não entra em outra, e sem internet a ideia volta.
    await pa.waitForFunction(()=>!document.querySelector(".toast"));await pa.route(/rest\/v1\/items/,r=>r.request().method()==="PATCH"?r.abort():r.continue());await pa.leva("Gelato","Viagem");await pa.getByText("Não consegui salvar").waitFor();await pa.quer("VMDGCAFHIJKLE");await pa.unroute(/rest\/v1\/items/);A.equal(await pai("G"),null);
    const v2=uuid();ok(await ana.from("items").insert({id:v2,listinha_id:l,title:"Zoo",is_list:true}));await pa.evaluate(()=>loadAll());await pa.quer("ZVMDGCAFHIJKLE");await pa.leva("Zoo","Viagem");await pa.quer("VZMDGCAFHIJKLE");A.equal(ok(await adm.from("items").select("parent_id").eq("id",v2))[0].parent_id,null);
  });
  await passo("quem não é da listinha não muda nada",async()=>{
    const antes=await banco();await eva.rpc("order_items",{p_ids:[ids.L,ids.K]});A.equal(await banco(),antes);A.ok((await cli(PUB).rpc("order_items",{p_ids:[ids.L]})).error);A.deepEqual(erros,[]);
  });
});
