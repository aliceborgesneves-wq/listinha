-- Avisos na hora, em todos os celulares. Pode rodar antes do site: o app antigo continua funcionando.
-- Antes, abrir o sininho cancelava a notificação. Com a espera de 2 minutos e o silêncio da noite, quem vivia com o app aberto nunca recebia nenhuma.
-- Agora todo aviso sai para o celular em até um minuto, lido ou não.
set local lock_timeout = '5s';

-- Ligado, o celular fica quieto das 23h às 8h e toca de manhã, menos o que já foi lido. Desligado, chega na hora e quem cuida do som é o modo Sono do celular.
alter table private.push_config add column quieto boolean not null default false;
create or replace function private.due(t timestamptz) returns timestamptz language sql stable set search_path = '' as $$
  select case when not (select quieto from private.push_config) then t
              when extract(hour from l) >= 23 then ((l::date + 1) + time '08:00') at time zone 'America/Sao_Paulo'
              when extract(hour from l) < 8 then (l::date + time '08:00') at time zone 'America/Sao_Paulo' else t end
  from (select t at time zone 'America/Sao_Paulo' as l) x $$;

-- Igual à de antes, sem os 2 minutos de espera. Ideias e memórias do mesmo minuto ainda viram um aviso só.
create or replace function private.tell() returns trigger language plpgsql security definer set search_path = '' as $$
declare who text; lname text; l uuid; made timestamptz; u uuid; t text; q text; total integer;
begin
  if tg_table_name = 'items' then
    if new.listinha_id is null or new.created_by is null then return null; end if;
    select name into who from public.profiles where id = new.created_by; select name into lname from public.listinhas where id = new.listinha_id;
    q := '“' || private.curto(new.title) || '”';
    for u in select id from private.viewers(new.listinha_id, new.created_at, new.created_by) loop
      perform private.join_or_add(u, 'ideia', new.listinha_id, new.created_by, new.id, false, interval '0',
        who || ' adicionou uma ideia', q || ', em ' || lname, who || ' adicionou {n} ideias', 'A última foi ' || q || ', em ' || lname,
        'l/' || new.listinha_id || '/i/' || new.id, 'l/' || new.listinha_id);
    end loop;
  elsif tg_table_name = 'memories' then
    if new.listinha_id is null or new.created_by is null then return null; end if;
    select name into who from public.profiles where id = new.created_by; select name into lname from public.listinhas where id = new.listinha_id;
    q := '“' || private.curto(new.title) || '”';
    for u in select id from private.viewers(new.listinha_id, new.created_at, new.created_by) loop
      perform private.join_or_add(u, 'memoria', new.listinha_id, new.created_by, new.id, false, interval '0',
        who || ' guardou uma memória', q || ', em ' || lname || '. Vem ver.', who || ' guardou {n} memórias', 'A última foi ' || q || ', em ' || lname,
        'l/' || new.listinha_id || '/m/' || new.id, 'l/' || new.listinha_id || '/m');
    end loop;
  elsif tg_table_name = 'memory_comments' then
    -- Comentário trazido por uma cópia tem written_at e já vai contado no aviso da memória.
    if new.created_by is null or new.written_at is not null then return null; end if;
    select m.listinha_id, m.created_at, m.title into l, made, t from public.memories m where m.id = new.memory_id;
    if l is null then return null; end if;
    select name into who from public.profiles where id = new.created_by; select name into lname from public.listinhas where id = l;
    q := '“' || private.curto(t) || '”';
    for u in select id from private.viewers(l, made, new.created_by) loop
      perform private.join_or_add(u, 'comentario', l, new.created_by, new.memory_id, true, interval '0',
        who || ' comentou em ' || q, 'Em ' || lname || '. Toque para ler.', who || ' deixou {n} comentários em ' || q, 'Em ' || lname || '. Toque para ler.',
        'l/' || l || '/m/' || new.memory_id, 'l/' || l || '/m/' || new.memory_id);
    end loop;
  elsif tg_table_name = 'invites' then
    if new.invited_user is null then return null; end if;
    if tg_op = 'UPDATE' then
      if new.revoked_at is not null or new.closed_at is not null then delete from public.notices where kind = 'convite' and target_id = new.id; end if;
      return null;
    end if;
    select name into who from public.profiles where id = new.created_by; select name into lname from public.listinhas where id = new.listinha_id;
    insert into public.notices (user_id, kind, actor_id, target_id, title, body, due_at)
      values (new.invited_user, 'convite', new.created_by, new.id, coalesce(who, 'Alguém') || ' convidou você', 'Para a listinha “' || lname || '”. Toque para responder.', private.due(now()));
  elsif tg_table_name = 'memberships' then
    select name into who from public.profiles where id = new.user_id; select name into lname from public.listinhas where id = new.listinha_id;
    select count(*) into total from public.memberships where listinha_id = new.listinha_id;
    insert into public.notices (user_id, kind, listinha_id, actor_id, target_id, title, body, go, due_at)
      select id, 'entrou', new.listinha_id, new.user_id, new.user_id, who || ' entrou em ' || lname, 'Agora são ' || total || ' pessoas na listinha.', 'l/' || new.listinha_id, private.due(now())
      from private.viewers(new.listinha_id, now(), new.user_id);
  end if;
  return null;
exception when others then
  -- Um aviso que falha nunca impede de guardar a ideia, a memória ou o comentário.
  raise warning 'aviso: %', sqlerrm; return null;
end $$;

create or replace function private.tick() returns void language plpgsql security definer set search_path = '' as $$
declare c private.push_config;
begin
  select * into c from private.push_config;
  update public.notices n set sent_at = now() where sent_at is null and due_at <= now() and (c.url is null or (read_at is not null and due_at > created_at + interval '5 minutes')
    or due_at < now() - interval '12 hours'
    or not exists (select 1 from private.push_devices d where d.user_id = n.user_id)
    or exists (select 1 from public.notice_prefs p where p.user_id = n.user_id and n.kind = any(p.off)));
  if exists (select 1 from public.notices where sent_at is null and due_at <= now()) then
    perform net.http_post(url := c.url, body := '{}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'x-avisos', c.token));
  end if;
end $$;

create or replace function public.claim_pushes(p_token text) returns table (title text, body text, go text, kind text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is distinct from (select c.token from private.push_config c) then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
  return query with pegos as (update public.notices n set sent_at = now() where n.id in
      (select x.id from public.notices x where x.sent_at is null and x.due_at <= now() order by x.due_at limit 200 for update skip locked) returning n.*)
    select p.title, p.body, p.go, p.kind, d.endpoint, d.p256dh, d.auth from pegos p join private.push_devices d on d.user_id = p.user_id
    where not exists (select 1 from public.notice_prefs f where f.user_id = p.user_id and p.kind = any(f.off));
end $$;

create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_profile();
begin
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[!-~]+$' or length(p_endpoint) > 1000
    or p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'APARELHO_INVALIDO'; end if;
  -- Cada abertura do app confere o aparelho. O que já está guardado igual não conta no limite.
  if not exists (select 1 from private.push_devices where endpoint = p_endpoint and user_id = me and p256dh = p_p256dh and auth = p_auth) then
    perform private.throttle('aparelho', 60, interval '1 day');
  end if;
  insert into private.push_devices (endpoint, user_id, p256dh, auth) values (p_endpoint, me, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from private.push_devices where user_id = me and endpoint not in (select endpoint from private.push_devices where user_id = me order by created_at desc limit 10);
end $$;

-- O botão "Mandar um aviso de teste": só para quem tocou, nos aparelhos que essa pessoa ligou.
alter table public.notices drop constraint notices_kind_check;
alter table public.notices add constraint notices_kind_check check (kind in ('vespera','ideia','memoria','comentario','convite','entrou','retro','aniversario','voltar','teste'));
create function public.test_push() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_profile();
begin
  if not exists (select 1 from private.push_devices where user_id = me) then raise exception 'SEM_APARELHO'; end if;
  perform private.throttle('teste', 20, interval '1 hour');
  delete from public.notices where user_id = me and kind = 'teste';
  insert into public.notices (user_id, kind, title, body) values (me, 'teste', 'Deu certo!', 'Os avisos da Listinha chegam assim neste celular.');
  perform private.tick();
end $$;
revoke execute on function public.test_push() from public, anon, authenticated;
grant execute on function public.test_push() to authenticated;

-- Quem abriu o app muitas vezes ficou barrado até o dia virar.
delete from private.usage where action = 'aparelho';
