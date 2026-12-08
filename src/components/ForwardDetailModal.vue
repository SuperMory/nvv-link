<template>
  <div
    v-if="state.viewingForwardMsg"
    class="fixed inset-0 z-[65] flex items-center justify-center bg-black/40 p-4"
    @click.self="state.viewingForwardMsg = null"
  >
    <div class="flex max-h-[82vh] w-full max-w-[520px] flex-col rounded-lg border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="flex shrink-0 items-center justify-between border-b border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3.5">
        <div class="min-w-0">
          <h3 class="truncate text-[14.5px] font-semibold text-[#1F2329]">
            {{ state.viewingForwardMsg.forwardTitle || state.viewingForwardMsg.content || '聊天记录' }}
          </h3>
          <div class="text-[11px] text-[#8F959E]">
            共 {{ items.length }} 条消息
          </div>
        </div>
        <button
          type="button"
          class="rounded p-1 text-[#8F959E] hover:bg-[#EAEBEE] hover:text-[#1F2329]"
          @click="state.viewingForwardMsg = null"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Items -->
      <div class="flex-1 overflow-y-auto divide-y divide-[#F2F3F5] px-5 py-3">
        <div
          v-for="(item, idx) in items"
          :key="item.id || idx"
          class="py-3 space-y-1.5"
        >
          <div class="flex items-center justify-between text-[11.5px] text-[#8F959E]">
            <span class="font-medium text-[#5C6B7F]">{{ item.senderName || '内网同事' }}</span>
            <span>{{ formatMessageTime(item.timestamp) }}</span>
          </div>

          <div v-if="item.msgType === 'image'" class="pt-0.5">
            <img
              :src="item.content"
              class="max-h-48 max-w-full rounded border border-[#E5E6EB] cursor-zoom-in bg-[#F7F8FA]"
              @click="state.previewImageUrl = item.content"
            />
          </div>

          <div v-else-if="item.msgType === 'mixed'" class="space-y-1.5 pt-0.5">
            <div v-if="Array.isArray(item.images) && item.images.length" class="flex flex-wrap gap-1.5">
              <img
                v-for="(img, imgIdx) in item.images"
                :key="imgIdx"
                :src="img.content"
                class="h-24 w-24 rounded border border-[#E5E6EB] object-cover cursor-zoom-in bg-[#F7F8FA]"
                @click="state.previewImageUrl = img.content"
              />
            </div>
            <div v-if="item.content" class="whitespace-pre-wrap break-words text-[13px] text-[#1F2329]">
              {{ item.content }}
            </div>
          </div>

          <div
            v-else-if="item.msgType === 'file'"
            class="inline-flex items-center gap-2 rounded border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-1.5 text-[12.5px] text-[#1F2329]"
          >
            <FileText class="h-4 w-4 text-[#2F7CF6] shrink-0" />
            <span class="truncate">{{ item.fileName || '文件' }}</span>
            <span v-if="item.fileSize" class="text-[11px] text-[#8F959E]">({{ formatFileSize(item.fileSize) }})</span>
          </div>

          <div
            v-else-if="item.msgType === 'forward'"
            class="rounded border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-2 text-[12.5px] text-[#2F7CF6] cursor-pointer hover:bg-[#EEF5FF]"
            @click="state.viewingForwardMsg = item"
          >
            [聊天记录] {{ item.forwardTitle || item.content || '查看详情' }}
          </div>

          <div v-else class="whitespace-pre-wrap break-words text-[13px] leading-[1.6] text-[#1F2329] selectable-text">
            <template v-for="(seg, sIdx) in splitTextWithColorEmojis(item.content || '')" :key="sIdx">
              <img
                v-if="seg.type === 'emoji'"
                :src="seg.src"
                :alt="seg.value"
                draggable="false"
                class="inline-block h-[18px] w-[18px] align-text-bottom mx-[1px]"
              />
              <template v-else>{{ seg.value }}</template>
            </template>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { X, FileText } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'
import { formatMessageTime, formatFileSize } from '../utils/time'
import { splitTextWithColorEmojis } from '../utils/colorEmojis'

const { state } = useImStore()

const items = computed(() =>
  Array.isArray(state.viewingForwardMsg?.forwardItems) ? state.viewingForwardMsg.forwardItems : []
)
</script>
