-- Desfaz 20270102000000_excluir_de_vez.sql. Rodar à mão, depois de voltar o site.
-- ATENÇÃO: não traz de volta nenhuma listinha excluída para sempre. Foto que ainda esperava ser apagada fica guardada sem dono.
drop policy "listinha ver lixo" on storage.objects;
drop policy "listinha apagar lixo" on storage.objects;
drop function public.my_trash(), public.delete_listinha_forever(uuid), private.is_my_trash(text,text);
drop table private.trash, public.goodbyes;
create or replace function public.delete_listinha(p_listinha uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.need_admin(p_listinha);
  update public.listinhas set deleted_at = now() where id = p_listinha;
end $$;
