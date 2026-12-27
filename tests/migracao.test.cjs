// Ensaia ida e volta da atualização sobre linhas antigas inventadas, numa transação que é desfeita no fim.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {execFileSync}=require("node:child_process");const {DB}=require("./local.cjs");
const ler=(...p)=>fs.readFileSync(path.join(__dirname,"..","supabase",...p),"utf8");
const ida=ler("migrations","20261227000000_grupos.sql"),volta=ler("voltar","20261227000000_grupos.sql");
const cols={categories:"id,name,emoji,sort,created_at",items:"id,title,category_id,suggested_by,desire,notes,created_at",memories:"id,item_id,category_id,title,date,text,again,created_at",media:"id,memory_id,kind,path,thumb_path,sort,created_at",settings:"id,value"};
const digital=n=>Object.entries(cols).map(([t,c])=>`select '${n}|${t}|'||count(*)||'|'||md5(string_agg(r::text,'' order by r::text)) from (select ${c} from public.${t}) r;`).join("\n");
const esquema=n=>`select '${n}|esquema|'||md5(string_agg(x,',' order by x)) from (select table_name||'.'||column_name||data_type x from information_schema.columns where table_schema='public' union all select conrelid::regclass||conname||pg_get_constraintdef(oid) from pg_constraint where connamespace='public'::regnamespace) q;`;
test("linhas antigas atravessam a atualização intactas, invisíveis, e a volta funciona",()=>{
  const out=execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atq"],{encoding:"utf8",stdio:["pipe","pipe","ignore"],input:`begin;
truncate public.categories, public.items, public.memories, public.media, public.settings;
${volta}
${esquema("antes")}
insert into categories(id,name) select gen_random_uuid(),'Cat '||g from generate_series(1,16) g;
insert into items(title,category_id,suggested_by,created_at) select 'Ideia '||g,(select id from categories order by name offset g%16 limit 1),(array['a','b','ambos',null,'outro:Pai'])[1+g%5],now()-g*interval '1 day' from generate_series(1,23) g;
insert into memories(title,item_id,category_id,again) select 'Mem '||g,(select id from items order by title offset g limit 1),(select id from categories order by name offset g limit 1),g%2=0 from generate_series(1,10) g;
insert into media(memory_id,kind,path,thumb_path) select (select id from memories order by title offset g%10 limit 1),'photo','2026/12/'||g||'.jpg','2026/12/t'||g||'.jpg' from generate_series(1,62) g;
insert into settings values('capas','{"x":1}'),('nomes','{"a":"Um","b":"Dois"}');
${digital("antes")}
${ida}
${digital("depois")}
insert into auth.users(id,email) values('00000000-0000-4000-8000-000000000001','estranho@exemplo.test');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true) is null;
set local role authenticated;
select 'visivel|'||(select count(*) from categories)||(select count(*) from items)||(select count(*) from memories)||(select count(*) from media);
reset role;
${volta}
${digital("voltou")}
${esquema("voltou")}
rollback;`});
  const pega=n=>out.split("\n").filter(l=>l.startsWith(n+"|")).map(l=>l.slice(n.length+1));
  const antes=pega("antes");A.equal(antes.length,6);
  A.deepEqual(antes.slice(1).map(l=>+l.split("|")[1]),[16,23,10,62,2]);
  A.deepEqual(pega("depois"),antes.slice(1));A.deepEqual(pega("visivel"),["0000"]);
  A.deepEqual(pega("voltou").sort(),[...antes].sort());
});
