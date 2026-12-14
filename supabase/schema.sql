-- Habilitar extensão para UUIDs
create extension if not exists "uuid-ossp";

-- 1. TABELA DE TIMELINES (Microsites)
create table public.timelines (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  slug text unique not null, -- ex: 'diario-do-theo' ou 'clinica-mariana-92a'
  title text not null,
  subtitle text,
  mode text not null check (mode in ('memories', 'childhood', 'evolution')),
  cover_url text,

  -- Campos específicos para Modo Infância
  child_name text,
  child_birth_date date,

  -- Segurança e Privacidade
  pin_code text, -- Opcional (ex: '1234'). Null = acesso direto pelo link
  is_active boolean default true,

  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. TABELA DE MOMENTOS / ENTRADAS (Entries)
create table public.entries (
  id uuid default uuid_generate_v4() primary key,
  timeline_id uuid references public.timelines(id) on delete cascade not null,

  title text not null,
  description text,
  event_date date not null,
  location_or_stage text, -- Local (viagem/memória) ou Etapa (ex: 'Mês 03 - Alinhamento')

  -- Mídia (Array de URLs públicas do Supabase Storage; até 4 fotos ou Antes/Depois)
  media_urls jsonb default '[]'::jsonb not null,
  is_before_after boolean default false, -- Ativa slider Antes/Depois (usa índice 0 e 1 de media_urls)
  audio_url text, -- URL pública da nota de voz (.webm / .mp3) no Supabase Storage
  music_link text, -- Link opcional Spotify/YouTube (Modo Memórias)

  -- Campos específicos para Infância & Cápsula do Tempo
  milestone_tag text, -- ex: 'Primeiros Passos', 'Primeira Palavra'
  unlock_date date, -- Se preenchido com data futura, ativa modo Cápsula do Tempo

  hearts_count integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. TABELA DE RECADOS PRIVADOS (Livro de Visitas)
create table public.guestbook_notes (
  id uuid default uuid_generate_v4() primary key,
  entry_id uuid references public.entries(id) on delete cascade not null,
  author_name text not null, -- ex: 'Vovó Helena'
  message text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ÍNDICES PARA PERFORMANCE
create index idx_timelines_slug on public.timelines(slug);
create index idx_timelines_user on public.timelines(user_id);
create index idx_entries_timeline_date on public.entries(timeline_id, event_date desc);

-- SEGURANÇA (ROW LEVEL SECURITY - RLS)
alter table public.timelines enable row level security;
alter table public.entries enable row level security;
alter table public.guestbook_notes enable row level security;

-- Políticas para Timelines: Dono faz tudo; Visitantes lêem via slug
create policy "Donos gerenciam suas timelines" on public.timelines
  for all using (auth.uid() = user_id);

create policy "Leitura pública por link ativo" on public.timelines
  for select using (is_active = true);

-- Políticas para Entries: Dono gerencia; Visitantes lêem
create policy "Donos gerenciam momentos" on public.entries
  for all using (
    exists (
      select 1 from public.timelines
      where timelines.id = entries.timeline_id and timelines.user_id = auth.uid()
    )
  );

create policy "Visitantes visualizam momentos" on public.entries
  for select using (true);

-- Políticas para Recados: Qualquer visitante com o link pode ler e postar recado; Dono pode apagar
create policy "Visitantes lêem recados" on public.guestbook_notes
  for select using (true);

create policy "Visitantes enviam recados" on public.guestbook_notes
  for insert with check (char_length(message) <= 500);

create policy "Donos apagam recados" on public.guestbook_notes
  for delete using (
    exists (
      select 1 from public.entries
      join public.timelines on timelines.id = entries.timeline_id
      where entries.id = guestbook_notes.entry_id and timelines.user_id = auth.uid()
    )
  );

-- FUNÇÃO RPC PARA VALIDAR PIN DE FORMA SEGURA
create or replace function public.verify_timeline_pin(p_slug text, p_pin text)
returns boolean
language plpgsql
security definer
as $$
declare
  v_real_pin text;
begin
  select pin_code into v_real_pin from public.timelines where slug = p_slug and is_active = true;
  if v_real_pin is null or v_real_pin = '' then
    return true;
  end if;
  return v_real_pin = p_pin;
end;
$$;