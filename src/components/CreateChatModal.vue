<template>
  <div
    v-if="state.showCreateChatModal"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
    @click.self="closeModal"
  >
    <div class="w-full max-w-[440px] rounded-[10px] bg-white shadow-2xl border border-[#E5E6EB] overflow-hidden">
      <!-- Header -->
      <div class="flex items-center justify-between border-b border-[#F2F3F5] px-5 py-3.5">
        <h3 class="text-[15px] font-semibold text-[#1F2329]">
          {{ state.createChatPreset === 'add-to-session' ? $t('添加群成员') : $t('发起内网群聊 / 选择成员') }}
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
      <div class="p-5 space-y-4">
        <div v-if="state.createChatPreset !== 'add-to-session'">
          <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">{{ $t('群聊名称（留空则自动生成）') }}</label>
          <input
            v-model="groupName"
            type="text"
            :placeholder="$t('例如：信创终端联调沟通群')"
            class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 text-[13px] focus:border-[#2F7CF6] focus:outline-none"
          />
        </div>

        <div>
          <div class="flex items-center justify-between text-[12px] text-[#8F959E] mb-2">
            <span>
              {{
                currentLocale === 'en-US'
                  ? (state.createChatPreset === 'add-to-session'
                    ? `NVV-Link users not in group (${selectedIds.length} selected)`
                    : `Users discovered in whitelist (${selectedIds.length} selected, group chat for NVV-Link only)`)
                  : (state.createChatPreset === 'add-to-session'
                    ? `仅显示未入群的内网Link用户（已选 ${selectedIds.length} 人）`
                    : `白名单网段内发现的用户（已选 ${selectedIds.length} 人，仅内网Link支持群聊）`)
              }}
            </span>
          </div>
          <div class="relative mb-2">
            <Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8F959E]" />
            <input
              v-model="memberSearch"
              type="text"
              :placeholder="$t('搜索联系人姓名、工号、部门或 IP')"
              class="w-full rounded-[6px] border border-transparent bg-[#F5F6F7] py-1.5 pl-8 pr-7 text-[12.5px] text-[#1F2329] placeholder-[#8F959E] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
            />
            <button
              v-if="memberSearch"
              type="button"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-[#8F959E] hover:text-[#1F2329]"
              @click="memberSearch = ''"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </div>
          <div class="max-h-64 overflow-y-auto divide-y divide-[#F2F3F5]">
            <div
              v-if="selectableContacts.length === 0"
              class="py-8 text-center text-[12px] text-[#8F959E]"
            >
              {{ state.createChatPreset === 'add-to-session' ? $t('暂无可邀请的内网Link成员') : $t('当前白名单网段内暂未发现其他在线用户') }}
            </div>

            <div
              v-for="c in selectableContacts"
              :key="c.id"
              class="flex items-center justify-between px-3 py-2 hover:bg-[#F5F6F7]"
            >
              <label
                class="flex flex-1 min-w-0 items-center gap-2.5"
                :class="isElinkUser(c) ? 'cursor-pointer' : 'cursor-not-allowed opacity-70'"
              >
                <input
                  v-model="selectedIds"
                  type="checkbox"
                  :value="c.id"
                  :disabled="!isElinkUser(c)"
                  class="h-4 w-4 rounded border-[#D0D7E2] text-[#2F7CF6] focus:ring-[#2F7CF6] disabled:cursor-not-allowed disabled:opacity-50"
                />
                <Avatar :name="c.name" :color="c.avatarColor" :size="30" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center gap-1.5 text-[13px] text-[#1F2329]">
                    <span class="truncate">{{ getContactDisplayName(c) }}</span>
                    <span
                      v-if="!isElinkUser(c)"
                      class="shrink-0 rounded bg-[#F2F3F5] px-1.5 py-0.5 text-[10px] text-[#8F959E]"
                    >
                      {{ $t('飞鸽仅单聊') }}
                    </span>
                  </div>
                  <div class="text-[11px] text-[#8F959E] truncate">{{ c.dept }} · {{ c.ip || '内网' }}</div>
                </div>
              </label>

              <button
                v-if="state.createChatPreset !== 'add-to-session'"
                type="button"
                class="ml-2 shrink-0 rounded px-2 py-1 text-[11.5px] text-[#2F7CF6] hover:bg-[#EEF5FF]"
                @click="startDm(c)"
              >
                {{ $t('单聊') }}
              </button>
            </div>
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
          :disabled="selectedIds.length === 0"
          class="rounded-[4px] bg-[#2F7CF6] px-4 py-1.5 text-[13px] text-white hover:bg-[#246BE0] disabled:opacity-45"
          @click="submitGroupOrAdd"
        >
          {{ state.createChatPreset === 'add-to-session' ? $t('确定添加') : $t('创建群聊') }}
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
import { currentLocale } from '../utils/i18n'
import { isNativeElinkUser, sortContactsByElinkAndAlpha } from '../utils/contacts'

const {
  state,
  activeSession,
  getContactDisplayName,
  openOrCreateDm,
  createGroupChat,
  addMembersToActiveSession
} = useImStore()

const groupName = ref('')
const selectedIds = ref([])
const memberSearch = ref('')

watch(
  () => state.showCreateChatModal,
  (visible) => {
    if (visible) {
      groupName.value = ''
      selectedIds.value = []
      memberSearch.value = ''
    }
  }
)

function isElinkUser(c) {
  return isNativeElinkUser(c)
}

const selectableContacts = computed(() => {
  const q = memberSearch.value.trim().toLowerCase()
  let others = state.contacts.filter((c) => c.id !== state.currentUser.id)
  if (state.createChatPreset === 'add-to-session' && activeSession.value) {
    const existingIds = new Set(activeSession.value.memberIds || [])
    const existingIps = new Set(
      (activeSession.value.memberIds || [])
        .map((id) => state.contacts.find((x) => x.id === id)?.ip)
        .filter(Boolean)
    )
    others = others.filter(
      (c) => isElinkUser(c) && !existingIds.has(c.id) && (!c.ip || !existingIps.has(c.ip))
    )
  }
  if (q) {
    others = others.filter(
      (c) =>
        (getContactDisplayName(c) || '').toLowerCase().includes(q) ||
        (c.name || '').toLowerCase().includes(q) ||
        (c.empId || '').toLowerCase().includes(q) ||
        (c.dept || '').toLowerCase().includes(q) ||
        (c.ip || '').toLowerCase().includes(q)
    )
  }
  return sortContactsByElinkAndAlpha(others, getContactDisplayName)
})

function closeModal() {
  state.showCreateChatModal = false
}

function startDm(contact) {
  openOrCreateDm(contact)
  closeModal()
}

function submitGroupOrAdd() {
  if (selectedIds.value.length === 0) return
  if (state.createChatPreset === 'add-to-session') {
    addMembersToActiveSession(selectedIds.value)
  } else {
    createGroupChat({ name: groupName.value, memberIds: selectedIds.value })
  }
  closeModal()
}
</script>
