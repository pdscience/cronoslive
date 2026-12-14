<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import Icon from './Icon.vue'
import TimelineCard from './TimelineCard.vue'
import { formatAge, formatDateLong, todayISO, daysUntilISO, nextAnnualDate, parseLocal } from '../lib/format.js'

const props = defineProps({
  timelines: { type: Array, required: true },
  session: { type: Object, default: null },
  cloudConfigured: { type: Boolean, default: false },
})
const emit = defineEmits(['open', 'create', 'reset', 'quick-add', 'login'])

const isGuest = computed(() => !props.session)
const ownTimelines = computed(() => props.timelines.filter(t => !String(t.id || '').startsWith('demo-')))
const demoTimelines = computed(() => props.timelines.filter(t => String(t.id || '').startsWith('demo-')))
const heroTimeline = computed(() => demoTimelines.value.find(t => t.mode === 'childhood') || demoTimelines.value[0])
const heroAgeLabel = computed(() => {
  const t = heroTimeline.value
  if (!t?.childBirthDate) return ''
  return `${t.childName || 'Criança'} · ${formatAge(t.childBirthDate, todayISO())}`
})

const LANDING_MODES = [
  {
    id: 'memories', icon: 'heart', iconClass: 'bg-amber-600', title: 'Memórias Pessoais',
    desc: 'Casais, viagens e família: cada momento com música, lugar e um carinho privado — sem contador de vaidade.',
    ideal: 'Viagens · relacionamentos · família',
  },
  {
    id: 'childhood', icon: 'baby', iconClass: 'bg-emerald-600', title: 'Infância & Família',
    desc: 'Diário do bebê com idade calculada em cada foto, selos de marcos e próximos aniversários avisados para você.',
    ideal: 'Primeiros anos · marcos · familiares',
  },
  {
    id: 'evolution', icon: 'activity', iconClass: 'bg-sky-600', title: 'Evolução / Profissional',
    desc: 'Clínicas e profissionais documentando etapas com antes/depois interativo e observação técnica em cada fase.',
    ideal: 'Clínicas · pacientes · tratamentos',
  },
]

/* --- Hoje na sua história (somente timelines do usuário logado) --- */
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
  return ownTimelines.value.flatMap(t =>
    (t.moments || []).filter(m => m.date?.slice(5) === md && m.date !== today).map(m => ({ t, m }))
  ).slice(0, 3)
})
const upcomingCapsules = computed(() =>
  ownTimelines.value.flatMap(t =>
    (t.moments || []).filter(m => m.lockDate && daysUntilISO(m.lockDate) > 0)
      .map(m => ({ t, m, days: daysUntilISO(m.lockDate) }))
  ).sort((a, b) => a.days - b.days).slice(0, 3)
)
const upcomingBirthdays = computed(() =>
  ownTimelines.value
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
  ownTimelines.value.flatMap(t =>
    (t.moments || []).flatMap(m => (m.messages || []).map(msg => ({ t, m, msg })))
  ).sort((a, b) => String(b.msg.at || '').localeCompare(String(a.msg.at || ''))).slice(0, 3)
)
const newMessagesCount = computed(() => {
  if (!lastVisit.value) return 0
  return ownTimelines.value.reduce((acc, t) =>
    acc + (t.moments || []).reduce((a2, m) =>
      a2 + (m.messages || []).filter(msg => String(msg.at || '') > lastVisit.value).length, 0), 0)
})

/* Avisos do navegador (opt-in): recados novos enquanto o app está aberto */
const notifPermission = ref(typeof Notification !== 'undefined' ? Notification.permission : 'unsupported')
const lastNotifiedCount = ref(0)
async function enableNotifications() {
  try { notifPermission.value = await Notification.requestPermission() }
  catch { notifPermission.value = 'denied' }
}
watch(newMessagesCount, (count) => {
  if (count > 0 && notifPermission.value === 'granted' && count !== lastNotifiedCount.value) {
    lastNotifiedCount.value = count
    try {
      new Notification('CronosLive', {
        body: count === 1 ? 'Você tem um recado novo no Livro de Visitas.' : `Você tem ${count} recados novos no Livro de Visitas.`,
      })
    } catch { /* sem suporte */ }
  }
})

function primaryCta() {
  if (props.cloudConfigured && !props.session) emit('login')
  else emit('create')
}
</script>

<template>
  <div class="mx-auto w-full max-w-6xl px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
    <!-- ============ LANDING (visitante não logado) ============ -->
    <template v-if="isGuest">
      <section class="animate-fade-up grid items-center gap-10 lg:grid-cols-2">
        <div>
          <p class="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-stone-500 ring-1 ring-stone-200">
            <Icon name="shield" class="h-3.5 w-3.5 text-amber-600" /> Privado por design
          </p>
          <h1 class="mt-5 font-serif text-5xl font-medium leading-[1.05] tracking-tight text-stone-900 sm:text-6xl">
            Guarde o que importa.<br />
            <span class="text-amber-700">Compartilhe só com quem importa.</span>
          </h1>
          <p class="mt-5 max-w-lg text-[17px] leading-relaxed text-stone-500">
            O CronosLive transforma fotos em microsites de linha do tempo — diários de viagem, primeiros anos do bebê
            ou evolução de um tratamento — compartilhados por um único link, com PIN, cápsula do tempo e recados da família.
            Sem feed, sem algoritmo, sem métricas de vaidade.
          </p>
          <div class="mt-7 flex flex-wrap gap-3">
            <button class="inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-stone-900/15 transition hover:bg-stone-800 active:scale-[.98]" @click="primaryCta">
              <Icon name="sparkles" class="h-4.5 w-4.5 text-amber-400" />
              {{ cloudConfigured ? 'Entrar e criar minha timeline' : 'Criar minha timeline grátis' }}
            </button>
            <a href="#exemplos" class="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3.5 text-[15px] font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-[.98]">
              Explorar exemplos
            </a>
          </div>
          <ul class="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium text-stone-500">
            <li class="inline-flex items-center gap-1.5"><Icon name="lock" class="h-4 w-4 text-amber-600" /> PIN opcional</li>
            <li class="inline-flex items-center gap-1.5"><Icon name="clock" class="h-4 w-4 text-emerald-600" /> Cápsula do tempo</li>
            <li class="inline-flex items-center gap-1.5"><Icon name="message" class="h-4 w-4 text-sky-600" /> Recados privados</li>
            <li class="inline-flex items-center gap-1.5"><Icon name="share" class="h-4 w-4 text-stone-400" /> Link + QR Code</li>
          </ul>
        </div>

        <div class="relative">
          <img
            v-if="heroTimeline?.cover"
            :src="heroTimeline.cover"
            :alt="heroTimeline.title"
            class="h-[420px] w-full rounded-[2rem] object-cover shadow-[0_24px_60px_rgba(28,25,23,0.18)] ring-1 ring-stone-200"
          />
          <div class="absolute inset-0 rounded-[2rem] bg-gradient-to-t from-black/25 via-transparent to-transparent" />
          <span v-if="heroAgeLabel" class="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg">
            <Icon name="baby" class="h-3.5 w-3.5" /> {{ heroAgeLabel }} · idade automática
          </span>
          <span class="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-bold text-stone-700 shadow-lg backdrop-blur">
            <Icon name="heart" class="h-3.5 w-3.5 text-amber-600" /> Carinho privado, sem números públicos
          </span>
          <span class="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-stone-900/90 px-3 py-1.5 text-[11px] font-bold text-white shadow-lg backdrop-blur">
            <Icon name="lock" class="h-3.5 w-3.5" /> Cápsula do Tempo
          </span>
        </div>
      </section>

      <!-- 3 modos -->
      <section class="mt-16">
        <h2 class="font-serif text-3xl font-medium text-stone-900">Três jeitos de contar uma história</h2>
        <div class="mt-6 grid gap-5 md:grid-cols-3">
          <article v-for="m in LANDING_MODES" :key="m.id" class="rounded-3xl bg-white p-6 ring-1 ring-stone-200 shadow-[0_2px_20px_rgba(28,25,23,0.05)] transition hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(28,25,23,0.10)]">
            <span class="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-md" :class="m.iconClass">
              <Icon :name="m.icon" class="h-6 w-6" />
            </span>
            <h3 class="mt-4 font-serif text-xl font-medium text-stone-900">{{ m.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-stone-500">{{ m.desc }}</p>
            <p class="mt-4 border-t border-stone-100 pt-3 text-xs font-semibold text-stone-400">{{ m.ideal }}</p>
          </article>
        </div>
      </section>

      <!-- Como funciona -->
      <section class="mt-16">
        <h2 class="font-serif text-3xl font-medium text-stone-900">Como funciona</h2>
        <div class="mt-6 grid gap-5 md:grid-cols-3">
          <div class="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
            <span class="font-serif text-4xl font-semibold text-amber-600/80">1</span>
            <h3 class="mt-2 text-[15px] font-bold text-stone-900">Crie em um minuto</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-stone-500">Escolha o modo, dê um título e — se quiser — proteja com PIN de 4 dígitos.</p>
          </div>
          <div class="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
            <span class="font-serif text-4xl font-semibold text-emerald-600/80">2</span>
            <h3 class="mt-2 text-[15px] font-bold text-stone-900">Guarde cada momento</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-stone-500">Até 4 fotos, nota de voz, música e marcos. A data organiza tudo sozinha.</p>
          </div>
          <div class="rounded-3xl bg-white p-6 ring-1 ring-stone-200">
            <span class="font-serif text-4xl font-semibold text-sky-600/80">3</span>
            <h3 class="mt-2 text-[15px] font-bold text-stone-900">Compartilhe e receba</h3>
            <p class="mt-1.5 text-sm leading-relaxed text-stone-500">Um link (ou QR Code) para a família — que deixa recados no Livro de Visitas.</p>
          </div>
        </div>
      </section>

      <!-- Privacidade -->
      <section class="mt-16 grid gap-8 rounded-[2rem] bg-stone-900 p-8 text-white sm:p-10 md:grid-cols-2">
        <div>
          <h2 class="font-serif text-3xl font-medium leading-snug">Nada de redes sociais.<br />Só a sua história.</h2>
          <p class="mt-3 max-w-md text-[15px] leading-relaxed text-white/70">
            Sem feed público, sem algoritmo decidindo o que mostrar, sem curtidas contadas.
            Seu link, suas regras — e você pode mudar de ideia quando quiser.
          </p>
        </div>
        <ul class="space-y-3 self-center text-[15px]">
          <li class="flex items-start gap-2.5"><Icon name="check" class="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /> PIN e validade configuráveis a qualquer momento</li>
          <li class="flex items-start gap-2.5"><Icon name="check" class="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /> Desative o link quando quiser — você continua vendo tudo</li>
          <li class="flex items-start gap-2.5"><Icon name="check" class="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /> Cápsulas do tempo que só abrem na data combinada</li>
          <li class="flex items-start gap-2.5"><Icon name="check" class="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /> Backup dos seus dados em um clique</li>
        </ul>
      </section>
    </template>

    <!-- ============ ÁREA DO CRIADOR (logado) ============ -->
    <template v-else>
      <div class="animate-fade-up">
        <p class="text-[11px] font-bold uppercase tracking-[0.22em] text-stone-400">Área privada do criador</p>
        <h1 class="mt-2 font-serif text-4xl font-medium tracking-tight text-stone-900 sm:text-5xl">Minhas Timelines</h1>
        <p class="mt-3 max-w-xl text-[15px] leading-relaxed text-stone-500">
          Álbuns vivos, sem feed público, sem algoritmos e sem métricas de vaidade.
          Você cria, escolhe quem recebe o link — e só.
        </p>
        <p class="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-600/20">
          <Icon name="shield" class="h-3.5 w-3.5" /> Conectado · suas timelines salvas na sua conta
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
            <button
              v-if="notifPermission === 'default'"
              class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-semibold text-stone-600 ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-[.98]"
              @click="enableNotifications"
            >
              <Icon name="message" class="h-4 w-4 text-emerald-600" /> Avisar recados novos
            </button>
            <button class="inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white shadow transition hover:bg-stone-800 active:scale-[.98]" @click="emit('quick-add')">
              <Icon name="plus" class="h-4 w-4" /> Registrar momento
            </button>
          </div>
        </div>

        <div class="grid gap-px bg-stone-100 md:grid-cols-3">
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
    </template>

    <!-- Suas timelines (logado: sempre; visitante: só as criadas neste navegador) -->
    <section v-if="session || ownTimelines.length" class="mt-12">
      <div class="flex flex-wrap items-end justify-between gap-2">
        <h2 class="font-serif text-3xl font-medium text-stone-900">{{ session ? 'Minhas timelines' : 'Suas timelines neste navegador' }}</h2>
        <p v-if="!session" class="text-sm text-stone-400">Salvas só aqui — entre para guardar na nuvem.</p>
      </div>
      <div class="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <TimelineCard v-for="t in ownTimelines" :key="t.id" :timeline="t" @open="(tl, m) => emit('open', tl, m)" />
        <button
          class="animate-fade-up flex min-h-[340px] flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-stone-300 bg-white/50 p-8 text-center transition hover:border-amber-600/50 hover:bg-amber-50/40 active:scale-[.99]"
          @click="emit('create')"
        >
          <span class="flex h-14 w-14 items-center justify-center rounded-full bg-amber-600 text-white shadow-lg shadow-amber-600/25">
            <Icon name="plus" class="h-7 w-7" />
          </span>
          <span class="font-serif text-xl font-medium text-stone-900">Criar Nova Timeline</span>
          <span class="max-w-[240px] text-sm leading-relaxed text-stone-500">Memórias, evolução profissional ou infância & família — com PIN opcional de 4 dígitos.</span>
        </button>
      </div>
    </section>

    <!-- Exemplos -->
    <section id="exemplos" class="mt-16 scroll-mt-24">
      <div class="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 class="font-serif text-3xl font-medium text-stone-900">{{ session ? 'Exemplos para explorar' : 'Explore três exemplos vivos' }}</h2>
          <p class="mt-1.5 max-w-xl text-sm leading-relaxed text-stone-500">Abra no modo Visitante para ver exatamente o que quem recebe seu link vê — e edite à vontade: são demonstrações deste navegador.</p>
        </div>
      </div>
      <div class="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <TimelineCard v-for="t in demoTimelines" :key="t.id" :timeline="t" @open="(tl, m) => emit('open', tl, m)" />
      </div>
    </section>

    <!-- CTA final (visitante) -->
    <section v-if="isGuest" class="mt-16 rounded-[2rem] bg-stone-900 px-8 py-12 text-center text-white sm:px-12">
      <h2 class="font-serif text-3xl font-medium leading-snug sm:text-4xl">Comece pela sua primeira memória.</h2>
      <p class="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-white/70">Leva um minuto para criar — e ela fica guardada para quem você ama, fora das redes sociais.</p>
      <button class="mt-7 inline-flex items-center gap-2 rounded-full bg-amber-600 px-7 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-amber-600/25 transition hover:bg-amber-700 active:scale-[.98]" @click="primaryCta">
        <Icon name="sparkles" class="h-4.5 w-4.5" />
        {{ cloudConfigured ? 'Entrar e criar minha timeline' : 'Criar minha timeline grátis' }}
      </button>
    </section>

    <!-- Captura rápida flutuante (logado) -->
    <button
      v-if="session"
      class="fixed bottom-5 right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-stone-900 text-white shadow-xl shadow-stone-900/25 transition hover:bg-stone-800 active:scale-95"
      aria-label="Registrar momento"
      title="Registrar momento"
      @click="emit('quick-add')"
    >
      <Icon name="plus" class="h-6 w-6" />
    </button>

    <footer class="mt-16 flex flex-col items-center gap-4 border-t border-stone-200 pt-8 text-center sm:flex-row sm:justify-between sm:text-left">
      <div>
        <p class="text-sm font-medium text-stone-700">CronosLive <span class="text-stone-400">· MemóriaViva</span></p>
        <p class="mt-0.5 text-xs leading-relaxed text-stone-400">
          {{ session ? 'Suas timelines da nuvem ficam na sua conta; as de exemplo, neste navegador. Nada é publicado em feeds.' : 'As timelines de exemplo ficam salvas neste navegador. Entre para guardar as suas na nuvem, com privacidade.' }}
        </p>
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