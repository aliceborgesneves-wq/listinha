// Site local ligado ao banco local. npm run site e abrir http://127.0.0.1:3000/
const http=require("node:http"),fs=require("node:fs"),path=require("node:path");
const {URL_,PUB}=require("./local.cjs"),raiz=path.join(__dirname,"..");
const T={".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".png":"image/png",".webmanifest":"application/manifest+json"};
module.exports=(porta=3000)=>new Promise((ok,no)=>{const s=http.createServer((q,r)=>{
  const p=decodeURIComponent(new URL(q.url,"http://x").pathname),f=path.join(raiz,p==="/"?"index.html":p);
  if(p==="/config.js"){r.writeHead(200,{"content-type":T[".js"]});r.end(`window.LISTINHA=${JSON.stringify({url:URL_,key:PUB,teste:true})}`);return}
  if(!f.startsWith(raiz+path.sep)||!T[path.extname(f)]||!fs.existsSync(f)){r.writeHead(404);r.end();return}
  r.writeHead(200,{"content-type":T[path.extname(f)]});fs.createReadStream(f).pipe(r)}).on("error",no).listen(porta,"127.0.0.1",()=>ok(s))});
if(require.main===module)module.exports().then(()=>console.log("http://127.0.0.1:3000/"));
