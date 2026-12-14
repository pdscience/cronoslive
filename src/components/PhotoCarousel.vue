<script setup>
import { ref } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  images: { type: Array, required: true },
  alt: { type: String, default: '' },
  mode: { type: String, default: 'memories' },
})

const index = ref(0)
const startX = ref(null)

const DOT = {
  memories: 'bg-amber-600',
  evolution: 'bg-sky-600',
  childhood: 'bg-emerald-600',
}

function go(delta) {
  const n = props.images.length
  index.value = (index.value + delta + n) % n
}
function goTo(i) { index.value = i }
function onPointerDown(e) { startX.value = e.clientX }
function onPointerUp(e) {
  if (startX.value == null) return
  const dx = e.clientX - startX.value
  if (Math.abs(dx) > 42) go(dx < 0 ? 1 : -1)
  startX.value = null
}
</script>

<template>
  <div
    class="group/car relative aspect-[4/3] w-full touch-pan-y select-none overflow-hidden bg-stone-100"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
  >
    <img
      :key="index"
      :src="images[index]"
      :alt="alt ? `${alt} — foto ${index + 1}` : `Foto ${index + 1}`"
      class="animate-fade-in absolute inset-0 h-full w-full object-cover"
      draggable="false"
      loading="lazy"
    />

    <span class="absolute right-3 top-3 z-10 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
      {{ index + 1 }} / {{ images.length }}
    </span>

    <button
      class="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-md backdrop-blur transition hover:bg-white active:scale-95 md:opacity-0 md:group-hover/car:opacity-100"
      aria-label="Foto anterior" @click="go(-1)"
    >
      <Icon name="chevL" class="h-5 w-5" />
    </button>
    <button
      class="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-700 shadow-md backdrop-blur transition hover:bg-white active:scale-95 md:opacity-0 md:group-hover/car:opacity-100"
      aria-label="Próxima foto" @click="go(1)"
    >
      <Icon name="chevR" class="h-5 w-5" />
    </button>

    <div class="absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1.5">
      <button
        v-for="(_, i) in images.length" :key="i"
        class="h-2 rounded-full shadow transition-all"
        :class="i === index ? `w-6 ${DOT[mode] || DOT.memories}` : 'w-2 bg-white/70 hover:bg-white'"
        :aria-label="`Ir para a foto ${i + 1}`"
        @click="goTo(i)"
      />
    </div>
  </div>
</template>