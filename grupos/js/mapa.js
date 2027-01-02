"use strict";
/* A aba Mapa: fundo em cores calmas e as fotos nos lugares. Abre com a região que tem mais lugares inteira à vista.
   De longe as fotos se juntam; da altura de uma cidade para perto, cada lugar tem a sua, sem uma esconder a outra.
   Tocar numa foto abre embaixo o cartão dela, e passar o cartão leva o mapa junto, sempre com a foto no meio. Tocar fora da foto fecha.
   O fundo é desenhado pelo MapLibre (vendor/) com dados do OpenFreeMap, que não pede conta nem chave.
   Em aparelho que não abre esse desenho, fica o mapa simples do index.html, com o Leaflet. */
const Mapa=(()=>{
  const LL=o=>[o.lng,o.lat],R=Math.PI/180;
  const km=(a,b)=>{const x=(b[0]-a[0])*R*Math.cos((a[1]+b[1])/2*R),y=(b[1]-a[1])*R;return Math.hypot(x,y)*6371};
  const PT=(ll,p)=>({type:"Feature",properties:p,geometry:{type:"Point",coordinates:ll}});
  let gl=null,estado="",palco,tira,todosB,pins=[],sel=null,cartas=[],atual=-1,aberta=false,indo=-1,temTira=false,todos=false,rodando=0,ultT=0,zc=0,marcas="",cidade=false,tam=1,mundo=null,largo=0,alto=0;
  // Desta altura para perto os lugares não se juntam mais: cabe uma cidade inteira na tela.
  const CIDADE=9.5;

  /* ---------- o desenho do mapa ---------- */
  const CLARO={terra:"#f8f1e3",agua:"#cbe1ee",mata:"#dbe8cf",verde:"#dce9cd",areia:"#fbe6bd",gelo:"#fbfaf6",predio:"#f2e8d5",r:["#ffffff","#ffffff","#ffffff","#fffdf8","#fffdf8"],b:["#ecdcbf","#eee1c8","#efe5d1","#efe7d6","#f1eadb"],longe:"#fffdf8",txt:"#6b6457",rua:"#8d8677",mar:"#6d98b4",halo:"#fbf6ecee",divisa:"#dccfb8"};
  const ESCURO={terra:"#232427",agua:"#1b3a4d",mata:"#25332a",verde:"#293a2e",areia:"#3d3724",gelo:"#34383b",predio:"#2e2f32",r:["#6a6a6c","#5b5b5e","#4e4f52","#424346","#393a3d"],b:["#1c1d1f","#1c1d1f","#1c1d1f","#1c1d1f","#1c1d1f"],longe:"#58595c",txt:"#e0dbd1",rua:"#b0aca4",mar:"#8ab4cf",halo:"#1a1b1de6",divisa:"#66625a"};
  const MUNDO="https://tiles.openfreemap.org/planet";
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
    return{version:8,sources:{mundo:mundo&&Date.now()-mundo.em<36e5?{type:"vector",...mundo.fonte}:{type:"vector",url:MUNDO},vagas:{type:"geojson",data:{type:"FeatureCollection",features:[]}}},layers:L};
  }

  /* ---------- câmera ---------- */
  const dur=ms=>reduced()?0:ms;
  const merc=ll=>{const s=Math.sin(ll[1]*R);return[(ll[0]+180)/360,.5-Math.log((1+s)/(1-s))/(4*Math.PI)]};
  // O tamanho do mapa, mesmo com a aba ainda escondida.
  const medida=()=>{const c=$("#map"),p=$("#v-mapa").parentElement;return c.clientWidth?[c.clientWidth,c.clientHeight]:[p.clientWidth||innerWidth,p.clientHeight||innerHeight]};
  // Centro e zoom que deixam os lugares inteiros à vista, longe do cabeçalho e da barra. Não precisa do mapa pronto.
  function vista(ps,{max=14.6,lado=56}={}){
    const [W,H]=medida(),k=Math.min(1,(H-90)/460),T=190*k,B=170*k,D=lado+40,q=ps.map(p=>merc(p.ll)),xs=q.map(a=>a[0]),ys=q.map(a=>a[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);let z=Math.min(max,Math.log2(Math.max(40,W-lado-D)/512/Math.max(x1-x0,1e-9)),Math.log2(Math.max(40,H-T-B)/512/Math.max(y1-y0,1e-9)));
    // Lugares de uma mesma região abrem já separados.
    if(ps.every(p=>km(p.ll,ps[0].ll)<30))z=Math.max(z,CIDADE+.1);z=Math.max(1.5,z);
    const e=512*2**z,x=(x0+x1)/2+(D-lado)/2/e,y=(y0+y1)/2+(B-T)/2/e;return{center:[x*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y)))/R],zoom:z};
  }
  function enquadra(ps,ms,o){if(!ps.length)return;const cam=vista(ps,o);gl.stop();if(dur(ms))gl.flyTo({...cam,duration:ms,curve:1.25,essential:true});else gl.jumpTo(cam)}
  // Os lugares mais perto uns dos outros: o mapa abre neles, e não no país inteiro por causa de uma viagem.
  const regiao=(ps=pins)=>{let m=[];for(const p of ps){const q=ps.filter(x=>km(p.ll,x.ll)<25);if(q.length>m.length)m=q}return m};

  /* ---------- fotos no mapa: seguem o fundo, juntam e separam com mola, sem uma cobrir a outra ---------- */
  function fazPinos(gs,f){
    pins.forEach(p=>p.el.remove());sel=null;
    pins=gs.map((g,i)=>{
      const o=g[0],b=document.createElement("button");b.type="button";b.className="pino "+TINT[catIdx(o.category_id)%4];
      b.innerHTML=`<span class="pp">${g.map(q=>`<span class="pf ${TINT[catIdx(q.category_id)%4]}">${bolaMapa(q,f)}</span>`).join("")}<b class="qt" hidden></b></span>`;
      const p={g,ll:LL(o),el:b,i,x:0,y:0,ox:0,oy:0,rx:0,ry:0,vx:0,vy:0,lider:null,k:0,novo:true,turma:[],fotos:[...b.querySelectorAll(".pf")]};poeFrente(p,0);b.onclick=ev=>{ev.stopPropagation();tocaPino(p)};palco.append(b);return p});
    hidrata(palco);
  }
  /* No mesmo lugar, a memória escolhida fica na frente e duas aparecem atrás, em V: a seguinte à esquerda e a anterior
     à direita. Sem escolha, a da frente é a mais recente. Com duas, a outra fica à direita. */
  function poeFrente(p,j){
    if(p.j===j)return;p.j=j;const n=p.g.length,esq=n>2?(j+1)%n:-1,dir=n>2?(j?j-1:2):n>1?1-j:-1;
    p.fotos.forEach((e,i)=>{const c=e.classList;c.toggle("fr",i===j);c.toggle("tras",i!==j);c.toggle("esq",i===esq);c.toggle("dir",i===dir);c.toggle("oc",i!==j&&i!==esq&&i!==dir)});
  }
  function junta(parado){
    const z=zc=gl.getZoom(),e=512*2**z,lid=[],f=S.mapMode==="fomos";
    cidade=z>=(cidade?CIDADE-.15:CIDADE);
    // Com muitas fotos na tela elas ficam menores, e crescem conforme chega perto.
    const t=cidade?Math.round(Math.min(1,.7+Math.max(0,z-10.5)*.1)*20)/20:1;if(t!==tam){tam=t;palco.style.setProperty("--e",t)}
    for(const p of pins){p.turma=[];p.m=merc(p.ll).map(v=>v*e);p.dx=p.dy=0}
    for(const p of [...pins].sort((a,b)=>(b===sel)-(a===sel)||a.i-b.i)){
      let l=null,d=62;if(!cidade)for(const q of lid){const k=Math.hypot(q.m[0]-p.m[0],q.m[1]-p.m[1]);if(k<d){d=k;l=q}}
      if(l)l.turma.push(p);else lid.push(p);const k=l?l.turma.length:0;if(p.lider!==l||p.k!==k){p.lider=l;p.k=k;if(!p.novo)p.muda=true}}
    // Sempre na mesma ordem: acender uma foto não muda as outras de lugar.
    if(cidade)afasta([...lid].sort((a,b)=>a.i-b.i));
    for(const p of pins){
      if(Math.abs(p.dx-p.ox)+Math.abs(p.dy-p.oy)>.4){p.ox=p.dx;p.oy=p.dy;if(!p.novo)p.muda=true}
      const c=p.el.classList,n=p.g.length+p.turma.reduce((s,q)=>s+q.g.length,0),b=p.qt||=p.el.querySelector(".qt");
      c.toggle("some",!!p.lider&&p.k>2);c.toggle("atr",!!p.lider);c.toggle("sel",p===sel);c.toggle("lid",!!p.turma.length);c.toggle("lid2",p.turma.length>1);
      if(p.n!==n||b.hidden!==(!!p.lider||n<2)){p.n=n;b.hidden=!!p.lider||n<2;b.textContent=n}p.el.tabIndex=p.lider?-1:0;p.el.setAttribute("aria-hidden",String(!!p.lider));
      p.el.setAttribute("aria-label",p.turma.length?`${pl(p.turma.length+1,"lugar","lugares")} juntos, aproximar`:p.g[1]?`${nomeLugar(p.g)}, ${quantos(p.g,f)}`:p.g[0].title);
      p.el.style.zIndex=p===sel?900:p.lider?50-Math.min(p.k,40):Math.max(100,400-p.i)}
    if(parado)vagas(lid);acorda();
  }
  // Empurra de leve as fotos que se cobririam, só o bastante para dar para ver e tocar em todas.
  function afasta(ps){
    const r=ps.map(p=>(p.g[1]?31:27)*tam+1);
    for(let v=0;v<50;v++){let mexeu=false;
      for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++){
        const a=ps[i],b=ps[j],D=r[i]+r[j];let x=b.m[0]+b.dx-a.m[0]-a.dx;if(x>D||x<-D)continue;let y=b.m[1]+b.dy-a.m[1]-a.dy,d=Math.hypot(x,y);if(d>=D-.5)continue;
        if(d<.01){x=Math.cos(i*2.4+j);y=Math.sin(i*2.4+j);d=1}
        const k=(D-Math.hypot(d===1?0:x,d===1?0:y))/2/d;a.dx-=x*k;a.dy-=y*k;b.dx+=x*k;b.dy+=y*k;mexeu=true}
      if(!mexeu)break}
  }
  // Refazer os nomes do fundo é pesado: só com o mapa parado, nunca no meio do movimento.
  function vagas(lid){
    const fs=lid.map(p=>{const a=gl.project(p.ll),l=p.ox||p.oy?gl.unproject([a.x+p.ox,a.y+p.oy]).toArray():p.ll;return PT(l.map(v=>+v.toFixed(5)),{v:p===sel||p.turma.length?"vaga-g":"vaga"})}),m=JSON.stringify(fs);
    if(m!==marcas&&gl.getSource("vagas")){marcas=m;gl.getSource("vagas").setData({type:"FeatureCollection",features:fs})}
  }
  function quadro(t){
    const dt=Math.min(.034,Math.max(.001,(t-ultT)/1e3)),W=largo,H=alto;ultT=t;let vivo=false;
    for(const p of pins){
      // Quem está atrás aparece em V. Se a foto da frente já tem outra do mesmo lugar à direita, a turma vai para a esquerda.
      const l=p.lider,a=gl.project((l||p).ll),v=l===sel&&l?1.55:1,lado=!l?0:p.k===1?(l.g[1]&&!l.turma[1]?-1:1):p.k===2?-1:0,X=a.x+(l?lado*18*v:p.ox),Y=a.y+(l?lado&&-13*v:p.oy);
      if(p.muda){p.rx=p.x-X;p.ry=p.y-Y;p.muda=false}p.novo=false;
      if(p.rx||p.ry||p.vx||p.vy){
        const n=Math.ceil(dt/.012),h=dt/n;for(let i=0;i<n;i++){p.vx+=(-150*p.rx-19*p.vx)*h;p.vy+=(-150*p.ry-19*p.vy)*h;p.rx+=p.vx*h;p.ry+=p.vy*h}
        if(Math.abs(p.rx)+Math.abs(p.ry)+(Math.abs(p.vx)+Math.abs(p.vy))*.05<.2||reduced())p.rx=p.ry=p.vx=p.vy=0;else vivo=true}
      p.x=X+p.rx;p.y=Y+p.ry;
      // Fora da tela não gasta desenho.
      const fora=p.x<-90||p.y<-90||p.x>W+90||p.y>H+90;if(fora!==p.fora){p.fora=fora;p.el.style.visibility=fora?"hidden":""}
      if(!fora)p.el.style.transform=`translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`}
    return vivo;
  }
  function acorda(){if(rodando)return;const g=t=>{rodando=0;if(quadro(t)&&S.tab==="mapa")rodando=requestAnimationFrame(g)};rodando=requestAnimationFrame(g)}
  function tocaPino(p){
    if(p.turma.length){todosAceso(false);enquadra([p,...p.turma],900,{max:13});return}
    if(aberta&&cartas[atual]?.p===p){abre(atual);return}
    mostraCarta(cartas.findIndex(c=>c.p===p));
  }

  /* ---------- cartões ---------- */
  const abre=i=>{const {o}=cartas[i];S.mapMode==="fomos"?openMemory(o.id,tira.children[i].querySelector(".lf")):openItem(o.id)};
  const passo=()=>tira.children[1]?tira.children[1].offsetLeft-tira.children[0].offsetLeft:tira.clientWidth;
  function inclina(){
    const w=passo(),m=tira.scrollLeft/w,k=Math.round(m);
    for(let i=Math.max(0,k-2);i<=Math.min(cartas.length-1,k+2);i++){const b=tira.children[i],d=Math.max(-1,Math.min(1,i-m)),im=b.querySelector("img");b.style.setProperty("--d",Math.abs(d).toFixed(3));if(im)im.style.translate=`${(d*-16).toFixed(1)}px 0`}
  }
  function escolhe(i){
    const c=cartas[i];if(sel&&sel!==c.p)poeFrente(sel,0);atual=i;sel=c.p;poeFrente(sel,c.j);junta();leva(sel)}
  // A foto escolhida vai sempre para o meio da parte livre do mapa, entre o cabeçalho e o cartão.
  function leva(p){
    const a=gl.project(p.ll),x=a.x+p.ox,y=a.y+p.oy,topo=$("#mapChips").getBoundingClientRect().bottom-palco.getBoundingClientRect().top,meio=(topo+tira.offsetTop)/2+8,d=Math.hypot(x-largo/2,y-meio);
    const solto=!p.lider&&!p.turma.length;if(solto&&d<6&&!gl.isMoving()){junta(true);return}
    const longe=km(gl.getCenter().toArray(),p.ll)>40,offset=[0,meio-alto/2];todosAceso(false);gl.stop();
    if(longe)gl.flyTo({center:p.ll,zoom:Math.max(11.5,gl.getZoom()),offset,duration:dur(1300),curve:1.25,essential:true});
    else gl.easeTo({center:solto?gl.unproject([x,y]):p.ll,zoom:solto?gl.getZoom():Math.max(CIDADE+.3,gl.getZoom()),offset,duration:dur(Math.min(700,380+d*.5)),easing:t=>1-(1-t)**3,essential:true});
  }
  function mostraCarta(i){
    if(i<0)return;const era=aberta;if(!temTira)montaTira();
    aberta=true;tira.inert=false;$("#v-mapa").classList.add("aberta");
    if(era)vai(i);else{tira.scrollLeft=i*passo();inclina()}escolhe(i);
  }
  function fecha(){if(!aberta)return;const sai=sel;indo=-1;aberta=false;atual=-1;sel=null;tira.inert=true;if(sai)poeFrente(sai,0);$("#v-mapa").classList.remove("aberta");junta(!gl.isMoving())}
  // A troca acontece assim que o cartão passa da metade, sem esperar ele parar.
  function segue(){if(!aberta||indo>=0)return;const k=Math.max(0,Math.min(cartas.length-1,Math.round(tira.scrollLeft/passo())));if(cartas[k]&&k!==atual)escolhe(k)}
  // Quando é o app que leva a tira até um cartão, os do caminho não contam.
  function vai(i){if(Math.abs(tira.scrollLeft-i*passo())<2)return;indo=i;tira.scrollTo({left:i*passo(),behavior:reduced()?"auto":"smooth"})}
  const todosAceso=v=>{todos=v;todosB.setAttribute("aria-pressed",String(v));todosB.setAttribute("aria-label",v?"Voltar para perto":"Ver todos os lugares")};
  // Memórias do mesmo lugar ficam uma ao lado da outra.
  function fazCartas(f){
    const perto=new Set(regiao());cartas=[...pins].sort((a,b)=>perto.has(b)-perto.has(a)||a.i-b.i).flatMap(p=>p.g.map((o,j)=>({o,p,j})));
    temTira=false;tira.innerHTML="";tira.hidden=!cartas.length;$("#v-mapa").classList.toggle("vazio",!cartas.length);
  }
  // Os cartões só são montados no primeiro toque numa foto: a aba abre mais leve.
  function montaTira(){
    const f=S.mapMode==="fomos";temTira=true;
    tira.innerHTML=cartas.map(({o})=>`<button type="button" class="mct ${TINT[catIdx(o.category_id)%4]}"><span class="lf">${bolaMapa(o,f)}</span><span class="cx"><b>${esc(o.title)}</b><small>${esc((o.place_name||"").trim())}</small><small>${f?esc(dataLugar(o)):"Ver ideia"}</small></span></button>`).join("");
    hidrata(tira);[...tira.children].forEach((b,i)=>b.onclick=()=>{if(i===atual)abre(i);else{vai(i);escolhe(i)}});
  }

  /* ---------- liga e atualiza ---------- */
  // Só refaz o desenho quando o tamanho muda de verdade: esconder a aba e voltar não apaga o mapa.
  function ajusta(){const c=$("#map"),W=c.clientWidth,H=c.clientHeight;if(!W||W===largo&&H===alto)return false;largo=W;alto=H;gl.resize();gl.redraw();return true}
  function liga(cam){
    const casa=$("#map"),v=$("#v-mapa"),svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
    gl=new maplibregl.Map({container:casa,style:estilo(),...cam,minZoom:1.5,maxZoom:18.5,attributionControl:false,dragRotate:false,pitchWithRotate:false,fadeDuration:160,refreshExpiredTiles:false,trackResize:false,pixelRatio:Math.min(2,devicePixelRatio||1)});
    gl.touchZoomRotate.disableRotation();gl.touchPitch.disable();gl.keyboard.disableRotation();v.classList.add("novo");
    const vaga=(w,h)=>({width:w,height:h,data:new Uint8Array(w*h*4)});gl.on("styleimagemissing",e=>{const m={vaga:[58,58],"vaga-g":[84,84]}[e.id];if(m&&!gl.hasImage(e.id))gl.addImage(e.id,vaga(...m))});
    palco=document.createElement("div");palco.className="palco";
    // As fotos moram junto do fundo: arrastar e abrir os dedos em cima delas mexe no mapa, como em qualquer outro ponto.
    const chao=gl.getCanvasContainer();chao.append(palco);
    // Dois toques numa foto abrem a memória, sem aproximar o mapa por trás.
    chao.addEventListener("pointerdown",e=>gl.doubleClickZoom[e.target.closest(".pino")?"disable":"enable"](),true);
    largo=casa.clientWidth;alto=casa.clientHeight;
    casa.insertAdjacentHTML("beforeend",`<small class="cred"><a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a>, dados do <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></small>`);
    v.insertAdjacentHTML("beforeend",`<div class="ctl"><button type="button" class="tudo">${svg("M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5")}</button><div><button type="button" aria-label="Aproximar">${svg("M12 5v14M5 12h14")}</button><button type="button" aria-label="Afastar">${svg("M5 12h14")}</button></div></div><div class="carr" role="group" aria-label="Lugares, deslize para o lado" hidden inert></div>`);
    const [t,mais,menos]=v.querySelectorAll(".ctl button");todosB=t;tira=v.querySelector(".carr");todosAceso(false);
    const zoom=d=>gl.zoomTo(gl.getZoom()+d,{duration:dur(380),essential:true});mais.onclick=()=>zoom(1);menos.onclick=()=>zoom(-1);
    t.onclick=()=>{todosAceso(!todos);enquadra(todos?pins:regiao(),1300,todos?{lado:74}:{})};
    let espera_;tira.onclick=e=>{if(e.target===tira)fecha()};tira.addEventListener("scroll",()=>{if(!temTira)return;inclina();segue();clearTimeout(espera_);espera_=setTimeout(()=>{indo=-1;segue()},130)},{passive:true});tira.addEventListener("touchstart",()=>{indo=-1},{passive:true});
    // No computador, a rodinha do mouse em cima dos cartões passa um de cada vez.
    let roda=0;tira.addEventListener("wheel",e=>{if(Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;e.preventDefault();const ag=Date.now(),i=Math.round(tira.scrollLeft/passo())+Math.sign(e.deltaY);if(ag-roda<350||!cartas[i])return;roda=ag;vai(i);escolhe(i)},{passive:false});
    gl.on("move",()=>{if(Math.abs(gl.getZoom()-zc)>.12)junta();quadro(performance.now())});gl.on("moveend",()=>{junta(true);quadro(performance.now())});gl.on("click",fecha);gl.on("resize",()=>quadro(performance.now()));
    gl.on("load",()=>{marcas="";junta(true)});gl.on("error",e=>{falhou=true;console.warn("mapa",e.error?.message||e)});
    gl.on("movestart",e=>{if(e.originalEvent){acabou=true;revela()}});
    new ResizeObserver(()=>{if(ajusta()){quadro(performance.now());if(aberta)tira.scrollLeft=atual*passo()}}).observe(casa);
  }
  const LONGE={center:[-52,-14.5],zoom:3};
  function lugares(){
    const f=S.mapMode==="fomos",ord=(a,b)=>String(b.date||b.created_at).localeCompare(String(a.date||a.created_at))||String(b.created_at).localeCompare(String(a.created_at));
    return(f?S.mems:S.items.filter(i=>!isDone(i))).filter(o=>o.lat!=null&&o.lng!=null).sort(ord);
  }
  // Onde o mapa abre, já sabido antes de ele existir: o fundo pedido da primeira vez é o que vai aparecer.
  const comeco=()=>{const ps=regiao(lugares().map(o=>({ll:LL(o)})));return ps.length?vista(ps):LONGE};
  // As fotos caem no mapa uma a uma, da esquerda para a direita. Só quando a pessoa está vendo: montado por trás da
  // lista, o mapa espera o toque para soltá-las, já com a aba quase no lugar.
  let caiu=true;
  function cai(antes){
    caiu=true;
    pins.filter(p=>!p.fora&&!(p.lider&&p.k>2)).sort((a,b)=>a.x-b.x).slice(0,24).forEach((p,i)=>{A(p.el.firstChild,[{opacity:0,transform:"translateY(-36px) scale(.5)"},{opacity:1,offset:.3},{opacity:1,transform:"none"}],{duration:560,delay:antes+60+i*22,easing:mola})});
  }
  function atualiza(){
    const f=S.mapMode==="fomos",os=lugares(),chave=S.g.id+S.mapMode;
    // Nada mudou: o mapa fica como a pessoa deixou.
    const sig=chave+JSON.stringify(os.map(o=>[o.id,o.lat,o.lng,o.title,o.date,o.place_name,o.category_id,bolaMapa(o,f)]));if(sig===mapaSig)return;
    const novos=!mapaSig.startsWith(chave),era=novos?null:cartas[atual]?.o.id;mapaSig=sig;
    if(novos)fecha();fazPinos(juntaLugares(os),f);fazCartas(f);marcas="";
    // Só chegou um dado novo: troca as fotos no lugar, sem mexer no mapa nem fechar o cartão aberto.
    const i=era?cartas.findIndex(c=>c.o.id===era):-1;
    if(i>=0){atual=i;sel=cartas[i].p;poeFrente(sel,cartas[i].j);montaTira();tira.scrollLeft=i*passo();inclina()}else fecha();
    if(novos){todosAceso(false);if(cartas.length)enquadra(regiao(),0);else gl.jumpTo(LONGE)}
    junta(true);quadro(performance.now());
    $("#mapMsg").innerHTML=os.length?"":semLugar(f);if(!novos||!cartas.length)return;
    caiu=false;if(S.tab==="mapa")cai(0);
  }

  // No Mapa, abrir os dedos nunca amplia a página, nem em cima do cabeçalho, da barra ou dos cartões: o iPhone só obedece por aqui.
  for(const t of["gesturestart","gesturechange"])document.addEventListener(t,e=>{if(S.tab==="mapa"&&S.g&&e.target.closest?.("#livro"))e.preventDefault()},{passive:false});

  // Trocar entre claro e escuro redesenha o fundo; as fotos ficam onde estão.
  let tom=escuro();addEventListener("aparencia",()=>{if(tom===escuro())return;tom=escuro();if(gl){gl.setStyle(estilo());marcas="";gl.once("idle",()=>{marcas="";junta(true)})}});

  /* ---------- carregar ---------- */
  const poeCss=()=>new Promise((ok,no)=>{const l=document.createElement("link");l.rel="stylesheet";l.href="../vendor/maplibre-gl.css";l.onload=ok;l.onerror=no;document.head.prepend(l)});
  const poeJs=()=>new Promise((ok,no)=>{const s=document.createElement("script");s.src="../vendor/maplibre-gl.js";s.onload=ok;s.onerror=no;document.head.append(s)});
  let pecas=null;
  const traz=()=>pecas||=Promise.all([poeCss(),poeJs()]).then(()=>maplibregl.prewarm()).catch(e=>{pecas=null;throw e});
  const podeGL=()=>{const t=document.createElement("canvas").getContext("webgl2");t?.getExtension("WEBGL_lose_context")?.loseContext();return !!t};
  const quando=window.requestIdleCallback?f=>requestIdleCallback(f,{timeout:4000}):f=>setTimeout(f,300);

  /* ---------- abrir já desenhado ----------
     O fundo onde o mapa abre fica guardado no aparelho como uma imagem, sem as fotos. No toque ela já está no lugar, e o
     mapa de verdade assume por cima quando termina de desenhar. Só vale se lugar, zoom, tela e cores forem os mesmos. */
  let guardada=null,falhou=false,acabou=false,ultimo="",tempo;
  const exemplo=window.parent!==window,onde=()=>new URL(`fundo/${S.g.id}/${S.mapMode}/${escuro()?"escuro":"claro"}`,location.href).href;
  const chaveDe=c=>JSON.stringify([S.g.id,S.mapMode,escuro()&&ESCURO.terra,...medida(),c.zoom.toFixed(2),...c.center.map(v=>v.toFixed(3))]);
  const agora=()=>({center:gl.getCenter().toArray(),zoom:gl.getZoom()});
  // Traz a imagem do aparelho para a memória. Se serve ou não, quem decide é a chave, na hora de cobrir.
  async function leGuardada(k){
    if(guardada?.k===k)return true;
    try{const r=await (await caches.open(FUNDO)).match(onde());if(!r)return false;
      const q=decodeURIComponent(r.headers.get("x-chave")),i=new Image(),u=URL.createObjectURL(await r.blob());i.src=u;i.alt="";i.className="fundo";await i.decode();
      if(guardada&&!guardada.i.isConnected)URL.revokeObjectURL(guardada.i.src);guardada={k:q,i};return q===k}catch(_){return false}
  }
  function cobre(){
    if(guardada?.k!==chaveDe(comeco())){revela();return}
    clearTimeout(tempo);$("#v-mapa .fundo")?.remove();$("#map").before(guardada.i);$("#v-mapa").classList.add("espera");tempo=setTimeout(revela,6000);
  }
  function revela(){
    const v=$("#v-mapa");if(!v.classList.contains("espera"))return;
    clearTimeout(tempo);v.classList.remove("espera");
    // A imagem só sai com o mapa já inteiro na frente dela, por mais devagar que o aparelho esteja.
    const tira_=n=>{const c=v.querySelector(".maplibregl-canvas");if(n&&c&&getComputedStyle(c).opacity<1)tempo=setTimeout(tira_,120,n-1);else v.querySelector(".fundo")?.remove()};tempo=setTimeout(tira_,450,20);
  }
  // Guarda o fundo só se o mapa ainda estiver onde abriu e tudo tiver chegado.
  function guarda(){
    if(!S.g||exemplo||falhou||gl.isMoving()||!gl.areTilesLoaded()||!cartas.length)return;
    const k=chaveDe(agora()),u=onde();if(k!==chaveDe(comeco())||guardada?.k===k)return;
    gl.once("render",()=>gl.getCanvas().toBlob(async b=>{if(!b)return;
      try{const c=await caches.open(FUNDO);await c.put(u,new Response(b,{headers:{"content-type":"image/jpeg","x-chave":encodeURIComponent(k)}}));
        const fica=new Set((S.lists||[]).map(l=>l.id));if(fica.size)for(const r of await c.keys())if(!fica.has(r.url.split("/fundo/")[1]?.split("/")[0]))await c.delete(r)}catch(_){}
    },"image/jpeg",.88));gl.triggerRepaint();
  }
  const assenta=()=>gl.once("idle",()=>{acabou=true;revela();setTimeout(()=>quando(guarda),700)});
  // Monta o mapa por trás da lista, com ninguém mexendo na tela: no toque ele já está pronto, com as fotos.
  async function prepara(){
    const v=$("#v-mapa");v.classList.add("adianta");acabou=false;
    try{if(!estado){liga(comeco());estado="pronto"}else ajusta();
      atualiza();await new Promise(r=>{gl.once("idle",()=>{acabou=true;revela();r()});setTimeout(r,8000)});
      // Escondido, o aparelho deixa o desenho para quando a aba aparece, e ela engasga. Ler um ponto obriga a desenhar já.
      if(S.tab!=="mapa")await new Promise(r=>{gl.once("render",()=>{const c=gl.getCanvas().getContext("webgl2");c?.readPixels(0,0,1,1,c.RGBA,c.UNSIGNED_BYTE,new Uint8Array(4));r()});gl.triggerRepaint();setTimeout(r,1000)});
      guarda()
    }finally{if(S.tab!=="mapa")await new Promise(r=>setTimeout(r,300));v.classList.remove("adianta")}
  }
  /* Com a listinha já na tela e o celular sem nada para fazer, adianta o que a primeira abertura do mapa vai pedir.
     Quem economiza dados só baixa ao abrir a aba. */
  let mexeu=0;for(const e of["pointerdown","pointermove","touchmove","scroll","wheel"])addEventListener(e,()=>{mexeu=Date.now()},{capture:true,passive:true});
  const parada=async()=>{for(let d;(d=700-(Date.now()-mexeu))>0;)await new Promise(r=>setTimeout(r,d))};
  function aquece(){
    if(estado==="simples"||!S.g||!S.mems.some(m=>m.lat!=null))return;
    const k=chaveDe(comeco());if(k===ultimo)return;ultimo=k;const le=leGuardada(k);if(poupa())return;
    const vale=()=>ultimo===k&&S.g&&S.tab!=="mapa"&&estado!=="abrindo"&&estado!=="simples";
    setTimeout(()=>quando(async()=>{
      if(!vale()||estado==="pronto"&&mapaSig.startsWith(S.g.id+S.mapMode))return;if(!pecas&&!podeGL()){estado="simples";return}
      try{
        await traz();await le;await parada();await new Promise(quando);if(vale())await prepara();
      }catch(e){console.warn("mapa adiantado",e)}
    }),1000);
  }
  // Quem já usou o mapa neste aparelho recebe a biblioteca dele ainda na estante.
  addEventListener("load",()=>setTimeout(()=>quando(async()=>{try{if(!exemplo&&!poupa()&&!estado&&await caches.has(FUNDO))await traz()}catch(_){}}),1200));
  /* Devolve true quando este mapa cuida da aba. */
  function mostra(){
    if(estado==="simples")return false;
    $("#v-mapa").classList.remove("adianta");
    if(estado==="pronto"){const novo=!mapaSig.startsWith(S.g.id+S.mapMode);if(novo)acabou=false;if(!acabou)cobre();ajusta();atualiza();if(!caiu)cai(40);if(novo)assenta();return true}
    if(!estado){
      if(!pecas&&!podeGL()){estado="simples";return false}estado="abrindo";cobre();
      // Tocou antes de a imagem chegar: ela ainda entra, se o mapa não tiver terminado.
      leGuardada(chaveDe(comeco())).then(ok=>{if(ok&&S.tab==="mapa"&&S.g&&!acabou&&!$("#v-mapa.espera"))cobre()});
      // Espera só a aba começar a subir: as fotos caem junto com a chegada dela, com a imagem ainda no lugar do fundo.
      traz().then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>{liga(S.g?comeco():LONGE);estado="pronto";assenta()}).catch(e=>{console.warn("mapa simples",e);estado="simples";revela();$("#v-mapa").classList.remove("novo");$("#map").innerHTML=""}).then(()=>{if(S.tab==="mapa"&&S.g)renderMapa()})}
    return true;
  }
  return{mostra,aquece,fecha,get novo(){return estado!=="simples"}};
})();
