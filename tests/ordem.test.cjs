// Ordem das fotos, capa igual ao destaque e capas sem faixa, em celular com toque de verdade.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3008,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase();const u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;c.email=email;return c}
const CORES=["#e2655d","#3f7a6b","#f3a35c","#29335c","#4b8a5a","#9c5a78","#2f6f9f","#7a5230"];
async function pinta(nav){const p=await nav.newPage({viewport:{width:600,height:800}}),dir=fs.mkdtempSync(path.join(os.tmpdir(),"ordem-")),out=[];
  for(const [i,c] of CORES.entries()){await p.setContent(`<body style="margin:0;background:${c};display:grid;place-items:center;height:100vh;font:700 300px sans-serif;color:#fff">${i+1}`);const f=path.join(dir,i+".jpg");await p.screenshot({path:f,type:"jpeg"});out.push(f)}
  await p.close();return out}
test("ordem das fotos e capa",{timeout:150000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const fotos=await pinta(nav),[ana,rui]=await Promise.all(["Ana","Rui"].map(conta));
  const l=ok(await ana.rpc("create_listinha",{p_name:"Nossa turma",p_color:"sun"})),k=ok(await ana.rpc("create_invite_link",{p_listinha:l,p_full_history:true}))[0].token;ok(await rui.rpc("accept_invite_link",{p_token:k}));
  const guarda=async(c,title,date,quais,capa)=>{const m=uuid(),ps=[];ok(await c.from("memories").insert({id:m,listinha_id:l,title,date}));
    for(const [s,q] of quais.entries()){const p=`${l}/${uuid()}.jpg`;ok(await c.storage.from("media").upload(p,fs.readFileSync(fotos[q]),{contentType:"image/jpeg"}));ps.push(p);ok(await c.from("media").insert({memory_id:m,kind:"photo",path:p,thumb_path:null,sort:s}))}
    if(capa!=null)ok(await c.from("memories").update({cover:{p:ps[capa],x:30,y:20,z:1.5}}).eq("id",m));return {m,ps}};
  const v=await guarda(ana,"Viagem","2026-05-02",[0,1,2,3,4,5,6,7],3);
  ok(await ana.from("memory_comments").insert({memory_id:v.m,text:"Que dia bom."}));
  await guarda(ana,"Praia","2026-05-01",[1]);
  ok(await ana.from("memories").insert({listinha_id:l,title:"Um título bem comprido que ocupa várias linhas do cartão da memória",date:"2026-04-30"}));
  await guarda(ana,"Bolo","2026-04-29",[4]);
  const abrir=async(c,ap="iPhone 13")=>{const x=await nav.newContext({...devices[ap],locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|komoot/,r=>r.abort());const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    await p.goto(SITE);await p.fill("#em",c.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").click();await p.locator("#btnBusca").waitFor();await p.click('[data-tab="mem"]');await p.locator(".card").first().waitFor();await p.waitForTimeout(900);return p};
  const shot=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.waitForFunction(()=>!document.querySelector(".toast"));await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const pa=await abrir(ana);let parou=false;
  const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(erros.length)console.log(erros.join("\n"));if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await pa.screenshot({path:`${FOTOS}/erro.png`}).catch(()=>{})}throw e}});

  await passo("capa encosta no topo do cartão, mesmo ao lado de uma memória com comentário",async()=>{
    const vao=await pa.locator(".card").evaluateAll(cs=>cs.map(c=>c.querySelector(".cover").getBoundingClientRect().top-c.getBoundingClientRect().top-c.clientTop));
    if(process.env.DIAG)console.log(JSON.stringify(await pa.locator(".card").evaluateAll(cs=>cs.map(c=>[c.innerText.slice(0,12),c.getBoundingClientRect().height,c.querySelector(".cover").getBoundingClientRect().top-c.getBoundingClientRect().top,getComputedStyle(c).display]))));await shot(pa,"01-memorias");A.ok(vao.every(x=>Math.abs(x)<1),"faixa acima da capa (px): "+vao.map(x=>x.toFixed(1)).join(", "));
  });
  const srcs=(p,q)=>p.locator(q).evaluateAll(is=>is.map(i=>i.src)),banco=async()=>{const m=ok(await ana.from("memories").select("cover,media(path,sort)").eq("id",v.m).single());return {cover:m.cover,ps:m.media.sort((a,b)=>a.sort-b.sort).map(x=>v.ps.indexOf(x.path)+1)}};
  const telaOrdem=p=>p.locator("#od>button").evaluateAll(bs=>bs.sort((a,b)=>a.style.order-b.style.order).map(b=>+b.dataset.o));
  // Dedo de verdade, pelo protocolo do navegador. segura = ms parado antes de mover.
  const arrasta=async(p,de,para,segura=260)=>{const s=await p.context().newCDPSession(p),c=async i=>{const b=await p.locator(`#od [data-o="${i}"]`).boundingBox();return [b.x+b.width/2,b.y+b.height/2]},[x0,y0]=await c(de),[x1,y1]=await c(para),t=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
    await t("touchStart",x0,y0);await p.waitForTimeout(segura);for(let i=1;i<=10;i++){await t("touchMove",x0+(x1-x0)*i/10,y0+(y1-y0)*i/10);await p.waitForTimeout(16)}if(p.durante){await p.waitForTimeout(300);await p.durante();p.durante=null}await t("touchEnd");await p.waitForTimeout(350)};
  await passo("a foto da capa é a que aparece em destaque, com o mesmo enquadramento",async()=>{
    const cart=pa.locator(".card",{hasText:"Viagem"}).locator(".cover img"),st=await cart.getAttribute("style");
    await cart.click();await pa.locator(".gal").waitFor();await pa.waitForTimeout(800);const um=pa.locator(".gal img").first();
    A.ok((await um.getAttribute("src")).length&&await um.getAttribute("style")===st);A.match(st,/scale\(1.5\)/);await shot(pa,"02-destaque");
    A.equal(await pa.locator(".gal img").count(),8);
  });
  await passo("na própria memória: segurar arrasta, guarda, não curte e não abre",async()=>{
    const s=await pa.context().newCDPSession(pa),t=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]}),ft=i=>pa.locator(".gal .ft").nth(i),
      meio=async i=>{const b=await ft(i).boundingBox();return [b.x+b.width/2,b.y+b.height/2]},
      leva=async(de,para,espera=420,foto)=>{const [x0,y0]=await meio(de),[x1,y1]=await meio(para);await t("touchStart",x0,y0);await pa.waitForTimeout(espera);for(let i=1;i<=12;i++){await t("touchMove",x0+(x1-x0)*i/12,y0+(y1-y0)*i/12);await pa.waitForTimeout(16)}await pa.waitForTimeout(350);if(foto)await shot(pa,foto);await t("touchEnd")},
      ate=async q=>{for(let i=0;i<40&&(await banco()).ps.join()!==q;i++)await pa.waitForTimeout(100);A.equal((await banco()).ps.join(),q);await pa.waitForFunction(()=>!document.querySelector(".gal.mexendo"))},topo=()=>pa.locator(".pg").last().evaluate(e=>e.scrollTop=0);
    const quieto=async()=>{await pa.waitForTimeout(500);A.equal(await pa.locator(".viewer,.balao").count(),0);A.equal(ok(await adm.from("likes").select("id").eq("memory_id",v.m)).length,0)};
    const z=(await banco()).cover.z;
    await leva(3,5,420,"02b-arrastando-na-memoria");await quieto();await ate("4,1,2,5,6,3,7,8");A.equal((await banco()).cover.z,z);
    // A pequena vira a grande, e a grande vira pequena
    await topo();await leva(1,0,420,"02c-virando-capa");await quieto();await ate("1,4,2,5,6,3,7,8");A.equal((await banco()).cover.p,v.ps[0]);const c=await ft(0).boundingBox();A.ok(c.width>300);await shot(pa,"02d-capa-nova");
    // O toque depois de arrastar abre a foto certa
    await topo();await pa.touchscreen.tap(...await meio(1));await pa.locator(".viewer #vc",{hasText:"2 de 8"}).waitFor();await pa.keyboard.press("Escape");await pa.waitForTimeout(500);
    // Passar o dedo sem segurar rola a página e não muda nada
    const [x,y]=await meio(4);await t("touchStart",x,y);for(let i=1;i<=10;i++){await t("touchMove",x,y-i*20);await pa.waitForTimeout(16)}await t("touchEnd");await pa.waitForTimeout(600);A.ok(await pa.locator(".pg").last().evaluate(e=>e.scrollTop)>50);A.equal((await banco()).ps.join(),"1,4,2,5,6,3,7,8");await quieto();
    // Sem internet, avisa e a foto volta para o lugar
    await topo();await pa.route(/rest\/v1\/(media|memories)/,r=>r.request().method()==="PATCH"?r.abort():r.continue());await leva(1,2);await pa.getByText("A ordem não foi guardada").waitFor();await pa.waitForFunction(()=>!document.querySelector(".gal.mexendo"));
    A.deepEqual(await pa.locator(".gal .ft").evaluateAll(f=>f.map(x=>+x.style.order||0).every((o,i)=>!o||o===i)),true);await pa.unroute(/rest\/v1\/(media|memories)/);await quieto();
    // Mouse: clicar abre, arrastar muda
    await pa.waitForFunction(()=>!document.querySelector(".toast"));await topo();let a=await meio(2),b=await meio(1);await pa.mouse.move(...a);await pa.mouse.down();await pa.mouse.move(...b,{steps:8});await pa.mouse.up();await quieto();await ate("1,2,4,5,6,3,7,8");
    // Volta ao começo para os próximos passos
    ok(await ana.from("memories").update({cover:{p:v.ps[3],x:30,y:20,z:1.5}}).eq("id",v.m));for(let i=0;i<8;i++)ok(await ana.from("media").update({sort:i}).eq("path",v.ps[i]));await pa.evaluate(()=>loadAll());await pa.waitForTimeout(700);await topo();
  });
  await passo("arrastar com o dedo muda a ordem, guarda e não mexe na capa",async()=>{
    await pa.click("#or");await pa.locator("#od").waitFor();await pa.waitForTimeout(500);A.deepEqual(await telaOrdem(pa),[0,1,2,3,4,5,6,7]);
    pa.durante=()=>shot(pa,"03-arrastando");await arrasta(pa,6,1);A.deepEqual(await telaOrdem(pa),[0,6,1,2,3,4,5,7]);
    await A.doesNotReject(async()=>{for(let i=0;i<30;i++){if((await banco()).ps.join()==="4,7,1,2,3,5,6,8")return;await pa.waitForTimeout(100)}throw Error(JSON.stringify(await banco()))});
    A.equal((await banco()).cover.z,1.5,"enquadramento mantido");
  });
  await passo("soltar em primeiro lugar troca a capa, e a outra pessoa vê igual",async()=>{
    await arrasta(pa,5,0,0);// de lado e na hora não vale na vertical: sem segurar, a página é que rola
    A.deepEqual(await telaOrdem(pa),[0,6,1,2,3,4,5,7]);
    await arrasta(pa,1,0);A.deepEqual(await telaOrdem(pa),[1,0,6,2,3,4,5,7]);await shot(pa,"04-ordem-nova");
    for(let i=0;i<30&&(await banco()).ps[0]!==1;i++)await pa.waitForTimeout(100);const d=await banco();A.equal(d.ps[0],1);A.equal(d.cover.p,v.ps[0]);
    await pa.click("#ok");await pa.waitForTimeout(700);await shot(pa,"05-memoria-depois");const minha=await srcs(pa,".gal img");A.equal(minha.length,8);
    const pr=await abrir(rui,"Pixel 7");await pr.locator(".card",{hasText:"Viagem"}).click();await pr.locator(".gal").waitFor();await pr.click("#or");await pr.locator("#od").waitFor();
    // Lucas também pode mudar, mesmo com fotos de outra pessoa.
    await pr.waitForTimeout(500);await arrasta(pr,2,1);for(let i=0;i<30&&(await banco()).ps[1]!==7;i++)await pr.waitForTimeout(100);A.equal((await banco()).ps[1],7);
  });
  await passo("teclado muda, e sem internet avisa sem perder nada",async()=>{
    await pa.evaluate(()=>loadAll());await pa.waitForTimeout(500);await pa.click("#or");await pa.locator("#od").waitFor();await pa.locator('#od [data-o="0"]').press("ArrowRight");A.match(await pa.locator("#ds").innerText(),/2 de 8/);
    for(let i=0;i<30&&(await banco()).ps[0]!==7;i++)await pa.waitForTimeout(100);const antes=await banco();A.equal(antes.ps[0],7);
    await pa.route(/rest\/v1\/(media|memories)/,r=>r.request().method()==="PATCH"?r.abort():r.continue());await pa.locator('#od [data-o="7"]').press("ArrowLeft");await pa.getByText("A ordem não foi guardada").waitFor();A.deepEqual((await banco()).ps,antes.ps);
    A.deepEqual(erros,[]);
  });
});
