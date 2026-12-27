// A página que está no ar hoje, sem mudar nada, funcionando sobre o banco já atualizado, no mesmo endereço da versão nova.
const test=require("node:test"),A=require("node:assert/strict"),path=require("node:path"),{execFileSync}=require("node:child_process");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js"),{URL_,SECRET,DB}=require("./local.cjs"),servidor=require("./servidor.cjs");
const sql=q=>execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atqc",q],{encoding:"utf8"}).trim();
test("site atual segue funcionando ao lado do novo",{timeout:60000},async t=>{
  const s=createClient(URL_,SECRET,{auth:{persistSession:false}});await s.auth.admin.createUser({email:"casal@listinha.app",password:"senha-de-teste",email_confirm:true});
  sql("delete from public.memories where listinha_id is null; delete from public.items where listinha_id is null; delete from public.categories where listinha_id is null; insert into public.categories(name) values('Passeios'); insert into public.items(title,suggested_by,category_id) select 'Ideia antiga','b',id from public.categories where listinha_id is null; insert into public.memories(title) values('Memória antiga'); insert into public.settings values('nomes','{\"a\":\"Um\",\"b\":\"Dois\"}') on conflict (id) do update set value=excluded.value");
  const srv=await servidor(3001),nav=await chromium.launch();t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const c=await nav.newContext({...devices["iPhone 13"],locale:"pt-BR"});await c.route(/fonts\.g|openstreetmap|komoot/,r=>r.abort());
  const p=await c.newPage(),erros=[];p.setDefaultTimeout(6000);p.on("pageerror",e=>erros.push(e.message));
  const entra=async()=>{await p.goto("http://127.0.0.1:3001/")};
  await entra();await p.fill("#pw","senha-de-teste");await p.keyboard.press("Enter");await p.getByText("Ideia antiga").first().waitFor();
  await p.locator("#fabs button").last().click();await p.locator("input.t").first().fill("Ideia de hoje");await p.click("#sv");await p.getByText("Ideia de hoje").first().waitFor();
  A.equal(sql("select count(*) from public.items where listinha_id is null and title='Ideia de hoje'"),"1");
  // A versão nova, no mesmo aparelho, pede a conta própria e não mostra nada do casal
  const n=await c.newPage();await n.goto("http://127.0.0.1:3001/grupos/");await n.getByRole("button",{name:"Criar uma conta"}).waitFor();A.equal(await n.getByText("Ideia antiga").count(),0);
  await n.evaluate(()=>navigator.serviceWorker.ready);await n.reload();await n.getByRole("button",{name:"Criar uma conta"}).waitFor();
  const cs=await n.evaluate(()=>caches.keys());A.ok(cs.some(k=>k.startsWith("grupos-"))&&cs.some(k=>!k.startsWith("grupos-")),cs.join());
  // A senha do casal não abre a versão nova
  await n.fill("#em","casal@listinha.app");await n.fill("#pw","senha-de-teste");await n.getByRole("button",{name:"Entrar",exact:true}).click();await n.getByText("A conta compartilhada só abre").waitFor();A.equal(await n.getByText("Ideia antiga").count(),0);
  await entra();await p.getByText("Ideia de hoje").first().waitFor();await p.click('[data-tab="mem"]');await p.getByText("Memória antiga").first().waitFor();
  A.deepEqual(erros,[]);
});
