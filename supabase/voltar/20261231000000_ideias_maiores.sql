-- Desfaz 20261231000000_ideias_maiores.sql. Rodar à mão, depois de voltar o site.
-- As ideias de dentro voltam para a lista. As ideias maiores viram ideias comuns, com o mesmo nome. Nada é apagado.
drop trigger check_parent on public.items;
drop function private.check_parent();
drop index public.items_parent;
alter table public.items drop constraint items_parent_da_listinha, drop constraint items_um_nivel, drop constraint items_list_cats_limite,
  drop column parent_id, drop column is_list, drop column list_cats;
