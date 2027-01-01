// O movimento aparece em todo celular, inclusive nos que pedem para reduzir animações, e dá para desligar no perfil.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3007),SITE=`http://127.0.0.1:${PORTA}/${process.env.PASTA||"grupos"}/`,FOTOS=process.env.FOTOS;
const id=Date.now().toString(36),cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),ok=r=>{A.equal(r.error,null,r.error?.message);return r.data};
for(const [ap,pede] of [["iPhone 13","reduce"],["Pixel 7","reduce"],["iPhone 13","no-preference"]])test(`${ap}, ${pede}`,{timeout:90000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`mov-${id}-${Math.random().toString(36).slice(2,7)}@exemplo.test`,u=ok(await cli(SECRET).auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"}));ok(await c.from("profiles").insert({id:u.id,name:"Nina",username:"n."+Math.random().toString(36).slice(2,12)}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nina e Téo",p_color:"sun",p_description:null}));
  ok(await c.from("items").insert(["Ver o pôr do sol","Jantar no japonês"].map(title=>({listinha_id:l,title}))));ok(await c.from("memories").insert({listinha_id:l,title:"Praia",date:"2026-11-02"}));
  const x=await nav.newContext({...devices[ap],reducedMotion:pede,serviceWorkers:"block",locale:"pt-BR"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());
  // Conta toda animação que começa de verdade.
  await x.addInitScript(()=>{window.N=[];const a=Element.prototype.animate;Element.prototype.animate=function(k,o){window.N.push((this.className?.baseVal??this.className)||this.id||this.tagName);return a.call(this,k,o)}});
  const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.message));
  const mexe=async(nome,f,quem)=>{await p.waitForTimeout(700);await p.evaluate(()=>N=[]);await f();await p.waitForTimeout(170);if(FOTOS&&pede==="reduce")await p.screenshot({path:`${FOTOS}/${ap.replace(" ","")}-${nome}.png`});await p.waitForTimeout(450);const n=await p.evaluate(()=>N);A.ok(quem?n.some(v=>quem.test(v)):n.length,`sem movimento em: ${nome} (${n})`)};
  const b=n=>p.getByRole("button",{name:n,exact:true}),fecha=()=>b("Fechar").tap();
  if(FOTOS)fs.mkdirSync(FOTOS,{recursive:true});
  await p.goto(SITE);A.equal(await p.evaluate(()=>matchMedia("(prefers-reduced-motion: reduce)").matches),pede==="reduce");
  await p.fill("#em",email);await p.fill("#pw","senha-de-teste");await b("Entrar").tap();await p.locator(".alb.meio").waitFor();await p.waitForTimeout(1500);
  await mexe("abrir-listinha",()=>p.locator(".alb.meio .capa").tap(),/^hf/);
  await mexe("abrir-sortear",()=>p.tap("#fSort"),/sheet/);await mexe("sortear",()=>b("Sortear").tap());await p.locator("#bora").waitFor();await mexe("fechar-sortear",fecha,/sheet/);
  await mexe("baloes",()=>p.tap("#btnMais"));await mexe("opcoes",()=>p.tap("#fNew"),/^uma/);await mexe("nova-ideia",()=>p.tap("#uma"),/sheet/);await mexe("fechar-ideia",fecha,/sheet/);
  await p.tap("#btnMais");await mexe("nova-memoria",()=>p.tap("#fNewM"),/sheet/);await fecha();
  await mexe("abrir-ideia",()=>p.locator(".it .itb").first().tap(),/sheet/);await fecha();
  for(const a of ["mapa","mem","retro"])await mexe("aba-"+a,()=>p.tap(`[data-tab="${a}"]`));
  await p.tap('[data-tab="mem"]');await mexe("abrir-memoria",()=>p.locator("#v-mem [data-mem]").first().tap(),/^pg/);await mexe("fechar-memoria",()=>p.tap("#bk"),/full/);
  await p.waitForFunction(()=>!document.querySelector(".indo,.vfoto,.saindo"));await mexe("fechar-direto",()=>p.tap("#btnVolta"),/^tela livro/);
  await p.waitForFunction(()=>!fimAbre);await p.locator(".alb.meio [data-l]").tap();await p.waitForFunction(()=>!livro.hidden&&!fimAbre);await mexe("fechar-listinha",()=>p.tap("#btnVolta"),/^hf/);
  // Transições de estilo também valem
  A.notEqual(await p.evaluate(()=>getComputedStyle(document.querySelector(".incl")).transitionDuration),"0s");
  // Desligar no perfil para tudo, e continua assim depois de recarregar
  await p.tap("#btnEu");await p.locator("#mv").uncheck();await fecha();await p.reload();await p.locator(".alb.meio").waitFor();await p.evaluate(()=>N=[]);await p.locator(".alb.meio .capa").tap();await p.locator(".it").first().waitFor();await p.tap("#fSort");await p.waitForTimeout(400);A.deepEqual(await p.evaluate(()=>N),[]);
  A.deepEqual(erros,[]);
});
