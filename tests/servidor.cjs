// Site local ligado ao banco local. npm run site e abrir http://127.0.0.1:3000/grupos/
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {URL_,PUB}=require("./local.cjs"),raiz=path.join(__dirname,"..");
const T={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".png":"image/png",".jpg":"image/jpeg",".woff2":"font/woff2",".webmanifest":"application/manifest+json"};
module.exports=(porta=3000)=>new Promise((ok,no)=>{const s=http.createServer((q,r)=>{
  const p=decodeURIComponent(new URL(q.url,"http://x").pathname),f=path.join(raiz,p.endsWith("/")?p+"index.html":p);
  if(p==="/grupos/config.js"||p==="/teste/config.js"){r.writeHead(200,{"content-type":T[".js"]});r.end(`window.LISTINHA=${JSON.stringify({url:URL_,key:PUB,teste:true,push:process.env.PUSH_TESTE||"BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8"})}`);return}
  if(!f.startsWith(raiz+path.sep)||!T[path.extname(f)]||!fs.existsSync(f)){r.writeHead(404);r.end();return}
  // A Listinha original também abre aqui, mas sempre no banco local.
  if(f===path.join(raiz,"index.html")){const h=fs.readFileSync(f,"utf8").replace(/SB_URL="[^"]+", SB_KEY="[^"]+"/,`SB_URL="${URL_}", SB_KEY="${PUB}"`);
    r.writeHead(h.includes("supabase.co")?500:200,{"content-type":T[".html"]});r.end(h.includes("supabase.co")?"":h);return}
  r.writeHead(200,{"content-type":T[path.extname(f)]});fs.createReadStream(f).pipe(r)}).on("error",no).listen(porta,"127.0.0.1",()=>ok(s))});
if(require.main===module)module.exports().then(()=>console.log("http://127.0.0.1:3000/grupos/"));
