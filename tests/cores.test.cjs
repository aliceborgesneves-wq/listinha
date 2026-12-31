// As cores das listinhas: criar com cada uma, trocar pela folha, e a volta atrás do banco. Com FOTOS=pasta guarda as telas.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {chromium}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3031),FOTOS=process.env.FOTOS,id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const NOVAS=["rosa","laranja","pessego","pistache","verdinho","ceu","lilas","cinza"];
test("cores das listinhas",{timeout:90000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`cor-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"cor"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"sun"}));
  for(const k of NOVAS)ok(await c.rpc("create_listinha",{p_name:"Cor "+k,p_color:k}));
  A.equal((await c.rpc("create_listinha",{p_name:"Errada",p_color:"neon"})).error?.code,"23514");
  const p=await (await nav.newContext({viewport:{width:360,height:740},hasTouch:true,isMobile:true,locale:"pt-BR",serviceWorkers:"block"})).newPage();p.on("pageerror",e=>erros.push(e.message));await p.route(/fonts\.g|openstreetmap|openfreemap/,r=>r.abort());
  await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio").waitFor();
  // Cada cor tem fundo próprio: se faltar no estilo, cai na cor de reserva e repete.
  const tons=await p.evaluate(()=>CORES.map(([k])=>{const e=document.createElement("i");e.className=cor(k);document.body.append(e);const s=getComputedStyle(e),r=["--k","--kl","--kd"].map(v=>s.getPropertyValue(v)).join();e.remove();return r}));
  A.equal(tons.length,12);A.equal(new Set(tons).size,12);
  await p.evaluate(i=>{fechaTudo();openListaForm(S.lists.find(x=>x.id===i))},l);await p.locator(".cores button").nth(11).waitFor();await p.waitForTimeout(600);
  const cabe=await p.evaluate(()=>{const g=document.querySelector(".cores"),r=g.getBoundingClientRect();return[...g.children].every(b=>{const q=b.getBoundingClientRect();return q.left>=r.left-1&&q.right<=r.right+1&&q.width===44})&&g.children.length});A.equal(cabe,12);
  await p.getByRole("button",{name:"Lilás",exact:true}).click();if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.waitForTimeout(400);await p.screenshot({path:path.join(FOTOS,"cor-folha.png")})}
  await p.click("#sv");await p.locator(".prev").waitFor({state:"detached"});A.equal(ok(await c.from("listinhas").select("color").eq("id",l))[0].color,"lilas");
  await p.locator(".alb.cor-lilas .capa").first().waitFor();await p.waitForTimeout(900);if(FOTOS)await p.screenshot({path:path.join(FOTOS,"cor-inicio.png")});
  await p.evaluate(i=>irPara(i),l);await p.waitForFunction(()=>document.body.className==="cor-lilas"&&S.ready);await p.waitForTimeout(1200);if(FOTOS)await p.screenshot({path:path.join(FOTOS,"cor-lista.png")});
  A.deepEqual(erros,[]);
});
