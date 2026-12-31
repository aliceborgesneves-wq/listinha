// Link do WhatsApp: cria no app, abre sem conta, só o que foi escolhido, e para de abrir quando deve.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),http=require("node:http"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3007,RAIZ=`http://127.0.0.1:${PORTA}`,FOTOS=process.env.FOTOS,DIR=process.env.IMAGENS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase(),u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;c.email=email;return c}
test("link da memória",{timeout:120000},async t=>{
  const {responde}=await import("../supabase/functions/memoria/index.ts"),worker=(await import("../cloudflare/worker.js")).default;
  const abre=(c,so)=>responde(new Request(`http://f/?c=${c}${so?"&so="+so:""}`),{url:URL_,chave:SECRET});
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];
  // Faz o papel da função e do Worker, que na internet moram em outros endereços.
  const manda=async(r,f)=>{r.writeHead(f.status,Object.fromEntries(f.headers));r.end(Buffer.from(await f.arrayBuffer()))};
  const fn=http.createServer(async(q,r)=>manda(r,await responde(new Request("http://f"+q.url),{url:URL_,chave:SECRET}))).listen(3008),wk=http.createServer(async(q,r)=>manda(r,await worker.fetch(new Request("http://127.0.0.1:3009"+q.url),{FUNCAO:"http://127.0.0.1:3008/",PAGINA:RAIZ+"/m/"}))).listen(3009);
  t.after(async()=>{await nav.close();for(const s of [srv,fn,wk]){s.closeAllConnections();s.close()}});
  const [nina,teo,fora]=await Promise.all(["Nina","Téo","Fora"].map((n,i)=>conta(["Nina","Teo","Fora"][i])));
  const l=ok(await nina.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"sun"})),k=ok(await nina.rpc("create_invite_link",{p_listinha:l,p_full_history:true}))[0].token;ok(await teo.rpc("accept_invite_link",{p_token:k}));
  const p0=await nav.newPage();await p0.setViewportSize({width:600,height:700});const imgs=[];
  for(let i=0;i<5;i++){if(DIR){imgs.push(fs.readFileSync(`${DIR}/${i+1}.jpg`));continue}await p0.setContent(`<body style="margin:0;height:700px;background:linear-gradient(hsl(${i*70} 70% 75%),hsl(${i*70+40} 60% 45%))">`);imgs.push(await p0.screenshot({type:"jpeg"}))}await p0.close();
  const mem=async(titulo,n)=>{const m=uuid(),fs_=[];ok(await nina.from("memories").insert({id:m,listinha_id:l,title:titulo,date:"2026-12-12",place_name:"Praça das Flores"}));for(let i=0;i<n;i++){const f={id:uuid(),memory_id:m,kind:"photo",path:`${l}/${uuid()}.jpg`,sort:i};ok(await nina.storage.from("media").upload(f.path,imgs[i],{contentType:"image/jpeg"}));ok(await nina.from("media").insert(f));fs_.push(f)}return {m,f:fs_}};
  const {m,f}=await mem("Nossa noite no food truck",5),outra=await mem("Segredo",1);ok(await teo.from("memory_comments").insert({memory_id:m,text:"comentário privado"}));
  const x=await nav.newContext({...devices["iPhone 13"],locale:"pt-BR",serviceWorkers:"block",reducedMotion:"reduce"});
  const rede=c=>c.route(/fonts\.g|openstreetmap|openfreemap|functions\/v1\/memoria/,async r=>{const u=r.request().url();if(u.includes("/memoria")){const q=await responde(new Request(u),{url:URL_,chave:SECRET});return r.fulfill({status:q.status,headers:Object.fromEntries(q.headers),body:Buffer.from(await q.arrayBuffer())})}return process.env.FONTE?r.continue():r.abort()});
  await rede(x);const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
  const shot=async(q,n)=>{A.ok(await q.evaluate(()=>[document.documentElement,...document.querySelectorAll(".pg,.sheet,.ver")].every(e=>e.scrollWidth<=e.clientWidth+1)),"larga demais: "+n);if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await q.waitForTimeout(500);await q.screenshot({path:`${FOTOS}/${n}.png`})}};
  let u;
  await t.test("no app: escolhe a capa, tira uma foto e recebe a mensagem pronta",async()=>{
    await p.goto(RAIZ+"/grupos/");await p.fill("#em",nina.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").click();await p.click('[data-tab="mem"]');await p.locator("[data-mem]",{hasText:"food truck"}).click();
    await p.locator(".full #ct").click();A.equal(await p.locator("#lk").isVisible(),false);await p.locator('[data-seg="fo"] button',{hasText:"WhatsApp"}).click();await p.locator("#cv[data-pronto=whats]").waitFor();await p.locator("#cs [data-k='2']").click();
    A.equal(await p.inputValue("#mz"),"Olha que legal essa memória que a gente guardou: “Nossa noite no food truck”. Confere aqui:");await p.fill("#tt","Noite do food truck");A.match(await p.inputValue("#mz"),/“Noite do food truck”/);
    await p.locator("#fl [data-l='4']").click();await shot(p,"1-preparar");await p.locator("#gl").scrollIntoViewIfNeeded();await shot(p,"2-mensagem");await p.click("#gl");await p.locator("#az").waitFor();await shot(p,"3-pronto");
    const h=new URL(await p.getAttribute("#az","href"));A.equal(h.origin+h.pathname,"https://wa.me/");const z=h.searchParams.get("text");A.match(z,/^Olha que legal .*“Noite do food truck”\. Confere aqui: http/);u=z.split(" ").at(-1);
  });
  const code=new URL(u).searchParams.get("c");
  await t.test("sem conta: abre as fotos escolhidas e mais nada",async()=>{
    const y=await nav.newContext({...devices["iPhone 13"],reducedMotion:"reduce"});await rede(y);const q=await y.newPage();q.on("pageerror",e=>erros.push(e.stack));await q.goto(u);await q.locator(".ver h2").waitFor();
    A.equal(await q.locator(".ver h2").innerText(),"Noite do food truck");A.equal(await q.locator(".ver .de").innerText(),"Nina mandou esta memória");A.equal(await q.locator(".ver .dt").innerText(),"12 de dezembro de 2026");A.equal(await q.locator(".ver [data-i]").count(),4);
    A.ok(await q.evaluate(async()=>{const l=[...document.querySelectorAll(".ver img")];await Promise.all(l.map(i=>i.decode()));return l.every(i=>i.naturalWidth)}));const tx=await q.locator("body").innerText();for(const s of ["comentário privado","Praça","Segredo"])A.ok(!tx.includes(s));A.equal(await q.locator("input,textarea,form").count(),0);
    await shot(q,"4-quem-recebe");await q.locator(".mos [data-i='1']").click();await q.locator(".vgr .p").click();await q.waitForTimeout(500);A.equal(await q.locator(".vgr .n").innerText(),"3 de 4");await shot(q,"5-foto-aberta");await y.close();
  });
  await t.test("o cartão do WhatsApp leva a capa, o título e a página",async()=>{
    const r=await fetch(`http://127.0.0.1:3009/m/${code}`),h=await r.text();A.equal(r.status,200);A.match(h,/og:title" content="Noite do food truck"/);A.match(h,/og:description" content="4 fotos, 12 de dezembro de 2026"/);A.match(h,/og:image" content="http:\/\/127\.0\.0\.1:3009\/m\/[0-9a-f]{24}\/capa\.jpg"/);A.equal(h.match(/og:title/g).length,1);
    const c=await fetch(`http://127.0.0.1:3009/m/${code}/capa.jpg`),b=Buffer.from(await c.arrayBuffer());A.equal(c.headers.get("content-type"),"image/jpeg");A.ok(b.length>5000&&b.length<600000,"capa com "+b.length);if(FOTOS)fs.writeFileSync(FOTOS+"/capa.jpg",b);
    const y=await nav.newContext();await rede(y);const q=await y.newPage();await q.goto(`http://127.0.0.1:3009/m/${code}`);await q.locator(".ver h2").waitFor();A.equal(await q.locator(".ver [data-i]").count(),4);await y.close();
    A.equal((await fetch("http://127.0.0.1:3009/m/"+"0".repeat(24))).status,404);A.equal((await fetch("http://127.0.0.1:3009/outra")).status,404);
  });
  await t.test("ninguém fura: tabela, arquivos e função",async()=>{
    const an=cli(PUB),lk=ok(await nina.from("memory_links").select("*"))[0];
    for(const c of [an,fora]){const r=await c.from("memory_links").select("*");A.ok(r.error||!r.data.length);A.ok((await c.rpc("open_memory_link",{p_code:code})).error);A.ok((await c.storage.from("links").download(lk.id+".jpg")).error);A.equal(((await c.storage.from("links").list()).data||[]).length,0);A.ok((await c.storage.from("media").createSignedUrl(f[0].path,60)).error)}
    A.ok((await nina.rpc("open_memory_link",{p_code:code})).error);
    const novo=(c,o)=>c.from("memory_links").insert({memory_id:m,title:"x",photos:[f[0].id],...o});
    A.ok((await novo(fora,{})).error,"de fora cria link");A.ok((await novo(nina,{photos:[outra.f[0].id]})).error,"foto de outra memória");A.ok((await novo(nina,{photos:[]})).error);A.ok((await novo(teo,{created_by:nina.uid})).error,"assina por outra pessoa");A.ok((await novo(nina,{code:"0".repeat(24)})).error,"escolhe o código");A.ok((await nina.from("memory_links").update({photos:[f[4].id]}).eq("id",lk.id)).error);
    A.ok((await teo.storage.from("links").upload(uuid()+".jpg",imgs[0],{contentType:"image/jpeg"})).error);A.equal(ok(await teo.from("memory_links").delete().eq("id",lk.id).select()).length,0,"membro desliga link alheio");
    for(const c of ["","'","../x",code+"0"])A.equal((await abre(encodeURIComponent(c))).status,404);
  });
  await t.test("foto apagada sai, foto nova não entra, e quem sai da listinha leva o link junto",async()=>{
    const n={id:uuid(),memory_id:m,kind:"photo",path:`${l}/${uuid()}.jpg`,sort:9};ok(await nina.storage.from("media").upload(n.path,imgs[0],{contentType:"image/jpeg"}));ok(await nina.from("media").insert(n));A.equal((await (await abre(code)).json()).fotos.length,4);
    ok(await nina.from("media").delete().eq("id",f[1].id));A.equal((await (await abre(code)).json()).fotos.length,3);
    const kt=ok(await teo.from("memory_links").insert({memory_id:m,title:"do Téo",photos:[f[0].id]}).select().single());A.equal((await abre(kt.code)).status,200);ok(await teo.rpc("leave_listinha",{p_listinha:l}));A.equal((await abre(kt.code)).status,404);
  });
  await t.test("desligar no app fecha a página e apaga a capa",async()=>{
    await p.locator(".ov .x").last().click();await p.locator(".full #ct").click();await p.locator('[data-seg="fo"] button',{hasText:"WhatsApp"}).click();const li=p.locator("#la li",{hasText:"Você"});await li.waitFor();A.equal(await p.locator("#la li").count(),1,"link de quem saiu não aparece");await li.scrollIntoViewIfNeeded();await shot(p,"6-links-abertos");await li.getByRole("button",{name:"Desligar"}).click();await li.locator(".danger").click();await p.getByText("Link desligado.").waitFor();
    A.equal((await abre(code)).status,404);A.equal((await abre(code,"capa")).status,404);const y=await nav.newPage();await rede(y.context());await y.goto(u);await y.getByText("não está mais aberto").waitFor();await y.setViewportSize({width:390,height:760});await shot(y,"7-desligado");
  });
  A.deepEqual(erros,[]);
});
