-- Avisos: o sininho dentro do app e a notificação no celular. Só acrescenta: nada do que já está guardado muda.
-- Rodar ANTES de publicar o site. Enquanto private.push_config.url estiver vazio, nada sai para celular nenhum.
-- Os textos moram aqui, num lugar só, para o sininho e o celular dizerem a mesma coisa.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- Dia e mês do aniversário, sem ano: a idade de ninguém fica guardada. Quem divide uma listinha com a pessoa vê.
alter table public.profiles add column birthday text check (birthday ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$');
grant insert (birthday), update (birthday) on public.profiles to authenticated;

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('vespera','ideia','memoria','comentario','convite','entrou','retro','aniversario','voltar')),
  listinha_id uuid references public.listinhas(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete cascade,
  target_id uuid,
  n integer not null default 1,
  title text not null, body text not null,
  go text not null default '',      -- aonde o toque leva: l/<listinha>[/i/<ideia> | /m/<memória> | /r/<ano>[-<mês>]]
  key text,                         -- impede repetir os avisos de data
  created_at timestamptz not null default now(),
  read_at timestamptz,
  due_at timestamptz not null default now(),
  sent_at timestamptz,              -- quando saiu para o celular, ou deixou de precisar sair
  unique (user_id, key)
);
create index notices_user on public.notices(user_id, created_at desc);
create index notices_due on public.notices(due_at) where sent_at is null;
create index notices_target on public.notices(target_id);
create index notices_listinha on public.notices(listinha_id);
create index notices_actor on public.notices(actor_id);
alter table public.notices enable row level security;
revoke all on public.notices from anon, authenticated;
grant select on public.notices to authenticated;
grant update (read_at) on public.notices to authenticated;
create policy ver on public.notices for select to authenticated using (user_id = (select auth.uid()));
create policy ler on public.notices for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- O que cada pessoa não quer receber no celular. Vazio: recebe tudo.
create table public.notice_prefs (
  user_id uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  off text[] not null default '{}' check (cardinality(off) <= 20)
);
alter table public.notice_prefs enable row level security;
revoke all on public.notice_prefs from anon, authenticated;
grant select, insert, update on public.notice_prefs to authenticated;
create policy meu on public.notice_prefs for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table private.push_devices (
  endpoint text primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  p256dh text not null, auth text not null,
  created_at timestamptz not null default now()
);
create index push_devices_user on private.push_devices(user_id);
create table private.presence (user_id uuid primary key references public.profiles(id) on delete cascade, seen_at timestamptz not null default now());
create table private.push_config (id boolean primary key default true check (id), url text, token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  publica text, privada text);
insert into private.push_config default values;
alter table private.push_devices enable row level security;
alter table private.presence enable row level security;
alter table private.push_config enable row level security;

-- ---------- criar um aviso ----------
create function private.hoje() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
-- Das 23h às 8h o celular fica quieto: o aviso aparece no sininho na hora e toca de manhã.
create function private.due(t timestamptz) returns timestamptz language sql stable set search_path = '' as $$
  select case when extract(hour from l) >= 23 then ((l::date + 1) + time '08:00') at time zone 'America/Sao_Paulo'
              when extract(hour from l) < 8 then (l::date + time '08:00') at time zone 'America/Sao_Paulo' else t end
  from (select t at time zone 'America/Sao_Paulo' as l) x $$;
-- Quem está na listinha e enxerga algo guardado em "made".
create function private.viewers(l uuid, made timestamptz, but uuid) returns table (id uuid) language sql stable security definer set search_path = '' as $$
  select b.user_id from public.memberships b join public.listinhas g on g.id = b.listinha_id
  where b.listinha_id = l and b.user_id is distinct from but and g.deleted_at is null and (b.history_from is null or made >= b.history_from) $$;
create function private.curto(t text) returns text language sql immutable set search_path = '' as $$
  select case when char_length(btrim(t)) > 60 then rtrim(left(btrim(t), 58)) || '…' else btrim(t) end $$;

-- Várias coisas seguidas da mesma pessoa viram um aviso só, enquanto ele não saiu nem foi lido.
create function private.join_or_add(p_user uuid, p_kind text, p_list uuid, p_actor uuid, p_target uuid, p_same_target boolean, p_wait interval,
  p_title text, p_body text, p_title_n text, p_body_n text, p_go text, p_go_n text) returns void language plpgsql security definer set search_path = '' as $$
declare x uuid;
begin
  select id into x from public.notices where user_id = p_user and kind = p_kind and listinha_id = p_list and actor_id = p_actor
    and sent_at is null and read_at is null and (not p_same_target or target_id = p_target) order by created_at desc limit 1 for update;
  if x is null then
    insert into public.notices (user_id, kind, listinha_id, actor_id, target_id, title, body, go, due_at)
      values (p_user, p_kind, p_list, p_actor, p_target, p_title, p_body, p_go, private.due(now() + p_wait));
  else
    update public.notices set n = n + 1, target_id = p_target, title = replace(p_title_n, '{n}', (n + 1)::text), body = p_body_n, go = p_go_n, created_at = now() where id = x;
  end if;
end $$;

create function private.tell() returns trigger language plpgsql security definer set search_path = '' as $$
declare who text; lname text; l uuid; made timestamptz; u uuid; t text; q text; total integer;
begin
  if tg_table_name = 'items' then
    if new.listinha_id is null or new.created_by is null then return null; end if;
    select name into who from public.profiles where id = new.created_by; select name into lname from public.listinhas where id = new.listinha_id;
    q := '“' || private.curto(new.title) || '”';
    for u in select id from private.viewers(new.listinha_id, new.created_at, new.created_by) loop
      perform private.join_or_add(u, 'ideia', new.listinha_id, new.created_by, new.id, false, interval '2 minutes',
        who || ' adicionou uma ideia', q || ', em ' || lname, who || ' adicionou {n} ideias', 'A última foi ' || q || ', em ' || lname,
        'l/' || new.listinha_id || '/i/' || new.id, 'l/' || new.listinha_id);
    end loop;
  elsif tg_table_name = 'memories' then
    if new.listinha_id is null or new.created_by is null then return null; end if;
    select name into who from public.profiles where id = new.created_by; select name into lname from public.listinhas where id = new.listinha_id;
    q := '“' || private.curto(new.title) || '”';
    for u in select id from private.viewers(new.listinha_id, new.created_at, new.created_by) loop
      perform private.join_or_add(u, 'memoria', new.listinha_id, new.created_by, new.id, false, interval '2 minutes',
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
create trigger tell after insert on public.items for each row execute function private.tell();
create trigger tell after insert on public.memories for each row execute function private.tell();
create trigger tell after insert on public.memory_comments for each row execute function private.tell();
create trigger tell after insert or update of revoked_at, closed_at on public.invites for each row execute function private.tell();
create trigger tell after insert on public.memberships for each row execute function private.tell();

-- O que foi apagado some do sininho, e quem saiu não guarda aviso da listinha.
create function private.untell() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'memberships' then delete from public.notices where listinha_id = old.listinha_id and (user_id = old.user_id or (kind = 'entrou' and target_id = old.user_id));
  else delete from public.notices where target_id = old.id; end if;
  return null;
end $$;
create trigger untell after delete on public.items for each row execute function private.untell();
create trigger untell after delete on public.memories for each row execute function private.untell();
create trigger untell after delete on public.memberships for each row execute function private.untell();

-- ---------- avisos de data: véspera, retrospectivas, aniversários e saudade ----------
-- Roda de hora em hora, das 10h às 20h. A chave impede repetir, então o que a manhã perdeu sai mais tarde.
create function private.dated(d date default private.hoje(), hora int default extract(hour from now() at time zone 'America/Sao_Paulo')::int) returns void language plpgsql security definer set search_path = '' as $$
declare meses text[] := array['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  md text[] := array[to_char(d, 'MM-DD')]; mes date;
begin
  insert into public.notices (user_id, kind, listinha_id, target_id, title, body, go, key)
    select v.id, 'vespera', i.listinha_id, i.id, 'É amanhã: ' || private.curto(i.title), g.name || coalesce('. Lugar: ' || private.curto(nullif(btrim(i.place_name), '')), ''),
      'l/' || i.listinha_id || '/i/' || i.id, 'vespera:' || i.id || ':' || i.planned_on
    from public.items i join public.listinhas g on g.id = i.listinha_id cross join lateral private.viewers(i.listinha_id, i.created_at, null) v
    where i.planned_on = d + 1 and not exists (select 1 from public.memories m where m.item_id = i.id)
  on conflict do nothing;

  -- Quem nasceu em 29/2 é lembrado no dia 28 quando o ano não tem 29.
  if to_char(d, 'MM-DD') = '02-28' and to_char(d + 1, 'MM-DD') = '03-01' then md := md || '02-29'::text; end if;
  insert into public.notices (user_id, kind, listinha_id, actor_id, target_id, title, body, go, key)
    select distinct on (o.user_id, p.id) o.user_id, 'aniversario', o.listinha_id, p.id, p.id, 'Hoje é aniversário de ' || p.name,
      'Manda um parabéns e já põe a comemoração na lista.', 'l/' || o.listinha_id, 'aniversario:' || p.id || ':' || d
    from public.profiles p join public.memberships a on a.user_id = p.id join public.listinhas g on g.id = a.listinha_id and g.deleted_at is null
      join public.memberships o on o.listinha_id = a.listinha_id and o.user_id <> p.id
    where p.birthday = any(md) order by o.user_id, p.id, (select count(*) from public.memberships c where c.listinha_id = o.listinha_id), o.listinha_id
  on conflict do nothing;
  insert into public.notices (user_id, kind, title, body, key)
    select p.id, 'aniversario', 'Feliz aniversário, ' || p.name || '!', 'Que este ano renda muita memória boa.', 'aniversario:' || p.id || ':' || d from public.profiles p where p.birthday = any(md)
  on conflict do nothing;

  -- As duas saem no último dia, às 18h, para caber o que foi guardado no dia. Em 31/12 a de dezembro sai de manhã, para não chegar junto com a do ano.
  if to_char(d, 'MM-DD') = '12-31' and hora >= 18 then
    insert into public.notices (user_id, kind, listinha_id, title, body, go, key)
      select user_id, 'retro', listinha_id, 'Sua retrospectiva de ' || extract(year from d)::int || ' chegou',
        case when total = 1 then 'Uma memória para rever. Vem assistir.' else total || ' memórias para rever. Vem assistir.' end,
        'l/' || listinha_id || '/r/' || extract(year from d)::int, 'retro:' || extract(year from d)::int
      from private.memories_between(date_trunc('year', d)::date, d + 1) on conflict do nothing;
  end if;
  if extract(day from d + 1) = 1 and (hora >= 18 or extract(month from d) = 12) then
    mes := date_trunc('month', d)::date;
    insert into public.notices (user_id, kind, listinha_id, title, body, go, key)
      select user_id, 'retro', listinha_id, 'Sua retrospectiva de ' || meses[extract(month from mes)::int] || ' chegou',
        case when total = 1 then 'Uma memória para rever. Vem assistir.' else total || ' memórias para rever. Vem assistir.' end,
        'l/' || listinha_id || '/r/' || to_char(mes, 'YYYY-MM'), 'retro:' || to_char(mes, 'YYYY-MM')
      from private.memories_between(mes, d + 1) on conflict do nothing;
  end if;

  -- Saudade: 3, 7, 14 e 30 dias sem abrir, e depois disso para. Não sai se a pessoa recebeu outro aviso nas últimas 24 horas.
  insert into public.notices (user_id, kind, listinha_id, title, body, go, key)
    select s.user_id, 'voltar', i.listinha_id,
      case when i.id is null then case s.fase when 3 then 'Sua listinha está pedindo ideia' when 7 then 'Uma semana sem abrir a Listinha' when 14 then 'A Listinha está com saudade' else 'Faz um mês, hein?' end
        else case s.fase when 3 then '“' || private.curto(i.title) || '” continua na lista' when 7 then 'Uma semana sem abrir a Listinha' when 14 then 'A Listinha está com saudade' else 'Faz um mês, hein?' end end,
      case when i.id is null then case s.fase when 3 then 'Qual foi a última coisa que deu vontade de fazer?' when 7 then 'Põe uma ideia lá, nem que seja um café.' when 14 then 'Bora anotar o próximo passeio antes que ele escape?' else 'Uma ideia só já é um bom recomeço.' end
        else case s.fase when 3 then 'Já dá para marcar o dia?' when 7 then '“' || private.curto(i.title) || '” está começando a achar que era só conversa.' when 14 then 'E “' || private.curto(i.title) || '” também. Quando sai?' else '“' || private.curto(i.title) || '” não vai se realizar sozinha. Bora?' end end,
      coalesce('l/' || i.listinha_id || '/i/' || i.id, ''), 'voltar:' || s.dia || ':' || s.fase
    from (select x.user_id, x.dia, (select max(f) from unnest(array[3,7,14,30]) f where f <= d - x.dia) fase
          from (select user_id, (seen_at at time zone 'America/Sao_Paulo')::date dia from private.presence) x where d - x.dia between 3 and 36) s
      left join lateral (select i.id, i.listinha_id, i.title from public.items i join public.memberships b on b.listinha_id = i.listinha_id and b.user_id = s.user_id
        join public.listinhas g on g.id = i.listinha_id and g.deleted_at is null
        where not i.is_list and (b.history_from is null or i.created_at >= b.history_from) and (i.planned_on is null or i.planned_on >= d)
          and not exists (select 1 from public.memories m where m.item_id = i.id) order by md5(i.id::text || d::text) limit 1) i on true
    where not exists (select 1 from public.notices n where n.user_id = s.user_id and n.due_at > now() - interval '24 hours')
  on conflict do nothing;
end $$;
-- Por pessoa: quantas memórias ela vê no período e a listinha com mais delas.
create function private.memories_between(de date, ate date) returns table (user_id uuid, listinha_id uuid, total bigint) language sql stable security definer set search_path = '' as $$
  select distinct on (user_id) user_id, listinha_id, n from (
    select b.user_id, m.listinha_id, count(*) n from public.memories m join public.listinhas g on g.id = m.listinha_id and g.deleted_at is null
      join public.memberships b on b.listinha_id = m.listinha_id and (b.history_from is null or m.created_at >= b.history_from)
    where m.date >= de and m.date < ate group by 1, 2) x order by user_id, n desc, listinha_id $$;

-- ---------- sair para o celular ----------
-- De minuto em minuto. Só chama a função de envio quando há mesmo o que mandar.
create function private.tick() returns void language plpgsql security definer set search_path = '' as $$
declare c private.push_config;
begin
  select * into c from private.push_config;
  update public.notices n set sent_at = now() where sent_at is null and due_at <= now() and (read_at is not null or c.url is null
    or due_at < now() - interval '12 hours'
    or not exists (select 1 from private.push_devices d where d.user_id = n.user_id)
    or exists (select 1 from public.notice_prefs p where p.user_id = n.user_id and n.kind = any(p.off)));
  if exists (select 1 from public.notices where sent_at is null and due_at <= now()) then
    perform net.http_post(url := c.url, body := '{}'::jsonb, headers := jsonb_build_object('content-type', 'application/json', 'x-avisos', c.token));
  end if;
end $$;
-- Só a função de envio chama, com a chave de serviço. Marca antes de mandar: na dúvida, um aviso falta em vez de chegar duas vezes.
create function public.claim_pushes(p_token text) returns table (title text, body text, go text, kind text, endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is distinct from (select c.token from private.push_config c) then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
  return query with pegos as (update public.notices n set sent_at = now() where n.id in
      (select x.id from public.notices x where x.sent_at is null and x.due_at <= now() and x.read_at is null order by x.due_at limit 200 for update skip locked) returning n.*)
    select p.title, p.body, p.go, p.kind, d.endpoint, d.p256dh, d.auth from pegos p join private.push_devices d on d.user_id = p.user_id
    where not exists (select 1 from public.notice_prefs f where f.user_id = p.user_id and p.kind = any(f.off));
end $$;
-- As chaves que assinam os envios. Nascem na função, na primeira chamada, e ficam aqui: ninguém precisa ver nem copiar a privada.
-- Gravadas, não mudam mais: trocar a chave desligaria os avisos em todos os celulares.
create function public.push_keys(p_token text, p_publica text default null, p_privada text default null) returns table (publica text, privada text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is distinct from (select c.token from private.push_config c) then raise exception 'SEM_PERMISSAO' using errcode = '42501'; end if;
  if p_publica is not null and p_privada is not null then update private.push_config c set publica = p_publica, privada = p_privada where c.publica is null; end if;
  return query select c.publica, c.privada from private.push_config c where c.publica is not null;
end $$;
create function public.forget_pushes(p_endpoints text[]) returns void language sql security definer set search_path = '' as $$
  delete from private.push_devices where endpoint = any(p_endpoints) $$;

-- Só endereços dos serviços de notificação do Google, da Apple, da Mozilla e da Microsoft: a função de envio não fala com mais ninguém.
create function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_profile();
begin
  if p_endpoint !~ '^https://(fcm\.googleapis\.com|web\.push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/[!-~]+$' or length(p_endpoint) > 1000
    or p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'APARELHO_INVALIDO'; end if;
  perform private.throttle('aparelho', 60, interval '1 day');
  insert into private.push_devices (endpoint, user_id, p256dh, auth) values (p_endpoint, me, p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = me, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  delete from private.push_devices where user_id = me and endpoint not in (select endpoint from private.push_devices where user_id = me order by created_at desc limit 10);
end $$;
create function public.drop_push(p_endpoint text) returns void language sql security definer set search_path = '' as $$
  delete from private.push_devices where endpoint = p_endpoint and user_id = auth.uid() $$;
-- O app avisa que foi aberto. É só a última data, sem histórico.
create function public.seen() returns void language sql security definer set search_path = '' as $$
  insert into private.presence (user_id) select id from public.profiles where id = auth.uid() on conflict (user_id) do update set seen_at = now() $$;

create function private.sweep() returns void language sql security definer set search_path = '' as $$
  delete from public.notices where created_at < now() - interval '90 days';
  delete from cron.job_run_details where end_time < now() - interval '3 days' and jobid in (select jobid from cron.job where jobname like 'listinha-%') $$;

revoke execute on function private.hoje(), private.due(timestamptz), private.viewers(uuid,timestamptz,uuid), private.curto(text),
  private.join_or_add(uuid,text,uuid,uuid,uuid,boolean,interval,text,text,text,text,text,text), private.tell(), private.untell(), private.dated(date,int),
  private.memories_between(date,date), private.tick(), private.sweep(),
  public.claim_pushes(text), public.push_keys(text,text,text), public.forget_pushes(text[]), public.save_push(text,text,text), public.drop_push(text), public.seen() from public, anon, authenticated;
grant execute on function public.save_push(text,text,text), public.drop_push(text), public.seen() to authenticated;
grant execute on function public.claim_pushes(text), public.push_keys(text,text,text), public.forget_pushes(text[]) to service_role;

-- Horários em UTC: 13h às 23h é das 10h às 20h em Brasília.
select cron.schedule('listinha-avisos', '* * * * *', 'select private.tick()');
select cron.schedule('listinha-datas', '0 13-23 * * *', 'select private.dated()');
select cron.schedule('listinha-limpeza', '30 7 * * *', 'select private.sweep()');

-- O sininho ao vivo. O aviso de exclusão leva só o id.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then alter publication supabase_realtime add table public.notices; end if;
end $$;
