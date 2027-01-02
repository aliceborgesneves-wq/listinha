"use strict";
/* As fotos ficam guardadas no aparelho. O endereço assinado muda a cada hora, então o navegador
   baixava tudo de novo sempre que o app abria. Aqui a foto é guardada pelo caminho dela, que não muda.
   Quem sai da conta ou da listinha perde a cópia, e foto apagada sai do aparelho também.
   Uma foto só aparece depois de aberta por inteiro: nada de quadro cortado nem pela metade. */
const FOTOS="listinha-fotos:",locais=new Map(),chaveFoto=k=>"/foto/"+encodeURIComponent(k);
// k = caminho da foto, ou "m:" + caminho para a cópia pequena, do mosaico.
const foto=k=>locais.get(k)||(k?blob(k.replace(/^m:/,"")):""),poupa=()=>!!navigator.connection?.saveData;
const imgF=(k,estilo,mais="")=>`<img data-f="${esc(k)}" alt=""${mais}${estilo?` style="${estilo}"`:""}>`;
const vistas=new Set();
function mostraImg(i,u){
  const k=i.dataset.f;i.src=u;if(vistas.has(k)){i.decoding="sync";return}
  i.classList.add("vem");Promise.race([i.decode().catch(()=>{}),espera(4000)]).then(()=>{if(i.naturalWidth)vistas.add(k);i.classList.remove("vem")});
}
/* O mosaico tem todas as fotos do ano. As primeiras entram logo; as de baixo (data-longe) só são
   pedidas e abertas quando a pessoa chega perto, para um ano cheio não pesar. */
const LOGO_NO_MOSAICO=36;let olhoMos=null;
const espiaMos=i=>{olhoMos||=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;const i=e.target;olhoMos.unobserve(i);i.removeAttribute("data-longe");hidrata(i.parentElement)}),{root:$("#v-retro"),rootMargin:"900px 0px"});olhoMos.observe(i)};
// Põe a foto em cada lugar que espera por uma. O que ainda não está no aparelho entra quando chega.
function hidrata(r){
  for(const i of r?.querySelectorAll("img[data-f]:not([src])")||[]){
    if(i.hasAttribute("data-longe")){espiaMos(i);continue}
    const k=i.dataset.f,u=locais.get(k);if(u){mostraImg(i,u);continue}
    if(!foto(k))continue;if(poupa()){i.loading="lazy";i.src=foto(k);continue}
    if(!i._pede){i._pede=true;traz(k).then(()=>{i._pede=false;const v=foto(k);if(v&&!i.hasAttribute("src"))mostraImg(i,v)})}
  }
}

/* ---------- baixar e guardar ---------- */
const pedidos=new Map(),filaF=[];let naRede=0,pequenas=Promise.resolve();
const guardaFoto=(gid,k,b)=>{locais.set(k,URL.createObjectURL(b));if(gid)caches.open(FOTOS+gid).then(c=>c.put(chaveFoto(k),new Response(b,{headers:{"content-type":b.type||"image/jpeg"}}))).catch(()=>{})};
/* Traz uma foto para o aparelho. Devolve true quando ela já está aqui. Vão 6 por vez, e o que
   está na frente da pessoa (frente) fura a fila. */
function traz(k,{gid=S.g&&!S.g.arquivo?S.g.id:null,frente=false}={}){
  if(!k||locais.has(k))return Promise.resolve(!!k);
  let p=pedidos.get(k);
  if(p){const i=frente?filaF.indexOf(p):-1;if(i>0){filaF.splice(i,1);filaF.unshift(p)}return p.fim}
  p={k,gid};p.fim=new Promise(ok=>p.ok=ok).then(v=>{pedidos.delete(k);return v});pedidos.set(k,p);
  if(k.startsWith("m:"))pequena(p,frente);else{filaF[frente?"unshift":"push"](p);andaFila()}
  return p.fim;
}
function andaFila(){
  while(naRede<6&&filaF.length){const p=filaF.shift();naRede++;
    (async()=>{const u=blob(p.k);if(!u)return false;const r=await fetch(u);if(!r.ok)return false;guardaFoto(p.gid,p.k,await r.blob());return true})().catch(()=>false).then(v=>{naRede--;p.ok(v);andaFila()})}
}
// O mosaico mostra muitas fotos de uma vez: com uma cópia de 320 pontos elas abrem num instante e pesam um quarto.
async function pequena(p,frente){
  const o=p.k.slice(2);if(!await traz(o,{gid:p.gid,frente})){p.ok(false);return}
  pequenas=pequenas.then(async()=>{
    try{const bm=await createImageBitmap(await (await fetch(locais.get(o))).blob()),z=Math.min(1,320/Math.min(bm.width,bm.height)),c=document.createElement("canvas");c.width=Math.round(bm.width*z);c.height=Math.round(bm.height*z);
      c.getContext("2d").drawImage(bm,0,0,c.width,c.height);bm.close?.();const b=await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(),"image/jpeg",.82));c.width=c.height=0;guardaFoto(p.gid,p.k,b)}
    catch(_){locais.set(p.k,locais.get(o))}
    p.ok(true)});
}
const lidas=new Map();
// O que já está guardado desta listinha volta para a mão antes de alguém pedir.
function leFotos(gid){
  if(!lidas.has(gid))lidas.set(gid,(async()=>{try{const c=await caches.open(FOTOS+gid);
    await Promise.all((await c.keys()).map(async q=>{const k=decodeURIComponent(new URL(q.url).pathname.slice(6));if(locais.has(k))return;const b=await (await c.match(q)).blob();if(!locais.has(k))locais.set(k,URL.createObjectURL(b))}))}catch(_){}})());
  return lidas.get(gid);
}
// Foto que saiu da listinha, ou que a pessoa não pode mais ver, sai do aparelho.
async function limpaFotos(gid,mems){
  try{const fica=new Set(mems.flatMap(m=>m.media.flatMap(x=>[x.id,x.thumb,"m:"+(x.thumb||x.id)]))),c=await caches.open(FOTOS+gid);
    for(const q of await c.keys()){const k=decodeURIComponent(new URL(q.url).pathname.slice(6));if(!fica.has(k)){locais.delete(k);await c.delete(q)}}}catch(_){}
}
const FUNDO="fundo-do-mapa-1";
async function apagaFotos(fica=[]){try{for(const n of await caches.keys())if(n.startsWith(FOTOS)&&!fica.includes(n.slice(FOTOS.length))){lidas.delete(n.slice(FOTOS.length));await caches.delete(n)}}catch(_){}}

/* ---------- adiantar ---------- */
const chaveThumb=x=>x?.thumb||x?.id,capasDe=mems=>mems.map(m=>{const c=capaMedia(m);return temImg(c)?chaveThumb(c):null}).filter(Boolean);
const mosaicoDe=ms=>ms.flatMap(m=>m.media.filter(x=>x.kind==="photo").map(x=>({x,m})));
const fotoStory=m=>{const c=capaMedia(m);return temImg(c)?{...c,quadro:capaOf(m)}:m.media.find(temImg)};
// Da tela inicial: as capas das memórias ficam prontas antes de a listinha ser aberta.
async function aqueceListinha(gid,mems){
  await leFotos(gid);const falta=capasDe(mems).filter(k=>!locais.has(k));
  if(!falta.length||poupa())return;await signMissing(falta);falta.forEach(k=>traz(k,{gid}));
}
// Dentro da listinha: memórias e mosaico prontos antes do toque.
async function adianta(){
  const gid=S.g?.id;await espera(500);
  const aqui=()=>S.g?.id===gid&&!soLeitura()&&S.ready;if(!aqui())return;
  if(S.tab!=="mem"&&!fimAba&&!fimAbre)renderMem();if(poupa())return;
  await Promise.all(capasDe(S.mems).map(k=>traz(k)));if(!aqui()||!S.mems.length)return;
  const ano=S.retroYear||Math.max(...S.mems.map(m=>parseD(m.date).getFullYear())),ms=retroData(ano).ms;
  mosaicoDe(ms).slice(0,LOGO_NO_MOSAICO).forEach(({x})=>traz("m:"+chaveThumb(x)));
}
// As fotos grandes só vêm quando a pessoa abre a aba Retrô: são as primeiras da retrospectiva.
function aqueceStories(ms){
  letraCapa();if(!poupa()&&!soLeitura()&&S.g.cover_path)traz(S.g.cover_path,{gid:null});
  if(!poupa()&&!soLeitura())ms.map(fotoStory).filter(x=>x?.kind==="photo").slice(0,2).forEach(x=>traz(x.id))}
