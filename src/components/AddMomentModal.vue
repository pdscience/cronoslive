<script setup>
import { computed, ref, onBeforeUnmount, onMounted } from 'vue'
import Icon from './Icon.vue'
import { DEFAULT_COVERS } from '../data/demo.js'
import { addDaysISO, todayISO } from '../lib/format.js'
import { supabase, isCloudConfigured, preparePhotoForUpload } from '../services/mediaAndDb.js'

const props = defineProps({ timeline: { type: Object, required: true } })
const emit = defineEmits(['close', 'save'])

const ACCENT = {
  memories: { solid: 'bg-amber-600 hover:bg-amber-700', badge: 'bg-amber-600', focus: 'focus:border-amber-600 focus:ring-amber-600/10', dropHover: 'hover:border-amber-600/50 hover:bg-amber-50/50' },
  evolution: { solid: 'bg-sky-600 hover:bg-sky-700', badge: 'bg-sky-600', focus: 'focus:border-sky-600 focus:ring-sky-600/10', dropHover: 'hover:border-sky-600/50 hover:bg-sky-50/50' },
  childhood: { solid: 'bg-emerald-600 hover:bg-emerald-700', badge: 'bg-emerald-600', focus: 'focus:border-emerald-600 focus:ring-emerald-600/10', dropHover: 'hover:border-emerald-600/50 hover:bg-emerald-50/50' },
}
const accent = computed(() => ACCENT[props.timeline.mode] || ACCENT.memories)
const isEvolution = computed(() => props.timeline.mode === 'evolution')
const isChildhood = computed(() => props.timeline.mode === 'childhood')

const date = ref(todayISO())
const title = ref('')
const place = ref('')
const description = ref('')
const error = ref('')
const processing = ref(false)
const cloudReady = ref(false)
const dateTouched = ref(false)
onMounted(async () => {
  if (isCloudConfigured && supabase) {
    const { data } = await supabase.auth.getSession()
    cloudReady.value = Boolean(data?.session)
  }
})

/* --- Fotos (até 4): prévia imediata via URL.createObjectURL; persistência via DataURL reduzido --- */
const MAX_PHOTOS = 4
const photos = ref([]) // [{ objectUrl, dataUrl }]

async function downscaleToDataUrl(file, maxSide = 1200) {
  const decodeUrl = URL.createObjectURL(file)
  try {
    const bitmap = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = decodeUrl
    })
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.85)
  } catch {
    return ''
  } finally {
    URL.revokeObjectURL(decodeUrl)
  }
}

async function onFiles(e) {
  const files = [...(e.target.files || [])].slice(0, MAX_PHOTOS - photos.value.length)
  e.target.value = ''
  if (!files.length) return
  processing.value = true
  for (const file of files) {
    if (!file.type.startsWith('image/')) { error.value = 'Selecione apenas arquivos de imagem.'; continue }
    const objectUrl = URL.createObjectURL(file)
    const dataUrl = (await downscaleToDataUrl(file)) || objectUrl
    let cloudFile = null
    if (cloudReady.value) {
      const prepared = await preparePhotoForUpload(file)
      cloudFile = prepared.compressedFile
      if (prepared.takenDate && !dateTouched.value) date.value = prepared.takenDate
    }
    photos.value.push({ objectUrl, dataUrl, file: cloudFile })
  }
  processing.value = false
}
function removePhoto(i) {
  const [removed] = photos.value.splice(i, 1)
  if (removed) URL.revokeObjectURL(removed.objectUrl)
}

/* --- Nota de voz (MediaRecorder, com fallback visual) --- */
const micSupported = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'
const recording = ref(false)
const recordSec = ref(0)
const audioUrl = ref('')
const audioDataUrl = ref('')
const audioDuration = ref(0)
const audioFile = ref(null)
const audioError = ref('')
let recorder = null
let stream = null
let chunks = []
let recordTimer = null

const recordLabel = computed(() => `${Math.floor(recordSec.value / 60)}:${String(recordSec.value % 60).padStart(2, '0')}`)

async function startRecording() {
  audioError.value = ''
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch {
    audioError.value = 'Microfone não disponível neste navegador ou dispositivo — você pode salvar o momento sem a nota de voz.'
    return
  }
  chunks = []
  try {
    recorder = new MediaRecorder(stream)
  } catch {
    stream.getTracks().forEach(t => t.stop())
    stream = null
    audioError.value = 'A gravação de voz não é suportada neste navegador.'
    return
  }
  recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data) }
  recorder.onstop = finishRecording
  recorder.start()
  recording.value = true
  recordSec.value = 0
  recordTimer = setInterval(() => {
    recordSec.value += 1
    if (recordSec.value >= 60) stopRecording()
  }, 1000)
}
function stopRecording() {
  if (recorder && recorder.state !== 'inactive') recorder.stop()
  else finishRecording()
}
function blobToDataUrl(blob) {
  return new Promise((resolve) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result || '')
    r.onerror = () => resolve('')
    r.readAsDataURL(blob)
  })
}
async function finishRecording() {
  clearInterval(recordTimer)
  recording.value = false
  stream?.getTracks().forEach(t => t.stop())
  stream = null
  if (!chunks.length) return
  const type = recorder?.mimeType || 'audio/webm'
  const blob = new Blob(chunks, { type })
  chunks = []
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
  audioUrl.value = URL.createObjectURL(blob)
  audioDuration.value = recordSec.value
  audioFile.value = new File([blob], 'nota-de-voz.webm', { type: blob.type || 'audio/webm' })
  audioDataUrl.value = await blobToDataUrl(blob)
}
function removeAudio() {
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
  audioUrl.value = ''
  audioDataUrl.value = ''
  audioDuration.value = 0
  audioFile.value = null
  recordSec.value = 0
}

/* --- Marco (Infância) e Cápsula do Tempo --- */
const MILESTONES = ['Primeiro Sorriso', 'Primeira Palavra', 'Primeiros Passos', 'Primeiro Dia de Escola', 'Aniversário']
const milestone = ref('')
const capsule = ref(false)
const lockDate = ref('')
const minLockDate = computed(() => addDaysISO(todayISO(), 1))

const placeLabel = computed(() => (isEvolution.value ? 'Localização / Etapa' : 'Localização'))
const placePlaceholder = computed(() =>
  isEvolution.value
    ? 'Ex.: Mês 03 — Alinhamento'
    : isChildhood.value
      ? 'Ex.: Em casa — São Paulo'
      : 'Ex.: Lisboa, Portugal'
)

function cleanupUrls() {
  photos.value.forEach(p => URL.revokeObjectURL(p.objectUrl))
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
  clearInterval(recordTimer)
  stream?.getTracks().forEach(t => t.stop())
}
onBeforeUnmount(cleanupUrls)

async function submit() {
  error.value = ''
  if (processing.value) { error.value = 'Aguarde as fotos terminarem de carregar.'; return }
  if (!title.value.trim()) { error.value = 'Dê um título a este momento.'; return }
  if (!date.value) { error.value = 'Escolha uma data válida.'; return }
  if (capsule.value && (!lockDate.value || lockDate.value <= todayISO())) {
    error.value = 'Escolha uma data futura para a cápsula abrir.'
    return
  }
  const images = photos.value.map(p => p.dataUrl)
  emit('save', {
    date: date.value,
    title: title.value.trim(),
    place: place.value.trim(),
    description: description.value.trim(),
    image: images[0] || DEFAULT_COVERS[props.timeline.mode],
    images,
    milestone: isChildhood.value && milestone.value ? milestone.value : null,
    audio: audioDataUrl.value ? { src: audioDataUrl.value, duration: audioDuration.value } : null,
    lockDate: capsule.value ? lockDate.value : null,
    files: cloudReady.value ? photos.value.map(p => p.file).filter(Boolean) : [],
    audioFile: cloudReady.value ? audioFile.value : null,
  })
  cleanupUrls()
}
function close() {
  cleanupUrls()
  emit('close')
}
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-end justify-center bg-stone-950/45 backdrop-blur-sm animate-fade-in sm:items-center sm:p-6" @click.self="close">
    <div class="animate-pop max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl sm:p-8" role="dialog" aria-modal="true" :aria-label="isEvolution ? 'Adicionar etapa' : 'Adicionar momento'">
      <div class="flex items-start justify-between">
        <div>
          <h2 class="font-serif text-2xl font-medium text-stone-900">{{ isEvolution ? 'Adicionar Etapa' : 'Adicionar Momento' }}</h2>
          <p class="mt-1 text-sm text-stone-500">Ele entra na timeline na ordem cronológica da data.</p>
        </div>
        <button class="rounded-full bg-stone-100 p-2 text-stone-500 transition hover:bg-stone-200 hover:text-stone-900" aria-label="Fechar" @click="close">
          <Icon name="x" class="h-4 w-4" />
        </button>
      </div>

      <form class="mt-6 space-y-5" @submit.prevent="submit">
        <!-- Fotos -->
        <div>
          <label class="mb-1.5 flex items-baseline justify-between text-xs font-bold uppercase tracking-wider text-stone-500">
            <span>Fotos do momento</span>
            <span class="font-semibold normal-case tracking-normal text-stone-400">{{ photos.length }}/{{ MAX_PHOTOS }}</span>
          </label>

          <div v-if="photos.length" class="grid grid-cols-2 gap-2">
            <div v-for="(p, i) in photos" :key="i" class="relative aspect-[4/3] overflow-hidden rounded-2xl bg-stone-100">
              <img :src="p.objectUrl" :alt="`Pré-visualização da foto ${i + 1}`" class="h-full w-full object-cover" />
              <button
                type="button"
                class="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur transition hover:bg-black/80 active:scale-95"
                :aria-label="`Remover foto ${i + 1}`"
                @click="removePhoto(i)"
              >
                <Icon name="x" class="h-3.5 w-3.5" />
              </button>
              <span class="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white">{{ i + 1 }}</span>
            </div>
            <label
              v-if="photos.length < MAX_PHOTOS"
              class="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-stone-200 text-center transition"
              :class="accent.dropHover"
            >
              <Icon name="plus" class="h-6 w-6 text-stone-400" />
              <span class="text-xs font-semibold text-stone-600">Adicionar foto</span>
              <input type="file" accept="image/*" multiple class="sr-only" @change="onFiles" />
            </label>
          </div>

          <label
            v-else
            class="group flex aspect-[16/8] w-full cursor-pointer flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-stone-200 text-center transition"
            :class="accent.dropHover"
          >
            <span class="flex h-11 w-11 items-center justify-center rounded-full text-white" :class="accent.badge">
              <Icon name="upload" class="h-5 w-5" />
            </span>
            <span class="text-sm font-semibold text-stone-700">Selecionar até {{ MAX_PHOTOS }} imagens</span>
            <span class="px-4 text-xs text-stone-400">Câmera ou galeria — a pré-visualização aparece na hora.</span>
            <input type="file" accept="image/*" multiple class="sr-only" @change="onFiles" />
          </label>
          <p v-if="processing" class="mt-1.5 text-xs text-stone-400">Preparando as imagens para salvar…</p>
        </div>

        <!-- Nota de voz -->
        <div>
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500">Nota de voz <span class="font-semibold normal-case tracking-normal text-stone-400">(opcional)</span></label>

          <div v-if="audioUrl" class="flex items-center gap-3 rounded-2xl bg-stone-50 p-3 ring-1 ring-stone-200/70">
            <audio :src="audioUrl" controls class="h-10 min-w-0 flex-1" />
            <button type="button" class="shrink-0 rounded-full p-2 text-stone-400 transition hover:bg-white hover:text-red-500" aria-label="Remover nota de voz" @click="removeAudio">
              <Icon name="trash" class="h-4 w-4" />
            </button>
          </div>

          <div v-else-if="recording" class="flex items-center gap-3 rounded-2xl bg-red-50 px-4 py-3 ring-1 ring-red-100">
            <span class="relative flex h-3 w-3">
              <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" />
              <span class="relative inline-flex h-3 w-3 rounded-full bg-red-500" />
            </span>
            <span class="text-sm font-bold tabular-nums text-red-600">Gravando… {{ recordLabel }}</span>
            <span class="text-xs text-red-400">máx. 1:00</span>
            <button
              type="button"
              class="ml-auto inline-flex items-center gap-2 rounded-full bg-red-500 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-red-600 active:scale-[.98]"
              @click="stopRecording"
            >
              <Icon name="stop" class="h-3.5 w-3.5" /> Parar gravação
            </button>
          </div>

          <div v-else-if="!micSupported" class="flex items-start gap-3 rounded-2xl bg-stone-50 px-4 py-3.5 text-left ring-1 ring-stone-200/70">
            <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-stone-300 ring-1 ring-stone-200">
              <Icon name="mic" class="h-4.5 w-4.5" />
            </span>
            <p class="text-sm leading-relaxed text-stone-500">
              <span class="font-semibold text-stone-700">Microfone não disponível.</span>
              A gravação de nota de voz não é suportada neste navegador ou dispositivo — o momento pode ser salvo sem áudio.
            </p>
          </div>

          <div v-else>
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-full bg-stone-100 px-4 py-2.5 text-sm font-semibold text-stone-700 ring-1 ring-stone-200 transition hover:bg-stone-200 active:scale-[.98]"
              @click="startRecording"
            >
              <Icon name="mic" class="h-4 w-4" :class="accent.text || ''" /> Gravar nota de voz
            </button>
            <p v-if="audioError" class="animate-fade-in mt-2 text-xs font-medium leading-relaxed text-stone-500">{{ audioError }}</p>
          </div>
          <p v-if="audioError && !micSupported" class="mt-2 text-xs text-stone-400">{{ audioError }}</p>
        </div>

        <!-- Marco (Infância) -->
        <div v-if="isChildhood">
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="am-milestone">Marco <span class="font-semibold normal-case tracking-normal text-stone-400">(opcional)</span></label>
          <select
            id="am-milestone" v-model="milestone"
            class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition focus:bg-white"
            :class="accent.focus"
          >
            <option value="">Nenhum</option>
            <option v-for="m in MILESTONES" :key="m" :value="m">{{ m }}</option>
          </select>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="am-date">Data</label>
            <input id="am-date" v-model="date" type="date" @input="dateTouched = true" class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition focus:bg-white" :class="accent.focus" />
          </div>
          <div>
            <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="am-place">{{ placeLabel }}</label>
            <input id="am-place" v-model="place" type="text" :placeholder="placePlaceholder" class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:bg-white" :class="accent.focus" />
          </div>
        </div>

        <div>
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="am-title">Título *</label>
          <input id="am-title" v-model="title" type="text" placeholder="Ex.: Primeiro dia de viagem" class="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] text-stone-900 outline-none transition placeholder:text-stone-400 focus:bg-white" :class="accent.focus" />
        </div>

        <div>
          <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="am-desc">Relato / Descrição</label>
          <textarea id="am-desc" v-model="description" rows="4" placeholder="Conte como foi esse momento…" class="w-full resize-none rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-[15px] leading-relaxed text-stone-900 outline-none transition placeholder:text-stone-400 focus:bg-white" :class="accent.focus" />
        </div>

        <!-- Cápsula do Tempo -->
        <div class="rounded-2xl bg-stone-50 p-4 ring-1 ring-stone-200">
          <label class="flex cursor-pointer items-center gap-3 text-sm font-semibold text-stone-800">
            <input
              id="am-capsule" v-model="capsule" type="checkbox"
              class="h-5 w-5 shrink-0 rounded-md border-stone-300 text-stone-900 transition focus:ring-stone-900/20"
              :class="accent.badge === 'bg-amber-600' ? 'accent-amber-600' : accent.badge === 'bg-sky-600' ? 'accent-sky-600' : 'accent-emerald-600'"
            />
            <span class="flex items-center gap-2">
              <Icon name="lock" class="h-4 w-4 text-stone-400" /> Trancar como Cápsula do Tempo
            </span>
          </label>
          <div v-if="capsule" class="animate-fade-in mt-3">
            <label class="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500" for="am-lockdate">Abrir em</label>
            <input id="am-lockdate" v-model="lockDate" type="date" :min="minLockDate" class="w-full rounded-2xl border border-stone-200 bg-white px-4 py-3 text-[15px] text-stone-900 outline-none transition" :class="accent.focus" />
            <p class="mt-2 text-xs text-stone-400">Até lá, o momento fica borrado e trancado para os visitantes.</p>
          </div>
        </div>

        <p v-if="error" class="animate-fade-in rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-600 ring-1 ring-red-100">{{ error }}</p>

        <div class="flex gap-3 pt-1">
          <button type="button" class="flex-1 rounded-full bg-stone-100 px-5 py-3 text-sm font-semibold text-stone-600 transition hover:bg-stone-200 active:scale-[.98]" @click="close">Cancelar</button>
          <button
            type="submit" :disabled="processing"
            class="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white transition active:scale-[.98] disabled:opacity-40"
            :class="accent.solid"
          >
            <Icon name="plus" class="h-4 w-4" /> Salvar na timeline
          </button>
        </div>
      </form>
    </div>
  </div>
</template>