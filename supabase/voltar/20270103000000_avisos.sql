-- Desfaz 20270103000000_avisos.sql. Rodar à mão, depois de voltar o site.
-- Apaga os avisos, as escolhas de cada um, os celulares ligados e os aniversários. Ideias, memórias e comentários não mudam.
-- pg_net e pg_cron continuam instalados: outra parte do projeto pode estar usando.
select cron.unschedule(jobname) from cron.job where jobname in ('listinha-avisos','listinha-datas','listinha-limpeza');
drop trigger tell on public.items; drop trigger tell on public.memories; drop trigger tell on public.memory_comments;
drop trigger tell on public.invites; drop trigger tell on public.memberships;
drop trigger untell on public.items; drop trigger untell on public.memories; drop trigger untell on public.memberships;
drop function public.claim_pushes(text), public.push_keys(text,text,text), public.forget_pushes(text[]), public.save_push(text,text,text), public.drop_push(text), public.seen(),
  private.tell(), private.untell(), private.dated(date,int), private.memories_between(date,date), private.tick(), private.sweep(),
  private.join_or_add(uuid,text,uuid,uuid,uuid,boolean,interval,text,text,text,text,text,text), private.viewers(uuid,timestamptz,uuid), private.due(timestamptz), private.curto(text), private.hoje();
drop table public.notices, public.notice_prefs, private.push_devices, private.presence, private.push_config;
alter table public.profiles drop column birthday;
