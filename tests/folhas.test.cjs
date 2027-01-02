// Cartão da memória maior: arrastar passa as memórias de dentro no lugar da capa, com o dedo, com o mouse e pelas miniaturas.
// Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3049),FOTOS=process.env.FOTOS,id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const DENTRO=["Chegamos no mar","Fim de tarde nas pedras","Noite no quiosque","Karaokê até tarde com a turma inteira da pousada e mais gente","Feira","Trilha","Último café"];
test("folhas da memória maior",{timeout:150000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`folhas-${id}@exemplo.test`,u=ok(await cli(SECRET).auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"fol"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"rosa"})),col=ok(await c.from("collections").insert({listinha_id:l,title:"Uma semana na praia"}).select("id"))[0].id;ok(await c.from("collections").insert({listinha_id:l,title:"Ainda vazia",starts_on:"2026-03-01"}));
  const ms=ok(await c.from("memories").insert([...DENTRO.map((title,i)=>({listinha_id:l,title,date:`2026-11-${14+i}`,collection_id:col,place_name:i===1?"Pedra do mar":null})),{listinha_id:l,title:"Piquenique",date:"2026-11-02",collection_id:null,place_name:null}]).select("id,title"));
  const pasta=path.join(__dirname,"../grupos/treino"),fotos=fs.readdirSync(pasta).map(f=>fs.readFileSync(path.join(pasta,f)));
  await Promise.all(ms.map(async(m,i)=>{if(m.title==="Trilha")return;const p=`${l}/${crypto.randomUUID()}.jpg`;ok(await c.storage.from("media").upload(p,fotos[i%fotos.length],{contentType:"image/jpeg"}));ok(await c.from("media").insert({memory_id:m.id,kind:"photo",path:p,thumb_path:p,sort:0}))}));
  const abre=async(w,h,dedo)=>{const x=await nav.newContext({viewport:{width:w,height:h},hasTouch:dedo,isMobile:dedo,locale:"pt-BR",serviceWorkers:"block",deviceScaleFactor:FOTOS?2:1}),p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    await p.route(/fonts\.g|openstreetmap|openfreemap/,r=>process.env.FONTE&&/fonts\.g/.test(r.request().url())?r.continue():r.abort());
    await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").waitFor();
    await passa(p,1e9,1e9);await p.evaluate(i=>irPara(i),l);await p.waitForFunction(()=>S.g&&S.ready);await p.waitForTimeout(700);await p.click('.tb[data-tab="mem"]');await p.locator(".gcard").first().waitFor();await p.waitForTimeout(1200);return p};
  const foto=async(p,n)=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,"folhas-"+n+".png")})}};
  // Os gestos são conferidos com a passagem automática parada; ela tem o teste dela no fim.
  const passa=(p,fica,mexeu)=>p.evaluate(([a,b])=>{PASSA.fica=a;PASSA.mexeu=b;passaEm.clear()},[fica,mexeu]);
  // A folha que está à vista, o que a etiqueta diz e qual miniatura está marcada.
  const vez=p=>p.evaluate(()=>{const g=document.querySelector(".gcard"),r=g.querySelector(".folhas"),q=r.getBoundingClientRect(),v=[...r.children].filter(f=>Math.abs(f.getBoundingClientRect().left-q.left)<2);return [v.map(f=>f.ariaLabel).join(),g.querySelector(".gs.vez")===v[0],g.querySelector(".ct b").textContent,[...g.querySelectorAll(".lg small")].filter(x=>getComputedStyle(x).visibility==="visible").map(x=>x.textContent).join(),[...g.querySelectorAll(".minis button")].findIndex(b=>b.matches(".on"))]});
  const NOME="Uma semana na praia",CAPA=["Abrir "+NOME,true,NOME,"14 nov a 20 nov · 7 memórias dentro · 6 fotos",-1],na=(i,t=DENTRO[i])=>[t,true,NOME,`Dia ${i+1} · ${t}`,i],aberta=p=>p.locator(".full:not(#porta):not(.indo)").count();
  const meio=p=>p.evaluate(()=>{const r=document.querySelector(".gcard .cover").parentElement.parentElement.getBoundingClientRect();return [r.left+r.width/2,r.top+80,r.width]});

  const altura=(p,em)=>p.locator(".gcard").first().locator(em).evaluate(e=>{const r=e.getBoundingClientRect();return r.top+r.height/2});
  const p=await abre(390,844,true),cdp=await p.context().newCDPSession(p),larga=()=>p.evaluate(()=>{const e=document.querySelector("#v-mem");return e.scrollWidth-e.clientWidth});
  const dedo=async(dx,dy=0,em)=>{const [x,y0]=await meio(p),x0=x-dx/2,y=em?await altura(p,em):y0,t=(type,a,b)=>cdp.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x:a,y:b}]});await t("touchStart",x0,y);for(let i=1;i<=10;i++){await t("touchMove",x0+dx*i/10,y+dy*i/10);await p.waitForTimeout(16)}await t("touchEnd");await p.waitForTimeout(900)};
  await foto(p,"capa");A.deepEqual(await vez(p),CAPA);A.equal(await larga(),0);
  const alt=await p.locator(".gcard").first().evaluate(e=>e.offsetHeight);
  await dedo(-200);A.deepEqual(await vez(p),na(0));await dedo(-200);A.deepEqual(await vez(p),na(1));await foto(p,"dedo");
  A.equal(await aberta(p),0,"arrastar não abre a memória");A.equal(await p.locator(".gcard").first().evaluate(e=>e.offsetHeight),alt,"o cartão não muda de tamanho");
  await dedo(200);A.deepEqual(await vez(p),na(0));
  // Dedo para cima em cima do cartão rola a aba, sem trocar a folha.
  await dedo(0,-150);A.ok(await p.evaluate(()=>document.querySelector("#v-mem").scrollTop)>60);A.deepEqual(await vez(p),na(0));await p.evaluate(()=>{document.querySelector("#v-mem").scrollTop=0});
  // Miniaturas: levam direto, a da vez fica à vista, e tocar nela de novo volta para a capa.
  const mini=i=>p.locator(".gcard").first().locator(".minis button").nth(i);
  await mini(6).tap();await p.waitForTimeout(1300);A.deepEqual(await vez(p),na(6));A.ok(await mini(6).evaluate(b=>{const a=b.getBoundingClientRect(),r=b.parentElement.getBoundingClientRect();return a.left>=r.left&&a.right<=r.right+1}));await foto(p,"ultima");
  await dedo(-200);A.deepEqual(await vez(p),CAPA,"depois da última volta para a capa");A.equal(await p.locator(".folhas").first().evaluate(e=>e.scrollLeft),0);await dedo(200);A.deepEqual(await vez(p),CAPA);
  // Na parte branca também desliza, sem abrir nada. Com a fileira maior que o cartão, arrastar as miniaturas rola a fileira.
  await dedo(-200,0,".ct");A.deepEqual(await vez(p),na(0));await dedo(-200,0,".ct");A.deepEqual(await vez(p),na(1));await dedo(200,0,".ct");A.deepEqual(await vez(p),na(0));
  const fila=()=>p.locator(".minis").first().evaluate(e=>e.scrollLeft),antes=await fila();await dedo(-120,0,".minis");A.ok(await fila()>antes);A.deepEqual(await vez(p),na(0));A.equal(await aberta(p),0);
  await dedo(0,-150,".ct");A.ok(await p.evaluate(()=>document.querySelector("#v-mem").scrollTop)>60);A.deepEqual(await vez(p),na(0));await p.evaluate(()=>{document.querySelector("#v-mem").scrollTop=0});
  await mini(6).tap();await p.waitForTimeout(1300);A.deepEqual(await vez(p),na(6));
  await mini(3).tap();await p.waitForTimeout(1300);A.deepEqual(await vez(p),na(3));A.equal(await p.locator(".gcard").first().evaluate(e=>e.offsetHeight),alt,"título comprido não muda o tamanho");await foto(p,"longo");await mini(3).tap();await p.waitForTimeout(1300);A.deepEqual(await vez(p),CAPA);
  // Dado novo, troca de aba e virar a tela não tiram a pessoa da folha.
  await mini(2).tap();await p.waitForTimeout(1000);await p.evaluate(()=>{S.mems.find(m=>m.title==="Feira").title="Feira de domingo";renderMem()});A.deepEqual(await vez(p),na(2,"Noite no quiosque"));
  await p.tap('.tb[data-tab="retro"]');await p.waitForTimeout(900);await p.tap('.tb[data-tab="mem"]');await p.waitForTimeout(1000);A.deepEqual(await vez(p),na(2));
  await p.setViewportSize({width:844,height:390});await p.waitForTimeout(500);A.deepEqual(await vez(p),na(2));await p.setViewportSize({width:390,height:844});await p.waitForTimeout(500);A.deepEqual(await vez(p),na(2));
  // Tocar na foto de dentro, no nome ou na capa abre sempre a memória maior, e a volta é para a mesma folha.
  const maior=async q=>{await q.getByText("7 memórias dentro",{exact:true}).waitFor();await q.waitForTimeout(600);A.equal(await aberta(q),1);await q.locator(".full:not(#porta) #bk").click();await q.waitForTimeout(700)};
  await p.locator(".gs.vez").first().tap();await maior(p);A.deepEqual(await vez(p),na(2));await p.locator(".gcard .ct").first().tap();await maior(p);A.deepEqual(await vez(p),na(2));
  await mini(2).tap();await p.waitForTimeout(1000);await p.locator(".gs.vez").first().tap();await maior(p);A.deepEqual(await vez(p),CAPA);
  // A vazia continua abrindo.
  await p.locator(".gcard",{hasText:"Ainda vazia"}).tap();await p.locator(".full .empty").waitFor();await p.locator(".full:not(#porta) #bk").tap();await p.waitForTimeout(600);
  // Sozinho: passa da capa para a primeira, segue, dá a volta e para quando alguém mexe ou abre alguma coisa por cima.
  const ate=async(x,ms=6000)=>{const f=Date.now()+ms;for(;;){const v=await vez(p);if(v[4]===x&&v[1]&&v[0].split(",").length===1)return Date.now();if(Date.now()>f)A.deepEqual(v,x<0?CAPA:na(x));await p.waitForTimeout(80)}};
  await passa(p,300,300);await p.waitForTimeout(1500);A.deepEqual(await vez(p),CAPA,"fora da vista não passa");await p.evaluate(()=>{document.querySelector("#v-mem").scrollTop=0});
  await passa(p,1400,3500);const t0=await ate(0),t1=await ate(1);A.ok(t1-t0>1100&&t1-t0<3000,"fica um tempo em cada: "+(t1-t0));
  await p.evaluate(()=>{renderMem()});await ate(2);
  await p.locator(".gcard .ct").first().tap();await p.getByText("7 memórias dentro",{exact:true}).waitFor();await p.waitForTimeout(600);const parado=(await vez(p))[4];await p.waitForTimeout(4200);A.equal((await vez(p))[4],parado,"com a memória maior aberta fica parado");
  await p.locator(".full:not(#porta) #bk").tap();await p.waitForTimeout(700);await passa(p,1400,3500);await mini(5).tap();const mx=Date.now();await ate(5);await ate(6);A.ok(Date.now()-mx>3000,"quem mexe ganha mais tempo");
  await ate(-1);A.equal(await p.locator(".folhas").first().evaluate(e=>e.scrollLeft),0);await ate(0);
  await p.evaluate(()=>{semMovimento=true});const quieto=(await vez(p))[4];await p.waitForTimeout(2500);A.equal((await vez(p))[4],quieto,"com movimento reduzido não passa");await p.evaluate(()=>{semMovimento=false});await passa(p,1e9,1e9);if((await vez(p))[4]===1){await mini(1).tap();await p.waitForTimeout(1000)}
  await p.evaluate(()=>mudaAparencia("escuro"));await mini(1).tap();await p.waitForTimeout(1000);await foto(p,"escuro");await p.close();

  // No computador: arrastar com o mouse passa uma folha e não abre; clicar abre. Com Tab, a folha que recebe o foco aparece.
  for(const [w,h] of [[1180,820],[320,568]]){const q=await abre(w,h,false),[x,y,larg]=await meio(q);
    const arrasta=async(dx,em)=>{const y1=em?await altura(q,em):y;await q.mouse.move(x,y1);await q.mouse.down();await q.mouse.move(x+dx,y1+3,{steps:8});await q.mouse.up();await q.waitForTimeout(1000)};
    A.deepEqual(await vez(q),CAPA);await arrasta(-larg*.3);A.deepEqual(await vez(q),na(0));await arrasta(-larg*.3);A.deepEqual(await vez(q),na(1));A.equal(await aberta(q),0);await q.mouse.move(x,y);await q.mouse.down();await q.mouse.move(x-20,y,{steps:4});await q.waitForTimeout(350);await q.mouse.up();await q.waitForTimeout(900);A.deepEqual(await vez(q),na(1),"arrasto curto e devagar volta");await arrasta(larg*.3);A.deepEqual(await vez(q),na(0));await foto(q,"mouse-"+w);
    A.equal(await q.evaluate(()=>{const e=document.querySelector("#v-mem");return e.scrollWidth-e.clientWidth}),0);
    await q.locator(".gs.vez").first().focus();await q.keyboard.press("Tab");await q.waitForTimeout(900);A.deepEqual(await vez(q),na(1));
    await q.mouse.click(x,y);await maior(q);A.deepEqual(await vez(q),na(1));
    if(w>1000){await q.evaluate(()=>{document.querySelector("#v-mem").scrollTop=250});await q.waitForTimeout(200);await arrasta(-larg*.3,".ct");A.deepEqual(await vez(q),na(2));await arrasta(-larg*.3,".minis");A.deepEqual(await vez(q),na(3),"fileira que cabe também passa a foto")}
    await q.locator(".gcard").first().locator(".minis button").nth(6).click();await q.waitForTimeout(1300);await q.evaluate(()=>{document.querySelector("#v-mem").scrollTop=0});await q.waitForTimeout(200);await arrasta(-larg*.3);A.deepEqual(await vez(q),CAPA);await arrasta(-larg*.3);A.deepEqual(await vez(q),na(0));A.equal(await aberta(q),0);await q.close()}
  A.deepEqual(erros,[]);
});
