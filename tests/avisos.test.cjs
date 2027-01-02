// Avisos: quem recebe, com que texto, quando sai, e o envio cifrado para o celular. Tudo no banco local, com um serviço de notificação de mentira.
const test=require("node:test"),A=require("node:assert/strict"),{execFileSync}=require("node:child_process"),{randomUUID:uuid,webcrypto:wc}=require("node:crypto");
const {createClient}=require("@supabase/supabase-js"),{URL_,PUB,SECRET,DB}=require("./local.cjs");
const id=Date.now().toString(36),SENHA="senha-de-teste",cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET);
const ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data},err=(r,t)=>{A.ok(r.error,"devia falhar");A.match(r.error.code+" "+r.error.message,new RegExp(t))};
const sql=(q,vars={})=>execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atq",...Object.entries(vars).flatMap(([k,v])=>["-v",`${k}=${v}`])],{encoding:"utf8",input:q}).trim();
async function conta(nome){const email=`av-${nome}-${id}@exemplo.test`.toLowerCase(),u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:nome,username:(nome+"_"+id).toLowerCase()}));c.uid=u.id;return c}
const avisos=async(c,k)=>ok(await c.from("notices").select("*").eq("kind",k).order("created_at"));
const entra=async(dona,l,quem,tudo=true)=>ok(await quem.rpc("accept_invite_link",{p_token:ok(await dona.rpc("create_invite_link",{p_listinha:l,p_full_history:tudo}))[0].token}));
const solta=(...cs)=>sql(`update notices set sent_at=now() where sent_at is null and user_id in (${cs.map(c=>`'${c.uid}'`)})`);
const b64=b=>Buffer.from(b).toString("base64url"),de=s=>new Uint8Array(Buffer.from(s,"base64url"));
async function aparelho(){const par=await wc.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]),pub=new Uint8Array(await wc.subtle.exportKey("raw",par.publicKey)),auth=wc.getRandomValues(new Uint8Array(16));
  return{par,pub,auth,p256dh:b64(pub),segredo:b64(auth)}}
async function abre(ap,corpo){const S=wc.subtle,te=new TextEncoder(),sal=corpo.slice(0,16),n=corpo[20],dela=corpo.slice(21,21+n),c=corpo.slice(21+n),h=async(s,k,i,t)=>new Uint8Array(await S.deriveBits({name:"HKDF",hash:"SHA-256",salt:s,info:i},await S.importKey("raw",k,"HKDF",false,["deriveBits"]),t*8));
  const junto=new Uint8Array(await S.deriveBits({name:"ECDH",public:await S.importKey("raw",dela,{name:"ECDH",namedCurve:"P-256"},false,[])},ap.par.privateKey,256)),ikm=await h(ap.auth,junto,Buffer.concat([te.encode("WebPush: info\0"),ap.pub,dela]),32);
  const p=new Uint8Array(await S.decrypt({name:"AES-GCM",iv:await h(sal,ikm,te.encode("Content-Encoding: nonce\0"),12)},await S.importKey("raw",await h(sal,ikm,te.encode("Content-Encoding: aes128gcm\0"),16),"AES-GCM",false,["decrypt"]),c));
  return JSON.parse(new TextDecoder().decode(p.slice(0,p.lastIndexOf(2))))}

test("a cifra bate com o exemplo da norma (RFC 8291)",async()=>{
  const {cifra}=await import("../supabase/functions/avisos/push.ts"),pub=de("BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"),EC={name:"ECDH",namedCurve:"P-256"};
  const par={publicKey:await wc.subtle.importKey("raw",pub,EC,true,[]),privateKey:await wc.subtle.importKey("jwk",{kty:"EC",crv:"P-256",x:b64(pub.slice(1,33)),y:b64(pub.slice(33)),d:"yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw"},EC,false,["deriveBits"])};
  A.equal(b64(await cifra("When I grow up, I want to be a watermelon","BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4","BTBZMqHH6r4Tts7J_aSIgg",par,de("DGv6ra1nlYgDCS1FRnbzlw"))),
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

test("quem recebe o quê",{timeout:60000},async t=>{
  const [ana,rui,bia,fora]=await Promise.all(["Ana","Rui","Bia","Fora"].map(conta)),l=ok(await ana.rpc("create_listinha",{p_name:"Praia",p_color:"sun"}));
  await t.test("convite por @ avisa a pessoa, e some quando é respondido",async()=>{
    ok(await ana.rpc("invite_by_username",{p_listinha:l,p_username:"rui_"+id,p_full_history:true}));
    const [n]=await avisos(rui,"convite");A.equal(n.title,"Ana convidou você");A.equal(n.body,"Para a listinha “Praia”. Toque para responder.");
    ok(await rui.rpc("answer_invite",{p_invite:ok(await rui.rpc("my_invites"))[0].id,p_accept:true}));A.equal((await avisos(rui,"convite")).length,0);
    ok(await ana.rpc("invite_by_username",{p_listinha:l,p_username:"fora_"+id,p_full_history:true}));const i=ok(await fora.rpc("my_invites"))[0].id;ok(await ana.rpc("revoke_invite",{p_invite:i}));A.equal((await avisos(fora,"convite")).length,0);
  });
  await t.test("quem já estava sabe quem entrou",async()=>{
    const [n]=await avisos(ana,"entrou");A.equal(n.title,"Rui entrou em Praia");A.equal(n.body,"Agora são 2 pessoas na listinha.");A.equal((await avisos(rui,"entrou")).length,0);
  });
  const it=uuid(),m=uuid();
  await t.test("ideias seguidas viram um aviso só; quem fez não recebe",async()=>{
    ok(await rui.from("items").insert({id:it,listinha_id:l,title:"Fondue"}));let ns=await avisos(ana,"ideia");A.equal(ns.length,1);A.equal(ns[0].title,"Rui adicionou uma ideia");A.equal(ns[0].body,"“Fondue”, em Praia");A.equal(ns[0].go,`l/${l}/i/${it}`);
    ok(await rui.from("items").insert({listinha_id:l,title:"Trilha"}));ns=await avisos(ana,"ideia");A.equal(ns.length,1);A.equal(ns[0].title,"Rui adicionou 2 ideias");A.equal(ns[0].n,2);
    solta(ana);ok(await rui.from("items").insert({listinha_id:l,title:"Show"}));A.equal((await avisos(ana,"ideia")).length,2);A.equal((await avisos(rui,"ideia")).length,0);
    ok(await rui.from("items").update({title:"Fondue bom"}).eq("id",it));A.equal((await avisos(ana,"ideia")).length,2);
  });
  await t.test("memória e comentário avisam, e quem só vê daqui pra frente não recebe da antiga",async()=>{
    ok(await ana.from("memories").insert({id:m,listinha_id:l,title:"Pôr do sol",date:"2026-12-05"}));await entra(ana,l,bia,false);
    const [n]=await avisos(rui,"memoria");A.equal(n.title,"Ana guardou uma memória");A.equal(n.go,`l/${l}/m/${m}`);
    ok(await rui.from("memory_comments").insert({memory_id:m,text:"segredo do comentário"}));ok(await rui.from("memory_comments").insert({memory_id:m,text:"mais um"}));
    const [c]=await avisos(ana,"comentario");A.equal(c.title,"Rui deixou 2 comentários em “Pôr do sol”");A.equal((await avisos(bia,"comentario")).length,0);A.equal((await avisos(bia,"memoria")).length,0);
    A.ok(!JSON.stringify(ok(await ana.from("notices").select("*"))).includes("segredo"));
  });
  await t.test("cada um só vê e só marca os seus, e ninguém inventa aviso",async()=>{
    A.equal(ok(await fora.from("notices").select("id")).length,0);const [n]=await avisos(ana,"comentario");
    A.equal(ok(await rui.from("notices").update({read_at:new Date().toISOString()}).eq("id",n.id).select("id")).length,0);err(await ana.from("notices").update({title:"x"}).eq("id",n.id),"42501");err(await ana.from("notices").insert({user_id:rui.uid,kind:"ideia",title:"x",body:"x"}),"42501");
    for(const f of ["claim_pushes","forget_pushes","push_keys"])err(await ana.rpc(f,f==="forget_pushes"?{p_endpoints:[]}:{p_token:"x"}),"42501");err(await cli(PUB).from("notices").select("id"),"42501");err(await cli(PUB).rpc("seen"),"42501");
    err(await ana.rpc("save_push",{p_endpoint:"https://exemplo.test/x",p_p256dh:"A".repeat(87),p_auth:"A".repeat(22)}),"APARELHO");err(await ana.rpc("save_push",{p_endpoint:"https://fcm.googleapis.com.mal.test/x",p_p256dh:"A".repeat(87),p_auth:"A".repeat(22)}),"APARELHO");
    err(await ana.from("profiles").update({birthday:"13-01"}).eq("id",ana.uid),"birthday");err(await ana.from("notice_prefs").insert({user_id:rui.uid,off:["ideia"]}),"42501");
  });
  await t.test("apagou, sumiu; saiu da listinha, sumiu",async()=>{
    ok(await rui.from("items").delete().eq("id",it));A.ok(!(await avisos(ana,"ideia")).some(n=>n.target_id===it));
    ok(await bia.rpc("leave_listinha",{p_listinha:l}));A.equal(ok(await bia.from("notices").select("id").eq("listinha_id",l)).length,0);A.ok(!(await avisos(ana,"entrou")).some(n=>n.target_id===bia.uid));
  });
});

test("avisos de data",{timeout:60000},async t=>{
  const [ana,rui]=await Promise.all(["Lia","Edu"].map(conta)),l=ok(await ana.rpc("create_listinha",{p_name:"Nós",p_color:"sun"}));await entra(ana,l,rui);
  const so=`user_id in ('${ana.uid}','${rui.uid}')`,no=(d,k,h=19)=>{sql(`delete from notices where ${so} and kind='${k}'`);sql(`select private.dated('${d}',${h}); select private.dated('${d}',${h})`);return JSON.parse(sql(`select coalesce(json_agg(json_build_object('u',user_id,'t',title,'b',body,'go',go) order by title,user_id),'[]') from notices where ${so} and kind='${k}'`))};
  const show=uuid(),feito=uuid();
  await t.test("véspera: um dia antes, para todos, uma vez, e não do que já foi feito",async()=>{
    ok(await ana.from("items").insert([{id:show,listinha_id:l,title:"Show no parque",planned_on:"2027-03-10",place_name:"Ibirapuera"},{id:feito,listinha_id:l,title:"Já fomos",planned_on:"2027-03-10",place_name:null}]));ok(await ana.from("memories").insert({listinha_id:l,item_id:feito,title:"Já fomos",date:"2027-02-01"}));
    const v=no("2027-03-09","vespera");A.equal(v.length,2);A.equal(v[0].t,"É amanhã: Show no parque");A.equal(v[0].b,"Nós. Lugar: Ibirapuera");A.equal(v[0].go,`l/${l}/i/${show}`);A.equal(no("2027-03-08","vespera").length,0);A.equal(no("2027-03-10","vespera").length,0);
  });
  await t.test("aniversário: parabéns para a pessoa e aviso para os outros; 29/2 cai no 28",async()=>{
    ok(await rui.from("profiles").update({birthday:"02-29"}).eq("id",rui.uid));const v=no("2027-02-28","aniversario");A.deepEqual(v.map(x=>[x.u===rui.uid,x.t]),[[true,"Feliz aniversário, Edu!"],[false,"Hoje é aniversário de Edu"]]);
    A.equal(no("2028-02-28","aniversario").length,0);A.equal(no("2028-02-29","aniversario").length,2);
  });
  await t.test("retrospectivas: mês no último dia, ano em 31/12 às 18h, dezembro de manhã",async()=>{
    ok(await ana.from("memories").insert([{listinha_id:l,title:"a",date:"2026-12-31"},{listinha_id:l,title:"b",date:"2026-05-02"}]));
    let v=no("2026-12-31","retro",10);A.equal(v.length,2);A.equal(v[0].t,"Sua retrospectiva de dezembro chegou");A.equal(v[0].b,"Uma memória para rever. Vem assistir.");A.equal(v[0].go,`l/${l}/r/2026-12`);
    v=no("2026-12-31","retro",18);A.equal(v.length,4);A.equal(v[0].t,"Sua retrospectiva de 2026 chegou");A.equal(v[0].b,"2 memórias para rever. Vem assistir.");A.equal(v[0].go,`l/${l}/r/2026`);A.equal(no("2027-01-01","retro").length,0);A.equal(no("2027-02-28","retro",17).length,0);
    v=no("2027-02-28","retro");A.equal(v[0].t,"Sua retrospectiva de fevereiro chegou");for(const d of ["2027-02-27","2027-03-01","2027-03-31","2028-02-28"])A.equal(no(d,"retro").length,0,d);
  });
  await t.test("saudade: 3, 7, 14 e 30 dias, e para; quem abriu não recebe",async()=>{
    // Datas longe de hoje, para o teste valer também em fim de mês e em 28/2.
    sql(`update memories set date='2020-05-05' where listinha_id='${l}'; update profiles set birthday=null where id='${rui.uid}'`);
    ok(await ana.rpc("seen"));const falta=n=>{sql(`delete from notices where ${so}`);sql(`update private.presence set seen_at=(private.hoje()-${n}+time '12:00') at time zone 'America/Sao_Paulo' where user_id='${ana.uid}'`);sql("select private.dated(private.hoje(),10)");return sql(`select title||' / '||body from notices where user_id='${ana.uid}' and kind='voltar'`)};
    sql(`update items set planned_on=null where id='${show}'`);
    A.equal(falta(2),"");A.equal(falta(3),"“Show no parque” continua na lista / Já dá para marcar o dia?");A.match(falta(7),/^Uma semana sem abrir a Listinha/);A.match(falta(14),/saudade/);A.match(falta(30),/^Faz um mês, hein\?/);A.equal(falta(40),"");
    A.equal(sql(`select count(*) from notices where user_id='${rui.uid}' and kind='voltar'`),"0");
  });
  await t.test("de noite chega na hora; com o silêncio ligado, espera as 8h",()=>{
    const noite=x=>sql(`begin; update private.push_config set quieto=${x}; select to_char(private.due('2027-01-10 23:30-03') at time zone 'America/Sao_Paulo','DD HH24:MI'); rollback`);A.equal(noite(false),"10 23:30");A.equal(noite(true),"11 08:00");
    sql("update private.push_config set quieto=true");t.after(()=>sql("update private.push_config set quieto=false"));
    const h=x=>sql(`select to_char(private.due('${x}') at time zone 'America/Sao_Paulo','DD HH24:MI')`);A.equal(h("2027-01-10 23:30-03"),"11 08:00");A.equal(h("2027-01-10 03:00-03"),"10 08:00");A.equal(h("2027-01-10 22:59-03"),"10 22:59");A.equal(h("2027-01-10 08:00-03"),"10 08:00");
  });
});

test("envio para o celular",{timeout:60000},async t=>{
  const {responde}=await import("../supabase/functions/avisos/index.ts"),[ana,rui]=await Promise.all(["Noa","Ivo"].map(conta)),l=ok(await ana.rpc("create_listinha",{p_name:"Nós",p_color:"sun"}));await entra(ana,l,rui);
  const site="https://exemplo.test/listinha/grupos/",guardadas=sql("select publica||' '||privada from private.push_config");sql("update private.push_config set publica=null,privada=null");t.after(()=>{if(guardadas){const [p,d]=guardadas.split(" ");sql(`update private.push_config set publica='${p}',privada='${d}'`)}});
  const token=sql("select token from private.push_config"),caixa=[],resposta=new Map(),env={url:URL_,chave:SECRET,site,manda:async(u,o)=>{caixa.push([u,o]);return new Response(null,{status:resposta.get(u)?.shift()??201})}};
  const chama=(t=token)=>responde(new Request("http://x/",{method:"POST",headers:{"x-avisos":t}}),env),tudo=()=>sql(`update notices set due_at=now()-interval '1 second' where sent_at is null and user_id in ('${ana.uid}','${rui.uid}')`);
  const ap=await aparelho(),velho=await aparelho(),E=n=>`https://fcm.googleapis.com/fcm/send/${n}-${id}`;
  // O banco local não chama ninguém: aqui quem chama a função é o teste. Outras contas do banco ficam de fora.
  sql(`update notices set sent_at=now() where sent_at is null; delete from private.push_devices; update private.push_config set url='http://127.0.0.1:9/'`);t.after(()=>sql("update private.push_config set url=null"));
  ok(await ana.rpc("save_push",{p_endpoint:E("a"),p_p256dh:ap.p256dh,p_auth:ap.segredo}));ok(await ana.rpc("save_push",{p_endpoint:E("velho"),p_p256dh:velho.p256dh,p_auth:velho.segredo}));resposta.set(E("velho"),[410]);
  ok(await rui.from("items").insert({listinha_id:l,title:"Café às cegas"}));A.equal((await chama("errada")).status,403);
  A.equal(sql("select count(*) from private.push_config where publica is null"),"1","senha errada não cria chave");
  // A ideia sai na primeira chamada, sem espera, para os dois aparelhos da Ana.
  const saiu=await(await chama()).json(),publica=sql("select publica from private.push_config"),chaveV=await wc.subtle.importKey("raw",de(publica),{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  A.deepEqual(saiu,{foram:1,mortos:1});A.equal(caixa.length,2);
  const [,o]=caixa.find(([u])=>u===E("a")),msg=await abre(ap,o.body);A.equal(msg.web_push,8030);A.equal(msg.notification.title,"Ivo adicionou uma ideia");A.match(msg.notification.navigate,new RegExp(`^https://exemplo.test/listinha/grupos/#ir/l/${l}/i/`));
  const [,tk,k]=o.headers.authorization.match(/^vapid t=(.+), k=(.+)$/),[h,c,s]=tk.split(".");A.equal(k,publica);A.ok(await wc.subtle.verify({name:"ECDSA",hash:"SHA-256"},chaveV,de(s),new TextEncoder().encode(h+"."+c)));A.equal(JSON.parse(Buffer.from(c,"base64url")).aud,"https://fcm.googleapis.com");
  A.equal(sql(`select count(*) from private.push_devices where user_id='${ana.uid}'`),"1","o aparelho que sumiu foi esquecido");
  caixa.length=0;tudo();await chama();A.equal(caixa.length,0,"não repete");A.equal(sql("select publica from private.push_config"),publica,"a chave não muda");
  // Falha passageira tenta de novo uma vez.
  ok(await rui.from("items").insert({listinha_id:l,title:"Outra"}));tudo();resposta.set(E("a"),[503]);A.equal((await(await chama()).json()).foram,1);A.equal(caixa.length,2);
  // Quem desmarcou não recebe, mas o sininho guarda. Abrir o sininho antes não cancela a notificação: era assim que ela nunca chegava a quem estava com o app aberto.
  caixa.length=0;ok(await ana.from("notice_prefs").upsert({user_id:ana.uid,off:["ideia"]}));ok(await rui.from("items").insert({listinha_id:l,title:"Quieta"}));tudo();await chama();A.equal(caixa.length,0);A.equal((await avisos(ana,"ideia")).length,3);
  ok(await ana.from("notice_prefs").upsert({user_id:ana.uid,off:[]}));ok(await rui.from("items").insert({listinha_id:l,title:"Lida"}));ok(await ana.from("notices").update({read_at:new Date().toISOString()}).is("read_at",null));await chama();A.equal(caixa.length,1);A.equal((await abre(ap,caixa[0][1].body)).notification.body,"“Lida”, em Nós");A.equal(caixa[0][1].headers.urgency,"high");
  // Só o que ficou guardado pela noite e já foi lido deixa de tocar de manhã.
  caixa.length=0;ok(await rui.from("items").insert({listinha_id:l,title:"Da noite"}));sql(`update notices set created_at=now()-interval '9 hours',read_at=now()-interval '8 hours',due_at=now()-interval '1 second' where sent_at is null and user_id='${ana.uid}'`);sql("select private.tick()");await chama();A.equal(caixa.length,0);
  // Reabrir o app o dia inteiro não esgota o cadastro do aparelho; aparelhos novos sem parar, sim.
  for(let i=0;i<70;i++)ok(await ana.rpc("save_push",{p_endpoint:E("a"),p_p256dh:ap.p256dh,p_auth:ap.segredo}));
  // Aviso de teste: só para quem pediu, só com aparelho ligado, e fora das escolhas.
  ok(await ana.rpc("test_push"));await chama();A.equal(caixa.length,1);A.equal((await abre(ap,caixa[0][1].body)).notification.title,"Deu certo!");A.equal((await avisos(rui,"teste")).length,0);
  err(await rui.rpc("test_push"),"SEM_APARELHO");err(await cli(PUB).rpc("test_push"),"42501");ok(await ana.rpc("test_push"));A.equal((await avisos(ana,"teste")).length,1);solta(ana);
  // O relógio do banco só chama a função quando há o que mandar.
  A.equal(sql(`begin; delete from net.http_request_queue; select private.tick(); select count(*) from net.http_request_queue; rollback`).split("\n").pop(),"0");
  ok(await rui.from("items").insert({listinha_id:l,title:"Agora"}));tudo();
  const n=sql(`begin; delete from net.http_request_queue; select private.tick(); select headers->>'x-avisos' from net.http_request_queue; rollback`);A.equal(n.split("\n").pop(),token);
  // Trocar de conta no mesmo celular leva o aparelho junto.
  ok(await rui.rpc("save_push",{p_endpoint:E("a"),p_p256dh:ap.p256dh,p_auth:ap.segredo}));A.equal(sql(`select user_id from private.push_devices where endpoint='${E("a")}'`),rui.uid);ok(await ana.rpc("drop_push",{p_endpoint:E("a")}));A.equal(sql("select count(*) from private.push_devices"),"1");ok(await rui.rpc("drop_push",{p_endpoint:E("a")}));A.equal(sql("select count(*) from private.push_devices"),"0");
});
