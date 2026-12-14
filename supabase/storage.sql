-- ============================================================================
-- CronosLive — Supabase Storage (substitui o Cloudflare R2 + Worker)
-- Execute UMA vez no SQL Editor do Supabase.
--
-- Cria o bucket público "cronos-media" e as policies de storage.objects:
--   leitura: pública (necessária para as fotos aparecerem nas timelines
--            compartilhadas — os caminhos têm UUID aleatório e não são
--            enumeráveis; o PIN protege a página, não o arquivo com link)
--   gravação/edição/exclusão: apenas usuário autenticado, e somente dentro
--            da própria pasta (primeiro segmento do caminho = auth.uid())
-- Os uploads do app usam o caminho: {user_id}/{timelineId}/{uuid}.{ext}
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('cronos-media', 'cronos-media', true)
on conflict (id) do update set public = true;

drop policy if exists "CronosLive leitura publica" on storage.objects;
create policy "CronosLive leitura publica"
  on storage.objects for select
  using (bucket_id = 'cronos-media');

drop policy if exists "CronosLive upload do dono" on storage.objects;
create policy "CronosLive upload do dono"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'cronos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "CronosLive edicao do dono" on storage.objects;
create policy "CronosLive edicao do dono"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'cronos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'cronos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "CronosLive apagar do dono" on storage.objects;
create policy "CronosLive apagar do dono"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'cronos-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );