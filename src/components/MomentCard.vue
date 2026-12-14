<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import Icon from './Icon.vue'
import BeforeAfterSlider from './BeforeAfterSlider.vue'
import PhotoCarousel from './PhotoCarousel.vue'
import AudioNotePlayer from './AudioNotePlayer.vue'
import { formatAge, formatDateLong, todayISO } from '../lib/format.js'

const props = defineProps({
  moment: { type: Object, required: true },
  mode: { type: String, required: true },
  childBirthDate: { type: String, default: '' },
  highlighted: { type: Boolean, default: false },
  revealed: { type: Boolean, default: false },
  canPeek: { type: Boolean, default: false },
  canMessage: { type: Boolean, default: false },
})
const emit = defineEmits(['peek', 'add-message'])

const ACCENT = {
  memories: {
    text: 'text-amber-700', ringHi: 'ring-amber-600', soft: 'bg-amber-50 text-amber-700 ring-amber-600/15',
    btn: 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25', icon: 'text-amber-600',
  },
  evolution: {
    text: 'text-sky-700', ringHi: 'ring-sky-600', soft: 'bg-sky-50 text-sky-700 ring-sky-600/15',
    btn: 'bg-sky-600 hover:bg-sky-700 shadow-sky-600/25', icon: 'text-sky-600',
  },
  childhood: {
    text: 'text-emerald-700', ringHi: 'ring-emerald-600', soft: 'bg-emerald-50 text-emerald-700 ring-emerald-600/15',
    btn: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25', icon: 'text-emerald-600',
  },
}
const accent = computed(() => ACCENT[props.mode] || ACCENT.memories)
const isEvolution = computed(() => props.mode === 'evolution')
const isMemories = computed(() => props.mode === 'memories')
const isChildhood = computed(() => props.mode === 'childhood')

const allImages = computed(() => {
  if (Array.isArray(props.moment.images) && props.moment.images.length) return props.moment.images
  return props.moment.image ? [props.moment.image] : []
})
const hasComparison = computed(() => isEvolution.value && props.moment.beforeImage && props.moment.afterImage)
const hasCarousel = computed(() => !hasComparison.value && allImages.value.length > 1)
const ageLabel = computed(() =>
  isChildhood.value && props.childBirthDate ? formatAge(props.childBirthDate, props.moment.date) : ''
)

const isLocked = computed(() => Boolean(props.moment.lockDate) && props.moment.lockDate > todayISO())
const lockedHidden = computed(() => isLocked.value && !props.revealed)

const formattedDate = computed(() => formatDateLong(props.moment.date))
const shortDate = computed(() =>
  new Date(props.moment.date + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
)
const lockDateLabel = computed(() => (props.moment.lockDate ? formatDateLong(props.moment.lockDate) : ''))
const shortLockDate = computed(() =>
  props.moment.lockDate
    ? new Date(props.moment.lockDate + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    : ''
)

/* --- Enviar carinho (privado, sem contador público) --- */
const sent = ref(false)
const hearts = ref([])
let heartTimer = null
function sendHeart() {
  sent.value = true
  hearts.value = Array.from({ length: 8 }, (_, i) => ({
    id: Date.now() + i,
    left: 55 + Math.random() * 36,
    delay: Math.random() * 0.35,
    size: 16 + Math.random() * 14,
  }))
  clearTimeout(heartTimer)
  heartTimer = setTimeout(() => { hearts.value = [] }, 2200)
}
onBeforeUnmount(() => clearTimeout(heartTimer))

/* --- Player visual de música (prévia simulada de 30s) --- */
const playing = ref(false)
const progress = ref(0)
let musicTimer = null
function toggleMusic() {
  playing.value = !playing.value
  if (playing.value) {
    musicTimer = setInterval(() => {
      progress.value += 0.7
      if (progress.value >= 100) { progress.value = 0; playing.value = false; clearInterval(musicTimer) }
    }, 200)
  } else {
    clearInterval(musicTimer)
  }
}
onBeforeUnmount(() => clearInterval(musicTimer))

/* --- Livro de visitas (recados privados) --- */
const messages = computed(() => props.moment.messages || [])
const msgAuthor = ref('')
const msgText = ref('')
const msgError = ref('')
function initials(name) {
  return (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?'
}
function fmtAt(at) {
  if (!at) return ''
  const d = new Date(at.length <= 10 ? at + 'T12:00:00' : at)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}
function submitMessage() {
  msgError.value = ''
  if (!msgText.value.trim()) { msgError.value = 'Escreva um recado antes de enviar.'; return }
  emit('add-message', { author: msgAuthor.value.trim() || 'Visitante', text: msgText.value.trim() })
  msgText.value = ''
}
</script>

<template>
  <article
    class="relative overflow-hidden rounded-3xl bg-white shadow-[0_4px_24px_rgba(28,25,23,0.06)] ring-1 transition"
    :class="highlighted ? `ring-2 ${accent.ringHi} shadow-xl` : 'ring-stone-200 hover:shadow-[0_12px_36px_rgba(28,25,23,0.10)]'"
  >
    <!-- Mídia (com borrão quando é cápsula trancada não revelada) -->
    <div class="relative" :class="lockedHidden ? 'saturate-50' : ''">
      <div :class="lockedHidden ? 'scale-105 blur-md' : ''" class="transition duration-500">
        <BeforeAfterSlider
          v-if="hasComparison"
          :before="moment.beforeImage"
          :after="moment.afterImage"
          :before-filter="moment.beforeFilter || ''"
          :alt="moment.title"
        />
        <PhotoCarousel v-else-if="hasCarousel" :images="allImages" :alt="moment.title" :mode="mode" />
        <div v-else class="relative aspect-[4/3] overflow-hidden bg-stone-100">
          <img
            v-if="allImages[0]"
            :src="allImages[0]"
            :alt="moment.title"
            class="h-full w-full object-cover transition duration-700 hover:scale-[1.03]"
            loading="lazy"
          />
          <div v-else class="flex h-full w-full flex-col items-center justify-center gap-2 text-stone-300">
            <Icon name="image" class="h-12 w-12" />
            <span class="text-xs font-medium">Sem imagem neste momento</span>
          </div>
        </div>
      </div>

      <!-- Selo de marco (Infância) -->
      <span
        v-if="moment.milestone && !lockedHidden"
        class="absolute left-3 top-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-emerald-600 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-white shadow-lg"
      >
        <Icon name="star" class="h-3.5 w-3.5" /> {{ moment.milestone }}
      </span>

      <!-- Véu da cápsula do tempo -->
      <div v-if="lockedHidden" class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-stone-950/25 px-6 text-center">
        <span class="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-stone-800 shadow-xl">
          <Icon name="lock" class="h-7 w-7" />
        </span>
        <p class="font-serif text-xl font-medium text-white drop-shadow">Cápsula do Tempo</p>
        <p class="text-sm font-medium text-white/90 drop-shadow">Disponível em {{ lockDateLabel }}</p>
      </div>
    </div>

    <!-- Corpo trancado -->
    <div v-if="lockedHidden" class="px-6 py-8 text-center sm:px-7">
      <p class="text-[15px] leading-relaxed text-stone-500">
        Este momento foi lacrado e só abre na data combinada. O conteúdo fica escondido — até para quem passa por aqui.
      </p>
      <button
        v-if="canPeek"
        class="mt-5 inline-flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-200 hover:text-stone-900 active:scale-[.98]"
        @click="emit('peek', moment.id)"
      >
        <Icon name="eye" class="h-4 w-4" /> Espiar no modo criador
      </button>
    </div>

    <!-- Corpo normal -->
    <div v-else class="p-6 sm:p-7">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <time class="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" :class="accent.text">
          <Icon name="calendar" class="h-3.5 w-3.5" /> {{ shortDate }}
        </time>
        <span
          v-if="moment.place"
          class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1"
          :class="accent.soft"
        >
          <Icon name="mapPin" class="h-3 w-3" /> {{ moment.place }}
        </span>
        <span
          v-if="ageLabel"
          class="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm"
          title="Idade da criança nesta data"
        >
          <Icon name="baby" class="h-3 w-3" /> {{ ageLabel }}
        </span>
        <span
          v-if="moment.lockDate"
          class="inline-flex items-center gap-1 rounded-full bg-stone-800 px-2.5 py-1 text-[11px] font-semibold text-white"
        >
          <Icon :name="isLocked ? 'lock' : 'unlock'" class="h-3 w-3" />
          {{ isLocked ? `Abre em ${shortLockDate}` : 'Cápsula aberta' }}
        </span>
      </div>

      <h3 class="mt-3 font-serif text-[26px] font-medium leading-tight text-stone-900">{{ moment.title }}</h3>
      <p class="mt-1 text-xs font-medium text-stone-400">{{ formattedDate }}</p>
      <p class="mt-3 text-[15px] leading-relaxed text-stone-600">{{ moment.description }}</p>

      <!-- Observação técnica (Evolução) -->
      <div v-if="isEvolution && moment.technicalNote" class="relative mt-5 rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200/70">
        <p class="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-700">Observação Técnica</p>
        <p class="mt-1.5 text-sm leading-relaxed text-stone-600">{{ moment.technicalNote }}</p>
      </div>

      <!-- Nota de voz -->
      <AudioNotePlayer v-if="moment.audio?.src" :src="moment.audio.src" :mode="mode" :duration="moment.audio.duration || 0" />

      <!-- Música associada (Memórias) -->
      <div v-if="isMemories && moment.music" class="mt-5 flex items-center gap-3.5 rounded-2xl bg-stone-50 p-3.5 ring-1 ring-stone-200/70">
        <button
          class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-md transition active:scale-95 bg-amber-600 hover:bg-amber-700 shadow-amber-600/25"
          :aria-label="playing ? 'Pausar prévia da música' : 'Ouvir prévia da música'"
          @click="toggleMusic"
        >
          <Icon :name="playing ? 'pause' : 'play'" class="h-5 w-5" />
        </button>
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <p class="truncate text-sm font-bold text-stone-900">{{ moment.music.title }}</p>
            <span v-if="playing" class="flex h-3.5 items-end gap-[2px]" aria-hidden="true">
              <span class="eq-bar w-[3px] rounded bg-amber-600" style="height:100%;animation-delay:0s" />
              <span class="eq-bar w-[3px] rounded bg-amber-600" style="height:100%;animation-delay:.18s" />
              <span class="eq-bar w-[3px] rounded bg-amber-600" style="height:100%;animation-delay:.36s" />
            </span>
          </div>
          <p class="truncate text-xs text-stone-500">{{ moment.music.artist }}</p>
          <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200">
            <div class="h-full rounded-full bg-amber-600 transition-[width] duration-200" :style="{ width: `${progress}%` }" />
          </div>
        </div>
        <a
          :href="moment.music.url" target="_blank" rel="noopener noreferrer"
          class="shrink-0 rounded-full p-2 text-stone-400 transition hover:bg-white hover:text-amber-700"
          aria-label="Abrir música em nova aba" title="Ouvir a música completa"
        >
          <Icon name="external" class="h-4 w-4" />
        </a>
      </div>

      <!-- Livro de visitas -->
      <section v-if="canMessage || messages.length" class="mt-6 border-t border-stone-100 pt-5" aria-label="Livro de visitas">
        <h4 class="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-stone-400">
          <Icon name="message" class="h-4 w-4" :class="accent.icon" />
          Livro de Visitas
          <span v-if="messages.length" class="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold tracking-normal text-stone-500">{{ messages.length }}</span>
        </h4>

        <ul v-if="messages.length" class="mt-4 space-y-3">
          <li v-for="msg in messages" :key="msg.id" class="flex gap-3">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1" :class="accent.soft">{{ initials(msg.author) }}</span>
            <div class="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-stone-50 px-3.5 py-2.5 ring-1 ring-stone-200/60">
              <p class="flex flex-wrap items-baseline gap-x-2">
                <span class="text-[13px] font-bold text-stone-800">{{ msg.author }}</span>
                <span v-if="fmtAt(msg.at)" class="text-[11px] text-stone-400">{{ fmtAt(msg.at) }}</span>
              </p>
              <p class="mt-0.5 text-sm leading-relaxed text-stone-600">{{ msg.text }}</p>
            </div>
          </li>
        </ul>

        <form v-if="canMessage" class="mt-4" @submit.prevent="submitMessage">
          <div class="flex flex-col gap-2 sm:flex-row">
            <input
              v-model="msgAuthor" type="text" maxlength="40" placeholder="Seu nome (ex.: Vovó Helena)" aria-label="Seu nome"
              class="w-full rounded-full border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:bg-white sm:w-44 sm:shrink-0"
              :class="isChildhood ? 'focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10' : isEvolution ? 'focus:border-sky-600 focus:ring-4 focus:ring-sky-600/10' : 'focus:border-amber-600 focus:ring-4 focus:ring-amber-600/10'"
            />
            <input
              v-model="msgText" type="text" maxlength="280" placeholder="Deixe um recado carinhoso…" aria-label="Seu recado"
              class="min-w-0 flex-1 rounded-full border border-stone-200 bg-stone-50 px-4 py-2.5 text-sm text-stone-900 outline-none transition placeholder:text-stone-400 focus:bg-white"
              :class="isChildhood ? 'focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10' : isEvolution ? 'focus:border-sky-600 focus:ring-4 focus:ring-sky-600/10' : 'focus:border-amber-600 focus:ring-4 focus:ring-amber-600/10'"
              @input="msgError = ''"
            />
            <button
              type="submit"
              class="inline-flex shrink-0 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white shadow-md transition active:scale-[.97]"
              :class="accent.btn"
            >
              <Icon name="send" class="h-4 w-4" /> <span class="sm:hidden">Enviar recado</span><span class="hidden sm:inline">Enviar</span>
            </button>
          </div>
          <p v-if="msgError" class="mt-2 text-xs font-medium text-red-500">{{ msgError }}</p>
          <p class="mt-2 text-[11px] text-stone-400">Recados privados — ficam apenas nesta timeline, sem feed público.</p>
        </form>
      </section>

      <!-- Enviar carinho (Memórias) — privado, sem contador -->
      <div v-if="isMemories" class="relative mt-6 flex items-center justify-between border-t border-stone-100 pt-5">
        <p class="text-xs text-stone-400">Um gesto privado, sem números públicos.</p>
        <span class="relative">
          <span
            v-for="h in hearts" :key="h.id"
            class="heart-float pointer-events-none absolute -top-2 text-amber-600"
            :style="{ left: `${h.left}%`, animationDelay: `${h.delay}s` }"
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" :width="h.size" :height="h.size" fill="currentColor" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
          </span>
          <button
            class="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold ring-1 transition active:scale-95"
            :class="sent ? 'bg-amber-50 text-amber-700 ring-amber-600/30' : 'bg-white text-stone-700 ring-stone-200 hover:bg-amber-50 hover:text-amber-700 hover:ring-amber-600/30'"
            @click="sendHeart"
          >
            <svg viewBox="0 0 24 24" class="h-4.5 w-4.5" :class="sent ? 'heart-pulse text-amber-600' : ''" :fill="sent ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
            {{ sent ? 'Carinho enviado' : 'Enviar Carinho' }}
          </button>
        </span>
      </div>
    </div>
  </article>
</template>