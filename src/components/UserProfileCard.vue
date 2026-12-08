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
              {{ user.name }}
            </span>
            <span
              class="shrink-0 rounded px-1.5 py-0.5 text-[10px]"
              :class="user.online ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'"
            >
              {{ user.online ? '在线' : '离线' }}
            </span>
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
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E] shrink-0">工号</span>
          <span class="text-[#1F2329] truncate">{{ user.empId || '未设置' }}</span>
        </div>
        <div class="flex justify-between gap-2">
          <span class="text-[#8F959E] shrink-0">内网 IP</span>
          <span class="flex items-center gap-1 font-mono text-[#1F2329] truncate">
            <span>{{ user.ip || '-' }}</span>
            <button
              v-if="user.ip"
              type="button"
              class="inline-flex items-center rounded p-0.5 text-[#8F959E] hover:bg-[#EAEBEE] hover:text-[#2F7CF6] transition"
              title="复制 IP"
              @click.stop="copyIp(user.ip)"
            >
              <Copy class="h-3 w-3" />
            </button>
          </span>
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
import { computed } from 'vue'
import { X, Copy } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'

const props = defineProps({
  user: { type: Object, required: true },
  closable: { type: Boolean, default: true },
  showMessageBtn: { type: Boolean, default: false }
})

defineEmits(['close', 'send-message'])

const { state, showToast } = useImStore()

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
