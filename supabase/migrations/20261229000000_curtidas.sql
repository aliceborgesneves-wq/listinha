-- Curtidas em fotos e comentários. Só acrescenta: nada do que já está guardado é apagado ou reescrito.
-- Alvo: uma foto, um comentário, um relato antigo ou, com os três vazios, o texto que já vinha na memória.
create table public.likes (
  id uuid primary key default gen_random_uuid(),
  memory_id uuid not null references public.memories(id) on delete cascade,
  media_id uuid references public.media(id) on delete cascade,
  comment_id uuid references public.memory_comments(id) on delete cascade,
  note_id uuid references public.memory_notes(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint likes_um_alvo check (num_nonnulls(media_id, comment_id, note_id) <= 1),
  constraint likes_uma_por_pessoa unique nulls not distinct (memory_id, user_id, media_id, comment_id, note_id)
);
create index likes_media on public.likes(media_id);
create index likes_comment on public.likes(comment_id);
create index likes_note on public.likes(note_id);
create index likes_user on public.likes(user_id);
comment on table public.likes is 'Quem vê a memória vê quem curtiu. Cada um só põe e tira a própria curtida.';

-- O alvo tem que ser da mesma memória, para a curtida não apontar para algo que a pessoa não vê.
create function private.like_fits(mem uuid, foto uuid, com uuid, nota uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select (foto is null or exists (select 1 from public.media where id = foto and memory_id = mem))
    and (com is null or exists (select 1 from public.memory_comments where id = com and memory_id = mem))
    and (nota is null or exists (select 1 from public.memory_notes where id = nota and memory_id = mem)) $$;
revoke execute on function private.like_fits(uuid,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function private.like_fits(uuid,uuid,uuid,uuid) to authenticated;

alter table public.likes enable row level security;
revoke all on public.likes from anon, authenticated;
grant select, delete, insert (memory_id, media_id, comment_id, note_id) on public.likes to authenticated;
create policy ver on public.likes for select to authenticated using (private.can_see_memory(memory_id));
create policy curtir on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_see_memory(memory_id) and private.like_fits(memory_id, media_id, comment_id, note_id));
create policy descurtir on public.likes for delete to authenticated using (user_id = (select auth.uid()) and private.can_see_memory(memory_id));

-- O comentário agora também é o lugar de contar como foi: cabe o mesmo tanto que cabia no relato.
alter table public.memory_comments drop constraint memory_comments_text_check,
  add constraint memory_comments_text_check check (char_length(btrim(text)) between 1 and 10000);

-- Ao vivo. O aviso de exclusão leva só o id da linha, que não diz de quem era.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.likes;
  end if;
end $$;
