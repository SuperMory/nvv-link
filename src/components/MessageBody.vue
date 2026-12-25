<template>
  <div class="min-w-0 max-w-full">
    <!-- Quoted Message Block -->
    <div
      v-if="msg.quote"
      class="mb-1.5 flex items-center gap-2 rounded-r border-l-2 border-[#2F7CF6] bg-black/[0.04] px-2 py-1 text-[11.5px] text-[#5C6B7F] cursor-pointer hover:bg-black/[0.08] transition"
      :title="$t('点击回到引用位置')"
      @click.stop="$emit('jump-to-message', msg.quote.id)"
    >
      <img
        v-if="msg.quote.msgType === 'image' && msg.quote.content"
        :src="msg.quote.content"
        :alt="$t('引用图片')"
        class="h-10 w-10 shrink-0 rounded object-cover border border-black/10 bg-white"
      />
      <img
        v-else-if="msg.quote.msgType === 'mixed' && msg.quote.images?.length"
        :src="msg.quote.images[0].content"
        :alt="$t('引用图片')"
        class="h-10 w-10 shrink-0 rounded object-cover border border-black/10 bg-white"
      />
      <div class="min-w-0 flex-1">
        <div class="font-medium text-[#1F2329]/80 truncate">{{ msg.quote.senderName }}</div>
        <div class="truncate">
          <template v-if="msg.quote.isSticker">{{ $t('[自定义表情]') }}</template>
          <template v-else-if="msg.quote.msgType === 'image'">{{ $t('[图片]') }}</template>
          <template v-else-if="msg.quote.msgType === 'mixed'">[图片] {{ formatEmojiPreviewText(msg.quote.content || '') }}</template>
          <template v-else-if="msg.quote.msgType === 'forward'">[聊天记录] {{ msg.quote.forwardTitle || msg.quote.content || '' }}</template>
          <template v-else-if="msg.quote.msgType === 'file'">[文件] {{ msg.quote.fileName }}</template>
          <template v-else>{{ formatEmojiPreviewText(msg.quote.content) }}</template>
        </div>
      </div>
    </div>

    <!-- Version Incompatible / Too Old Notice -->
    <div
      v-if="isUnsupportedVersion"
      class="rounded-[4px] border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800 space-y-1"
    >
      <div class="font-medium">{{ $t('当前版本过低，无法完整展示该消息内容或特效') }}</div>
      <div class="text-[11px] text-amber-700/90">
        发送方版本要求：v{{ msg.minAppVersion }} · 当前版本：{{ state.currentUser.appVersion ? `v${state.currentUser.appVersion}` : '旧版本' }}，建议升级客户端。
      </div>
    </div>

    <!-- Text Message (with cross-platform full-color emoji rendering) -->
    <div v-else-if="msg.msgType === 'text'" class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
      <template v-for="(seg, i) in textSegments" :key="i">
        <img
          v-if="seg.type === 'emoji'"
          :src="seg.src"
          :alt="seg.value"
          :title="seg.label || seg.value"
          draggable="false"
          :class="[
            isSingleEmojiMessage
              ? ['inline-block h-[46px] w-[46px] align-text-bottom mx-[2px] select-text emoji-single-hover', getEmojiAnimClass(seg.label || seg.value)]
              : isPureEmojiMessage
                ? 'inline-block h-[34px] w-[34px] align-text-bottom mx-[2px] select-text'
                : 'inline-block h-[26px] w-[26px] align-text-bottom mx-[1.5px] select-text'
          ]"
        />
        <template v-else>{{ seg.value }}</template>
      </template>
    </div>

  <!-- Image / Custom Sticker Message -->
  <div v-else-if="msg.msgType === 'image'" :class="msg.isSticker || String(msg.fileName || '').startsWith('sticker-') ? '' : 'py-0.5'">
    <img
      :src="msg.content"
      :alt="msg.fileName || '图片'"
      :class="
        msg.isSticker || String(msg.fileName || '').startsWith('sticker-')
          ? 'max-h-[160px] max-w-[160px] rounded-[6px] object-contain cursor-zoom-in bg-transparent'
          : 'max-h-[220px] max-w-[260px] rounded-[4px] object-contain cursor-zoom-in bg-white/60'
      "
      @click="$emit('preview-image', msg.content)"
      @contextmenu.prevent.stop="$emit('image-contextmenu', { event: $event, msg, imageUrl: msg.content, fileName: msg.fileName || 'image.png' })"
    />
  </div>

  <!-- Mixed Multi-Image + Text Message -->
  <div v-else-if="msg.msgType === 'mixed'" class="space-y-1.5 py-0.5">
    <div v-if="Array.isArray(msg.images) && msg.images.length > 0" class="flex flex-wrap gap-1.5">
      <img
        v-for="(img, idx) in msg.images"
        :key="idx"
        :src="img.content"
        :alt="img.fileName || '图片'"
        :class="
          msg.images.length === 1
            ? 'max-h-[220px] max-w-[260px] rounded-[4px] object-contain cursor-zoom-in bg-white/60'
            : 'h-[112px] w-[112px] rounded-[4px] object-cover cursor-zoom-in bg-white/60 border border-black/5'
        "
        @click="$emit('preview-image', img.content)"
        @contextmenu.prevent.stop="$emit('image-contextmenu', { event: $event, msg, imageUrl: img.content, fileName: img.fileName || `image-${idx + 1}.png` })"
      />
    </div>
    <div v-if="msg.content" class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
      <template v-for="(seg, i) in textSegments" :key="i">
        <img
          v-if="seg.type === 'emoji'"
          :src="seg.src"
          :alt="seg.value"
          :title="seg.label || seg.value"
          draggable="false"
          :class="[
            isSingleEmojiMessage
              ? ['inline-block h-[46px] w-[46px] align-text-bottom mx-[2px] select-text emoji-single-hover', getEmojiAnimClass(seg.label || seg.value)]
              : isPureEmojiMessage
                ? 'inline-block h-[34px] w-[34px] align-text-bottom mx-[2px] select-text'
                : 'inline-block h-[26px] w-[26px] align-text-bottom mx-[1.5px] select-text'
          ]"
        />
        <template v-else>{{ seg.value }}</template>
      </template>
    </div>
  </div>

  <!-- Merged Forward Chat History Card (WeChat Style) -->
  <div
    v-else-if="msg.msgType === 'forward'"
    class="nvv-msg-forward-card min-w-[230px] max-w-[280px] rounded-[5px] border border-black/10 bg-white/95 px-3 py-2.5 cursor-pointer hover:bg-white transition"
    @click.stop="state.viewingForwardMsg = msg"
  >
    <div class="truncate text-[13.5px] font-medium text-[#1F2329]">
      {{ msg.forwardTitle || msg.content || '聊天记录' }}
    </div>
    <div class="mt-1.5 space-y-0.5 text-[11.5px] leading-[1.45] text-[#8F959E]">
      <div
        v-for="(item, idx) in (msg.forwardItems || []).slice(0, 4)"
        :key="idx"
        class="truncate"
      >
        {{ item.senderName || '同事' }}：{{ formatForwardItemPreview(item) }}
      </div>
    </div>
    <div class="mt-2 border-t border-[#F0F1F5] pt-1 text-[10.5px] text-[#BBBFC4]">
      聊天记录（共 {{ (msg.forwardItems || []).length }} 条）
    </div>
  </div>

  <!-- File Card Message -->
  <div v-else-if="msg.msgType === 'file'" class="space-y-1.5">
    <div class="nvv-msg-file-card flex min-w-[220px] max-w-[280px] items-center gap-3 rounded-[4px] bg-white/85 p-2.5 border border-black/5">
      <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#EEF5FF] text-[#2F7CF6]">
        <FileText class="h-5 w-5" />
      </div>
      <div class="min-w-0 flex-1">
        <div class="truncate text-[13px] font-medium text-[#1F2329]" :title="msg.fileName">
          {{ msg.fileName || $t('内网文件') }}
        </div>
        <div v-if="msg.relativePath" class="truncate text-[10.5px] text-[#5C6B7F]" :title="msg.relativePath">
          📁 {{ msg.relativePath }}
        </div>
        <div class="mt-0.5 text-[11px] text-[#8F959E] flex items-center gap-1.5 flex-wrap">
          <span>{{ formatFileSize(msg.fileSize) }}</span>
          <span v-if="msg.savedLocalPath" class="text-emerald-600">{{ $t('· 已自动保存') }}</span>
          <span v-else-if="msg.skipReason === 'dangerous_ext'" class="text-amber-600">{{ $t('· 高危文件需手动下载') }}</span>
          <span v-else-if="msg.skipReason === 'exceeds_max_size'" class="text-amber-600">{{ $t('· 超出自动接收限制') }}</span>
          <span v-else-if="msg.pendingDownload" class="text-[#8F959E]">{{ $t('· 待手动下载') }}</span>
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
      <button
        v-else-if="isElectron && (msg.p2pFileId || msg.ipmsgOffer)"
        type="button"
        :disabled="downloadingPending"
        class="flex h-7 shrink-0 items-center justify-center gap-1 rounded px-2 hover:bg-[#EAEBEE] text-[#2F7CF6] text-[11.5px] font-medium transition disabled:opacity-50"
        :title="$t('下载到本地')"
        @click="handleDownloadPending"
      >
        <Download class="h-3.5 w-3.5" />
        <span>{{ downloadingPending ? $t('下载中...') : $t('下载') }}</span>
      </button>
      <a
        v-else
        :href="downloadHref"
        :download="msg.fileName || 'download'"
        target="_blank"
        class="flex h-7 w-7 shrink-0 items-center justify-center rounded hover:bg-[#EAEBEE] text-[#2B7CD3] transition"
        :title="$t('下载到本地')"
      >
        <Download class="h-4 w-4" />
      </a>
    </div>
    <div
      v-if="msg.content && !msg.content.startsWith('data:') && !msg.content.startsWith('http')"
      class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
    >
      <template v-for="(seg, i) in textSegments" :key="i">
        <img
          v-if="seg.type === 'emoji'"
          :src="seg.src"
          :alt="seg.value"
          :title="seg.label || seg.value"
          draggable="false"
          class="inline-block h-[26px] w-[26px] align-text-bottom mx-[1.5px] select-text"
        />
        <template v-else>{{ seg.value }}</template>
      </template>
    </div>
  </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { FileText, Download, FolderCheck } from 'lucide-vue-next'
import { formatFileSize } from '../utils/time'
import { splitTextWithColorEmojis, formatEmojiPreviewText, getEmojiAnimClass } from '../utils/colorEmojis'
import { isVersionOlderThan } from '../utils/version'
import { useImStore } from '../stores/useImStore'

const props = defineProps({
  msg: { type: Object, required: true }
})

defineEmits(['preview-image', 'jump-to-message', 'image-contextmenu'])

const { state, showToast, persistAll } = useImStore()
const isElectron = typeof window !== 'undefined' && !!window.electronAPI?.isElectron
const downloadingPending = ref(false)

const isUnsupportedVersion = computed(() => {
  const knownTypes = ['text', 'image', 'mixed', 'forward', 'file', 'system', 'shake']
  if (!knownTypes.includes(props.msg?.msgType)) return true
  if (props.msg?.minAppVersion && isVersionOlderThan(state.currentUser.appVersion, props.msg.minAppVersion)) {
    return true
  }
  return false
})

const textSegments = computed(() => splitTextWithColorEmojis(props.msg?.content || ''))

const isSingleEmojiMessage = computed(() => {
  const segs = textSegments.value
  const emojiCount = segs.filter((s) => s.type === 'emoji').length
  if (emojiCount !== 1) return false
  return segs.every((s) => s.type === 'emoji' || (s.type === 'text' && !s.value.trim()))
})

const isPureEmojiMessage = computed(() => {
  const segs = textSegments.value
  if (segs.length === 0 || segs.length > 4) return false
  return segs.every((s) => s.type === 'emoji' || (s.type === 'text' && !s.value.trim()))
})

function formatForwardItemPreview(item) {
  if (!item) return ''
  if (item.isSticker) return '[自定义表情]'
  if (item.msgType === 'image') return '[图片]'
  if (item.msgType === 'mixed') {
    const cnt = Array.isArray(item.images) ? item.images.length : 0
    return item.content ? `[${cnt}张图片] ${formatEmojiPreviewText(item.content)}` : `[${cnt}张图片]`
  }
  if (item.msgType === 'file') return `[文件] ${item.fileName || ''}`
  if (item.msgType === 'forward') return `[聊天记录] ${item.forwardTitle || item.content || ''}`
  return formatEmojiPreviewText(item.content || '')
}

function openSavedFolder() {
  if (props.msg.savedLocalPath && window.electronAPI?.openPathInFolder) {
    window.electronAPI.openPathInFolder(props.msg.savedLocalPath)
  }
}

async function handleDownloadPending() {
  if (downloadingPending.value || !window.electronAPI?.downloadPendingFile) return
  downloadingPending.value = true
  try {
    const res = await window.electronAPI.downloadPendingFile({
      senderIp: props.msg.senderIp,
      senderPort: props.msg.senderPort || 3001,
      p2pFileId: props.msg.p2pFileId,
      fileName: props.msg.fileName,
      senderName: props.msg.senderName,
      relativePath: props.msg.relativePath,
      ipmsgOffer: props.msg.ipmsgOffer || null
    })
    if (res?.ok && res.localPath) {
      props.msg.savedLocalPath = res.localPath
      props.msg.pendingDownload = false
      props.msg.skipReason = ''
      persistAll()
      showToast('文件已下载并保存')
    } else {
      showToast(res?.error || '文件下载失败，请确认对方在线')
    }
  } finally {
    downloadingPending.value = false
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
