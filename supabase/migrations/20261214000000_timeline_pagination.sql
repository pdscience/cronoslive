-- CronosLive — Paginação por ano no Supabase
-- Como aplicar:
--   Opção A (SQL Editor): cole este arquivo e Run.
--   Opção B (CLI): com o projeto linkado (supabase link), este arquivo em
--     supabase/migrations/ é aplicado com `supabase db push` / `migration up`.
--
-- O índice principal já existe desde o schema.sql:
--   idx_entries_timeline_date (timeline_id, event_date desc)
-- Ele atende a busca por intervalo de um ano (event_date >= '2026-01-01'
-- AND event_date < '2027-01-01') que o front-end passa a usar para carregar
-- um ano de cada vez. Este script adiciona apenas a RPC de contagem por ano.

create index if not exists idx_entries_timeline_date
  on public.entries (timeline_id, event_date desc);

create or replace function public.get_timeline_years(p_timeline_id uuid)
returns table (timeline_year int, moments_count bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select extract(year from e.event_date)::int as timeline_year,
         count(*)::bigint as moments_count
    from public.entries e
   where e.timeline_id = p_timeline_id
   group by 1
   order by 1;
$$;

revoke all on function public.get_timeline_years(uuid) from public;
grant execute on function public.get_timeline_years(uuid) to anon, authenticated;

comment on function public.get_timeline_years(uuid) is
  'Anos com momentos de uma timeline e contagem por ano. SECURITY INVOKER: respeita o RLS (visitante não conta cápsulas futuras nem timelines inativas; dono vê tudo da sua).';