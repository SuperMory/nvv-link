<template>
  <div
    v-if="state.profileModalUser"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
    @click.self="state.profileModalUser = null"
  >
    <div class="w-full max-w-[340px] rounded-lg border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <div class="flex h-[46px] items-center border-b border-[#E5E6EB] px-4">
        <span class="text-[14px] font-semibold text-[#1F2329]">个人资料</span>
      </div>

      <div class="p-5 space-y-4">
        <div class="flex items-center gap-3.5">
          <Avatar
            :name="state.profileModalUser.name"
            :color="state.profileModalUser.avatarColor"
            :avatar="state.profileModalUser.avatar"
            :size="52"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <span class="truncate text-[16px] font-semibold text-[#1F2329]">
                {{ state.profileModalUser.name }}
              </span>
              <span
                class="shrink-0 rounded px-1.5 py-0.5 text-[10.5px]"
                :class="
                  state.profileModalUser.online
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-slate-100 text-slate-500'
                "
              >
                {{ state.profileModalUser.online ? '在线' : '离线' }}
              </span>
            </div>
            <div class="mt-1 text-[12px] text-[#8F959E] truncate">
              {{ state.profileModalUser.dept || '内网同事' }}
            </div>
          </div>
        </div>

        <div class="rounded-md border border-[#E5E6EB] bg-[#F7F8FA] p-3 space-y-2 text-[12.5px]">
          <div class="flex justify-between">
            <span class="text-[#8F959E]">工号</span>
            <span class="text-[#1F2329]">{{ state.profileModalUser.empId || '未设置' }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-[#8F959E]">内网 IP</span>
            <button
              v-if="state.profileModalUser.ip"
              type="button"
              class="font-mono text-[#1F2329] hover:text-[#2F7CF6] hover:underline cursor-pointer"
              title="点击复制 IP"
              @click="copyIp(state.profileModalUser.ip)"
            >
              {{ state.profileModalUser.ip }}
            </button>
            <span v-else class="font-mono text-[#1F2329]">-</span>
          </div>
          <div class="flex justify-between">
            <span class="text-[#8F959E]">协议类型</span>
            <span class="text-[#1F2329]">
              {{ isIpmsgUser ? '飞鸽 / 内网通 (2425)' : '内网Link 直连' }}
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-[#8F959E]">{{ isSelf ? '本机 Link 版本' : '对方 Link 版本' }}</span>
            <span class="font-mono text-[#1F2329]">
              <template v-if="isIpmsgUser">非内网Link客户端</template>
              <template v-else-if="isSelf">{{ formatVersion(state.currentUser.appVersion) }}</template>
              <template v-else>{{ state.profileModalUser.appVersion ? formatVersion(state.profileModalUser.appVersion) : '未知（旧版本）' }}</template>
            </span>
          </div>
          <div v-if="!isSelf" class="flex justify-between">
            <span class="text-[#8F959E]">我方 Link 版本</span>
            <span class="font-mono text-[#1F2329]">{{ formatVersion(state.currentUser.appVersion) }}</span>
          </div>
          <div class="border-t border-[#E5E6EB] pt-2">
            <div class="text-[#8F959E] mb-1">个人介绍</div>
            <div
              class="text-[12px] leading-[1.5] whitespace-pre-wrap break-words"
              :class="state.profileModalUser.bio ? 'text-[#1F2329]' : 'text-[#BBBFC4]'"
            >
              {{ state.profileModalUser.bio || '未填写个人介绍' }}
            </div>
          </div>
        </div>

        <div v-if="state.profileModalUser.id !== state.currentUser.id" class="flex">
          <button
            type="button"
            class="flex-1 rounded-[4px] bg-[#2F7CF6] py-2 text-[13px] font-medium text-white hover:bg-[#246BE0] transition"
            @click="startDm"
          >
            发送消息
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { X } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'

const { state, openOrCreateDm, showToast } = useImStore()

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
