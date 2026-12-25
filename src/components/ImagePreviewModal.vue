<template>
  <div
    v-if="state.previewImageUrl"
    class="fixed inset-0 z-50 flex flex-col bg-black/80 select-none"
    @click.self="closePreview"
    @wheel.prevent="onWheel"
  >
    <!-- Top Controls Bar -->
    <div class="flex h-12 shrink-0 items-center justify-between px-5 bg-black/40 text-white">
      <div class="text-[12.5px] text-white/80">
        {{ $t('滚轮缩放 · 拖拽移动') }} · {{ Math.round(zoom * 100) }}%
      </div>
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded bg-white/15 hover:bg-white/25 transition"
          :title="$t('缩小')"
          @click="adjustZoom(-0.25)"
        >
          <ZoomOut class="h-4 w-4" />
        </button>
        <button
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded bg-white/15 hover:bg-white/25 transition"
          :title="$t('放大')"
          @click="adjustZoom(0.25)"
        >
          <ZoomIn class="h-4 w-4" />
        </button>
        <button
          type="button"
          class="flex h-8 items-center gap-1 rounded bg-white/15 px-2.5 text-[12px] hover:bg-white/25 transition"
          :title="$t('还原大小')"
          @click="resetView"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          1:1
        </button>
        <a
          :href="state.previewImageUrl"
          download="chat-image.png"
          class="flex h-8 items-center gap-1 rounded bg-white/15 px-3 text-[12px] hover:bg-white/25 transition"
        >
          <Download class="h-4 w-4" />
          {{ $t('保存图片') }}
        </a>
        <button
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25 transition"
          :title="$t('关闭')"
          @click="closePreview"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </div>

    <!-- Image Stage -->
    <div
      class="flex-1 flex items-center justify-center overflow-hidden p-4"
      :class="dragging ? 'cursor-grabbing' : 'cursor-grab'"
      @click.self="closePreview"
      @mousedown="startDrag"
      @mousemove="onDrag"
      @mouseup="stopDrag"
      @mouseleave="stopDrag"
    >
      <img
        :src="state.previewImageUrl"
        :alt="$t('预览大图')"
        draggable="false"
        class="max-h-[84vh] max-w-[90vw] rounded shadow-2xl object-contain bg-white transition-transform duration-75"
        :style="{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})` }"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { X, Download, ZoomIn, ZoomOut, RotateCcw } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { state } = useImStore()
const zoom = ref(1)
const offset = reactive({ x: 0, y: 0 })
const dragging = ref(false)
let dragStart = { x: 0, y: 0 }

function resetView() {
  zoom.value = 1
  offset.x = 0
  offset.y = 0
}

function closePreview() {
  state.previewImageUrl = ''
}

function adjustZoom(delta) {
  zoom.value = Math.min(4, Math.max(0.25, Number((zoom.value + delta).toFixed(2))))
}

function onWheel(e) {
  const delta = e.deltaY < 0 ? 0.15 : -0.15
  adjustZoom(delta)
}

function startDrag(e) {
  if (e.button !== 0) return
  dragging.value = true
  dragStart = { x: e.clientX - offset.x, y: e.clientY - offset.y }
}

function onDrag(e) {
  if (!dragging.value) return
  offset.x = e.clientX - dragStart.x
  offset.y = e.clientY - dragStart.y
}

function stopDrag() {
  dragging.value = false
}

watch(
  () => state.previewImageUrl,
  (url) => {
    if (url) resetView()
  }
)
</script>
