<template>
  <div class="flex flex-1 flex-col bg-white overflow-y-auto select-text">
    <div class="flex flex-1 items-center justify-center px-8 py-10">
      <div class="w-full max-w-[420px]">
        <!-- Top Header: Avatar + Name + More Menu -->
        <div class="flex items-start justify-between gap-4 pb-6 border-b border-[#EBEEF5]">
          <div class="flex items-center gap-4 min-w-0">
            <div class="relative shrink-0">
              <Avatar
                :name="user.name"
                :color="user.avatarColor"
                :avatar="user.avatar"
                :size="64"
              />
              <span
                class="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white"
                :class="user.online ? 'bg-emerald-500' : 'bg-slate-300'"
              />
            </div>

            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h2 class="truncate text-[18px] font-semibold text-[#1F2329]">
                  {{ displayName }}
                </h2>
                <span
                  class="shrink-0 rounded px-1.5 py-0.5 text-[10.5px] font-medium"
                  :class="user.online ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'"
                >
                  {{ user.online ? $t('在线') : $t('离线') }}
                </span>
              </div>
              <div v-if="hasRemark" class="mt-1 text-[12.5px] text-[#8F959E] truncate">
                {{ $t('昵称：') }}{{ user.name }}
              </div>
              <div class="mt-0.5 text-[12.5px] text-[#8F959E] truncate">
                {{ user.dept || $t('内网部门') }}
                <span v-if="user.empId"> · {{ $t('工号') }} {{ user.empId }}</span>
              </div>
            </div>
          </div>

          <div v-if="!isSelf" class="relative shrink-0">
            <button
              type="button"
              class="flex h-8 w-8 items-center justify-center rounded-md text-[#8F959E] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
              :title="$t('更多操作')"
              @click.stop="showMoreMenu = !showMoreMenu"
            >
              <MoreHorizontal class="h-4 w-4" />
            </button>

            <div
              v-if="showMoreMenu"
              class="absolute right-0 top-9 z-30 w-36 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[12.5px]"
              @click.stop
            >
              <button
                type="button"
                class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
                @click="showMoreMenu = false; startEditRemark()"
              >
                <Pencil class="h-3.5 w-3.5 text-[#5C6B7F]" />
                {{ $t('设置备注') }}
              </button>
              <button
                type="button"
                class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-red-600 hover:bg-red-50"
                @click="showMoreMenu = false; confirmDelete = true"
              >
                <Trash2 class="h-3.5 w-3.5" />
                {{ $t('删除好友') }}
              </button>
            </div>
          </div>
        </div>

        <!-- Section 1: Friend Profile (朋友资料) -->
        <div class="py-5 border-b border-[#EBEEF5] space-y-3 text-[13px]">
          <div class="text-[12px] text-[#8F959E]">{{ $t('朋友资料') }}</div>

          <div v-if="!isSelf" class="flex items-center gap-6">
            <span class="w-16 shrink-0 text-[#8F959E]">{{ $t('备注') }}</span>
            <div v-if="editingRemark" class="flex flex-1 items-center gap-2">
              <input
                ref="remarkInputRef"
                v-model="remarkDraft"
                type="text"
                maxlength="24"
                :placeholder="$t('输入备注名（留空恢复原名）')"
                class="flex-1 rounded border border-[#2F7CF6] bg-white px-2 py-1 text-[12.5px] text-[#1F2329] focus:outline-none"
                @keydown.enter.prevent="saveRemark"
                @keydown.esc.prevent="editingRemark = false"
              />
              <button
                type="button"
                class="rounded bg-[#2F7CF6] px-2.5 py-1 text-[12px] text-white hover:bg-[#246BE0]"
                @click="saveRemark"
              >
                {{ $t('确定') }}
              </button>
              <button
                type="button"
                class="rounded border border-[#E5E6EB] px-2 py-1 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                @click="editingRemark = false"
              >
                {{ $t('取消') }}
              </button>
            </div>
            <button
              v-else
              type="button"
              class="group flex items-center gap-1.5 text-left hover:text-[#2F7CF6] transition min-w-0"
              :class="hasRemark ? 'text-[#1F2329]' : 'text-[#8F959E]'"
              @click="startEditRemark"
            >
              <span class="truncate">{{ currentRemark || $t('点击添加备注') }}</span>
              <Pencil class="h-3 w-3 shrink-0 text-[#8F959E] opacity-70 group-hover:text-[#2F7CF6]" />
            </button>
          </div>

          <div class="flex items-center gap-6">
            <span class="w-16 shrink-0 text-[#8F959E]">{{ $t('部门') }}</span>
            <span class="text-[#1F2329] truncate">{{ user.dept || '内网部门' }}</span>
          </div>

          <div class="flex items-center gap-6">
            <span class="w-16 shrink-0 text-[#8F959E]">{{ $t('工号') }}</span>
            <span class="text-[#1F2329] truncate">{{ user.empId || '未设置' }}</span>
          </div>
        </div>

        <!-- Section 2: More Info (更多信息) -->
        <div class="py-5 border-b border-[#EBEEF5] space-y-3 text-[13px]">
          <div class="text-[12px] text-[#8F959E]">{{ $t('更多信息') }}</div>

          <div class="flex items-center gap-6">
            <span class="w-16 shrink-0 text-[#8F959E]">{{ $t('内网 IP') }}</span>
            <button
              v-if="user.ip"
              type="button"
              class="font-mono text-[#1F2329] hover:text-[#2F7CF6] hover:underline cursor-pointer truncate"
              :title="$t('点击复制 IP')"
              @click="copyIp(user.ip)"
            >
              {{ user.ip }}
            </button>
            <span v-else class="font-mono text-[#8F959E]">-</span>
          </div>

          <div class="flex items-center gap-6">
            <span class="w-16 shrink-0 text-[#8F959E]">{{ $t('协议类型') }}</span>
            <span class="text-[#1F2329]">
              {{ isIpmsgUser ? '飞鸽 / 内网通 (2425)' : '内网Link 直连' }}
            </span>
          </div>

          <div class="flex items-center gap-6">
            <span class="w-16 shrink-0 text-[#8F959E]">{{ isSelf ? '本机版本' : '客户端版本' }}</span>
            <span class="font-mono text-[#1F2329]">
              <template v-if="isIpmsgUser">{{ $t('非内网Link客户端') }}</template>
              <template v-else-if="isSelf">{{ formatVersion(state.currentUser.appVersion) }}</template>
              <template v-else>{{ user.appVersion ? formatVersion(user.appVersion) : '未知（旧版本）' }}</template>
            </span>
          </div>

          <div class="flex items-start gap-6">
            <span class="w-16 shrink-0 text-[#8F959E]">{{ $t('个人介绍') }}</span>
            <span
              class="flex-1 leading-relaxed whitespace-pre-wrap break-words"
              :class="user.bio ? 'text-[#1F2329]' : 'text-[#BBBFC4]'"
            >
              {{ user.bio || '未填写个人介绍' }}
            </span>
          </div>
        </div>

        <!-- Bottom Action Bar (WeChat-style icon + label buttons) -->
        <div v-if="!isSelf" class="pt-7 flex items-center justify-center gap-12">
          <button
            type="button"
            class="group flex flex-col items-center gap-2 text-[#5C6B7F] hover:text-[#2F7CF6] transition"
            @click="$emit('send-message', user)"
          >
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F6F7] group-hover:bg-[#E8F3FF] transition">
              <MessageCircle class="h-5 w-5" />
            </span>
            <span class="text-[12.5px]">{{ $t('发消息') }}</span>
          </button>

          <button
            type="button"
            class="group flex flex-col items-center gap-2 text-[#5C6B7F] hover:text-[#2F7CF6] transition"
            @click="$emit('nudge', user)"
          >
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F6F7] group-hover:bg-[#E8F3FF] transition">
              <Smile class="h-5 w-5" />
            </span>
            <span class="text-[12.5px]">{{ $t('拍一拍') }}</span>
          </button>

          <button
            type="button"
            class="group flex flex-col items-center gap-2 text-[#5C6B7F] hover:text-red-600 transition"
            @click="confirmDelete = true"
          >
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F6F7] group-hover:bg-red-50 transition">
              <Trash2 class="h-5 w-5" />
            </span>
            <span class="text-[12.5px]">{{ $t('删除好友') }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- Delete Friend Confirmation Modal -->
    <div
      v-if="confirmDelete"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/30"
      @click.self="confirmDelete = false"
    >
      <div class="w-[340px] rounded-lg bg-white p-5 shadow-2xl border border-[#E5E6EB]">
        <h4 class="text-[15px] font-semibold text-[#1F2329]">{{ $t('删除好友') }}</h4>
        <p class="mt-2 text-[12.5px] leading-relaxed text-[#5C6B7F]">
          {{ $t('确定要将') }} <span class="font-medium text-[#1F2329]">{{ displayName }}</span> {{ $t('从通讯录中删除吗？同时会清除与该好友的本地私聊会话与聊天记录。') }}
        </p>
        <div class="mt-4 flex justify-end gap-2">
          <button
            type="button"
            class="rounded border border-[#E5E6EB] px-3 py-1.5 text-[12.5px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
            @click="confirmDelete = false"
          >
            {{ $t('取消') }}
          </button>
          <button
            type="button"
            class="rounded bg-red-600 px-3 py-1.5 text-[12.5px] text-white hover:bg-red-700"
            @click="confirmDeleteFriend"
          >
            {{ $t('确认删除') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { MessageCircle, Smile, Trash2, Pencil, MoreHorizontal } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'

const props = defineProps({
  user: { type: Object, required: true }
})

defineEmits(['send-message', 'nudge'])

const { state, getContactDisplayName, setContactRemark, deleteFriend, showToast } = useImStore()

const editingRemark = ref(false)
const remarkDraft = ref('')
const remarkInputRef = ref(null)
const showMoreMenu = ref(false)
const confirmDelete = ref(false)

watch(
  () => props.user?.id,
  () => {
    editingRemark.value = false
    showMoreMenu.value = false
    confirmDelete.value = false
  }
)

const currentRemark = computed(() =>
  props.user?.id ? String(state.contactRemarks?.[props.user.id] || '').trim() : ''
)
const hasRemark = computed(() => Boolean(currentRemark.value))
const displayName = computed(() => getContactDisplayName(props.user))
const isSelf = computed(() => props.user?.id === state.currentUser.id)
const isIpmsgUser = computed(
  () => props.user?.protocol === 'ipmsg' || String(props.user?.id || '').startsWith('ipmsg-')
)

function startEditRemark() {
  remarkDraft.value = currentRemark.value
  editingRemark.value = true
  nextTick(() => {
    remarkInputRef.value?.focus()
    remarkInputRef.value?.select()
  })
}

function saveRemark() {
  if (!props.user?.id) return
  setContactRemark(props.user.id, remarkDraft.value)
  editingRemark.value = false
}

async function copyIp(ip) {
  if (!ip || !navigator.clipboard) return
  await navigator.clipboard.writeText(ip).catch(() => {})
  showToast(`已复制 IP：${ip}`)
}

function confirmDeleteFriend() {
  if (!props.user?.id) return
  deleteFriend(props.user.id, { deleteDmSession: true })
  confirmDelete.value = false
}

function formatVersion(v) {
  if (!v) return '未知'
  return String(v).startsWith('v') ? v : `v${v}`
}
</script>
