-- Desfaz 20261228000000_memorias.sql e volta para a Fase 1. Rodar à mão, com backup conferido.
-- Os relatos voltam para o texto da memória, com o nome de quem escreveu. Memórias e fotos continuam, inclusive as que estavam em uma memória maior.
-- ATENÇÃO: apaga votos, comentários, quem estava, o agrupamento das memórias maiores, a data planejada das ideias e os arquivos de quem saiu.
update public.memories m set text = concat_ws(E'\n\n', nullif(m.text, ''), (select string_agg(coalesce(n.author_name, p.name, 'ex-integrante')||': '||n.text, E'\n\n' order by n.created_at)
  from public.memory_notes n left join public.profiles p on p.id = n.created_by where n.memory_id = m.id))
  where exists (select 1 from public.memory_notes n where n.memory_id = m.id);
update public.items set desire = 2 where desire is null;
drop function public.idea_hearts(uuid), public.set_allow_copy(uuid,boolean), public.copy_preview(uuid,uuid),
  public.copy_memory(uuid,uuid,jsonb,uuid[],uuid[],boolean,boolean), public.archive_and_leave(uuid);
drop function private.copy_source(uuid,uuid), private.may_copy(uuid,timestamptz,uuid,uuid);
drop trigger stamp on public.collections;
create or replace function private.others_photos(mem uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media where memory_id = mem and created_by is distinct from auth.uid()) $$;
create or replace function private.can_read_file(n text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.media x where (x.path = n or x.thumb_path = n) and private.can_see_memory(x.memory_id))
      or exists (select 1 from public.listinhas g where g.cover_path = n and private.is_member(g.id)) $$;
create or replace function private.stamp() returns trigger language plpgsql set search_path = '' as $$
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
drop table private.archive_files, public.archives, public.memory_people, public.memory_comments, public.memory_notes, public.idea_votes;
alter table public.memories drop constraint memories_collection_da_listinha, drop column collection_id, drop column copied_at, drop column guests;
drop table public.collections;
drop function private.can_see_item(uuid), private.belongs(uuid,uuid), private.stamp_words();
alter table public.memberships drop column allow_copy;
alter table public.media drop column author_name;
alter table public.items drop column planned_on, alter column desire set default 2, alter column desire set not null;
