<template>
  <div class="flex h-full w-full overflow-hidden bg-white select-text">
    <!-- Left Notes List -->
    <aside class="flex w-[230px] shrink-0 flex-col border-r border-[#EBEEF5] bg-[#F7F8FA]">
      <div class="p-3 space-y-2 border-b border-[#EBEEF5]">
        <button
          type="button"
          class="flex w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#2F7CF6] py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition"
          @click="createNote"
        >
          <Plus class="h-3.5 w-3.5" />
          {{ $t('新建便签') }}
        </button>

        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8F959E]" />
          <input
            v-model="searchText"
            type="text"
            :placeholder="$t('搜索便签...')"
            class="w-full rounded-[6px] border border-[#E5E6EB] bg-white pl-8 pr-2.5 py-1 text-[12px] text-[#1F2329] placeholder:text-[#BBBFC4] focus:border-[#2F7CF6] focus:outline-none"
          />
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-1.5 space-y-1">
        <div
          v-if="filteredNotes.length === 0"
          class="px-3 py-8 text-center text-[12px] text-[#8F959E]"
        >
          {{ searchText ? '未找到匹配便签' : '暂无便签，点击上方新建' }}
        </div>

        <div
          v-for="note in filteredNotes"
          :key="note.id"
          class="group relative cursor-pointer rounded-[6px] px-2.5 py-2 transition-colors"
          :class="
            activeNoteId === note.id
              ? 'bg-[#E8F3FF] text-[#1F2329]'
              : 'hover:bg-[#ECEEF2] text-[#1F2329]'
          "
          @click="activeNoteId = note.id"
        >
          <div class="flex items-center justify-between gap-1.5">
            <div class="flex items-center gap-1.5 min-w-0">
              <span
                class="h-2 w-2 shrink-0 rounded-full border border-black/10"
                :style="{ backgroundColor: getColorMeta(note.color).dot }"
              />
              <span class="truncate text-[12.5px] font-medium">
                {{ note.title || '无标题便签' }}
              </span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <Pin v-if="note.pinned" class="h-3 w-3 text-[#2F7CF6]" />
              <button
                type="button"
                class="hidden group-hover:flex h-5 w-5 items-center justify-center rounded text-[#8F959E] hover:bg-red-50 hover:text-red-600"
                :title="$t('删除便签')"
                @click.stop="deleteNote(note.id)"
              >
                <Trash2 class="h-3 w-3" />
              </button>
            </div>
          </div>

          <div class="mt-1 truncate text-[11px] text-[#8F959E]">
            {{ getNotePreview(note.content) }}
          </div>
          <div class="mt-0.5 text-[10.5px] text-[#BBBFC4]">
            {{ formatTime(note.updatedAt) }}
          </div>
        </div>
      </div>
    </aside>

    <!-- Right Note Editor -->
    <section
      v-if="activeNote"
      class="flex flex-1 flex-col min-w-0 transition-colors"
      :class="getColorMeta(activeNote.color).bgClass"
    >
      <!-- Editor Toolbar -->
      <div class="flex h-[44px] shrink-0 items-center justify-between border-b border-[#EBEEF5]/80 px-5">
        <div class="flex items-center gap-2">
          <span class="text-[11.5px] text-[#8F959E]">{{ $t('颜色') }}</span>
          <button
            v-for="c in NOTE_COLORS"
            :key="c.id"
            type="button"
            class="h-4 w-4 rounded-full border transition-transform"
            :class="activeNote.color === c.id ? 'scale-110 border-[#2F7CF6] ring-2 ring-[#2F7CF6]/20' : 'border-black/15 hover:scale-105'"
            :style="{ backgroundColor: c.dot }"
            :title="c.label"
            @click="updateActiveNote({ color: c.id })"
          />
        </div>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            class="flex items-center gap-1 rounded-[5px] px-2 py-1 text-[12px] transition"
            :class="
              activeNote.pinned
                ? 'bg-[#E8F3FF] text-[#1677FF]'
                : 'text-[#5C6B7F] hover:bg-black/5'
            "
            @click="updateActiveNote({ pinned: !activeNote.pinned })"
          >
            <Pin class="h-3.5 w-3.5" />
            {{ activeNote.pinned ? '已置顶' : '置顶' }}
          </button>

          <button
            type="button"
            class="flex items-center gap-1 rounded-[5px] px-2 py-1 text-[12px] text-[#5C6B7F] hover:bg-black/5 transition"
            @click="copyActiveNote"
          >
            <Copy class="h-3.5 w-3.5" />
            {{ $t('复制全文') }}
          </button>
        </div>
      </div>

      <!-- Title & Body -->
      <div class="flex flex-1 flex-col px-6 py-4 overflow-hidden">
        <input
          :value="activeNote.title"
          type="text"
          maxlength="80"
          :placeholder="$t('输入便签标题...')"
          class="w-full bg-transparent text-[17px] font-semibold text-[#1F2329] placeholder:text-[#BBBFC4] focus:outline-none"
          @input="updateActiveNote({ title: $event.target.value })"
        />

        <textarea
          :value="activeNote.content"
          :placeholder="$t('在这里随手记录待办事项、会议要点、常用内网地址或临时文本（本地自动保存）...')"
          class="mt-3 flex-1 w-full resize-none bg-transparent text-[13.5px] leading-[1.7] text-[#1F2329] placeholder:text-[#BBBFC4] focus:outline-none"
          @input="updateActiveNote({ content: $event.target.value })"
        />

        <div class="pt-2 border-t border-[#EBEEF5]/80 flex items-center justify-between text-[11.5px] text-[#8F959E]">
          <span>字数：{{ (activeNote.content || '').length }}</span>
          <span>本地自动保存 · 更新于 {{ formatTime(activeNote.updatedAt) }}</span>
        </div>
      </div>
    </section>

    <!-- Empty Editor State -->
    <section v-else class="flex flex-1 flex-col items-center justify-center bg-white text-[#8F959E]">
      <StickyNote class="h-10 w-10 text-[#CBD5E1]" />
      <p class="mt-2 text-[13px]">{{ $t('选择左侧便签或点击「新建便签」开始记录') }}</p>
    </section>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { Plus, Search, Pin, Trash2, Copy, StickyNote } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const STORAGE_KEY = 'nvv_quick_notes_v1'

const NOTE_COLORS = [
  { id: 'white', label: '默认白', dot: '#E2E8F0', bgClass: 'nvv-note-bg-white' },
  { id: 'amber', label: '暖黄', dot: '#FCD34D', bgClass: 'nvv-note-bg-amber' },
  { id: 'blue', label: '浅蓝', dot: '#93C5FD', bgClass: 'nvv-note-bg-blue' },
  { id: 'green', label: '薄荷绿', dot: '#86EFAC', bgClass: 'nvv-note-bg-green' }
]

const { showToast } = useImStore()

function loadInitialNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // ignore
  }
  const now = Date.now()
  return [
    {
      id: `note-${now}`,
      title: '欢迎使用轻便签',
      content: '这里是内网Link 内置的轻量化便签工具：\n- 支持本地自动保存，断网离线可用\n- 支持置顶、颜色标签与关键词搜索\n- 适合记录日常待办、内网服务器 IP 或会议速记',
      color: 'amber',
      pinned: true,
      createdAt: now,
      updatedAt: now
    }
  ]
}

const notes = ref(loadInitialNotes())
const activeNoteId = ref(notes.value[0]?.id || '')
const searchText = ref('')

function persistNotes() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(notes.value))
  } catch {
    // ignore
  }
}

const filteredNotes = computed(() => {
  const q = searchText.value.trim().toLowerCase()
  const list = q
    ? notes.value.filter(
        (n) =>
          (n.title || '').toLowerCase().includes(q) ||
          (n.content || '').toLowerCase().includes(q)
      )
    : [...notes.value]
  return list.sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
    if (pinDiff !== 0) return pinDiff
    return (b.updatedAt || 0) - (a.updatedAt || 0)
  })
})

const activeNote = computed(() => notes.value.find((n) => n.id === activeNoteId.value) || null)

function getColorMeta(colorId) {
  return NOTE_COLORS.find((c) => c.id === colorId) || NOTE_COLORS[0]
}

function createNote() {
  const now = Date.now()
  const item = {
    id: `note-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title: '',
    content: '',
    color: 'white',
    pinned: false,
    createdAt: now,
    updatedAt: now
  }
  notes.value.unshift(item)
  activeNoteId.value = item.id
  persistNotes()
}

function updateActiveNote(patch) {
  const idx = notes.value.findIndex((n) => n.id === activeNoteId.value)
  if (idx === -1) return
  notes.value[idx] = {
    ...notes.value[idx],
    ...patch,
    updatedAt: Date.now()
  }
  persistNotes()
}

function deleteNote(id) {
  notes.value = notes.value.filter((n) => n.id !== id)
  if (activeNoteId.value === id) {
    activeNoteId.value = filteredNotes.value[0]?.id || notes.value[0]?.id || ''
  }
  persistNotes()
}

async function copyActiveNote() {
  if (!activeNote.value) return
  const text = [activeNote.value.title, activeNote.value.content].filter(Boolean).join('\n\n')
  if (!text) return
  await navigator.clipboard?.writeText(text).catch(() => {})
  showToast('已复制便签内容')
}

function getNotePreview(content) {
  const line = String(content || '').trim().split(/\r?\n/)[0]
  return line || '空白便签'
}

function formatTime(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`
}
</script>
