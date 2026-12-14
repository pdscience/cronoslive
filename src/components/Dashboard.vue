<script setup>
import { computed, onMounted, ref } from 'vue'
import Icon from './Icon.vue'
import { formatAge, formatDateLong, todayISO, daysUntilISO, nextAnnualDate, parseLocal } from '../lib/format.js'

const props = defineProps({ timelines: { type: Array, required: true } })
const emit = defineEmits(['open', 'create', 'reset', 'quick-add'])

const MODE = {
  memories: { label: 'Memórias Pessoais', badge: 'bg-amber-600', soft: 'bg-amber-50 text-amber-700 ring-amber-600/20', icon: 'heart' },
  evolution: { label: 'Evolução / Profissional', badge: 'bg-sky-600', soft: 'bg-sky-50 text-sky-700 ring-sky-600/20', icon: 'activity' },
  childhood: { label: 'Infância & Família', badge: 'bg-emerald-600', soft: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20', icon: 'baby' },
}
function fmtDate(iso) {
  if (!iso) return ''
  return new Date(iso + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
}

/* --- Hoje na sua história: neste dia, próximos marcos/cápsulas, recados --- */

const today = todayISO()
const lastVisit = ref('')
onMounted(() => {
  try {
    lastVisit.value = localStorage.getItem('cronoslive-last-visit') || ''
    localStorage.setItem('cronoslive-last-visit', new Date().toISOString())
  } catch { /* sem armazenamento */ }
})
function initials(name) {
  return (name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?'
}
function yearsAgo(iso) {
  return parseLocal(today).getFullYear() - parseLocal(iso).getFullYear()
}
const thisDay = computed(() => {
  const md = today.slice(5)
  return props.timelines.flatMap(t =>
    (t.moments || []).filter(m => m.date?.slice(5) === md && m.date !== today).map(m => ({ t, m }))
  ).slice(0, 3)
})
const upcomingCapsules = computed(() =>
  props.timelines.flatMap(t =>
    (t.moments || []).filter(m => m.lockDate && daysUntilISO(m.lockDate) > 0)
      .map(m => ({ t, m, days: daysUntilISO(m.lockDate) }))
  ).sort((a, b) => a.days - b.days).slice(0, 3)
)
const upcomingBirthdays = computed(() =>
  props.timelines
    .filter(t => t.mode === 'childhood' && t.childBirthDate)
    .map(t => {
      const date = nextAnnualDate(t.childBirthDate)
      return { t, date, days: daysUntilISO(date), turning: parseLocal(date).getFullYear() - parseLocal(t.childBirthDate).getFullYear() }
    })
    .filter(x => x.days <= 30)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3)
)
const recentMessages = computed(() =>
  props.timelines.flatMap(t =>
    (t.moments || []).flatMap(m => (m.messages || []).map(msg => ({ t, m, msg })))
  ).sort((a, b) => String(b.msg.at || '').localeCompare(String(a.msg.at || ''))).slice(0, 3)
)
const newMessagesCount = computed(() => {
  if (!lastVisit.value) return 0
  return props.timelines.reduce((acc, t) =>
    acc + (t.moments || []).reduce((a2, m) =>
      a2 + (m.messages || []).filter(msg => String(msg.at || '') > lastVisit.value).length, 0), 0)
})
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

    <!-- Hoje na sua história -->
    <section class="animate-fade-up mt-10 overflow-hidden rounded-[2rem] bg-white shadow-[0_2px_20px_rgba(28,25,23,0.05)] ring-1 ring-stone-200" style="animation-delay:60ms" aria-label="Hoje na sua história">
      <div class="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-6 py-5">
        <div>
          <h2 class="font-serif text-2xl font-medium text-stone-900">Hoje na sua história</h2>
          <p class="mt-0.5 text-sm text-stone-500">Neste dia, próximos marcos e recados de quem você ama.</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span v-if="newMessagesCount" class="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-600/20">
            <Icon name="message" class="h-3.5 w-3.5" /> {{ newMessagesCount }} {{ newMessagesCount === 1 ? 'recado novo' : 'recados novos' }}
          </span>
          <button class="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-stone-800 active:scale-[.98]" @click="emit('quick-add')">
            <Icon name="plus" class="h-4 w-4" /> Registrar momento
          </button>
        </div>
      </div>

      <div class="grid gap-px bg-stone-100 md:grid-cols-3">
        <!-- Neste dia -->
        <div class="bg-white p-5">
          <h3 class="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-stone-400">
            <Icon name="calendar" class="h-4 w-4 text-amber-600" /> Neste dia
          </h3>
          <div v-if="thisDay.length" class="mt-3 space-y-1.5">
            <button
              v-for="item in thisDay" :key="item.m.id"
              class="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-stone-50 active:scale-[.99]"
              @click="emit('open', item.t, 'creator', item.m.id)"
            >
              <img :src="item.m.image || item.t.cover" :alt="item.m.title" class="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-stone-200" loading="lazy" />
              <span class="min-w-0">
                <span class="block truncate text-sm font-bold text-stone-900">{{ item.m.title }}</span>
                <span class="block truncate text-xs text-stone-400">{{ item.t.title }} · há {{ yearsAgo(item.m.date) }} {{ yearsAgo(item.m.date) === 1 ? 'ano' : 'anos' }}</span>
              </span>
            </button>
          </div>
          <p v-else class="mt-3 text-sm leading-relaxed text-stone-400">Nenhuma memória de anos anteriores cai exatamente hoje. Que tal guardar o momento de hoje em uma delas?</p>
        </div>

        <!-- Próximos marcos e cápsulas -->
        <div class="bg-white p-5">
          <h3 class="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-stone-400">
            <Icon name="clock" class="h-4 w-4 text-emerald-600" /> Próximos marcos
          </h3>
          <div v-if="upcomingCapsules.length || upcomingBirthdays.length" class="mt-3 space-y-1.5">
            <button
              v-for="item in upcomingCapsules" :key="'cap-' + item.m.id"
              class="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-stone-50 active:scale-[.99]"
              @click="emit('open', item.t, 'creator', item.m.id)"
            >
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-stone-800 text-white"><Icon name="lock" class="h-5 w-5" /></span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-bold text-stone-900">{{ item.m.title }}</span>
                <span class="block truncate text-xs text-stone-400">Cápsula abre em {{ formatDateLong(item.m.lockDate) }} · em {{ item.days }} {{ item.days === 1 ? 'dia' : 'dias' }}</span>
              </span>
            </button>
            <button
              v-for="item in upcomingBirthdays" :key="'bday-' + item.t.id"
              class="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-stone-50 active:scale-[.99]"
              @click="emit('open', item.t, 'creator')"
            >
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white"><Icon name="baby" class="h-5 w-5" /></span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-bold text-stone-900">{{ item.t.childName || 'Criança' }} faz {{ item.turning }} {{ item.turning === 1 ? 'ano' : 'anos' }}</span>
                <span class="block truncate text-xs text-stone-400">{{ formatDateLong(item.date) }} · em {{ item.days }} {{ item.days === 1 ? 'dia' : 'dias' }}</span>
              </span>
            </button>
          </div>
          <p v-else class="mt-3 text-sm leading-relaxed text-stone-400">Nenhum aniversário ou cápsula nos próximos 30 dias.</p>
        </div>

        <!-- Recados recentes -->
        <div class="bg-white p-5">
          <h3 class="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-stone-400">
            <Icon name="message" class="h-4 w-4 text-sky-600" /> Recados recentes
          </h3>
          <div v-if="recentMessages.length" class="mt-3 space-y-1.5">
            <button
              v-for="item in recentMessages" :key="item.msg.id"
              class="flex w-full items-start gap-3 rounded-2xl p-2 text-left transition hover:bg-stone-50 active:scale-[.99]"
              @click="emit('open', item.t, 'creator', item.m.id)"
            >
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-[11px] font-bold text-stone-600 ring-1 ring-stone-200">{{ initials(item.msg.author) }}</span>
              <span class="min-w-0">
                <span class="block truncate text-sm font-bold text-stone-900">{{ item.msg.author }} <span class="font-medium text-stone-400">· {{ item.t.title }}</span></span>
                <span class="block line-clamp-2 text-sm leading-snug text-stone-500">“{{ item.msg.text }}”</span>
              </span>
            </button>
          </div>
          <p v-else class="mt-3 text-sm leading-relaxed text-stone-400">Nenhum recado no Livro de Visitas ainda. Compartilhe um link e veja o que acontece.</p>
        </div>
      </div>
    </section>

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