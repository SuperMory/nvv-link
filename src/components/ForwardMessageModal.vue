<template>
  <div
    v-if="state.forwardTargetMsg"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
    @click.self="closeModal"
  >
    <div class="w-full max-w-[440px] rounded-lg border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <!-- Header -->
      <div class="flex items-center justify-between border-b border-[#E5E6EB] px-5 py-3.5">
        <h3 class="text-[15px] font-semibold text-[#1F2329]">转发消息</h3>
        <button
          type="button"
          class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="closeModal"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Body -->
      <div class="p-5 space-y-3.5">
        <!-- Message Preview -->
        <div class="rounded-[4px] border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-2 text-[12px] text-[#5C6B7F]">
          <div class="mb-0.5 text-[11px] text-[#8F959E]">转发内容：</div>
          <div v-if="state.forwardTargetMsg.msgType === 'image'" class="flex items-center gap-2">
            <img
              :src="state.forwardTargetMsg.content"
              class="h-10 w-14 rounded border border-[#E5E6EB] object-cover"
            />
            <span>[图片]</span>
          </div>
          <div v-else-if="state.forwardTargetMsg.msgType === 'file'" class="truncate text-[#1F2329]">
            [文件] {{ state.forwardTargetMsg.fileName || '未命名文件' }}
          </div>
          <div v-else class="line-clamp-2 text-[#1F2329] break-words">
            {{ state.forwardTargetMsg.content }}
          </div>
        </div>

        <!-- Search -->
        <div class="relative">
          <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8F959E]" />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="搜索群聊或联系人"
            class="w-full rounded-[4px] border border-[#E5E6EB] bg-[#F7F8FA] py-1.5 pl-8 pr-7 text-[12.5px] text-[#1F2329] placeholder-[#8F959E] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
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

        <!-- Target List -->
        <div class="max-h-64 overflow-y-auto divide-y divide-[#F5F6F7] border border-[#E5E6EB] rounded-[4px]">
          <div
            v-if="targetItems.length === 0"
            class="py-8 text-center text-[12px] text-[#8F959E]"
          >
            暂无匹配的可转发会话或联系人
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
                  群聊
                </span>
              </div>
              <div class="truncate text-[11px] text-[#8F959E]">{{ item.subtitle }}</div>
            </div>
          </label>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex items-center justify-end gap-2.5 border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3">
        <button
          type="button"
          class="rounded-[4px] border border-[#E5E6EB] bg-white px-4 py-1.5 text-[13px] text-[#646A73] hover:bg-[#F5F6F7]"
          @click="closeModal"
        >
          取消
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
  getContactById,
  getSessionTitle,
  forwardMessageToTargets
} = useImStore()

const searchQuery = ref('')
const selectedKeys = ref([])
const sending = ref(false)

watch(
  () => state.forwardTargetMsg,
  (val) => {
    if (val) {
      searchQuery.value = ''
      selectedKeys.value = []
      sending.value = false
    }
  }
)

const targetItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  const items = []

  // Group sessions
  for (const s of state.sessions) {
    if (s.type !== 'group' || s.hidden) continue
    const title = getSessionTitle(s)
    const members = (s.memberIds || []).map(
      (id) => getContactById(id) || { id, name: id, avatarColor: '#2F7CF6' }
    )
    if (!q || title.toLowerCase().includes(q)) {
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

  // Contacts (sorted by Elink priority + A-Z)
  const contacts = sortContactsByElinkAndAlpha(
    state.contacts.filter((c) => c.id !== state.currentUser.id)
  )
  for (const c of contacts) {
    const match =
      !q ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.empId || '').toLowerCase().includes(q) ||
      (c.dept || '').toLowerCase().includes(q) ||
      (c.ip || '').toLowerCase().includes(q)
    if (match) {
      items.push({
        key: `contact:${c.id}`,
        kind: 'contact',
        id: c.id,
        title: c.name,
        subtitle: `${c.dept || '内网部门'}${c.ip ? ` · ${c.ip}` : ''}`,
        avatarColor: c.avatarColor,
        isGroup: false,
        members: []
      })
    }
  }

  return items
})

function closeModal() {
  state.forwardTargetMsg = null
}

async function confirmForward() {
  if (!state.forwardTargetMsg || selectedKeys.value.length === 0 || sending.value) return
  sending.value = true
  try {
    const targets = selectedKeys.value.map((key) => {
      const idx = key.indexOf(':')
      return { kind: key.slice(0, idx), id: key.slice(idx + 1) }
    })
    await forwardMessageToTargets(state.forwardTargetMsg, targets)
    closeModal()
  } finally {
    sending.value = false
  }
}
</script>
