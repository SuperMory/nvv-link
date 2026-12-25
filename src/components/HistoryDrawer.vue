<template>
  <aside
    v-if="state.showHistoryDrawer && activeSession"
    class="relative flex h-full shrink-0 flex-col border-l border-[#E5E6EB] bg-white"
    :style="{ width: `${drawerWidth}px` }"
  >
    <!-- Left-edge Resize Handle -->
    <div
      class="absolute left-0 top-0 bottom-0 z-20 w-1 cursor-ew-resize hover:bg-[#2F7CF6]/40 transition-colors"
      :class="isResizingDrawer ? 'bg-[#2F7CF6]/50' : ''"
      :title="$t('拖动调整面板宽度')"
      @mousedown="startResizeDrawer"
    />
    <div class="flex h-[56px] shrink-0 items-center justify-between border-b border-[#E5E6EB] px-4">
      <span class="text-[14px] font-semibold text-[#1F2329]">{{ $t('聊天记录查询') }}</span>
      <button
        type="button"
        class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
        @click="state.showHistoryDrawer = false"
      >
        <X class="h-4 w-4" />
      </button>
    </div>

    <!-- Filter Controls -->
    <div class="border-b border-[#E5E6EB] p-3 space-y-2.5">
      <div class="flex items-center gap-1.5 rounded bg-[#F5F6F7] px-2.5 h-8 border border-[#E5E6EB] focus-within:border-[#2F7CF6] focus-within:bg-white">
        <Search class="h-3.5 w-3.5 text-[#8F959E]" />
        <input
          v-model="keyword"
          type="text"
          :placeholder="$t('搜索聊天关键词或文件名')"
          class="w-full bg-transparent text-[12px] focus:outline-none"
        />
      </div>

      <div class="flex gap-1.5 text-[12px]">
        <button
          v-for="tab in tabs"
          :key="tab.value"
          type="button"
          class="rounded px-2.5 py-1 transition"
          :class="
            filterType === tab.value
              ? 'bg-[#EEF5FF] text-[#2F7CF6] font-medium'
              : 'text-[#646A73] hover:bg-[#F5F6F7]'
          "
          @click="filterType = tab.value"
        >
          {{ $t(tab.label) }}
        </button>
      </div>

      <!-- Sender & Date Filters -->
      <div class="grid grid-cols-2 gap-1.5 text-[11.5px]">
        <select
          v-model="senderFilter"
          class="h-7 rounded border border-[#E5E6EB] bg-white px-2 text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none truncate"
          :title="$t('按发送人筛选')"
        >
          <option value="all">{{ $t('全部发送人') }}</option>
          <option v-for="s in senderOptions" :key="s.id" :value="s.id">
            {{ s.name }}
          </option>
        </select>
        <input
          v-model="dateFilter"
          type="date"
          class="h-7 rounded border border-[#E5E6EB] bg-white px-2 text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
          :title="$t('按日期筛选')"
        />
      </div>
      <div v-if="senderFilter !== 'all' || dateFilter || keyword" class="flex justify-end">
        <button
          type="button"
          class="text-[11px] text-[#2F7CF6] hover:underline"
          @click="resetFilters"
        >
          {{ $t('清空筛选') }}
        </button>
      </div>
    </div>

    <!-- Results -->
    <div class="flex-1 overflow-y-auto divide-y divide-[#F0F1F4]">
      <div v-if="results.length === 0" class="py-12 text-center text-[12px] text-[#8F959E]">
        {{ $t('暂无匹配的聊天记录') }}
      </div>

      <div
        v-for="item in results"
        :key="item.id"
        class="p-3 hover:bg-[#F7F8FA] transition"
      >
        <div class="flex items-center justify-between text-[11px] text-[#8F959E]">
          <span
            class="font-medium truncate"
            :class="item.senderId === state.currentUser.id ? 'text-[#2F7CF6]' : 'text-[#5C6B7F]'"
          >
            {{ getSenderDisplayName(item) }}<span v-if="getSenderIp(item)" class="font-mono text-[10px] opacity-75"> ({{ getSenderIp(item) }})</span>
          </span>
          <span>{{ formatMessageTime(item.timestamp) }}</span>
        </div>
        <div class="mt-1 text-[12.5px] text-[#1F2329] break-words">
          <template v-if="item.msgType === 'image'">
            <img
              :src="item.content"
              class="mt-1 max-h-24 rounded border border-[#E5E6EB] cursor-zoom-in"
              @click="state.previewImageUrl = item.content"
            />
          </template>
          <template v-else-if="item.msgType === 'mixed'">
            <div v-if="item.images?.length" class="mt-1 flex flex-wrap gap-1">
              <img
                v-for="(img, idx) in item.images"
                :key="idx"
                :src="img.content"
                class="h-14 w-14 rounded border border-[#E5E6EB] object-cover cursor-zoom-in"
                @click="state.previewImageUrl = img.content"
              />
            </div>
            <div v-if="item.content" class="mt-1">{{ item.content }}</div>
          </template>
          <template v-else-if="item.msgType === 'forward'">
            <span class="text-[#2F7CF6]">[聊天记录] {{ item.forwardTitle || item.content }}</span>
          </template>
          <template v-else-if="item.msgType === 'file'">
            <a
              :href="item.fileUrl || item.content"
              :download="item.fileName"
              class="inline-flex items-center gap-1.5 text-[#2F7CF6] hover:underline"
            >
              <FileText class="h-3.5 w-3.5" />
              {{ item.fileName }}
            </a>
          </template>
          <template v-else-if="item.msgType === 'shake'">
            ⚡ {{ item.senderId === state.currentUser.id ? $t('你') : getSenderDisplayName(item) }} {{ $t('发送了一个窗口抖动') }}
          </template>
          <template v-else>
            {{ item.content }}
          </template>
        </div>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed } from 'vue'
import { X, Search, FileText } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'
import { formatMessageTime, formatBeijingDate } from '../utils/time'
import { useResizable } from '../utils/resizable'

const {
  size: drawerWidth,
  isResizing: isResizingDrawer,
  startResize: startResizeDrawer
} = useResizable({
  storageKey: 'nvv_history_drawer_width',
  defaultSize: 320,
  min: 260,
  max: 560,
  axis: 'x',
  direction: -1
})

const { state, activeSession, getSessionMessages, getSenderDisplayName, getContactById } = useImStore()

function getSenderIp(msg) {
  if (!msg) return ''
  if (msg.senderId === state.currentUser.id) return state.currentUser.ip || ''
  const c = getContactById(msg.senderId)
  if (c?.ip) return c.ip
  if (String(msg.senderId || '').startsWith('ipmsg-')) return String(msg.senderId).slice(6)
  return activeSession.value?.peerIp || ''
}
const keyword = ref('')
const filterType = ref('all')
const senderFilter = ref('all')
const dateFilter = ref('')

const tabs = [
  { value: 'all', label: '全部' },
  { value: 'text', label: '文本' },
  { value: 'image', label: '图片' },
  { value: 'file', label: '文件' }
]

const senderOptions = computed(() => {
  if (!activeSession.value) return []
  const list = getSessionMessages(activeSession.value.id)
  const map = new Map()
  for (const m of list) {
    if (!m.recalled && m.msgType !== 'system' && m.senderId && !map.has(m.senderId)) {
      map.set(m.senderId, { id: m.senderId, name: getSenderDisplayName(m) })
    }
  }
  return Array.from(map.values())
})

function resetFilters() {
  keyword.value = ''
  filterType.value = 'all'
  senderFilter.value = 'all'
  dateFilter.value = ''
}

const results = computed(() => {
  if (!activeSession.value) return []
  const list = getSessionMessages(activeSession.value.id)
  const q = keyword.value.trim().toLowerCase()
  return [...list]
    .filter((m) => !m.recalled && m.msgType !== 'system')
    .filter((m) => (filterType.value === 'all' ? true : filterType.value === 'image' ? m.msgType === 'image' || m.msgType === 'mixed' : m.msgType === filterType.value))
    .filter((m) => (senderFilter.value === 'all' ? true : m.senderId === senderFilter.value))
    .filter((m) => (dateFilter.value ? formatBeijingDate(m.timestamp) === dateFilter.value : true))
    .filter((m) => {
      if (!q) return true
      return (
        (m.content || '').toLowerCase().includes(q) ||
        (m.fileName || '').toLowerCase().includes(q) ||
        (m.senderName || '').toLowerCase().includes(q)
      )
    })
    .reverse()
})
</script>
