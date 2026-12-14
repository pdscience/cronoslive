<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  src: { type: String, required: true },
  mode: { type: String, default: 'memories' },
  duration: { type: Number, default: 0 },
})

const audioEl = ref(null)
const playing = ref(false)
const current = ref(0)
const total = ref(props.duration || 0)

const ACCENT = {
  memories: { btn: 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25', bar: 'bg-amber-600', idle: 'bg-stone-300' },
  evolution: { btn: 'bg-sky-600 hover:bg-sky-700 shadow-sky-600/25', bar: 'bg-sky-600', idle: 'bg-stone-300' },
  childhood: { btn: 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25', bar: 'bg-emerald-600', idle: 'bg-stone-300' },
}
const accent = computed(() => ACCENT[props.mode] || ACCENT.memories)
const progress = computed(() => (total.value > 0 ? Math.min(100, (current.value / total.value) * 100) : 0))

const BARS = Array.from({ length: 26 }, (_, i) => 6 + ((i * 37 + 11) % 15))

function fmt(sec) {
  const s = Math.max(0, Math.floor(sec || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
async function toggle() {
  const a = audioEl.value
  if (!a) return
  if (playing.value) { a.pause() }
  else { try { await a.play() } catch { /* arquivo indisponível */ } }
}
function onTimeUpdate() { if (audioEl.value) current.value = audioEl.value.currentTime }
function onLoaded() { if (audioEl.value && audioEl.value.duration) total.value = audioEl.value.duration }
function onEnded() { playing.value = false; current.value = 0 }
onBeforeUnmount(() => { audioEl.value?.pause() })
</script>

<template>
  <div class="mt-5 flex items-center gap-3.5 rounded-2xl bg-stone-50 p-3.5 ring-1 ring-stone-200/70">
    <audio
      ref="audioEl" :src="src" preload="metadata"
      @play="playing = true" @pause="playing = false"
      @timeupdate="onTimeUpdate" @loadedmetadata="onLoaded" @ended="onEnded"
    />
    <button
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-md transition active:scale-95"
      :class="accent.btn"
      :aria-label="playing ? 'Pausar nota de voz' : 'Ouvir nota de voz'"
      @click="toggle"
    >
      <Icon :name="playing ? 'pause' : 'play'" class="h-5 w-5" />
    </button>
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <p class="text-sm font-bold text-stone-900">Nota de voz</p>
        <span class="text-xs tabular-nums text-stone-400">{{ fmt(current) }} / {{ fmt(total) }}</span>
      </div>
      <div class="mt-1.5 flex h-6 items-center gap-[3px]" aria-hidden="true">
        <span
          v-for="(h, i) in BARS" :key="i"
          class="w-[3px] rounded-full transition-colors"
          :class="(i / BARS.length) * 100 <= progress ? accent.bar : accent.idle"
          :style="{ height: `${h}px` }"
        />
      </div>
    </div>
    <Icon name="mic" class="h-4 w-4 shrink-0 text-stone-300" />
  </div>
</template>