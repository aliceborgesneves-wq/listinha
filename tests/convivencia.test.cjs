// O site atual e a versão em grupos no mesmo banco: a conta do casal segue com as linhas de hoje, e ninguém mais as vê.
const test=require("node:test"),A=require("node:assert/strict"),{randomUUID:uuid}=require("node:crypto"),{execFileSync}=require("node:child_process");
const {createClient}=require("@supabase/supabase-js"),{URL_,PUB,SECRET,DB}=require("./local.cjs");
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET);
const sql=q=>execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atqc",q],{encoding:"utf8"}).trim();
const ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const JPG=Buffer.from("/9j/2Q==","base64"),TABELAS=["categories","items","memories","media","settings"];
async function conta(email){await adm.auth.admin.createUser({email,password:"senha-de-teste",email_confirm:true});
  const c=cli(PUB);c.uid=ok(await c.auth.signInWithPassword({email,password:"senha-de-teste"})).user.id;return c}
const sobe=(c,p,tipo="image/jpeg")=>c.storage.from("media").upload(p,JPG,{contentType:tipo});
test("convivência, entrada das memórias e volta",async()=>{
  sql("delete from public.memories where listinha_id is null; delete from public.items where listinha_id is null; delete from public.categories where listinha_id is null; delete from public.settings");
  const casal=await conta("casal@listinha.app"),k=uuid().slice(0,8),a=await conta(`um-${k}@exemplo.test`),b=await conta(`dois-${k}@exemplo.test`),x=await conta(`fora-${k}@exemplo.test`);
  for(const [c,n] of [[a,"Um"],[b,"Dois"],[x,"Fora"]])ok(await c.from("profiles").insert({id:c.uid,name:n,username:n.toLowerCase()+"_"+k}));
  // Site atual: cria, edita, troca capa, manda foto e vídeo
  const cat=uuid(),it=uuid(),m=uuid(),md=uuid(),p=`2026/12/${uuid()}.jpg`,t=`2026/12/${uuid()}.jpg`,solto=`2026/12/${uuid()}.mp4`;
  ok(await casal.from("categories").upsert({id:cat,name:"Passeios"}));ok(await casal.from("items").upsert({id:it,title:"Praia",category_id:cat,suggested_by:"a"}));
  ok(await casal.from("items").update({notes:"levar canga"}).eq("id",it));
  ok(await casal.from("memories").upsert({id:m,title:"Praia",item_id:it,category_id:cat,created_at:"2026-12-02T00:00:00+00:00"}));
  ok(await sobe(casal,p));ok(await sobe(casal,t));ok(await sobe(casal,solto,"video/mp4"));
  ok(await casal.from("media").insert({id:md,memory_id:m,kind:"photo",path:p,thumb_path:t}));ok(await casal.from("settings").upsert({id:"capas",value:{[m]:{p,x:1}}}));
  const conta1=async(c,n,q)=>{for(const tb of TABELAS)A.equal(ok(await c.from(tb).select("*")).length,n,tb+" "+q)};
  await conta1(casal,1,"casal");ok(await casal.storage.from("media").createSignedUrl(p,60));
  ok(await casal.storage.from("media").remove([solto]));A.equal(sql(`select count(*) from storage.objects where name='${solto}'`),"0");
  // Contas novas não veem nem mexem em nada disso
  for(const c of [a,x]){for(const tb of TABELAS.slice(1))A.equal(ok(await c.from(tb).select("*")).length,0,tb);A.equal(ok(await c.from("categories").select("*").eq("id",cat)).length,0);
    A.ok((await c.storage.from("media").download(p)).error);await c.storage.from("media").remove([p]);A.equal(sql(`select count(*) from storage.objects where name='${p}'`),"1");
    A.ok((await c.from("items").insert({title:"sem listinha"})).error);A.ok((await c.from("settings").insert({id:"z",value:{}})).error);A.ok((await sobe(c,`2026/12/${uuid()}.jpg`)).error);
    A.ok((await c.from("media").insert({memory_id:m,kind:"photo",path:p})).error);A.equal(ok(await c.from("items").update({title:"x"}).eq("id",it).select()).length,0)}
  // A conta do casal não entra nos grupos
  A.ok((await casal.from("profiles").insert({id:casal.uid,name:"C",username:"c_"+k})).error);A.match((await casal.rpc("create_listinha",{p_name:"x"})).error.message,/SEM_PERFIL/);
  const g=ok(await x.rpc("create_listinha",{p_name:"Teste"}));ok(await x.from("items").insert({listinha_id:g,title:"Do teste"}));
  A.equal(ok(await casal.from("items").select("*")).length,1);A.ok((await casal.from("items").insert({listinha_id:g,title:"x"})).error);A.ok((await sobe(casal,`${g}/${uuid()}.jpg`)).error);
  A.ok((await a.rpc("adopt_legacy",{a:a.uid,b:b.uid,p_name:"x"})).error);
  // Entrada das memórias
  const l=sql(`select private.adopt_legacy('${a.uid}','${b.uid}','Alice e Lucas')`);
  for(const c of [a,b]){const i=ok(await c.from("items").select("*"))[0];A.deepEqual([i.title,i.notes,i.suggested_ids,i.suggested_by],["Praia","levar canga",[a.uid],null]);
    const mm=ok(await c.from("memories").select("*"))[0];A.equal(new Date(mm.created_at).toISOString(),"2026-12-02T00:00:00.000Z");A.deepEqual(mm.cover,{p,x:1});ok(await c.storage.from("media").createSignedUrl(p,60))}
  A.equal(ok(await x.from("memories").select("*")).length,0);A.ok((await x.storage.from("media").download(p)).error);
  for(const tb of TABELAS.slice(0,4))A.equal(ok(await casal.from(tb).select("*")).length,0,tb);
  A.ok((await casal.storage.from("media").download(p)).error);await casal.storage.from("media").remove([p]);A.equal(sql(`select count(*) from storage.objects where name='${p}'`),"1");
  // Apagar no grupo uma foto que veio do site atual apaga o arquivo também
  const m2=uuid(),p2=`${l}/${uuid()}.jpg`;ok(await b.from("memories").insert({id:m2,listinha_id:l,title:"Depois"}));ok(await sobe(b,p2));ok(await b.from("media").insert({memory_id:m2,kind:"photo",path:p2}));
  ok(await b.from("media").update({sort:3}).eq("id",md));
  // Volta: o site atual enxerga tudo de novo, inclusive o que entrou depois
  sql(`select private.return_legacy('${l}','${a.uid}','${b.uid}')`);
  A.deepEqual(ok(await casal.from("memories").select("title").order("title")).map(r=>r.title),["Depois","Praia"]);A.equal(ok(await casal.from("items").select("*"))[0].suggested_by,"a");
  for(const f of [p,p2])ok(await casal.storage.from("media").createSignedUrl(f,60));
  A.equal(ok(await a.from("memories").select("*")).length,0);A.ok((await a.storage.from("media").download(p)).error);
  const l2=sql(`select private.adopt_legacy('${a.uid}','${b.uid}','Alice e Lucas')`);A.notEqual(l,l2);
  ok(await b.from("media").delete().eq("id",md));ok(await b.storage.from("media").remove([p,t]));A.equal(sql(`select count(*) from storage.objects where name in ('${p}','${t}')`),"0");
  sql(`delete from public.listinhas where id in ('${l}','${l2}','${g}')`);
});
