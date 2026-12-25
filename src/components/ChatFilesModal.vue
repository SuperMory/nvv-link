<template>
  <div
    v-if="standalone || state.showChatFilesModal"
    :class="
      standalone
        ? 'flex h-full w-full flex-col bg-white overflow-hidden select-none'
        : 'fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4'
    "
    @click.self="!standalone && closeModal()"
  >
    <div
      :class="
        standalone
          ? 'flex h-full w-full overflow-hidden bg-white'
          : 'flex h-[600px] max-h-[90vh] w-[860px] max-w-[94vw] overflow-hidden rounded-[8px] border border-[#E5E6EB] bg-white shadow-2xl'
      "
    >
      <!-- Left Sidebar -->
      <aside class="flex w-[172px] shrink-0 flex-col border-r border-[#E5E6EB] bg-[#F5F6F7]">
        <div class="app-drag px-4 pt-4 pb-2 text-[12px] font-medium text-[#8F959E]">
          {{ $t('文件管理') }}
        </div>

        <div class="flex-1 overflow-y-auto px-2 py-1 space-y-4">
          <!-- Main Views -->
          <div class="space-y-0.5">
            <button
              v-for="item in primaryCategories"
              :key="item.id"
              type="button"
              class="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-[13px] transition"
              :class="
                activeCategory === item.id
                  ? 'bg-[#2F7CF6] font-medium text-white shadow-sm'
                  : 'text-[#1F2329] hover:bg-[#EAECEF]'
              "
              @click="selectCategory(item.id)"
            >
              <component :is="item.icon" class="h-4 w-4 shrink-0" />
              <span>{{ $t(item.label) }}</span>
            </button>
          </div>

          <!-- File Source -->
          <div>
            <div class="px-3 pb-1.5 text-[11px] text-[#8F959E]">{{ $t('文件来源') }}</div>
            <div class="space-y-0.5">
              <button
                v-for="item in sourceCategories"
                :key="item.id"
                type="button"
                class="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-[13px] transition"
                :class="
                  activeCategory === item.id
                    ? 'bg-[#2F7CF6] font-medium text-white shadow-sm'
                    : 'text-[#1F2329] hover:bg-[#EAECEF]'
                "
                @click="selectCategory(item.id)"
              >
                <component :is="item.icon" class="h-4 w-4 shrink-0" />
                <span>{{ $t(item.label) }}</span>
              </button>
            </div>
          </div>

          <!-- File Types -->
          <div>
            <div class="px-3 pb-1.5 text-[11px] text-[#8F959E]">{{ $t('文件类型') }}</div>
            <div class="space-y-0.5">
              <button
                v-for="item in typeCategories"
                :key="item.id"
                type="button"
                class="flex w-full items-center gap-2.5 rounded-[6px] px-3 py-2 text-[13px] transition"
                :class="
                  activeCategory === item.id
                    ? 'bg-[#2F7CF6] font-medium text-white shadow-sm'
                    : 'text-[#1F2329] hover:bg-[#EAECEF]'
                "
                @click="selectCategory(item.id)"
              >
                <component :is="item.icon" class="h-4 w-4 shrink-0" />
                <span>{{ $t(item.label) }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Bottom Settings Link -->
        <div class="border-t border-[#E5E6EB] px-3 py-2.5">
          <button
            type="button"
            class="flex w-full items-center justify-between rounded px-1 py-1 text-[12px] text-[#5C6B7F] hover:text-[#2F7CF6] transition"
            @click="openFileAutoDownloadSettings"
          >
            <span>{{ $t('文件自动下载设置') }}</span>
            <ChevronRight class="h-3.5 w-3.5" />
          </button>
        </div>
      </aside>

      <!-- Middle Source Column (Shown for 发送人 / 聊天) -->
      <aside
        v-if="activeCategory === 'sender' || activeCategory === 'chat'"
        class="flex w-[192px] shrink-0 flex-col border-r border-[#E5E6EB] bg-[#F7F8FA] overflow-y-auto py-2"
      >
        <template v-if="activeCategory === 'sender'">
          <div v-if="senderSources.all.length === 0" class="px-4 py-8 text-center text-[12px] text-[#8F959E]">
            {{ $t('暂无发送人') }}
          </div>
          <template v-else>
            <!-- Pinned Self -->
            <button
              v-for="item in senderSources.self"
              :key="item.key"
              type="button"
              class="flex w-full items-center gap-2.5 px-3 py-2 text-left transition"
              :class="selectedSenderKey === item.key ? 'bg-[#E5E7EB]' : 'hover:bg-[#EEF0F3]'"
              @click="selectedSenderKey = item.key"
            >
              <Avatar :name="item.name" :avatar="item.avatar" :color="item.color" :size="28" />
              <span class="truncate text-[13px] text-[#1F2329]">{{ item.name }}</span>
            </button>

            <!-- Known Contacts Group -->
            <template v-if="senderSources.known.length > 0">
              <button
                type="button"
                class="mt-1.5 flex w-full items-center gap-1 px-3 py-1.5 text-[11.5px] text-[#8F959E] hover:text-[#5C6B7F]"
                @click="showKnownSenders = !showKnownSenders"
              >
                <span>{{ $t('我的联系人') }}</span>
                <ChevronDown
                  class="h-3 w-3 transition-transform"
                  :class="showKnownSenders ? '' : '-rotate-90'"
                />
              </button>
              <template v-if="showKnownSenders">
                <button
                  v-for="item in senderSources.known"
                  :key="item.key"
                  type="button"
                  class="flex w-full items-center gap-2.5 px-3 py-2 text-left transition"
                  :class="selectedSenderKey === item.key ? 'bg-[#E5E7EB]' : 'hover:bg-[#EEF0F3]'"
                  @click="selectedSenderKey = item.key"
                >
                  <Avatar :name="item.name" :avatar="item.avatar" :color="item.color" :size="28" />
                  <span class="truncate text-[13px] text-[#1F2329]">{{ item.name }}</span>
                </button>
              </template>
            </template>

            <!-- Other Senders Group -->
            <template v-if="senderSources.others.length > 0">
              <button
                type="button"
                class="mt-1.5 flex w-full items-center gap-1 px-3 py-1.5 text-[11.5px] text-[#8F959E] hover:text-[#5C6B7F]"
                @click="showOtherSenders = !showOtherSenders"
              >
                <span>{{ $t('其他') }}</span>
                <ChevronDown
                  class="h-3 w-3 transition-transform"
                  :class="showOtherSenders ? '' : '-rotate-90'"
                />
              </button>
              <template v-if="showOtherSenders">
                <button
                  v-for="item in senderSources.others"
                  :key="item.key"
                  type="button"
                  class="flex w-full items-center gap-2.5 px-3 py-2 text-left transition"
                  :class="selectedSenderKey === item.key ? 'bg-[#E5E7EB]' : 'hover:bg-[#EEF0F3]'"
                  @click="selectedSenderKey = item.key"
                >
                  <Avatar :name="item.name" :avatar="item.avatar" :color="item.color" :size="28" />
                  <span class="truncate text-[13px] text-[#1F2329]">{{ item.name }}</span>
                </button>
              </template>
            </template>
          </template>
        </template>

        <template v-else-if="activeCategory === 'chat'">
          <div v-if="chatSources.length === 0" class="px-4 py-8 text-center text-[12px] text-[#8F959E]">
            {{ $t('暂无聊天会话') }}
          </div>
          <template v-else>
            <button
              v-for="item in chatSources"
              :key="item.key"
              type="button"
              class="flex w-full items-center gap-2.5 px-3 py-2 text-left transition"
              :class="selectedSessionKey === item.key ? 'bg-[#E5E7EB]' : 'hover:bg-[#EEF0F3]'"
              @click="selectedSessionKey = item.key"
            >
              <div
                v-if="item.type === 'group' && !item.avatar"
                class="flex h-7 w-7 shrink-0 items-center justify-center rounded-[5px] bg-[#E8F1FF] text-[#2F7CF6]"
              >
                <Users class="h-4 w-4" />
              </div>
              <Avatar
                v-else
                :name="item.name"
                :avatar="item.avatar"
                :color="item.color"
                :size="28"
              />
              <span class="truncate text-[13px] text-[#1F2329]">{{ item.name }}</span>
            </button>
          </template>
        </template>
      </aside>

      <!-- Right Content Area -->
      <div class="flex min-w-0 flex-1 flex-col bg-white">
        <!-- Top Header -->
        <header class="app-drag flex h-[48px] shrink-0 items-center justify-between border-b border-[#F0F1F5] px-5">
          <div class="flex min-w-0 flex-1 items-center gap-3">
            <span class="truncate text-[15px] font-semibold text-[#1F2329]">{{ activeHeaderTitle }}</span>
            <div v-if="showSearch" class="app-no-drag flex max-w-[260px] flex-1 items-center rounded-[5px] border border-[#DCE1E8] bg-[#F5F6F7] px-2.5 py-1">
              <Search class="mr-1.5 h-3.5 w-3.5 shrink-0 text-[#8F959E]" />
              <input
                ref="searchInputRef"
                v-model="searchQuery"
                type="text"
                :placeholder="$t('搜索文件名、发送人或会话...')"
                class="w-full bg-transparent text-[12.5px] text-[#1F2329] placeholder-[#BBBFC4] focus:outline-none"
              />
              <button
                v-if="searchQuery"
                type="button"
                class="ml-1 text-[#8F959E] hover:text-[#1F2329]"
                @click="searchQuery = ''"
              >
                <X class="h-3 w-3" />
              </button>
            </div>
          </div>

          <div class="app-no-drag flex items-center gap-1">
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329]"
              :title="$t('搜索文件')"
              @click="toggleSearch"
            >
              <Search class="h-4 w-4" />
            </button>
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329]"
              :title="$t('刷新文件列表')"
              @click="loadFiles"
            >
              <RefreshCw class="h-3.5 w-3.5" :class="loading ? 'animate-spin' : ''" />
            </button>
            <template v-if="standalone">
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329]"
                :title="$t('最小化')"
                @click="minimizeWindow"
              >
                <Minus class="h-4 w-4" />
              </button>
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329]"
                :title="$t('最大化/还原')"
                @click="toggleMaxWindow"
              >
                <Square class="h-3.5 w-3.5" />
              </button>
            </template>
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-rose-500 hover:text-white transition"
              :title="$t('关闭')"
              @click="closeModal"
            >
              <X class="h-4 w-4" />
            </button>
          </div>
        </header>

        <!-- Sub-filter / Sort Row -->
        <div class="flex shrink-0 items-center justify-between gap-2 px-5 py-2.5">
          <span class="text-[12px] text-[#8F959E]">
            <template v-if="activeCategory !== 'sender' && activeCategory !== 'chat'">
              共 {{ filteredFiles.length }} 个文件
            </template>
          </span>

          <button
            type="button"
            class="flex shrink-0 items-center gap-1.5 rounded-[5px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7] transition"
            @click="sortBy = sortBy === 'time' ? 'size' : 'time'"
          >
            <span>{{ sortBy === 'time' ? '按最新时间' : '按文件大小' }}</span>
            <span class="inline-flex h-4 w-4 items-center justify-center rounded bg-[#2F7CF6] text-white">
              <ArrowUpDown class="h-2.5 w-2.5" />
            </span>
          </button>
        </div>

        <!-- File List -->
        <div class="flex-1 overflow-y-auto px-5 pb-4">
          <div v-if="loading && allFiles.length === 0" class="flex h-48 items-center justify-center text-[13px] text-[#8F959E]">
            {{ $t('正在加载聊天文件...') }}
          </div>
          <div v-else-if="filteredFiles.length === 0" class="flex h-56 flex-col items-center justify-center gap-2 text-[#8F959E]">
            <FolderOpen class="h-10 w-10 text-[#D0D5DD]" :stroke-width="1.5" />
            <div class="text-[13px]">{{ $t('暂无匹配的聊天文件') }}</div>
          </div>

          <template v-else>
            <div v-for="group in groupedFiles" :key="group.label" class="mb-4">
              <div class="mb-1.5 text-[12px] font-medium text-[#8F959E]">
                {{ group.label }}
              </div>
              <div class="divide-y divide-[#F5F6F7]">
                <div
                  v-for="file in group.items"
                  :key="file.id"
                  class="group flex items-center gap-3.5 rounded-[6px] px-2 py-2.5 hover:bg-[#F5F7FA] transition cursor-pointer"
                  @dblclick="openFile(file)"
                  @click="openFile(file)"
                >
                  <!-- File Badge -->
                  <div
                    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] font-bold text-white shadow-sm"
                    :style="{ backgroundColor: getFileBadge(file.fileName).bg }"
                  >
                    <span :class="getFileBadge(file.fileName).label.length > 2 ? 'text-[10px]' : 'text-[14px]'">
                      {{ getFileBadge(file.fileName).label }}
                    </span>
                  </div>

                  <!-- Name + Sender/Session -->
                  <div class="min-w-0 flex-1">
                    <div class="truncate text-[13.5px] font-medium text-[#1F2329]">
                      {{ file.fileName }}
                    </div>
                    <div class="mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-[#8F959E]">
                      <span class="truncate">{{ file.senderName }} | {{ file.sessionName }}</span>
                      <span
                        v-if="!file.exists && file.localPath"
                        class="shrink-0 rounded bg-[#F5F6F7] px-1 py-0.2 text-[10px] text-[#BBBFC4]"
                      >
                        {{ $t('本地未保存') }}
                      </span>
                    </div>
                  </div>

                  <!-- Hover Quick Actions -->
                  <div
                    class="hidden shrink-0 items-center gap-1.5 group-hover:flex"
                    @click.stop
                  >
                    <button
                      v-if="file.localPath"
                      type="button"
                      class="rounded border border-[#DCE1E8] bg-white px-2 py-1 text-[11.5px] text-[#5C6B7F] hover:border-[#2F7CF6] hover:text-[#2F7CF6]"
                      @click="revealInFolder(file)"
                    >
                      {{ $t('打开目录') }}
                    </button>
                  </div>

                  <!-- Date & Size -->
                  <div class="shrink-0 text-right">
                    <div class="text-[12px] text-[#8F959E]">{{ formatFileDate(file.timestamp) }}</div>
                    <div class="mt-0.5 text-[11.5px] text-[#BBBFC4]">{{ formatFileSize(file.fileSize) }}</div>
                  </div>
                </div>
              </div>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, nextTick } from 'vue'
import {
  Folder,
  FolderOpen,
  Clock,
  User,
  Users,
  MessageCircle,
  FileText,
  Table,
  Presentation,
  Archive,
  Music,
  AppWindow,
  Image as ImageIcon,
  Film,
  ChevronRight,
  ChevronDown,
  Search,
  RefreshCw,
  Minus,
  Square,
  X,
  ArrowUpDown
} from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'
import { formatFileDate, formatFileGroupLabel } from '../utils/time'

const props = defineProps({
  standalone: { type: Boolean, default: false }
})

const { state, openSettings, showToast } = useImStore()
const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI)

const primaryCategories = [
  { id: 'all', label: '全部', icon: Folder },
  { id: 'recent', label: '最近使用', icon: Clock }
]

const sourceCategories = [
  { id: 'sender', label: '发送人', icon: User },
  { id: 'chat', label: '聊天', icon: MessageCircle }
]

const typeCategories = [
  { id: 'doc', label: '文稿', icon: FileText },
  { id: 'sheet', label: '表格', icon: Table },
  { id: 'slide', label: '幻灯片', icon: Presentation },
  { id: 'image', label: '图片', icon: ImageIcon },
  { id: 'video', label: '视频', icon: Film },
  { id: 'archive', label: '压缩文件', icon: Archive },
  { id: 'audio', label: '音频', icon: Music },
  { id: 'app', label: '应用程序', icon: AppWindow }
]

const activeCategory = ref('all')
const searchQuery = ref('')
const showSearch = ref(false)
const searchInputRef = ref(null)
const sortBy = ref('time')
const loading = ref(false)
const allFiles = ref([])
const selectedSenderKey = ref('')
const selectedSessionKey = ref('')
const showKnownSenders = ref(true)
const showOtherSenders = ref(true)
const recentOpenedIds = ref([])

try {
  const saved = JSON.parse(localStorage.getItem('nvv_recent_chat_files') || '[]')
  if (Array.isArray(saved)) recentOpenedIds.value = saved
} catch {
  // ignore
}

function getSenderKey(f) {
  return f.senderId || f.senderName || ''
}

function getSessionKey(f) {
  return f.sessionId || f.sessionName || ''
}

const senderSources = computed(() => {
  const map = new Map()
  for (const f of allFiles.value) {
    const key = getSenderKey(f)
    if (!key) continue
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: f.senderName || '未知联系人',
        avatar: f.senderAvatar || '',
        color: f.senderAvatarColor || '',
        isKnown: Boolean(f.senderKnown),
        isSelf: Boolean(f.senderIsSelf),
        latestTs: f.timestamp || 0
      })
    } else {
      const existing = map.get(key)
      if ((f.timestamp || 0) > existing.latestTs) existing.latestTs = f.timestamp || 0
      if (!existing.avatar && f.senderAvatar) existing.avatar = f.senderAvatar
    }
  }
  const all = Array.from(map.values()).sort((a, b) => (b.latestTs || 0) - (a.latestTs || 0))
  const self = all.filter((s) => s.isSelf)
  const known = all.filter((s) => !s.isSelf && s.isKnown)
  const others = all.filter((s) => !s.isSelf && !s.isKnown)
  // If none flagged as known/self (e.g. web fallback), put all under known so there's a clean list
  if (self.length === 0 && known.length === 0 && others.length > 0) {
    return { all, self: [], known: others, others: [] }
  }
  return { all, self, known, others }
})

const chatSources = computed(() => {
  const map = new Map()
  for (const f of allFiles.value) {
    const key = getSessionKey(f)
    if (!key) continue
    if (!map.has(key)) {
      map.set(key, {
        key,
        name: f.sessionName || '会话',
        type: f.sessionType || 'dm',
        avatar: f.sessionAvatar || '',
        color: f.sessionAvatarColor || '',
        latestTs: f.timestamp || 0
      })
    } else {
      const existing = map.get(key)
      if ((f.timestamp || 0) > existing.latestTs) existing.latestTs = f.timestamp || 0
      if (!existing.avatar && f.sessionAvatar) existing.avatar = f.sessionAvatar
    }
  }
  return Array.from(map.values()).sort((a, b) => (b.latestTs || 0) - (a.latestTs || 0))
})

const activeCategoryLabel = computed(() => {
  const all = [...primaryCategories, ...sourceCategories, ...typeCategories]
  return all.find((c) => c.id === activeCategory.value)?.label || '全部'
})

const activeHeaderTitle = computed(() => {
  if (activeCategory.value === 'sender') {
    const found = senderSources.value.all.find((s) => s.key === selectedSenderKey.value)
    return found?.name || '发送人'
  }
  if (activeCategory.value === 'chat') {
    const found = chatSources.value.find((c) => c.key === selectedSessionKey.value)
    return found?.name || '聊天'
  }
  return activeCategoryLabel.value
})

function ensureDefaultSourceSelection() {
  if (activeCategory.value === 'sender') {
    const ordered = [
      ...senderSources.value.self,
      ...senderSources.value.known,
      ...senderSources.value.others
    ]
    if (ordered.length > 0 && !ordered.some((s) => s.key === selectedSenderKey.value)) {
      selectedSenderKey.value = ordered[0].key
    }
  } else if (activeCategory.value === 'chat') {
    if (chatSources.value.length > 0 && !chatSources.value.some((c) => c.key === selectedSessionKey.value)) {
      selectedSessionKey.value = chatSources.value[0].key
    }
  }
}

function selectCategory(id) {
  activeCategory.value = id
  ensureDefaultSourceSelection()
}

function toggleSearch() {
  showSearch.value = !showSearch.value
  if (showSearch.value) {
    nextTick(() => searchInputRef.value?.focus())
  } else {
    searchQuery.value = ''
  }
}

function getFileExt(name = '') {
  const idx = String(name).lastIndexOf('.')
  return idx >= 0 ? String(name).slice(idx + 1).toLowerCase() : ''
}

function getFileCategory(name = '') {
  const ext = getFileExt(name)
  if (['doc', 'docx', 'pdf', 'txt', 'md', 'rtf', 'wps', 'ofd'].includes(ext)) return 'doc'
  if (['xls', 'xlsx', 'csv', 'et'].includes(ext)) return 'sheet'
  if (['ppt', 'pptx', 'dps'].includes(ext)) return 'slide'
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'ico', 'heic', 'avif'].includes(ext)) return 'image'
  if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'wmv', 'flv', 'm4v'].includes(ext)) return 'video'
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(ext)) return 'archive'
  if (['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'wma'].includes(ext)) return 'audio'
  if (['exe', 'msi', 'deb', 'rpm', 'appimage', 'dmg', 'bat', 'sh', 'apk'].includes(ext)) return 'app'
  return 'other'
}

function getFileBadge(name = '') {
  const ext = getFileExt(name)
  if (['xls', 'xlsx', 'csv', 'et'].includes(ext)) return { label: 'X', bg: '#16A34A' }
  if (['doc', 'docx', 'wps'].includes(ext)) return { label: 'W', bg: '#2563EB' }
  if (['ppt', 'pptx', 'dps'].includes(ext)) return { label: 'P', bg: '#EA580C' }
  if (ext === 'pdf') return { label: 'PDF', bg: '#DC2626' }
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'ico', 'heic', 'avif'].includes(ext)) return { label: 'IMG', bg: '#0EA5E9' }
  if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'wmv', 'flv', 'm4v'].includes(ext)) return { label: 'VID', bg: '#EC4899' }
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(ext)) return { label: 'ZIP', bg: '#D97706' }
  if (['mp3', 'wav', 'ogg', 'flac', 'm4a', 'aac', 'wma'].includes(ext)) return { label: '♪', bg: '#7C3AED' }
  if (['exe', 'msi', 'deb', 'rpm', 'appimage', 'dmg', 'bat', 'sh', 'apk'].includes(ext)) return { label: 'APP', bg: '#475569' }
  if (['txt', 'md', 'json', 'log'].includes(ext)) return { label: 'TXT', bg: '#0284C7' }
  return { label: 'FILE', bg: '#64748B' }
}

function formatFileSize(bytes = 0) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n}B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}K`
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)}M`
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)}G`
}

const filteredFiles = computed(() => {
  let list = allFiles.value.slice()
  const cat = activeCategory.value
  if (cat === 'recent') {
    const recentSet = new Set(recentOpenedIds.value)
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    list = list.filter((f) => recentSet.has(f.id) || (f.timestamp || 0) >= weekAgo)
  } else if (cat === 'sender') {
    if (selectedSenderKey.value) {
      list = list.filter((f) => getSenderKey(f) === selectedSenderKey.value)
    }
  } else if (cat === 'chat') {
    if (selectedSessionKey.value) {
      list = list.filter((f) => getSessionKey(f) === selectedSessionKey.value)
    }
  } else if (['doc', 'sheet', 'slide', 'archive', 'audio', 'app'].includes(cat)) {
    list = list.filter((f) => getFileCategory(f.fileName) === cat)
  }

  const q = searchQuery.value.trim().toLowerCase()
  if (q) {
    list = list.filter(
      (f) =>
        (f.fileName || '').toLowerCase().includes(q) ||
        (f.senderName || '').toLowerCase().includes(q) ||
        (f.sessionName || '').toLowerCase().includes(q)
    )
  }

  if (sortBy.value === 'size') {
    list.sort((a, b) => (b.fileSize || 0) - (a.fileSize || 0))
  } else {
    list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
  }
  return list
})

const groupedFiles = computed(() => {
  const list = filteredFiles.value
  if (sortBy.value === 'size') {
    return list.length > 0 ? [{ label: '按文件大小排序', items: list }] : []
  }
  const now = Date.now()
  const groups = []
  const map = new Map()
  for (const f of list) {
    const label = formatFileGroupLabel(f.timestamp || 0, now)
    if (!map.has(label)) {
      const g = { label, items: [] }
      map.set(label, g)
      groups.push(g)
    }
    map.get(label).items.push(f)
  }
  return groups
})

async function loadFiles() {
  loading.value = true
  try {
    if (isElectron && window.electronAPI?.listChatFiles) {
      const res = await window.electronAPI.listChatFiles()
      allFiles.value = Array.isArray(res?.files) ? res.files : []
    } else {
      const items = []
      const contactById = new Map((state.contacts || []).map((c) => [c.id, c]))
      for (const s of state.sessions || []) {
        const msgs = state.messagesBySession[s.id] || []
        for (const m of msgs) {
          if (m && !m.recalled && m.msgType === 'file') {
            const c = contactById.get(m.senderId)
            const isSelf = m.senderId === state.currentUser?.id
            items.push({
              id: m.id,
              fileName: m.fileName || '未命名文件',
              fileSize: Number(m.fileSize) || 0,
              senderId: m.senderId || '',
              senderName: m.senderName || c?.name || '联系人',
              senderAvatar: isSelf ? state.currentUser?.avatar || '' : c?.avatar || '',
              senderAvatarColor: isSelf ? state.currentUser?.avatarColor || '' : c?.avatarColor || '',
              senderKnown: Boolean(c || isSelf),
              senderIsSelf: isSelf,
              sessionId: s.id,
              sessionName: s.name || '会话',
              sessionType: s.type || 'dm',
              sessionAvatar: s.avatar || c?.avatar || '',
              sessionAvatarColor: s.avatarColor || c?.avatarColor || '',
              timestamp: Number(m.timestamp) || 0,
              localPath: m.savedLocalPath || m.filePath || '',
              exists: false
            })
          }
        }
      }
      items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      allFiles.value = items
    }
    ensureDefaultSourceSelection()
  } finally {
    loading.value = false
  }
}

function recordRecentFile(file) {
  if (!file?.id) return
  recentOpenedIds.value = [file.id, ...recentOpenedIds.value.filter((id) => id !== file.id)].slice(0, 50)
  try {
    localStorage.setItem('nvv_recent_chat_files', JSON.stringify(recentOpenedIds.value))
  } catch {
    // ignore
  }
}

async function openFile(file) {
  recordRecentFile(file)
  if (!isElectron) return
  if (file.localPath && window.electronAPI?.openFileDirect) {
    const res = await window.electronAPI.openFileDirect(file.localPath)
    if (!res?.ok) {
      showToast(res?.error || '无法打开该文件，可能已被移动或未下载')
    } else if (res?.revealedOnly && res?.message) {
      showToast(res.message)
    }
  } else {
    showToast('该文件暂无本地缓存路径')
  }
}

async function revealInFolder(file) {
  recordRecentFile(file)
  if (file.localPath && window.electronAPI?.openPathInFolder) {
    const res = await window.electronAPI.openPathInFolder(file.localPath)
    if (!res?.ok) {
      showToast(res?.error || '文件路径不存在')
    }
  }
}

function openFileAutoDownloadSettings() {
  if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
    window.electronAPI.dispatchSettingsAction({ type: 'openFilesTab' })
  } else {
    state.showChatFilesModal = false
    openSettings('files')
  }
}

function minimizeWindow() {
  if (window.electronAPI?.minimizeChatFilesWindow) {
    window.electronAPI.minimizeChatFilesWindow()
  }
}

function toggleMaxWindow() {
  if (window.electronAPI?.toggleMaxChatFilesWindow) {
    window.electronAPI.toggleMaxChatFilesWindow()
  }
}

function closeModal() {
  if (props.standalone && window.electronAPI?.closeChatFilesWindow) {
    window.electronAPI.closeChatFilesWindow()
    return
  }
  state.showChatFilesModal = false
}

watch(
  () => state.showChatFilesModal,
  (val) => {
    if (val) loadFiles()
  }
)

onMounted(() => {
  if (props.standalone || state.showChatFilesModal) {
    loadFiles()
  }
})
</script>
