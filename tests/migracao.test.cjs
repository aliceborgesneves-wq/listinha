// Ensaia ida e volta da atualização sobre linhas antigas inventadas, numa transação que é desfeita no fim.
const test=require("node:test"),A=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {execFileSync}=require("node:child_process");const {DB}=require("./local.cjs");
const ler=(...p)=>fs.readFileSync(path.join(__dirname,"..","supabase",...p),"utf8");
const ida1=ler("migrations","20261227000000_grupos.sql"),volta1=ler("voltar","20261227000000_grupos.sql"),ida2=ler("migrations","20261228000000_memorias.sql"),volta2=ler("voltar","20261228000000_memorias.sql"),ida3=ler("migrations","20261229000000_curtidas.sql"),volta3=ler("voltar","20261229000000_curtidas.sql");
const ida4=ler("migrations","20261230000000_links.sql"),volta4=ler("voltar","20261230000000_links.sql"),ida=ida1+ida2+ida3+ida4,volta=volta4+volta3+volta2+volta1;
const cols={categories:"id,name,emoji,sort,created_at",items:"id,title,category_id,suggested_by,desire,notes,created_at",memories:"id,item_id,category_id,title,date,text,again,created_at",media:"id,memory_id,kind,path,thumb_path,sort,created_at",settings:"id,value"};
const digital=n=>Object.entries(cols).map(([t,c])=>`select '${n}|${t}|'||count(*)||'|'||md5(string_agg(r::text,'' order by r::text)) from (select ${c} from public.${t}) r;`).join("\n");
const esquema=n=>`select '${n}|esquema|'||md5(string_agg(x,',' order by x)) from (select table_name||'.'||column_name||data_type x from information_schema.columns where table_schema='public' union all select conrelid::regclass||conname||pg_get_constraintdef(oid) from pg_constraint where connamespace='public'::regnamespace) q;`;
const festa=n=>`select '${n}F|'||md5(string_agg(p::text,'' order by p::text)) from pg_policies p where policyname like 'festa%' union all select '${n}F|'||relacl::text from pg_class where relname='festa_fotos';`;
test("linhas antigas atravessam a atualização intactas, invisíveis, e a volta funciona",()=>{
  const out=execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atq"],{encoding:"utf8",stdio:["pipe","pipe","pipe"],input:`begin;
truncate public.categories, public.items, public.memories, public.media, public.settings cascade;
${volta}
${esquema("antes")}
insert into storage.buckets(id,name,public) values('festa-de-mentira','festa-de-mentira',true);
create policy "festa manda" on storage.objects for insert to anon, authenticated with check (bucket_id='festa-de-mentira');
create table public.festa_fotos(id int); alter table public.festa_fotos enable row level security; grant select on public.festa_fotos to anon; create policy festa on public.festa_fotos to anon using (true);
${festa("antes")}
insert into categories(id,name) select gen_random_uuid(),'Cat '||g from generate_series(1,16) g;
insert into items(title,category_id,suggested_by,created_at) select 'Ideia '||g,(select id from categories order by name offset g%16 limit 1),(array['a','b','ambos',null,'outro:Pai'])[1+g%5],now()-g*interval '1 day' from generate_series(1,23) g;
insert into memories(title,item_id,category_id,again) select 'Mem '||g,(select id from items order by title offset g limit 1),(select id from categories order by name offset g limit 1),g%2=0 from generate_series(1,10) g;
insert into media(memory_id,kind,path,thumb_path) select (select id from memories order by title offset g%10 limit 1),'photo','2026/12/'||g||'.jpg','2026/12/t'||g||'.jpg' from generate_series(1,62) g;
insert into settings values('capas',(select jsonb_object_agg(memory_id,jsonb_build_object('p',id,'x',1)) from media where sort=0 and path like '%/1.jpg')),('nomes','{"a":"Um","b":"Dois"}');
${digital("antes")}
${ida}
${digital("depois")}
${festa("depois")}
insert into auth.users(id,email) values('00000000-0000-4000-8000-000000000001','estranho@exemplo.test'),('00000000-0000-4000-8000-00000000000a','um@exemplo.test'),('00000000-0000-4000-8000-00000000000b','dois@exemplo.test');
insert into profiles(id,name,username) values('00000000-0000-4000-8000-00000000000a','Um','um_teste'),('00000000-0000-4000-8000-00000000000b','Dois','dois_teste');
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated"}',true) is null;
set local role authenticated;
select 'visivel|'||(select count(*) from categories)||(select count(*) from items)||(select count(*) from memories)||(select count(*) from media);
reset role;
select set_config('request.jwt.claims','',true) is null;
select private.adopt_legacy('00000000-0000-4000-8000-00000000000a','00000000-0000-4000-8000-00000000000b','Alice e Lucas') l \\gset
select 'dentro|'||concat_ws('|',(select count(*) from categories where listinha_id=:'l'),(select count(*) from items where listinha_id=:'l'),(select count(*) from memories where listinha_id=:'l'),
  (select count(*) from media x join memories m on m.id=x.memory_id where m.listinha_id=:'l'),(select count(*) from private.adopted_files),(select count(*) from memories where cover is not null),
  (select string_agg(q,',' order by q) from (select cardinality(suggested_ids)||coalesce(suggested_by,'')||count(*) q from items group by suggested_ids,suggested_by) z));
select private.return_legacy(:'l','00000000-0000-4000-8000-00000000000a','00000000-0000-4000-8000-00000000000b') is null;
${digital("desfeito")}
${volta}
${digital("voltou")}
${festa("voltou")}
drop table public.festa_fotos;
${esquema("voltou")}
rollback;`});
  const pega=n=>out.split("\n").filter(l=>l.startsWith(n+"|")).map(l=>l.slice(n.length+1));
  const antes=pega("antes");A.equal(antes.length,6);
  A.deepEqual(antes.slice(1).map(l=>+l.split("|")[1]),[16,23,10,62,2]);
  A.deepEqual(pega("depois"),antes.slice(1));A.deepEqual(pega("visivel"),["0000"]);
  // 16 categorias, 23 ideias, 10 memórias, 62 fotos com miniatura e a capa escolhida entram; e saem idênticas
  A.deepEqual(pega("dentro"),["16|23|10|62|124|1|05,0outro:Pai4,14,15,25"]);
  A.deepEqual(pega("desfeito"),antes.slice(1));
  A.equal(pega("antesF").length,2);A.deepEqual(pega("depoisF"),pega("antesF"));A.deepEqual(pega("voltouF"),pega("antesF"));
  A.deepEqual(pega("voltou").sort(),[...antes].sort());
});
test("desfazer só as Fases 2 e 3 guarda os relatos no texto e solta as memórias da maior",()=>{
  const out=execFileSync("psql",[DB,"-v","ON_ERROR_STOP=1","-Atq"],{encoding:"utf8",stdio:["pipe","pipe","pipe"],input:`begin;
insert into auth.users(id,email) values('00000000-0000-4000-8000-0000000000c1','rel@exemplo.test');insert into profiles(id,name,username) values('00000000-0000-4000-8000-0000000000c1','Rel','rel_teste');
insert into listinhas(id,name) values('00000000-0000-4000-8000-0000000000c2','T');insert into collections(id,listinha_id,title) values('00000000-0000-4000-8000-0000000000c3','00000000-0000-4000-8000-0000000000c2','Maior');
insert into memories(id,listinha_id,title,text,collection_id) values('00000000-0000-4000-8000-0000000000c4','00000000-0000-4000-8000-0000000000c2','Menor','antes','00000000-0000-4000-8000-0000000000c3');
insert into memory_notes(memory_id,text,created_by) values('00000000-0000-4000-8000-0000000000c4','meu lado','00000000-0000-4000-8000-0000000000c1');
${volta3}${volta2}
select 'fim|'||replace(text,E'\\n','/') from memories where id='00000000-0000-4000-8000-0000000000c4';
${ida2}${ida3}
rollback;`});
  A.ok(out.includes("fim|antes//Rel: meu lado"),out);
});
