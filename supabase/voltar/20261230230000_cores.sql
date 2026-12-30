-- Desfaz 20261230230000_cores.sql. Rodar à mão, antes de 20261230000000_links.sql.
-- As listinhas com cor nova passam para a mais parecida entre as quatro de sempre.
update public.listinhas set color = case color when 'rosa' then 'coral' when 'laranja' then 'sun' when 'pessego' then 'sun' when 'pistache' then 'mint' when 'verdinho' then 'mint' else 'sky' end
  where color not in ('coral','sun','mint','sky');
alter table public.listinhas drop constraint listinhas_color_check,
  add constraint listinhas_color_check check (color in ('coral','sun','mint','sky'));
