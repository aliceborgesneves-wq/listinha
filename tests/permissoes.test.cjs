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
  for(const tb of ["profiles","listinhas","memberships","items","memories","media","categories","settings","idea_votes","collections","memory_notes","memory_comments","memory_people","archives","likes","goodbyes","places"])err(await x.from(tb).select("*"),"42501");
  err(await x.rpc("create_listinha",{p_name:"x"}),"42501");err(await x.rpc("find_profile",{p_username:"x"}),"42501");
}),
t.test("membro comum não administra nem por chamada direta",async()=>{
  const [a,b,c]=await Promise.all([pessoa("ana"),pessoa("bia"),pessoa("caio")]);const l=await nova(a);const k=await link(a,l);
  ok(await entra(b,k.token));ok(await entra(c,k.token));
  err(await b.rpc("create_invite_link",{p_listinha:l,p_full_history:true}),"SEM_PERMISSAO");
  err(await b.rpc("invite_by_username",{p_listinha:l,p_username:c.arroba,p_full_history:true}),"SEM_PERMISSAO");
  err(await b.rpc("remove_member",{p_listinha:l,p_user:c.uid}),"SEM_PERMISSAO");err(await b.rpc("set_role",{p_listinha:l,p_user:b.uid,p_role:"admin"}),"SEM_PERMISSAO");
  err(await b.rpc("revoke_invite",{p_invite:k.id}),"SEM_PERMISSAO");err(await b.rpc("delete_listinha_forever",{p_listinha:l}),"SEM_PERMISSAO");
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
t.test("excluir é para sempre, só daquela listinha, com os arquivos",async()=>{
  const [a,b,c]=await Promise.all([pessoa("ana"),pessoa("bia"),pessoa("caio")]);const l=await nova(a,"Some"),l2=await nova(a,"Fica");const k=await link(a,l);ok(await entra(b,k.token));ok(await entra(b,(await link(a,l2)).token));
  const x=await memoria(a,l,"x"),y=await memoria(b,l,"y"),z=await memoria(a,l2,"z"),cats=ok(await a.from("categories").select("id").eq("listinha_id",l));
  const maior=uuid(),dentro=uuid(),col=uuid(),capa=`${l}/capa.jpg`;ok(await a.from("items").insert({id:maior,listinha_id:l,title:"Viagem",is_list:true,category_id:cats[0].id}));ok(await a.from("items").insert({id:dentro,listinha_id:l,title:"Praia",parent_id:maior,category_id:cats[1].id}));
  ok(await b.from("idea_votes").upsert({item_id:dentro,hearts:3}));ok(await a.from("collections").insert({id:col,listinha_id:l,title:"Maior"}));ok(await a.from("memories").update({collection_id:col,item_id:dentro,category_id:cats[0].id}).eq("id",x.m));
  ok(await b.from("memory_comments").insert({memory_id:x.m,text:"oi"}));ok(await b.from("memory_people").insert({memory_id:x.m,user_id:b.uid}));
  ok(await a.storage.from("media").upload(capa,JPG,{contentType:"image/jpeg"}));ok(await a.from("listinhas").update({cover_path:capa}).eq("id",l));
  const foto=ok(await a.from("media").select("id").eq("memory_id",x.m))[0].id,kl=uuid();ok(await a.from("memory_links").insert({id:kl,memory_id:x.m,title:"x",photos:[foto]}));ok(await a.storage.from("links").upload(kl+".jpg",JPG,{contentType:"image/jpeg"}));
  // Foto antiga, em pasta de ano e mês, e arquivos de fora que não podem ser tocados
  const velha=`2026/${uuid()}.jpg`,solta=`2026/${uuid()}.jpg`;for(const n of [velha,solta])ok(await adm.storage.from("media").upload(n,JPG,{contentType:"image/jpeg"}));sql(`insert into private.adopted_files values ('${velha}','${l}')`);
  const fora=()=>sql(`select string_agg(bucket_id||name,',' order by bucket_id,name) from storage.objects where not (bucket_id='media' and (name like '${l}/%' or name='${velha}')) and name<>'${kl}.jpg' and (name like '${l2}/%' or name='${solta}')`),antes=fora();

  for(const p of [b,c])err(await p.rpc("delete_listinha_forever",{p_listinha:l}),"SEM_PERMISSAO");err(await anon().rpc("delete_listinha_forever",{p_listinha:l}),"42501");err(await anon().rpc("my_trash"),"42501");
  err(await a.rpc("delete_listinha",{p_listinha:l}),"VERSAO_ANTIGA");A.equal(sql(`select count(*) from memories where listinha_id='${l}'`),"2");
  ok(await a.rpc("delete_listinha_forever",{p_listinha:l}));
  for(const tb of ["categories","items","memories","collections","memberships","invites","private.adopted_files"])A.equal(sql(`select count(*) from ${tb} where listinha_id='${l}'`),"0",tb);
  A.equal(sql(`select count(*) from listinhas where id='${l}'`),"0");A.equal(sql(`select count(*) from media where memory_id in ('${x.m}','${y.m}')`),"0");
  err(await a.rpc("restore_listinha",{p_listinha:l}),"SEM_PERMISSAO");A.equal(ok(await anon().rpc("preview_invite",{p_token:k.token})).state,"invalido");
  // Só quem excluiu vê e apaga os arquivos que sobraram, e só eles
  const lixo=ok(await a.rpc("my_trash"));A.deepEqual(lixo.map(t=>t.bucket+t.name).sort(),["links"+kl+".jpg",...[capa,x.p,y.p,velha].map(n=>"media"+n)].sort());A.equal(ok(await b.rpc("my_trash")).length,0);
  await b.storage.from("media").remove([y.p,x.p]);A.equal(ok(await a.rpc("my_trash")).length,5,"a Bia não apaga");
  await a.storage.from("media").remove([solta]);
  for(const n of ["media","links"])ok(await a.storage.from(n).remove(lixo.filter(t=>t.bucket===n).map(t=>t.name)));
  A.equal(ok(await a.rpc("my_trash")).length,0);A.equal(sql(`select count(*) from storage.objects where name like '${l}/%' or name in ('${velha}','${kl}.jpg')`),"0");A.equal(sql(`select count(*) from private.trash where owner='${a.uid}'`),"0");
  // O resto continua igual
  A.equal(fora(),antes);ok(await b.storage.from("media").download(z.p));A.deepEqual(ok(await b.from("memories").select("title")).map(m=>m.title),["z"]);
  // Aviso só para quem estava, e cada um só mexe no seu
  A.equal(ok(await a.from("goodbyes").select("*")).length,0);A.equal(ok(await c.from("goodbyes").select("*")).length,0);const g=ok(await b.from("goodbyes").select("*"));A.equal(g.length,1);A.equal(g[0].name+g[0].by_name,"Someana");
  ok(await a.from("goodbyes").delete().eq("id",g[0].id));A.equal(ok(await b.from("goodbyes").select("*")).length,1);err(await a.from("goodbyes").insert({user_id:b.uid,name:"x",by_name:"x"}),"42501");
  ok(await b.from("goodbyes").delete().eq("id",g[0].id));A.equal(ok(await b.from("goodbyes").select("*")).length,0);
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
t.test("corações: média de quem votou, voto próprio e voto secreto",async()=>{
  const [a,b,c,x]=await Promise.all(["ana","bia","caio","xis"].map(pessoa));const l=await nova(a);const k=await link(a,l);ok(await entra(b,k.token));ok(await entra(c,k.token));
  const i=uuid();ok(await a.from("items").insert({id:i,listinha_id:l,title:"Praia"}));
  const media=async q=>{const r=ok(await q.rpc("idea_hearts",{p_listinha:l}))[0];return r&&[+r.average,r.votes,r.named.map(n=>n.id+n.hearts)]};
  A.equal(await media(a),undefined);
  ok(await a.from("idea_votes").upsert({item_id:i,hearts:3}));ok(await b.from("idea_votes").upsert({item_id:i,hearts:1}));
  A.deepEqual(await media(c),[2,2,[a.uid+3,b.uid+1].sort()],"3 e 1 dá 2, e quem não votou não conta");
  await Promise.all([1,2,3].map(h=>b.from("idea_votes").upsert({item_id:i,hearts:h})));A.equal((await media(a))[1],2,"um voto por pessoa");
  ok(await b.from("idea_votes").upsert({item_id:i,hearts:1,secret:true}));
  for(const q of [a,c]){A.deepEqual(await media(q),[2,2,[a.uid+3]]);A.ok(!JSON.stringify(ok(await q.from("idea_votes").select("*"))).includes(b.uid),"voto secreto vazou")}
  A.equal(ok(await b.from("idea_votes").select("*")).length,1);
  err(await a.from("idea_votes").insert({item_id:i,user_id:c.uid,hearts:3}),"42501");A.equal(ok(await a.from("idea_votes").update({hearts:3}).eq("user_id",b.uid).select()).length,0);
  A.equal(ok(await a.from("idea_votes").delete().eq("user_id",b.uid).select()).length,0);err(await a.from("idea_votes").upsert({item_id:i,hearts:4}),"23514");
  err(await x.from("idea_votes").insert({item_id:i,hearts:3}),"42501");A.equal(ok(await x.rpc("idea_hearts",{p_listinha:l})).length,0);err(await anon().rpc("idea_hearts",{p_listinha:l}),"42501");
  ok(await a.rpc("remove_member",{p_listinha:l,p_user:b.uid}));A.deepEqual(await media(a),[3,1,[a.uid+3]],"quem saiu não conta");
}),
t.test("relatos e comentários: cada um cuida do seu, ao mesmo tempo",async()=>{
  const [a,b,x]=await Promise.all(["ana","bia","xis"].map(pessoa));const l=await nova(a);ok(await entra(b,(await link(a,l)).token));
  const m=uuid();ok(await b.from("memories").insert({id:m,listinha_id:l,title:"Show",text:"texto da Bia"}));
  const [na,nb]=[uuid(),uuid()];(await Promise.all([a.from("memory_notes").insert({id:na,memory_id:m,text:"lado da Ana"}),b.from("memory_notes").insert({id:nb,memory_id:m,text:"lado da Bia"}),a.from("memories").update({title:"Show!"}).eq("id",m)])).forEach(ok);
  A.equal(ok(await a.from("memory_notes").select("*")).length,2);err(await a.from("memory_notes").insert({memory_id:m,text:"outro"}),"23505");
  ok(await a.from("memories").update({text:"mexi"}).eq("id",m));A.equal(ok(await a.from("memories").select("text").eq("id",m))[0].text,"texto da Bia");
  ok(await b.from("memories").update({text:"mexi"}).eq("id",m));A.equal(ok(await a.from("memories").select("text").eq("id",m))[0].text,"mexi");
  for(const tb of ["memory_notes","memory_comments"]){
    if(tb==="memory_comments")ok(await b.from(tb).insert({id:nb,memory_id:m,text:"rs"}));
    A.equal(ok(await a.from(tb).update({text:"x"}).eq("id",nb).select()).length,0,"nem administrador reescreve o outro");
    err(await a.from(tb).insert({memory_id:m,text:"x",author_name:"Bia"}),"42501");err(await a.from(tb).insert({memory_id:m,text:"x",created_by:b.uid}),"42501");
    A.equal(ok(await x.from(tb).select("*")).length,0);err(await x.from(tb).insert({memory_id:m,text:"x"}),"42501")}
  A.equal(ok(await b.from("memory_notes").delete().eq("id",na).select()).length,0);
  A.equal(ok(await b.from("memories").delete().eq("id",m).select()).length,0,"tem relato da Ana dentro");
  ok(await a.from("memory_people").insert([{memory_id:m,user_id:a.uid},{memory_id:m,user_id:b.uid}]));err(await a.from("memory_people").insert({memory_id:m,user_id:x.uid}),"42501");
  A.equal(ok(await x.from("memories").select("*")).length,0);A.equal(ok(await x.from("memory_people").select("*")).length,0);
}),
t.test("curtidas: uma por pessoa, só a própria, só no que se vê",async()=>{
  const [a,b,x]=await Promise.all(["ana","bia","xis"].map(pessoa));const l=await nova(a);
  const antes=uuid();ok(await a.from("memories").insert({id:antes,listinha_id:l,title:"Antes",text:"t"}));ok(await a.from("likes").insert({memory_id:antes}));
  ok(await entra(b,(await link(a,l,false)).token));A.equal(ok(await b.from("likes").select("*")).length,0,"curtida em memória escondida vazou");err(await b.from("likes").insert({memory_id:antes}),"42501");
  const {m}=await memoria(a,l,"Show"),{m:m2}=await memoria(a,l,"Outra");const f=ok(await a.from("media").select("id").eq("memory_id",m))[0].id,c=uuid(),n=uuid();
  ok(await a.from("memory_comments").insert({id:c,memory_id:m,text:"foi bom"}));ok(await a.from("memory_notes").insert({id:n,memory_id:m,text:"relato"}));
  for(const alvo of [{media_id:f},{comment_id:c},{note_id:n},{}]){ok(await b.from("likes").insert({memory_id:m,...alvo}));err(await b.from("likes").insert({memory_id:m,...alvo}),"23505")}
  A.equal(ok(await a.from("likes").select("*").eq("memory_id",m)).length,4);
  err(await b.from("likes").insert({memory_id:m,media_id:f,comment_id:c}),"23514");
  err(await b.from("likes").insert({memory_id:m2,media_id:f}),"42501");
  err(await b.from("likes").insert({memory_id:m2,user_id:a.uid}),"42501");err(await b.from("likes").update({memory_id:m2}).eq("memory_id",m),"42501");
  A.equal(ok(await a.from("likes").delete().eq("memory_id",m).select()).length,0,"nem administrador tira a curtida do outro");
  A.equal(ok(await x.from("likes").select("*")).length,0);err(await x.from("likes").insert({memory_id:m,media_id:f}),"42501");
  ok(await a.from("memory_comments").delete().eq("id",c));A.equal(ok(await b.from("likes").select("*").eq("memory_id",m)).length,3,"some junto com o comentário");
  A.equal(ok(await b.from("likes").delete().eq("memory_id",m).eq("media_id",f).select()).length,1);
  A.equal(ok(await b.from("memories").select("*, media(*), memory_notes(*), memory_comments(*), memory_people(user_id)").eq("id",m)).length,1,"a versão do site de antes continua lendo");
  ok(await a.rpc("remove_member",{p_listinha:l,p_user:b.uid}));A.equal(ok(await b.from("likes").select("*")).length,0);
}),
t.test("memória maior: junta, separa e respeita histórico e grupo",async()=>{
  const [a,b,x]=await Promise.all(["ana","bia","xis"].map(pessoa));const l=await nova(a),lx=await nova(x);
  const cv=uuid();ok(await a.from("collections").insert({id:cv,listinha_id:l,title:"Antiga"}));const velha=uuid();ok(await a.from("memories").insert({id:velha,listinha_id:l,title:"v",collection_id:cv}));ok(await a.from("memory_notes").insert({memory_id:velha,text:"segredo"}));ok(await a.from("memory_comments").insert({memory_id:velha,text:"segredo"}));ok(await a.from("memory_people").insert({memory_id:velha,user_id:a.uid}));
  const iv=uuid();ok(await a.from("items").insert({id:iv,listinha_id:l,title:"i"}));ok(await a.from("idea_votes").insert({item_id:iv,hearts:3}));
  ok(await entra(b,(await link(a,l,false)).token));
  for(const tb of ["collections","memories","memory_notes","memory_comments","memory_people","idea_votes"])A.equal(ok(await b.from(tb).select("*")).length,0,tb+" antigo vazou");A.equal(ok(await b.rpc("idea_hearts",{p_listinha:l})).length,0);
  const c=uuid();ok(await a.from("collections").insert({id:c,listinha_id:l,title:"Buenos Aires",starts_on:"2026-03-01",ends_on:"2026-03-05"}));
  const [m1,m2]=[uuid(),uuid()];ok(await a.from("memories").insert({id:m1,listinha_id:l,title:"Caminito",collection_id:c}));ok(await b.from("memories").insert({id:m2,listinha_id:l,title:"Sorvete",collection_id:c}));
  ok(await a.from("memory_people").insert([{memory_id:m1,user_id:a.uid},{memory_id:m1,user_id:b.uid},{memory_id:m2,user_id:b.uid}]));
  A.equal(ok(await x.from("collections").select("*")).length,0);err(await x.from("memories").insert({listinha_id:lx,title:"x",collection_id:c}),"foreign key");err(await x.from("collections").insert({listinha_id:l,title:"x"}),"42501");
  err(await a.from("collections").update({ends_on:"2026-02-01"}).eq("id",c),"23514");
  ok(await b.from("collections").update({title:"BsAs"}).eq("id",c));A.equal(ok(await b.from("collections").delete().eq("id",c).select()).length,0);
  A.equal(ok(await a.from("collections").delete().eq("id",c).select()).length,1);A.deepEqual(ok(await a.from("memories").select("collection_id").in("id",[m1,m2])).map(r=>r.collection_id),[null,null],"as menores continuam");
}),
t.test("copiar para outra listinha: só o autorizado, sem ligação com a origem",async()=>{
  const [a,b,x]=await Promise.all(["ana","bia","xis"].map(pessoa));const l=await nova(a),d=await nova(a,"Família"),dx=await nova(x);ok(await entra(b,(await link(a,l)).token));ok(await entra(x,(await link(a,d)).token));
  const {m,p}=await memoria(a,l,"Viagem");const pb=`${l}/${uuid()}.jpg`,fb=uuid();ok(await b.storage.from("media").upload(pb,JPG,{contentType:"image/jpeg"}));ok(await b.from("media").insert({id:fb,memory_id:m,kind:"photo",path:pb,author_name:"Ana"}));
  A.equal(ok(await a.from("media").select("author_name").eq("id",fb))[0].author_name,null,"ninguém assina por outro");
  const nb=uuid(),na=uuid(),cb=uuid();ok(await b.from("memory_notes").insert({id:nb,memory_id:m,text:"da Bia"}));ok(await a.from("memory_notes").insert({id:na,memory_id:m,text:"da Ana"}));ok(await b.from("memory_comments").insert({id:cb,memory_id:m,text:"kkk"}));
  ok(await a.from("memory_people").insert([{memory_id:m,user_id:a.uid},{memory_id:m,user_id:b.uid}]));ok(await a.from("memories").update({cover:{p:pb,x:10,y:20,z:2}}).eq("id",m));
  const pv=()=>a.rpc("copy_preview",{p_memory:m,p_target:d}).then(ok);let v=await pv();A.equal(v.media.length,1);A.deepEqual([v.notes,v.comments,v.people],[[na],[],[a.uid]]);
  const dp=`${d}/${uuid()}.jpg`,args={p_memory:m,p_target:d,p_media:[{id:fb,path:dp}],p_notes:[na,nb],p_comments:[cb],p_text:false,p_people:true};
  ok(await a.storage.from("media").copy(pb,dp));err(await a.rpc("copy_memory",args),"SEM_AUTORIZACAO");
  ok(await b.rpc("set_allow_copy",{p_listinha:l,p_allow:true}));A.equal((await pv()).media.length,2);
  err(await a.rpc("copy_memory",{...args,p_media:[{id:fb,path:pb}]}),"FOTO_FORA_DO_LUGAR");err(await a.rpc("copy_memory",{...args,p_media:[{id:fb,path:`${d}/nada.jpg`}]}),"FOTO_FORA_DO_LUGAR");
  err(await x.rpc("copy_memory",{...args,p_target:dx,p_media:[]}),"SEM_PERMISSAO");err(await a.rpc("copy_preview",{p_memory:m,p_target:dx}),"SEM_PERMISSAO");A.ok((await x.storage.from("media").copy(p,`${dx}/${uuid()}.jpg`)).error);
  const n=ok(await a.rpc("copy_memory",args));
  const r=ok(await x.from("memories").select("*, media(*), memory_notes(*), memory_comments(*), memory_people(*)"));A.equal(r.length,1);const q=r[0];
  A.deepEqual([q.id,q.title,q.cover.p,q.cover.x,q.guests,q.memory_people.map(z=>z.user_id)],[n,"Viagem",dp,10,["bia"],[a.uid]]);A.ok(q.copied_at);
  A.deepEqual(q.memory_notes.map(z=>[z.text,z.author_name]).sort(),[["da Ana",null],["da Bia","bia"]]);A.deepEqual(q.memory_comments.map(z=>z.author_name),["bia"]);A.equal(q.media[0].author_name,"bia");
  for(const s of [l,m,b.uid,pb])A.ok(!JSON.stringify(r).includes(s),"a cópia mostra a origem");
  ok(await x.storage.from("media").createSignedUrl(dp,60));A.ok((await x.storage.from("media").createSignedUrl(pb,60)).error);
  // Independentes: mexer num lado não muda o outro, e a cópia de fala alheia não se edita nem segue adiante
  ok(await b.from("memory_notes").update({text:"mudei"}).eq("id",nb));ok(await a.from("memories").update({title:"Outro"}).eq("id",m));
  A.equal(ok(await x.from("memories").select("title"))[0].title,"Viagem");A.ok(ok(await x.from("memory_notes").select("text")).some(z=>z.text==="da Bia"));
  A.equal(ok(await a.from("memory_notes").update({text:"falso"}).eq("memory_id",n).eq("author_name","bia").select()).length,0);
  A.deepEqual(ok(await a.rpc("copy_preview",{p_memory:n,p_target:await nova(a)})).media,[]);
  ok(await a.from("memories").delete().eq("id",n));ok(await a.storage.from("media").remove([dp]));ok(await b.storage.from("media").createSignedUrl(pb,60));
}),
t.test("sair guardando uma cópia: congelada, só minha, sem o que eu não via",async()=>{
  const [a,b,c]=await Promise.all(["ana","bia","caio"].map(pessoa));const l=await nova(a,"Turma");const velha=await memoria(a,l,"Antes da Bia");
  ok(await entra(b,(await link(a,l,false)).token));ok(await entra(c,(await link(a,l)).token));const {m,p}=await memoria(a,l,"Festa");const f=await memoria(a,l,"Outra");ok(await c.from("memory_notes").insert({memory_id:m,text:"do Caio"}));
  const i=uuid();ok(await a.from("items").insert({id:i,listinha_id:l,title:"Ideia"}));ok(await c.from("idea_votes").insert({item_id:i,hearts:2,secret:true}));
  const ar=ok(await b.rpc("archive_and_leave",{p_listinha:l}));
  ok(await a.from("memories").update({title:"Mudou"}).eq("id",m));const nova_=await memoria(a,l,"Depois");
  const g=ok(await b.from("archives").select("*"));A.equal(g.length,1);const d=g[0].data;A.deepEqual(d.memories.map(z=>z.title).sort(),["Festa","Outra"]);A.equal(d.memories.find(z=>z.id===m).memory_notes[0].text,"do Caio");
  A.deepEqual([d.hearts[0].votes,d.hearts[0].named],[1,[]]);A.ok(!JSON.stringify(g).includes("Antes da Bia"));
  A.equal(ok(await b.from("memories").select("*")).length,0);ok(await b.storage.from("media").createSignedUrl(p,60));
  for(const q of [velha.p,nova_.p])A.ok((await b.storage.from("media").createSignedUrl(q,60)).error);A.ok((await b.storage.from("media").upload(`${l}/${uuid()}.jpg`,JPG,{contentType:"image/jpeg"})).error);
  for(const q of [a,c])A.equal(ok(await q.from("archives").select("*")).length,0);err(await b.from("archives").insert({user_id:b.uid,name:"x",color:"sun",data:{}}),"42501");err(await b.from("archives").update({name:"x"}).eq("id",ar),"42501");
  ok(await a.from("media").delete().eq("path",f.p));A.ok((await b.storage.from("media").createSignedUrl(f.p,60)).error,"foto retirada some do arquivo");
  err(await a.rpc("archive_and_leave",{p_listinha:l}),"ULTIMO_ADMIN");A.equal(ok(await a.from("archives").select("*")).length,0);
  A.equal(ok(await b.from("archives").delete().eq("id",ar).select()).length,1);A.ok((await b.storage.from("media").createSignedUrl(p,60)).error);
}),
])});
