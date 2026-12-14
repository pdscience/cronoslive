<script setup>
import Icon from './Icon.vue'
import { formatAge, formatDateLong, todayISO } from '../lib/format.js'

const props = defineProps({ timeline: { type: Object, required: true } })
const emit = defineEmits(['open'])

const MODE = {
  memories: { label: 'Memórias Pessoais', badge: 'bg-amber-600', soft: 'bg-amber-50 text-amber-700 ring-amber-600/20', icon: 'heart' },
  evolution: { label: 'Evolução / Profissional', badge: 'bg-sky-600', soft: 'bg-sky-50 text-sky-700 ring-sky-600/20', icon: 'activity' },
  childhood: { label: 'Infância & Família', badge: 'bg-emerald-600', soft: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', icon: 'baby' },
}
const mode = MODE[props.timeline.mode] || MODE.memories
const isDemo = String(props.timeline.id || '').startsWith('demo-')

function fmtDate(iso) {
  if (!iso) return ''
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}
</script>

<template>
  <article
    class="animate-fade-up group cursor-pointer overflow-hidden rounded-3xl bg-white ring-1 ring-stone-200 shadow-[0_2px_20px_rgba(28,25,23,0.05)] transition hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(28,25,23,0.10)]"
    @click="emit('open', timeline, 'creator')"
  >
    <div class="relative h-52 overflow-hidden">
      <img :src="timeline.cover" :alt="timeline.title" class="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
      <div class="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
      <span class="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-white shadow-sm" :class="mode.badge">
        <Icon :name="mode.icon" class="h-3.5 w-3.5" /> {{ mode.label }}
      </span>
      <span v-if="timeline.pin || timeline.hasPin" class="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-stone-700 backdrop-blur">
        <Icon name="lock" class="h-3.5 w-3.5" /> PIN ativo
      </span>
      <span class="absolute bottom-4 left-4 text-[12px] font-medium text-white/90">{{ timeline.moments.length }} {{ timeline.moments.length === 1 ? 'momento' : 'momentos' }}</span>
      <span v-if="isDemo" class="absolute bottom-4 right-4 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-stone-600 backdrop-blur">Exemplo</span>
    </div>

    <div class="p-6">
      <h3 class="font-serif text-[22px] font-medium leading-snug text-stone-900">{{ timeline.title }}</h3>
      <p class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-stone-500">{{ timeline.subtitle || 'Sem subtítulo.' }}</p>
      <p v-if="timeline.mode === 'childhood' && timeline.childBirthDate" class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-600/15">
        <Icon name="baby" class="h-3.5 w-3.5" /> {{ timeline.childName || 'Criança' }} · {{ formatAge(timeline.childBirthDate, todayISO()) }} · nasceu em {{ formatDateLong(timeline.childBirthDate) }}
      </p>

      <div class="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
        <span class="inline-flex items-center gap-1.5 text-xs text-stone-400">
          <Icon name="clock" class="h-3.5 w-3.5" /> Criada em {{ fmtDate(timeline.createdAt) }}
        </span>
        <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1" :class="mode.soft">
          {{ timeline.mode === 'memories' ? 'Terracota' : timeline.mode === 'childhood' ? 'Esmeralda' : 'Azul Ardósia' }}
        </span>
      </div>

      <div class="mt-5 flex gap-2.5">
        <button
          class="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white transition active:scale-[.98]"
          :class="timeline.mode === 'memories' ? 'bg-amber-600 hover:bg-amber-700' : timeline.mode === 'childhood' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-sky-600 hover:bg-sky-700'"
          @click.stop="emit('open', timeline, 'creator')"
        >
          <Icon name="pen" class="h-4 w-4" /> Abrir / Editar
        </button>
        <button
          class="inline-flex items-center justify-center gap-2 rounded-full bg-stone-50 px-4 py-2.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-[.98]"
          @click.stop="emit('open', timeline, 'visitor')"
        >
          <Icon name="eye" class="h-4 w-4" /> Visitante
        </button>
      </div>
    </div>
  </article>
</template>