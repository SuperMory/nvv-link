<template>
  <div v-if="isElectron" class="flex items-center gap-0.5 ml-2 app-no-drag">
    <button
      type="button"
      class="flex h-7 w-8 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#E2E4E8] hover:text-[#1F2329] transition"
      :title="$t('最小化')"
      @click="minimize"
    >
      <Minus class="h-3.5 w-3.5" />
    </button>
    <button
      type="button"
      class="flex h-7 w-8 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#E2E4E8] hover:text-[#1F2329] transition"
      :title="state.isMaximized ? $t('还原') : $t('最大化')"
      @click="toggleMaximize"
    >
      <Copy v-if="state.isMaximized" class="h-3 w-3 rotate-90" />
      <Square v-else class="h-3 w-3" />
    </button>
    <button
      type="button"
      class="flex h-7 w-8 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#FA5151] hover:text-white transition"
      :title="$t('最小化到托盘')"
      @click="close"
    >
      <X class="h-3.5 w-3.5" />
    </button>
  </div>
</template>

<script setup>
import { Minus, Square, Copy, X } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { state } = useImStore()
const isElectron = typeof window !== 'undefined' && !!window.electronAPI?.isElectron

function minimize() {
  window.electronAPI?.minimize()
}

function toggleMaximize() {
  window.electronAPI?.toggleMaximize()
}

function close() {
  window.electronAPI?.close()
}
</script>
