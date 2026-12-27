-- Fase 1: contas individuais, listinhas independentes, papéis e convites.
-- Só acrescenta: nenhuma linha existente é apagada ou reescrita.
-- Convivência: as linhas de hoje ficam sem listinha (listinha_id nulo) e só a conta do casal as vê, então o
-- site atual segue funcionando. As contas novas só enxergam as próprias listinhas. Quando os dois aprovarem,
-- private.adopt_legacy leva tudo para a listinha deles, e private.return_legacy desfaz.
-- Os álbuns de festa do mesmo projeto não são citados nem alterados.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, anon;

-- ---------- tabelas ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  username text not null unique check (username ~ '^[a-z0-9][a-z0-9_.]{2,19}$'),
  avatar text check (avatar like 'data:image/jpeg;base64,%' and length(avatar) <= 80000),
  created_at timestamptz not null default now()
);
create table public.listinhas (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text check (char_length(description) <= 280),
  color text not null default 'coral' check (color in ('coral','sun','mint','sky')),
  cover_path text, cover_crop jsonb,
  invite_cover text check (invite_cover like 'data:image/jpeg;base64,%' and length(invite_cover) <= 80000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint listinhas_cover_propria check (cover_path is null or split_part(cover_path,'/',1) = id::text)
);
comment on column public.listinhas.invite_cover is 'Miniatura mostrada no convite. Só existe quando um administrador autorizou.';
create table public.memberships (
  listinha_id uuid not null references public.listinhas(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'membro' check (role in ('admin','membro')),
  joined_at timestamptz not null default clock_timestamp(),
  history_from timestamptz,
  primary key (listinha_id, user_id),
  constraint admin_ve_tudo check (role <> 'admin' or history_from is null)
);
comment on column public.memberships.history_from is 'Nulo: vê todo o histórico. Com data: só o que foi criado a partir dela.';
create index memberships_user on public.memberships(user_id);
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  listinha_id uuid not null references public.listinhas(id) on delete cascade,
  token_hash bytea unique,
  invited_user uuid references public.profiles(id) on delete cascade,
  full_history boolean not null,
  created_by uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default now() + interval '7 days',
  revoked_at timestamptz, closed_at timestamptz,
  uses integer not null default 0,
  constraint link_ou_pessoa check ((token_hash is null) <> (invited_user is null))
);
create index invites_listinha on public.invites(listinha_id);
create index invites_user on public.invites(invited_user) where invited_user is not null;
-- Quem foi removido não volta por um link anterior à remoção.
create table private.removals (
  listinha_id uuid not null references public.listinhas(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  removed_at timestamptz not null default clock_timestamp(),
  primary key (listinha_id, user_id)
);
create table private.usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null, since timestamptz not null default now(), n integer not null default 1,
  primary key (user_id, action)
);

-- ---------- conteúdo atual passa a pertencer a uma listinha ----------
alter table public.categories add column listinha_id uuid references public.listinhas(id) on delete cascade,
  add column created_by uuid references auth.users(id) on delete set null,
  add constraint categories_id_listinha unique (id, listinha_id);
alter table public.items add column listinha_id uuid references public.listinhas(id) on delete cascade,
  add column suggested_ids uuid[] not null default '{}' check (cardinality(suggested_ids) <= 50),
  add column created_by uuid references auth.users(id) on delete set null,
  add column updated_at timestamptz, add column updated_by uuid references auth.users(id) on delete set null,
  add constraint items_id_listinha unique (id, listinha_id);
alter table public.memories add column listinha_id uuid references public.listinhas(id) on delete cascade,
  add column cover jsonb,
  add column created_by uuid references auth.users(id) on delete set null,
  add column updated_at timestamptz, add column updated_by uuid references auth.users(id) on delete set null;
alter table public.media add column created_by uuid references auth.users(id) on delete set null;
create index categories_listinha on public.categories(listinha_id);
create index items_listinha on public.items(listinha_id, created_at);
create index memories_listinha on public.memories(listinha_id, created_at);
create index media_path on public.media(path);
create index media_thumb on public.media(thumb_path);
-- Categoria e ideia ligadas precisam ser da mesma listinha. As ligações antigas continuam valendo para as linhas de hoje.
alter table public.items add constraint items_category_da_listinha foreign key (category_id, listinha_id) references public.categories(id, listinha_id) on delete set null (category_id);
alter table public.memories
  add constraint memories_category_da_listinha foreign key (category_id, listinha_id) references public.categories(id, listinha_id) on delete set null (category_id),
  add constraint memories_item_da_listinha foreign key (item_id, listinha_id) references public.items(id, listinha_id) on delete set null (item_id);

-- ---------- quem pode o quê ----------
create function private.is_casal() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users where id = auth.uid() and email = 'casal@listinha.app') $$;
create function private.is_member(l uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m join public.listinhas g on g.id = m.listinha_id
    where m.listinha_id = l and m.user_id = auth.uid() and g.deleted_at is null) $$;
create function private.is_admin(l uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m join public.listinhas g on g.id = m.listinha_id
    where m.listinha_id = l and m.user_id = auth.uid() and m.role = 'admin' and g.deleted_at is null) $$;
create function private.is_admin_even_deleted(l uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.listinha_id = l and m.user_id = auth.uid() and m.role = 'admin') $$;
create function private.can_see(l uuid, made timestamptz) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m join public.listinhas g on g.id = m.listinha_id
    where m.listinha_id = l and m.user_id = auth.uid() and g.deleted_at is null and (m.history_from is null or made >= m.history_from)) $$;
create function private.can_see_memory(mem uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memories x where x.id = mem and private.can_see(x.listinha_id, x.created_at)) $$;
create function private.memory_listinha(mem uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select listinha_id from public.memories where id = mem $$;
create function private.others_photos(mem uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media where memory_id = mem and created_by is distinct from auth.uid()) $$;
create function private.shares_listinha(u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships a join public.memberships b using (listinha_id) join public.listinhas g on g.id = a.listinha_id
    where a.user_id = auth.uid() and b.user_id = u and g.deleted_at is null) $$;
create function private.folder(n text) returns uuid language sql immutable set search_path = '' as $$
  select case when split_part(n,'/',1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then split_part(n,'/',1)::uuid end $$;
create function private.can_read_file(n text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media x where (x.path = n or x.thumb_path = n) and private.can_see_memory(x.memory_id))
      or exists (select 1 from public.listinhas g where g.cover_path = n and private.is_member(g.id)) $$;

-- Fotos que vieram do site atual moram em pastas de ano e mês. Aqui fica anotado de qual listinha são.
create table private.adopted_files (name text primary key, listinha_id uuid not null references public.listinhas(id) on delete cascade);
alter table private.adopted_files enable row level security;
create function private.file_listinha(n text) returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce(private.folder(n), (select listinha_id from private.adopted_files where name = n)) $$;
create function private.is_legacy_memory(mem uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memories where id = mem and listinha_id is null) $$;
-- Arquivo do site atual: o que está em memória sem listinha, ou a pasta de ano e mês enquanto a foto não entrou em um grupo.
create function private.is_legacy_file(n text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.file_listinha(n) is null or exists (select 1 from public.media x where (x.path = n or x.thumb_path = n) and private.is_legacy_memory(x.memory_id)) $$;

-- Autoria e datas vêm do servidor: a janela de histórico depende de created_at.
create function private.stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or private.is_casal() then return new; end if;
  if tg_op = 'INSERT' then
    new.created_at := clock_timestamp(); new.created_by := auth.uid();
  else
    new.created_at := old.created_at; new.created_by := old.created_by;
    if tg_table_name = 'media' then
      new.memory_id := old.memory_id; new.path := old.path; new.thumb_path := old.thumb_path; new.kind := old.kind;
    else new.listinha_id := old.listinha_id; end if;
    if tg_table_name in ('items','memories') then new.updated_at := clock_timestamp(); new.updated_by := auth.uid(); end if;
  end if;
  return new;
end $$;
create trigger stamp before insert or update on public.categories for each row execute function private.stamp();
create trigger stamp before insert or update on public.items for each row execute function private.stamp();
create trigger stamp before insert or update on public.memories for each row execute function private.stamp();
create trigger stamp before insert or update on public.media for each row execute function private.stamp();

-- Conta apagada: o grupo nunca fica sem administrador. O membro mais antigo assume.
create function private.keep_admin() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.memberships where listinha_id = old.listinha_id and role = 'admin') then return null; end if;
  update public.memberships set role = 'admin', history_from = null
    where listinha_id = old.listinha_id and user_id = (select user_id from public.memberships where listinha_id = old.listinha_id order by joined_at, user_id limit 1);
  if not found then update public.listinhas set deleted_at = now() where id = old.listinha_id and deleted_at is null; end if;
  return null;
end $$;
create trigger keep_admin after delete on public.memberships for each row execute function private.keep_admin();

-- ---------- regras de acesso ----------
-- Tira toda regra antiga dessas tabelas pelo que ela protege, e não pelo nome, que pode ter mudado no banco em uso.
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies
    where (schemaname = 'public' and tablename in ('categories','items','memories','media','settings'))
       or (schemaname = 'storage' and tablename = 'objects' and coalesce(qual,'')||coalesce(with_check,'') like '%''media''%') loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
alter table public.profiles enable row level security;
alter table public.listinhas enable row level security;
alter table public.memberships enable row level security;
alter table public.invites enable row level security;
alter table private.removals enable row level security;
alter table private.usage enable row level security;

revoke all on public.profiles, public.listinhas, public.memberships, public.invites,
  public.categories, public.items, public.memories, public.media, public.settings from anon, authenticated;
grant select on public.profiles, public.listinhas, public.memberships to authenticated;
grant insert (id, name, username, avatar), update (name, username, avatar) on public.profiles to authenticated;
grant update (name, description, color, cover_path, cover_crop, invite_cover) on public.listinhas to authenticated;
grant select (id, listinha_id, invited_user, full_history, created_by, created_at, expires_at, revoked_at, closed_at, uses) on public.invites to authenticated;
grant select, insert, update, delete on public.categories, public.items, public.memories, public.media, public.settings to authenticated;

create policy ver on public.profiles for select to authenticated using (id = (select auth.uid()) or private.shares_listinha(id));
create policy criar on public.profiles for insert to authenticated with check (id = (select auth.uid()) and not private.is_casal());
create policy editar on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy ver on public.listinhas for select to authenticated using (private.is_member(id) or private.is_admin_even_deleted(id));
create policy editar on public.listinhas for update to authenticated using (private.is_admin(id)) with check (private.is_admin(id));
create policy ver on public.memberships for select to authenticated using (private.is_member(listinha_id) or (user_id = (select auth.uid()) and private.is_admin_even_deleted(listinha_id)));
create policy ver on public.invites for select to authenticated using (private.is_admin(listinha_id));

-- Site atual: a conta do casal com as linhas sem listinha, e mais ninguém.
create policy casal on public.categories for all to authenticated using (listinha_id is null and (select private.is_casal())) with check (listinha_id is null and (select private.is_casal()));
create policy casal on public.items for all to authenticated using (listinha_id is null and (select private.is_casal())) with check (listinha_id is null and (select private.is_casal()));
create policy casal on public.memories for all to authenticated using (listinha_id is null and (select private.is_casal())) with check (listinha_id is null and (select private.is_casal()));
create policy casal on public.media for all to authenticated using ((select private.is_casal()) and private.is_legacy_memory(memory_id)) with check ((select private.is_casal()) and private.is_legacy_memory(memory_id));
create policy casal on public.settings for all to authenticated using ((select private.is_casal())) with check ((select private.is_casal()));
create policy "casal" on storage.objects for all to authenticated using (bucket_id = 'media' and (select private.is_casal()) and private.is_legacy_file(name))
  with check (bucket_id = 'media' and (select private.is_casal()) and private.folder(name) is null);

create policy ver on public.categories for select to authenticated using (private.is_member(listinha_id));
create policy criar on public.categories for insert to authenticated with check (private.is_member(listinha_id));
create policy editar on public.categories for update to authenticated using (private.is_admin(listinha_id) or (created_by = (select auth.uid()) and private.is_member(listinha_id)));
create policy apagar on public.categories for delete to authenticated using (private.is_admin(listinha_id) or (created_by = (select auth.uid()) and private.is_member(listinha_id)));

create policy ver on public.items for select to authenticated using (private.can_see(listinha_id, created_at));
create policy criar on public.items for insert to authenticated with check (private.is_member(listinha_id));
create policy editar on public.items for update to authenticated using (private.can_see(listinha_id, created_at));
create policy apagar on public.items for delete to authenticated using (private.is_admin(listinha_id) or (created_by = (select auth.uid()) and private.can_see(listinha_id, created_at)));

create policy ver on public.memories for select to authenticated using (private.can_see(listinha_id, created_at));
create policy criar on public.memories for insert to authenticated with check (private.is_member(listinha_id));
create policy editar on public.memories for update to authenticated using (private.can_see(listinha_id, created_at));
-- O autor só apaga sozinho uma memória que não tem foto de outra pessoa.
create policy apagar on public.memories for delete to authenticated using (private.is_admin(listinha_id)
  or (created_by = (select auth.uid()) and private.can_see(listinha_id, created_at) and not private.others_photos(id)));

create policy ver on public.media for select to authenticated using (private.can_see_memory(memory_id));
-- O arquivo precisa estar na pasta da própria listinha: sem isso, um registro poderia apontar para a foto de outro grupo.
create policy criar on public.media for insert to authenticated with check (private.can_see_memory(memory_id) and kind = 'photo'
  and split_part(path,'/',1) = private.memory_listinha(memory_id)::text
  and (thumb_path is null or split_part(thumb_path,'/',1) = private.memory_listinha(memory_id)::text));
create policy editar on public.media for update to authenticated using (private.can_see_memory(memory_id));
create policy apagar on public.media for delete to authenticated using (private.can_see_memory(memory_id)
  and (created_by = (select auth.uid()) or private.is_admin(private.memory_listinha(memory_id))));

create policy "listinha ver foto" on storage.objects for select to authenticated using (bucket_id = 'media'
  and (private.can_read_file(name) or private.is_admin(private.file_listinha(name)) or (owner_id = (select auth.uid())::text and private.is_member(private.folder(name)))));
create policy "listinha enviar foto" on storage.objects for insert to authenticated with check (bucket_id = 'media' and private.is_member(private.folder(name))
  and lower(storage.extension(name)) in ('jpg','jpeg','png','webp','gif','heic','heif'));
create policy "listinha apagar foto" on storage.objects for delete to authenticated using (bucket_id = 'media'
  and (private.is_admin(private.file_listinha(name)) or (owner_id = (select auth.uid())::text and private.is_member(private.folder(name)))));

-- ---------- ações ----------
create function private.need_profile() returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'SEM_PERFIL'; end if;
  return auth.uid();
end $$;
create function private.need_admin(l uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  -- A trava faz duas mudanças de papel no mesmo grupo acontecerem uma depois da outra.
  perform 1 from public.listinhas where id = l for update;
  if not private.is_admin(l) then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
end $$;
create function private.throttle(what text, max_n integer, span interval) returns void language plpgsql security definer set search_path = '' as $$
declare c integer;
begin
  insert into private.usage as u (user_id, action) values (auth.uid(), what)
  on conflict (user_id, action) do update set
    n = case when u.since < now() - span then 1 else u.n + 1 end,
    since = case when u.since < now() - span then now() else u.since end
  returning n into c;
  if c > max_n then raise exception 'MUITAS_TENTATIVAS'; end if;
end $$;
create function private.close_invites_of(l uuid, u uuid) returns void language sql security definer set search_path = '' as $$
  update public.invites set revoked_at = now() where listinha_id = l and created_by = u and revoked_at is null and closed_at is null $$;

create function public.create_listinha(p_name text, p_description text default null, p_color text default 'coral') returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_profile(); l uuid;
begin
  perform private.throttle('criar', 30, interval '1 day');
  insert into public.listinhas (name, description, color, created_by) values (btrim(p_name), nullif(btrim(p_description), ''), p_color, me) returning id into l;
  insert into public.memberships (listinha_id, user_id, role) values (l, me, 'admin');
  insert into public.categories (listinha_id, name, emoji, sort) values
    (l,'Comer e beber','🍝',0),(l,'Passeios','🎟️',1),(l,'Viagens','✈️',2),(l,'Filmes e séries','🎬',3),(l,'Em casa','🏡',4),(l,'Outras','✨',5);
  return l;
end $$;
create function public.delete_listinha(p_listinha uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin(p_listinha);
  update public.listinhas set deleted_at = now() where id = p_listinha;
end $$;
create function public.restore_listinha(p_listinha uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin_even_deleted(p_listinha) then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
  update public.listinhas set deleted_at = null where id = p_listinha and deleted_at > now() - interval '30 days';
  if not found then raise exception 'PRAZO_ENCERRADO'; end if;
end $$;

create function public.set_role(p_listinha uuid, p_user uuid, p_role text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin(p_listinha);
  if p_role = 'membro' and not exists (select 1 from public.memberships where listinha_id = p_listinha and role = 'admin' and user_id <> p_user) then
    raise exception 'ULTIMO_ADMIN'; end if;
  update public.memberships set role = p_role, history_from = case when p_role = 'admin' then null else history_from end
    where listinha_id = p_listinha and user_id = p_user;
  if not found then raise exception 'NAO_E_MEMBRO'; end if;
  if p_role = 'membro' then perform private.close_invites_of(p_listinha, p_user); end if;
end $$;
create function public.remove_member(p_listinha uuid, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin(p_listinha);
  if p_user = auth.uid() then raise exception 'USE_SAIR'; end if;
  delete from public.memberships where listinha_id = p_listinha and user_id = p_user;
  if not found then raise exception 'NAO_E_MEMBRO'; end if;
  insert into private.removals (listinha_id, user_id) values (p_listinha, p_user)
    on conflict (listinha_id, user_id) do update set removed_at = clock_timestamp();
  perform private.close_invites_of(p_listinha, p_user);
end $$;
create function public.leave_listinha(p_listinha uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  perform 1 from public.listinhas where id = p_listinha for update;
  if not private.is_member(p_listinha) then raise exception 'NAO_E_MEMBRO'; end if;
  if not exists (select 1 from public.memberships where listinha_id = p_listinha and user_id <> me) then raise exception 'SOZINHO'; end if;
  if not exists (select 1 from public.memberships where listinha_id = p_listinha and user_id <> me and role = 'admin') then raise exception 'ULTIMO_ADMIN'; end if;
  delete from public.memberships where listinha_id = p_listinha and user_id = me;
  perform private.close_invites_of(p_listinha, me);
end $$;

create function public.create_invite_link(p_listinha uuid, p_full_history boolean) returns table (id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare t text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform private.need_admin(p_listinha);
  perform private.throttle('convidar', 100, interval '1 day');
  return query insert into public.invites as i (listinha_id, token_hash, full_history, created_by)
    values (p_listinha, sha256(convert_to(t, 'UTF8')), p_full_history, auth.uid()) returning i.id, t, i.expires_at;
end $$;
-- Só o @ completo encontra alguém, e só volta o necessário para reconhecer a pessoa.
create function public.find_profile(p_username text) returns table (name text, username text, avatar text)
language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_profile();
  perform private.throttle('procurar', 40, interval '10 minutes');
  return query select p.name, p.username, p.avatar from public.profiles p where p.username = lower(ltrim(btrim(p_username), '@'));
end $$;
create function public.invite_by_username(p_listinha uuid, p_username text, p_full_history boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare u uuid; i uuid;
begin
  perform private.need_admin(p_listinha);
  perform private.throttle('convidar', 100, interval '1 day');
  select p.id into u from public.profiles p where p.username = lower(ltrim(btrim(p_username), '@'));
  if u is null then raise exception 'NAO_ACHEI'; end if;
  if exists (select 1 from public.memberships where listinha_id = p_listinha and user_id = u) then raise exception 'JA_E_MEMBRO'; end if;
  update public.invites set revoked_at = now() where listinha_id = p_listinha and invited_user = u and revoked_at is null and closed_at is null;
  insert into public.invites (listinha_id, invited_user, full_history, created_by) values (p_listinha, u, p_full_history, auth.uid()) returning id into i;
  return i;
end $$;
create function public.revoke_invite(p_invite uuid) returns void language plpgsql security definer set search_path = '' as $$
declare l uuid;
begin
  select listinha_id into l from public.invites where id = p_invite;
  if l is null then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
  perform private.need_admin(l);
  update public.invites set revoked_at = now() where id = p_invite and revoked_at is null;
end $$;

create function private.invite_state(i public.invites) returns text language sql stable security definer set search_path = '' as $$
  select case
    when i.id is null or not exists (select 1 from public.listinhas where id = i.listinha_id and deleted_at is null) then 'invalido'
    when private.is_member(i.listinha_id) then 'ja_membro'
    when i.revoked_at is not null or i.closed_at is not null then 'cancelado'
    when i.expires_at <= now() then 'vencido'
    when exists (select 1 from private.removals r where r.listinha_id = i.listinha_id and r.user_id = auth.uid() and r.removed_at >= i.created_at) then 'removido'
    else 'ok' end $$;
-- Quem só tem o link vê o nome, a cor e quem convidou. Nada do conteúdo.
create function public.preview_invite(p_token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare i public.invites; s text;
begin
  select * into i from public.invites where token_hash = sha256(convert_to(coalesce(p_token,''), 'UTF8'));
  s := private.invite_state(i);
  if s = 'ja_membro' then return jsonb_build_object('state', s, 'listinha_id', i.listinha_id); end if;
  if s <> 'ok' then return jsonb_build_object('state', s); end if;
  return (select jsonb_build_object('state', s, 'name', g.name, 'color', g.color, 'cover', g.invite_cover, 'full_history', i.full_history,
      'by_name', p.name, 'by_username', p.username, 'by_avatar', p.avatar)
    from public.listinhas g left join public.profiles p on p.id = i.created_by where g.id = i.listinha_id);
end $$;
create function public.my_invites() returns table (id uuid, name text, color text, cover text, full_history boolean, by_name text, by_username text, by_avatar text)
language sql stable security definer set search_path = '' as $$
  select i.id, g.name, g.color, g.invite_cover, i.full_history, p.name, p.username, p.avatar
  from public.invites i join public.listinhas g on g.id = i.listinha_id left join public.profiles p on p.id = i.created_by
  where i.invited_user = auth.uid() and private.invite_state(i) = 'ok' order by i.created_at desc $$;
create function private.enter(i public.invites) returns uuid language plpgsql security definer set search_path = '' as $$
declare s text := private.invite_state(i);
begin
  if s = 'ja_membro' then return i.listinha_id; end if;
  if s <> 'ok' then raise exception 'CONVITE_%', upper(s); end if;
  insert into public.memberships (listinha_id, user_id, history_from)
    values (i.listinha_id, auth.uid(), case when i.full_history then null else clock_timestamp() end) on conflict do nothing;
  if found then
    delete from private.removals where listinha_id = i.listinha_id and user_id = auth.uid();
    update public.invites set uses = uses + 1, closed_at = case when invited_user is null then null else now() end where id = i.id;
  end if;
  return i.listinha_id;
end $$;
create function public.accept_invite_link(p_token text) returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.invites; h bytea := sha256(convert_to(coalesce(p_token,''), 'UTF8'));
begin
  perform private.need_profile();
  -- Mesma ordem de travas das ações de administrador: primeiro a listinha, depois o convite.
  perform 1 from public.listinhas where id = (select listinha_id from public.invites where token_hash = h) for update;
  select * into i from public.invites where token_hash = h for update;
  return private.enter(i);
end $$;
create function public.answer_invite(p_invite uuid, p_accept boolean) returns uuid language plpgsql security definer set search_path = '' as $$
declare i public.invites;
begin
  perform private.need_profile();
  perform 1 from public.listinhas where id = (select listinha_id from public.invites where id = p_invite and invited_user = auth.uid()) for update;
  select * into i from public.invites where id = p_invite and invited_user = auth.uid() for update;
  if p_accept then return private.enter(i); end if;
  update public.invites set closed_at = now() where id = i.id and closed_at is null;
  return null;
end $$;

-- ---------- as memórias de hoje entram na listinha do casal (e voltam, se preciso) ----------
create function private.adopt_legacy(a uuid, b uuid, p_name text) returns uuid language plpgsql security definer set search_path = '' as $$
declare l uuid;
begin
  lock table public.categories, public.items, public.memories, public.media, public.settings in share row exclusive mode;
  insert into public.listinhas (name, created_by) values (p_name, a) returning id into l;
  insert into public.memberships (listinha_id, user_id, role) values (l, a, 'admin'), (l, b, 'admin');
  insert into private.adopted_files select distinct n, l from public.media x join public.memories m on m.id = x.memory_id, unnest(array[x.path, x.thumb_path]) n
    where m.listinha_id is null and n is not null and private.folder(n) is null;
  update public.categories set listinha_id = l where listinha_id is null;
  update public.items set listinha_id = l,
      suggested_ids = case suggested_by when 'a' then array[a] when 'b' then array[b] when 'ambos' then array[a,b] else suggested_ids end,
      suggested_by = case when suggested_by in ('a','b','ambos') then null else suggested_by end
    where listinha_id is null;
  update public.memories m set listinha_id = l,
      cover = coalesce((select s.value -> m.id::text from public.settings s where s.id = 'capas'), m.cover)
    where listinha_id is null;
  return l;
end $$;
create function private.return_legacy(l uuid, a uuid, b uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  lock table public.categories, public.items, public.memories, public.media, public.settings in share row exclusive mode;
  insert into public.settings (id, value) select 'capas', jsonb_object_agg(id, cover) from public.memories where listinha_id = l and cover is not null having count(*) > 0
    on conflict (id) do update set value = excluded.value;
  update public.memories set listinha_id = null, cover = null where listinha_id = l;
  update public.items i set listinha_id = null, suggested_ids = '{}', suggested_by = case
      when i.suggested_ids = '{}' then i.suggested_by
      when i.suggested_ids = array[a] then 'a' when i.suggested_ids = array[b] then 'b'
      when i.suggested_ids @> array[a,b] and cardinality(i.suggested_ids) = 2 then 'ambos'
      else 'outro:' || left((select string_agg(p.name, ', ') from public.profiles p where p.id = any(i.suggested_ids)), 60) end
    where listinha_id = l;
  update public.categories set listinha_id = null where listinha_id = l;
  delete from private.adopted_files where listinha_id = l;
  update public.listinhas set deleted_at = now() where id = l;
end $$;

-- Funções nascem abertas a todos no Postgres: fecha tudo e libera uma a uma.
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_member(uuid), private.is_admin(uuid), private.is_admin_even_deleted(uuid), private.can_see(uuid,timestamptz),
  private.can_see_memory(uuid), private.memory_listinha(uuid), private.others_photos(uuid), private.shares_listinha(uuid), private.folder(text), private.can_read_file(text),
  private.file_listinha(text), private.is_casal(), private.is_legacy_memory(uuid), private.is_legacy_file(text) to authenticated;
do $$ declare f regprocedure; begin
  foreach f in array array['public.create_listinha(text,text,text)','public.delete_listinha(uuid)','public.restore_listinha(uuid)','public.set_role(uuid,uuid,text)',
    'public.remove_member(uuid,uuid)','public.leave_listinha(uuid)','public.create_invite_link(uuid,boolean)','public.find_profile(text)',
    'public.invite_by_username(uuid,text,boolean)','public.revoke_invite(uuid)','public.preview_invite(text)','public.my_invites()',
    'public.accept_invite_link(text)','public.answer_invite(uuid,boolean)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
grant execute on function public.preview_invite(text) to anon;

-- Atualização ao vivo só do conteúdo. Entradas e saídas ficam de fora: avisos de exclusão não passam pelas regras de acesso.
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['categories','items','memories','media'] loop
      if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
