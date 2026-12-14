-- ============================================================================
-- CronosLive — Correções de segurança e compatibilidade sobre o schema.sql
-- Execute este script UMA vez, no SQL Editor do Supabase, após o schema.sql.
-- Ele é idempotente (pode ser reexecutado).
--
-- O que corrige:
--  1. pin_code NÃO pode ser lido pelo anon key (senão a RPC verify_timeline_pin
--     é inútil: o visitante leria o PIN direto da tabela). Revoga a coluna do
--     anon e passa a gravar o PIN com hash (pgcrypto) via trigger.
--  2. Visitantes NÃO lêem momentos de cápsula do tempo (unlock_date futura)
--     nem de timelines inativas — a policy antiga `using (true)` expunha
--     título, descrição, URLs de mídia e áudio de qualquer entry.
--  3. Colunas que o app já usa mas o schema não tinha: technical_note
--     (Observação Técnica do modo Evolução) e music_title/music_artist.
--  4. Grants explícitos (tabelas criadas pelo SQL Editor nem sempre recebem
--     grants para anon/authenticated) e updated_at automático.
-- ============================================================================

create extension if not exists pgcrypto;

-- 3. Colunas faltantes -------------------------------------------------------
alter table public.entries add column if not exists technical_note text;
alter table public.entries add column if not exists music_title text;
alter table public.entries add column if not exists music_artist text;

-- 1a. PIN com hash: trigger grava crypt() em todo insert/update --------------
create or replace function public.hash_timeline_pin()
returns trigger
language plpgsql
as $$
begin
  if new.pin_code is not null and new.pin_code <> '' and new.pin_code not like '$2%' then
    new.pin_code := crypt(new.pin_code, gen_salt('bf'));
  end if;
  return new;
end;
$$;

drop trigger if exists trg_hash_timeline_pin on public.timelines;
create trigger trg_hash_timeline_pin
  before insert or update of pin_code on public.timelines
  for each row execute function public.hash_timeline_pin();

-- 1b. RPC aceita PIN hasheado (novo) e texto puro (legado, pré-migração) -----
create or replace function public.verify_timeline_pin(p_slug text, p_pin text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_real_pin text;
begin
  select pin_code into v_real_pin
    from public.timelines
   where slug = p_slug and is_active = true;

  if v_real_pin is null or v_real_pin = '' then
    return true; -- sem PIN: acesso liberado pelo link
  end if;

  if v_real_pin like '$2%' then
    return crypt(coalesce(p_pin, ''), v_real_pin) = v_real_pin;
  end if;

  return v_real_pin = p_pin;
end;
$$;

revoke all on function public.verify_timeline_pin(text, text) from public;
grant execute on function public.verify_timeline_pin(text, text) to anon, authenticated;

-- 4a. Grants + trava da coluna pin_code para visitantes (anon) ---------------
grant select on public.timelines to anon;
grant select, insert, update, delete on public.timelines to authenticated;
revoke select (pin_code) on public.timelines from anon;

grant select on public.entries to anon;
grant select, insert, update, delete on public.entries to authenticated;

grant select, insert, delete on public.guestbook_notes to anon;
grant select, insert, delete on public.guestbook_notes to authenticated;

-- 4b. updated_at automático ---------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := timezone('utc'::text, now());
  return new;
end;
$$;

drop trigger if exists trg_timelines_updated_at on public.timelines;
create trigger trg_timelines_updated_at
  before update on public.timelines
  for each row execute function public.set_updated_at();

-- 2a. Policies do dono com USING + WITH CHECK explícitos ---------------------
drop policy if exists "Donos gerenciam suas timelines" on public.timelines;
create policy "Donos gerenciam suas timelines" on public.timelines
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Donos gerenciam momentos" on public.entries;
create policy "Donos gerenciam momentos" on public.entries
  for all
  using (
    exists (
      select 1 from public.timelines t
      where t.id = entries.timeline_id and t.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.timelines t
      where t.id = entries.timeline_id and t.user_id = auth.uid()
    )
  );

-- 2b. Visitante só lê timeline ATIVA (pin_code inacessível fica na RPC) ------
drop policy if exists "Leitura pública por link ativo" on public.timelines;
create policy "Leitura pública por link ativo" on public.timelines
  for select
  using (is_active = true);

-- 2c. Visitante NÃO lê cápsula trancada nem timeline inativa -----------------
drop policy if exists "Visitantes visualizam momentos" on public.entries;
create policy "Visitantes visualizam momentos" on public.entries
  for select
  using (
    exists (
      select 1 from public.timelines t
      where t.id = entries.timeline_id
        and t.is_active = true
        and (entries.unlock_date is null or entries.unlock_date <= current_date)
    )
  );

drop policy if exists "Visitantes lêem recados" on public.guestbook_notes;
create policy "Visitantes lêem recados" on public.guestbook_notes
  for select
  using (
    exists (
      select 1
        from public.entries e
        join public.timelines t on t.id = e.timeline_id
       where e.id = guestbook_notes.entry_id
         and t.is_active = true
         and (e.unlock_date is null or e.unlock_date <= current_date)
    )
  );

-- NOTA: hearts_count foi mantido no schema, mas o produto não usa contador
-- público de corações (decisão de design: carinho privado, sem métricas).
-- Nenhuma policy concede UPDATE de entries a visitantes, então o contador
-- permanece apenas como registro interno do dono, se um dia for usado.