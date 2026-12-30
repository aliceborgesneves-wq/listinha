-- Desfaz 20270101000000_ordem_ideias.sql. Rodar à mão, depois de voltar o site.
-- ATENÇÃO: apaga só a ordem escolhida. As ideias continuam.
drop function public.order_items(uuid[]);
alter table public.items drop column sort;
