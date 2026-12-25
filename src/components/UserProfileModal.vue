<template>
  <div
    v-if="state.profileModalUser"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
    @click.self="state.profileModalUser = null"
  >
    <div class="w-full max-w-[320px] rounded-[10px] border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <div class="p-5 flex items-start gap-3.5">
        <Avatar
          :name="state.profileModalUser.name"
          :color="state.profileModalUser.avatarColor"
          :avatar="state.profileModalUser.avatar"
          :size="52"
          class="shrink-0 rounded-[8px]"
        />
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5">
            <span class="truncate text-[15.5px] font-semibold text-[#1F2329]">
              {{ displayName }}
            </span>
            <span
              class="h-2 w-2 shrink-0 rounded-full"
              :class="state.profileModalUser.online ? 'bg-[#07C160]' : 'bg-[#C9CDD4]'"
              :title="state.profileModalUser.online ? $t('在线') : $t('离线')"
            />
          </div>
          <div v-if="hasRemark" class="truncate text-[11.5px] text-[#8F959E]">
            {{ $t('昵称：') }}{{ state.profileModalUser.name }}
          </div>
          <div class="truncate text-[12px] text-[#8F959E]">
            {{ state.profileModalUser.dept || $t('内网同事') }}
          </div>
        </div>
      </div>

      <div class="border-t border-[#F2F3F5] px-5 py-3 space-y-2 text-[12.5px]">
        <div v-if="!isSelf" class="flex items-center justify-between gap-2 pb-2 border-b border-[#F2F3F5]">
          <span class="text-[#8F959E] shrink-0">{{ $t('备注名') }}</span>
          <div v-if="editingRemark" class="flex flex-1 items-center justify-end gap-1.5">
            <input
              ref="remarkInputRef"
              v-model="remarkDraft"
              type="text"
              maxlength="24"
              :placeholder="$t('输入备注名（留空清除）')"
              class="w-36 rounded border border-[#2F7CF6] bg-white px-2 py-0.5 text-[12px] text-[#1F2329] focus:outline-none"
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
            class="flex items-center gap-1 hover:text-[#2F7CF6] transition truncate max-w-[190px]"
            :class="hasRemark ? 'text-[#1F2329] font-medium' : 'text-[#8F959E]'"
            :title="$t('点击设置备注')"
            @click="startEditRemark"
          >
            <span class="truncate">{{ currentRemark || $t('点击设置备注') }}</span>
            <Pencil class="h-3 w-3 shrink-0 text-[#8F959E]" />
          </button>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E]">{{ $t('工号') }}</span>
          <span class="text-[#1F2329]">{{ state.profileModalUser.empId || $t('未设置') }}</span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E]">{{ $t('内网 IP') }}</span>
          <button
            v-if="state.profileModalUser.ip"
            type="button"
            class="font-mono text-[#1F2329] hover:text-[#2F7CF6] hover:underline cursor-pointer"
            :title="$t('点击复制 IP')"
            @click="copyIp(state.profileModalUser.ip)"
          >
            {{ state.profileModalUser.ip }}
          </button>
          <span v-else class="font-mono text-[#1F2329]">-</span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E]">{{ $t('协议类型') }}</span>
          <span class="text-[#1F2329]">
            {{ isIpmsgUser ? $t('飞鸽 / 内网通 (2425)') : $t('内网Link 直连') }}
          </span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E]">{{ isSelf ? $t('本机版本') : $t('对方版本') }}</span>
          <span class="font-mono text-[#1F2329]">
            <template v-if="isIpmsgUser">{{ $t('非内网Link客户端') }}</template>
            <template v-else-if="isSelf">{{ formatVersion(state.currentUser.appVersion) }}</template>
            <template v-else>{{ state.profileModalUser.appVersion ? formatVersion(state.profileModalUser.appVersion) : $t('未知（旧版本）') }}</template>
          </span>
        </div>
        <div v-if="!isSelf" class="flex justify-between gap-2">
          <span class="text-[#8F959E]">{{ $t('我方版本') }}</span>
          <span class="font-mono text-[#1F2329]">{{ formatVersion(state.currentUser.appVersion) }}</span>
        </div>
      </div>

      <div class="border-t border-[#F2F3F5] px-5 py-3">
        <div class="text-[11.5px] text-[#8F959E] mb-1">{{ $t('个人介绍') }}</div>
        <div
          class="text-[12px] leading-[1.5] whitespace-pre-wrap break-words max-h-24 overflow-y-auto"
          :class="state.profileModalUser.bio ? 'text-[#1F2329]' : 'text-[#BBBFC4]'"
        >
          {{ state.profileModalUser.bio || $t('未填写个人介绍') }}
        </div>
      </div>

      <div v-if="state.profileModalUser.id !== state.currentUser.id" class="border-t border-[#F2F3F5] bg-[#FAFBFD]">
        <button
          type="button"
          class="w-full py-2.5 text-[13px] font-medium text-[#576B95] hover:bg-[#F2F3F5] transition"
          @click="startDm"
        >
          {{ $t('发消息') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick } from 'vue'
import { X, Pencil } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'

const { state, openOrCreateDm, getContactDisplayName, setContactRemark, showToast } = useImStore()

const editingRemark = ref(false)
const remarkDraft = ref('')
const remarkInputRef = ref(null)

const currentRemark = computed(() =>
  state.profileModalUser?.id ? String(state.contactRemarks?.[state.profileModalUser.id] || '').trim() : ''
)
const hasRemark = computed(() => Boolean(currentRemark.value))
const displayName = computed(() => getContactDisplayName(state.profileModalUser))

watch(
  () => state.profileModalUser,
  () => {
    editingRemark.value = false
  }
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
  if (!state.profileModalUser?.id) return
  setContactRemark(state.profileModalUser.id, remarkDraft.value)
  editingRemark.value = false
}

async function copyIp(ip) {
  if (!ip || !navigator.clipboard) return
  await navigator.clipboard.writeText(ip).catch(() => {})
  showToast(`已复制 IP：${ip}`)
}

const isSelf = computed(() => state.profileModalUser?.id === state.currentUser.id)
const isIpmsgUser = computed(
  () => state.profileModalUser?.protocol === 'ipmsg' || String(state.profileModalUser?.id || '').startsWith('ipmsg-')
)

function formatVersion(ver) {
  return ver ? `v${String(ver).replace(/^v/i, '')}` : '-'
}

function startDm() {
  const user = state.profileModalUser
  state.profileModalUser = null
  if (user) openOrCreateDm(user)
}
</script>
