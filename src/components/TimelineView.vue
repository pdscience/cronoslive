<script setup>
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import MomentCard from './MomentCard.vue'
import PresentationMode from './PresentationMode.vue'
import { formatDateLong, todayISO } from '../lib/format.js'

const props = defineProps({
  timeline: { type: Object, required: true },
  viewMode: { type: String, default: 'creator' },
  highlightId: { type: String, default: '' },
})
const emit = defineEmits(['back', 'change-mode', 'add-moment', 'copy-link', 'add-message', 'share'])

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

/* Filtro rápido (Infância) */
const filter = ref('all')
const milestoneCount = computed(() => moments.value.filter(m => m.milestone).length)
const displayMoments = computed(() =>
  isChildhood.value && filter.value === 'milestones'
    ? moments.value.filter(m => m.milestone)
    : moments.value
)

/* Cápsulas espiadas pelo criador */
const peekIds = ref([])
function peekMoment(id) {
  if (!peekIds.value.includes(id)) peekIds.value = [...peekIds.value, id]
}
function isLockedForPresentation(m) {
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
            <span class="inline-flex items-center gap-1.5"><Icon name="image" class="h-3.5 w-3.5" /> {{ moments.length }} {{ moments.length === 1 ? 'momento' : 'momentos' }}</span>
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

    <!-- Filtro rápido (Infância & Família) -->
    <div v-if="isChildhood && moments.length" class="animate-fade-in mt-10 flex flex-wrap items-center justify-center gap-2">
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

    <!-- Linha do tempo vertical -->
    <section v-if="displayMoments.length" class="relative mt-12">
      <div class="absolute bottom-2 left-[27px] top-2 w-px bg-gradient-to-b from-stone-300 via-stone-300/70 to-transparent md:left-1/2" aria-hidden="true" />

      <div
        v-for="(m, i) in displayMoments" :key="m.id"
        :id="`moment-${m.id}`"
        class="animate-fade-up relative mb-12 last:mb-0 md:grid md:grid-cols-2 md:gap-24"
        :style="{ animationDelay: `${Math.min(i, 5) * 90}ms` }"
      >
        <!-- Marcador central -->
        <span
          class="absolute left-[27px] top-7 z-10 flex h-14 w-14 -translate-x-1/2 flex-col items-center justify-center rounded-full bg-white shadow-md ring-2 md:left-1/2"
          :class="accent.markerRing"
          aria-hidden="true"
        >
          <span class="text-[15px] font-bold leading-none text-stone-900">{{ markerDate(m.date).day }}</span>
          <span class="mt-0.5 text-[9px] font-bold uppercase tracking-wider" :class="accent.text">{{ markerDate(m.date).month }}</span>
        </span>

        <!-- Rótulo do lado oposto (desktop) -->
        <div class="hidden items-start justify-center pt-10 md:flex" :class="i % 2 === 0 ? 'md:col-start-2' : 'md:col-start-1 md:row-start-1'">
          <span class="font-serif text-2xl font-medium text-stone-300">{{ sideLabel(m.date) }}</span>
        </div>

        <!-- Card -->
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
    </section>

    <!-- Filtro sem resultados -->
    <section v-else-if="moments.length && isChildhood && filter === 'milestones'" class="mt-12 rounded-[2rem] border-2 border-dashed border-stone-300 bg-white/60 px-6 py-12 text-center">
      <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <Icon name="star" class="h-6 w-6" />
      </span>
      <h2 class="mt-4 font-serif text-xl font-medium text-stone-900">Nenhum marco por aqui ainda</h2>
      <p class="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-stone-500">Quando um momento ganhar um selo de marco, ele aparece neste filtro.</p>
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