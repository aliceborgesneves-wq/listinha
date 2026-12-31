"use strict";
/* A aba Mapa: fundo em cores calmas, as fotos nos lugares e, embaixo, um cartão por memória ou ideia.
   Passar o cartão leva o mapa até o lugar. Abre com a região que tem mais lugares inteira à vista.
   O fundo é desenhado pelo MapLibre (vendor/) com dados do OpenFreeMap, que não pede conta nem chave.
   Em aparelho que não abre esse desenho, fica o mapa simples do index.html, com o Leaflet. */
const Mapa=(()=>{
  const LL=o=>[o.lng,o.lat],R=Math.PI/180;
  const km=(a,b)=>{const x=(b[0]-a[0])*R*Math.cos((a[1]+b[1])/2*R),y=(b[1]-a[1])*R;return Math.hypot(x,y)*6371};
  const PT=(ll,p)=>({type:"Feature",properties:p,geometry:{type:"Point",coordinates:ll}});
  let gl=null,estado="",palco,tira,todosB,pins=[],sel=null,cartas=[],atual=-1,toque=false,todos=false,rodando=0,ultT=0,zc=0,marcas="";

  /* ---------- o desenho do mapa ---------- */
  const CLARO={terra:"#f8f1e3",agua:"#cbe1ee",mata:"#dbe8cf",verde:"#dce9cd",areia:"#fbe6bd",gelo:"#fbfaf6",predio:"#f2e8d5",r:["#ffffff","#ffffff","#ffffff","#fffdf8","#fffdf8"],b:["#ecdcbf","#eee1c8","#efe5d1","#efe7d6","#f1eadb"],longe:"#fffdf8",txt:"#6b6457",rua:"#8d8677",mar:"#6d98b4",halo:"#fbf6ecee",divisa:"#dccfb8"};
  const ESCURO={terra:"#0b0b0b",agua:"#0b1c28",mata:"#0d1710",verde:"#101a13",areia:"#2a2415",gelo:"#1c1f21",predio:"#161616",r:["#474747","#3c3c3c","#323232","#282828","#202020"],b:["#0b0b0b","#0b0b0b","#0b0b0b","#0b0b0b","#0b0b0b"],longe:"#3c3c3c",txt:"#cfcac0",rua:"#8f8b84",mar:"#6f9bb8",halo:"#000000e6",divisa:"#4a463f"};
  function estilo(){
    const C=escuro()?ESCURO:CLARO;
    const L=[],lz=(...z)=>["interpolate",["exponential",1.55],["zoom"],...z],aos=(...z)=>["interpolate",["linear"],["zoom"],...z],classe=(...c)=>["in",["get","class"],["literal",c]];
    const camada=(id,type,src,o)=>L.push({id,type,source:"mundo","source-layer":src,...o});
    const area=(id,src,cor,o={})=>camada(id,"fill",src,{...o,paint:{"fill-color":cor,...o.paint}}),linha=(id,src,paint,o={})=>camada(id,"line",src,{layout:{"line-cap":"round","line-join":"round"},paint,...o});
    L.push({id:"fundo",type:"background",paint:{"background-color":C.terra}});
    area("mata","landcover",C.mata,{filter:classe("wood")});area("gelo","landcover",C.gelo,{filter:classe("ice")});area("verde","landcover",C.verde,{filter:classe("grass")});
    area("parque","park",C.mata,{minzoom:9,paint:{"fill-opacity":.45}});area("areia","landcover",C.areia,{filter:classe("sand")});
    area("agua","water",C.agua,{filter:["!=",["get","brunnel"],"tunnel"]});linha("rio","waterway",{"line-color":C.agua,"line-width":lz(9,.5,16,5)},{minzoom:9,filter:["!=",["get","brunnel"],"tunnel"]});
    linha("estados","boundary",{"line-color":C.divisa,"line-width":1,"line-dasharray":[3,2]},{maxzoom:11,filter:["all",["==",["get","admin_level"],4],["!=",["get","maritime"],1]]});
    linha("paises","boundary",{"line-color":C.divisa,"line-width":lz(2,.8,9,2)},{filter:["all",["==",["get","admin_level"],2],["!=",["get","maritime"],1]]});
    area("predio","building",C.predio,{minzoom:14.6,paint:{"fill-opacity":aos(14.6,0,15.4,.8)}});
    linha("longe","transportation",{"line-color":C.longe,"line-width":lz(6,.8,10,1.8,11,2.6),"line-opacity":aos(6.5,0,7.8,1)},{maxzoom:11,filter:classe("motorway","trunk")});
    const tipos=[["motorway","trunk"],["primary"],["secondary"],["tertiary"],["minor","service"]],desde=[11,9.6,10.6,11.6,12.8],larg=[[11,1.5,14,4.5,17,20],[11,1.1,14,3.8,17,17],[11.4,.6,14,3,17,14],[12,.3,14,2,17,11],[13,.2,14.5,1.5,17,9]],tunel=["case",["==",["get","brunnel"],"tunnel"],.35,1];
    for(let k=4;k>=0;k--)linha("borda"+k,"transportation",{"line-color":C.b[k],"line-width":lz(...larg[k].map((v,i)=>i%2?v+2:v)),"line-opacity":tunel},{filter:classe(...tipos[k]),minzoom:Math.max(desde[k],11)});
    for(let k=4;k>=0;k--)linha("rua"+k,"transportation",{"line-color":C.r[k],"line-width":lz(...larg[k]),"line-opacity":tunel},{filter:classe(...tipos[k]),minzoom:desde[k]});
    const nome=["coalesce",["get","name:pt"],["get","name:latin"],["get","name"]],texto=(id,src,layout,paint,o)=>camada(id,"symbol",src,{layout:{"text-font":["Hanken Grotesk"],"text-field":nome,"text-max-width":7,...layout},paint:{"text-color":C.txt,"text-halo-color":C.halo,"text-halo-width":1.6,...paint},...o});
    texto("n-rua","transportation_name",{"symbol-placement":"line","text-size":aos(14,10.5,17,13),"symbol-spacing":320},{"text-color":C.rua},{minzoom:14.2,filter:classe("motorway","trunk","primary","secondary","tertiary","minor")});
    texto("n-mar","water_name",{"text-size":aos(3,12,13,15),"text-letter-spacing":.06},{"text-color":C.mar,"text-halo-width":0},{minzoom:2,filter:["==",["geometry-type"],"Point"]});
    /* O nome desvia para cima ou para baixo quando há uma foto em cima dele. */
    const desvia={"text-variable-anchor":["center","top","bottom"],"text-radial-offset":2.9,"symbol-sort-key":["coalesce",["get","rank"],99]};
    texto("n-bairro","place",{"text-size":aos(11.5,11,15,15),"symbol-sort-key":["coalesce",["get","rank"],99]},{},{minzoom:11,maxzoom:16,filter:classe("suburb","quarter","neighbourhood")});
    texto("n-vila","place",{"text-size":aos(8,11.5,13,16),...desvia},{},{minzoom:8,maxzoom:14,filter:["any",classe("town"),["all",classe("village"),[">=",["zoom"],10.5]]]});
    texto("n-cidade","place",{"text-size":aos(4,12,10,18),...desvia},{},{minzoom:3.4,maxzoom:12,filter:classe("city")});
    texto("n-estado","place",{"text-size":aos(3.5,10.5,7,13),"text-letter-spacing":.04},{"text-color":C.rua},{minzoom:3.6,maxzoom:6,filter:classe("state")});
    texto("n-pais","place",{"text-size":aos(1.5,11,5,16),"symbol-sort-key":["coalesce",["get","rank"],99]},{},{maxzoom:5.5,filter:classe("country")});
    // Marcas invisíveis embaixo das fotos: guardam o espaço delas, e nenhum nome do mapa fica escondido atrás.
    L.push({id:"vagas",type:"symbol",source:"vagas",layout:{"icon-image":["get","v"],"icon-allow-overlap":true,"icon-padding":0}});
    return{version:8,sources:{mundo:{type:"vector",url:"https://tiles.openfreemap.org/planet"},vagas:{type:"geojson",data:{type:"FeatureCollection",features:[]}}},layers:L};
  }

  /* ---------- câmera ---------- */
  const dur=ms=>reduced()?0:ms;
  function voa(c,z,ms){gl.stop();gl.flyTo({center:c,zoom:z,offset:[0,-60],duration:dur(ms),curve:1.25,essential:true})}
  function enquadra(ps,ms,{max=14.6,lado=68}={}){
    if(!ps.length)return;const b=new maplibregl.LngLatBounds();ps.forEach(p=>b.extend(p.ll));
    const h=gl.getContainer().clientHeight,k=Math.min(1,(h-90)/460),cam=gl.cameraForBounds(b,{padding:{top:190*k,bottom:270*k,left:lado,right:lado+44},maxZoom:max});if(!cam)return;
    gl.stop();if(dur(ms))gl.flyTo({...cam,duration:ms,curve:1.25,essential:true});else gl.jumpTo(cam);
  }
  // Os lugares mais perto uns dos outros: o mapa abre neles, e não no país inteiro por causa de uma viagem.
  const regiao=()=>{let m=[];for(const p of pins){const q=pins.filter(x=>km(p.ll,x.ll)<25);if(q.length>m.length)m=q}return m};

  /* ---------- fotos no mapa: seguem o fundo, juntam e separam com mola, sem uma cobrir a outra ---------- */
  function fazPinos(gs,f){
    pins.forEach(p=>p.el.remove());sel=null;
    pins=gs.map((g,i)=>{
      const o=g[0],b=document.createElement("button");b.type="button";b.className="pino "+TINT[catIdx(o.category_id)%4];
      b.innerHTML=`<span class="pp"><span class="pf">${bolaMapa(o,f)}</span></span><b class="qt" hidden></b><em class="rot">${esc(g[1]?nomeLugar(g):(o.place_name||"").trim()||o.title)}</em>`;
      const p={g,ll:LL(o),el:b,i,x:0,y:0,rx:0,ry:0,vx:0,vy:0,lider:null,k:0,novo:true,turma:[]};b.onclick=ev=>{ev.stopPropagation();tocaPino(p)};palco.append(b);return p});
    hidrata(palco);
  }
  function junta(){
    const e=512*2**gl.getZoom(),px=ll=>{const s=Math.sin(ll[1]*R);return[(ll[0]+180)/360*e,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*e]},lid=[],f=S.mapMode==="fomos";
    pins.forEach(p=>p.turma=[]);
    for(const p of [...pins].sort((a,b)=>(b===sel)-(a===sel)||a.i-b.i)){
      p.m=px(p.ll);let l=null,d=62;for(const q of lid){const k=Math.hypot(q.m[0]-p.m[0],q.m[1]-p.m[1]);if(k<d){d=k;l=q}}
      if(l)l.turma.push(p);else lid.push(p);const k=l?l.turma.length:0;if(p.lider!==l||p.k!==k){p.lider=l;p.k=k;if(!p.novo)p.muda=true}}
    zc=gl.getZoom();
    for(const p of pins){
      const c=p.el.classList,n=p.g.length+p.turma.reduce((s,q)=>s+q.g.length,0),b=p.el.querySelector(".qt");
      c.toggle("some",!!p.lider&&p.k>2);c.toggle("atr",!!p.lider);c.toggle("sel",p===sel);c.toggle("lid",!!p.turma.length);
      b.hidden=!!p.lider||n<2;b.textContent=n;p.el.tabIndex=p.lider?-1:0;p.el.setAttribute("aria-hidden",String(!!p.lider));
      p.el.setAttribute("aria-label",p.turma.length?`${pl(p.turma.length+1,"lugar","lugares")} juntos, aproximar`:p.g[1]?`${nomeLugar(p.g)}, ${quantos(p.g,f)}`:p.g[0].title);
      p.el.style.zIndex=p===sel?900:p.lider?50-Math.min(p.k,40):100}
    nomes(lid);const m=JSON.stringify(lid.map(p=>[p.i,p.turma.length||p===sel?1:0]));
    if(m!==marcas){marcas=m;gl.getSource("vagas")?.setData({type:"FeatureCollection",features:lid.map(p=>PT(p.ll,{v:p.turma.length?"vaga-so":p===sel?"vaga-sel":"vaga"}))})}
    acorda();
  }
  // O nome embaixo da foto só aparece onde não encosta em outra foto nem em outro nome.
  const medidas=new WeakMap();
  function nomes(lid){
    const bate=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1],caixas=lid.map(p=>{const r=p.turma.length?44:31;return[p,[p.m[0]-r,p.m[1]-r,p.m[0]+r,p.m[1]+r]]}),ok=[];
    for(const p of lid){
      const e=p.el.querySelector(".rot");let q=medidas.get(e);
      if(!q){const g=document.createRange();g.selectNodeContents(e);const z=g.getBoundingClientRect();q=[z.width/2+2,z.height,e.offsetTop];if(z.width)medidas.set(e,q)}
      const b=[p.m[0]-q[0],p.m[1]+q[2],p.m[0]+q[0],p.m[1]+q[2]+q[1]],livre=p===sel||!caixas.some(([o,c])=>o!==p&&bate(b,c))&&!ok.some(c=>bate(b,c));
      p.el.classList.toggle("semrot",!livre);if(livre&&!p.turma.length)ok.push(b)}
  }
  function quadro(t){
    const dt=Math.min(.034,Math.max(.001,(t-ultT)/1e3));ultT=t;let vivo=false;
    for(const p of pins){
      const a=gl.project((p.lider||p).ll),s=!p.lider?[0,0]:p.k===1?[17,-13]:p.k===2?[-17,-13]:[0,0],X=a.x+s[0],Y=a.y+s[1];
      if(p.muda){p.rx=p.x-X;p.ry=p.y-Y;p.muda=false}p.novo=false;
      if(p.rx||p.ry||p.vx||p.vy){
        const n=Math.ceil(dt/.012),h=dt/n;for(let i=0;i<n;i++){p.vx+=(-150*p.rx-19*p.vx)*h;p.vy+=(-150*p.ry-19*p.vy)*h;p.rx+=p.vx*h;p.ry+=p.vy*h}
        if(Math.abs(p.rx)+Math.abs(p.ry)+(Math.abs(p.vx)+Math.abs(p.vy))*.05<.2||reduced())p.rx=p.ry=p.vx=p.vy=0;else vivo=true}
      p.x=X+p.rx;p.y=Y+p.ry;p.el.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`}
    return vivo;
  }
  function acorda(){if(rodando)return;const g=t=>{rodando=0;if(quadro(t)&&S.tab==="mapa")rodando=requestAnimationFrame(g)};rodando=requestAnimationFrame(g)}
  function tocaPino(p){
    // Lugares diferentes ficam a mais de 40 m, então de perto toda turma se separa.
    if(p.turma.length){enquadra([p,...p.turma],900,{max:17});return}
    if(cartas[atual]?.p===p){abre(atual);return}
    toque=true;vai(cartas.findIndex(c=>c.p===p));
  }

  /* ---------- cartões ---------- */
  const abre=i=>{const {o}=cartas[i];S.mapMode==="fomos"?openMemory(o.id,tira.children[i].querySelector(".lf")):openItem(o.id)};
  const passo=()=>tira.children[1]?tira.children[1].offsetLeft-tira.children[0].offsetLeft:tira.clientWidth;
  function inclina(){
    const w=passo(),m=tira.scrollLeft/w,k=Math.round(m);
    for(let i=Math.max(0,k-2);i<=Math.min(cartas.length-1,k+2);i++){const b=tira.children[i],d=Math.max(-1,Math.min(1,i-m)),im=b.querySelector("img");b.style.setProperty("--d",Math.abs(d).toFixed(3));if(im)im.style.translate=`${(d*-16).toFixed(1)}px 0`}
  }
  function parou(){
    const k=Math.max(0,Math.min(cartas.length-1,Math.round(tira.scrollLeft/passo())));if(!cartas[k]||k===atual&&!toque)return;
    const p=cartas[k].p,primeira=atual<0&&!toque,mesmo=sel===p&&!toque;atual=k;toque=false;sel=p;junta();if(primeira||mesmo)return;
    const longe=km(gl.getCenter().toArray(),p.ll)>25;todosAceso(false);voa(p.ll,Math.max(longe?12.4:13,p.lider||p.turma.length?gl.getZoom():0),longe?1700:1050);
  }
  function vai(i){const x=i*passo();if(Math.abs(tira.scrollLeft-x)<2)parou();else tira.scrollTo({left:x,behavior:reduced()?"auto":"smooth"})}
  const todosAceso=v=>{todos=v;todosB.setAttribute("aria-pressed",String(v));todosB.setAttribute("aria-label",v?"Voltar para perto":"Ver todos os lugares")};
  function fazCartas(f){
    const perto=new Set(regiao()),q=o=>String(o.date||o.created_at);
    cartas=pins.flatMap(p=>p.g.map(o=>({o,p}))).sort((a,b)=>perto.has(b.p)-perto.has(a.p)||q(b.o).localeCompare(q(a.o))||String(b.o.created_at).localeCompare(String(a.o.created_at)));
    tira.innerHTML=cartas.map(({o})=>`<button type="button" class="mct ${TINT[catIdx(o.category_id)%4]}"><span class="lf">${bolaMapa(o,f)}</span><span class="cx"><b>${esc(o.title)}</b><small>${esc((o.place_name||"").trim())}</small><small>${f?esc(dataLugar(o)):"Ver ideia"}</small></span></button>`).join("");
    hidrata(tira);tira.hidden=!cartas.length;$("#v-mapa").classList.toggle("vazio",!cartas.length);
    [...tira.children].forEach((b,i)=>b.onclick=()=>{if(i===atual)abre(i);else{toque=true;vai(i)}});
  }

  /* ---------- liga e atualiza ---------- */
  function liga(){
    const casa=$("#map"),v=$("#v-mapa"),svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    gl=new maplibregl.Map({container:casa,style:estilo(),center:[-52,-14.5],zoom:3,minZoom:1.5,maxZoom:18.5,attributionControl:false,dragRotate:false,pitchWithRotate:false,fadeDuration:220,pixelRatio:Math.min(2,devicePixelRatio||1)});
    gl.touchZoomRotate.disableRotation();gl.touchPitch.disable();gl.keyboard.disableRotation();v.classList.add("novo");
    const vaga=(w,h)=>({width:w,height:h,data:new Uint8Array(w*h*4)});gl.on("styleimagemissing",e=>{const m={vaga:[104,116],"vaga-so":[74,74],"vaga-sel":[110,144]}[e.id];if(m&&!gl.hasImage(e.id))gl.addImage(e.id,vaga(...m))});
    palco=document.createElement("div");palco.className="palco";casa.append(palco);
    casa.insertAdjacentHTML("beforeend",`<small class="cred"><a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>, dados do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></small>`);
    v.insertAdjacentHTML("beforeend",`<div class="ctl"><button type="button" class="tudo">${svg("M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5")}</button><div><button type="button" aria-label="Aproximar">${svg("M12 5v14M5 12h14")}</button><button type="button" aria-label="Afastar">${svg("M5 12h14")}</button></div></div><div class="carr" role="group" aria-label="Lugares, deslize para o lado" hidden></div>`);
    const [t,mais,menos]=v.querySelectorAll(".ctl button");todosB=t;tira=v.querySelector(".carr");todosAceso(false);
    const zoom=d=>gl.zoomTo(gl.getZoom()+d,{duration:dur(380),essential:true});mais.onclick=()=>zoom(1);menos.onclick=()=>zoom(-1);
    t.onclick=()=>{todosAceso(!todos);enquadra(todos?pins:regiao(),1300,todos?{lado:74}:{})};
    let espera_;tira.addEventListener("scroll",()=>{inclina();clearTimeout(espera_);espera_=setTimeout(parou,130)},{passive:true});
    // No computador, a rodinha do mouse em cima dos cartões passa um de cada vez.
    let roda=0;tira.addEventListener("wheel",e=>{if(Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;e.preventDefault();const ag=Date.now(),i=Math.round(tira.scrollLeft/passo())+Math.sign(e.deltaY);if(ag-roda<350||!cartas[i])return;roda=ag;vai(i)},{passive:false});
    gl.on("move",()=>{if(Math.abs(gl.getZoom()-zc)>.12)junta();quadro(performance.now())});gl.on("moveend",()=>{junta();quadro(performance.now())});gl.on("resize",()=>quadro(performance.now()));
    gl.on("load",()=>{marcas="";junta()});gl.on("error",e=>console.warn("mapa",e.error?.message||e));
    new ResizeObserver(()=>{if(casa.clientWidth){gl.resize();quadro(performance.now());if(tira.children.length&&atual>=0)tira.scrollLeft=atual*passo()}}).observe(casa);
  }
  function atualiza(){
    const f=S.mapMode==="fomos",ord=(a,b)=>String(b.date||b.created_at).localeCompare(String(a.date||a.created_at))||String(b.created_at).localeCompare(String(a.created_at));
    const os=(f?S.mems:S.items.filter(i=>!isDone(i))).filter(o=>o.lat!=null&&o.lng!=null).sort(ord),chave=S.g.id+S.mapMode;
    // Nada mudou: o mapa fica como a pessoa deixou.
    const sig=chave+JSON.stringify(os.map(o=>[o.id,o.lat,o.lng,o.title,o.date,o.place_name,o.category_id,bolaMapa(o,f)]));if(sig===mapaSig)return;
    const novos=!mapaSig.startsWith(chave),era=novos?null:cartas[atual]?.o.id;mapaSig=sig;
    fazPinos(juntaLugares(os),f);fazCartas(f);marcas="";atual=-1;toque=false;
    const i=era?cartas.findIndex(c=>c.o.id===era):-1;
    if(cartas.length){atual=Math.max(0,i);sel=cartas[atual].p}tira.scrollLeft=atual>0?atual*passo():0;inclina();
    // Só chegou um dado novo: troca as fotos e os cartões no lugar, sem mexer no mapa.
    if(i<0){todosAceso(false);if(cartas.length)enquadra(regiao(),0);else gl.jumpTo({center:[-52,-14.5],zoom:3})}
    junta();quadro(performance.now());
    $("#mapMsg").innerHTML=os.length?"":semLugar(f);if(!novos||!cartas.length)return;
    [...pins].sort((a,b)=>a.x-b.x).slice(0,24).forEach((p,i)=>{for(const e of p.el.querySelectorAll(".qt:not([hidden]),.rot"))A(e,[{opacity:0},{}],{duration:300,delay:600+i*55});A(p.el.firstChild,[{opacity:0,transform:"translateY(-60px) scale(.4)"},{opacity:1,offset:.3},{opacity:1,transform:"none"}],{duration:760,delay:200+i*55,easing:mola})});
    // Entra a tira inteira: mexer em cada cartão tiraria o encaixe do lugar.
    A(tira,[{opacity:0,transform:"translateX(120px)"},{opacity:1,transform:"none"}],{duration:720,delay:300,easing:mola});
  }

  // Trocar entre claro e escuro redesenha o fundo; as fotos ficam onde estão.
  let tom=escuro();addEventListener("aparencia",()=>{if(tom===escuro())return;tom=escuro();if(gl){gl.setStyle(estilo());marcas="";gl.once("idle",()=>{marcas="";junta()})}});

  /* ---------- carregar ---------- */
  const poeCss=()=>new Promise((ok,no)=>{const l=document.createElement("link");l.rel="stylesheet";l.href="../vendor/maplibre-gl.css";l.onload=ok;l.onerror=no;document.head.prepend(l)});
  const poeJs=()=>new Promise((ok,no)=>{const s=document.createElement("script");s.src="../vendor/maplibre-gl.js";s.onload=ok;s.onerror=no;document.head.append(s)});
  /* Devolve true quando este mapa cuida da aba. A biblioteca só vem na primeira vez que a aba abre. */
  function mostra(){
    if(estado==="simples")return false;
    if(estado==="pronto"){gl.resize();atualiza();return true}
    if(!estado){estado="abrindo";
      const tela=document.createElement("canvas").getContext("webgl2");if(!tela){estado="simples";return false}tela.getExtension("WEBGL_lose_context")?.loseContext();
      Promise.all([poeCss(),poeJs()]).then(()=>{liga();estado="pronto"}).catch(e=>{console.warn("mapa simples",e);estado="simples";$("#v-mapa").classList.remove("novo");$("#map").innerHTML=""}).then(()=>{if(S.tab==="mapa"&&S.g)renderMapa()})}
    return true;
  }
  return{mostra,get novo(){return estado!=="simples"}};
})();
