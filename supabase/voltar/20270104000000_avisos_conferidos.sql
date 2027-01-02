-- Desfaz 20270104000000_avisos_conferidos.sql. Rodar à mão, depois de voltar o site e antes de desfazer os avisos.
drop function public.test_push(), public.push_ok(text);
delete from public.notices where kind = 'teste';
alter table public.notices drop constraint notices_kind_check;
alter table public.notices add constraint notices_kind_check check (kind in ('vespera','ideia','memoria','comentario','convite','entrou','retro','aniversario','voltar'));
