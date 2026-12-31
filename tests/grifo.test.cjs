// O grifo da barra desliza de uma aba para a outra, com a mesma espessura, e para certinho embaixo do nome.
const test=require("node:test"),A=require("node:assert/strict"),{chromium,devices}=require("playwright"),servidor=require("./servidor.cjs");
const PORTA=+(process.env.PORTA||3021);
test("grifo da barra",{timeout:60000},async t=>{
  const srv=await servidor(PORTA),nav=await chromium.launch(),erros=[];t.after(async()=>{await nav.close();srv.closeAllConnections();srv.close()});
  const p=await(await nav.newContext({...devices["iPhone 13"],serviceWorkers:"block"})).newPage();p.on("pageerror",e=>erros.push(e.message));
  await p.route(/fonts\.g|openstreetmap|openfreemap|supabase\.co/,r=>r.abort());await p.goto(`http://127.0.0.1:${PORTA}/grupos/`);
  const r=await p.evaluate(async()=>{
    document.querySelector("#porta")?.remove();const l=$("#livro");l.hidden=false;l.style.cssText="visibility:visible;transform:none;display:block";
    const k=$("#abas .mk1"),px=n=>parseFloat(k.style.getPropertyValue(n)),dorme=n=>new Promise(r=>setTimeout(r,n)),toca=q=>{document.querySelectorAll(".tb").forEach(b=>b.dataset.tab===q?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"))};
    const alvo=()=>{const s=$(".tb[aria-current] span");return[s.parentNode.offsetLeft+s.offsetLeft-6,s.offsetWidth+12]},onde=()=>[px("--mx"),px("--mw")],altura=()=>k.offsetHeight;
    const vai=q=>{toca(q);marcaAba();marcaAba(true)};
    grifo.aba=null;toca("lista");marcaAba();const ini=onde(),iniA=alvo();
    vai("retro");const xs=[],hs=new Set();for(let i=0;i<200&&grifo.quadro;i++){await new Promise(r=>requestAnimationFrame(r));xs.push(onde());hs.add(altura())}
    const fim=onde(),fimA=alvo();
    vai("lista");await dorme(200);const antes=onde();vai("mem");const depois=onde();await dorme(1500);const m=onde(),mA=alvo();
    toca("mapa");marcaAba();await dorme(50);const semA=onde(),semB=alvo();
    const z=getComputedStyle($(".mais")).zIndex,zk=getComputedStyle(k).zIndex;
    return{ini,iniA,xs,hs:[...hs],fim,fimA,antes,depois,m,mA,semA,semB,z,zk}});
  A.ok(r.iniA[1]>20);A.deepEqual(r.ini,r.iniA);A.deepEqual(r.fim,r.fimA);A.deepEqual(r.m,r.mA);A.deepEqual(r.semA,r.semB);
  A.ok(new Set(r.xs.map(x=>x[0].toFixed())).size>8,"desliza em vários passos");A.deepEqual(r.hs,[18]);
  A.deepEqual(r.depois,r.antes,"toque no meio não faz o grifo pular");A.ok(r.xs.every((x,i)=>!i||x[0]>=r.xs[i-1][0]-.01));
  A.ok(+r.z>+r.zk,"passa por trás do botão de mais");A.deepEqual(erros,[]);
});
