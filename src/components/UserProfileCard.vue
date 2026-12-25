<template>
  <div
    class="w-[290px] rounded-[10px] border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden text-left select-text"
    @click.stop
  >
    <div class="p-4 flex items-start gap-3">
      <Avatar
        :name="user.name"
        :color="user.avatarColor"
        :avatar="user.avatar"
        :size="48"
        class="shrink-0 rounded-[8px]"
      />
      <div class="min-w-0 flex-1 space-y-0.5">
        <div class="flex items-center gap-1.5">
          <span class="truncate text-[15px] font-semibold text-[#1F2329]">
            {{ displayName }}
          </span>
          <span
            class="h-2 w-2 shrink-0 rounded-full"
            :class="user.online ? 'bg-[#07C160]' : 'bg-[#C9CDD4]'"
            :title="user.online ? $t('在线') : $t('离线')"
          />
        </div>
        <div v-if="hasRemark" class="text-[11.5px] text-[#8F959E] truncate">
          {{ $t('昵称：') }}{{ user.name }}
        </div>
        <div class="text-[12px] text-[#8F959E] truncate">
          {{ user.dept || $t('内网同事') }}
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

    <div class="border-t border-[#F2F3F5] px-4 py-2.5 space-y-1.5 text-[12px]">
      <div v-if="!isSelf" class="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F2F3F5]">
        <span class="text-[#8F959E] shrink-0">{{ $t('备注名') }}</span>
        <div v-if="editingRemark" class="flex flex-1 items-center justify-end gap-1">
          <input
            ref="remarkInputRef"
            v-model="remarkDraft"
            type="text"
            maxlength="24"
            :placeholder="$t('输入备注名')"
            class="w-28 rounded border border-[#2F7CF6] bg-white px-1.5 py-0.5 text-[11.5px] text-[#1F2329] focus:outline-none"
            @keydown.enter.prevent="saveRemark"
            @keydown.esc.prevent="editingRemark = false"
          />
          <button
            type="button"
            class="text-[11.5px] text-[#2F7CF6] hover:underline shrink-0"
            @click="saveRemark"
          >
            {{ $t('保存') }}
          </button>
        </div>
        <button
          v-else
          type="button"
          class="flex items-center gap-1 text-right hover:text-[#2F7CF6] transition truncate max-w-[170px]"
          :class="hasRemark ? 'text-[#1F2329] font-medium' : 'text-[#8F959E]'"
          :title="$t('点击设置备注')"
          @click="startEditRemark"
        >
          <span class="truncate">{{ currentRemark || $t('点击设置备注') }}</span>
          <Pencil class="h-3 w-3 shrink-0 text-[#8F959E]" />
        </button>
      </div>
      <div class="flex justify-between gap-2">
        <span class="text-[#8F959E] shrink-0">{{ $t('工号') }}</span>
        <span class="text-[#1F2329] truncate">{{ user.empId || $t('未设置') }}</span>
      </div>
      <div class="flex justify-between gap-2">
        <span class="text-[#8F959E] shrink-0">{{ $t('内网 IP') }}</span>
        <button
          v-if="user.ip"
          type="button"
          class="font-mono text-[#1F2329] hover:text-[#2F7CF6] hover:underline cursor-pointer truncate text-right"
          :title="$t('点击复制 IP')"
          @click.stop="copyIp(user.ip)"
        >
          {{ user.ip }}
        </button>
        <span v-else class="font-mono text-[#1F2329] truncate">-</span>
      </div>
      <div class="flex justify-between gap-2">
        <span class="text-[#8F959E] shrink-0">{{ $t('协议类型') }}</span>
        <span class="text-[#1F2329] truncate">
          {{ isIpmsgUser ? $t('飞鸽 / 内网通 (2425)') : $t('内网Link 直连') }}
        </span>
      </div>
      <div class="flex justify-between gap-2">
        <span class="text-[#8F959E] shrink-0">{{ isSelf ? $t('本机版本') : $t('对方版本') }}</span>
        <span class="font-mono text-[#1F2329] truncate">
          <template v-if="isIpmsgUser">{{ $t('非内网Link客户端') }}</template>
          <template v-else-if="isSelf">{{ formatVersion(state.currentUser.appVersion) }}</template>
          <template v-else>{{ user.appVersion ? formatVersion(user.appVersion) : $t('未知（旧版本）') }}</template>
        </span>
      </div>
    </div>

    <div class="border-t border-[#F2F3F5] px-4 py-2.5">
      <div class="text-[#8F959E] mb-0.5 text-[11px]">{{ $t('个人介绍') }}</div>
      <div
        class="text-[11.5px] leading-[1.45] whitespace-pre-wrap break-words max-h-20 overflow-y-auto"
        :class="user.bio ? 'text-[#1F2329]' : 'text-[#BBBFC4]'"
      >
        {{ user.bio || $t('未填写个人介绍') }}
      </div>
    </div>

    <div v-if="showMessageBtn && !isSelf" class="border-t border-[#F2F3F5] bg-[#FAFBFD]">
      <button
        type="button"
        class="w-full py-2 text-[12.5px] font-medium text-[#576B95] hover:bg-[#F2F3F5] transition"
        @click="$emit('send-message', user)"
      >
        {{ $t('发消息') }}
      </button>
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
