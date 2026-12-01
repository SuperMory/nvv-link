<template>
  <div class="min-w-0 max-w-full">
    <!-- Quoted Message Block -->
    <div
      v-if="msg.quote"
      class="mb-1.5 flex items-center gap-2 rounded-r border-l-2 border-[#2F7CF6] bg-black/[0.04] px-2 py-1 text-[11.5px] text-[#5C6B7F] cursor-pointer hover:bg-black/[0.08] transition"
      title="点击回到引用位置"
      @click.stop="$emit('jump-to-message', msg.quote.id)"
    >
      <img
        v-if="msg.quote.msgType === 'image' && msg.quote.content"
        :src="msg.quote.content"
        alt="引用图片"
        class="h-10 w-10 shrink-0 rounded object-cover border border-black/10 bg-white"
      />
      <div class="min-w-0 flex-1">
        <div class="font-medium text-[#1F2329]/80 truncate">{{ msg.quote.senderName }}</div>
        <div class="truncate">
          <template v-if="msg.quote.msgType === 'image'">[图片]</template>
          <template v-else-if="msg.quote.msgType === 'file'">[文件] {{ msg.quote.fileName }}</template>
          <template v-else>{{ msg.quote.content }}</template>
        </div>
      </div>
    </div>

    <!-- Text Message -->
    <div v-if="msg.msgType === 'text'" class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
      {{ msg.content }}
    </div>

  <!-- Image Message -->
  <div v-else-if="msg.msgType === 'image'" class="py-0.5">
    <img
      :src="msg.content"
      :alt="msg.fileName || '图片'"
      class="max-h-[220px] max-w-[260px] rounded-[4px] object-contain cursor-zoom-in bg-white/60"
      @click="$emit('preview-image', msg.content)"
    />
  </div>

  <!-- File Card Message -->
  <div
    v-else-if="msg.msgType === 'file'"
    class="flex min-w-[220px] max-w-[280px] items-center gap-3 rounded-[4px] bg-white/85 p-2.5 border border-black/5"
  >
    <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#EEF5FF] text-[#2F7CF6]">
      <FileText class="h-5 w-5" />
    </div>
    <div class="min-w-0 flex-1">
      <div class="truncate text-[13px] font-medium text-[#1F2329]" :title="msg.fileName">
        {{ msg.fileName || '内网文件' }}
      </div>
      <div class="mt-0.5 text-[11px] text-[#8F959E] flex items-center gap-1.5">
        <span>{{ formatFileSize(msg.fileSize) }}</span>
        <span v-if="msg.savedLocalPath" class="text-emerald-600">· 已自动保存</span>
      </div>
    </div>
    <button
      v-if="msg.savedLocalPath && isElectron"
      type="button"
      class="flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-[#EAEBEE] text-emerald-600 transition"
      :title="`打开所在目录: ${msg.savedLocalPath}`"
      @click="openSavedFolder"
    >
      <FolderCheck class="h-4 w-4" />
    </button>
    <a
      v-else
      :href="downloadHref"
      :download="msg.fileName || 'download'"
      target="_blank"
      class="flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-[#EAEBEE] text-[#2B7CD3] transition"
      title="下载到本地"
    >
      <Download class="h-4 w-4" />
    </a>
  </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { FileText, Download, FolderCheck } from 'lucide-vue-next'
import { formatFileSize } from '../utils/time'

const props = defineProps({
  msg: { type: Object, required: true }
})

defineEmits(['preview-image', 'jump-to-message'])

const isElectron = typeof window !== 'undefined' && !!window.electronAPI?.isElectron

function openSavedFolder() {
  if (props.msg.savedLocalPath && window.electronAPI?.openPathInFolder) {
    window.electronAPI.openPathInFolder(props.msg.savedLocalPath)
  }
}

const downloadHref = computed(() => {
  const url = props.msg.fileUrl || props.msg.content || '#'
  if (url.startsWith('http') && props.msg.fileName && !url.includes('name=')) {
    const sep = url.includes('?') ? '&' : '?'
    return `${url}${sep}name=${encodeURIComponent(props.msg.fileName)}`
  }
  return url
})
</script>
