// O roteiro da Alice e do Lucas, feito em telas de celular: cadastro com e-mail, convite, papéis, saída.
const test=require("node:test"),A=require("node:assert/strict"),path=require("node:path"),fs=require("node:fs");
const {chromium,devices}=require("playwright");
const {MAIL,URL_,PUB}=require("./local.cjs"),servidor=require("./servidor.cjs");
const SITE="http://127.0.0.1:3000/grupos/",FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
// Com a confirmação de e-mail ligada ou desligada, conforme o banco.
let CONFIRMA;const foto=path.join(__dirname,"..","icons","icon-512.png");
async function linkDoEmail(para){
  for(let i=0;i<40;i++){const j=await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent("to:"+para)}`)).json();
    if(j.messages?.length){const m=await (await fetch(`${MAIL}/api/v1/message/${j.messages[0].ID}`)).json();return m.HTML.match(/href="([^"]+)"/)[1].replace(/&amp;/g,"&")}
    await new Promise(r=>setTimeout(r,250))}
  throw new Error("e-mail não chegou");
}
test("roteiro completo",{timeout:100000},async t=>{
  CONFIRMA=!(await (await fetch(URL_+"/auth/v1/settings",{headers:{apikey:PUB}})).json()).mailer_autoconfirm;
  const srv=await servidor(),nav=await chromium.launch();const erros=[];
  t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const abrir=async(ap="iPhone 13",larg)=>{const c=await nav.newContext({...devices[ap],...(larg?{viewport:{width:larg,height:640}}:{}),locale:"pt-BR",serviceWorkers:"block",reducedMotion:"reduce"});
    await c.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());const p=await c.newPage();p.setDefaultTimeout(6000);p.on("pageerror",e=>erros.push(e.message));return p};
  const shot=async(p,n)=>{A.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"tela larga demais: "+n);if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.waitForTimeout(350);await p.screenshot({path:`${FOTOS}/${n}.png`})}};
  const b=(p,n)=>p.getByRole("button",{name:n,exact:typeof n==="string"});
  const cria=async(p,nome,url=SITE)=>{const email=`${nome}-${id}@exemplo.test`.toLowerCase();await p.goto(url);
    if(url===SITE)await b(p,"Criar uma conta").click();else await shot(p,"01-convite-antes-da-conta");
    await p.addLocatorHandler(p.frameLocator("#tutorial iframe").locator(".tt-pula"),l=>l.click());await p.fill("#em",email);await p.fill("#pw",SENHA);await b(p,"Criar minha conta").click();if(CONFIRMA){await p.getByText("Falta confirmar o e-mail").waitFor();await p.goto(await linkDoEmail(email))}await p.fill("#no",nome);await p.fill("#ar",nome+id);if(nome==="Alice")await shot(p,"02-perfil");await b(p,"Continuar").click();return email};
  const nova=async(p,n)=>{await p.waitForFunction(()=>livro.hidden&&!fimAbre);await p.locator(".hub:not(.fora) .pal").press("End");await p.waitForTimeout(700);await p.locator(".alb.novo.meio").waitFor();await p.click("#nova");await p.fill("#ln",n)};
  const hub=p=>p.click("#btnVolta");const maisIdeia=async p=>{await p.click("#btnMais");await p.click("#fNew");await p.click("#uma")};const ajustes=p=>p.click("#btnAjustes");const titulo=(p,n)=>p.locator("#titulo",{hasText:n}).waitFor();
  const alice=await abrir(),lucas=await abrir("Pixel 7"),caio=await abrir("iPhone 13",320);
  let link,parou=false;
  // Cada passo depende do anterior: na primeira falha, os seguintes são pulados.
  const passo=(n,f)=>t.test(n,{skip:parou&&"passo anterior falhou"},async()=>{try{await f()}catch(e){parou=true;if(FOTOS)await Promise.all([alice,lucas,caio].map((p,i)=>p.screenshot({path:`${FOTOS}/erro-${i}.png`}).catch(()=>{})));throw e}});

  await passo("1. Alice cria a conta e uma listinha só dela",async()=>{
    const email=await cria(alice,"Alice");await alice.getByText("Minhas listinhas").waitFor();await shot(alice,"03-hub-vazio");
    await nova(alice,"Só minha");await alice.locator(".sheet #sv").click();await titulo(alice,"Só minha");
    await alice.locator("#v-lista .empty").waitFor();
    // Senha errada tem recado claro
    const p=await abrir();await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw","errada-mesmo");await b(p,"Entrar").click();await p.getByText("E-mail ou senha não conferem.").waitFor();await p.context().close();
  });
  await passo("2. Alice cria outra com capa e manda o link",async()=>{
    await hub(alice);await nova(alice,"Teste do casal");await b(alice,"Azul").click();await alice.setInputFiles("#lf",foto);await alice.check("#lp");await shot(alice,"04-nova-listinha");
    await alice.locator(".sheet #sv").click();await titulo(alice,"Teste do casal");
    await maisIdeia(alice);await alice.fill("#ti","Ver o pôr do sol na praia");await alice.click("#by [data-q]");await alice.locator(".sheet .btn.pri",{hasText:"Adicionar à lista"}).click();await alice.getByText("ideia de Alice").waitFor();await shot(alice,"05-dentro-da-listinha");
    await ajustes(alice);await b(alice,/Convidar/).click();await b(alice,"Criar link").click();link=await alice.inputValue("#lk");await shot(alice,"06-convidar");A.match(link,/#convite=[0-9a-f]{64}$/);await b(alice,"Fechar").click();
  });
  await passo("3. Lucas abre o link sem conta e cai dentro da listinha",async()=>{
    await cria(lucas,"Lucas",link);await b(lucas,"Entrar na listinha").click();await titulo(lucas,"Teste do casal");await lucas.getByText("Ver o pôr do sol na praia").waitFor();
    A.equal(await lucas.evaluate(()=>location.hash.includes("convite")),false);
    await lucas.reload();await titulo(lucas,"Teste do casal");
  });
  await passo("4. Lucas, membro comum, não tem como convidar",async()=>{
    await ajustes(lucas);await lucas.getByText("Só administradores convidam pessoas.").waitFor();A.equal(await b(lucas,/Convidar/).count(),0);A.equal(await b(lucas,/Excluir/).count(),0);await shot(lucas,"07-ajustes-membro");await b(lucas,"Fechar").click();
  });
  await passo("5. Alice torna Lucas administrador e ele convida pelo @",async()=>{
    await cria(caio,"Caio");await caio.getByText("Minhas listinhas").waitFor();
    await alice.reload();await titulo(alice,"Teste do casal");await alice.locator("#v-lista .it").first().waitFor();await ajustes(alice);await alice.locator("[data-p]",{hasText:"Lucas"}).click();await b(alice,"Tornar administrador").click();await alice.locator(".confirm .full").click();
    await alice.locator(".selo").nth(1).waitFor();await shot(alice,"08-pessoas");await b(alice,"Fechar").click();
    await lucas.reload();await lucas.locator("#v-lista .it").first().waitFor();await ajustes(lucas);await b(lucas,"Convidar").click();await b(lucas,"Só daqui pra frente").click();await lucas.fill("#ar","@caio"+id);await b(lucas,"Procurar").click();await lucas.locator("#ac button").click();await lucas.getByText("Convite enviado").waitFor();await b(lucas,"Fechar").click();
    await caio.reload();await caio.getByText("Teste do casal").waitFor();await shot(caio,"09-convite-no-hub-tela-pequena");await b(caio,"Entrar").click();await titulo(caio,"Teste do casal");
    // Só daqui para a frente: não vê a ideia antiga e vê a nova chegar
    await caio.getByText("A primeira página está em branco").waitFor();
    await maisIdeia(lucas);await lucas.fill("#ti","Ideia nova do Lucas");await lucas.locator(".sheet .btn.pri",{hasText:"Adicionar à lista"}).click();
    await caio.getByText("Ideia nova do Lucas").waitFor();A.equal(await caio.getByText("Ver o pôr do sol").count(),0);
  });
  await passo("5b. ideia vira memória com foto e capa",async()=>{
    await lucas.locator("[data-ck]").last().click();await lucas.setInputFiles("#mf",foto);await b(lucas,"Guardar memória").click();await lucas.getByText("Guardada por Lucas").waitFor();
    await b(lucas,"Mudar capa").click();await lucas.fill("#zm","2");await b(lucas,"Salvar capa").click();await lucas.getByText("Capa atualizada").waitFor();await b(lucas,"Voltar").click();
    await lucas.click('[data-tab="mem"]');await lucas.waitForFunction(()=>{const i=document.querySelector("#v-mem .cover img");return i&&i.naturalWidth>0&&/scale\(2\)/.test(i.style.transform)});
    await shot(lucas,"10-memorias");await lucas.click('[data-tab="retro"]');await lucas.locator(".stat").first().waitFor();await lucas.click('[data-tab="mapa"]');await lucas.locator("#map").waitFor();await lucas.click('[data-tab="lista"]');
    await lucas.click("#fSort");await b(lucas,"Sortear").click();await lucas.locator("#bora").waitFor();await b(lucas,"Fechar").click();
  });
  await passo("6. Lucas cria uma listinha que a Alice não encontra",async()=>{
    await hub(lucas);await nova(lucas,"Segredo do Lucas");await lucas.locator(".sheet #sv").click();await titulo(lucas,"Segredo do Lucas");const url=lucas.url();
    const p=await alice.context().newPage();await p.goto(url);await p.getByText("Minhas listinhas").waitFor();A.equal(await p.getByText("Segredo do Lucas").count(),0);A.equal(await p.locator("[data-l]").count(),2);await shot(p,"11-hub");await p.close();
  });
  await passo("7. Alice remove o Caio, que perde o acesso",async()=>{
    await alice.reload();await alice.locator("#v-lista .it").first().waitFor();await ajustes(alice);await alice.locator("[data-p]",{hasText:"Caio"}).click();await b(alice,"Remover").click();await alice.locator(".confirm .full").click();await alice.getByText("foi removido").waitFor();
    await alice.locator("[data-p]",{hasText:"Lucas"}).waitFor();A.equal(await alice.locator("[data-p]",{hasText:"Caio"}).count(),0);await b(alice,"Fechar").click();
    await caio.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));await caio.getByText("Você não participa mais").waitFor();await caio.getByText("Crie a primeira.").waitFor();
  });
  await passo("8. Alice cancela o link e ele para de funcionar",async()=>{
    await ajustes(alice);await b(alice,"Convidar").click();await b(alice,"Cancelar").first().click();await alice.getByText("Convite cancelado").waitFor();await b(alice,"Fechar").click();
    await caio.goto("about:blank");await caio.goto(link);await caio.getByText("Esse convite foi cancelado").waitFor();
    const p=await abrir();await p.goto(link);await p.getByText("Esse convite foi cancelado").waitFor();await p.context().close();
  });
  await passo("9. sair, excluir para sempre e trocar a senha",async()=>{
    await ajustes(alice);await b(alice,"Sair da listinha").click();await b(alice,"Sair sem cópia").click();await alice.getByText("Você saiu").waitFor();A.equal(await alice.locator("[data-l]").count(),1);
    await alice.locator("[data-l]").click();await alice.locator("#v-lista .empty").waitFor();await ajustes(alice);A.equal(await b(alice,"Sair da listinha").count(),0);await b(alice,"Excluir listinha").click();await alice.locator(".confirm .full").click();
    await alice.getByText("Crie a primeira.").waitFor();A.equal(await alice.locator("#btnGuard,[data-l]").count(),0);await alice.evaluate(()=>rpc("create_listinha",{p_name:"Outra"}).then(loadHub));await alice.locator("[data-l]").waitFor();
    await alice.click("#btnEu");await b(alice,"Sair deste celular").click();await b(alice,"Esqueci a senha").click();const e=`alice-${id}@exemplo.test`;await fetch(`${MAIL}/api/v1/messages`,{method:"DELETE"});
    await alice.fill("#em",e);await b(alice,"Mandar link por e-mail").click();await alice.getByText("Olhe seu e-mail").waitFor();await alice.goto(await linkDoEmail(e));await alice.fill("#pw","outra-senha-boa");await b(alice,"Salvar e entrar").click();await alice.locator("[data-l]").waitFor();
  });
  A.deepEqual(erros,[]);
});
