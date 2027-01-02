-- Avisos conferidos: o app pergunta se o celular ainda está ligado e pode pedir um aviso de teste. Só acrescenta.
-- Rodar ANTES de publicar o site.
alter table public.notices drop constraint notices_kind_check;
alter table public.notices add constraint notices_kind_check check (kind in ('vespera','ideia','memoria','comentario','convite','entrou','retro','aniversario','voltar','teste'));

-- O banco esquece o celular quando o serviço de notificação recusa o endereço (forget_pushes). O app pergunta aqui e, se foi
-- esquecido, faz uma inscrição nova em vez de guardar de novo a que morreu.
create function public.push_ok(p_endpoint text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.push_devices where endpoint = p_endpoint and user_id = auth.uid()) $$;

-- Aviso de teste, só para os celulares de quem pediu. Sai na hora, também de noite, e não aparece no sininho.
-- Falso: não há celular ligado ou o envio está desligado.
create function public.test_push() returns boolean language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_profile();
begin
  if not exists (select 1 from private.push_devices where user_id = me) or not exists (select 1 from private.push_config where url is not null) then return false; end if;
  perform private.throttle('aviso de teste', 20, interval '1 day');
  delete from public.notices where user_id = me and kind = 'teste';
  insert into public.notices (user_id, kind, title, body) values (me, 'teste', 'Os avisos estão chegando', 'É assim que a Listinha vai aparecer no seu celular.');
  perform private.tick();
  return true;
end $$;
revoke execute on function public.push_ok(text), public.test_push() from public, anon, authenticated;
grant execute on function public.push_ok(text), public.test_push() to authenticated;
