-- Desfaz 20261230000000_links.sql. Rodar à mão, antes de 20261229000000_curtidas.sql.
-- Desliga todos os links de memória. As memórias e as fotos continuam. Antes, esvaziar e apagar o bucket "links" pelo painel.
drop function public.open_memory_link(text);
drop policy "link enviar capa" on storage.objects;
drop policy "link ver capa" on storage.objects;
drop policy "link apagar capa" on storage.objects;
drop table public.memory_links;
drop function private.photos_fit(uuid,uuid[]);
drop function private.is_my_link_cover(text);
