// Procurar sem corte, tela de trás parada com folha aberta e a cor que o iPhone usa atrás do relógio sem piscar.
// Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3061),FOTOS=process.env.FOTOS,id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("procurar e botões do topo",{timeout:90000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`busca-${id}@exemplo.test`,u=ok(await cli(SECRET).auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true,user_metadata:{tutorial:"visto"}})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"bus"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"rosa"}));ok(await c.from("items").insert(["Trilha","Praia","Hot yoga","Cinema"].map(title=>({listinha_id:l,title}))));
  const x=await nav.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,locale:"pt-BR",serviceWorkers:"block",deviceScaleFactor:FOTOS?2:1}),p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
  // O app na tela de início do iPhone: só nele a cor da página é repintada.
  await p.addInitScript(()=>Object.defineProperty(navigator,"standalone",{get:()=>true}));
  await p.route(/fonts\.g|openstreetmap|openfreemap/,r=>r.abort());
  await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").waitFor();
  const foto=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,"busca-"+n+".png")})}};
  // Toca e mede a cada quadro: claridade da cor da página e a posição da tela de trás (a faixa de teste ocupa 25px).
  const mede=(em,tela)=>p.evaluate(async([em,tela])=>{const cv=document.createElement("canvas").getContext("2d",{willReadFrequently:true}),luz=()=>{cv.clearRect(0,0,1,1);cv.fillStyle=getComputedStyle(document.documentElement).backgroundColor;cv.fillRect(0,0,1,1);const d=cv.getImageData(0,0,1,1).data;return d[3]<255?-1:Math.round((d[0]+d[1]+d[2])/3)};
    const q=document.querySelector(tela),l=[luz()],lado=new Set;document.querySelector(em).click();const t=performance.now();while(performance.now()-t<1100){await new Promise(requestAnimationFrame);l.push(luz());const r=q.getBoundingClientRect();lado.add([r.x,r.y,r.width,r.height].join())}
    return {l,lado:[...lado]}},[em,tela]);
  const desce=l=>l.every((v,i)=>v>=0&&(!i||v<=l[i-1]+1)),sobe=l=>l.every((v,i)=>v>=0&&(!i||v>=l[i-1]-1));
  const abreFecha=async(em,tela,n)=>{const a=await mede(em,tela);await foto(n);A.ok(desce(a.l)&&a.l.at(-1)<a.l[0]-40,n+": o topo só escurece "+a.l);A.deepEqual(a.lado,["0,25,390,819"],n+": a tela de trás não se mexe");
    const f=await mede(".ov:not(.indo) .x",tela);A.ok(sobe(f.l),n+": o topo só clareia "+f.l);A.equal(f.l.at(-1),a.l[0]);A.deepEqual(f.lado,["0,25,390,819"])};
  await p.waitForTimeout(1000);for(const [em,n] of [["#v-hub .ord","ordem"],["#v-hub .sino","avisos"]])if(await p.locator(em).count())await abreFecha(em,"#v-hub",n);
  await p.evaluate(i=>irPara(i),l);await p.waitForFunction(()=>S.g&&S.ready);await p.waitForTimeout(1500);
  for(const tab of ["lista","mem","retro"]){if(tab!=="lista"){await p.click(`.tb[data-tab="${tab}"]`);await p.waitForTimeout(1200)}
    await abreFecha("#btnBusca","#livro","procurar-"+tab);await abreFecha("#btnAjustes","#livro","ajustes-"+tab)}
  // O contorno do campo (2,5px mais 2px de folga) cabe inteiro na folha, e ela não muda de altura com os resultados.
  await p.click("#btnBusca");await p.waitForTimeout(900);
  const caixa=()=>p.evaluate(()=>{const s=document.querySelector(".ov .sb").getBoundingClientRect(),q=document.querySelector("#q").getBoundingClientRect();return {cima:q.top-s.top,lado:q.left-s.left,fim:q.bottom,alto:document.querySelector(".ov .sheet").offsetHeight}});
  const a=await caixa();A.equal(await p.evaluate(()=>document.activeElement.id),"q");A.ok(a.cima>=5&&a.lado>=5,JSON.stringify(a));A.ok(a.fim<844-340,"o campo fica acima do teclado");
  await p.fill("#q","zzz");A.deepEqual(await caixa(),a);await p.fill("#q","a");await p.locator("#rs .itb").first().waitFor();A.deepEqual(await caixa(),a);await foto("resultados");
  await p.click(".ov .x");await p.waitForTimeout(700);
  await p.evaluate(()=>mudaAparencia("escuro"));await p.waitForTimeout(1000);await p.click("#btnBusca");await p.waitForTimeout(1100);await foto("escuro");
  A.deepEqual(erros,[]);
});
