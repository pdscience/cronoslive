<script setup>
import Icon from './Icon.vue'
import { formatAge, formatDateLong, todayISO } from '../lib/format.js'

defineProps({ timelines: { type: Array, required: true } })
const emit = defineEmits(['open', 'create', 'reset'])

const MODE = {
  memories: { label: 'Memórias Pessoais', badge: 'bg-amber-600', soft: 'bg-amber-50 text-amber-700 ring-amber-600/20', icon: 'heart' },
  evolution: { label: 'Evolução / Profissional', badge: 'bg-sky-600', soft: 'bg-sky-50 text-sky-700 ring-sky-600/20', icon: 'activity' },
  childhood: { label: 'Infância & Família', badge: 'bg-emerald-600', soft: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', icon: 'baby' },
}
function fmtDate(iso) {
  if (!iso) return ''
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}
</script>

<template>
  <div class="mx-auto w-full max-w-6xl px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
    <div class="animate-fade-up">
      <p class="text-[11px] font-bold uppercase tracking-[0.22em] text-stone-400">Área privada do criador</p>
      <h1 class="mt-2 font-serif text-4xl font-medium tracking-tight text-stone-900 sm:text-5xl">Minhas Timelines</h1>
      <p class="mt-3 max-w-xl text-[15px] leading-relaxed text-stone-500">
        Álbuns vivos, sem feed público, sem algoritmos e sem métricas de vaidade.
        Você cria, escolhe quem recebe o link — e só.
      </p>
    </div>

    <div class="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
      <article
        v-for="(t, i) in timelines"
        :key="t.id"
        class="animate-fade-up group cursor-pointer overflow-hidden rounded-3xl bg-white ring-1 ring-stone-200 shadow-[0_2px_20px_rgba(28,25,23,0.05)] transition hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(28,25,23,0.10)]"
        :style="{ animationDelay: `${i * 90}ms` }"
        @click="emit('open', t, 'creator')"
      >
        <div class="relative h-52 overflow-hidden">
          <img :src="t.cover" :alt="t.title" class="h-full w-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent" />
          <span class="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold text-white shadow-sm" :class="MODE[t.mode].badge">
            <Icon :name="MODE[t.mode].icon" class="h-3.5 w-3.5" /> {{ MODE[t.mode].label }}
          </span>
          <span v-if="t.pin || t.hasPin" class="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-stone-700 backdrop-blur">
            <Icon name="lock" class="h-3.5 w-3.5" /> PIN ativo
          </span>
          <span class="absolute bottom-4 left-4 text-[12px] font-medium text-white/90">{{ t.moments.length }} {{ t.moments.length === 1 ? 'momento' : 'momentos' }}</span>
        </div>

        <div class="p-6">
          <h2 class="font-serif text-[22px] font-medium leading-snug text-stone-900">{{ t.title }}</h2>
          <p class="mt-1.5 line-clamp-2 text-sm leading-relaxed text-stone-500">{{ t.subtitle || 'Sem subtítulo.' }}</p>
          <p v-if="t.mode === 'childhood' && t.childBirthDate" class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-600/15">
            <Icon name="baby" class="h-3.5 w-3.5" /> {{ t.childName || 'Criança' }} · {{ formatAge(t.childBirthDate, todayISO()) }} · nasceu em {{ formatDateLong(t.childBirthDate) }}
          </p>

          <div class="mt-5 flex items-center justify-between border-t border-stone-100 pt-4">
            <span class="inline-flex items-center gap-1.5 text-xs text-stone-400">
              <Icon name="clock" class="h-3.5 w-3.5" /> Criada em {{ fmtDate(t.createdAt) }}
            </span>
            <span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1" :class="MODE[t.mode]?.soft || 'bg-stone-50 text-stone-600 ring-stone-200'">
              {{ t.mode === 'memories' ? 'Terracota' : t.mode === 'childhood' ? 'Esmeralda' : 'Azul Ardósia' }}
            </span>
          </div>

          <div class="mt-5 flex gap-2.5">
            <button
              class="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white transition active:scale-[.98]"
              :class="t.mode === 'memories' ? 'bg-amber-600 hover:bg-amber-700' : t.mode === 'childhood' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-sky-600 hover:bg-sky-700'"
              @click.stop="emit('open', t, 'creator')"
            >
              <Icon name="pen" class="h-4 w-4" /> Abrir / Editar
            </button>
            <button
              class="inline-flex items-center justify-center gap-2 rounded-full bg-stone-50 px-4 py-2.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-100 active:scale-[.98]"
              @click.stop="emit('open', t, 'visitor')"
            >
              <Icon name="eye" class="h-4 w-4" /> Visitante
            </button>
          </div>
        </div>
      </article>

      <!-- Criar nova -->
      <button
        class="animate-fade-up flex min-h-[340px] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-stone-300 bg-white/50 p-8 text-center transition hover:border-amber-600/50 hover:bg-amber-50/40 active:scale-[.99]"
        :style="{ animationDelay: `${timelines.length * 90}ms` }"
        @click="emit('create')"
      >
        <span class="flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-white shadow-lg shadow-amber-600/25">
          <Icon name="plus" class="h-7 w-7" />
        </span>
        <span class="font-serif text-xl font-medium text-stone-900">Criar Nova Timeline</span>
        <span class="max-w-[240px] text-sm leading-relaxed text-stone-500">Memórias, evolução profissional ou infância & família — com PIN opcional de 4 dígitos.</span>
      </button>
    </div>

    <footer class="mt-16 flex flex-col items-center gap-4 border-t border-stone-200 pt-8 text-center sm:flex-row sm:justify-between sm:text-left">
      <div>
        <p class="text-sm font-medium text-stone-700">CronosLive <span class="text-stone-400">· MemóriaViva</span></p>
        <p class="mt-0.5 text-xs text-stone-400">Suas timelines ficam salvas neste navegador (localStorage). Nada é publicado em feeds.</p>
      </div>
      <button
        class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-50 hover:text-stone-900 active:scale-[.98]"
        @click="emit('reset')"
      >
        <Icon name="refresh" class="h-3.5 w-3.5" /> Resetar Dados Demo
      </button>
    </footer>
  </div>
</template>