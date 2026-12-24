<template>
  <img
    ref="imgRef"
    :src="displaySrc"
    :alt="alt"
    :class="imgClass"
    draggable="false"
    @load="onImageLoad"
  />
</template>

<script setup>
import { ref, computed, watch } from 'vue'

const props = defineProps({
  src: { type: String, required: true },
  alt: { type: String, default: '表情' },
  imgClass: { type: String, default: 'h-full w-full object-cover' }
})

const imgRef = ref(null)
const frozenUrl = ref('')

const isGif = computed(() => {
  const s = String(props.src || '')
  return /^data:image\/gif/i.test(s) || /\.gif($|\?)/i.test(s)
})

const displaySrc = computed(() => (isGif.value && frozenUrl.value ? frozenUrl.value : props.src))

watch(
  () => props.src,
  () => {
    frozenUrl.value = ''
  }
)

function onImageLoad() {
  if (!isGif.value || frozenUrl.value) return
  const el = imgRef.value
  if (!el || !el.naturalWidth || !el.naturalHeight) return
  try {
    const maxDim = 160
    const scale = Math.min(1, maxDim / Math.max(el.naturalWidth, el.naturalHeight))
    const w = Math.max(1, Math.round(el.naturalWidth * scale))
    const h = Math.max(1, Math.round(el.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(el, 0, 0, w, h)
    frozenUrl.value = canvas.toDataURL('image/png')
  } catch {
    // ignore cross-origin or canvas errors
  }
}
</script>
