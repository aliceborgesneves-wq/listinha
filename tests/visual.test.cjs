// O visual com os movimentos ligados: abrir e fechar o caderninho, barra, balões, risco, ordem, capa e mapa.
// Com FOTOS=pasta guarda as telas; com TELA=390x844 muda o tamanho; com CENAS=pasta usa as fotos .jpg dela.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3002),SITE=`http://127.0.0.1:${PORTA}/${process.env.PASTA||"grupos"}/`,FOTOS=process.env.FOTOS,[W,H]=(process.env.TELA||"390x844").split("x").map(Number),toque=W<700;
const id=Date.now().toString(36)+PORTA,cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase(),u=ok(await adm.auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"."+id).toLowerCase().slice(0,20)}));c.uid=u.id;c.email=email;return c}
test("visual e movimentos",{timeout:100000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  let fotos=[fs.readFileSync(path.join(__dirname,"..","icons","icon-512.png"))];if(process.env.CENAS)fotos=fs.readdirSync(process.env.CENAS).filter(f=>f.endsWith(".jpg")).sort().slice(0,8).map(f=>fs.readFileSync(path.join(process.env.CENAS,f)));
  const [nina,teo]=await Promise.all(["Nina","Teo"].map(conta));
  const cria=async(n,c,d)=>ok(await nina.rpc("create_listinha",{p_name:n,p_color:c,p_description:d||null}));
  const casal=await cria("Nina e Téo","sun"),fam=await cria("Família","mint"),via=await cria("Viagem para o sul com as meninas","sky");
  const k=ok(await nina.rpc("create_invite_link",{p_listinha:casal,p_full_history:true}))[0].token;ok(await teo.rpc("accept_invite_link",{p_token:k}));
  const sobe=async(l,i)=>{const p=`${l}/${crypto.randomUUID()}.jpg`;ok(await nina.storage.from("media").upload(p,fotos[i%fotos.length],{contentType:"image/jpeg"}));return p};
  for(const [l,i] of [[casal,0],[fam,1]])ok(await nina.from("listinhas").update({cover_path:await sobe(l,i),cover_crop:{x:50,y:45,z:1}}).eq("id",l).select("id"));
  const cats=ok(await nina.from("categories").select("id,name").eq("listinha_id",casal).order("sort")),c=i=>cats[i%cats.length].id;
  ok(await nina.from("items").insert(["Andar de pedalinho no parque","Fazer pizza em casa com massa de fermentação bem longa","Ver o pôr do sol na serra","Aprender a surfar","Maratona de filmes de terror","Feira de antiguidades","Show na praça","Trilha da cachoeira","Noite de fondue"].map((title,i)=>({listinha_id:casal,title,category_id:c(i),cost:i%4,duration:["horas","tarde","dia"][i%3],lat:i<3?-23.56-i*.01:null,lng:i<3?-46.65-i*.012:null,place_name:i<3?"Lugar "+(i+1):null}))));
  const mems=ok(await nina.from("memories").insert([["Piquenique de domingo","2026-10-04",-23.587,-46.657],["Sorvete depois da chuva","2026-10-18",-23.556,-46.662],["Primeira vez no kart","2026-11-07",-23.55,-46.633],["Bolo que quase deu certo","2026-11-21"],["Café na padaria nova","2026-12-05",-23.567,-46.69]].map(([title,date,lat=null,lng=null],i)=>({listinha_id:casal,title,date,lat,lng,place_name:lat?"Rua das Flores":null,category_id:c(i)}))).select("id"));
  for(const [i,m] of mems.entries()){const p=await sobe(casal,i+2);ok(await nina.from("media").insert({memory_id:m.id,kind:"photo",path:p,thumb_path:p,sort:0}))}
  ok(await nina.from("memory_notes").insert({memory_id:mems[0].id,text:"Esquecemos a toalha e deu tudo certo."}));
  const x=await nav.newContext({viewport:{width:W,height:H},hasTouch:toque,isMobile:toque,deviceScaleFactor:FOTOS?2:1,locale:"pt-BR",serviceWorkers:"block"});
  await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>process.env.FONTE&&/fonts\.g/.test(r.request().url())?r.continue():r.abort());const p=await x.newPage();p.setDefaultTimeout(7000);p.on("pageerror",e=>erros.push(e.stack));
  const shot=async(n,ms=900)=>{await p.waitForTimeout(ms);A.equal(await p.evaluate(()=>[...document.querySelectorAll("#app,.livro")].reduce((n,e)=>n+e.scrollLeft+e.scrollTop,0)),0,"tela escorregou: "+n);A.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(".pg,.sheet,.corpo")].every(e=>e.scrollWidth<=e.clientWidth+1)),"tela larga demais: "+n);if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const b=n=>p.getByRole("button",{name:n,exact:true}),vazio=async()=>{await p.waitForFunction(()=>!document.querySelector(".indo,.vfoto,.saindo,.fechando"));A.equal(await p.evaluate(()=>{const v=[...document.querySelectorAll("[id]")].map(e=>e.id);return v.filter((i,k)=>v.indexOf(i)!==k).join()}),"","id repetido")};
  let parou=false;const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(FOTOS)await p.screenshot({path:`${FOTOS}/erro.png`}).catch(()=>{});throw e}});
  await passo("início: três caderninhos, nada cobre nada",async()=>{
    await p.goto(SITE);await shot("00-entrar",600);await p.fill("#em",nina.email);await p.fill("#pw","senha-de-teste");
    await b("Mostrar a senha").click();A.equal(await p.getAttribute("#pw","type"),"text");await shot("00-senha",100);await b("Ocultar a senha").click();A.equal(await p.getAttribute("#pw","type"),"password");await b("Entrar").click();await p.locator(".alb.meio",{hasText:"Nina e Téo"}).waitFor();await shot("01-inicio",2300);
    A.equal(await p.locator(".pe p").innerText(),"9 ideias, 5 memórias");
    A.ok(await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),c=r(".alb.meio .capa"),t=r(".alb.meio .ct"),h=r(".tit h1"),g=r(".pts");return Math.abs((c.left+c.right)/2-innerWidth/2)<3&&t.bottom<=c.bottom&&t.right<=c.right&&c.top>=h.bottom-4&&c.bottom<=g.top+4}),"capa cobre texto");
    // O caderno inteiro abre, com o mouse em qualquer ponto dele.
    const q=await p.locator(".alb.meio .capa").boundingBox(),fora=[];for(const fx of [.04,.3,.5,.7,.96])for(const fy of [.04,.35,.65,.8,.96]){const x=q.x+q.width*fx,y=q.y+q.height*fy;await p.mouse.move(x,y);await p.waitForTimeout(90);if(!await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest(".alb.meio .capa"),[x,y]))fora.push([fx,fy])}
    A.deepEqual(fora,[],"pontos do caderno que não abrem");
  });
  await passo("início: passando para o lado, cada caderninho para no meio, inteiro",async()=>{
    const n=await p.locator(".alb").count();A.equal(n,4);await p.locator(".pal").focus();
    for(const i of [1,2,3,0]){await p.keyboard.press(i?"ArrowRight":"Home");await shot("01-inicio-"+i,800);
      const v=await p.evaluate(()=>{const r=s=>document.querySelector(s).getBoundingClientRect(),c=r(".alb.meio .capa"),k=r(".palco");return {i:V_.perto,torto:Math.abs((c.left+c.right)/2-innerWidth/2),palco:[Math.round(k.left),Math.round(k.right)],W:innerWidth}});
      A.equal(v.i,i);A.ok(v.torto<3,`caderninho ${i+1} fora do meio: ${Math.round(v.torto)} px`);A.deepEqual(v.palco,[0,v.W],"caderninhos cortados");}
  });
  await passo("abrir, rolar e trocar de aba",async()=>{
    {const q=await p.locator(".alb.meio .capa").boundingBox();await p.mouse.click(q.x+q.width*.5,q.y+q.height*.9)}await shot("02-abrindo",260);await p.locator("#v-lista .it").nth(8).waitFor();await vazio();await shot("03-lista");A.equal(await p.evaluate(()=>getComputedStyle(document.querySelector("#v-hub")).opacity),"0");
    await p.evaluate(()=>document.querySelector("#v-lista").scrollTop=130);await shot("04-lista-rolada");
    // A lista passa por trás dos botões, e a última ideia ainda rola até ficar livre deles.
    await p.evaluate(()=>document.querySelector("#v-lista").scrollTop=1e5);await p.waitForTimeout(500);A.ok(await p.evaluate(()=>[...document.querySelectorAll("#v-lista .it")].pop().getBoundingClientRect().bottom<=document.querySelector("#fabs").getBoundingClientRect().top),"última ideia presa");
    // Botões e grifo na cor da listinha (esta é amarela; uma azul fica azul).
    const tons=()=>p.evaluate(()=>[".bola","#fSort",".mk1"].map(q=>getComputedStyle(document.querySelector(q)).backgroundColor).join());A.equal(new Set((await tons()).match(/rgb[^)]*\)/g)).size,1);
    await p.evaluate(()=>{S.g.color="sky";renderAll()});await p.waitForTimeout(350);A.equal(await tons(),Array(3).fill("rgb(169, 195, 245)").join());await p.evaluate(()=>document.querySelector("#v-lista").scrollTop=60);await shot("04-azul");await p.evaluate(()=>{S.g.color="sun";renderAll()});
    for(const [a,n] of [["mapa","05-mapa"],["mem","06-memorias"],["retro","07-retro"]]){await p.click(`[data-tab="${a}"]`);await p.waitForTimeout(150);await vazio();await shot(n,1700)}
    // Trocar depressa não deixa aba presa
    await p.evaluate(()=>{for(const a of ["mapa","lista","retro","mem","lista"])document.querySelector(`[data-tab="${a}"]`).click()});await vazio();A.equal(await p.locator(".corpo:not([hidden])").count(),1);await p.locator("#v-lista .it").first().waitFor();
  });
  await passo("botão de mais: ideia e memória",async()=>{
    await p.evaluate(()=>document.querySelector("#v-lista").scrollTop=0);await p.click("#btnMais");await shot("08-baloes");await p.keyboard.press("Escape");A.equal(await p.locator("#livro.aberto").count(),0);
    await p.click("#btnMais");await p.click("#fNewM");await p.locator("#ms").waitFor();if(FOTOS){await p.waitForTimeout(60);await p.screenshot({path:`${FOTOS}/08b-nascendo.png`})}await shot("09-nova-memoria");await b("Fechar").click();await vazio();
    await p.click('[data-tab="mapa"]');await vazio();await p.click("#btnMais");await p.click("#fNew");await p.click("#uma");await shot("10-nova-ideia");await p.fill("#ti","Jantar no telhado");await p.locator(".sheet #sv").click();
    await p.locator("#v-lista .it",{hasText:"Jantar no telhado"}).waitFor();await vazio();await shot("11-ideia-entrou",600);A.equal(await p.locator('[data-tab="lista"][aria-current]').count(),1);
  });
  await passo("riscar abre a memória; desistir desfaz",async()=>{
    const li=p.locator("#v-lista .it",{hasText:"surfar"});await li.locator(".ck").click();await shot("12-riscando",420);await p.locator("#ms").waitFor();A.equal(await p.inputValue("#mt"),"Aprender a surfar");await b("Fechar").click();await vazio();A.equal(await li.evaluate(e=>e.classList.contains("done")),false);
    await li.locator(".itb").click();await p.locator("#mv [data-h='3']").click();await shot("13-ideia");await b("Fechar").click();await p.click("#fSort");await b("Sortear").click();await p.locator("#bora").waitFor();await shot("14-sorteio");await b("Fechar").click();await vazio();
  });
  await passo("mapa: o cartão abre a memória e a volta encontra o mapa igual",async()=>{
    await p.click('[data-tab="mapa"]');await vazio();const c=p.locator("#v-mapa .mct").first(),onde=()=>p.locator("#v-mapa .pino").evaluateAll(es=>es.map(e=>e.style.transform).join());await p.locator("#v-mapa .pino").first().waitFor();await p.waitForTimeout(1800);await p.locator("#v-mapa .pino:not(.atr) .fr").first().click();await c.waitFor();await p.waitForTimeout(1800);const antes=await onde();await shot("15-mapa-lugar");
    await c.click();await p.locator(".mh h1").waitFor();await vazio();await p.locator("#bk").click();await vazio();await p.evaluate(()=>loadAll());await p.waitForTimeout(400);A.equal(await onde(),antes,"o mapa não se mexe quando os dados chegam de novo");
  });
  await passo("memória: a foto cresce, amplia e volta",async()=>{
    await p.click('[data-tab="mem"]');await vazio();await p.locator("#v-mem .card").first().click();await shot("16-foto-crescendo",230);await p.locator(".mh h1").waitFor();await vazio();await shot("17-memoria");await p.locator(".gal [data-v]").first().click();await shot("18-foto");
    await p.keyboard.press("Escape");await vazio();await p.keyboard.press("Escape");await vazio();A.equal(await p.locator(".full,.viewer").count(),0);
    await p.click('[data-tab="retro"]');await vazio();await p.locator("#play").click();await p.waitForTimeout(500);await p.locator(".tapr").click();await shot("19-retrospectiva",700);await p.keyboard.press("Escape");await vazio();
  });
  await passo("fechar, ordenar e trocar a capa por uma foto das memórias",async()=>{
    await p.click('[data-tab="mem"]');await vazio();await p.click("#btnVolta");await shot("20-fechando",200);await vazio();A.equal(await p.locator("#livro").isVisible(),false);await p.locator(".alb.meio",{hasText:"Nina e Téo"}).waitFor();
    await p.click("#btnOrdem");await p.getByRole("button",{name:/Trazer Viagem/}).click();await shot("21-ordem");const punho=p.getByRole("button",{name:/Mover Nina/});await punho.focus();await p.keyboard.press("ArrowDown");await p.locator(".sheet #sv").click();await p.getByText("Ordem guardada").waitFor();await vazio();
    const ordem=()=>p.locator("#v-hub [data-l] b").allTextContents();A.deepEqual(await ordem(),["Viagem para o sul com as meninas","Família","Nina e Téo"]);await shot("22-outra-ordem");
    await p.reload();await p.locator(".alb.meio").waitFor();A.deepEqual(await ordem(),["Viagem para o sul com as meninas","Família","Nina e Téo"]);A.equal(ok(await nina.from("listinhas").select("id").order("created_at"))[0].id,casal);
    await p.locator(".pal").press("End");await p.waitForTimeout(700);await shot("23-nova-listinha");await p.locator(".pal").press("ArrowLeft");await p.waitForTimeout(700);await b("Trocar capa").click();await p.locator("#ft button").nth(2).click();await p.click('.sheet [data-c="coral"]');await shot("24-capa",1200);await p.locator(".sheet #sv").click();await p.getByText("Listinha atualizada").waitFor();await vazio();await shot("25-capa-trocada",3000);
    A.equal(ok(await nina.from("listinhas").select("color,cover_path").eq("id",casal))[0].color,"coral");
  });
  await passo("quem não criou não vê trocar capa",async()=>{
    await p.evaluate(()=>logout());await p.waitForURL(/grupos|teste/);await p.fill("#em",teo.email);await p.fill("#pw","senha-de-teste");await b("Entrar").click();await p.locator(".alb.meio",{hasText:"Nina e Téo"}).waitFor();A.equal(await b("Trocar capa").count(),0);
  });
  A.deepEqual(erros,[]);
});
