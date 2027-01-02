-- Endereços favoritos de cada listinha, para escolher com um toque ao criar ideia ou memória. Só acrescenta.
-- O site funciona sem esta tabela: enquanto ela não existe, os favoritos não aparecem.
create table public.places (
  id uuid primary key default gen_random_uuid(),
  listinha_id uuid not null references public.listinhas(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 200),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index places_listinha on public.places(listinha_id, created_at);
create trigger stamp before insert or update on public.places for each row execute function private.stamp();

-- Quem entrou "só daqui pra frente" não vê os favoritos guardados antes: um endereço pode ser a casa de alguém.
alter table public.places enable row level security;
revoke all on public.places from anon, authenticated;
grant select, insert, update, delete on public.places to authenticated;
create policy ver on public.places for select to authenticated using (private.can_see(listinha_id, created_at));
create policy criar on public.places for insert to authenticated with check (private.is_member(listinha_id));
create policy editar on public.places for update to authenticated using (private.can_see(listinha_id, created_at));
create policy apagar on public.places for delete to authenticated using (private.is_admin(listinha_id) or (created_by = (select auth.uid()) and private.can_see(listinha_id, created_at)));

do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.places; end if;
end $$;
