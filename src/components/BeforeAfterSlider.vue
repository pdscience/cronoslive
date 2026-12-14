<script setup>
import { onBeforeUnmount, ref } from 'vue'

const props = defineProps({
  before: { type: String, required: true },
  after: { type: String, required: true },
  beforeFilter: { type: String, default: '' },
  alt: { type: String, default: '' },
})

const pos = ref(50)
const dragging = ref(false)
const box = ref(null)

function updateFromClientX(clientX) {
  const el = box.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const pct = ((clientX - rect.left) / rect.width) * 100
  pos.value = Math.min(96, Math.max(4, pct))
}
function onPointerDown(e) {
  dragging.value = true
  try { box.value?.setPointerCapture?.(e.pointerId) } catch { /* ponteiro sintético */ }
  updateFromClientX(e.clientX)
}
function onPointerMove(e) {
  if (dragging.value) updateFromClientX(e.clientX)
}
function stopDrag() { dragging.value = false }
onBeforeUnmount(stopDrag)
</script>

<template>
  <div
    ref="box"
    class="group/ba relative aspect-[4/3] w-full touch-none select-none overflow-hidden bg-stone-100"
    :class="dragging ? 'cursor-ew-resize' : 'cursor-ew-resize'"
    role="slider"
    :aria-valuenow="Math.round(pos)"
    aria-valuemin="0" aria-valuemax="100"
    aria-label="Comparar antes e depois. Arraste para comparar."
    tabindex="0"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="stopDrag"
    @pointercancel="stopDrag"
    @keydown.left.prevent="pos = Math.max(4, pos - 4)"
    @keydown.right.prevent="pos = Math.min(96, pos + 4)"
  >
    <!-- Depois (base) -->
    <img :src="after" :alt="alt ? `${alt} — depois` : 'Depois'" class="absolute inset-0 h-full w-full object-cover" draggable="false" loading="lazy" />
    <!-- Antes (recortado) -->
    <div class="absolute inset-0 overflow-hidden" :style="{ clipPath: `inset(0 ${100 - pos}% 0 0)` }">
      <img :src="before" :alt="alt ? `${alt} — antes` : 'Antes'" class="h-full w-full object-cover" :style="{ filter: beforeFilter || undefined }" draggable="false" loading="lazy" />
    </div>

    <span class="absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur">Antes</span>
    <span class="absolute right-3 top-3 rounded-full bg-sky-600/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur">Depois</span>

    <!-- Handle -->
    <div class="absolute inset-y-0 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.45)]" :style="{ left: `${pos}%` }">
      <span class="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-stone-700 shadow-xl ring-1 ring-black/5 transition-transform" :class="dragging ? 'scale-110' : 'group-hover/ba:scale-105'">
        <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="m11 7-5 5 5 5M13 7l5 5-5 5" />
        </svg>
      </span>
    </div>

    <span v-if="!dragging" class="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-3 py-1 text-[11px] font-medium text-white backdrop-blur">Arraste para comparar</span>
  </div>
</template>