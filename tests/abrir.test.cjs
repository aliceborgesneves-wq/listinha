// Abrir e fechar uma memória, quadro a quadro: a foto nunca some, não pula e anda para um lado só.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
const PORTA=3009,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("abrir e fechar memória",{timeout:90000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`ana-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:"Ana",username:"ana_"+id}));
  const l=ok(await c.rpc("create_listinha",{p_name:"Nós",p_color:"sun"}));
  const pint=await nav.newPage(),pinta=async(n,w,h)=>{await pint.setViewportSize({width:w,height:h});await pint.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;font:700 ${h/3}px sans-serif;color:#fff;background:repeating-linear-gradient(45deg,hsl(${n*47},55%,45%) 0 ${w/12}px,hsl(${n*47},55%,38%) 0 ${w/6}px)">${n+1}`);return pint.screenshot({type:"jpeg"})};
  const grandes=[],guarda=async(title,date,quantas,ini,cover)=>{const m=uuid();ok(await c.from("memories").insert({id:m,listinha_id:l,title,date}));let p0;
    for(let i=0;i<quantas;i++){const [w,h]=i%2?[640,480]:[480,640],p=`${l}/${uuid()}.jpg`,tb=`${l}/${uuid()}.jpg`;p0??=p;grandes.push(p);
      for(const [q,b] of [[p,await pinta(ini+i,w*2,h*2)],[tb,await pinta(ini+i,w,h)]])ok(await c.storage.from("media").upload(q,b,{contentType:"image/jpeg",cacheControl:"31536000"}));
      ok(await c.from("media").insert({memory_id:m,kind:"photo",path:p,thumb_path:tb,sort:i}))}
    if(cover)ok(await c.from("memories").update({cover:{p:p0,...cover}}).eq("id",m));return m};
  const m1=await guarda("Jantar","2026-12-09",7,0),m2=await guarda("Show","2026-12-05",4,3,{x:20,y:30,z:1.6});await guarda("Parque","2026-11-20",1,5);
  const x=await nav.newContext({...devices["iPhone 13"],locale:"pt-BR",serviceWorkers:"block"});await x.route(/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());
  // A foto grande demora, como numa rede de celular.
  let demora=1500;const pedidas=[];await x.route(/\/storage\/v1\/object\/sign\/media\//,async r=>{if(r.request().method()!=="GET")return r.continue();const g=grandes.some(p=>r.request().url().includes(p));pedidas.push([g,r.request().url()]);if(g)await new Promise(k=>setTimeout(k,demora));await r.continue().catch(()=>{})});
  const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
  await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").click();await p.locator("#btnBusca").waitFor();await p.click('[data-tab="mem"]');await p.locator(".card").first().waitFor();await p.waitForTimeout(1800);
  // As miniaturas de dentro já chegaram sem ninguém tocar, e nenhuma foto grande foi baixada à toa.
  A.equal(new Set(pedidas.filter(q=>!q[0]).map(q=>q[1])).size,12);A.equal(pedidas.filter(q=>q[0]).length,0);
  const grava=async(faz,ms=1100)=>{await p.evaluate(()=>{window.G=[];const cheia=i=>i&&i.complete&&i.naturalWidth>0,ve=e=>{for(;e;e=e.parentElement){const s=getComputedStyle(e);if(s.visibility==="hidden"||s.display==="none"||+s.opacity<.02)return false}return true};
      const f=()=>{const v=document.querySelector(".vfoto"),um=document.querySelector(".full:not(#porta) .gal .um [data-v]"),r=v&&ve(v)?v.getBoundingClientRect():null;
        /* O pedaço de cartão que aparece sem a foto dele: a moldura vazia seria um quadro branco. */
        const solto=r&&[...document.querySelectorAll("#v-mem .card,#v-mem .gcard")].filter(e=>ve(e)&&!ve(e.querySelector(".cover"))).map(e=>{const q=e.getBoundingClientRect(),k=q.width/e.offsetWidth,m=getComputedStyle(e).clipPath.match(/inset\(([\d.]+)px/);return {topo:q.top+(m?+m[1]*k:0),x:q.left,w:q.width,o:+getComputedStyle(e).opacity}});
        const mo=document.querySelector(".vmold"),mr=mo?.getBoundingClientRect(),cn=mo?.querySelector(".cnt"),alvo=[...document.querySelectorAll("#v-mem .card")].find(e=>e.textContent.includes(window.ALVO)),ac=alvo?.querySelector(".cnt");
        G.push({t:performance.now(),mold:mr&&{x:mr.x,y:mr.y,w:mr.width,b:mr.bottom,o:+getComputedStyle(mo).opacity,n:cn?.textContent},cnt:ac&&ve(ac)?+getComputedStyle(ac).opacity:0,solto,v:r&&[r.x,r.y,r.width,r.height],um:!!um&&ve(um)&&[...um.querySelectorAll("img")].some(cheia),card:[...document.querySelectorAll("#v-mem .cards>:not(.espera) .cover")].every(ve),ms:document.querySelectorAll('.full:not(#porta) .ft').length&&Math.min(...[...document.querySelectorAll('.full:not(#porta) .ft')].map(e=>e.offsetHeight))});if(window.G)window.Q=requestAnimationFrame(f)};window.Q=requestAnimationFrame(f)});
    await faz();await p.waitForTimeout(ms);return p.evaluate(()=>{cancelAnimationFrame(Q);return G})};
  const confere=(g,nome,sobe)=>{const v=g.filter(q=>q.v);A.ok(v.length>12,nome+": poucos quadros com a foto viajando: "+v.length);
    const w=v.map(q=>q.v[2]);for(let i=1;i<w.length;i++)A.ok(sobe?w[i]>=w[i-1]-.6:w[i]<=w[i-1]+.6,`${nome}: voltou no quadro ${i}: ${w[i-1]} → ${w[i]}`);
    // Nunca há moldura vazia: do cartão só aparecem título e data, colados embaixo da foto.
    const s=v.flatMap(q=>q.solto.map(e=>[e,q.v]));A.ok(s.length>3,nome+": título e data não acompanharam a foto");
    for(const [e,f] of s){A.ok(Math.abs(e.topo-f[1]-f[3])<4,`${nome}: quadro vazio, começa em ${e.topo} e a foto acaba em ${f[1]+f[3]}`);A.ok(Math.abs(e.x-f[0])<4&&Math.abs(e.w-f[2])<8,nome+": o título desgrudou da foto")}
    // O contorno e o número de fotos andam colados na foto, e ao fechar já chegam inteiros.
    const o=v.filter(q=>q.mold);A.ok(o.length>8,nome+": o contorno não acompanhou a foto");
    for(const q of o){const m=q.mold,f=q.v;A.ok(Math.abs(m.x-f[0])<4&&Math.abs(m.y-f[1])<4&&Math.abs(m.x+m.w-f[0]-f[2])<4&&Math.abs(m.b-f[1]-f[3])<4,nome+": o contorno desgrudou da foto");A.match(m.n,/^\d+ fotos?$/)}
    if(sobe)A.ok(o[0].mold.o>.7,nome+": o contorno sumiu de uma vez");
    else{A.ok(o.at(-1).mold.o>.99,nome+": o contorno não chegou com a foto");const n=g.slice(g.findIndex(q=>q.v)).map(q=>Math.max(q.mold?.o||0,q.cnt)),k=n.findIndex(q=>q>.02);for(let i=k+1;i<n.length;i++)A.ok(n[i]>=n[i-1]-.01,`${nome}: o número de fotos piscou no quadro ${i}`)}
    // Do começo da viagem em diante sempre há foto: a que viaja ou a do lugar de chegada.
    const i0=g.findIndex(q=>q.v);g.slice(i0).forEach((q,i)=>A.ok(q.v||(sobe?q.um:q.card),`${nome}: sem foto no quadro ${i}`))};
  const abre=n=>p.locator(".card",{hasText:n}).tap(),fecha=()=>p.locator(".full:not(#porta) #bk").tap(),calmo=()=>p.waitForFunction(()=>!document.querySelector(".indo,.vfoto"));
  for(const [n,m] of [["Jantar",m1],["Show",m2]]){
    await p.evaluate(n=>window.ALVO=n,n);const a=await grava(()=>abre(n));confere(a,"abrir "+n,true);
    // Todas as miniaturas prontas assim que a foto termina de crescer.
    A.ok(await p.locator(".gal .ft [data-v]>img:first-child").evaluateAll(is=>is.every(i=>i.complete&&i.naturalWidth)));
    A.equal(await p.locator(".gal .alta").count(),0,"a nítida ainda está chegando");await p.locator(".gal .um .alta").waitFor();await p.waitForTimeout(350);
    A.equal(new Set(await p.locator(".gal .um img").evaluateAll(is=>is.map(i=>{const c=getComputedStyle(i);return c.objectPosition+c.transform}))).size,1,"a nítida entra com o mesmo enquadramento");
    if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,n+"-aberta.png")})}
    const f=await grava(fecha);confere(f,"fechar "+n,false);
    // As fotos pequenas não encolhem nem somem enquanto a página se apaga.
    A.ok(f.filter(q=>q.ms).every(q=>q.ms>50),"as miniaturas perderam o tamanho ao fechar");
    await calmo();A.equal(await p.locator(".full:not(#porta)").count(),0);
  }
  // Fechar antes de terminar de abrir: continua de onde estava, e tudo volta a aparecer.
  const r=await grava(async()=>{await abre("Jantar");await p.waitForTimeout(250);await p.evaluate(()=>document.querySelector(".full:not(#porta) #bk").click())}),w=r.filter(q=>q.v).map(q=>q.v[2]);
  A.ok(w.every((v,i)=>!i||Math.abs(v-w[i-1])<60),"pulo ao fechar no meio: "+w.map(Math.round));await calmo();A.equal(await p.evaluate(()=>[...document.querySelectorAll("#v-mem .cover")].filter(e=>getComputedStyle(e).visibility==="hidden").length),0);
  // Tocar várias vezes seguidas não deixa nada para trás.
  for(let i=0;i<4;i++){await abre("Show");await p.waitForTimeout(90*i);await p.evaluate(()=>document.querySelector(".full:not(.indo):not(#porta) #bk")?.click());await calmo()}
  A.equal(await p.locator(".full:not(#porta)").count(),0);A.deepEqual(erros,[]);
});
