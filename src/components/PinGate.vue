<script setup>
import { nextTick, ref } from 'vue'
import Icon from './Icon.vue'

const props = defineProps({
  timeline: { type: Object, required: true },
  hint: { type: String, default: '' },
  verifyPin: { type: Function, default: null },
})
const emit = defineEmits(['unlocked', 'back'])

const digits = ref(['', '', '', ''])
const inputs = ref([])
const error = ref('')
const busy = ref(false)
const shaking = ref(false)

const ACCENT = {
  memories: { circle: 'bg-amber-600 shadow-amber-600/25', btn: 'bg-amber-600 hover:bg-amber-700', focus: 'focus:border-amber-600 focus:ring-amber-600/15' },
  evolution: { circle: 'bg-sky-600 shadow-sky-600/25', btn: 'bg-sky-600 hover:bg-sky-700', focus: 'focus:border-sky-600 focus:ring-sky-600/15' },
  childhood: { circle: 'bg-emerald-600 shadow-emerald-600/25', btn: 'bg-emerald-600 hover:bg-emerald-700', focus: 'focus:border-emerald-600 focus:ring-emerald-600/15' },
}
const accent = ACCENT[props.timeline.mode] || ACCENT.memories

async function focusAt(i) {
  await nextTick()
  inputs.value[i]?.focus()
}
function onInput(i, e) {
  const v = e.target.value.replace(/\D/g, '')
  digits.value[i] = v.slice(-1)
  error.value = ''
  if (v && i < 3) focusAt(i + 1)
  if (digits.value.every(d => d)) submit()
}
function onKeydown(i, e) {
  if (e.key === 'Backspace' && !digits.value[i] && i > 0) focusAt(i - 1)
}
function onPaste(e) {
  const text = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4)
  if (!text) return
  e.preventDefault()
  digits.value = [text[0] || '', text[1] || '', text[2] || '', text[3] || '']
  error.value = ''
  if (text.length === 4) submit()
  else focusAt(Math.min(text.length, 3))
}
async function submit() {
  if (busy.value) return
  const entered = digits.value.join('')
  busy.value = true
  let ok = false
  try { ok = props.verifyPin ? await props.verifyPin(entered) : entered === props.timeline.pin } catch { ok = false }
  busy.value = false
  if (ok) {
    emit('unlocked')
  } else {
    error.value = 'PIN incorreto. Confira os 4 dígitos e tente novamente.'
    shaking.value = true
    digits.value = ['', '', '', '']
    setTimeout(() => { shaking.value = false }, 500)
    focusAt(0)
  }
}
</script>

<template>
  <div class="mx-auto flex w-full max-w-md flex-col items-center px-5 py-16 text-center sm:py-24">
    <button class="mb-10 inline-flex items-center gap-2 self-start text-sm font-semibold text-stone-500 transition hover:text-stone-900" @click="emit('back')">
      <Icon name="arrowLeft" class="h-4 w-4" /> Voltar
    </button>

    <div class="w-full rounded-[2rem] bg-white p-8 shadow-[0_16px_50px_rgba(28,25,23,0.08)] ring-1 ring-stone-200 sm:p-10" :class="shaking ? 'animate-shake' : ''">
      <span
        class="mx-auto flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lg"
        :class="accent.circle"
      >
        <Icon name="lock" class="h-7 w-7" />
      </span>
      <p class="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-stone-400">Timeline protegida</p>
      <h2 class="mt-2 font-serif text-2xl font-medium leading-snug text-stone-900">{{ timeline.title }}</h2>
      <p class="mt-2 text-sm leading-relaxed text-stone-500">Digite o PIN de 4 dígitos para revelar os momentos desta história.</p>

      <div class="mt-7 flex justify-center gap-3" @paste="onPaste">
        <input
          v-for="(_, i) in 4" :key="i"
          ref="inputs"
          v-model="digits[i]"
          type="password" inputmode="numeric" autocomplete="one-time-code"
          aria-label="Dígito do PIN"
          class="h-16 w-14 rounded-2xl border border-stone-200 bg-stone-50 text-center text-2xl font-bold text-stone-900 caret-transparent outline-none transition focus:bg-white"
          :class="[
            accent.focus,
            error ? 'border-red-300' : '',
          ]"
          @input="onInput(i, $event)"
          @keydown="onKeydown(i, $event)"
          @focus="$event.target.select()"
        />
      </div>

      <p v-if="error" class="animate-fade-in mt-4 text-sm font-medium text-red-500">{{ error }}</p>
      <p v-if="hint" class="mt-4 text-xs font-medium text-stone-400">{{ hint }}</p>

      <button
        class="mt-7 w-full rounded-full px-5 py-3 text-sm font-semibold text-white transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
        :class="accent.btn"
        :disabled="busy || digits.some(d => !d)"
        @click="submit"
      >
        {{ busy ? 'Verificando…' : 'Desbloquear timeline' }}
      </button>
      <p class="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
        <Icon name="shield" class="h-3.5 w-3.5" /> Acesso privado — nenhum conteúdo é exibido antes do PIN.
      </p>
    </div>
  </div>
</template>