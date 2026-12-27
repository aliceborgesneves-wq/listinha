// Chama o servidor direto, sem passar pelas telas: esconder um botão nunca é a proteção.
// Rodar com o banco local ligado: npm run test:permissoes
const test=require("node:test"),A=require("node:assert/strict"),{randomUUID:uuid}=require("node:crypto");
const {execFileSync}=require("node:child_process");
const {createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET,DB}=require("./local.cjs");
const adm=createClient(URL_,SECRET,{auth:{persistSession:false}});
const sql=q=>execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atqc",q],{encoding:"utf8"}).trim();
const ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
const err=(r,m)=>{A.ok(r.error,"deveria ter sido recusado: "+m);A.match(r.error.message+" "+(r.error.code||""),new RegExp(m));};
const anon=()=>createClient(URL_,PUB,{auth:{persistSession:false}});
async function pessoa(nome){
  const id=uuid().slice(0,8),email=`${nome}-${id}@exemplo.test`,password="senha-de-teste";
  const u=ok(await adm.auth.admin.createUser({email,password,email_confirm:true})).user;
  const c=anon();ok(await c.auth.signInWithPassword({email,password}));
  c.uid=u.id;c.arroba=nome+"_"+id;ok(await c.from("profiles").insert({id:u.id,name:nome,username:c.arroba}));return c;
}
const nova=async(c,n="Teste")=>ok(await c.rpc("create_listinha",{p_name:n}));
const link=async(c,l,full=true)=>ok(await c.rpc("create_invite_link",{p_listinha:l,p_full_history:full}))[0];
const entra=(c,t)=>c.rpc("accept_invite_link",{p_token:t});
const JPG=Buffer.from("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z","base64");
async function memoria(c,l,t){const m=uuid(),p=`${l}/${uuid()}.jpg`;ok(await c.from("memories").insert({id:m,listinha_id:l,title:t}));
  ok(await c.storage.from("media").upload(p,JPG,{contentType:"image/jpeg"}));ok(await c.from("media").insert({memory_id:m,kind:"photo",path:p}));return {m,p}}

test("permissões",{concurrency:4},async t=>{
await Promise.all([
t.test("listinha só minha, várias listinhas e isolamento total entre grupos",async()=>{
  const [a,b]=await Promise.all([pessoa("ana"),pessoa("bia")]);
  const la=await nova(a,"Só minha"),lb=await nova(b),l3=await nova(a),l4=await nova(a);
  A.equal(ok(await a.from("listinhas").select("id")).length,3);
  const cats=ok(await a.from("categories").select("id").eq("listinha_id",la));A.equal(cats.length,6);
  const it=uuid();ok(await a.from("items").insert({id:it,listinha_id:la,title:"Segredo",category_id:cats[0].id}));
  const {m,p}=await memoria(a,la,"Segredo");
  for(const tb of ["listinhas","memberships","categories","items","memories","invites"]){
    const r=ok(await b.from(tb).select(tb==="invites"?"id,listinha_id":"*"));A.ok(!JSON.stringify(r).includes(la),tb+" vazou")}
  A.equal(ok(await b.from("media").select("*")).length,0);
  A.equal(ok(await b.from("profiles").select("*").eq("id",a.uid)).length,0);
  A.ok((await b.storage.from("media").download(p)).error);A.ok((await b.storage.from("media").createSignedUrl(p,60)).error);
  A.equal((ok(await b.storage.from("media").list(la))||[]).length,0);
  err(await b.from("items").insert({listinha_id:la,title:"x"}),"42501");
  err(await b.from("items").upsert({id:it,listinha_id:lb,title:"x"}),"42501");
  A.equal(ok(await b.from("items").update({title:"x"}).eq("id",it).select()).length,0);
  A.equal(ok(await b.from("items").delete().eq("id",it).select()).length,0);
  A.ok((await b.storage.from("media").upload(`${la}/${uuid()}.jpg`,JPG,{contentType:"image/jpeg"})).error);
  err(await b.from("media").insert({memory_id:m,kind:"photo",path:`${lb}/x.jpg`}),"42501");
  // Registro próprio apontando para a foto alheia não abre a foto
  const mb=uuid();ok(await b.from("memories").insert({id:mb,listinha_id:lb,title:"isca"}));
  err(await b.from("media").insert({memory_id:mb,kind:"photo",path:p}),"42501");
  err(await b.from("media").insert({memory_id:mb,kind:"photo",path:`${lb}/x.jpg`,thumb_path:p}),"42501");
  const pb=`${lb}/y.jpg`;ok(await b.from("media").insert({memory_id:mb,kind:"photo",path:pb}));ok(await b.from("media").update({path:p}).eq("memory_id",mb));
  A.equal(ok(await b.from("media").select("path").eq("memory_id",mb))[0].path,pb);
  err(await b.from("listinhas").update({cover_path:p}).eq("id",lb),"cover");
  err(await b.from("items").insert({listinha_id:lb,title:"x",category_id:cats[0].id}),"foreign key");
  ok(await a.from("items").update({listinha_id:l3,category_id:null}).eq("id",it));A.equal(ok(await a.from("items").select("listinha_id").eq("id",it))[0].listinha_id,la);
}),
t.test("sem login não lê nada nem executa ações",async()=>{
  const x=anon();
  for(const tb of ["profiles","listinhas","memberships","items","memories","media","categories","settings"])err(await x.from(tb).select("*"),"42501");
  err(await x.rpc("create_listinha",{p_name:"x"}),"42501");err(await x.rpc("find_profile",{p_username:"x"}),"42501");
}),
t.test("membro comum não administra nem por chamada direta",async()=>{
  const [a,b,c]=await Promise.all([pessoa("ana"),pessoa("bia"),pessoa("caio")]);const l=await nova(a);const k=await link(a,l);
  ok(await entra(b,k.token));ok(await entra(c,k.token));
  err(await b.rpc("create_invite_link",{p_listinha:l,p_full_history:true}),"SEM_PERMISSAO");
  err(await b.rpc("invite_by_username",{p_listinha:l,p_username:c.arroba,p_full_history:true}),"SEM_PERMISSAO");
  err(await b.rpc("remove_member",{p_listinha:l,p_user:c.uid}),"SEM_PERMISSAO");err(await b.rpc("set_role",{p_listinha:l,p_user:b.uid,p_role:"admin"}),"SEM_PERMISSAO");
  err(await b.rpc("revoke_invite",{p_invite:k.id}),"SEM_PERMISSAO");err(await b.rpc("delete_listinha",{p_listinha:l}),"SEM_PERMISSAO");
  A.equal(ok(await b.from("listinhas").update({name:"x"}).eq("id",l).select()).length,0);
  A.equal(ok(await b.from("invites").select("id")).length,0);
  err(await b.from("memberships").update({role:"admin"}).eq("user_id",b.uid),"42501");err(await b.from("memberships").insert({listinha_id:l,user_id:b.uid,role:"admin"}),"42501");
  err(await a.from("invites").select("token_hash"),"42501");err(await a.from("listinhas").update({deleted_at:null}).eq("id",l),"42501");
  // Conteúdo: edita junto, mas só apaga o que é seu; administrador apaga tudo
  const {m}=await memoria(a,l,"Da Ana");ok(await b.from("memories").update({title:"Da Ana e Bia"}).eq("id",m));
  A.equal(ok(await b.from("memories").delete().eq("id",m).select()).length,0);
  const mb=uuid();ok(await b.from("memories").insert({id:mb,listinha_id:l,title:"Da Bia"}));
  const pa=`${l}/${uuid()}.jpg`;ok(await a.storage.from("media").upload(pa,JPG,{contentType:"image/jpeg"}));ok(await a.from("media").insert({memory_id:mb,kind:"photo",path:pa}));
  A.equal(ok(await b.from("memories").delete().eq("id",mb).select()).length,0,"tem foto da Ana dentro");
  A.equal(ok(await a.from("memories").delete().eq("id",mb).select()).length,1);
  err(await b.from("media").insert({memory_id:m,kind:"video",path:`${l}/v.mp4`}),"42501");
  A.ok((await b.storage.from("media").upload(`${l}/v.mp4`,JPG,{contentType:"video/mp4"})).error);
  // Autoria não é escolhida pelo celular
  const i=uuid();ok(await b.from("items").insert({id:i,listinha_id:l,title:"x",created_by:a.uid,created_at:"2001-01-01"}));
  const r=ok(await a.from("items").select("*").eq("id",i))[0];A.equal(r.created_by,b.uid);A.ok(r.created_at>"2026");
}),
t.test("histórico só daqui para a frente",async()=>{
  const [a,b]=await Promise.all([pessoa("ana"),pessoa("bia")]);const l=await nova(a);
  const velha=await memoria(a,l,"Antiga"),iv=uuid();ok(await a.from("items").insert({id:iv,listinha_id:l,title:"Antiga"}));
  ok(await entra(b,(await link(a,l,false)).token));
  const nv=await memoria(a,l,"Nova");
  // Foto nova dentro de memória antiga continua escondida
  const p2=`${l}/${uuid()}.jpg`;ok(await a.storage.from("media").upload(p2,JPG,{contentType:"image/jpeg"}));ok(await a.from("media").insert({memory_id:velha.m,kind:"photo",path:p2}));
  A.deepEqual(ok(await b.from("memories").select("title")).map(x=>x.title),["Nova"]);A.equal(ok(await b.from("items").select("*")).length,0);
  A.deepEqual(ok(await b.from("media").select("path")).map(x=>x.path),[nv.p]);
  A.ok((await b.storage.from("media").createSignedUrl(velha.p,60)).error);A.ok((await b.storage.from("media").createSignedUrl(p2,60)).error);ok(await b.storage.from("media").createSignedUrl(nv.p,60));
  A.equal(ok(await b.storage.from("media").list(l)).length,1);
  err(await b.from("memories").upsert({id:velha.m,listinha_id:l,title:"x"}),"42501");
  // Um link com histórico completo não amplia o acesso de quem já está dentro
  ok(await entra(b,(await link(a,l,true)).token));A.equal(ok(await b.from("memories").select("*")).length,1);
  ok(await a.rpc("set_role",{p_listinha:l,p_user:b.uid,p_role:"admin"}));A.equal(ok(await b.from("memories").select("*")).length,2);
}),
t.test("convite por link: prévia, repetido, cancelado, vencido, removido",async()=>{
  const [a,b,c]=await Promise.all([pessoa("ana"),pessoa("bia"),pessoa("caio")]);const l=await nova(a,"Viagem");
  const k=await link(a,l);const pv=ok(await anon().rpc("preview_invite",{p_token:k.token}));
  A.equal(pv.state,"ok");A.equal(pv.name,"Viagem");A.equal(pv.by_name,"ana");A.ok(!("listinha_id" in pv));A.equal(pv.cover,null);
  A.equal(ok(await anon().rpc("preview_invite",{p_token:"inventado"})).state,"invalido");err(await entra(b,"inventado"),"CONVITE_INVALIDO");
  await Promise.all([entra(b,k.token),entra(b,k.token),entra(b,k.token)]).then(rs=>rs.forEach(r=>A.equal(ok(r),l)));
  A.equal(sql(`select count(*) from memberships where listinha_id='${l}'`),"2");A.equal(sql(`select uses from invites where id='${k.id}'`),"1");
  A.equal(ok(await b.rpc("preview_invite",{p_token:k.token})).state,"ja_membro");
  A.equal(sql(`select count(*) from invites where encode(token_hash,'escape') like '%${k.token}%'`),"0");
  const {p}=await memoria(a,l,"x");ok(await b.storage.from("media").download(p));
  ok(await a.rpc("remove_member",{p_listinha:l,p_user:b.uid}));
  A.equal(ok(await b.from("memories").select("*")).length,0);A.ok((await b.storage.from("media").download(p)).error);
  err(await entra(b,k.token),"CONVITE_REMOVIDO");ok(await entra(b,(await link(a,l)).token));
  ok(await a.rpc("revoke_invite",{p_invite:k.id}));err(await entra(c,k.token),"CONVITE_CANCELADO");
  const v=await link(a,l);sql(`update invites set expires_at=now() where id='${v.id}'`);err(await entra(c,v.token),"CONVITE_VENCIDO");
  // Link de quem deixou de ser administrador para de valer
  ok(await a.rpc("set_role",{p_listinha:l,p_user:b.uid,p_role:"admin"}));const kb=await link(b,l);ok(await a.rpc("set_role",{p_listinha:l,p_user:b.uid,p_role:"membro"}));
  err(await entra(c,kb.token),"CONVITE_CANCELADO");
}),
t.test("convite por @",async()=>{
  const [a,b,c]=await Promise.all([pessoa("ana"),pessoa("bia"),pessoa("caio")]);const l=await nova(a);
  A.equal(ok(await a.rpc("find_profile",{p_username:b.arroba.slice(0,6)})).length,0);
  const f=ok(await a.rpc("find_profile",{p_username:"@"+b.arroba.toUpperCase()}))[0];A.deepEqual(Object.keys(f).sort(),["avatar","name","username"]);
  err(await a.rpc("invite_by_username",{p_listinha:l,p_username:"ninguem_aqui",p_full_history:true}),"NAO_ACHEI");
  const i=ok(await a.rpc("invite_by_username",{p_listinha:l,p_username:b.arroba,p_full_history:true}));
  A.equal(ok(await b.from("listinhas").select("*")).length,0,"precisa aceitar antes");
  A.equal(ok(await b.rpc("my_invites")).length,1);A.equal(ok(await c.rpc("my_invites")).length,0);
  err(await c.rpc("answer_invite",{p_invite:i,p_accept:true}),"CONVITE_INVALIDO");
  ok(await b.rpc("answer_invite",{p_invite:i,p_accept:false}));A.equal(ok(await b.rpc("my_invites")).length,0);err(await b.rpc("answer_invite",{p_invite:i,p_accept:true}),"CONVITE_CANCELADO");
  const j=ok(await a.rpc("invite_by_username",{p_listinha:l,p_username:b.arroba,p_full_history:true}));A.equal(ok(await b.rpc("answer_invite",{p_invite:j,p_accept:true})),l);
  err(await a.rpc("invite_by_username",{p_listinha:l,p_username:b.arroba,p_full_history:true}),"JA_E_MEMBRO");
}),
t.test("sempre sobra um administrador",async()=>{
  const [a,b,c]=await Promise.all([pessoa("ana"),pessoa("bia"),pessoa("caio")]);const l=await nova(a);
  err(await a.rpc("leave_listinha",{p_listinha:l}),"SOZINHO");
  const k=await link(a,l,false);ok(await entra(b,k.token));ok(await entra(c,k.token));
  err(await a.rpc("leave_listinha",{p_listinha:l}),"ULTIMO_ADMIN");err(await a.rpc("set_role",{p_listinha:l,p_user:a.uid,p_role:"membro"}),"ULTIMO_ADMIN");
  ok(await a.rpc("set_role",{p_listinha:l,p_user:b.uid,p_role:"admin"}));
  const rs=await Promise.all([a.rpc("leave_listinha",{p_listinha:l}),b.rpc("leave_listinha",{p_listinha:l})]);
  A.equal(rs.filter(r=>r.error).length,1,"os dois saindo juntos: um fica");A.equal(sql(`select count(*) from memberships where listinha_id='${l}' and role='admin'`),"1");
  // Conta do último administrador apagada: o membro que sobrou assume e vê tudo
  const resta=rs[0].error?a:b;ok(await adm.auth.admin.deleteUser(resta.uid));
  A.equal(sql(`select user_id||role||coalesce(history_from::text,'') from memberships where listinha_id='${l}'`),c.uid+"admin");
}),
t.test("excluir e recuperar em 30 dias",async()=>{
  const [a,b]=await Promise.all([pessoa("ana"),pessoa("bia")]);const l=await nova(a);const k=await link(a,l);ok(await entra(b,k.token));const {p}=await memoria(a,l,"x");
  ok(await a.rpc("delete_listinha",{p_listinha:l}));A.equal(ok(await b.from("listinhas").select("*")).length,0);A.equal(ok(await a.from("memories").select("*")).length,0);
  A.ok((await a.storage.from("media").download(p)).error);A.equal(ok(await a.from("listinhas").select("deleted_at")).length,1);
  err(await b.rpc("restore_listinha",{p_listinha:l}),"SEM_PERMISSAO");ok(await a.rpc("restore_listinha",{p_listinha:l}));A.equal(ok(await b.from("memories").select("*")).length,1);
}),
t.test("perfil: @ único e só eu edito o meu",async()=>{
  const [a,b]=await Promise.all([pessoa("ana"),pessoa("bia")]);
  err(await b.from("profiles").update({username:a.arroba}).eq("id",b.uid),"23505");err(await b.from("profiles").update({username:"Com Espaço"}).eq("id",b.uid),"23514");
  const l=await nova(a);ok(await entra(b,(await link(a,l)).token));
  A.equal(ok(await b.from("profiles").update({name:"x"}).eq("id",a.uid).select()).length,0);A.ok(!("email" in ok(await b.from("profiles").select("*").eq("id",a.uid))[0]));
}),
t.test("procurar @ em série é barrado",async()=>{
  const a=await pessoa("ana");const rs=[];for(let i=0;i<41;i++)rs.push(await a.rpc("find_profile",{p_username:"x"+i}));
  A.equal(rs[39].error,null);err(rs[40],"MUITAS_TENTATIVAS");
}),
])});
