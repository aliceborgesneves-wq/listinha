-- Link para ver uma memória sem conta, mandado pelo WhatsApp. Só acrescenta: nada do que já está guardado muda.
-- O link guarda o que a pessoa escolheu mostrar naquela hora: título, data, lugar e a lista de fotos.
-- Quem não tem conta não lê tabela nem arquivo: só a função "memoria", no servidor, abre um link pelo código.
create table public.memory_links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  memory_id uuid not null references public.memories(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 140),
  happened_on date,
  place text check (char_length(place) <= 300),
  photos uuid[] not null check (cardinality(photos) between 1 and 300),
  created_by uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index memory_links_memory on public.memory_links(memory_id);
create index memory_links_user on public.memory_links(created_by);
comment on table public.memory_links is 'Apagar a linha desliga o link. Foto apagada da memória some do link; foto nova não entra nele.';

create function private.photos_fit(mem uuid, fotos uuid[]) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from unnest(fotos) f where not exists (select 1 from public.media x where x.id = f and x.memory_id = mem and x.kind = 'photo')) $$;
create function private.is_my_link_cover(n text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memory_links k where k.id::text || '.jpg' = n and private.can_see_memory(k.memory_id)
    and (k.created_by = auth.uid() or private.is_admin(private.memory_listinha(k.memory_id)))) $$;
revoke execute on function private.photos_fit(uuid,uuid[]), private.is_my_link_cover(text) from public, anon, authenticated;
grant execute on function private.photos_fit(uuid,uuid[]), private.is_my_link_cover(text) to authenticated;

alter table public.memory_links enable row level security;
revoke all on public.memory_links from anon, authenticated;
grant select, delete, insert (id, memory_id, title, happened_on, place, photos) on public.memory_links to authenticated;
-- Quem vê a memória sabe que existe um link aberto dela.
create policy ver on public.memory_links for select to authenticated using (private.can_see_memory(memory_id));
create policy criar on public.memory_links for insert to authenticated
  with check (created_by = (select auth.uid()) and private.can_see_memory(memory_id) and private.photos_fit(memory_id, photos));
create policy desligar on public.memory_links for delete to authenticated using (private.can_see_memory(memory_id)
  and (created_by = (select auth.uid()) or private.is_admin(private.memory_listinha(memory_id))));

-- As capas ficam num lugar fechado, fora da pasta das fotos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('links', 'links', false, 614400, '{image/jpeg}') on conflict (id) do nothing;
create policy "link enviar capa" on storage.objects for insert to authenticated with check (bucket_id = 'links' and private.is_my_link_cover(name));
create policy "link ver capa" on storage.objects for select to authenticated using (bucket_id = 'links' and private.is_my_link_cover(name));
create policy "link apagar capa" on storage.objects for delete to authenticated using (bucket_id = 'links' and private.is_my_link_cover(name));

-- Só o servidor chama. O link para de abrir se quem criou saiu da listinha ou se ela foi excluída.
create function public.open_memory_link(p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', k.id, 'title', k.title, 'date', k.happened_on, 'place', k.place, 'by', p.name,
    'photos', (select coalesce(jsonb_agg(jsonb_build_object('path', x.path, 'thumb', x.thumb_path) order by f.n), '[]'::jsonb)
      from unnest(k.photos) with ordinality f(id, n) join public.media x on x.id = f.id and x.memory_id = k.memory_id))
  from public.memory_links k join public.memories m on m.id = k.memory_id join public.listinhas g on g.id = m.listinha_id
    join public.memberships s on s.listinha_id = g.id and s.user_id = k.created_by join public.profiles p on p.id = k.created_by
  where k.code = p_code and g.deleted_at is null and (s.history_from is null or m.created_at >= s.history_from) $$;
revoke execute on function public.open_memory_link(text) from public, anon, authenticated;
grant execute on function public.open_memory_link(text) to service_role;
