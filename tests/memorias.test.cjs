// Fases 2 e 3 em telas de celular: três pessoas inventadas, uma viagem, votos, comentários, curtidas, cópia, busca, compartilhar e arquivo.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3001,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase();const u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;c.email=email;return c}
// Paisagens desenhadas, para não usar foto de ninguém.
const CENAS=[["#ffb48a","#e2655d","#ffe1a8","#5b4a6b"],["#8fc7e8","#d8eefb","#fff3c9","#3f7a6b"],["#f7d56e","#f3a35c","#fff","#b5523b"],["#29335c","#5a4f86","#f5e6a8","#141a33"],["#bfe3c8","#eaf6e4","#fff","#4b8a5a"],["#f3b6c6","#fbe3e6","#fff","#9c5a78"]];
async function pinta(p){const dir=fs.mkdtempSync(path.join(os.tmpdir(),"cenas-"));await p.setViewportSize({width:900,height:1000});
  return Promise.all(CENAS.map((c,i)=>`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1000"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${c[0]}"/><stop offset="1" stop-color="${c[1]}"/></linearGradient></defs><rect width="900" height="1000" fill="url(#g)"/><circle cx="${220+i*90}" cy="${300-i*12}" r="95" fill="${c[2]}"/><path d="M0 ${700-i*20} Q220 ${480+i*30} 450 ${660-i*10} T900 ${600+i*12} V1000 H0Z" fill="${c[3]}" opacity=".65"/><path d="M0 840 Q300 700 560 820 T900 780 V1000 H0Z" fill="${c[3]}"/></svg>`).map(async(s,i)=>{const f=path.join(dir,i+".svg");fs.writeFileSync(f,s);return f})).then(async fs_=>{const out=[];for(const f of fs_){await p.goto("file://"+f);await p.screenshot({path:f+".jpg",type:"jpeg"});out.push(f+".jpg")}return out})}
test("fases 2 e 3",{timeout:150000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const pp=await nav.newPage(),fotos=await pinta(pp);await pp.close();
  const [alice,lucas,bia]=await Promise.all(["Alice","Lucas","Bia"].map(conta));
  const l=ok(await alice.rpc("create_listinha",{p_name:"Nossa turma",p_color:"sun"})),fam=ok(await alice.rpc("create_listinha",{p_name:"Família",p_color:"mint"}));
  const k=ok(await alice.rpc("create_invite_link",{p_listinha:l,p_full_history:true}))[0].token;for(const c of [lucas,bia])ok(await c.rpc("accept_invite_link",{p_token:k}));
  const abrir=async(c,ap="iPhone 13",larg)=>{const x=await nav.newContext({...devices[ap],...(larg?{viewport:{width:larg,height:640}}:{}),locale:"pt-BR",serviceWorkers:"block",reducedMotion:"reduce",acceptDownloads:true});
    await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>process.env.FONTE&&/fonts\.g/.test(r.request().url())?r.continue():r.abort());const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    await p.goto(SITE);await p.fill("#em",c.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").waitFor();for(let i=0;i<4&&!await p.locator(".alb.meio",{hasText:"Nossa turma"}).count();i++){await p.locator(".pal").press(i?"ArrowRight":"Home");await p.waitForTimeout(60)}await p.locator(".alb.meio [data-l]").click();await p.locator("#btnBusca").waitFor();return p};
  const shot=async(p,n,alvo)=>{A.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(".pg,.sheet")].every(e=>e.scrollWidth<=e.clientWidth+1)),"tela larga demais: "+n);
    if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.waitForFunction(()=>!document.querySelector(".toast"));if(alvo)await alvo.scrollIntoViewIfNeeded();await p.waitForTimeout(400);await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const b=(p,n)=>p.getByRole("button",{name:n,exact:typeof n==="string"});
  const [pa,pl,pb]=await Promise.all([abrir(alice),abrir(lucas,"Pixel 7"),abrir(bia,"iPhone 13",320)]);const atualiza=p=>p.evaluate(()=>loadAll());
  let parou=false;const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(FOTOS)await Promise.all([pa,pl,pb].map((p,i)=>p.screenshot({path:`${FOTOS}/erro-${i}.png`}).catch(()=>{})));throw e}});

  await passo("1. votar: 3 e 1 dá média 2, quem não votou não conta",async()=>{
    await pa.click("#btnMais");await pa.click("#fNew");await pa.click("#uma");await pa.fill("#ti","Ver o pôr do sol na serra");await pa.locator("#hearts [data-h='3']").click();await pa.fill("#dp","2027-02-14");await b(pa,"Pôr na lista").click();await pa.getByText("1 voto").waitFor();
    await pl.locator(".itb",{hasText:"pôr do sol"}).click();await pl.locator("#mv [data-h='1']").click();await pl.getByText("2 pessoas votaram").waitFor();A.match(await pl.locator(".vmedia").innerText(),/2 de média/);
    await atualiza(pb);await pb.locator(".itb",{hasText:"pôr do sol"}).click();await pb.locator("#mv [data-h='3']").click();await pb.getByText("3 pessoas votaram").waitFor();await Promise.all([pb.waitForResponse(r=>/idea_hearts/.test(r.url())),pb.check("#vs")]);
    await atualiza(pa);await pa.locator(".itb",{hasText:"pôr do sol"}).click();await pa.getByText("3 pessoas votaram").waitFor();await pa.locator("summary").click();await pa.getByText("1 voto sem nome").waitFor();A.equal(await pa.locator("details").getByText("Bia").count(),0);await shot(pa,"01-votos");
    // Tocar de novo no mesmo coração tira o voto
    await pb.locator("#mv [data-h='3']").click();await pb.getByText("2 pessoas votaram").waitFor();await b(pb,"Fechar").click();await b(pl,"Fechar").click();await b(pa,"Fechar").click();
    await alice.from("items").insert([{listinha_id:l,title:"Noite de fondue"},{listinha_id:l,title:"Aprender a surfar"}]).then(ok);const its=ok(await lucas.from("items").select("id,title"));const i=n=>its.find(x=>x.title===n).id;
    ok(await lucas.from("idea_votes").insert({item_id:i("Noite de fondue"),hearts:3}));ok(await alice.from("idea_votes").insert({item_id:i("Noite de fondue"),hearts:2}));await atualiza(pa);await pa.getByText("Noite de fondue").waitFor();await shot(pa,"02-lista-com-coracoes");
  });
  await passo("2. criar a memória maior e pôr memórias dentro",async()=>{
    await pa.click('[data-tab="mem"]');await pa.click("#btnMais");await shot(pa,"03-baloes");await pa.click("#fNewM");await pa.click("#g");await pa.fill("#ct","Nossa viagem a Buenos Aires");await pa.fill("#c1","2026-03-12");await pa.fill("#c2","2026-03-15");await b(pa,"Criar").click();
    await pa.getByText("Ainda está vazia").waitFor();
    const nova=async(tit,data,fs_,nota,quem,lugar)=>{await b(pa,"＋ Memória").click();await pa.fill("#mt",tit);await pa.fill("#md",data);await pa.setInputFiles("#mf",fs_);await pa.fill("#mx",nota);for(const q of quem)await pa.locator("#qe [data-q]",{hasText:q}).click();if(lugar)await pa.fill("#pl",lugar);
      A.equal(await pa.locator("#mc option:checked").innerText(),"Nossa viagem a Buenos Aires");await b(pa,"Guardar memória").click();await pa.locator(".mh h1",{hasText:tit}).waitFor();};
    await nova("Passeio pelo Caminito","2026-03-12",fotos.slice(0,3),"O Lucas quis tirar foto com todo casal de tango da rua.",["Lucas","Bia"],"Caminito, La Boca");
    await pa.locator("#co").waitFor();await pa.locator("#bk").last().click();
    await nova("Sorvetinho da tarde","2026-03-13",[fotos[5]],"Doce de leite três dias seguidos.",["Bia"]);await pa.locator("#bk").last().click();
    await nova("Jantar argentino","2026-03-13",[fotos[3],fotos[2]],"Chegamos sem reserva e deu certo.",["Lucas","Bia"]);await pa.locator("#bk").last().click();
    await pa.getByText("3 memórias dentro").first().waitFor();await shot(pa,"04-memoria-maior");await shot(pa,"05-memorias-de-dentro",pa.locator(".menor").last());
    A.equal(await pa.locator(".menor").count(),3);
  });
  await passo("3. só comentários: relato antigo entra na conversa, Lucas edita o dele, Bia comenta",async()=>{
    await atualiza(pl);await pl.click('[data-tab="mem"]');await pl.locator(".gcard").click();await pl.locator(".menor",{hasText:"Caminito"}).click();await pl.setInputFiles(".full #mf",fotos[4]);await pl.getByText("Fotos guardadas").waitFor();await pl.locator(".gal [data-v]").nth(3).waitFor();A.equal(await pl.locator(".gal [data-v]").count(),4);
    // Relato de antes desta versão: aparece junto, e quem escreveu ainda edita.
    ok(await lucas.from("memory_notes").insert({memory_id:ok(await lucas.from("memories").select("id").eq("title","Passeio pelo Caminito"))[0].id,text:"Eu só tirei uma."}));await atualiza(pl);await pl.getByText("Eu só tirei uma.").waitFor();A.equal(await pl.getByText(/Como foi|Contar/).count(),0);
    A.equal(await pl.locator("[data-en]").count(),1);await pl.locator("[data-en]").click();await pl.fill("#rt","Eu só tirei uma. As outras trinta foram ideia da Bia.");await b(pl,"Salvar").click();await pl.getByText("ideia da Bia").waitFor();
    await atualiza(pb);await pb.click('[data-tab="mem"]');await pb.locator(".gcard").click();await pb.locator(".menor",{hasText:"Caminito"}).click();await pb.fill("#cx","Mentira dos dois, tenho provas");await b(pb,"Mandar").click();await pb.locator(".coms li").nth(2).waitFor();await shot(pb,"06-tela-pequena");
    await pa.locator(".menor",{hasText:"Caminito"}).click();await pa.locator(".coms li").nth(2).waitFor();A.equal(await pa.locator(".coms li").count(),3);
    // Quem escreve não perde o texto quando chega novidade
    await pa.fill("#cx","rascunho");ok(await lucas.from("memory_comments").insert({memory_id:ok(await lucas.from("memories").select("id").eq("title","Passeio pelo Caminito"))[0].id,text:"Provas de quê?"}));await atualiza(pa);A.equal(await pa.inputValue("#cx"),"rascunho");await b(pa,"Mandar").click();await pa.locator(".coms li").nth(4).waitFor();
    await pl.getByText("Provas de quê?").waitFor();A.equal(await pl.locator("[data-tc]").count(),2,"membro só apaga o próprio");await pl.locator("#ap").count().then(n=>A.equal(n,0));
  });
  await passo("3b. curtir foto e comentário, ver quem curtiu e tirar",async()=>{
    const mem=ok(await alice.from("memories").select("id").eq("title","Passeio pelo Caminito"))[0].id,curtidas=async()=>ok(await adm.from("likes").select("*").eq("memory_id",mem)).length,ate=async n=>{for(let i=0;i<40&&await curtidas()!==n;i++)await pa.waitForTimeout(100);A.equal(await curtidas(),n)};
    const visivel=async l=>{const c=await l.boundingBox();return !!c&&c.width>10},segura=async(p,l)=>{await l.scrollIntoViewIfNeeded();const c=await l.boundingBox();await p.mouse.move(c.x+c.width/3,c.y+c.height/2);await p.mouse.down();await p.locator(".balao").waitFor();await p.mouse.up()};
    const dedo=async(p,l,n=2)=>{await l.scrollIntoViewIfNeeded();const c=await l.boundingBox();for(let i=0;i<n;i++)await p.touchscreen.tap(c.x+c.width/3,c.y+c.height/2)};
    const com=p=>p.locator(".coms li",{hasText:"tenho provas"}),provas=p=>com(p).locator(".curte button");
    // Antes da primeira curtida não há coração à vista
    A.equal(await visivel(pl.locator(".curte.mini button").first()),false);A.equal(await visivel(provas(pl)),false);
    // Dois toques na miniatura curtem sem abrir a foto; de novo não tira. Um toque só abre, e lá dois toques também não tiram
    const f0=p=>p.locator('.gal [data-v="0"]');
    await dedo(pl,f0(pl));await ate(1);await pl.waitForTimeout(700);A.equal(await pl.locator(".viewer").count(),0);await dedo(pl,f0(pl));await pl.waitForTimeout(700);await ate(1);A.equal(await pl.locator(".viewer").count(),0);
    await dedo(pl,f0(pl),1);await pl.locator(".vl",{hasText:"você"}).waitFor();await dedo(pl,pl.locator("#vb"));await pl.waitForTimeout(500);await ate(1);await pl.keyboard.press("Escape");
    // Segurar a foto não curte nem abre
    const seguraFoto=async(p,l)=>{await l.scrollIntoViewIfNeeded();const c=await l.boundingBox(),d=await p.context().newCDPSession(p);await d.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:c.x+c.width/3,y:c.y+c.height/2}]});await p.waitForTimeout(800);A.equal(await p.locator(".balao").count(),0);await d.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await p.waitForTimeout(600)};
    await seguraFoto(pb,f0(pb));await ate(1);A.equal(await pb.locator(".balao,.viewer").count(),0);await dedo(pb,f0(pb));await ate(2);
    // Um toque só no comentário não faz nada; dois curtem
    await dedo(pl,com(pl).locator("p"),1);await pl.waitForTimeout(500);await ate(2);await dedo(pl,com(pl).locator("p"));await ate(3);
    // Chega sozinho para quem está com a memória aberta
    await pa.locator(".coms li",{hasText:"tenho provas"}).getByText("Lucas").waitFor();await pa.waitForFunction(()=>document.querySelector(".curte.mini b")?.textContent==="2");
    await segura(pa,com(pa).locator("p"));await shot(pa,"08c-balao-comentario");await pa.locator(".balao button").click();await pa.getByText("Lucas e você").waitFor();await ate(4);
    await pa.locator('.gal [data-v="0"]').click();await pa.waitForTimeout(500);await seguraFoto(pa,pa.locator("#vb"));await ate(4);await dedo(pa,pa.locator("#vb"));await pa.locator(".vl",{hasText:"Lucas, Bia e você"}).waitFor();await ate(5);await shot(pa,"08-foto-aberta");await pa.keyboard.press("Escape");A.equal(await pa.locator(".curte.mini b").first().innerText(),"3");
    await shot(pa,"07-memoria-com-gente");await shot(pa,"08-comentarios",pa.locator("#fc"));
    // Tocar várias vezes seguidas termina no último toque; tirar tira só a própria
    await dedo(pb,com(pb).locator("p"));await ate(6);for(let i=0;i<3;i++)await provas(pb).click({force:true});await ate(5);await dedo(pb,com(pb).locator("p"));await ate(6);await segura(pb,com(pb).locator("p"));await pb.locator(".balao button").click();await ate(5);
    // Sem internet, a curtida volta atrás e avisa
    await pb.route(/rest\/v1\/likes/,r=>r.abort());await dedo(pb,com(pb).locator("p"));await pb.getByText("Sua curtida não foi").waitFor();A.equal(await provas(pb).getAttribute("aria-pressed"),"false");await pb.unroute(/rest\/v1\/likes/);
  });
  await passo("4. editar ao mesmo tempo não desfaz o outro",async()=>{
    await pa.locator(".full #ed").last().click();await pl.locator(".full #ed").last().click();await pa.fill("#mt","Caminito, primeiro dia");await pl.locator('[data-seg="ag"] button').first().click();
    await b(pa,"Salvar").click();await pa.getByText("Memória atualizada").waitFor();await b(pl,"Salvar").click();await pl.locator(".mh h1",{hasText:"primeiro dia"}).waitFor();await pl.locator('.tags',{hasText:'faria de novo'}).waitFor();
  });
  await passo("5. copiar para a Família respeita quem liberou",async()=>{
    await b(pa,"Copiar pra outra listinha").click();await pa.locator(".escolha [data-l]",{hasText:"Família"}).click();await pa.getByText("Fica de fora").waitFor();A.equal(await pa.locator("#cp button").count(),3);await b(pa,"Fechar").click();
    await b(pl,"Voltar").last().click();await b(pl,"Voltar").click();await pl.click("#btnAjustes");await pl.locator("#ac").check();await pl.getByText("Liberado").waitFor();await b(pl,"Fechar").click();
    await b(pa,"Copiar pra outra listinha").click();await pa.locator(".escolha [data-l]",{hasText:"Família"}).click();await pa.locator("#cp button").nth(3).waitFor();await pa.locator(".marca",{hasText:"ideia da Bia"}).click();await shot(pa,"09-copiar");await b(pa,"Copiar").click();await pa.getByText("Copiada para").waitFor();
    const n=ok(await alice.from("memories").select("*, media(*), memory_notes(*), memory_comments(*)").eq("listinha_id",fam));A.equal(n.length,1);A.equal(n[0].media.length,4);A.equal(n[0].memory_comments.length,2,"os da Alice vão marcados");A.equal(n[0].memory_notes.length,1,"o do Lucas, marcado por ela");
  });
  await passo("6. compartilhar: quatro tamanhos, enviar e baixar",async()=>{
    await pa.evaluate(()=>{navigator.canShare=()=>true;navigator.share=async d=>{window.foi=d.files.map(f=>[f.name,f.type,f.size>20000])}});
    await pa.locator(".full #ct").click();await pa.locator("#cv[data-pronto=stories]").waitFor();await pa.locator("#cp [data-i]").nth(1).click();await pa.locator("#cp [data-i]").nth(2).click();await b(pa,"Usar o texto que já está aqui").click();await pa.waitForTimeout(1800);await shot(pa,"10-compartilhar");
    for(const [f,n,h,q] of [["whats","WhatsApp",1080,3],["post","Post do Instagram",1350,4],["tiktok","TikTok",1920,4],["stories","Stories",1920,4]]){await b(pa,n).click();await pa.locator(`#cv[data-pronto=${f}]`).waitFor();
      A.deepEqual(await pa.evaluate(()=>[cv.width,cv.height,cv.getContext("2d").getImageData(540,400,1,1).data[3]]),[1080,h,255]);A.ok(await pa.evaluate(()=>{const r=cv.getBoundingClientRect();return Math.abs(r.width/r.height-cv.width/cv.height)<.02}),"prévia esticada");if(f==="whats")await shot(pa,"10b-compartilhar-whats");
      const vistas=new Set();A.equal(await pa.locator("#cs [data-k]").count(),q);for(let i=0;i<q;i++){await pa.locator(`#cs [data-k="${i}"]`).click();await pa.locator(`#cv[data-pronto=${f}][data-capa="${i}"]`).waitFor();vistas.add(await pa.evaluate(()=>cv.toDataURL("image/jpeg",.3)))}A.equal(vistas.size,q,"as capas de cada lugar são diferentes");
      if(FOTOS)fs.writeFileSync(`${FOTOS}/11-imagem-${f}.png`,Buffer.from((await pa.evaluate(()=>cv.toDataURL())).split(",")[1],"base64"))}
    await pa.locator("#go").click();await pa.waitForFunction(()=>window.foi);A.deepEqual(await pa.evaluate(()=>foi),[["listinha-stories.png","image/png",true]]);
    const [dl]=await Promise.all([pa.waitForEvent("download"),b(pa,"Baixar imagem").click()]);A.equal(dl.suggestedFilename(),"listinha-stories.png");
    await b(pa,"Fechar").click();await pa.locator("#bk").last().click();await pa.locator("#as").click();await pa.locator(".st .cpa",{hasText:"Buenos Aires"}).waitFor();await pa.keyboard.press("Escape");await pa.locator("#bk").click();
  });
  await passo("7. linha do tempo, uma a uma, juntar e soltar",async()=>{
    ok(await alice.from("memories").insert([{listinha_id:l,title:"Show no parque",date:"2026-05-02"},{listinha_id:l,title:"Feira de domingo",date:"2026-05-10"}]));await atualiza(pa);await pa.getByText("Show no parque").waitFor();
    A.equal(await pa.locator("#v-mem [data-mem]:not(.gs)").count(),2);A.equal(await pa.locator(".gcard .gs[data-mem]").count(),3);await shot(pa,"12-aba-memorias");await b(pa,"Uma a uma").click();A.equal(await pa.locator("#v-mem [data-mem]").count(),5);await b(pa,"Tudo").click();
    await pa.locator(".gcard").click();await b(pa,"Juntar as que já existem").click();await pa.locator(".lin",{hasText:"Show no parque"}).click();await b(pa,"Salvar").click();await pa.getByText("4 memórias dentro").first().waitFor();
    await b(pa,"Desfazer memória maior").click();await b(pa,"Desfazer").click();await pa.getByText("Pronto. As memórias").waitFor();A.equal(await pa.locator("#v-mem [data-mem]").count(),5);await pa.getByText("Foi uma viagem inteira?").waitFor();
  });
  await passo("8. procurar em comentário, pessoa e ano",async()=>{
    const acha=async(t,n)=>{await pa.fill("#q",t);A.equal(await pa.locator("#rs [data-i]").count(),n,t)};
    await pa.focus("#btnBusca");await pa.click("#btnBusca");await acha("DOCE de leite",1);await acha("provas",1);await acha("lucas marco",2);await acha("xyz",0);await acha("",0);await pa.selectOption("#qa","2027");A.equal(await pa.locator("#rs [data-i]").count(),1);await pa.selectOption("#qa","");await acha("caminito",1);await shot(pa,"13-procurar");await pa.locator("#rs [data-i]").click();await pa.locator(".mh h1",{hasText:"Caminito"}).waitFor();await pa.locator("#bk").click();
  });
  await passo("9. sorteio com vontade, mapa e retrô seguem funcionando",async()=>{
    await pa.click('[data-tab="lista"]');await pa.click("#fSort");await b(pa,"Quase ♥♥♥").click();await b(pa,"Sortear").click();await pa.locator("#bora").waitFor();A.match(await pa.locator("#rl").innerText(),/fondue/);await b(pa,"Fechar").click();
    await pa.click('[data-tab="mapa"]');await pa.locator("#map").waitFor();await pa.click('[data-tab="retro"]');await pa.locator(".stat").first().waitFor();await pa.click("#play");await pa.locator(".st").waitFor();await pa.keyboard.press("Escape");
  });
  await passo("10. Bia sai levando uma cópia só de leitura",async()=>{
    while(await pb.locator("#bk").count())await pb.locator("#bk").last().click();await pb.focus("#btnAjustes");await pb.click("#btnAjustes");await b(pb,"Sair da listinha").click();await shot(pb,"14-sair",pb.locator(".confirm"));await b(pb,"Guardar uma cópia e sair").click();await pb.click("#btnGuard");await pb.getByText("Cópias que guardei ao sair").waitFor();
    ok(await alice.from("memories").insert({listinha_id:l,title:"Depois da Bia"}));await pb.locator(".arq button").click();await pb.getByText("Ver o pôr do sol na serra").waitFor();A.equal(await pb.locator("#btnMais").isVisible(),false);A.equal(await pb.locator("#fSort").count(),0);
    await pb.locator(".itb").first().click();A.equal(await b(pb,"Editar").count(),0);A.equal(await pb.locator("#mv").count(),0);await b(pb,"Fechar").click();
    await pb.click('[data-tab="mem"]');A.equal(await pb.getByText("Depois da Bia").count(),0);await pb.locator("[data-mem]",{hasText:"Caminito"}).click();await pb.waitForFunction(()=>document.querySelector(".gal img")?.naturalWidth>0);A.equal(await pb.locator("#fc,#ed,#ap,#mf,.curte").count(),0);await shot(pb,"15-copia-so-leitura");await pb.locator("#bk").click();
    await pb.focus("#btnAjustes");await pb.click("#btnAjustes");await b(pb,"Apagar esta cópia").click();await b(pb,"Apagar").click();await pb.getByText("Crie a primeira.").waitFor();
  });
  A.deepEqual(erros,[]);
});
