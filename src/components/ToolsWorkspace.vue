<template>
  <main class="flex h-full flex-1 flex-col bg-[#F5F6F7] min-w-0 overflow-hidden">
    <!-- Top Tab Bar + Window Controls -->
    <header class="flex h-[42px] shrink-0 items-end justify-between border-b border-[#E5E6EB] bg-[#EAEEF3] px-3 pt-1.5 app-drag">
      <div class="flex items-center gap-1 overflow-x-auto app-no-drag">
        <!-- Home Tab -->
        <button
          type="button"
          class="flex h-[34px] items-center gap-1.5 rounded-t-[8px] px-3.5 text-[12.5px] font-medium transition-colors shrink-0"
          :class="
            activeTabId === 'home'
              ? 'bg-[#F5F6F7] text-[#1F2329] shadow-[0_-1px_3px_rgba(0,0,0,0.04)]'
              : 'text-[#5C6B7F] hover:bg-white/50 hover:text-[#1F2329]'
          "
          @click="activeTabId = 'home'"
        >
          <LayoutGrid class="h-3.5 w-3.5 text-[#2F7CF6]" />
          <span>{{ $t('效率工具') }}</span>
        </button>

        <!-- Opened Tool Tabs -->
        <div
          v-for="tab in openTabs"
          :key="tab.id"
          class="group flex h-[34px] cursor-pointer items-center gap-1.5 rounded-t-[8px] pl-3 pr-2 text-[12.5px] font-medium transition-colors shrink-0"
          :class="
            activeTabId === tab.id
              ? 'bg-white text-[#1F2329] shadow-[0_-1px_3px_rgba(0,0,0,0.04)]'
              : 'text-[#5C6B7F] hover:bg-white/50 hover:text-[#1F2329]'
          "
          @click="activeTabId = tab.id"
        >
          <img
            v-if="tab.iconType === 'image'"
            :src="tab.icon"
            alt=""
            class="h-3.5 w-3.5 rounded object-cover"
          />
          <StickyNote v-else-if="tab.id === 'builtin-notes'" class="h-3.5 w-3.5 text-[#F59E0B]" />
          <Vote v-else-if="tab.id === 'builtin-lan-poll'" class="h-3.5 w-3.5 text-[#8B5CF6]" />
          <CheckSquare v-else-if="tab.id === 'builtin-todo-report'" class="h-3.5 w-3.5 text-[#06B6D4]" />
          <FileDiff v-else-if="tab.id === 'builtin-json-diff'" class="h-3.5 w-3.5 text-[#2F7CF6]" />
          <ShieldCheck v-else-if="tab.id === 'builtin-codec-hash'" class="h-3.5 w-3.5 text-[#10B981]" />
          <span v-else class="text-[13px] leading-none">{{ tab.icon || '🧩' }}</span>
          <span class="max-w-[120px] truncate">{{ $t(tab.name) }}</span>
          <button
            type="button"
            class="ml-0.5 flex h-4 w-4 items-center justify-center rounded text-[#8F959E] hover:bg-[#E5E6EB] hover:text-[#1F2329]"
            :title="$t('关闭标签')"
            @click.stop="closeTab(tab.id)"
          >
            <X class="h-3 w-3" />
          </button>
        </div>
      </div>

      <div class="pb-1 app-no-drag shrink-0">
        <WindowControls />
      </div>
    </header>

    <!-- Home View: Tool Cards & Plugin Manager -->
    <div v-if="activeTabId === 'home'" class="flex flex-1 flex-col overflow-y-auto px-6 py-5" @click="openMenuToolId = ''">
      <!-- Category Pills + Search + Plugin Actions -->
      <div class="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="cat in categories"
            :key="cat"
            type="button"
            class="rounded-[6px] px-3 py-1.5 text-[12.5px] font-medium transition-colors"
            :class="
              selectedCategory === cat
                ? 'bg-[#E5E8EE] text-[#1F2329]'
                : 'text-[#5C6B7F] hover:bg-[#EAEBEE] hover:text-[#1F2329]'
            "
            @click="selectedCategory = cat"
          >
            {{ $t(cat) }}
          </button>

          <div class="relative ml-1">
            <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8F959E]" />
            <input
              v-model="searchQuery"
              type="text"
              :placeholder="$t('搜索工具...')"
              class="w-40 rounded-[6px] border border-transparent bg-white/75 pl-8 pr-2.5 py-1 text-[12.5px] text-[#1F2329] placeholder:text-[#8F959E] focus:border-[#2F7CF6] focus:bg-white focus:outline-none transition"
            />
          </div>
        </div>

        <div v-if="isElectron" class="flex items-center gap-2">
          <button
            type="button"
            class="flex items-center gap-1.5 rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
            :title="$t('打开本地插件目录，放入插件文件夹即可加载')"
            @click="openPluginsDirectory"
          >
            <FolderOpen class="h-3.5 w-3.5" />
            {{ $t('插件目录') }}
          </button>
          <button
            type="button"
            class="flex items-center gap-1.5 rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
            :title="$t('选择本地插件包文件夹并导入')"
            @click="importLocalPlugin"
          >
            <Plus class="h-3.5 w-3.5" />
            {{ $t('导入插件') }}
          </button>
          <button
            type="button"
            class="flex h-[30px] w-[30px] items-center justify-center rounded-[6px] border border-[#E5E6EB] bg-white text-[#5C6B7F] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
            :title="$t('重新扫描插件目录')"
            @click="loadPlugins(true)"
          >
            <RefreshCw class="h-3.5 w-3.5" :class="loadingPlugins ? 'animate-spin' : ''" />
          </button>
        </div>
      </div>

      <!-- Tools Grid -->
      <div
        v-if="filteredTools.length === 0"
        class="flex flex-1 flex-col items-center justify-center text-[#8F959E] py-16"
      >
        <Puzzle class="h-10 w-10 text-[#CBD5E1]" />
        <p class="mt-2 text-[13px]">
          {{ selectedCategory === '我的常用' ? $t('暂无常用工具，点击卡片右上角「...」即可添加') : $t('暂无匹配的工具或插件') }}
        </p>
      </div>

      <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        <div
          v-for="tool in filteredTools"
          :key="tool.id"
          role="button"
          tabindex="0"
          class="group relative flex cursor-pointer items-center gap-3.5 rounded-[10px] border border-[#EBEEF5] bg-white p-4 text-left shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-[#2F7CF6]/50 hover:shadow-[0_6px_18px_rgba(15,23,42,0.06)] transition-all"
          @click="openTool(tool)"
          @keydown.enter.prevent="openTool(tool)"
        >
          <!-- Top-right '...' Favorite Menu -->
          <div class="absolute right-2 top-2 z-10 flex items-center gap-1" @click.stop>
            <Star
              v-if="isFavorite(tool.id)"
              class="h-3 w-3 text-[#F59E0B] fill-[#F59E0B]"
              :title="$t('已加入我的常用')"
            />
            <button
              type="button"
              class="flex h-6 w-6 items-center justify-center rounded-[5px] text-[#8F959E] opacity-70 hover:bg-[#F2F3F5] hover:text-[#1F2329] hover:opacity-100 transition"
              :title="$t('更多操作')"
              @click.stop="toggleCardMenu(tool.id)"
            >
              <MoreHorizontal class="h-3.5 w-3.5" />
            </button>

            <div
              v-if="openMenuToolId === tool.id"
              class="absolute right-0 top-7 z-30 w-36 rounded-[6px] border border-[#E5E6EB] bg-white py-1 shadow-lg text-[12px]"
            >
              <button
                type="button"
                class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
                @click="toggleFavorite(tool)"
              >
                <Star
                  class="h-3.5 w-3.5"
                  :class="isFavorite(tool.id) ? 'text-[#8F959E]' : 'text-[#F59E0B]'"
                />
                {{ isFavorite(tool.id) ? $t('移出我的常用') : $t('添加到我的常用') }}
              </button>
            </div>
          </div>

          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px]"
            :class="
              tool.id === 'builtin-notes'
                ? 'bg-amber-50 text-[#F59E0B]'
                : tool.id === 'builtin-lan-poll'
                  ? 'bg-violet-50 text-[#8B5CF6]'
                  : tool.id === 'builtin-todo-report'
                    ? 'bg-cyan-50 text-[#06B6D4]'
                    : tool.id === 'builtin-codec-hash'
                      ? 'bg-emerald-50 text-[#10B981]'
                      : 'bg-[#F0F6FF] text-[#2F7CF6]'
            "
          >
            <img
              v-if="tool.iconType === 'image'"
              :src="tool.icon"
              alt=""
              class="h-7 w-7 rounded object-cover"
            />
            <StickyNote v-else-if="tool.id === 'builtin-notes'" class="h-6 w-6" />
            <Vote v-else-if="tool.id === 'builtin-lan-poll'" class="h-6 w-6" />
            <CheckSquare v-else-if="tool.id === 'builtin-todo-report'" class="h-6 w-6" />
            <FileDiff v-else-if="tool.id === 'builtin-json-diff'" class="h-6 w-6" />
            <ShieldCheck v-else-if="tool.id === 'builtin-codec-hash'" class="h-6 w-6" />
            <span v-else class="text-[22px] leading-none">{{ tool.icon || '🧩' }}</span>
          </div>

          <div class="min-w-0 flex-1 pr-6">
            <div class="flex items-center gap-1.5">
              <span class="truncate text-[14px] font-semibold text-[#1F2329] group-hover:text-[#2F7CF6] transition-colors">
                {{ $t(tool.name) }}
              </span>
              <span
                v-if="tool.isExternal"
                class="shrink-0 rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[10px] text-[#646A73]"
              >
                v{{ tool.version || '1.0.0' }}
              </span>
              <span
                v-else
                class="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
              >
                {{ $t('内置') }}
              </span>
            </div>
            <p class="mt-1 truncate text-[12px] text-[#8F959E]">
              {{ $t(tool.description) }}
            </p>
          </div>
        </div>
      </div>

      <!-- Plugin Extension Spec Hint -->
      <div class="mt-auto pt-6">
        <div class="rounded-[8px] border border-[#EBEEF5] bg-white/75 px-4 py-3 text-[12px] text-[#646A73] flex flex-wrap items-center justify-between gap-2">
          <div class="space-y-0.5">
            <div class="font-medium text-[#1F2329]">🔌 {{ $t('开放插件扩展机制') }}</div>
            <div>
              <template v-if="currentLocale === 'en-US'">
                Put plugin folders containing <code class="rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[11px] font-mono text-[#1F2329]">manifest.json</code> and <code class="rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[11px] font-mono text-[#1F2329]">index.html</code> into the plugins directory and click Refresh.
              </template>
              <template v-else>
                {{ $t('将包含') }} <code class="rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[11px] font-mono text-[#1F2329]">manifest.json</code> {{ $t('与入口') }} <code class="rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[11px] font-mono text-[#1F2329]">index.html</code> {{ $t('的插件文件夹放入插件目录，点击「刷新」即可免编译加载使用。') }}
              </template>
            </div>
            <div v-if="pluginsDir" class="text-[11px] text-[#8F959E] font-mono truncate max-w-[680px]" :title="pluginsDir">
              {{ $t('插件目录：') }} {{ pluginsDir }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Active Tool View -->
    <div v-else class="flex-1 min-h-0 bg-white overflow-hidden">
      <QuickNotesTool v-if="activeTabId === 'builtin-notes'" />
      <LanPollTool v-else-if="activeTabId === 'builtin-lan-poll'" />
      <TodoReportTool v-else-if="activeTabId === 'builtin-todo-report'" />
      <JsonDiffTool v-else-if="activeTabId === 'builtin-json-diff'" />
      <CodecHashTool v-else-if="activeTabId === 'builtin-codec-hash'" />
      <iframe
        v-else-if="activePluginTab"
        :src="activePluginTab.entryUrl"
        sandbox="allow-scripts allow-forms allow-modals allow-downloads"
        class="h-full w-full border-0 bg-white"
      />
    </div>
  </main>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { currentLocale } from '../utils/i18n'
import { LayoutGrid, Search, FolderOpen, Plus, RefreshCw, StickyNote, Vote, CheckSquare, FileDiff, ShieldCheck, X, Puzzle, MoreHorizontal, Star } from 'lucide-vue-next'
import WindowControls from './WindowControls.vue'
import QuickNotesTool from './QuickNotesTool.vue'
import LanPollTool from './LanPollTool.vue'
import TodoReportTool from './TodoReportTool.vue'
import JsonDiffTool from './JsonDiffTool.vue'
import CodecHashTool from './CodecHashTool.vue'
import { useImStore } from '../stores/useImStore'

const { showToast } = useImStore()

const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI?.listPlugins)

const FAVORITES_KEY = 'nvv_favorite_tools_v1'

const BUILTIN_TOOLS = [
  {
    id: 'builtin-notes',
    name: '轻便签',
    description: '随手记录待办、内网信息与灵感，本地自动保存',
    category: '日常办公',
    icon: '📝',
    iconType: 'builtin',
    isExternal: false
  },
  {
    id: 'builtin-todo-report',
    name: '待办 & 日报生成',
    description: '极简待办勾选，一键汇总今日工作日报并发送给组长',
    category: '日常办公',
    icon: '📋',
    iconType: 'builtin',
    isExternal: false
  },
  {
    id: 'builtin-lan-poll',
    name: '局域网临时投票',
    description: '同网段单选/多选实时投票，免建群刷屏统计',
    category: '日常办公',
    icon: '📊',
    iconType: 'builtin',
    isExternal: false
  },
  {
    id: 'builtin-json-diff',
    name: 'JSON / 文本对比',
    description: 'JSON 格式化校验、Key 排序与逐行差异对比',
    category: '开发辅助',
    icon: '🧾',
    iconType: 'builtin',
    isExternal: false
  },
  {
    id: 'builtin-codec-hash',
    name: '编解码 & 文件校验',
    description: 'Base64/URL/Unicode/时间戳互转与 MD5/SHA 校验',
    category: '开发辅助',
    icon: '🔐',
    iconType: 'builtin',
    isExternal: false
  }
]

function loadFavoriteToolIds() {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const favoriteToolIds = ref(loadFavoriteToolIds())
const openMenuToolId = ref('')

const externalPlugins = ref([])
const pluginsDir = ref('')
const loadingPlugins = ref(false)
const selectedCategory = ref('全部应用')
const searchQuery = ref('')

const activeTabId = ref('home')
const openTabs = ref([])

const allTools = computed(() => [...BUILTIN_TOOLS, ...externalPlugins.value])

const categories = computed(() => {
  const set = new Set(['全部应用', '我的常用'])
  for (const t of allTools.value) {
    if (t.category) set.add(t.category)
  }
  return Array.from(set)
})

const filteredTools = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return allTools.value.filter((t) => {
    if (selectedCategory.value === '我的常用') {
      if (!favoriteToolIds.value.includes(t.id)) return false
    } else if (selectedCategory.value !== '全部应用' && t.category !== selectedCategory.value) {
      return false
    }
    if (!q) return true
    return (
      (t.name || '').toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      (t.category || '').toLowerCase().includes(q)
    )
  })
})

function isFavorite(id) {
  return favoriteToolIds.value.includes(id)
}

function toggleCardMenu(id) {
  openMenuToolId.value = openMenuToolId.value === id ? '' : id
}

function toggleFavorite(tool) {
  openMenuToolId.value = ''
  if (!tool?.id) return
  if (isFavorite(tool.id)) {
    favoriteToolIds.value = favoriteToolIds.value.filter((x) => x !== tool.id)
    showToast(`已将「${tool.name}」移出我的常用`)
  } else {
    favoriteToolIds.value = [...favoriteToolIds.value, tool.id]
    showToast(`已将「${tool.name}」添加到我的常用`)
  }
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteToolIds.value))
  } catch {
    // ignore
  }
}

const activePluginTab = computed(
  () => openTabs.value.find((t) => t.id === activeTabId.value && t.isExternal) || null
)

async function loadPlugins(notify = false) {
  if (!window.electronAPI?.listPlugins) return
  loadingPlugins.value = true
  try {
    const res = await window.electronAPI.listPlugins()
    if (res?.ok) {
      externalPlugins.value = Array.isArray(res.plugins) ? res.plugins : []
      pluginsDir.value = res.pluginsDir || ''
      if (notify) {
        showToast(`已刷新插件列表（共 ${externalPlugins.value.length} 个扩展插件）`)
      }
    }
  } catch {
    if (notify) showToast('读取插件目录失败')
  } finally {
    loadingPlugins.value = false
  }
}

async function openPluginsDirectory() {
  if (!window.electronAPI?.openPluginsDir) return
  await window.electronAPI.openPluginsDir()
}

async function importLocalPlugin() {
  if (!window.electronAPI?.importPlugin) return
  const res = await window.electronAPI.importPlugin()
  if (res?.canceled) return
  if (res?.ok && res.plugin) {
    showToast(`已导入插件「${res.plugin.name}」`)
    await loadPlugins(false)
  } else {
    showToast(res?.error || '导入插件失败')
  }
}

function openTool(tool) {
  if (!tool) return
  if (!openTabs.value.some((t) => t.id === tool.id)) {
    openTabs.value.push(tool)
  }
  activeTabId.value = tool.id
}

function closeTab(id) {
  const idx = openTabs.value.findIndex((t) => t.id === id)
  if (idx === -1) return
  openTabs.value.splice(idx, 1)
  if (activeTabId.value === id) {
    activeTabId.value = openTabs.value[idx - 1]?.id || openTabs.value[0]?.id || 'home'
  }
}

onMounted(() => {
  loadPlugins(false)
})
</script>
