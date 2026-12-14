import { createClient } from '@supabase/supabase-js'
import imageCompression from 'browser-image-compression'
import exifr from 'exifr'
import { DEFAULT_COVERS } from '../data/demo.js'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.trim()
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
const MEDIA_BUCKET = import.meta.env.VITE_MEDIA_BUCKET?.trim() || 'cronos-media'

/** O app continua 100% funcional em modo demo/local quando o .env não existe. */
export const isCloudConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
export const supabase = isCloudConfigured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null

export async function getSession() {
  if (!supabase) return null
  const { data } = await supabase.auth.getSession()
  return data?.session || null
}

export function slugifyTitle(title) {
  const base = (title || 'timeline')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44) || 'timeline'
  const suffix = Math.random().toString(36).slice(2, 6)
  return `${base}-${suffix}`
}

/**
 * Lê a data original da foto (EXIF) e comprime para WebP leve (~250-350KB).
 * Se a compressão falhar, devolve o arquivo original.
 */
export async function preparePhotoForUpload(file) {
  let takenDate = null
  try {
    const exifData = await exifr.parse(file, ['DateTimeOriginal'])
    if (exifData?.DateTimeOriginal) {
      const d = new Date(exifData.DateTimeOriginal)
      if (!Number.isNaN(d.getTime())) {
        const pad = (n) => String(n).padStart(2, '0')
        takenDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
      }
    }
  } catch {
    // Sem EXIF (print, imagem editada) — segue sem sugestão de data
  }

  try {
    const compressedFile = await imageCompression(file, {
      maxSizeMB: 0.35,
      maxWidthOrHeight: 1600,
      useWebWorker: true,
      fileType: 'image/webp',
    })
    return { compressedFile, takenDate }
  } catch {
    return { compressedFile: file, takenDate }
  }
}

const EXT_BY_MIME = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/ogg': 'oga',
  'audio/mpeg': 'mp3',
}

/**
 * Envia foto (WebP já comprimido) ou áudio direto para o Supabase Storage.
 * O caminho começa com o user_id do dono — as policies de storage.objects
 * (ver supabase/storage.sql) só permitem gravar na própria pasta.
 * A URL pública resultante é salva em entries.media_urls / audio_url.
 */
export async function uploadMediaToStorage(file, timelineId) {
  if (!supabase) throw new Error('Supabase não configurado (defina VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY)')

  const session = await getSession()
  if (!session) throw new Error('Usuário não autenticado')

  const ext = EXT_BY_MIME[file.type]
  if (!ext) throw new Error(`Tipo de arquivo não suportado para upload: ${file.type || 'desconhecido'}`)

  const safeTimelineId = String(timelineId || 'general').replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 80) || 'general'
  const path = `${session.user.id}/${safeTimelineId}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw new Error(`Falha no upload da mídia: ${error.message}`)

  // Retorna o CAMINHO (não URL): o banco guarda caminhos e o app gera URL
  // assinada temporária (1h) ao carregar — nada de URL pública permanente.
  return path
}

const MEDIA_URL_EXPIRY = 3600 // 1 hora

/** Extrai o caminho no bucket de um valor salvo (caminho novo ou URL pública antiga). */
export function storagePathFromValue(v) {
  if (!v || typeof v !== 'string') return null
  if (v.startsWith('http')) {
    const marker = `/storage/v1/object/public/${MEDIA_BUCKET}/`
    const i = v.indexOf(marker)
    return i >= 0 ? decodeURIComponent(v.slice(i + marker.length).split('?')[0]) : null
  }
  return v
}

/** Troca caminhos/URLs públicas antigas por URLs assinadas temporárias. */
export async function resolveMomentsMedia(moments) {
  if (!supabase || !moments?.length) return moments
  const paths = new Set()
  const collect = (v) => { const p = storagePathFromValue(v); if (p) paths.add(p) }
  moments.forEach(m => {
    collect(m.image)
    ;(m.images || []).forEach(collect)
    collect(m.beforeImage); collect(m.afterImage)
    if (m.audio?.src) collect(m.audio.src)
  })
  if (!paths.size) return moments
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls([...paths], MEDIA_URL_EXPIRY)
  if (error || !data) return moments
  const byPath = new Map(data.filter(d => d.signedURL).map(d => [d.path, d.signedURL]))
  const swap = (v) => { const p = storagePathFromValue(v); return p ? (byPath.get(p) || v) : v }
  moments.forEach(m => {
    m.image = swap(m.image)
    if (m.images) m.images = m.images.map(swap)
    if (m.beforeImage) m.beforeImage = swap(m.beforeImage)
    if (m.afterImage) m.afterImage = swap(m.afterImage)
    if (m.audio?.src) m.audio = { ...m.audio, src: swap(m.audio.src) }
  })
  return moments
}

async function resolveCoverUrl(timeline) {
  if (!supabase || !timeline?.cover) return timeline
  const p = storagePathFromValue(timeline.cover)
  if (!p) return timeline
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(p, MEDIA_URL_EXPIRY)
  if (data?.signedURL) timeline.cover = data.signedURL
  return timeline
}

/* --- Mapeamento banco (Supabase) -> modelo local do app (localStorage/UI) --- */

export function mapEntryToMoment(row) {
  const urls = Array.isArray(row.media_urls) ? row.media_urls : []
  const isBA = row.is_before_after && urls.length >= 2
  return {
    id: row.id,
    date: row.event_date,
    title: row.title,
    place: row.location_or_stage || '',
    description: row.description || '',
    image: isBA ? urls[1] : urls[0] || '',
    images: !isBA && urls.length > 1 ? urls : undefined,
    beforeImage: isBA ? urls[0] : undefined,
    afterImage: isBA ? urls[1] : undefined,
    audio: row.audio_url ? { src: row.audio_url, duration: 0 } : null,
    music: row.music_link
      ? { title: row.music_title || 'Trilha do momento', artist: row.music_artist || '', url: row.music_link }
      : null,
    technicalNote: row.technical_note || '',
    milestone: row.milestone_tag || null,
    lockDate: row.unlock_date || null,
    messages: (row.guestbook_notes || []).map((n) => ({
      id: n.id, author: n.author_name, text: n.message, at: n.created_at,
    })),
  }
}

export function mapTimelineRow(row, entries = [], hasPin = undefined, yearsAvailable = undefined) {
  const sorted = [...entries].sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)))
  return {
    id: row.slug,
    slug: row.slug,
    cloudId: row.id,
    cloud: true,
    title: row.title,
    subtitle: row.subtitle || '',
    mode: row.mode,
    pin: null,
    hasPin: hasPin ?? Boolean(row.pin_code),
    cover: row.cover_url || DEFAULT_COVERS[row.mode] || '',
    childName: row.child_name || '',
    childBirthDate: row.child_birth_date || null,
    linkActive: row.is_active !== false,
    linkExpiresAt: row.link_expires_at || null,
    yearsAvailable: yearsAvailable || null,
    createdAt: (row.created_at || '').slice(0, 10),
    moments: sorted.map(mapEntryToMoment),
  }
}

/** Verifica o PIN na RPC segura (o pin_code nunca trafega para o visitante). */
export async function verifyPinBySlug(slug, pin) {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('verify_timeline_pin', { p_slug: slug, p_pin: pin })
  if (error) return false
  return Boolean(data)
}

function deriveYears(rows) {
  const counts = new Map()
  for (const r of rows) {
    const y = String(r.event_date || '').slice(0, 4)
    if (y) counts.set(y, (counts.get(y) || 0) + 1)
  }
  return [...counts.entries()].map(([year, count]) => ({ year: Number(year), count })).sort((a, b) => a.year - b.year)
}

/**
 * Anos com momentos (contagem por ano) via RPC get_timeline_years.
 * Requer supabase/migrations/20261214000000_timeline_pagination.sql aplicado.
 */
export async function fetchTimelineYears(timelineId) {
  if (!supabase) throw new Error('Supabase não configurado')
  const { data, error } = await supabase.rpc('get_timeline_years', { p_timeline_id: timelineId })
  if (error) throw error
  return (data || []).map(r => ({ year: Number(r.timeline_year), count: Number(r.moments_count) }))
}

/**
 * Momentos de um único ano (filtro por intervalo — usa idx_entries_timeline_date).
 * Base para a timeline carregar ano a ano conforme o usuário expande os grupos.
 */
export async function fetchEntriesByYear(timelineId, year) {
  if (!supabase) return []
  const y = Number(year)
  if (!Number.isInteger(y)) return []
  const { data, error } = await supabase
    .from('entries')
    .select('*, guestbook_notes(*)')
    .eq('timeline_id', timelineId)
    .gte('event_date', `${y}-01-01`)
    .lt('event_date', `${y + 1}-01-01`)
    .order('event_date', { ascending: true })
  if (error) throw error
  return resolveMomentsMedia((data || []).map(mapEntryToMoment))
}

const LAZY_YEAR_THRESHOLD = 60

function pickInitialYears(yearsAvailable) {
  const years = yearsAvailable.map(y => String(y.year))
  const current = String(new Date().getFullYear())
  const latest = years[years.length - 1]
  return [...new Set([current, latest].filter(y => years.includes(y)))]
}

/**
 * Carrega os momentos de forma inteligente:
 * - até 60 momentos: tudo de uma vez (comportamento atual);
 * - acima disso: apenas o ano atual + o mais recente; os demais anos são
 *   buscados sob demanda via fetchEntriesByYear quando expandidos na UI.
 */
export async function fetchTimelineEntriesSmart(timelineId) {
  let yearsAvailable = null
  try { yearsAvailable = await fetchTimelineYears(timelineId) } catch { yearsAvailable = null }
  const total = yearsAvailable ? yearsAvailable.reduce((a, y) => a + y.count, 0) : 0

  if (yearsAvailable && total > LAZY_YEAR_THRESHOLD) {
    const loadedYears = pickInitialYears(yearsAvailable)
    let moments = []
    for (const y of loadedYears) {
      moments = [...moments, ...(await fetchEntriesByYear(timelineId, y))]
    }
    moments.sort((a, b) => String(a.date).localeCompare(String(b.date)))
    return { moments, yearsAvailable, loadedYears }
  }

  const { data, error } = await supabase
    .from('entries')
    .select('*, guestbook_notes(*)')
    .eq('timeline_id', timelineId)
    .order('event_date', { ascending: true })
  if (error) throw error
  const rows = data || []
  return {
    moments: await resolveMomentsMedia(rows.map(mapEntryToMoment)),
    yearsAvailable: yearsAvailable || deriveYears(rows),
    loadedYears: [...new Set(rows.map(r => String(r.event_date).slice(0, 4)))],
  }
}

/**
 * Busca uma timeline pública pelo slug.
 * - Sem PIN no banco: unlock direto (a RPC com '' retorna true).
 * - Com PIN e sem tentativa: devolve `locked` (a UI mostra a tela de PIN).
 * - Com tentativa inválida: devolve `locked + invalidPin`.
 * Ordem cronológica ASCENDENTE (a timeline lê do passado para o futuro).
 */
export async function fetchTimelineBySlug(slug) {
  if (!supabase) throw new Error('Supabase não configurado')
  const { data: row, error } = await supabase
    .from('timelines')
    .select('id, slug, title, subtitle, mode, cover_url, child_name, child_birth_date, is_active, link_expires_at')
    .eq('slug', slug)
    .eq('is_active', true)
    .single()
  if (error || !row) throw new Error('Timeline não encontrada')

  const { data: openWithEmpty } = await supabase.rpc('verify_timeline_pin', { p_slug: slug, p_pin: '' })
  const hasPin = !openWithEmpty
  if (hasPin) {
    return {
      locked: true,
      timeline: {
        id: row.slug, slug: row.slug, cloudId: row.id, cloud: true,
        title: row.title, subtitle: '', mode: row.mode,
        pin: null, hasPin: true, cover: row.cover_url || DEFAULT_COVERS[row.mode] || '',
        childName: row.child_name || '', childBirthDate: row.child_birth_date || null,
        linkActive: row.is_active !== false, linkExpiresAt: row.link_expires_at || null,
        createdAt: (row.created_at || '').slice(0, 10), moments: [],
      },
    }
  }

  let loaded
  try { loaded = await fetchTimelineEntriesSmart(row.id) }
  catch { throw new Error('Falha ao carregar os momentos') }

  const timeline = mapTimelineRow(row, [], false, loaded.yearsAvailable)
  timeline.moments = loaded.moments
  timeline.loadedYears = loaded.loadedYears
  await resolveCoverUrl(timeline)
  return { locked: false, timeline }
}

/** Timelines do usuário logado (dono) com momentos e recados. */
export async function fetchUserTimelines(userId) {
  if (!supabase) return []
  const { data: rows, error } = await supabase
    .from('timelines')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error || !rows) return []

  const mapped = []
  for (const row of rows) {
    const mappedTimeline = mapTimelineRow(row, [])
    try {
      const loaded = await fetchTimelineEntriesSmart(row.id)
      mappedTimeline.yearsAvailable = loaded.yearsAvailable
      mappedTimeline.loadedYears = loaded.loadedYears
      mappedTimeline.moments = loaded.moments
      await resolveCoverUrl(mappedTimeline)
    } catch {
      mappedTimeline.yearsAvailable = []
      mappedTimeline.loadedYears = []
    }
    mapped.push(mappedTimeline)
  }
  return mapped
}