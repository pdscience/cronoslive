<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  timeline: { type: Object, required: true },
  startIndex: { type: Number, default: 0 },
})
const emit = defineEmits(['close', 'openMoment'])

const moments = computed(() => props.timeline.moments || [])
const index = ref(Math.min(props.startIndex || 0, Math.max(moments.value.length - 1, 0)))
const playing = ref(true)
const PRES = {
  memories: { btn: 'bg-amber-600 hover:bg-amber-500', text: 'text-amber-300' },
  evolution: { btn: 'bg-sky-600 hover:bg-sky-500', text: 'text-sky-300' },
  childhood: { btn: 'bg-emerald-600 hover:bg-emerald-500', text: 'text-emerald-300' },
}
const presAcc = computed(() => PRES[props.timeline.mode] || PRES.memories)

const current = computed(() => moments.value[index.value])
const currentImage = computed(() => {
  const m = current.value
  if (!m) return ''
  return m.afterImage || (Array.isArray(m.images) && m.images[0]) || m.image || props.timeline.cover
})
const formattedDate = computed(() => {
  if (!current.value) return ''
  return new Date(current.value.date + 'T12:00:00').toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'long', year: 'numeric',
  })
})

let timer = null
function stopTimer() { if (timer) { clearInterval(timer); timer = null } }
function startTimer() {
  stopTimer()
  if (!playing.value || moments.value.length < 2) return
  timer = setInterval(() => {
    index.value = (index.value + 1) % moments.value.length
  }, 4500)
}
function togglePlay() { playing.value = !playing.value }
function next() { if (moments.value.length) index.value = (index.value + 1) % moments.value.length; restart() }
function prev() { if (moments.value.length) index.value = (index.value - 1 + moments.value.length) % moments.value.length; restart() }
function goTo(i) { index.value = i; restart() }
function restart() { stopTimer(); startTimer() }

watch(playing, (v) => { if (v) startTimer(); else stopTimer() })

function onKey(e) {
  if (e.key === 'Escape') emit('close')
  else if (e.key === 'ArrowRight') next()
  else if (e.key === 'ArrowLeft') prev()
  else if (e.key === ' ') { e.preventDefault(); togglePlay() }
}
onMounted(() => { startTimer(); window.addEventListener('keydown', onKey) })
onBeforeUnmount(() => { stopTimer(); window.removeEventListener('keydown', onKey) })
</script>

<template>
  <div class="fixed inset-0 z-[70] flex flex-col bg-stone-950 text-white animate-fade-in" role="dialog" aria-modal="true" aria-label="Modo Apresentação">
    <!-- Progresso -->
    <div class="absolute inset-x-0 top-0 z-20 flex gap-1.5 px-4 pt-4 sm:px-8">
      <button
        v-for="(m, i) in moments" :key="m.id"
        class="h-1.5 flex-1 rounded-full transition"
        :class="i === index ? 'bg-white' : 'bg-white/25 hover:bg-white/50'"
        :aria-label="`Ir para ${m.title}`"
        @click="goTo(i)"
      />
    </div>

    <button class="absolute right-4 top-8 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 backdrop-blur transition hover:bg-white/25 sm:right-8" aria-label="Fechar apresentação" @click="emit('close')">
      <Icon name="x" class="h-5 w-5" />
    </button>
    <span class="absolute left-4 top-8 z-20 rounded-full bg-black/40 px-3 py-1 text-xs font-semibold backdrop-blur sm:left-8">{{ index + 1 }} / {{ moments.length }}</span>

    <div v-if="current" class="relative flex-1 overflow-hidden">
      <img
        :key="current.id"
        :src="currentImage"
        :alt="current.title"
        class="animate-kenburns absolute inset-0 h-full w-full object-cover"
      />
      <div class="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/20" />

      <div class="absolute inset-x-0 bottom-0 z-10 px-5 pb-32 sm:px-10 sm:pb-36">
        <div class="mx-auto max-w-3xl text-center">
          <p class="text-[11px] font-bold uppercase tracking-[0.25em]" :class="presAcc.text">{{ formattedDate }}<span v-if="current.place"> · {{ current.place }}</span></p>
          <h2 class="mt-3 font-serif text-4xl font-medium leading-tight sm:text-5xl">{{ current.title }}</h2>
          <p class="mx-auto mt-3 line-clamp-3 max-w-2xl text-[15px] leading-relaxed text-white/80">{{ current.description }}</p>
          <p class="mt-5 text-xs font-medium uppercase tracking-[0.2em] text-white/50">{{ timeline.title }}</p>
        </div>
      </div>
    </div>

    <div v-else class="flex flex-1 items-center justify-center text-white/60">Nenhum momento para apresentar.</div>

    <!-- Controles -->
    <div class="absolute inset-x-0 bottom-6 z-20 flex items-center justify-center gap-3 sm:bottom-8">
      <button class="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 backdrop-blur transition hover:bg-white/25 active:scale-95" aria-label="Momento anterior" @click="prev">
        <Icon name="chevL" class="h-6 w-6" />
      </button>
      <button
        class="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl transition active:scale-95"
        :class="presAcc.btn"
        :aria-label="playing ? 'Pausar' : 'Reproduzir'"
        @click="togglePlay"
      >
        <Icon :name="playing ? 'pause' : 'play'" class="h-6 w-6" />
      </button>
      <button class="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 backdrop-blur transition hover:bg-white/25 active:scale-95" aria-label="Próximo momento" @click="next">
        <Icon name="chevR" class="h-6 w-6" />
      </button>
    </div>
  </div>
</template>