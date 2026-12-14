<script setup>
import { ref } from 'vue'
import Icon from './Icon.vue'
import { supabase } from '../services/mediaAndDb.js'

const emit = defineEmits(['close', 'sent', 'error'])
const email = ref('')
const busy = ref(false)
const localError = ref('')

async function submit() {
  localError.value = ''
  const value = email.value.trim()
  if (!value || !value.includes('@')) { localError.value = 'Digite um e-mail válido.'; return }
  if (!supabase) { localError.value = 'Supabase não configurado neste ambiente.'; return }
  busy.value = true
  const { error } = await supabase.auth.signInWithOtp({
    email: value,
    options: { emailRedirectTo: `${location.origin}${location.pathname}` },
  })
  busy.value = false
  if (error) { localError.value = 'Não foi possível enviar o link. Tente novamente.'; return }
  emit('sent', value)
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/45 backdrop-blur-sm animate-fade-in sm:items-center sm:p-6" @click.self="emit('close')">
    <div class="animate-pop w-full max-w-md rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8" role="dialog" aria-modal="true" aria-label="Entrar no CronosLive">
      <div class="flex items-start justify-between">
        <div>
          <h2 class="font-serif text-2xl font-medium text-stone-900">Entrar</h2>
          <p class="mt-1 text-sm leading-relaxed text-stone-500">Receba um link mágico no seu e-mail — sem senha para lembrar.</p>
        </div>
        <button class="rounded-full bg-stone-100 p-2 text-stone-500 transition hover:bg-stone-200 hover:text-stone-900" aria-label="Fechar" @click="emit('close')">
          <Icon name="x" class="h-4 w-4" />
        </button>
      </div>

      <form class="mt-6 space-y-4" @submit.prevent="submit">
        <div>
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="auth-email">E-mail</label>
          <input
            id="auth-email" v-model="email" type="email" autocomplete="email" placeholder="voce@email.com"
            class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:border-amber-600 focus:bg-white focus:ring-4 focus:ring-amber-600/10"
          />
        </div>
        <p v-if="localError" class="animate-fade-in rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 ring-1 ring-red-100">{{ localError }}</p>
        <button
          type="submit" :disabled="busy"
          class="w-full rounded-full bg-stone-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-stone-800 active:scale-[.98] disabled:opacity-50"
        >
          {{ busy ? 'Enviando…' : 'Enviar link mágico' }}
        </button>
        <p class="text-center text-[11px] leading-relaxed text-stone-400">Suas timelines da nuvem aparecem vinculadas à sua conta. Sem configurar o Supabase, o app continua no modo demo local.</p>
      </form>
    </div>
  </div>
</template>