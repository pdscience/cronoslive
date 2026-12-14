<script setup>
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import Icon from './components/Icon.vue'
import Dashboard from './components/Dashboard.vue'
import TimelineView from './components/TimelineView.vue'
import PinGate from './components/PinGate.vue'
import CreateTimelineModal from './components/CreateTimelineModal.vue'
import AddMomentModal from './components/AddMomentModal.vue'
import { seedTimelines, DEFAULT_COVERS, uid } from './data/demo.js'
import AuthModal from './components/AuthModal.vue'
import { supabase, isCloudConfigured, getSession, fetchTimelineBySlug, fetchUserTimelines, uploadMediaToStorage, slugifyTitle, mapEntryToMoment, verifyPinBySlug } from './services/mediaAndDb.js'

const STORAGE_KEY = 'cronoslive-timelines-v1'

function loadInitial() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length) {
        const theo = seedTimelines().find(t => t.id === 'demo-theo')
        const merged = theo && !parsed.some(t => t.id === 'demo-theo') ? [...parsed, theo] : parsed
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(merged)) } catch { /* noop */ }
        return merged
      }
    }
  } catch { /* armazenamento indisponível/corrompido — usa a demo */ }
  const seeded = seedTimelines()
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded)) } catch { /* noop */ }
  return seeded
}

const timelines = ref(loadInitial())
const view = ref('dashboard') // 'dashboard' | 'timeline'
const currentId = ref('')
const viewMode = ref('creator') // 'creator' | 'visitor'
const unlockedIds = ref([])
const showCreate = ref(false)
const showAuth = ref(false)
const session = ref(null)
const showAdd = ref(false)
const highlightId = ref('')
const toast = ref({ message: '', key: 0 })
let toastTimer = null
let highlightTimer = null

const current = computed(() => timelines.value.find(t => t.id === currentId.value) || null)
const isLocked = computed(() =>
  Boolean(current.value && viewMode.value === 'visitor' && (current.value.pin || current.value.hasPin) && !unlockedIds.value.includes(current.value.id))
)
const pinHint = computed(() => (current.value?.id === 'demo-mariana' ? 'Dica da demonstração: PIN 1234' : ''))

/* Persistência reativa em localStorage */
watch(timelines, (value) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    showToast('Armazenamento cheio: a última imagem pode não persistir ao recarregar.')
  }
}, { deep: true })

function showToast(message) {
  toast.value = { message, key: Date.now() }
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.value = { message: '', key: toast.value.key } }, 3400)
}

function setHash(hash) {
  try { history.replaceState(null, '', hash) } catch { /* noop */ }
}

function openTimeline(timeline, requestedMode = 'creator') {
  currentId.value = timeline.id
  viewMode.value = requestedMode
  view.value = 'timeline'
  setHash(`#/timeline/${timeline.id}`)
  window.scrollTo({ top: 0, behavior: 'instant' })
}
function goDashboard() {
  view.value = 'dashboard'
  currentId.value = ''
  showAdd.value = false
  setHash('#/')
  window.scrollTo({ top: 0 })
}
function changeMode(mode) {
  viewMode.value = mode
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
function unlockCurrent() {
  if (current.value && !unlockedIds.value.includes(current.value.id)) {
    unlockedIds.value = [...unlockedIds.value, current.value.id]
  }
  showToast('Timeline desbloqueada. Bem-vindo(a) à história.')
}

async function createTimeline(data) {
  const t = {
    id: uid(),
    title: data.title,
    subtitle: data.subtitle,
    mode: data.mode,
    pin: data.pin,
    hasPin: Boolean(data.pin),
    cover: DEFAULT_COVERS[data.mode],
    childName: data.childName || '',
    childBirthDate: data.childBirthDate || null,
    createdAt: new Date().toISOString().slice(0, 10),
    moments: [],
  }
  let cloudSaved = false
  if (isCloudConfigured) {
    const s = await getSession()
    session.value = s
    if (s) {
      try {
        const slug = slugifyTitle(data.title)
        const { data: row, error } = await supabase.from('timelines').insert({
          user_id: s.user.id,
          slug,
          title: data.title,
          subtitle: data.subtitle || null,
          mode: data.mode,
          cover_url: DEFAULT_COVERS[data.mode],
          child_name: data.childName || null,
          child_birth_date: data.childBirthDate || null,
          pin_code: data.pin || null,
        }).select().single()
        if (error || !row) throw error || new Error('Falha ao salvar na nuvem')
        t.id = row.slug
        t.slug = row.slug
        t.cloudId = row.id
        t.cloud = true
        cloudSaved = true
      } catch {
        showToast('Nuvem indisponível: timeline salva apenas neste navegador.')
      }
    }
  }
  timelines.value = [t, ...timelines.value]
  showCreate.value = false
  openTimeline(t, 'creator')
  showToast(cloudSaved ? 'Timeline criada e salva na nuvem.' : 'Timeline criada. Adicione o primeiro momento.')
}

async function addMoment(data) {
  if (!current.value) return
  const tl = current.value
  let moment = {
    id: uid(),
    date: data.date,
    title: data.title,
    place: data.place,
    description: data.description,
    image: data.image,
    images: data.images && data.images.length ? data.images : undefined,
    milestone: data.milestone || null,
    audio: data.audio || null,
    lockDate: data.lockDate || null,
    messages: [],
  }
  let cloudSaved = false
  if (tl.cloudId && isCloudConfigured) {
    const s = await getSession()
    session.value = s
    if (s) {
      try {
        const urls = []
        for (const f of (data.files || [])) urls.push(await uploadMediaToStorage(f, tl.cloudId))
        const audioUrl = data.audioFile ? await uploadMediaToStorage(data.audioFile, tl.cloudId) : null
        const { data: row, error } = await supabase.from('entries').insert({
          timeline_id: tl.cloudId,
          title: data.title,
          description: data.description || null,
          event_date: data.date,
          location_or_stage: data.place || null,
          media_urls: urls,
          is_before_after: false,
          audio_url: audioUrl,
          music_link: null,
          milestone_tag: data.milestone || null,
          unlock_date: data.lockDate || null,
          technical_note: null,
        }).select().single()
        if (error || !row) throw error || new Error('Falha ao salvar o momento na nuvem')
        moment = { ...mapEntryToMoment(row), messages: [] }
        cloudSaved = true
      } catch {
        showToast('Falha ao salvar na nuvem — momento guardado localmente.')
      }
    }
  }
  tl.moments = [...tl.moments, moment].sort((a, b) => a.date.localeCompare(b.date))
  showAdd.value = false
  highlightId.value = moment.id
  clearTimeout(highlightTimer)
  highlightTimer = setTimeout(() => { highlightId.value = '' }, 3000)
  showToast(cloudSaved ? 'Momento salvo na nuvem.' : 'Momento adicionado à timeline, em ordem cronológica.')
  nextTick(() => {
    document.getElementById(`moment-${moment.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  })
}

async function addMessage({ momentId, author, text }) {
  const t = current.value
  if (!t) return
  const m = t.moments.find(x => x.id === momentId)
  if (!m) return
  const cleanAuthor = (author || 'Visitante').trim() || 'Visitante'
  const cleanText = text.trim()
  if (!cleanText) return
  let msg = { id: uid(), author: cleanAuthor, text: cleanText, at: new Date().toISOString() }
  let cloudFailed = false
  if (t.cloudId && isCloudConfigured) {
    try {
      const { data: row, error } = await supabase.from('guestbook_notes').insert({
        entry_id: momentId, author_name: cleanAuthor, message: cleanText,
      }).select().single()
      if (error || !row) throw error || new Error('Falha ao enviar o recado')
      msg = { id: row.id, author: row.author_name, text: row.message, at: row.created_at }
    } catch {
      cloudFailed = true
    }
  }
  m.messages = [...(m.messages || []), msg]
  showToast(cloudFailed ? 'Recado salvo apenas neste navegador (nuvem indisponível).' : 'Recado adicionado ao Livro de Visitas.')
}

async function copyLink() {
  if (!current.value) return
  const url = `${location.origin}${location.pathname}#/timeline/${current.value.id}`
  try {
    await navigator.clipboard.writeText(url)
    showToast('Link copiado — quem abrir verá a Visão do Visitante.')
  } catch {
    const ta = document.createElement('textarea')
    ta.value = url
    document.body.appendChild(ta)
    ta.select()
    try { document.execCommand('copy') } catch { /* noop */ }
    ta.remove()
    showToast(`Link pronto para copiar: ${url}`)
  }
}

function resetDemo() {
  timelines.value = seedTimelines()
  unlockedIds.value = []
  highlightId.value = ''
  goDashboard()
  showToast('Dados de demonstração restaurados.')
}

/* Link compartilhado: #/timeline/<id> abre direto na Visão do Visitante (com PIN, se houver) */
async function openFromHash() {
  const match = location.hash.match(/^#\/timeline\/([\w-]+)/)
  if (!match) return
  const found = timelines.value.find(t => t.id === match[1])
  if (found) { openTimeline(found, 'visitor'); return }
  if (!isCloudConfigured) return
  try {
    const result = await fetchTimelineBySlug(match[1])
    const t = result?.timeline
    if (!t) return
    if (!timelines.value.some(x => x.id === t.id)) timelines.value = [...timelines.value, t]
    openTimeline(t, 'visitor')
  } catch {
    showToast('Não foi possível carregar essa timeline compartilhada.')
  }
}

async function loadCloudTimelines() {
  if (!isCloudConfigured || !session.value) return
  try {
    const mapped = await fetchUserTimelines(session.value.user.id)
    if (!mapped.length) return
    const known = new Set(timelines.value.filter(t => t.cloudId).map(t => t.cloudId))
    const fresh = mapped.filter(t => !known.has(t.cloudId))
    if (fresh.length) timelines.value = [...timelines.value, ...fresh]
  } catch { /* mantém o modo local */ }
}

function verifyCloudPin(pin) {
  const t = current.value
  if (!t) return Promise.resolve(false)
  return verifyPinBySlug(t.slug || t.id, pin)
}

onMounted(async () => {
  openFromHash()
  if (!isCloudConfigured || !supabase) return
  session.value = await getSession()
  if (session.value) loadCloudTimelines()
  supabase.auth.onAuthStateChange((_event, s) => {
    session.value = s
    if (s) loadCloudTimelines()
  })
})
</script>

<template>
  <div class="min-h-screen bg-[#FAFAF9] font-sans text-stone-900 antialiased">
    <!-- Brilho ambiente discreto -->
    <div class="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
      <div class="absolute -left-32 -top-32 h-96 w-96 rounded-full bg-amber-200/30 blur-3xl" />
      <div class="absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-sky-200/25 blur-3xl" />
    </div>

    <header class="sticky top-0 z-40 border-b border-stone-200/80 bg-[#FAFAF9]/85 backdrop-blur">
      <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <button class="flex items-center gap-3 text-left" aria-label="CronosLive — ir para Minhas Timelines" @click="goDashboard">
          <span class="flex h-10 w-10 items-center justify-center rounded-2xl bg-stone-900 text-amber-400 shadow-md">
            <Icon name="hourglass" class="h-5 w-5" />
          </span>
          <span>
            <span class="block font-serif text-[19px] font-semibold leading-none tracking-tight text-stone-900">CronosLive</span>
            <span class="mt-0.5 block text-[10px] font-bold uppercase tracking-[0.22em] text-stone-400">MemóriaViva</span>
          </span>
        </button>
        <div class="flex items-center gap-2">
          <span class="hidden items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-500 ring-1 ring-stone-200 sm:inline-flex">
            <Icon name="shield" class="h-3.5 w-3.5 text-amber-600" /> Privado · sem feed · sem algoritmos
          </span>
          <template v-if="isCloudConfigured">
            <button
              v-if="!session"
              class="inline-flex items-center gap-1.5 rounded-full bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white shadow transition hover:bg-stone-800 active:scale-[.98]"
              @click="showAuth = true"
            >
              <Icon name="user" class="h-3.5 w-3.5" /> Entrar
            </button>
            <span
              v-else
              class="inline-flex items-center gap-2 rounded-full bg-white py-1.5 pl-1.5 pr-3 text-xs font-semibold text-stone-600 ring-1 ring-stone-200"
              :title="session.user?.email || ''"
            >
              <span class="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-bold text-white">{{ (session.user?.email || '?')[0].toUpperCase() }}</span>
              <span class="hidden max-w-[140px] truncate sm:inline">{{ session.user?.email }}</span>
              <button class="font-bold text-stone-400 transition hover:text-red-500" @click="supabase.auth.signOut()">Sair</button>
            </span>
          </template>
        </div>
      </div>
    </header>

    <main class="relative">
      <Dashboard
        v-if="view === 'dashboard'"
        :timelines="timelines"
        @open="(t, mode) => openTimeline(t, mode)"
        @create="showCreate = true"
        @reset="resetDemo"
      />

      <template v-else-if="current">
        <PinGate
          v-if="isLocked"
          :timeline="current"
          :hint="pinHint"
          :verify-pin="isCloudConfigured && (current.cloudId || current.slug) ? verifyCloudPin : null"
          @unlocked="unlockCurrent"
          @back="goDashboard"
        />
        <TimelineView
          v-else
          :timeline="current"
          :view-mode="viewMode"
          :highlight-id="highlightId"
          @back="goDashboard"
          @change-mode="changeMode"
          @add-moment="showAdd = true"
          @copy-link="copyLink"
          @add-message="addMessage"
        />
      </template>
    </main>

    <AuthModal
      v-if="showAuth"
      @close="showAuth = false"
      @sent="showAuth = false; showToast('Link mágico enviado! Verifique seu e-mail para entrar.')"
    />
    <CreateTimelineModal v-if="showCreate" @close="showCreate = false" @save="createTimeline" />
    <AddMomentModal v-if="showAdd && current" :timeline="current" @close="showAdd = false" @save="addMoment" />

    <div
      v-if="toast.message" :key="toast.key"
      class="animate-toast fixed bottom-6 left-1/2 z-[80] flex w-[calc(100%-2.5rem)] max-w-md -translate-x-1/2 items-center gap-2.5 rounded-full bg-stone-900 px-5 py-3.5 text-sm font-medium text-white shadow-2xl"
      role="status"
    >
      <Icon name="check" class="h-4 w-4 shrink-0 text-amber-400" />
      <span class="leading-snug">{{ toast.message }}</span>
    </div>
  </div>
</template>