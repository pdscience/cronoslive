<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from './Icon.vue'
import MomentCard from './MomentCard.vue'
import PresentationMode from './PresentationMode.vue'
import { formatDateLong, todayISO } from '../lib/format.js'

const props = defineProps({
  timeline: { type: Object, required: true },
  viewMode: { type: String, default: 'creator' },
  highlightId: { type: String, default: '' },
})
const emit = defineEmits(['back', 'change-mode', 'add-moment', 'copy-link', 'add-message', 'share', 'load-year'])

const ACCENT = {
  memories: {
    label: 'Memórias Pessoais', icon: 'heart', badge: 'bg-amber-600',
    solid: 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25',
    softBtn: 'bg-amber-50 text-amber-700 ring-amber-600/25 hover:bg-amber-100',
    text: 'text-amber-700', markerRing: 'ring-amber-600/70',
    emptyIcon: 'bg-amber-50 text-amber-600',
  },
  evolution: {
    label: 'Evolução / Profissional', icon: 'activity', badge: 'bg-sky-600',
    solid: 'bg-sky-600 hover:bg-sky-700 shadow-sky-600/25',
    softBtn: 'bg-sky-50 text-sky-700 ring-sky-600/25 hover:bg-sky-100',
    text: 'text-sky-700', markerRing: 'ring-sky-600/70',
    emptyIcon: 'bg-sky-50 text-sky-600',
  },
  childhood: {
    label: 'Infância & Família', icon: 'baby', badge: 'bg-emerald-600',
    solid: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25',
    softBtn: 'bg-emerald-50 text-emerald-700 ring-emerald-600/25 hover:bg-emerald-100',
    text: 'text-emerald-700', markerRing: 'ring-emerald-600/70',
    emptyIcon: 'bg-emerald-50 text-emerald-600',
  },
}
const accent = computed(() => ACCENT[props.timeline.mode] || ACCENT.memories)
const isChildhood = computed(() => props.timeline.mode === 'childhood')
const isCreator = computed(() => props.viewMode === 'creator')
const moments = computed(() => props.timeline.moments || [])

/* --- Visualização: linha do tempo | calendário --- */
const view = ref('timeline')

/* --- Filtros: marcos (infância) + busca textual + período --- */
const filter = ref('all')
const query = ref('')
const dateFrom = ref('')
const dateTo = ref('')
const hasFilters = computed(() => Boolean(query.value.trim() || dateFrom.value || dateTo.value || filter.value !== 'all'))
function clearFilters() {
  query.value = ''
  dateFrom.value = ''
  dateTo.value = ''
  filter.value = 'all'
}

const milestoneCount = computed(() => moments.value.filter(m => m.milestone).length)
const filteredMoments = computed(() => {
  const q = query.value.trim().toLowerCase()
  return moments.value.filter(m => {
    if (isChildhood.value && filter.value === 'milestones' && !m.milestone) return false
    if (dateFrom.value && m.date < dateFrom.value) return false
    if (dateTo.value && m.date > dateTo.value) return false
    if (q) {
      const hay = [m.title, m.place, m.description, m.milestone].filter(Boolean).join(' ').toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  })
})
const displayMoments = filteredMoments
const totalMoments = computed(() =>
  props.timeline.yearsAvailable?.reduce((a, y) => a + y.count, 0) || moments.value.length
)

/* --- Grupos por ano (recolhíveis) + rail de anos --- */
function yearOf(iso) { return String(iso || '').slice(0, 4) }
function initialCollapsedYears(list) {
  if (!list.length || list.length <= 24) return []
  const years = [...new Set(list.map(m => yearOf(m.date)))]
  const current = String(new Date().getFullYear())
  const latest = years[years.length - 1]
  return years.filter(y => y !== current && y !== latest)
}
const collapsedYears = ref(new Set(initialCollapsedYears(props.timeline.moments || [])))
const availableYears = computed(() => (props.timeline.yearsAvailable || []).map(y => String(y.year)))
const loadedYearsSet = computed(() => new Set((props.timeline.loadedYears || []).map(String)))
function yearIsUnloaded(year) {
  return Boolean(props.timeline.cloudId) && availableYears.value.includes(year) && !loadedYearsSet.value.has(year)
}
function groupCount(g) {
  if (g.list.length) return g.list.length
  return props.timeline.yearsAvailable?.find(y => String(y.year) === g.year)?.count || 0
}
const yearGroups = computed(() => {
  const years = new Set(displayMoments.value.map(m => yearOf(m.date)))
  if (!hasFilters.value) availableYears.value.forEach(y => years.add(y))
  return [...years].sort().map(year => ({
    year,
    list: displayMoments.value.filter(m => yearOf(m.date) === year),
  }))
})
function isCollapsed(year) { return collapsedYears.value.has(year) || yearIsUnloaded(year) }
function toggleYear(year) {
  if (yearIsUnloaded(year)) { emit('load-year', year); return }
  const next = new Set(collapsedYears.value)
  if (next.has(year)) next.delete(year); else next.add(year)
  collapsedYears.value = next
}
function expandYear(year) {
  if (!collapsedYears.value.has(year)) return
  const next = new Set(collapsedYears.value)
  next.delete(year)
  collapsedYears.value = next
}
watch(() => props.timeline.loadedYears, (loaded) => {
  if (!loaded?.length) return
  const next = new Set(collapsedYears.value)
  loaded.forEach(y => next.delete(String(y)))
  collapsedYears.value = next
}, { deep: true })
const activeYear = ref('')

let yearObserver = null
function setupYearObserver() {
  yearObserver?.disconnect()
  if (view.value !== 'timeline') return
  yearObserver = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) activeYear.value = e.target.getAttribute('data-year') || ''
    }
  }, { rootMargin: '-30% 0px -60% 0px' })
  document.querySelectorAll('[data-year-section]').forEach(el => yearObserver.observe(el))
}
function jumpToYear(year) {
  expandYear(year)
  view.value = 'timeline'
  activeYear.value = year
  nextTick(() => {
    document.getElementById(`year-${year}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}
onMounted(setupYearObserver)
watch([view, displayMoments], () => nextTick(setupYearObserver))
onBeforeUnmount(() => yearObserver?.disconnect())

/* --- Calendário mensal --- */
function latestMomentDate(list) {
  if (!list.length) return todayISO()
  return list.reduce((a, b) => (a.date > b.date ? a : b)).date
}
const cursor = ref((() => {
  const d = latestMomentDate(props.timeline.moments || []).split('-').map(Number)
  return { y: d[0], m: d[1] - 1 }
})())
const selectedDate = ref(latestMomentDate(props.timeline.moments || []))

const momentsByDate = computed(() => {
  const map = new Map()
  for (const m of filteredMoments.value) {
    if (!map.has(m.date)) map.set(m.date, [])
    map.get(m.date).push(m)
  }
  return map
})
const pad2 = (n) => String(n).padStart(2, '0')
function isoForDay(y, m, d) { return `${y}-${pad2(m + 1)}-${pad2(d)}` }
const calendarCells = computed(() => {
  const { y, m } = cursor.value
  const firstDow = new Date(y, m, 1).getDay()
  const daysInMonth = new Date(y, m + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDow; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(d)
  return cells
})
const calendarMonthLabel = computed(() =>
  new Date(cursor.value.y, cursor.value.m, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
)
const calendarMonthCount = computed(() => {
  const prefix = `${cursor.value.y}-${pad2(cursor.value.m + 1)}`
  return filteredMoments.value.filter(m => m.date.startsWith(prefix)).length
})
function moveMonth(delta) {
  const d = new Date(cursor.value.y, cursor.value.m + delta, 1)
  cursor.value = { y: d.getFullYear(), m: d.getMonth() }
}
function goTodayMonth() {
  const n = new Date()
  cursor.value = { y: n.getFullYear(), m: n.getMonth() }
  selectedDate.value = todayISO()
}
function selectDay(iso) {
  selectedDate.value = iso
}
const selectedDayMoments = computed(() => momentsByDate.value.get(selectedDate.value) || [])

/* --- Cápsulas espiadas pelo criador --- */
const peekIds = ref([])
function peekMoment(id) {
  if (!peekIds.value.includes(id)) peekIds.value = [...peekIds.value, id]
}
function isLockedForPresentation(m) {
  return Boolean(m.lockDate) && m.lockDate > todayISO() && !(isCreator.value && peekIds.value.includes(m.id))
}
function isLockedMoment(m) {
  return Boolean(m.lockDate) && m.lockDate > todayISO() && !(isCreator.value && peekIds.value.includes(m.id))
}
const presentationTimeline = computed(() => ({
  ...props.timeline,
  moments: displayMoments.value.filter(m => !isLockedForPresentation(m)),
}))

const showPresentation = ref(false)
function openPresentation() { showPresentation.value = true }

function onAddMessage(momentId, payload) {
  emit('add-message', { momentId, author: payload.author, text: payload.text })
}

function markerDate(iso) {
  const d = new Date(iso + 'T12:00:00')
  return {
    day: d.toLocaleDateString('pt-BR', { day: '2-digit' }),
    month: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''),
  }
}
function sideLabel(iso) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}
const periodLabel = computed(() => {
  if (!moments.value.length) return ''
  const first = sideLabel(moments.value[0].date)
  const last = sideLabel(moments.value[moments.value.length - 1].date)
  return first === last ? first : `${first} — ${last}`
})
function firstImage(m) {
  if (Array.isArray(m.images) && m.images[0]) return m.images[0]
  return m.afterImage || m.image || ''
}
</script>

<template>
  <div class="mx-auto w-full max-w-5xl px-5 pb-24 pt-6 sm:px-8 sm:pt-8">
    <!-- Barra superior: voltar + alternância de visão -->
    <div class="animate-fade-in flex flex-wrap items-center justify-between gap-3">
      <button class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-50 hover:text-stone-900 active:scale-[.98]" @click="emit('back')">
        <Icon name="arrowLeft" class="h-4 w-4" /> Minhas Timelines
      </button>

      <div class="flex rounded-full bg-white p-1 ring-1 ring-stone-200 shadow-sm" role="tablist" aria-label="Alternar visão">
        <button
          role="tab" :aria-selected="isCreator"
          class="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition"
          :class="isCreator ? `${accent.badge} text-white shadow` : 'text-stone-500 hover:text-stone-900'"
          @click="emit('change-mode', 'creator')"
        >
          <Icon name="pen" class="h-3.5 w-3.5" /> Criador
        </button>
        <button
          role="tab" :aria-selected="!isCreator"
          class="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition"
          :class="!isCreator ? 'bg-stone-900 text-white shadow' : 'text-stone-500 hover:text-stone-900'"
          @click="emit('change-mode', 'visitor')"
        >
          <Icon name="eye" class="h-3.5 w-3.5" /> Visitante
          <Icon v-if="timeline.pin" name="lock" class="h-3 w-3 opacity-70" />
        </button>
      </div>
    </div>

    <p class="animate-fade-in mt-4 flex items-center gap-2 text-xs font-medium" :class="isCreator ? accent.text : 'text-stone-400'">
      <span class="h-1.5 w-1.5 rounded-full" :class="isCreator ? accent.badge : 'bg-stone-300'" />
      {{ isCreator ? 'Visão do Criador — você está editando. Tudo salva automaticamente neste navegador.' : 'Visão do Visitante — exatamente como quem recebe o link compartilhado.' }}
    </p>

    <!-- Capa editorial -->
    <section class="animate-fade-up relative mt-5 overflow-hidden rounded-[2rem] shadow-[0_20px_60px_rgba(28,25,23,0.15)]">
      <div class="relative h-[380px] sm:h-[440px]">
        <img :src="timeline.cover" :alt="timeline.title" class="absolute inset-0 h-full w-full object-cover" />
        <div class="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10" />
        <div class="absolute inset-x-0 bottom-0 p-6 sm:p-10">
          <span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white" :class="accent.badge">
            <Icon :name="accent.icon" class="h-3.5 w-3.5" />
            {{ accent.label }}
            <Icon v-if="timeline.pin" name="lock" class="h-3 w-3" />
          </span>
          <h1 class="mt-4 max-w-2xl font-serif text-4xl font-medium leading-[1.08] text-white sm:text-5xl">{{ timeline.title }}</h1>
          <p v-if="timeline.subtitle" class="mt-3 max-w-xl text-[15px] leading-relaxed text-white/85">{{ timeline.subtitle }}</p>
          <p class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-white/70">
            <span class="inline-flex items-center gap-1.5"><Icon name="image" class="h-3.5 w-3.5" /> {{ totalMoments }} {{ totalMoments === 1 ? 'momento' : 'momentos' }}</span>
            <span v-if="periodLabel" class="inline-flex items-center gap-1.5"><Icon name="calendar" class="h-3.5 w-3.5" /> {{ periodLabel }}</span>
            <span v-if="isChildhood && timeline.childBirthDate" class="inline-flex items-center gap-1.5">
              <Icon name="baby" class="h-3.5 w-3.5" />
              {{ timeline.childName || 'Criança' }} · nasceu em {{ formatDateLong(timeline.childBirthDate) }}
            </span>
          </p>
        </div>
      </div>
    </section>

    <!-- Ações -->
    <div class="animate-fade-up relative z-10 mx-2 -mt-7 flex flex-wrap items-center gap-2.5 rounded-3xl bg-white p-3 shadow-[0_10px_36px_rgba(28,25,23,0.10)] ring-1 ring-stone-200 sm:mx-6" style="animation-delay:80ms">
      <button class="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-stone-800 active:scale-[.98]" @click="emit('share')">
        <Icon name="share" class="h-4 w-4" /> Compartilhar
      </button>
      <button class="inline-flex items-center gap-2 rounded-full bg-stone-50 px-4 py-2.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-[.98]" @click="emit('copy-link')">
        <Icon name="copy" class="h-4 w-4" /> Copiar Link
      </button>
      <button
        class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ring-1 transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
        :class="accent.softBtn"
        :disabled="!presentationTimeline.moments.length"
        :title="presentationTimeline.moments.length ? 'Assistir retrospectiva em tela cheia' : 'Nenhum momento disponível para apresentar'"
        @click="openPresentation"
      >
        <Icon name="play" class="h-4 w-4" /> Modo Apresentação
      </button>
      <button
        v-if="isCreator"
        class="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-md transition active:scale-[.98]"
        :class="accent.solid"
        @click="emit('add-moment')"
      >
        <Icon name="plus" class="h-4 w-4" /> Adicionar Momento
      </button>
      <span v-else class="ml-auto hidden items-center gap-1.5 pr-2 text-xs text-stone-400 sm:inline-flex">
        <Icon name="shield" class="h-3.5 w-3.5" /> Link privado, sem feeds públicos
      </span>
    </div>

    <!-- Barra de visualização + filtros -->
    <div v-if="moments.length" class="animate-fade-in mt-8">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex rounded-full bg-white p-1 ring-1 ring-stone-200 shadow-sm" role="tablist" aria-label="Visualização da timeline">
          <button
            role="tab" :aria-selected="view === 'timeline'"
            class="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition"
            :class="view === 'timeline' ? `${accent.badge} text-white shadow` : 'text-stone-500 hover:text-stone-900'"
            @click="view = 'timeline'"
          >
            <Icon name="clock" class="h-3.5 w-3.5" /> Linha do tempo
          </button>
          <button
            role="tab" :aria-selected="view === 'calendar'"
            class="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition"
            :class="view === 'calendar' ? `${accent.badge} text-white shadow` : 'text-stone-500 hover:text-stone-900'"
            @click="view = 'calendar'"
          >
            <Icon name="calendar" class="h-3.5 w-3.5" /> Calendário
          </button>
        </div>
        <p class="text-xs font-medium text-stone-400">{{ filteredMoments.length }} de {{ totalMoments }} {{ totalMoments === 1 ? 'momento' : 'momentos' }}</p>
      </div>

      <div class="mt-3 flex flex-col gap-2 rounded-3xl bg-white p-3 ring-1 ring-stone-200 shadow-sm md:flex-row md:items-center">
        <label class="relative min-w-0 flex-1">
          <Icon name="sparkles" class="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-300" />
          <span class="sr-only">Buscar nos momentos</span>
          <input id="tl-search" v-model="query" type="search" placeholder="Buscar por título, local, etapa..." class="w-full rounded-full border border-stone-200 bg-stone-50 py-2.5 pl-11 pr-4 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-amber-600 focus:bg-white focus:ring-4 focus:ring-amber-600/10" />
        </label>
        <div class="flex items-center gap-2">
          <input id="tl-from" v-model="dateFrom" type="date" aria-label="De" class="w-full rounded-full border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-amber-600 focus:bg-white focus:ring-4 focus:ring-amber-600/10 md:w-40" />
          <span class="text-xs font-medium text-stone-400">até</span>
          <input id="tl-to" v-model="dateTo" type="date" aria-label="Até" class="w-full rounded-full border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-sm text-stone-900 outline-none transition focus:border-amber-600 focus:bg-white focus:ring-4 focus:ring-amber-600/10 md:w-40" />
          <button v-if="hasFilters" class="shrink-0 rounded-full bg-stone-100 px-3.5 py-2.5 text-xs font-bold text-stone-600 transition hover:bg-stone-200 active:scale-[.98]" @click="clearFilters">Limpar</button>
        </div>
      </div>

      <div v-if="isChildhood" class="mt-3 flex flex-wrap items-center justify-center gap-2">
        <button
          class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition active:scale-[.98]"
          :class="filter === 'all' ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 ring-emerald-600' : 'bg-white text-stone-600 ring-stone-200 hover:bg-stone-50'"
          @click="filter = 'all'"
        >
          Todos os Momentos <span class="text-[11px] opacity-75">{{ moments.length }}</span>
        </button>
        <button
          class="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold ring-1 transition active:scale-[.98]"
          :class="filter === 'milestones' ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 ring-emerald-600' : 'bg-white text-stone-600 ring-stone-200 hover:bg-stone-50'"
          @click="filter = 'milestones'"
        >
          <Icon name="star" class="h-3.5 w-3.5" /> Apenas Marcos <span class="text-[11px] opacity-75">{{ milestoneCount }}</span>
        </button>
      </div>

      <!-- Rail de anos -->
      <div v-if="view === 'timeline' && yearGroups.length > 1" class="sticky top-16 z-20 -mx-1 mt-4 overflow-x-auto bg-[#FAFAF9]/90 px-1 py-2 backdrop-blur no-scrollbar" aria-label="Anos da timeline">
        <div class="flex gap-2">
          <button
            v-for="g in yearGroups" :key="g.year"
            class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-bold ring-1 transition active:scale-[.97]"
            :class="activeYear === g.year ? 'bg-stone-900 text-white ring-stone-900 shadow' : 'bg-white text-stone-600 ring-stone-200 hover:bg-stone-50'"
            @click="jumpToYear(g.year)"
          >
            {{ g.year }} <span class="text-[10px] font-semibold opacity-70">{{ groupCount(g) }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Linha do tempo agrupada por ano -->
    <section v-if="view === 'timeline' && displayMoments.length" class="relative mt-8">
      <div class="absolute bottom-2 left-[27px] top-2 w-px bg-gradient-to-b from-stone-300 via-stone-300/70 to-transparent md:left-1/2" aria-hidden="true" />

      <div
        v-for="group in yearGroups" :key="group.year"
        :id="`year-${group.year}`" :data-year-section="group.year" data-year-section
        class="relative mb-10 scroll-mt-32 last:mb-0"
      >
        <button
          class="group/year relative z-10 mb-6 flex w-full items-center gap-3 text-left"
          :aria-expanded="!isCollapsed(group.year)"
          @click="toggleYear(group.year)"
        >
          <span class="font-serif text-4xl font-medium text-stone-900">{{ group.year }}</span>
          <span class="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-stone-500 ring-1 ring-stone-200">{{ groupCount(group) }} {{ groupCount(group) === 1 ? 'momento' : 'momentos' }}</span>
          <span class="block h-px flex-1 bg-stone-200" aria-hidden="true" />
          <Icon name="chevR" class="h-5 w-5 text-stone-400 transition-transform duration-300" :class="isCollapsed(group.year) ? '' : 'rotate-90'" />
        </button>
        <span class="sr-only">Ano {{ group.year }} — {{ isCollapsed(group.year) ? 'recolhido' : 'expandido' }}</span>

        <!-- Resumo recolhido -->
        <div v-if="isCollapsed(group.year)" class="relative z-10 ml-[68px] flex items-center gap-4 rounded-3xl bg-white p-4 ring-1 ring-stone-200 md:ml-0" aria-hidden="true">
          <div class="flex -space-x-3">
            <img
              v-for="(m, i) in group.list.slice(0, 3)" :key="m.id"
              :src="firstImage(m) || timeline.cover" :alt="''"
              class="h-12 w-12 rounded-full object-cover ring-2 ring-white"
              :class="isLockedMoment(m) ? 'blur-[2px]' : ''"
              loading="lazy"
            />
          </div>
          <p v-if="yearIsUnloaded(group.year)" class="text-sm text-stone-500">Ano ainda não carregado<span class="block text-xs text-stone-400">Toque para carregar e abrir</span></p>
          <p v-else-if="group.list.length" class="text-sm text-stone-500">{{ sideLabel(group.list[0].date) }} — {{ sideLabel(group.list[group.list.length - 1].date) }}<span class="block text-xs text-stone-400">Toque no ano para abrir</span></p>
        </div>

        <!-- Cards do ano expandido -->
        <div v-else>
          <div
            v-for="(m, i) in group.list" :key="m.id"
            :id="`moment-${m.id}`"
            class="animate-fade-up relative mb-12 last:mb-0 md:grid md:grid-cols-2 md:gap-24"
            :style="{ animationDelay: `${Math.min(i, 5) * 90}ms` }"
          >
            <span
              class="absolute left-[27px] top-7 z-10 flex h-14 w-14 -translate-x-1/2 flex-col items-center justify-center rounded-full bg-white shadow-md ring-2 md:left-1/2"
              :class="accent.markerRing"
              aria-hidden="true"
            >
              <span class="text-[15px] font-bold leading-none text-stone-900">{{ markerDate(m.date).day }}</span>
              <span class="mt-0.5 text-[9px] font-bold uppercase tracking-wider" :class="accent.text">{{ markerDate(m.date).month }}</span>
            </span>

            <div class="hidden items-start justify-center pt-10 md:flex" :class="i % 2 === 0 ? 'md:col-start-2' : 'md:col-start-1 md:row-start-1'">
              <span class="font-serif text-2xl font-medium text-stone-300">{{ sideLabel(m.date) }}</span>
            </div>

            <div class="relative ml-[68px] md:ml-0" :class="i % 2 === 0 ? 'md:col-start-1 md:row-start-1' : 'md:col-start-2'">
              <MomentCard
                :moment="m"
                :mode="timeline.mode"
                :child-birth-date="timeline.childBirthDate || ''"
                :highlighted="highlightId === m.id"
                :revealed="isCreator && peekIds.includes(m.id)"
                :can-peek="isCreator"
                :can-message="!isCreator"
                @peek="peekMoment"
                @add-message="onAddMessage(m.id, $event)"
              />
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Calendário -->
    <section v-else-if="view === 'calendar'" class="animate-fade-in mt-8">
      <div class="rounded-[2rem] bg-white p-5 shadow-[0_2px_20px_rgba(28,25,23,0.05)] ring-1 ring-stone-200 sm:p-7">
        <div class="flex items-center justify-between gap-3">
          <button class="flex h-10 w-10 items-center justify-center rounded-full bg-stone-50 text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-95" aria-label="Mês anterior" @click="moveMonth(-1)">
            <Icon name="chevL" class="h-5 w-5" />
          </button>
          <div class="text-center">
            <h2 class="font-serif text-2xl font-medium capitalize text-stone-900">{{ calendarMonthLabel }}</h2>
            <p class="text-xs font-medium text-stone-400">{{ calendarMonthCount }} {{ calendarMonthCount === 1 ? 'momento' : 'momentos' }} neste mês</p>
          </div>
          <div class="flex items-center gap-2">
            <button class="rounded-full bg-stone-100 px-3.5 py-2 text-xs font-bold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-200 active:scale-[.98]" @click="goTodayMonth">Hoje</button>
            <button class="flex h-10 w-10 items-center justify-center rounded-full bg-stone-50 text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-95" aria-label="Próximo mês" @click="moveMonth(1)">
              <Icon name="chevR" class="h-5 w-5" />
            </button>
          </div>
        </div>

        <div class="mt-5 grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-stone-400" aria-hidden="true">
          <span v-for="d in ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']" :key="d">{{ d }}</span>
        </div>
        <div class="mt-1.5 grid grid-cols-7 gap-1.5" role="grid" aria-label="Dias do mês">
          <template v-for="(day, idx) in calendarCells" :key="idx">
            <span v-if="day === null" />
            <button
              v-else
              :data-date="isoForDay(cursor.y, cursor.m, day)"
              class="relative flex aspect-square items-center justify-center overflow-hidden rounded-xl text-sm transition active:scale-[.97]"
              :class="[
                momentsByDate.get(isoForDay(cursor.y, cursor.m, day))?.length
                  ? 'bg-stone-100 ring-1 ring-stone-200 hover:ring-stone-300'
                  : 'text-stone-300',
                selectedDate === isoForDay(cursor.y, cursor.m, day) ? `ring-2 ${accent.markerRing}` : '',
              ]"
              :aria-label="`${day} — ${momentsByDate.get(isoForDay(cursor.y, cursor.m, day))?.length || 0} momentos`"
              @click="selectDay(isoForDay(cursor.y, cursor.m, day))"
            >
              <img
                v-if="momentsByDate.get(isoForDay(cursor.y, cursor.m, day))?.length"
                :src="firstImage(momentsByDate.get(isoForDay(cursor.y, cursor.m, day))[0]) || timeline.cover"
                :alt="''"
                class="absolute inset-0 h-full w-full object-cover"
                :class="isLockedMoment(momentsByDate.get(isoForDay(cursor.y, cursor.m, day))[0]) ? 'blur-[3px] saturate-50' : ''"
                loading="lazy"
              />
              <span
                v-if="momentsByDate.get(isoForDay(cursor.y, cursor.m, day))?.length"
                class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-gradient-to-t from-black/55 to-transparent pb-0.5 pt-3 text-[10px] font-bold text-white"
              >
                <Icon v-if="isLockedMoment(momentsByDate.get(isoForDay(cursor.y, cursor.m, day))[0])" name="lock" class="h-2.5 w-2.5" />
                <Icon v-else-if="momentsByDate.get(isoForDay(cursor.y, cursor.m, day)).some(m => m.milestone)" name="star" class="h-2.5 w-2.5 text-amber-300" />
                {{ day }}
              </span>
              <span v-else>{{ day }}</span>
              <span v-if="isoForDay(cursor.y, cursor.m, day) === todayISO()" class="absolute right-1 top-1 h-1.5 w-1.5 rounded-full" :class="accent.badge" aria-hidden="true" />
            </button>
          </template>
        </div>
        <p class="mt-4 text-center text-xs text-stone-400">Toque em um dia com foto para ver os momentos dele abaixo.</p>
      </div>

      <div v-if="selectedDayMoments.length" class="mx-auto mt-8 max-w-2xl space-y-8">
        <h3 class="text-center font-serif text-2xl font-medium capitalize text-stone-900">{{ formatDateLong(selectedDate) }}</h3>
        <MomentCard
          v-for="m in selectedDayMoments" :key="m.id"
          :moment="m"
          :mode="timeline.mode"
          :child-birth-date="timeline.childBirthDate || ''"
          :highlighted="highlightId === m.id"
          :revealed="isCreator && peekIds.includes(m.id)"
          :can-peek="isCreator"
          :can-message="!isCreator"
          @peek="peekMoment"
          @add-message="onAddMessage(m.id, $event)"
        />
      </div>
      <p v-else class="mt-8 text-center text-sm text-stone-400">Nenhum momento neste dia<span v-if="selectedDate"> ({{ formatDateLong(selectedDate) }})</span> com os filtros atuais.</p>
    </section>

    <!-- Sem resultados nos filtros -->
    <section v-else-if="moments.length && !filteredMoments.length" class="animate-fade-up mt-12 rounded-[2rem] border-2 border-dashed border-stone-300 bg-white/60 px-6 py-14 text-center">
      <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full" :class="accent.emptyIcon">
        <Icon name="sparkles" class="h-7 w-7" />
      </span>
      <h2 class="mt-4 font-serif text-2xl font-medium text-stone-900">Nada por aqui com esses filtros</h2>
      <p class="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-stone-500">Tente outra palavra ou um período mais amplo.</p>
      <button class="mt-6 rounded-full bg-stone-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 active:scale-[.98]" @click="clearFilters">Limpar filtros</button>
    </section>

    <!-- Estado vazio -->
    <section v-else-if="!moments.length" class="animate-fade-up mt-16 rounded-[2rem] border-2 border-dashed border-stone-300 bg-white/60 px-6 py-16 text-center">
      <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full" :class="accent.emptyIcon">
        <Icon name="image" class="h-7 w-7" />
      </span>
      <h2 class="mt-4 font-serif text-2xl font-medium text-stone-900">A sua história começa aqui</h2>
      <p class="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-stone-500">
        {{ isCreator ? 'Adicione o primeiro momento com uma foto do seu dispositivo e veja a linha do tempo nascer.' : 'Esta timeline ainda não tem momentos.' }}
      </p>
      <button
        v-if="isCreator"
        class="mt-6 inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white shadow-md transition active:scale-[.98]"
        :class="accent.solid"
        @click="emit('add-moment')"
      >
        <Icon name="plus" class="h-4 w-4" /> Adicionar primeiro momento
      </button>
    </section>

    <p class="mt-16 text-center text-xs text-stone-400">CronosLive — feito para guardar o que importa, sem plateia.</p>

    <PresentationMode
      v-if="showPresentation && presentationTimeline.moments.length"
      :timeline="presentationTimeline"
      :start-index="0"
      @close="showPresentation = false"
    />
  </div>
</template>