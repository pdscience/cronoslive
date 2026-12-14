<script setup>
import { computed, onMounted, ref } from 'vue'
import QRCode from 'qrcode'
import Icon from './Icon.vue'

const props = defineProps({
  timeline: { type: Object, required: true },
  canManage: { type: Boolean, default: false },
})
const emit = defineEmits(['close', 'copy', 'save-settings', 'export'])

const shareUrl = computed(() => `${location.origin}${location.pathname}#/timeline/${props.timeline.slug || props.timeline.id}`)
const whatsappUrl = computed(() =>
  `https://wa.me/?text=${encodeURIComponent(`Olha esta timeline que preparei para você: “${props.timeline.title}” ${shareUrl.value}`)}`
)

const qrData = ref('')
onMounted(async () => {
  try {
    qrData.value = await QRCode.toDataURL(shareUrl.value, { width: 280, margin: 2 })
  } catch {
    qrData.value = ''
  }
})

const hasExistingPin = computed(() => Boolean(props.timeline.pin || props.timeline.hasPin))
const active = ref(props.timeline.linkActive !== false)
const expiresAt = ref(props.timeline.linkExpiresAt || '')
const pinEnabled = ref(hasExistingPin.value)
const newPin = ref('')
const error = ref('')

function onPinInput(e) {
  newPin.value = e.target.value.replace(/\D/g, '').slice(0, 4)
}
function save() {
  error.value = ''
  if (pinEnabled.value && newPin.value && !/^\d{4}$/.test(newPin.value)) {
    error.value = 'O novo PIN precisa ter exatamente 4 dígitos.'
    return
  }
  if (pinEnabled.value && !hasExistingPin.value && !newPin.value) {
    error.value = 'Defina um PIN de 4 dígitos ou desative a opção.'
    return
  }
  emit('save-settings', {
    active: active.value,
    expiresAt: expiresAt.value || null,
    // null = sem PIN · '__keep__' = manter o atual · '1234' = trocar
    pin: !pinEnabled.value ? null : newPin.value ? newPin.value : '__keep__',
  })
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/45 backdrop-blur-sm animate-fade-in sm:items-center sm:p-6" @click.self="emit('close')">
    <div class="animate-pop max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8" role="dialog" aria-modal="true" aria-label="Compartilhar timeline">
      <div class="flex items-start justify-between">
        <div>
          <h2 class="font-serif text-2xl font-medium text-stone-900">Compartilhar</h2>
          <p class="mt-1 line-clamp-1 text-sm text-stone-500">{{ timeline.title }}</p>
        </div>
        <button class="rounded-full bg-stone-100 p-2 text-stone-500 transition hover:bg-stone-200 hover:text-stone-900" aria-label="Fechar" @click="emit('close')">
          <Icon name="x" class="h-4 w-4" />
        </button>
      </div>

      <!-- Link -->
      <div class="mt-6 flex gap-2">
        <input :value="shareUrl" readonly aria-label="Link da timeline" class="min-w-0 flex-1 truncate rounded-full border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-600 outline-none" @click="$event.target.select()" />
        <button class="inline-flex shrink-0 items-center gap-2 rounded-full bg-stone-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 active:scale-[.98]" @click="emit('copy')">
          <Icon name="copy" class="h-4 w-4" /> Copiar
        </button>
      </div>

      <div class="mt-4 grid grid-cols-2 gap-3">
        <a
          :href="whatsappUrl" target="_blank" rel="noopener noreferrer"
          class="inline-flex items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[.98]"
        >
          <Icon name="message" class="h-4 w-4" /> WhatsApp
        </a>
        <button
          v-if="canManage"
          class="inline-flex items-center justify-center gap-2 rounded-full bg-white px-4 py-3 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-50 active:scale-[.98]"
          @click="emit('export')"
        >
          <Icon name="image" class="h-4 w-4" /> Backup (.json)
        </button>
        <div v-else class="flex items-center justify-center rounded-full bg-stone-50 px-4 py-3 text-xs font-medium text-stone-400 ring-1 ring-stone-200">
          Link privado · sem feed público
        </div>
      </div>

      <!-- QR Code -->
      <div class="mt-6 flex flex-col items-center rounded-3xl bg-stone-50 p-5 ring-1 ring-stone-200/70">
        <img v-if="qrData" :src="qrData" alt="QR Code para abrir esta timeline" class="h-44 w-44 rounded-xl bg-white p-1 ring-1 ring-stone-200" />
        <div v-else class="flex h-44 w-44 items-center justify-center rounded-xl bg-white text-xs text-stone-400 ring-1 ring-stone-200">Gerando QR…</div>
        <p class="mt-3 text-center text-xs leading-relaxed text-stone-500">Aponte a câmera do celular para abrir a timeline.<br />Perfeito para convite impresso ou presente.</p>
      </div>

      <!-- Gerenciar link (somente criador) -->
      <form v-if="canManage" class="mt-6 space-y-4 border-t border-stone-100 pt-6" @submit.prevent="save">
        <h3 class="text-xs font-bold uppercase tracking-[0.18em] text-stone-400">Gerenciar acesso</h3>

        <div class="flex items-center justify-between rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <span class="text-sm font-semibold text-stone-800">Link ativo</span>
          <button
            type="button" role="switch" :aria-checked="active" aria-label="Link ativo"
            class="relative h-7 w-12 shrink-0 rounded-full transition"
            :class="active ? 'bg-stone-900' : 'bg-stone-300'"
            @click="active = !active"
          >
            <span class="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all" :class="active ? 'left-6' : 'left-1'" />
          </button>
        </div>
        <p v-if="!active" class="animate-fade-in -mt-2 text-xs font-medium text-red-500">Visitantes verão “link indisponível”. Você, criador, continua vendo tudo.</p>

        <div>
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="share-expires">Expira em <span class="font-semibold normal-case tracking-normal text-stone-400">(opcional)</span></label>
          <input id="share-expires" v-model="expiresAt" type="date" class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition focus:border-amber-600 focus:bg-white focus:ring-4 focus:ring-amber-600/10" />
        </div>

        <div class="rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <div class="flex items-center justify-between">
            <span class="flex items-center gap-2 text-sm font-semibold text-stone-800">
              <Icon name="lock" class="h-4 w-4 text-stone-400" /> Proteger com PIN
            </span>
            <button
              type="button" role="switch" :aria-checked="pinEnabled" aria-label="Proteger com PIN"
              class="relative h-7 w-12 shrink-0 rounded-full transition"
              :class="pinEnabled ? 'bg-amber-600' : 'bg-stone-300'"
              @click="pinEnabled = !pinEnabled"
            >
              <span class="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all" :class="pinEnabled ? 'left-6' : 'left-1'" />
            </button>
          </div>
          <div v-if="pinEnabled" class="animate-fade-in mt-3">
            <input
              :value="newPin" type="password" inputmode="numeric" autocomplete="off"
              :placeholder="hasExistingPin ? '•••• (vazio = manter atual)' : 'Novo PIN de 4 dígitos'"
              aria-label="Novo PIN"
              class="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-center text-lg font-bold tracking-[0.4em] text-stone-900 outline-none transition focus:border-amber-600 focus:ring-4 focus:ring-amber-600/10"
              @input="onPinInput"
            />
            <p class="mt-2 text-xs text-stone-400">O PIN atual nunca é exibido — digite um novo apenas se quiser trocá-lo.</p>
          </div>
        </div>

        <p v-if="error" class="animate-fade-in rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 ring-1 ring-red-100">{{ error }}</p>

        <div class="flex gap-3">
          <button type="button" class="flex-1 rounded-full bg-stone-100 px-5 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-200 active:scale-[.98]" @click="emit('close')">Fechar</button>
          <button type="submit" class="flex-1 rounded-full bg-stone-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 active:scale-[.98]">Salvar alterações</button>
        </div>
      </form>

      <button v-else class="mt-6 w-full rounded-full bg-stone-100 px-5 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-200 active:scale-[.98]" @click="emit('close')">Fechar</button>
    </div>
  </div>
</template>