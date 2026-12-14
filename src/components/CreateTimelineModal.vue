<script setup>
import { computed, ref } from 'vue'
import Icon from './Icon.vue'
import { todayISO } from '../lib/format.js'

const emit = defineEmits(['close', 'save'])
const title = ref('')
const subtitle = ref('')
const mode = ref('memories')
const pinEnabled = ref(false)
const pin = ref('')
const childName = ref('')
const childBirthDate = ref('')
const error = ref('')

const MODES = [
  { id: 'memories', title: 'Memórias Pessoais', desc: 'Casais, viagens, família. Música, lugares e corações enviados.', icon: 'heart', ring: 'ring-amber-600 border-amber-600 bg-amber-50/60', dot: 'bg-amber-600', iconClass: 'text-amber-600' },
  { id: 'evolution', title: 'Evolução / Profissional', desc: 'Clínicas e profissionais: etapas, antes & depois e observação técnica.', icon: 'activity', ring: 'ring-sky-600 border-sky-600 bg-sky-50/60', dot: 'bg-sky-600', iconClass: 'text-sky-600' },
  { id: 'childhood', title: 'Infância & Família', desc: 'Diário do bebê: idade automática, marcos e recados da família.', icon: 'baby', ring: 'ring-emerald-600 border-emerald-600 bg-emerald-50/60', dot: 'bg-emerald-600', iconClass: 'text-emerald-600' },
]

const MS = {
  memories: { solid: 'bg-amber-600 hover:bg-amber-700', focus: 'focus:border-amber-600 focus:ring-amber-600/10' },
  evolution: { solid: 'bg-sky-600 hover:bg-sky-700', focus: 'focus:border-sky-600 focus:ring-sky-600/10' },
  childhood: { solid: 'bg-emerald-600 hover:bg-emerald-700', focus: 'focus:border-emerald-600 focus:ring-emerald-600/10' },
}
const ms = computed(() => MS[mode.value])
const isChildhood = computed(() => mode.value === 'childhood')

const canSave = computed(() =>
  title.value.trim().length > 0 &&
  (!pinEnabled.value || /^\d{4}$/.test(pin.value)) &&
  (!isChildhood.value || (childBirthDate.value && childBirthDate.value <= todayISO()))
)

function onPinInput(e) {
  pin.value = e.target.value.replace(/\D/g, '').slice(0, 4)
}
function submit() {
  error.value = ''
  if (!title.value.trim()) { error.value = 'Dê um título à sua timeline.'; return }
  if (isChildhood.value && !childBirthDate.value) { error.value = 'Informe a data de nascimento da criança para calcular as idades.'; return }
  if (isChildhood.value && childBirthDate.value > todayISO()) { error.value = 'A data de nascimento não pode ser futura.'; return }
  if (pinEnabled.value && !/^\d{4}$/.test(pin.value)) { error.value = 'O PIN precisa ter exatamente 4 dígitos.'; return }
  emit('save', {
    title: title.value.trim(),
    subtitle: subtitle.value.trim(),
    mode: mode.value,
    pin: pinEnabled.value ? pin.value : null,
    childName: isChildhood.value ? childName.value.trim() : '',
    childBirthDate: isChildhood.value ? childBirthDate.value : null,
  })
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/45 p-0 backdrop-blur-sm animate-fade-in sm:items-center sm:p-6" @click.self="emit('close')">
    <div class="animate-pop max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8" role="dialog" aria-modal="true" aria-label="Criar nova timeline">
      <div class="flex items-start justify-between">
        <div>
          <h2 class="font-serif text-2xl font-medium text-stone-900">Nova Timeline</h2>
          <p class="mt-1 text-sm text-stone-500">Uma capa editorial para a sua história.</p>
        </div>
        <button class="rounded-full bg-stone-100 p-2 text-stone-500 transition hover:bg-stone-200 hover:text-stone-900" aria-label="Fechar" @click="emit('close')">
          <Icon name="x" class="h-4 w-4" />
        </button>
      </div>

      <form class="mt-6 space-y-5" @submit.prevent="submit">
        <div>
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="ct-title">Título *</label>
          <input id="ct-title" v-model="title" type="text" placeholder="Ex.: Nossa Jornada — Ana & Pedro" class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:bg-white" :class="ms.focus" />
        </div>
        <div>
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="ct-subtitle">Subtítulo</label>
          <input id="ct-subtitle" v-model="subtitle" type="text" placeholder="Uma linha curta que apresenta a história…" class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:bg-white" :class="ms.focus" />
        </div>

        <fieldset>
          <legend class="mb-2 text-xs font-bold uppercase tracking-wider text-stone-500">Modo</legend>
          <div class="grid gap-3 sm:grid-cols-3">
            <button
              v-for="m in MODES" :key="m.id" type="button"
              class="rounded-2xl border p-4 text-left transition ring-1"
              :class="mode === m.id ? m.ring : 'border-stone-200 bg-white ring-transparent hover:border-stone-300'"
              @click="mode = m.id"
            >
              <span class="flex items-center justify-between">
                <Icon :name="m.icon" class="h-5 w-5" :class="m.iconClass" />
                <span v-if="mode === m.id" class="flex h-5 w-5 items-center justify-center rounded-full text-white" :class="m.dot"><Icon name="check" class="h-3 w-3" /></span>
              </span>
              <span class="mt-2.5 block text-sm font-bold leading-snug text-stone-900">{{ m.title }}</span>
              <span class="mt-1 block text-xs leading-relaxed text-stone-500">{{ m.desc }}</span>
            </button>
          </div>
        </fieldset>

        <!-- Campos da criança (Infância & Família) -->
        <div v-if="isChildhood" class="animate-fade-in rounded-2xl bg-emerald-50/70 p-4 ring-1 ring-emerald-600/15">
          <p class="mb-3 flex items-center gap-2 text-sm font-bold text-emerald-800">
            <Icon name="baby" class="h-4 w-4 text-emerald-600" /> Sobre a criança
          </p>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="ct-child-name">Nome da Criança</label>
              <input id="ct-child-name" v-model="childName" type="text" placeholder="Ex.: Theo" class="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10" />
            </div>
            <div>
              <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="ct-child-birth">Data de Nascimento da Criança *</label>
              <input id="ct-child-birth" v-model="childBirthDate" type="date" :max="todayISO()" class="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-[15px] text-stone-900 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10" />
            </div>
          </div>
          <p class="mt-2.5 text-xs leading-relaxed text-stone-500">A idade em cada momento (“8 meses e 14 dias”) é calculada automaticamente a partir desta data.</p>
        </div>

        <div class="rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div class="flex items-center justify-between">
            <label class="flex items-center gap-2.5 text-sm font-semibold text-stone-800" for="pin-toggle">
              <Icon name="lock" class="h-4 w-4 text-stone-400" /> Proteger com PIN de 4 dígitos
            </label>
            <button
              id="pin-toggle" type="button" role="switch" :aria-checked="pinEnabled"
              class="relative h-7 w-12 shrink-0 rounded-full transition"
              :class="pinEnabled ? ms.solid.replace(' hover:bg-amber-700','').replace(' hover:bg-sky-700','').replace(' hover:bg-emerald-700','') : 'bg-stone-300'"
              @click="pinEnabled = !pinEnabled"
            >
              <span class="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all" :class="pinEnabled ? 'left-6' : 'left-1'" />
            </button>
          </div>
          <div v-if="pinEnabled" class="animate-fade-in mt-4">
            <input
              v-model="pin" type="password" inputmode="numeric" autocomplete="off"
              placeholder="••••"
              class="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-center text-lg font-bold tracking-[0.5em] text-stone-900 outline-none transition focus:ring-4 focus:ring-stone-900/5"
              :class="ms.focus"
              @input="onPinInput"
            />
            <p class="mt-2 text-xs text-stone-400">Visitantes precisarão digitar este PIN para ver os momentos.</p>
          </div>
        </div>

        <p v-if="error" class="animate-fade-in rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 ring-1 ring-red-100">{{ error }}</p>

        <div class="flex gap-3 pt-1">
          <button type="button" class="flex-1 rounded-full bg-stone-100 px-5 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-200 active:scale-[.98]" @click="emit('close')">Cancelar</button>
          <button
            type="submit" :disabled="!canSave"
            class="flex-1 rounded-full px-5 py-3 text-sm font-semibold text-white transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
            :class="ms.solid"
          >Criar Timeline</button>
        </div>
      </form>
    </div>
  </div>
</template>