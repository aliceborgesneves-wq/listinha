-- Ideia maior: uma viagem, uma festa, uma casa, com outras ideias dentro. Só acrescenta: nenhuma ideia guardada muda.
-- list_cats é a barra de categorias da ideia maior, na ordem escolhida. Categoria apagada continua no array e o app ignora.
alter table public.items
  add column parent_id uuid,
  add column is_list boolean not null default false,
  add column list_cats uuid[] not null default '{}',
  add constraint items_um_nivel check (not (is_list and parent_id is not null)),
  add constraint items_list_cats_limite check (cardinality(list_cats) <= 100),
  -- Desfazer a ideia maior solta as ideias de dentro: elas voltam para a lista, nenhuma é apagada.
  add constraint items_parent_da_listinha foreign key (parent_id, listinha_id) references public.items(id, listinha_id) on delete set null (parent_id);
create index items_parent on public.items(parent_id) where parent_id is not null;

-- Só confere quando a ideia muda de lugar: quem não vê a ideia maior continua podendo editar as de dentro.
create function private.check_parent() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.parent_id is not null and (tg_op = 'INSERT' or new.parent_id is distinct from old.parent_id)
    and not exists (select 1 from public.items where id = new.parent_id and is_list) then
    raise exception 'IDEIA_MAIOR_INVALIDA' using errcode = '23514'; end if;
  if tg_op = 'UPDATE' and old.is_list and not new.is_list and exists (select 1 from public.items where parent_id = new.id) then
    raise exception 'IDEIA_MAIOR_COM_IDEIAS' using errcode = '23514'; end if;
  return new;
end $$;
create trigger check_parent before insert or update of parent_id, is_list on public.items for each row execute function private.check_parent();
