-- CronosLive — Gerenciamento de link: expiração opcional da timeline.
-- Execute UMA vez no SQL Editor do Supabase.
-- (is_active já existe no schema e passa a ser usado como "link ativo".)
alter table public.timelines
  add column if not exists link_expires_at date;

comment on column public.timelines.link_expires_at is
  'Se preenchido e no passado, o link compartilhado exibe "indisponível" (o dono continua acessando).';