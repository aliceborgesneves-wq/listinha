// Endereço do banco local (só existe neste computador). As chaves vêm do próprio "supabase status".
const {execFileSync}=require("node:child_process");
const s=JSON.parse(execFileSync("npx",["supabase","status","-o","json"],{encoding:"utf8",stdio:["ignore","pipe","ignore"]}));
if(!/^http:\/\/(127\.0\.0\.1|localhost):/.test(s.API_URL))throw new Error("Os testes só rodam em banco local.");
module.exports={URL_:s.API_URL,PUB:s.PUBLISHABLE_KEY,SECRET:s.SECRET_KEY,DB:s.DB_URL,MAIL:s.MAILPIT_URL||s.INBUCKET_URL};
