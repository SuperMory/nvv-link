<template>
  <div
    class="w-[290px] rounded-lg border border-[#E5E6EB] bg-white shadow-xl overflow-hidden text-left select-text"
    @click.stop
  >
    <div class="p-4 space-y-3">
      <div class="flex items-center gap-3">
        <Avatar
          :name="user.name"
          :color="user.avatarColor"
          :avatar="user.avatar"
          :size="44"
        />
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-1.5">
            <span class="truncate text-[15px] font-semibold text-[#1F2329]">
              {{ displayName }}
            </span>
            <span
              class="shrink-0 rounded px-1.5 py-0.5 text-[10px]"
              :class="user.online ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'"
            >
              {{ user.online ? '在线' : '离线' }}
            </span>
          </div>
          <div v-if="hasRemark" class="mt-0.5 text-[11.5px] text-[#8F959E] truncate">
            昵称：{{ user.name }}
          </div>
          <div class="mt-0.5 text-[12px] text-[#8F959E] truncate">
            {{ user.dept || '内网同事' }}
          </div>
        </div>
        <button
          v-if="closable"
          type="button"
          class="self-start rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="$emit('close')"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>

      <div class="rounded-md border border-[#E5E6EB] bg-[#F7F8FA] p-2.5 space-y-1.5 text-[12px]">
        <div v-if="!isSelf" class="flex items-center justify-between gap-2 pb-1 border-b border-[#E5E6EB]">
          <span class="text-[#8F959E] shrink-0">备注名</span>
          <div v-if="editingRemark" class="flex flex-1 items-center justify-end gap-1">
            <input
              ref="remarkInputRef"
              v-model="remarkDraft"
              type="text"
              maxlength="24"
              placeholder="输入备注名"
              class="w-28 rounded border border-[#2F7CF6] bg-white px-1.5 py-0.5 text-[11.5px] text-[#1F2329] focus:outline-none"
              @keydown.enter.prevent="saveRemark"
              @keydown.esc.prevent="editingRemark = false"
            />
            <button
              type="button"
              class="rounded bg-[#2F7CF6] px-1.5 py-0.5 text-[11px] text-white hover:bg-[#246BE0]"
              @click="saveRemark"
            >
              确定
            </button>
          </div>
          <button
            v-else
            type="button"
            class="flex items-center gap-1 text-right hover:text-[#2F7CF6] transition truncate max-w-[170px]"
            :class="hasRemark ? 'text-[#1F2329] font-medium' : 'text-[#8F959E]'"
            title="点击设置备注名"
            @click="startEditRemark"
          >
            <span class="truncate">{{ currentRemark || '点击设置备注' }}</span>
            <Pencil class="h-3 w-3 shrink-0 text-[#8F959E]" />
          </button>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E] shrink-0">工号</span>
          <span class="text-[#1F2329] truncate">{{ user.empId || '未设置' }}</span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E] shrink-0">内网 IP</span>
          <button
            v-if="user.ip"
            type="button"
            class="font-mono text-[#1F2329] hover:text-[#2F7CF6] hover:underline cursor-pointer truncate text-right"
            title="点击复制 IP"
            @click.stop="copyIp(user.ip)"
          >
            {{ user.ip }}
          </button>
          <span v-else class="font-mono text-[#1F2329] truncate">-</span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E] shrink-0">协议类型</span>
          <span class="text-[#1F2329] truncate">
            {{ isIpmsgUser ? '飞鸽 / 内网通 (2425)' : '内网Link 直连' }}
          </span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E] shrink-0">{{ isSelf ? '本机版本' : '对方版本' }}</span>
          <span class="font-mono text-[#1F2329] truncate">
            <template v-if="isIpmsgUser">非内网Link客户端</template>
            <template v-else-if="isSelf">{{ formatVersion(state.currentUser.appVersion) }}</template>
            <template v-else>{{ user.appVersion ? formatVersion(user.appVersion) : '未知（旧版本）' }}</template>
          </span>
        </div>
        <div class="border-t border-[#E5E6EB] pt-1.5">
          <div class="text-[#8F959E] mb-0.5 text-[11px]">个人介绍</div>
          <div
            class="text-[11.5px] leading-[1.45] whitespace-pre-wrap break-words max-h-20 overflow-y-auto"
            :class="user.bio ? 'text-[#1F2329]' : 'text-[#BBBFC4]'"
          >
            {{ user.bio || '未填写个人介绍' }}
          </div>
        </div>
      </div>

      <div v-if="showMessageBtn && !isSelf" class="flex gap-2">
        <button
          type="button"
          class="flex-1 rounded-[4px] bg-[#2F7CF6] py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition"
          @click="$emit('send-message', user)"
        >
          发送消息
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { X, Pencil } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'

const props = defineProps({
  user: { type: Object, required: true },
  closable: { type: Boolean, default: true },
  showMessageBtn: { type: Boolean, default: false }
})

defineEmits(['close', 'send-message'])

const { state, getContactDisplayName, setContactRemark, showToast } = useImStore()

const editingRemark = ref(false)
const remarkDraft = ref('')
const remarkInputRef = ref(null)

const currentRemark = computed(() => (props.user?.id ? String(state.contactRemarks?.[props.user.id] || '').trim() : ''))
const hasRemark = computed(() => Boolean(currentRemark.value))
const displayName = computed(() => getContactDisplayName(props.user))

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

const isSelf = computed(() => props.user?.id === state.currentUser.id)
const isIpmsgUser = computed(
  () => props.user?.protocol === 'ipmsg' || String(props.user?.id || '').startsWith('ipmsg-')
)

function formatVersion(v) {
  if (!v) return '未知'
  return String(v).startsWith('v') ? v : `v${v}`
}
</script>
