-- A ordem das ideias, escolhida arrastando. Só acrescenta: ideia sem número continua na regra de sempre.
alter table public.items add column sort double precision;
comment on column public.items.sort is 'Lugar na lista. Vazio: ninguém arrastou ainda, e a ideia aparece antes das que têm lugar.';

-- Recebe as ideias na ordem da tela e grava de uma vez só. Roda com a permissão de quem chama: vale a regra de editar ideias.
create function public.order_items(p_ids uuid[]) returns void language plpgsql security invoker set search_path = '' as $$
begin
  if cardinality(p_ids) > 5000 then raise exception 'ideias demais'; end if;
  update public.items i set sort = o.n from unnest(p_ids) with ordinality o(id, n)
    where i.id = o.id and i.sort is distinct from o.n;
end $$;
revoke execute on function public.order_items(uuid[]) from public, anon;
grant execute on function public.order_items(uuid[]) to authenticated;
