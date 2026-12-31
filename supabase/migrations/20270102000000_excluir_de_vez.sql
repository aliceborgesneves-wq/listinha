-- Excluir uma listinha passa a ser para sempre: some do banco na hora, com ideias, memórias, comentários e convites.
-- Rodar ANTES de publicar o site. Nenhuma linha que já existe é apagada por esta migração.
-- Os arquivos das fotos não podem ser apagados por SQL. Os nomes entram numa lista e o celular de quem excluiu apaga
-- na mesma hora; se o app fechar no meio, ele continua na próxima vez que abrir.
-- Só entram na lista os baldes "media" e "links". Os álbuns de festa do mesmo projeto não são citados nem alterados.

create table private.trash (
  bucket text not null check (bucket in ('media','links')), name text not null,
  owner uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (bucket, name)
);
create index trash_owner on private.trash(owner);
alter table private.trash enable row level security;

-- Aviso para quem estava na listinha. Some quando a pessoa toca em Entendi.
create table public.goodbyes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null, by_name text not null,
  created_at timestamptz not null default now()
);
create index goodbyes_user on public.goodbyes(user_id);
alter table public.goodbyes enable row level security;
revoke all on public.goodbyes from anon, authenticated;
grant select, delete on public.goodbyes to authenticated;
create policy ver on public.goodbyes for select to authenticated using (user_id = (select auth.uid()));
create policy apagar on public.goodbyes for delete to authenticated using (user_id = (select auth.uid()));

create function private.is_my_trash(b text, n text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.trash where bucket = b and name = n and owner = auth.uid()) $$;
create policy "listinha ver lixo" on storage.objects for select to authenticated using (bucket_id in ('media','links') and private.is_my_trash(bucket_id, name));
create policy "listinha apagar lixo" on storage.objects for delete to authenticated using (bucket_id in ('media','links') and private.is_my_trash(bucket_id, name));

create function public.delete_listinha_forever(p_listinha uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  perform private.need_admin(p_listinha);
  -- Arquivo que outra listinha também use fica de fora.
  insert into private.trash (bucket, name, owner)
    select 'media', o.name, me from storage.objects o
    where o.bucket_id = 'media'
      and (split_part(o.name,'/',1) = p_listinha::text or exists (select 1 from private.adopted_files f where f.name = o.name and f.listinha_id = p_listinha))
      and not exists (select 1 from public.media x join public.memories m on m.id = x.memory_id
        where (x.path = o.name or x.thumb_path = o.name) and m.listinha_id is distinct from p_listinha)
      and not exists (select 1 from public.listinhas g where g.cover_path = o.name and g.id <> p_listinha)
    union all
    select 'links', o.name, me from storage.objects o
    where o.bucket_id = 'links' and o.name in (select k.id::text || '.jpg' from public.memory_links k join public.memories m on m.id = k.memory_id where m.listinha_id = p_listinha)
  on conflict do nothing;
  insert into public.goodbyes (user_id, name, by_name)
    select b.user_id, g.name, p.name from public.memberships b join public.listinhas g on g.id = b.listinha_id, public.profiles p
    where b.listinha_id = p_listinha and b.user_id <> me and p.id = me;
  delete from public.memories where listinha_id = p_listinha;
  delete from public.collections where listinha_id = p_listinha;
  delete from public.items where listinha_id = p_listinha;
  delete from public.categories where listinha_id = p_listinha;
  delete from public.listinhas where id = p_listinha;
end $$;

-- O que ainda falta apagar. Risca da lista o que já não existe.
create function public.my_trash() returns table (bucket text, name text) language plpgsql security definer set search_path = '' as $$
begin
  delete from private.trash t where t.owner = auth.uid() and not exists (select 1 from storage.objects o where o.bucket_id = t.bucket and o.name = t.name);
  return query select t.bucket, t.name from private.trash t where t.owner = auth.uid() order by t.bucket, t.name limit 1000;
end $$;

-- Aparelho com o app antigo ainda promete 30 dias: lá, excluir para de funcionar até ele se atualizar.
-- restore_listinha continua existindo só para o que foi escondido antes desta mudança.
create or replace function public.delete_listinha(p_listinha uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  raise exception 'VERSAO_ANTIGA';
end $$;

revoke execute on function private.is_my_trash(text,text), public.delete_listinha_forever(uuid), public.my_trash() from public, anon, authenticated;
grant execute on function private.is_my_trash(text,text), public.delete_listinha_forever(uuid), public.my_trash() to authenticated;
