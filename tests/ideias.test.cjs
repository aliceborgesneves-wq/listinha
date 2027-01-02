// Ideia maior: criar uma viagem com ideias dentro, categorias, editar, desfazer, regras do banco, celular pequeno e iPad. Tudo inventado.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3017,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
async function conta(nome){const email=`${nome}-${id}@exemplo.test`.toLowerCase();const u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;c.email=email;return c}
test("ideia maior",{timeout:180000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const [alice,lucas]=await Promise.all(["Alice","Lucas"].map(conta));
  const l=ok(await alice.rpc("create_listinha",{p_name:"Nossa turma",p_color:"sun"})),outra=ok(await alice.rpc("create_listinha",{p_name:"Família",p_color:"mint"}));
  const cats=ok(await alice.from("categories").select("id,name").eq("listinha_id",l)),c=n=>cats.find(x=>x.name===n).id;
  ok(await alice.from("items").insert([{listinha_id:l,title:"Noite de fondue",category_id:c("Comer e beber")},{listinha_id:l,title:"Aprender a surfar",category_id:c("Passeios")}]));
  const entra=async k=>ok(await lucas.rpc("accept_invite_link",{p_token:ok(await alice.rpc("create_invite_link",{p_listinha:l,p_full_history:k}))[0].token}));
  const abrir=async(u,ap)=>{const x=await nav.newContext({...ap,deviceScaleFactor:2,locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>process.env.FONTE&&/fonts\.g/.test(r.request().url())?r.continue():r.abort());
    const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));await p.goto(SITE+"#/l/"+l);await p.fill("#em",u.email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator("#titulo",{hasText:"Nossa turma"}).waitFor();await p.getByText("Noite de fondue").waitFor();return p};
  const largura=async(p,n)=>A.ok(await p.evaluate(()=>[document.documentElement,...document.querySelectorAll(".sheet,.corpo")].every(e=>e.scrollWidth<=e.clientWidth+1)),"tela larga demais: "+n);
  const shot=async(p,n)=>{await largura(p,n);if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.waitForFunction(()=>!document.querySelector(".toast"));await p.waitForTimeout(1100);await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const b=(p,n)=>p.locator(".sheet").getByRole("button",{name:n}),mais=async p=>{await p.click("#btnMais");await p.click("#fNew")},titulo=(p,n)=>p.locator("#titulo",{hasText:n}).waitFor(),linhas=p=>p.locator("#v-lista .it .gr").allInnerTexts();
  const pa=await abrir(alice,devices["iPhone 13"]);let parou=false;
  const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(FOTOS)await pa.screenshot({path:`${FOTOS}/erro.png`}).catch(()=>{});throw e}});
  const banco=async()=>ok(await alice.from("items").select("id,title,parent_id,is_list,list_cats,category_id").eq("listinha_id",l)),acha=async n=>(await banco()).find(i=>i.title===n);

  await passo("Ideia abre duas opções; fechar e reabrir volta para Ideia e Memória",async()=>{
    await pa.click("#btnMais");await pa.locator("#fNewM").waitFor();await pa.click("#fNew");await pa.locator("#umaLista").waitFor();await pa.locator("#fNew").waitFor({state:"hidden"});await shot(pa,"01-o-que-entra");
    await pa.keyboard.press("Escape");await pa.locator("#uma").waitFor({state:"hidden"});await pa.click("#btnMais");await pa.locator("#fNew").waitFor();A.equal(await pa.locator("#uma").isVisible(),false);await pa.click("#fNew");await pa.click("#btnMais");await pa.locator("#uma").waitFor({state:"hidden"});
    await pa.click('[data-tab="mem"]');await mais(pa);await pa.click("#uma");await pa.locator("#ti").waitFor();await pa.keyboard.press("Escape");await pa.locator(".sheet").waitFor({state:"detached"});await pa.click('[data-tab="lista"]');
  });
  await passo("cria uma lista vazia, sem escolher categorias",async()=>{
    await mais(pa);await pa.click("#umaLista");await shot(pa,"02-viagem");
    await b(pa,"Criar lista").click();await pa.getByText("Dá um nome primeiro.").waitFor();await pa.fill("#gt","Viagem a Buenos Aires");await b(pa,"Criar lista").click();await titulo(pa,"Viagem a Buenos Aires");
    await pa.getByText("Nada por aqui ainda").waitFor();await shot(pa,"03-viagem-vazia");
    const g=await acha("Viagem a Buenos Aires");A.ok(g.is_list);A.deepEqual(g.list_cats,[]);A.equal(ok(await alice.from("categories").select("id").eq("listinha_id",l)).length,cats.length);A.equal(g.category_id,c("Viagens"));
  });
  await passo("ideias dentro, filtro, categoria nova e nome comprido",async()=>{
    for(const [n,k] of [["Parrilla em San Telmo","Comer"],["Pedalar em Palermo","Passeios"],["Medianeras","Filmes"],["Feira de domingo","Outras"]]){await mais(pa);await pa.fill("#ti",n);await pa.locator('.sheet [data-seg="cat"] button',{hasText:k}).click();await b(pa,"Adicionar à lista").click();await pa.locator(".it",{hasText:n}).waitFor()}
    A.equal((await linhas(pa)).length,4);await pa.locator("#resumo",{hasText:"4 ideias"}).waitFor();await shot(pa,"04-dentro");
    await pa.locator("#v-lista .chip",{hasText:"Passeios"}).click();A.deepEqual(await linhas(pa),["Pedalar em Palermo"]);
    await pa.locator("[data-nc]").click();await pa.fill("#cn","Praias");await b(pa,"Criar").click();await pa.locator('.chip[aria-pressed="true"]',{hasText:"Praias"}).waitFor();await pa.getByText("Nada por aqui ainda").waitFor();
    await pa.locator('[data-f="all"]').click();
  });
  await passo("voltar pela seta e pelo botão do celular; a lista guarda o que é dela",async()=>{
    await pa.click("#btnVolta");await titulo(pa,"Nossa turma");A.deepEqual(await linhas(pa),["Viagem a Buenos Aires","Aprender a surfar","Noite de fondue"]);A.equal(await pa.locator(".maior .ck").count(),0);A.equal(await pa.locator(".maior .pilha").count(),1);
    await pa.getByText("4 ideias dentro").waitFor();await pa.locator("#resumo",{hasText:"6 ideias"}).waitFor();await shot(pa,"05-lista");
    A.deepEqual((await pa.locator("#v-lista .chip").allInnerTexts()).length,4);
    await pa.locator(".maior .itb").click();await titulo(pa,"Buenos Aires");await pa.goBack();await titulo(pa,"Nossa turma");await pa.locator(".maior .itb").click();await titulo(pa,"Buenos Aires");await pa.reload();await titulo(pa,"Buenos Aires");
    A.equal((await linhas(pa)).length,4);await pa.click("#btnVolta");await titulo(pa,"Nossa turma");
    // Toque duplo e volta no meio da animação não deixam a página presa.
    await pa.evaluate(()=>{document.querySelector(".maior .itb").click();setTimeout(()=>history.back(),90)});await pa.waitForTimeout(900);await titulo(pa,"Nossa turma");A.equal(await pa.locator(".abrindo").count(),0);
  });
  await passo("ideia que já existia entra na viagem e sai dela",async()=>{
    const muda=async(n,onde)=>{await pa.locator(".itb",{hasText:n}).click();await b(pa,"Editar").click();await pa.locator('[data-seg="pai"] button',{hasText:onde}).click();await b(pa,"Salvar").click();await pa.getByText("Ideia atualizada.").first().waitFor()};
    await muda("Noite de fondue","Buenos Aires");await pa.getByText("5 ideias dentro").waitFor();await pa.locator(".maior .itb").click();await titulo(pa,"Buenos Aires");await muda("Noite de fondue","Na lista");await pa.locator("#resumo",{hasText:"4 ideias"}).waitFor();
  });
  await passo("feita vira memória e a viagem conta",async()=>{
    await pa.locator(".it",{hasText:"Medianeras"}).locator(".ck").click();await pa.locator("#mt").waitFor();await b(pa,"Guardar memória").click();await pa.locator(".mh h1",{hasText:"Medianeras"}).waitFor();await pa.locator("#bk").last().click();
    await pa.locator('.tb[data-tab="lista"]').click();await pa.locator("#resumo",{hasText:"4 ideias, 1 feita"}).waitFor();await pa.locator("[data-done]").click();A.equal((await linhas(pa)).length,4);await shot(pa,"06-feitas");await pa.locator("[data-done]").click();
  });
  await passo("sorteio, procurar, mapa e retrô tratam a viagem como caixa, não como ideia",async()=>{
    await pa.click("#btnVolta");await titulo(pa,"Nossa turma");await pa.getByText("3 ideias dentro").waitFor();
    A.equal(await pa.evaluate(()=>retroData(new Date().getFullYear()).newIdeas),6);
    await pa.click("#btnBusca");await pa.fill("#q","parrilla");await pa.locator("#rs .itb").waitFor();await pa.fill("#q","buenos");await pa.locator("#rs .itb",{hasText:"Ideia maior"}).click();await titulo(pa,"Buenos Aires");await pa.click("#btnVolta");await titulo(pa,"Nossa turma");
    await pa.click("#fSort");for(let i=0;i<3;i++){await pa.click("#go");await pa.locator("#bora").waitFor({timeout:12000});A.ok(!/Viagem a/.test(await pa.locator("#rl").innerText()))}await pa.keyboard.press("Escape");
    await pa.click("#btnVolta");await pa.getByText("5 ideias, 1 memória").waitFor();await pa.evaluate(x=>location.hash="#/l/"+x,l);await titulo(pa,"Nossa turma");
  });
  await passo("Lucas entrou só daqui pra frente: vê e edita a de dentro sem ver a viagem",async()=>{
    await entra(false);const g=await acha("Viagem a Buenos Aires");
    const x=ok(await alice.from("items").insert({listinha_id:l,title:"Show de tango",parent_id:g.id}).select())[0];
    A.deepEqual(ok(await lucas.from("items").select("title").eq("listinha_id",l)),[{title:"Show de tango"}]);ok(await lucas.from("items").update({notes:"Chegar cedo"}).eq("id",x.id));
    A.ok((await lucas.from("items").insert({listinha_id:l,title:"Não pode",parent_id:g.id})).error);
    A.equal(ok(await lucas.from("items").delete().eq("id",g.id).select()).length,0);
  });
  await passo("regras do banco",async()=>{
    const g=await acha("Viagem a Buenos Aires"),f=await acha("Noite de fondue"),nega=async q=>A.ok((await q).error);
    await nega(alice.from("items").insert({listinha_id:l,title:"x",parent_id:f.id}));await nega(alice.from("items").insert({listinha_id:outra,title:"x",parent_id:g.id}));await nega(alice.from("items").insert({listinha_id:l,title:"x",is_list:true,parent_id:g.id}));
    await nega(alice.from("items").update({is_list:false}).eq("id",g.id));await nega(alice.from("items").update({parent_id:f.id}).eq("id",f.id));
  });
  await passo("telas pequenas e iPad",async()=>{
    const [q,i]=await Promise.all([abrir(alice,{...devices["iPhone 13"],viewport:{width:320,height:600}}),abrir(alice,devices["iPad (gen 7)"])]);
    await alice.from("items").update({title:"Viagem de aniversário pela serra gaúcha com a família inteira"}).eq("id",(await acha("Viagem a Buenos Aires")).id);
    for(const [p,n] of [[q,"07-pequena"],[i,"08-ipad"]]){await p.evaluate(()=>loadAll());await p.locator(".maior",{hasText:"serra"}).waitFor();await shot(p,n+"-lista");
      await mais(p);await p.locator("#umaLista").waitFor();await p.waitForTimeout(700);A.ok(await p.evaluate(()=>{const d=document.querySelector("#duas").getBoundingClientRect(),b=document.querySelector("#abas").getBoundingClientRect();return d.left>=0&&d.right<=innerWidth&&d.bottom<=b.top}),"opções fora do lugar");await shot(p,n+"-opcoes");
      await p.evaluate(()=>mudaAparencia("escuro"));await shot(p,n+"-opcoes-escuro");await p.click("#umaLista");await p.locator("#gc [data-c]").first().click();await shot(p,n+"-nova-lista-escuro");await p.click("#gq");await p.locator(".quais [data-i]").first().click();await shot(p,n+"-quais-escuro");await p.keyboard.press("Escape");await p.locator(".quais").waitFor({state:"detached"});await p.evaluate(()=>mudaAparencia("claro"));await p.keyboard.press("Escape");await p.locator(".sheet").waitFor({state:"detached"});await p.locator(".maior .itb").click();await titulo(p,"serra");await shot(p,n+"-dentro");
      A.ok(await p.evaluate(()=>document.querySelector("#v-lista .chips").getBoundingClientRect().top>=document.querySelector("#topo").getBoundingClientRect().bottom-1),"cabeçalho por cima das categorias");await mais(p);await p.locator("#ti").waitFor();await largura(p,n);await p.keyboard.press("Escape");await p.context().close()}
  });
  await passo("cria a lista com categorias e ideias que já existem; internet caindo no meio não repete nada",async()=>{
    await titulo(pa,"Nossa turma");const soltas=(await banco()).filter(i=>!i.is_list&&!i.parent_id).length,nCats=ok(await alice.from("categories").select("id").eq("listinha_id",l)).length;
    await mais(pa);await pa.click("#umaLista");await pa.getByText(soltas+" ideias soltas na lista").waitFor();await pa.fill("#gt","Fim de semana na serra");
    const chip=n=>pa.locator("#gc [data-c]",{hasText:n}),on=async(n,v)=>A.equal(await chip(n).getAttribute("aria-pressed"),String(v),n),nova=async n=>{await b(pa,"Nova categoria").click();await pa.fill("#gn",n);await pa.press("#gn","Enter")};
    await chip("Passeios").click();await nova("Frio <b>bom</b>");await on("Frio",true);await nova("Desistida");await chip("Desistida").click();await nova("passeios");A.equal(await chip("asseios").count(),1);
    await pa.click("#gq");await pa.locator(".quais h3",{hasText:"Das categorias marcadas"}).waitFor();A.equal(await pa.locator(".quais b").first().innerText(),"Aprender a surfar");A.equal(await pa.locator(".quais [data-i]").count(),soltas);
    const qual=n=>pa.locator(".quais [data-i]",{hasText:n});await qual("surfar").click();await qual("fondue").click();await qual("Medianeras").count().then(n=>A.equal(n,0,"a de dentro e a feita não aparecem"));
    await pa.locator(".sheet .chip",{hasText:"Comer"}).click();A.equal(await pa.locator(".quais [data-i]").count(),1);await shot(pa,"11-quais");await pa.locator('.sheet .chip[data-f="all"]').click();await shot(pa,"12-quais-todas");
    await b(pa,"Pronto, 2 ideias").click();await pa.locator(".quais").waitFor({state:"detached"});await on("Comer",true);await chip("Comer").click();await pa.getByText("Tem ideia escolhida nessa categoria.").waitFor();await on("Comer",true);await pa.getByText("2 ideias escolhidas").waitFor();await shot(pa,"13-lista-pronta");
    // Reabrir e voltar sem mexer guarda a escolha.
    await pa.click("#gq");A.equal(await pa.locator('.quais [aria-pressed="true"]').count(),2);await pa.getByRole("button",{name:"Voltar",exact:true}).click();await pa.locator(".quais").waitFor({state:"detached"});
    const cai=r=>r.request().method()==="PATCH"?r.abort():r.continue();await pa.route(/rest\/v1\/items/,cai);await b(pa,"Criar com 2 ideias").click();await pa.getByText("as ideias não entraram").waitFor();await pa.unroute(/rest\/v1\/items/,cai);await b(pa,"Criar com 2 ideias").click();await titulo(pa,"Fim de semana na serra");
    A.deepEqual((await linhas(pa)).sort(),["Aprender a surfar","Noite de fondue"]);await pa.locator("#v-lista .chip",{hasText:"Frio <b>bom</b>"}).waitFor();await shot(pa,"14-criada");
    const d=await banco(),g=d.filter(i=>i.title==="Fim de semana na serra"),cs=ok(await alice.from("categories").select("id,name").eq("listinha_id",l));A.equal(g.length,1);A.equal(d.filter(i=>i.parent_id===g[0].id).length,2);A.equal(cs.length,nCats+1);
    A.deepEqual(g[0].list_cats.map(x=>cs.find(k=>k.id===x).name).sort(),["Comer e beber","Frio <b>bom</b>","Passeios"]);
    await pa.click("#btnAjustes");await b(pa,"Desfazer").click();await pa.locator("#cf .danger").click();await titulo(pa,"Nossa turma");await pa.locator(".it",{hasText:"Aprender a surfar"}).waitFor();
  });
  await passo("ajustes: muda o nome, desfaz e as ideias voltam para a lista",async()=>{
    await pa.evaluate(()=>loadAll());await pa.locator(".maior .itb").click();await titulo(pa,"serra");await pa.click("#btnAjustes");await shot(pa,"09-ajustes");await pa.locator(".sheet [data-c]",{hasText:"Comer"}).click();await pa.getByText("Ainda tem ideia nessa categoria.").waitFor();
    await pa.locator(".sheet [data-c]",{hasText:"Praias"}).click();await pa.fill("#gt","Argentina");await b(pa,"Salvar").click();await titulo(pa,"Argentina");A.equal(await pa.locator("#v-lista .chip",{hasText:"Praias"}).count(),0);
    const antes=(await banco()).length;await pa.click("#btnAjustes");await b(pa,"Desfazer").click();await shot(pa,"10-desfazer");await pa.locator("#cf .danger").click();await titulo(pa,"Nossa turma");await pa.locator(".it",{hasText:"Parrilla"}).waitFor();
    const d=await banco();A.equal(d.length,antes-1);A.ok(d.every(x=>!x.parent_id&&!x.is_list));A.equal(await pa.locator(".maior").count(),0);
  });
  A.deepEqual(erros,[]);
});
