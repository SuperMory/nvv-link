<template>
  <div
    v-if="isOpen"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
    @click.self="closeModal"
  >
    <div class="w-full max-w-[440px] rounded-[10px] border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="flex items-center justify-between border-b border-[#F2F3F5] px-5 py-3.5">
        <h3 class="text-[15px] font-semibold text-[#1F2329]">
          {{ isMulti ? (localForwardMode === 'merged' ? $t('合并转发') : $t('逐条转发')) : $t('转发消息') }}
        </h3>
        <button
          type="button"
          class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="closeModal"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Body -->
      <div class="space-y-3">
        <!-- Message Preview & Mode Toggle (when multi-select) -->
        <div class="border-b border-[#F2F3F5] bg-[#FAFBFD] px-5 py-2.5 text-[12px] text-[#5C6B7F] space-y-2">
          <div v-if="isMulti" class="flex items-center justify-between gap-2">
            <span class="text-[11px] text-[#8F959E]">
              已选 {{ forwardMsgs.length }} 条消息
            </span>
            <div class="inline-flex rounded border border-[#E5E6EB] bg-white p-0.5 text-[11px]">
              <button
                type="button"
                class="rounded px-2 py-0.5 transition"
                :class="localForwardMode === 'individual' ? 'bg-[#2F7CF6] text-white' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
                @click="localForwardMode = 'individual'"
              >
                {{ $t('逐条转发') }}
              </button>
              <button
                type="button"
                class="rounded px-2 py-0.5 transition"
                :class="localForwardMode === 'merged' ? 'bg-[#2F7CF6] text-white' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
                @click="localForwardMode = 'merged'"
              >
                {{ $t('合并转发') }}
              </button>
            </div>
          </div>
          <div v-if="isMulti" class="truncate text-[#1F2329] font-medium">
            {{ localForwardMode === 'merged' ? `[聊天记录] ${mergedTitle}` : `将逐条发送 ${forwardMsgs.length} 条消息` }}
          </div>
          <template v-else-if="singleMsg">
            <div class="mb-0.5 text-[11px] text-[#8F959E]">{{ $t('转发内容：') }}</div>
            <div v-if="singleMsg.msgType === 'image'" class="flex items-center gap-2">
              <img
                :src="singleMsg.content"
                class="h-10 w-14 rounded border border-[#E5E6EB] object-cover"
              />
              <span>{{ $t('[图片]') }}</span>
            </div>
            <div v-else-if="singleMsg.msgType === 'mixed'" class="flex items-center gap-2">
              <img
                v-if="singleMsg.images?.length"
                :src="singleMsg.images[0].content"
                class="h-10 w-14 rounded border border-[#E5E6EB] object-cover shrink-0"
              />
              <span class="truncate text-[#1F2329]">
                [{{ singleMsg.images?.length || 0 }}张图片] {{ singleMsg.content || '' }}
              </span>
            </div>
            <div v-else-if="singleMsg.msgType === 'forward'" class="truncate text-[#1F2329]">
              [聊天记录] {{ singleMsg.forwardTitle || singleMsg.content || '' }}
            </div>
            <div v-else-if="singleMsg.msgType === 'file'" class="truncate text-[#1F2329]">
              [文件] {{ singleMsg.fileName || '未命名文件' }}
            </div>
            <div v-else class="line-clamp-2 text-[#1F2329] break-words">
              {{ singleMsg.content }}
            </div>
          </template>
        </div>

        <!-- Search -->
        <div class="px-5 space-y-3">
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8F959E]" />
          <input
            v-model="searchQuery"
            type="text"
            :placeholder="$t('全局搜索群聊或通讯录联系人')"
            class="w-full rounded-[6px] border border-transparent bg-[#F5F6F7] py-1.5 pl-8 pr-7 text-[12.5px] text-[#1F2329] placeholder-[#8F959E] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
          />
          <button
            v-if="searchQuery"
            type="button"
            class="absolute right-2 top-1/2 -translate-y-1/2 text-[#8F959E] hover:text-[#1F2329]"
            @click="searchQuery = ''"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>

        <!-- Source Tab Switcher (hidden during global search) -->
        <div v-if="!searchQuery.trim()" class="flex items-center gap-1 rounded-[6px] bg-[#F2F3F5] p-0.5">
          <button
            type="button"
            class="flex-1 rounded-[4px] py-1 text-[12px] font-medium transition"
            :class="listTab === 'recent' ? 'bg-white text-[#2F7CF6] shadow-sm' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
            @click="listTab = 'recent'"
          >
            {{ $t('最近聊天') }}
          </button>
          <button
            type="button"
            class="flex-1 rounded-[4px] py-1 text-[12px] font-medium transition"
            :class="listTab === 'contacts' ? 'bg-white text-[#2F7CF6] shadow-sm' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
            @click="listTab = 'contacts'"
          >
            {{ $t('通讯录') }}
          </button>
        </div>
        <div v-else class="text-[11px] text-[#8F959E]">
          {{ $t('全局通讯录及群聊检索结果：') }}
        </div>

        <!-- Target List -->
        <div class="max-h-64 overflow-y-auto divide-y divide-[#F2F3F5] pb-2">
          <div
            v-if="targetItems.length === 0"
            class="py-8 text-center text-[12px] text-[#8F959E]"
          >
            {{ $t('暂无匹配的可转发会话或联系人') }}
          </div>

          <label
            v-for="item in targetItems"
            :key="item.key"
            class="flex cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-[#F5F6F7]"
          >
            <input
              v-model="selectedKeys"
              type="checkbox"
              :value="item.key"
              class="h-4 w-4 rounded border-[#D0D7E2] text-[#2F7CF6] focus:ring-[#2F7CF6]"
            />
            <Avatar
              :name="item.title"
              :color="item.avatarColor"
              :is-group="item.isGroup"
              :members="item.members"
              :size="30"
            />
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-1.5 text-[13px] text-[#1F2329]">
                <span class="truncate">{{ item.title }}</span>
                <span
                  v-if="item.isGroup"
                  class="shrink-0 rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[10px] text-[#2F7CF6]"
                >
                  {{ $t('群聊') }}
                </span>
              </div>
              <div class="truncate text-[11px] text-[#8F959E]">{{ item.subtitle }}</div>
            </div>
          </label>
        </div>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex items-center justify-end gap-2.5 border-t border-[#F2F3F5] bg-[#FAFBFD] px-5 py-3">
        <button
          type="button"
          class="rounded-[4px] border border-[#E5E6EB] bg-white px-4 py-1.5 text-[13px] text-[#646A73] hover:bg-[#F5F6F7]"
          @click="closeModal"
        >
          {{ $t('取消') }}
        </button>
        <button
          type="button"
          :disabled="selectedKeys.length === 0 || sending"
          class="rounded-[4px] bg-[#2F7CF6] px-4 py-1.5 text-[13px] text-white hover:bg-[#246BE0] disabled:opacity-45"
          @click="confirmForward"
        >
          {{ sending ? '转发中...' : `确定转发 (${selectedKeys.length})` }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { X, Search } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'
import { sortContactsByElinkAndAlpha } from '../utils/contacts'

const {
  state,
  activeSession,
  getContactById,
  getContactDisplayName,
  getSessionTitle,
  forwardMessagesToTargets
} = useImStore()

const searchQuery = ref('')
const listTab = ref('recent')
const selectedKeys = ref([])
const sending = ref(false)
const localForwardMode = ref('individual')

const forwardMsgs = computed(() => {
  if (Array.isArray(state.forwardTargetMsgs) && state.forwardTargetMsgs.length > 0) {
    return state.forwardTargetMsgs
  }
  return state.forwardTargetMsg ? [state.forwardTargetMsg] : []
})
const singleMsg = computed(() => (forwardMsgs.value.length === 1 ? forwardMsgs.value[0] : null))
const isMulti = computed(() => forwardMsgs.value.length > 1)
const isOpen = computed(() => forwardMsgs.value.length > 0)

const mergedTitle = computed(() => {
  const s = activeSession.value
  if (!s) return '聊天记录'
  if (s.type === 'group') return `${getSessionTitle(s)}的聊天记录`
  return `${state.currentUser.name}和${getSessionTitle(s)}的聊天记录`
})

watch(
  () => isOpen.value,
  (val) => {
    if (val) {
      searchQuery.value = ''
      listTab.value = 'recent'
      selectedKeys.value = []
      sending.value = false
      localForwardMode.value = state.forwardMode || 'individual'
    }
  }
)

const targetItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const items = []

  // Global search across all group sessions + all contacts
  if (q) {
    for (const s of state.sessions) {
      if (s.type !== 'group' || s.hidden) continue
      const title = getSessionTitle(s)
      const members = (s.memberIds || []).map(
        (id) => getContactById(id) || { id, name: id, avatarColor: '#2F7CF6' }
      )
      if (title.toLowerCase().includes(q)) {
        items.push({
          key: `session:${s.id}`,
          kind: 'session',
          id: s.id,
          title,
          subtitle: `${members.length} 名成员`,
          isGroup: true,
          members
        })
      }
    }
    const contacts = sortContactsByElinkAndAlpha(
      state.contacts.filter((c) => c.id !== state.currentUser.id),
      getContactDisplayName
    )
    for (const c of contacts) {
      const displayName = getContactDisplayName(c)
      const match =
        (displayName || '').toLowerCase().includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.remark || '').toLowerCase().includes(q) ||
        (c.empId || '').toLowerCase().includes(q) ||
        (c.dept || '').toLowerCase().includes(q) ||
        (c.ip || '').toLowerCase().includes(q)
      if (match) {
        items.push({
          key: `contact:${c.id}`,
          kind: 'contact',
          id: c.id,
          title: displayName,
          subtitle: `${c.dept || '内网部门'}${c.ip ? ` · ${c.ip}` : ''}`,
          avatarColor: c.avatarColor,
          isGroup: false,
          members: []
        })
      }
    }
    return items
  }

  // Tab 1 (Default): Recent message sessions
  if (listTab.value === 'recent') {
    const sortedSessions = state.sessions
      .filter((s) => !s.hidden)
      .slice()
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))

    for (const s of sortedSessions) {
      const isGroup = s.type === 'group'
      const title = getSessionTitle(s)
      if (isGroup) {
        const members = (s.memberIds || []).map(
          (id) => getContactById(id) || { id, name: id, avatarColor: '#2F7CF6' }
        )
        items.push({
          key: `session:${s.id}`,
          kind: 'session',
          id: s.id,
          title,
          subtitle: `${members.length} 名成员`,
          isGroup: true,
          members
        })
      } else {
        const peerId = (s.memberIds || []).find((id) => id !== state.currentUser.id)
        const peer = peerId ? getContactById(peerId) : null
        items.push({
          key: `session:${s.id}`,
          kind: 'session',
          id: s.id,
          title,
          subtitle: peer ? `${peer.dept || '内网部门'}${peer.ip ? ` · ${peer.ip}` : ''}` : '私聊会话',
          avatarColor: peer?.avatarColor || '#2F7CF6',
          isGroup: false,
          members: []
        })
      }
    }
    return items
  }

  // Tab 2: Address book (sorted alphabetically matching Contacts)
  const contacts = sortContactsByElinkAndAlpha(
    state.contacts.filter((c) => c.id !== state.currentUser.id),
    getContactDisplayName
  )
  for (const c of contacts) {
    items.push({
      key: `contact:${c.id}`,
      kind: 'contact',
      id: c.id,
      title: getContactDisplayName(c),
      subtitle: `${c.dept || '内网部门'}${c.ip ? ` · ${c.ip}` : ''}`,
      avatarColor: c.avatarColor,
      isGroup: false,
      members: []
    })
  }
  return items
})

function closeModal() {
  state.forwardTargetMsg = null
  state.forwardTargetMsgs = []
}

async function confirmForward() {
  if (forwardMsgs.value.length === 0 || selectedKeys.value.length === 0 || sending.value) return
  sending.value = true
  try {
    const targets = selectedKeys.value.map((key) => {
      const idx = key.indexOf(':')
      return { kind: key.slice(0, idx), id: key.slice(idx + 1) }
    })
    await forwardMessagesToTargets(forwardMsgs.value, targets, {
      mode: isMulti.value ? localForwardMode.value : 'individual',
      title: mergedTitle.value
    })
    closeModal()
  } finally {
    sending.value = false
  }
}
</script>
