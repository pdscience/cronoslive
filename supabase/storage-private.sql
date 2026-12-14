-- ============================================================================
-- CronosLive — Privacidade da mídia: bucket PRIVADO + URLs assinadas (1h)
-- Execute UMA vez no SQL Editor do Supabase, DEPOIS do storage.sql.
--   Antes: bucket público — qualquer URL de foto era permanente e pública.
--   Agora: bucket privado; o banco guarda o CAMINHO do arquivo e o app
--          gera URL assinada temporária (1h) ao carregar a timeline.
-- A policy de leitura para anon existe apenas para o visitante (com o link
-- da timeline, já validado por PIN quando há) conseguir gerar a URL assinada
-- dos caminhos UUID daquela timeline. URLs vazadas expiram em 1 hora.
-- ============================================================================

update storage.buckets
   set public = false
 where id = 'cronos-media';

drop policy if exists "CronosLive leitura publica" on storage.objects;
drop policy if exists "CronosLive leitura assinada" on storage.objects;

create policy "CronosLive leitura assinada"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'cronos-media');

-- As policies de escrita do dono (auth.uid() na pasta) permanecem as de
-- storage.sql: upload, edição e exclusão só autenticado, só na própria pasta.