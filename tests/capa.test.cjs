// Capa da retrospectiva: a foto da listinha com o nome por cima. Sem foto, nome comprido, celular pequeno e iPad.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),{randomUUID:uuid}=require("node:crypto");
const {chromium,devices}=require("playwright"),{createClient}=require("@supabase/supabase-js");
const {URL_,PUB,SECRET}=require("./local.cjs"),servidor=require("./servidor.cjs");
// CAPA_FOTO e MEM_FOTO trocam as fotos inventadas por outras, para ver as telas.
const PORTA=3013,SITE=`http://127.0.0.1:${PORTA}/grupos/`,FOTOS=process.env.FOTOS,id=Date.now().toString(36),SENHA="senha-de-teste";
const cli=k=>createClient(URL_,k,{auth:{persistSession:false}}),adm=cli(SECRET),ok=r=>{A.equal(r.error,null,r.error&&r.error.message);return r.data};
test("capa da retrospectiva",{timeout:90000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const email=`capa-${id}@exemplo.test`,u=ok(await adm.auth.admin.createUser({email,password:SENHA,email_confirm:true})).user,c=cli(PUB);
  ok(await c.auth.signInWithPassword({email,password:SENHA}));ok(await c.from("profiles").insert({id:u.id,name:"Ana",username:"c_"+id}));
  const pint=await nav.newPage({viewport:{width:600,height:900}}),pinta=async(cor,arq)=>{if(arq)return fs.readFileSync(arq);await pint.setContent(`<body style="margin:0;height:100vh;background:${cor}">`);return pint.screenshot({type:"jpeg"})};
  const capa=await pinta("#3a7",process.env.CAPA_FOTO),mem=await pinta("#c53",process.env.MEM_FOTO);
  const sobe=async(l,b)=>{const p=`${l}/${uuid()}.jpg`;ok(await c.storage.from("media").upload(p,b,{contentType:"image/jpeg"}));return p};
  const cria=async(nome,{comCapa,comFoto})=>{const l=ok(await c.rpc("create_listinha",{p_name:nome,p_color:"sun"}));
    if(comCapa)ok(await c.from("listinhas").update({cover_path:await sobe(l,capa),cover_crop:{x:78,y:50,z:1}}).eq("id",l).select("id"));
    for(const d of ["2026-03-14","2026-05-02"]){const m=uuid();ok(await c.from("memories").insert({id:m,listinha_id:l,title:"Dia "+d,date:d}));if(comFoto){const p=await sobe(l,mem);ok(await c.from("media").insert({memory_id:m,kind:"photo",path:p,thumb_path:p,sort:0}))}}return l};
  const casos=[["Alice e Lucas",{comCapa:true,comFoto:true}],["Viagem com a turma da faculdade",{comCapa:true,comFoto:true}],["Domingo em família",{comFoto:true}],["Paralelepípedos",{}]],ls=[];for(const [n,o] of casos)ls.push(await cria(n,o));
  await Promise.all(Object.entries({celular:devices["iPhone 13"],pequeno:{viewport:{width:320,height:568}},ipad:{viewport:{width:1180,height:820}}}).map(async([ap,conf])=>{
    const x=await nav.newContext({...conf,locale:"pt-BR",serviceWorkers:"block"});await x.route(FOTOS?/openstreetmap|openfreemap|komoot/:/fonts\.g|openstreetmap|openfreemap|komoot/,r=>r.abort());const p=await x.newPage();p.setDefaultTimeout(8000);p.on("pageerror",e=>erros.push(e.stack));
    const shot=async n=>{if(FOTOS){fs.mkdirSync(FOTOS,{recursive:true});await p.screenshot({path:path.join(FOTOS,`${ap}-${n}.png`)})}};
    // Aqui a retrospectiva só anda com o toque: o tempo de cada tela (4800 ms) fica parado.
    await p.addInitScript(()=>{const s=setTimeout;window.setTimeout=(f,ms,...a)=>ms===4800?0:s(f,ms,...a)});
    const calma=()=>p.evaluate(()=>Promise.all(document.querySelector(".cpa").getAnimations({subtree:true}).map(a=>a.finished)));
    await p.goto(SITE);await p.fill("#em",email);await p.fill("#pw",SENHA);await p.getByRole("button",{name:"Entrar",exact:true}).click();await p.locator(".alb.meio [data-l]").waitFor();
    for(const [i,[nome,o]] of casos.entries()){
      await p.evaluate(l=>location.hash="#/l/"+l,ls[i]);await p.locator("#titulo",{hasText:nome}).waitFor();await p.locator('.tb[data-tab="retro"]').click();await p.locator("#play").click();await p.locator(".cpa h2").waitFor();
      const temFoto=!!(o.comCapa||o.comFoto);A.equal(await p.locator(".st .cp img").count()>0,temFoto,nome+": foto na abertura");A.equal(await p.locator(".st.claro").count(),temFoto?0:1);
      if(o.comCapa)A.equal(await p.locator(".st .cp img").first().evaluate(i=>getComputedStyle(i).objectPosition),"78% 50%");
      await calma();
      const m=await p.evaluate(()=>({fora:[...document.querySelectorAll(".cpa h2 span,.cpa p")].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth||r.top<60||r.bottom>innerHeight}).length,texto:document.querySelector(".cpa h2").innerText.replace(/\s+/g," ").trim(),linha:document.querySelector(".cpa p").textContent,letra:document.fonts.check('40px "Letra da Listinha Forte"'),grifos:document.querySelectorAll(".lam .traco-ano path[d]").length}));
      A.deepEqual(m,{fora:0,texto:nome,linha:"2 memórias de 2026",letra:true,grifos:1},ap+" "+nome);await shot(i+"-abertura");
      await p.locator(".tapr").click();await p.locator(".st .cap h2",{hasText:"Dia 2026-03-14"}).waitFor();await p.waitForTimeout(800);if(!i)await shot("0-memoria");
      // Memória: uma barra só, o fio emendando de ponta a ponta e o nome inteiro dentro da tela.
      A.deepEqual(await p.evaluate(()=>{const f=document.querySelector(".fio .traco-ano").getBoundingClientRect(),d=[...document.querySelectorAll(".fio .traco-ano path")].map(x=>x.getAttribute("d"));return {barras:document.querySelectorAll(".prog i").length,telas:document.querySelectorAll(".lam").length,fio:[Math.round(f.left),Math.round(f.width)===document.querySelector(".st").clientWidth,/^M0 8C.* 100 8$/.test(d[0])],fora:[...document.querySelectorAll(".fio h2 span,.fio .dt")].filter(e=>{const r=e.getBoundingClientRect();return r.left<0||r.right>innerWidth||r.bottom>innerHeight}).length}}),{barras:1,telas:1,fio:[0,true,true],fora:0},ap+" "+nome);
      A.equal(await p.locator(".cpa").count(),0);
      // A linha não para: leva a tela inteira (4800 ms) para ir de uma borda à outra.
      A.equal(await p.locator(".fio .traco-ano path").evaluate(e=>Math.round(e.getAnimations()[0].effect.getComputedTiming().endTime)),4800);
      await p.locator(".tapr").click();await p.locator(".st .cap h2",{hasText:"05-02"}).waitFor();await p.locator(".tapr").click();await p.locator(".cpa",{hasText:"Que venham mais"}).waitFor();
      if(i%3===0){await calma();await shot(i+"-fim")}
      await p.locator(".sx").click();await p.locator(".st").waitFor({state:"detached"});/* em celular baixo o botão de assistir só aparece rolando, e o topo some junto */await p.evaluate(()=>{document.querySelector("#v-retro").scrollTop=0});await p.locator("#btnVolta").click();await p.locator("#livro").waitFor({state:"hidden"});
    }
    await x.close();
  }));
  A.deepEqual(erros,[]);
});
