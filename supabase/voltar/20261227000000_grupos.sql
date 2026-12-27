-- Desfaz 20261227000000_grupos.sql. Rodar à mão, com backup conferido.
-- ATENÇÃO: apaga contas de perfil, listinhas, convites e tudo o que foi criado dentro delas.
-- As linhas antigas, sem listinha, não são tocadas.
delete from public.memories where listinha_id is not null;
delete from public.items where listinha_id is not null;
delete from public.categories where listinha_id is not null;
do $$ declare p record; begin
  for p in select schemaname, tablename, policyname from pg_policies
    where (schemaname = 'public' and tablename in ('categories','items','memories','media','settings'))
       or (schemaname = 'storage' and policyname in ('listinha ver foto','listinha enviar foto','listinha apagar foto')) loop
    execute format('drop policy %I on %I.%I', p.policyname, p.schemaname, p.tablename);
  end loop;
end $$;
drop trigger stamp on public.categories; drop trigger stamp on public.items; drop trigger stamp on public.memories; drop trigger stamp on public.media;
alter table public.memories drop constraint memories_category_id_fkey, drop constraint memories_item_id_fkey;
alter table public.items drop constraint items_category_id_fkey;
drop function public.create_listinha(text,text,text), public.delete_listinha(uuid), public.restore_listinha(uuid), public.set_role(uuid,uuid,text),
  public.remove_member(uuid,uuid), public.leave_listinha(uuid), public.create_invite_link(uuid,boolean), public.find_profile(text),
  public.invite_by_username(uuid,text,boolean), public.revoke_invite(uuid), public.preview_invite(text), public.my_invites(),
  public.accept_invite_link(text), public.answer_invite(uuid,boolean);
drop schema private cascade;
alter table public.memories drop column listinha_id, drop column cover, drop column created_by, drop column updated_at, drop column updated_by;
alter table public.items drop column listinha_id, drop column suggested_ids, drop column created_by, drop column updated_at, drop column updated_by;
alter table public.categories drop column listinha_id, drop column created_by;
alter table public.media drop column created_by;
drop index public.items_category, public.memories_item, public.memories_category, public.media_memory, public.media_path, public.media_thumb;
drop table public.invites, public.memberships, public.listinhas, public.profiles;
alter table public.items add constraint items_category_id_fkey foreign key (category_id) references public.categories(id) on delete set null;
alter table public.memories add constraint memories_category_id_fkey foreign key (category_id) references public.categories(id) on delete set null,
  add constraint memories_item_id_fkey foreign key (item_id) references public.items(id) on delete set null;
grant select, insert, update, delete on public.categories, public.items, public.memories, public.media, public.settings to authenticated;
-- Só a conta do casal volta a ter acesso (a regra original liberava qualquer conta).
do $$ declare t text; casal text := $c$ (auth.jwt()->>'email') = 'casal@listinha.app' $c$; begin
  foreach t in array array['categories','items','memories','media','settings'] loop
    execute format('create policy casal on public.%I for all to authenticated using (%s) with check (%s)', t, casal, casal);
  end loop;
  execute format('create policy "casal le" on storage.objects for select to authenticated using (bucket_id = ''media'' and %s)', casal);
  execute format('create policy "casal envia" on storage.objects for insert to authenticated with check (bucket_id = ''media'' and %s)', casal);
  execute format('create policy "casal apaga" on storage.objects for delete to authenticated using (bucket_id = ''media'' and %s)', casal);
end $$;
update storage.buckets set file_size_limit = 52428800, allowed_mime_types = array['image/*','video/*'] where id = 'media';
