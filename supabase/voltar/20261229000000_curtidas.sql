-- Desfaz 20261229000000_curtidas.sql. Rodar à mão, depois de voltar o site e antes de 20261228000000_memorias.sql.
-- ATENÇÃO: apaga as curtidas. Comentários, relatos, fotos e memórias continuam.
drop table public.likes;
drop function private.like_fits(uuid,uuid,uuid,uuid);
-- O limite antigo só volta se nenhum comentário passar dele.
do $$ begin
  if not exists (select 1 from public.memory_comments where char_length(btrim(text)) > 1000) then
    alter table public.memory_comments drop constraint memory_comments_text_check,
      add constraint memory_comments_text_check check (char_length(btrim(text)) between 1 and 1000);
  end if;
end $$;
