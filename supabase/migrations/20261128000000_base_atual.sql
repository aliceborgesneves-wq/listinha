-- Retrato das tabelas da Listinha como estão no banco em uso (conferido em 27/12/2026).
-- Serve para ensaiar a atualização em um banco vazio. No banco em uso esta etapa já existe.
-- Os álbuns de festa que moram no mesmo banco não fazem parte da Listinha e não entram aqui.
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null, emoji text not null default '⭐', sort integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category_id uuid constraint items_category_id_fkey references public.categories(id) on delete set null,
  suggested_by text constraint items_suggested_by_check check (suggested_by in ('a','b','ambos') or (suggested_by like 'outro:%' and length(suggested_by) <= 66)),
  place_name text, lat double precision, lng double precision, link text,
  cost smallint check (cost between 0 and 3),
  duration text check (duration in ('rapido','horas','tarde','dia','viagem')),
  desire smallint not null default 2 check (desire between 1 and 3),
  notes text, created_at timestamptz not null default now()
);
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  item_id uuid constraint memories_item_id_fkey references public.items(id) on delete set null,
  category_id uuid constraint memories_category_id_fkey references public.categories(id) on delete set null,
  title text not null, date date not null default current_date, text text,
  place_name text, lat double precision, lng double precision, again boolean,
  created_at timestamptz not null default now()
);
create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  kind text not null check (kind in ('photo','video')),
  path text not null, thumb_path text, sort integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.settings (id text primary key, value jsonb not null default '{}'::jsonb);

alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.memories enable row level security;
alter table public.media enable row level security;
alter table public.settings enable row level security;
do $$ declare t text; begin
  foreach t in array array['categories','items','memories','media','settings'] loop
    if not exists (select 1 from pg_policies where schemaname='public' and tablename=t and policyname='casal') then
      execute format('create policy casal on public.%I for all to authenticated using (true) with check (true)', t);
    end if;
  end loop;
end $$;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('media','media',false,52428800,array['image/*','video/*']) on conflict (id) do nothing;
create index if not exists items_category_id_idx on public.items(category_id);
create index if not exists memories_item_id_idx on public.memories(item_id);
create index if not exists memories_category_id_idx on public.memories(category_id);
create index if not exists media_memory_id_idx on public.media(memory_id);
