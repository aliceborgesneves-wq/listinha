"use strict";
/* Mudar a ordem das listinhas no início: segurar um caderninho e arrastar. Os outros encolhem para caber mais na tela e abrem
   espaço; perto da beirada, a estante anda sozinha. Quem segura sem mexer recebe o balão de excluir.js.
   A ordem é só da pessoa e fica na conta dela, a mesma do botão Ordem. */
const OL={vez:0,certa:null,fila:Promise.resolve()};
function aplicaOrdem(o){
  S.ordem=o;try{localStorage.setItem(chaveOrdem(),JSON.stringify(o))}catch(_){}
  if(S.lists)S.lists=[...emOrdem(minhas()),...S.lists.filter(l=>l.deleted_at||l.arquivo)];
}
// A tela muda na hora. Uma ordem mais nova dispensa a que ainda espera; se não der para guardar, volta a última que deu.
function guardaListinhas(o){
  const vez=++OL.vez,eu=S.me;OL.certa??=minhas().map(l=>curto(l.id)).slice(0,60);aplicaOrdem(o);
  OL.fila=OL.fila.then(async()=>{
    if(vez!==OL.vez||S.me!==eu)return;
    let deu=false;try{const {error}=await sb.auth.updateUser({data:{ordem:o}});deu=!error}catch(_){}
    if(S.me!==eu)return;if(deu)OL.certa=o;if(vez!==OL.vez)return;
    const volta=OL.certa;OL.certa=null;if(deu)return;
    aplicaOrdem(volta);if(!S.g)renderHub();toast("A ordem não foi guardada. Confere a internet e arrasta de novo.");
  });
}
/* alb = o caderninho, e = onde está o dedo, r = onde o caderninho está desenhado agora. Devolve {move, solta, cancela}. */
function arrastaListinha(alb,e,r){
  const P=V_.pal,hub=$("#v-hub"),n=V_.ls.length,i0=V_.albs.indexOf(alb),ordem=V_.albs.slice(0,n),novo=V_.albs[n],caixa=P.getBoundingClientRect(),W=P.clientWidth,H=P.clientHeight,w=V_.cw,h=w*1.42;
  const MENOR=.54,NAMAO=.6,cx=caixa.left+W/2,cy=caixa.top+H/2-4,sx=e.clientX,fx=(sx-r.left-r.width/2)/r.width,fy=(e.clientY-r.top-r.height/2)/r.height;
  // k: 0 = estante de sempre, 1 = encolhida. cam = o lugar que está no meio da tela. s = tamanho do que está na mão.
  let x=sx,y=e.clientY,k=0,cam=P.scrollLeft/V_.passo,s=r.width/w,mao={x:0,y:0},quadro=0,antes=performance.now(),fim=false,lugar=-1;
  const pos=new Map(V_.albs.map((a,i)=>[a,i])),mistura=(a,b,t)=>a+(b-a)*t,vao=()=>mistura(w+22,w*MENOR+16,k);
  const pinta1=()=>{const g=vao(),z=mistura(1,MENOR,k),ate=W/2/g+.8;
    V_.albs.forEach(a=>{if(a===alb)return;const d=pos.get(a)-cam,f=Math.min(Math.abs(d),1)*(1-k);
      a.style.transform=`translateX(${d*g}px) translateZ(${-f*60}px) rotateY(${-Math.sign(d)*f*16}deg) scale(${z})`;a.style.zIndex=100-Math.round(Math.abs(d)*10);a.style.visibility=Math.abs(d)>ate?"hidden":""});
    novo.style.opacity=1-k*.65;alb.style.visibility="";alb.style.zIndex=300;alb.style.transform=`translate(${mao.x}px,${mao.y}px) rotate(${k*1.6}deg) scale(${s})`};
  const naMao=()=>{const folga=Math.max(0,(H-h*s)/2);mao={x:x-cx-fx*w*s,y:Math.max(-folga,Math.min(folga,y-cy-fy*h*s))}};
  const conta=()=>{const i=ordem.indexOf(alb);if(i===lugar)return;if(lugar>=0)navigator.vibrate?.(6);lugar=i;hub.querySelectorAll(".pts i").forEach((p,j)=>p.classList.toggle("on",j===i));hub.querySelector(".pe p").textContent=`Lugar ${i+1} de ${n}`};
  const anda=t=>{
    if(fim)return;const dt=Math.min(50,Math.max(0,t-antes));antes=t;const f=reduced()?1:1-Math.exp(-dt/75);
    k=mistura(k,1,f);s=mistura(s,NAMAO,f);
    // Só anda depois que o dedo foi para aquele lado: quem pegou o caderninho da beirada não sai correndo.
    const beira=Math.min(72,W*.2),px=x-caixa.left,v=px<beira&&x<sx-12?(px-beira)/beira:px>W-beira&&x>sx+12?(px-W+beira)/beira:0;
    if(v&&k>.6)cam+=Math.max(-1,Math.min(1,v))*dt*.0042;cam=Math.max(0,Math.min(n-1,cam));
    naMao();const aqui=cam+mao.x/vao(),i=ordem.indexOf(alb);
    if(Math.abs(aqui-i)>.6){const j=Math.max(0,Math.min(n-1,Math.round(aqui)));if(j!==i){ordem.splice(i,1);ordem.splice(j,0,alb)}}
    ordem.forEach((a,j)=>pos.set(a,a===alb?j:mistura(pos.get(a),j,f)));conta();pinta1();quadro=requestAnimationFrame(anda)};
  const acaba=mudou=>{
    if(!V_.ord)return;cancelAnimationFrame(quadro);fim=true;V_.ord=null;const i=stack.indexOf(cancela);if(i>=0)stack.splice(i,1);
    hub.classList.remove("arruma");alb.classList.remove("namao");P.style.pointerEvents="";novo.style.opacity="";V_.albs.forEach(a=>a.style.visibility="");
    if(mudou){
      // Os mesmos caderninhos trocam de lugar: refazer a tela faria as fotos piscarem.
      const igual=hub._h===montaHub().chave,de=new Map(V_.albs.map((a,j)=>[a,V_.ls[j]]));ordem.forEach(a=>novo.before(a));
      V_.albs=[...ordem,novo];V_.ls=ordem.map(a=>de.get(a));V_.em=de.get(alb).id;guardaListinhas(V_.ls.map(l=>curto(l.id)).slice(0,60));if(igual)hub._h=montaHub().chave}
    V_.perto=-1;V_.moveu=false;P.scrollLeft=V_.albs.indexOf(alb)*V_.passo;pinta();requestAnimationFrame(()=>{if(!V_.ord)P.classList.remove("arrasta")});
    if(!S.g)renderHub();
  };
  const pousa=()=>{
    if(fim)return;fim=true;cancelAnimationFrame(quadro);const t=ordem.indexOf(alb),mudou=t!==i0;if(reduced()){acaba(mudou);return}
    P.style.pointerEvents="none";const de={k,cam,s,...mao},dp=new Map(pos),t0=performance.now();
    const f=a=>{if(!V_.ord)return;const u=Math.min(1,Math.max(0,(a-t0)/420)),c=1-Math.pow(1-u,4);k=mistura(de.k,0,c);cam=mistura(de.cam,t,c);s=mistura(de.s,1,c);mao={x:mistura(de.x,0,c),y:mistura(de.y,0,c)};
      ordem.forEach((b,j)=>pos.set(b,mistura(dp.get(b),j,c)));pinta1();if(u<1)quadro=requestAnimationFrame(f);else acaba(mudou)};quadro=requestAnimationFrame(f);
  };
  // Largada no meio (Esc, outra tela, celular virado): tudo volta para onde estava.
  const cancela=()=>acaba(false);
  for(const a of V_.albs)for(const c of ["--rx","--ry","--lx","--ly"])a.style.removeProperty(c);
  V_.ord={move(e){x=e.clientX;y=e.clientY},solta:pousa,cancela};stack.push(cancela);V_.arr=null;P.classList.add("arrasta");hub.classList.add("arruma");alb.classList.add("namao");
  naMao();conta();pinta1();quadro=requestAnimationFrame(anda);return V_.ord;
}
