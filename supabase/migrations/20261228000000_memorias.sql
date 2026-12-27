-- Fases 2 e 3: votos por pessoa, relatos, comentários, quem estava, memórias maiores, cópia entre listinhas e arquivo ao sair.
-- Só acrescenta: nenhuma ideia, memória ou foto existente é apagada ou reescrita.
-- Os álbuns de festa do mesmo projeto não são citados nem alterados.

-- ---------- ideias ----------
-- Os corações de antes ficam guardados e aparecem até alguém votar. Ideia nova nasce sem coração: não votar não é zero.
alter table public.items alter column desire drop not null, alter column desire drop default, add column planned_on date;
create table public.idea_votes (
  item_id uuid not null references public.items(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  hearts smallint not null check (hearts between 1 and 3),
  secret boolean not null default false,
  primary key (item_id, user_id)
);
create index idea_votes_user on public.idea_votes(user_id);
comment on table public.idea_votes is 'Cada um só lê o próprio voto. O resto sai por idea_hearts, que não devolve o autor de voto secreto.';

-- ---------- memórias maiores ----------
-- Um nível só: a maior guarda memórias, e nunca outra maior.
create table public.collections (
  id uuid primary key default gen_random_uuid(),
  listinha_id uuid not null references public.listinhas(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 140),
  description text check (char_length(description) <= 1000),
  starts_on date, ends_on date, cover jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz, updated_by uuid references auth.users(id) on delete set null,
  constraint collections_id_listinha unique (id, listinha_id),
  constraint periodo_em_ordem check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index collections_listinha on public.collections(listinha_id, created_at);
alter table public.memories add column collection_id uuid, add column copied_at timestamptz,
  add column guests text[] not null default '{}' check (cardinality(guests) <= 30 and length(array_to_string(guests, ',')) <= 1500),
  add constraint memories_collection_da_listinha foreign key (collection_id, listinha_id) references public.collections(id, listinha_id) on delete set null (collection_id);
create index memories_collection on public.memories(collection_id);
comment on column public.memories.copied_at is 'Preenchido quando a memória veio copiada de outra listinha. A origem não fica registrada.';
alter table public.media add column author_name text;
comment on column public.media.author_name is 'Só em cópia: nome de quem mandou a foto no original.';

-- ---------- relatos, comentários e quem estava ----------
create table public.memory_notes (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 10000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz,
  author_name text, written_at timestamptz
);
create table public.memory_comments (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 1000),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz,
  author_name text, written_at timestamptz
);
create unique index memory_notes_um_por_pessoa on public.memory_notes(memory_id, created_by) where author_name is null;
create index memory_notes_memory on public.memory_notes(memory_id);
create index memory_comments_memory on public.memory_comments(memory_id, created_at);
create table public.memory_people (
  memory_id uuid not null references public.memories(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  primary key (memory_id, user_id)
);
create index memory_people_user on public.memory_people(user_id);
comment on table public.memory_people is 'Quem estava. Não dá acesso a nada.';

-- ---------- cópia e arquivo ----------
alter table public.memberships add column allow_copy boolean not null default false;
comment on column public.memberships.allow_copy is 'A pessoa deixa que copiem o que ela guardou aqui para outras listinhas.';
create table public.archives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null, color text not null, data jsonb not null,
  created_at timestamptz not null default clock_timestamp()
);
create index archives_user on public.archives(user_id);
create table private.archive_files (
  archive_id uuid not null references public.archives(id) on delete cascade,
  path text not null, primary key (archive_id, path)
);
create index archive_files_path on private.archive_files(path);
alter table private.archive_files enable row level security;

-- ---------- quem pode o quê ----------
create function private.can_see_item(i uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.items x where x.id = i and private.can_see(x.listinha_id, x.created_at)) $$;
create function private.belongs(l uuid, u uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships where listinha_id = l and user_id = u) $$;
-- Contribuição de outra pessoa agora inclui relato e comentário.
create or replace function private.others_photos(mem uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media where memory_id = mem and created_by is distinct from auth.uid())
      or exists (select 1 from public.memory_notes where memory_id = mem and created_by is distinct from auth.uid())
      or exists (select 1 from public.memory_comments where memory_id = mem and created_by is distinct from auth.uid()) $$;
-- No arquivo, a foto só abre enquanto existir no original: quem apaga a própria foto apaga dali também.
create or replace function private.can_read_file(n text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media x where (x.path = n or x.thumb_path = n) and private.can_see_memory(x.memory_id))
      or exists (select 1 from public.listinhas g where g.cover_path = n and private.is_member(g.id))
      or exists (select 1 from private.archive_files f join public.archives a on a.id = f.archive_id
           where f.path = n and a.user_id = auth.uid() and exists (select 1 from public.media x where x.path = n or x.thumb_path = n)) $$;

create or replace function private.stamp() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null or private.is_casal() then return new; end if;
  if tg_op = 'INSERT' then
    new.created_at := clock_timestamp(); new.created_by := auth.uid();
    -- Marcas de cópia só o servidor escreve: ninguém assina com o nome de outra pessoa.
    if current_user = 'authenticated' then
      if tg_table_name = 'media' then new.author_name := null;
      elsif tg_table_name = 'memories' then new.copied_at := null; end if;
    end if;
  else
    new.created_at := old.created_at; new.created_by := old.created_by;
    if tg_table_name = 'media' then
      new.memory_id := old.memory_id; new.path := old.path; new.thumb_path := old.thumb_path; new.kind := old.kind; new.author_name := old.author_name;
    else new.listinha_id := old.listinha_id; end if;
    if tg_table_name = 'memories' then
      new.copied_at := old.copied_at;
      -- O texto que veio com a memória é de quem a guardou. Sem autoria registrada, um administrador cuida.
      if new.text is distinct from old.text and old.created_by is distinct from auth.uid()
        and not (old.created_by is null and private.is_admin(old.listinha_id)) then new.text := old.text; end if;
    end if;
    if tg_table_name in ('items','memories','collections') then new.updated_at := clock_timestamp(); new.updated_by := auth.uid(); end if;
  end if;
  return new;
end $$;
create trigger stamp before insert or update on public.collections for each row execute function private.stamp();
create function private.stamp_words() returns trigger language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then new.created_at := clock_timestamp(); new.created_by := auth.uid(); new.updated_at := null;
  else new.updated_at := clock_timestamp(); end if;
  return new;
end $$;
create trigger stamp before insert or update on public.memory_notes for each row execute function private.stamp_words();
create trigger stamp before insert or update on public.memory_comments for each row execute function private.stamp_words();

alter table public.idea_votes enable row level security;
alter table public.collections enable row level security;
alter table public.memory_notes enable row level security;
alter table public.memory_comments enable row level security;
alter table public.memory_people enable row level security;
alter table public.archives enable row level security;
revoke all on public.idea_votes, public.collections, public.memory_notes, public.memory_comments, public.memory_people, public.archives from anon, authenticated;
grant select, insert, update, delete on public.idea_votes, public.collections to authenticated;
grant select, delete on public.memory_notes, public.memory_comments, public.memory_people, public.archives to authenticated;
grant insert (id, memory_id, text), update (text) on public.memory_notes, public.memory_comments to authenticated;
grant insert (memory_id, user_id) on public.memory_people to authenticated;

create policy meu on public.idea_votes for all to authenticated using (user_id = (select auth.uid()) and private.can_see_item(item_id))
  with check (user_id = (select auth.uid()) and private.can_see_item(item_id));

create policy ver on public.collections for select to authenticated using (private.can_see(listinha_id, created_at));
create policy criar on public.collections for insert to authenticated with check (private.is_member(listinha_id));
create policy editar on public.collections for update to authenticated using (private.can_see(listinha_id, created_at));
create policy apagar on public.collections for delete to authenticated using (private.is_admin(listinha_id) or (created_by = (select auth.uid()) and private.can_see(listinha_id, created_at)));

do $$ declare t text; begin
  foreach t in array array['memory_notes','memory_comments'] loop
    execute format('create policy ver on public.%I for select to authenticated using (private.can_see_memory(memory_id))', t);
    execute format('create policy criar on public.%I for insert to authenticated with check (private.can_see_memory(memory_id))', t);
    execute format('create policy editar on public.%I for update to authenticated using (created_by = (select auth.uid()) and author_name is null and private.can_see_memory(memory_id))', t);
    execute format('create policy apagar on public.%I for delete to authenticated using (private.can_see_memory(memory_id) and (created_by = (select auth.uid()) or private.is_admin(private.memory_listinha(memory_id))))', t);
  end loop;
end $$;
create policy ver on public.memory_people for select to authenticated using (private.can_see_memory(memory_id));
create policy marcar on public.memory_people for insert to authenticated with check (private.can_see_memory(memory_id) and private.belongs(private.memory_listinha(memory_id), user_id));
create policy desmarcar on public.memory_people for delete to authenticated using (private.can_see_memory(memory_id));
create policy ver on public.archives for select to authenticated using (user_id = (select auth.uid()));
create policy apagar on public.archives for delete to authenticated using (user_id = (select auth.uid()));

-- ---------- ações ----------
-- Média só de quem votou e ainda participa. Voto secreto entra na conta, sem dizer de quem é.
create function public.idea_hearts(p_listinha uuid) returns table (item_id uuid, average numeric, votes integer, named jsonb)
language sql stable security definer set search_path = '' as $$
  select v.item_id, round(avg(v.hearts), 2), count(*)::integer,
    coalesce(jsonb_agg(jsonb_build_object('id', v.user_id, 'hearts', v.hearts) order by v.user_id) filter (where not v.secret), '[]'::jsonb)
  from public.idea_votes v join public.items i on i.id = v.item_id
    join public.memberships m on m.listinha_id = i.listinha_id and m.user_id = v.user_id
  where i.listinha_id = p_listinha and private.can_see(i.listinha_id, i.created_at)
  group by v.item_id order by v.item_id $$;

create function public.set_allow_copy(p_listinha uuid, p_allow boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_member(p_listinha) then raise exception 'NAO_E_MEMBRO'; end if;
  update public.memberships set allow_copy = p_allow where listinha_id = p_listinha and user_id = auth.uid();
end $$;
-- Pode ir: o que é meu, o que é de quem também está no destino e o de quem deixou copiar.
-- Sem autoria registrada (veio de antes das contas): só um administrador leva.
create function private.may_copy(author uuid, made timestamptz, src uuid, dst uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select case when author = auth.uid() then true
    when author is null then private.is_admin(src) and exists (select 1 from public.listinhas where id = src and made < created_at)
    else private.belongs(dst, author) or exists (select 1 from public.memberships where listinha_id = src and user_id = author and allow_copy) end $$;
create function private.copy_source(p_memory uuid, p_target uuid) returns public.memories language plpgsql stable security definer set search_path = '' as $$
declare m public.memories;
begin
  select * into m from public.memories where id = p_memory;
  if m.listinha_id is null or not private.can_see(m.listinha_id, m.created_at) or not private.is_member(p_target) or m.listinha_id = p_target then
    raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
  return m;
end $$;
create function public.copy_preview(p_memory uuid, p_target uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare m public.memories := private.copy_source(p_memory, p_target); s uuid := m.listinha_id;
begin
  return jsonb_build_object(
    'text', m.text is not null and private.may_copy(m.created_by, m.created_at, s, p_target),
    'media', coalesce((select jsonb_agg(x.id) from public.media x where x.memory_id = m.id and x.kind = 'photo' and x.author_name is null and private.may_copy(x.created_by, x.created_at, s, p_target)), '[]'),
    'notes', coalesce((select jsonb_agg(x.id) from public.memory_notes x where x.memory_id = m.id and x.author_name is null and private.may_copy(x.created_by, x.created_at, s, p_target)), '[]'),
    'comments', coalesce((select jsonb_agg(x.id) from public.memory_comments x where x.memory_id = m.id and x.author_name is null and private.may_copy(x.created_by, x.created_at, s, p_target)), '[]'),
    'people', coalesce((select jsonb_agg(x.user_id) from public.memory_people x where x.memory_id = m.id and private.may_copy(x.user_id, now(), s, p_target)), '[]'));
end $$;
-- p_media: [{"id": foto de origem, "path": arquivo já copiado para a pasta do destino, "thumb": miniatura}]
create function public.copy_memory(p_memory uuid, p_target uuid, p_media jsonb, p_notes uuid[], p_comments uuid[], p_text boolean, p_people boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m public.memories := private.copy_source(p_memory, p_target); s uuid := m.listinha_id; me uuid := private.need_profile();
  pv jsonb := public.copy_preview(p_memory, p_target); n uuid; k jsonb;
begin
  perform private.throttle('copiar', 200, interval '1 day');
  if exists (select 1 from jsonb_array_elements(p_media) e where not pv->'media' ? (e->>'id'))
    or exists (select 1 from unnest(p_notes) e where not pv->'notes' ? e::text)
    or exists (select 1 from unnest(p_comments) e where not pv->'comments' ? e::text)
    or (p_text and not (pv->>'text')::boolean) then raise exception 'SEM_AUTORIZACAO' using errcode = '42501'; end if;
  if exists (select 1 from jsonb_array_elements(p_media) e, unnest(array[e->>'path', e->>'thumb']) f where f is not null
    and (private.folder(f) is distinct from p_target or not exists (select 1 from storage.objects o where o.bucket_id = 'media' and o.name = f and o.owner_id = me::text)))
    or exists (select 1 from jsonb_array_elements(p_media) e where e->>'path' is null) then raise exception 'FOTO_FORA_DO_LUGAR' using errcode = '42501'; end if;
  select m.cover || jsonb_build_object('p', e->>'path') into k from jsonb_array_elements(p_media) e join public.media x on x.id = (e->>'id')::uuid where x.path = m.cover->>'p';
  insert into public.memories (listinha_id, title, date, text, place_name, lat, lng, again, cover, copied_at, category_id, guests)
    values (p_target, m.title, m.date, case when p_text and m.created_by = me then m.text end, m.place_name, m.lat, m.lng, m.again, k, clock_timestamp(),
      (select c.id from public.categories c where c.listinha_id = p_target and lower(c.name) = (select lower(name) from public.categories where id = m.category_id) order by c.sort, c.id limit 1),
      case when p_people then (m.guests || array(select p.name from public.profiles p where pv->'people' ? p.id::text and not private.belongs(p_target, p.id) order by p.name))[1:30] else '{}' end)
    returning id into n;
  if p_people then insert into public.memory_people (memory_id, user_id)
    select n, x.user_id from public.memory_people x where x.memory_id = m.id and private.belongs(p_target, x.user_id); end if;
  insert into public.media (memory_id, kind, path, thumb_path, sort, author_name)
    select n, 'photo', e->>'path', e->>'thumb', x.sort, case when x.created_by is distinct from me then p.name end
    from jsonb_array_elements(p_media) e join public.media x on x.id = (e->>'id')::uuid left join public.profiles p on p.id = x.created_by;
  if p_text and m.created_by is distinct from me then
    insert into public.memory_notes (memory_id, text, author_name, written_at) values (n, m.text, coalesce((select name from public.profiles where id = m.created_by), 'Sem autoria registrada'), m.created_at); end if;
  insert into public.memory_notes (memory_id, text, author_name, written_at)
    select n, x.text, case when x.created_by is distinct from me then coalesce(p.name, 'Sem autoria registrada') end, x.created_at
    from public.memory_notes x left join public.profiles p on p.id = x.created_by where x.id = any(p_notes);
  insert into public.memory_comments (memory_id, text, author_name, written_at)
    select n, x.text, case when x.created_by is distinct from me then coalesce(p.name, 'Sem autoria registrada') end, x.created_at
    from public.memory_comments x left join public.profiles p on p.id = x.created_by where x.id = any(p_comments) order by x.created_at;
  return n;
end $$;

-- Retrato do que a pessoa via na hora de sair. Não acompanha mais nada do que acontecer na listinha.
create function public.archive_and_leave(p_listinha uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare a uuid; g public.listinhas;
begin
  perform private.throttle('arquivar', 20, interval '1 day');
  if not private.is_member(p_listinha) then raise exception 'NAO_E_MEMBRO'; end if;
  select * into g from public.listinhas where id = p_listinha;
  insert into public.archives (user_id, name, color, data) values (auth.uid(), g.name, g.color, jsonb_build_object(
    'description', g.description,
    'members', (select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name) order by b.joined_at) from public.memberships b join public.profiles p on p.id = b.user_id where b.listinha_id = p_listinha),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'emoji', c.emoji, 'sort', c.sort) order by c.sort, c.id) from public.categories c where c.listinha_id = p_listinha), '[]'),
    'items', coalesce((select jsonb_agg(to_jsonb(i) - 'updated_by' order by i.id) from public.items i where i.listinha_id = p_listinha and private.can_see(p_listinha, i.created_at)), '[]'),
    'hearts', coalesce((select jsonb_agg(jsonb_build_object('item_id', h.item_id, 'average', h.average, 'votes', h.votes, 'named', '[]'::jsonb)) from public.idea_hearts(p_listinha) h), '[]'),
    'collections', coalesce((select jsonb_agg(to_jsonb(c) - 'updated_by' order by c.id) from public.collections c where c.listinha_id = p_listinha and private.can_see(p_listinha, c.created_at)), '[]'),
    'memories', coalesce((select jsonb_agg(to_jsonb(m) - 'updated_by' || jsonb_build_object(
        'media', coalesce((select jsonb_agg(to_jsonb(x)) from public.media x where x.memory_id = m.id), '[]'),
        'memory_notes', coalesce((select jsonb_agg(to_jsonb(x)) from public.memory_notes x where x.memory_id = m.id), '[]'),
        'memory_comments', coalesce((select jsonb_agg(to_jsonb(x)) from public.memory_comments x where x.memory_id = m.id), '[]'),
        'memory_people', coalesce((select jsonb_agg(jsonb_build_object('user_id', x.user_id)) from public.memory_people x where x.memory_id = m.id), '[]')) order by m.date desc, m.id)
      from public.memories m where m.listinha_id = p_listinha and private.can_see(p_listinha, m.created_at)), '[]'))) returning id into a;
  insert into private.archive_files select distinct a, f from public.media x join public.memories m on m.id = x.memory_id, unnest(array[x.path, x.thumb_path]) f
    where m.listinha_id = p_listinha and private.can_see(p_listinha, m.created_at) and f is not null;
  perform public.leave_listinha(p_listinha);
  return a;
end $$;

revoke execute on function private.can_see_item(uuid), private.belongs(uuid,uuid), private.stamp_words(), private.may_copy(uuid,timestamptz,uuid,uuid), private.copy_source(uuid,uuid) from public, anon, authenticated;
grant execute on function private.can_see_item(uuid), private.belongs(uuid,uuid) to authenticated;
do $$ declare f regprocedure; begin
  foreach f in array array['public.idea_hearts(uuid)','public.set_allow_copy(uuid,boolean)','public.copy_preview(uuid,uuid)',
    'public.copy_memory(uuid,uuid,jsonb,uuid[],uuid[],boolean,boolean)','public.archive_and_leave(uuid)']::regprocedure[] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Votos e quem estava ficam fora do ao vivo: o aviso de exclusão mostraria de quem era a linha.
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['collections','memory_notes','memory_comments'] loop
      execute format('alter publication supabase_realtime add table public.%I', t);
    end loop;
  end if;
end $$;
