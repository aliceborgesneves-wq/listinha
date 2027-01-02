// O enquadramento escolhido em "Mudar capa" vale em todas as telas: onde a capa aparece grande, mostra exatamente o mesmo pedaço da foto.
// Com FOTOS=pasta guarda as telas; com FOTO=arquivo usa outra foto em pé.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3053,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste",cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("enquadramento das capas",{timeout:120000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`enq-${id}@exemplo.test`,u=ok(await cli(SECRET).auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"enq"+id}));
  // Duas pessoas em pé, com a cabeça perto do alto do enquadramento, como na foto que cortava.
  const pinta=async(w,h,corpo)=>{const p=await nav.newPage({viewport:{width:w,height:h}});await p.setContent(`<body style="margin:0;height:100vh;background:linear-gradient(#9bc,#786)">${corpo}`);const b=await p.screenshot({type:"jpeg"});await p.close();return b};
  const gente=x=>`<i style="position:absolute;left:${x}px;top:190px;width:70px;height:70px;border-radius:50%;background:#fc9"></i><i style="position:absolute;left:${x-15}px;top:262px;width:100px;height:330px;border-radius:30px;background:#223"></i>`;
  const pe=process.env.FOTO?fs.readFileSync(process.env.FOTO):await pinta(600,900,gente(170)+gente(360)),deitada=await pinta(1200,600,gente(150));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"rosa"})),col=uuid(),m1=uuid(),m2=uuid(),sobe=async b=>{const p=`${l}/${uuid()}.jpg`;ok(await c.storage.from("media").upload(p,b,{contentType:"image/jpeg"}));return p};
  ok(await c.from("collections").insert({id:col,listinha_id:l,title:"Viagem"}));
  for(const [m,title,date,b,corte] of [[m1,"Corrida","2026-08-29",pe,{x:50,y:38,z:1}],[m2,"Mirante","2026-08-30",deitada,{x:5,y:50,z:1.2}]]){
    const p=await sobe(b),f=uuid();ok(await c.from("memories").insert({id:m,listinha_id:l,title,date,collection_id:col}));ok(await c.from("media").insert({id:f,memory_id:m,kind:"photo",path:p,thumb_path:p,sort:0}));ok(await c.from("memories").update({cover:{p,...corte}}).eq("id",m).select("id"))}
  // Que pedaço da foto aparece: [esquerda, alto, direita, baixo], de 0 a 1.
  const pedaco=e=>e.evaluate(i=>{const a=i.naturalWidth/i.naturalHeight,W=i.offsetWidth,H=i.offsetHeight,s=getComputedStyle(i),[x,y]=s.objectPosition.split(" ").map(v=>parseFloat(v)/100),z=s.transform==="none"?1:+s.transform.match(/\(([\d.]+)/)[1],b=W/H,w=Math.min(1,b/a),h=Math.min(1,a/b),l=x*(1-w/z),t=y*(1-h/z);return [l,t,l+w/z,t+h/z]});
  const igual=(a,b,onde)=>a.forEach((v,i)=>A.ok(Math.abs(v-b[i])<.012,`${onde}: ${a.map(n=>n.toFixed(3))} devia ser ${b.map(n=>n.toFixed(3))}`));
  for(const [ap,conf] of [["celular",devices["iPhone 13"]],["ipad",{viewport:{width:1180,height:820}}]]){
    const x=await nav.newContext({...conf,locale:"pt-BR",serviceWorkers:"block"}),p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));await p.route(/fonts\.g|openstreetmap|openfreemap/,r=>r.abort());
    const shot=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,`${ap}-${n}.png`)})}},carrega=async q=>{await q.waitFor();await q.evaluate(i=>i.complete&&i.naturalWidth?0:new Promise(r=>i.onload=r));return q};
    await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").waitFor();await p.evaluate(i=>irPara(i),l);await p.waitForFunction(()=>S.g&&S.ready);await p.waitForTimeout(700);await p.click('.tb[data-tab="mem"]');
    const g=p.locator(".gcard"),folha=m=>g.locator(`[data-de="${m}"] img`);await carrega(folha(m1));await carrega(folha(m2));await p.waitForTimeout(1200);
    // O que foi escolhido, na caixa 4:3 de "Mudar capa".
    await p.evaluate(m=>openCrop(S.mems.find(x=>x.id===m)),m1);const quer=await pedaco(await carrega(p.locator("#cr img")));await p.click("#bk");await p.waitForTimeout(600);
    await p.evaluate(m=>openCrop(S.mems.find(x=>x.id===m)),m2);const quer2=await pedaco(await carrega(p.locator("#cr img")));await p.click("#bk");await p.waitForTimeout(600);
    igual(await pedaco(g.locator(".gs.vez img").first()),quer,"capa da memória maior");igual(await pedaco(folha(m1)),quer,"folha 1");igual(await pedaco(folha(m2)),quer2,"folha 2");await shot("memorias");
    // Nas miniaturas quadradas cabe o enquadramento inteiro na altura, e o meio dele continua à vista.
    const cabe=(a,b,onde)=>{const mx=(b[0]+b[2])/2;A.ok(a[1]<=b[1]+.01&&a[3]>=b[3]-.01&&a[0]<mx&&a[2]>mx,`${onde}: ${a} não mostra ${b}`)};
    const mi=g.locator(".minis img");cabe(await pedaco(mi.nth(0)),quer,"miniatura 1");cabe(await pedaco(mi.nth(1)),quer2,"miniatura 2");
    await g.locator(".ct").click();igual(await pedaco(await carrega(p.locator(".capona img"))),quer,"página da memória maior");await p.waitForTimeout(700);await shot("maior");
    await p.locator(".menor",{hasText:"Corrida"}).click();igual(await pedaco(await carrega(p.locator(".gal .um img").first())),quer,"memória aberta");await p.waitForTimeout(800);await p.keyboard.press("Escape");await p.waitForTimeout(800);await p.keyboard.press("Escape");await p.waitForTimeout(800);
    await p.click('.tb[data-tab="retro"]');const d=p.locator(".dcard",{hasText:"Primeira do ano"}).locator("img");await carrega(d);(ap==="celular"?cabe:igual)(await pedaco(d),quer,"destaque da Retrô");await p.waitForTimeout(900);await d.scrollIntoViewIfNeeded();await p.waitForTimeout(900);await shot("retro");
    // Na retrospectiva a foto cobre a tela inteira, e o meio do que foi escolhido fica no meio dela.
    if(ap==="celular"){await p.locator("#play").click();await p.locator(".cpa h2").waitFor();for(const n of ["Corrida","Mirante"]){await p.locator(".tapr").click();await p.locator(".st .cap h2",{hasText:n}).waitFor()}await p.waitForTimeout(900);const fo=p.locator(".st .qd img").last();A.deepEqual(await fo.evaluate(i=>[i.offsetWidth,i.offsetHeight]),await p.evaluate(()=>[innerWidth,innerHeight]),"a foto da retrospectiva não cobre a tela");const s=await pedaco(fo);A.ok(Math.abs((s[0]+s[2])/2-(quer2[0]+quer2[2])/2)<.012,`retrospectiva: ${s} não tem o meio de ${quer2}`);await shot("retrospectiva");await p.locator(".sx").click();await p.waitForTimeout(700);
      // Arrastar até a beirada fica na beirada, também depois de salvar.
      await p.evaluate(m=>openCrop(S.mems.find(x=>x.id===m)),m1);const q=await (await carrega(p.locator("#cr img"))).boundingBox();await p.mouse.move(q.x+100,q.y+20);await p.mouse.down();await p.mouse.move(q.x+100,q.y+230,{steps:5});await p.mouse.up();
      A.ok((await pedaco(p.locator("#cr img")))[1]<.01,"a beirada pulou para o meio");await p.click("#sv");await p.getByText("Capa atualizada.").waitFor();await p.click(`.tb[data-tab="mem"]`);const b=await pedaco(await carrega(folha(m1)));A.ok(b[1]<.01,"salva: "+b);ok(await c.from("memories").update({cover:{...ok(await c.from("memories").select("cover").eq("id",m1))[0].cover,x:50,y:38,z:1}}).eq("id",m1).select("id"))}
    await x.close()}
  A.deepEqual(erros,[]);
});
