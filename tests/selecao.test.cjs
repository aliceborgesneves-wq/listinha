// Segurar ou tocar rápido não marca texto de azul; escrever e copiar continuam funcionando. Com toque de verdade.
const test=require("node:test"),A=require("node:assert/strict"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3053,id=Date.now().toString(36),SENHA="senha-de-teste",email=`sel-${id}@exemplo.test`;
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("nada fica marcado de azul",{timeout:60000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const u=ok(await cli(SECRET).auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:"Ana",username:"s_"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Família",p_color:"mint"}));
  ok(await c.from("items").insert({listinha_id:l,title:"Piquenique",notes:"Levar canga"}));ok(await c.from("memories").insert({id:uuid(),listinha_id:l,title:"Domingo bom",date:"2026-05-02"}));
  const x=await nav.newContext({...devices["iPhone 13"],locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());
  const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
  await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").waitFor();await p.waitForTimeout(1500);
  const s=await x.newCDPSession(p),toque=(type,x,y)=>s.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x,y}]});
  const segura=async q=>{const b=await p.locator(q).first().boundingBox();await toque("touchStart",b.x+Math.min(b.width/2,60),b.y+b.height/2);await p.waitForTimeout(900);const m=await p.evaluate(()=>String(getSelection()));await toque("touchEnd");await p.waitForTimeout(200);return m};
  // O navegador do teste não marca texto ao segurar, como o iPhone faz. Dois cliques marcam, e servem de prova.
  const dois=async q=>{const b=await p.locator(q).first().boundingBox();await p.mouse.dblclick(b.x+b.width/2,b.y+b.height/2);const m=await p.evaluate(()=>{const m=String(getSelection());getSelection().removeAllRanges();return m});return m};
  // O iPhone marca o texto mais perto, então nenhum texto da tela pode aceitar a marcação.
  const solto=()=>p.evaluate(()=>{const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),r=[];for(let n;n=w.nextNode();){const e=n.parentElement;if(n.data.trim()&&e.checkVisibility()&&!e.closest("script,style,input,textarea,.copia")&&getComputedStyle(e).userSelect!=="none")r.push(n.data.trim().slice(0,30))}return r});
  const limpo=async(onde,...qs)=>{for(const q of qs)A.equal(await segura(q),"",`${onde}: segurar ${q}`);A.deepEqual(await solto(),[],onde)};
  await limpo("início",".alb.meio .capa");await p.locator(".exb .um").click();await p.locator(".exc p").waitFor();await p.waitForTimeout(500);await limpo("excluir",".exc b",".exc p");
  await p.getByRole("button",{name:"Deixa quieto"}).click();await p.locator(".exv").waitFor({state:"detached"});await p.locator(".alb.meio .capa").click();await p.locator("#v-lista .it").first().waitFor();await p.waitForTimeout(900);
  await limpo("ideias","#titulo","#v-lista .it");
  await p.evaluate(()=>document.querySelector(".det")||openItem(S.items[0].id));await p.locator(".det .copia").waitFor();await p.waitForTimeout(600);await limpo("ideia aberta",".det dt");
  A.notEqual((await dois(".det .copia")).trim(),"","a observação ainda se copia");A.equal(await dois(".det dt"),"");
  await p.locator("#ed").click();await p.locator("#no").waitFor();await p.waitForTimeout(600);A.equal(await p.evaluate(()=>{const n=document.querySelector("#no");n.focus();n.select();return getComputedStyle(n).userSelect+n.value.slice(n.selectionStart,n.selectionEnd)}),"textLevar canga");
  await p.keyboard.press("Escape");await p.waitForTimeout(600);
  await p.locator('.tb[data-tab="mem"]').click();await p.locator(".regua").waitFor();await p.waitForTimeout(900);await limpo("memórias","#v-mem .tgr span",".sec",".rm");
  await p.locator('.tb[data-tab="retro"]').click();await p.locator("#play").waitFor();await p.waitForTimeout(900);await limpo("retrô","#v-retro .tgr span",".stat span");A.equal(await dois("#v-retro .tgr span"),"");
  await p.locator("#play").click();await p.locator(".cpa h2").waitFor();await p.waitForTimeout(500);await limpo("stories",".cpa h2");
  for(let i=0;i<2;i++)await p.touchscreen.tap(330,500);A.equal(await p.evaluate(()=>String(getSelection())),"");
  A.deepEqual(erros,[]);
});
