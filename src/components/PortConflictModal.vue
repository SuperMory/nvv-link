<template>
  <div
    v-if="state.portConflictInfo"
    class="fixed inset-0 z-[55] flex items-center justify-center bg-black/40 p-4"
  >
    <div class="w-full max-w-[420px] rounded-[10px] border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <div class="flex h-[48px] items-center justify-between border-b border-[#F2F3F5] px-5">
        <div class="flex items-center gap-2 text-[#FA5151]">
          <AlertTriangle class="h-4 w-4" />
          <h3 class="text-[14.5px] font-semibold text-[#1F2329]">{{ $t('兼容端口被占用提醒') }}</h3>
        </div>
        <button
          type="button"
          class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7]"
          @click="state.portConflictInfo = null"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="p-5 space-y-3 text-[13px] text-[#4E5969]">
        <p class="leading-relaxed">
          {{ $t('检测到兼容端口') }} <span class="font-mono font-semibold text-[#1F2329]">{{ state.portConflictInfo.port }}</span> {{ $t('当前被其他程序（如飞鸽传书、飞秋、信使或内网通）占用，暂时无法与第三方软件收发消息。') }}
        </p>
        <div
          v-if="state.portConflictInfo.occupantInfo"
          class="rounded-[6px] bg-[#F5F6F7] p-2.5 font-mono text-[11px] text-[#5C6B7F] break-all"
        >
          {{ state.portConflictInfo.occupantInfo }}
        </div>
      </div>
      <div class="flex flex-wrap justify-end gap-2 border-t border-[#F2F3F5] bg-[#FAFBFD] px-5 py-3">
          <button
            type="button"
            class="rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 text-[12.5px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
            @click="state.portConflictInfo = null"
          >
            {{ $t('暂不处理') }}
          </button>
          <button
            type="button"
            class="rounded-[4px] border border-[#2F7CF6] px-3 py-1.5 text-[12.5px] text-[#2F7CF6] hover:bg-[#EEF5FF]"
            @click="goCompatSettings"
          >
            {{ $t('前往兼容配置') }}
          </button>
          <button
            type="button"
            class="rounded-[4px] bg-[#FA5151] px-3 py-1.5 text-[12.5px] text-white hover:bg-[#E04343]"
            @click="recoverNow"
          >
            {{ $t('一键关闭占用并恢复') }}
          </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { AlertTriangle, X } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { state, showToast, openSettings } = useImStore()

function goCompatSettings() {
  state.portConflictInfo = null
  openSettings('compat')
}

async function recoverNow() {
  const port = state.portConflictInfo?.port || 2425
  if (!window.electronAPI?.forceRecoverCompatPort) return
  const res = await window.electronAPI.forceRecoverCompatPort(port)
  if (res?.recovered) {
    state.portConflictInfo = null
    showToast(`已释放端口 ${port} 并恢复第三方兼容`)
  } else {
    showToast('自动释放失败，请手动关闭飞鸽/飞秋或前往兼容配置查看')
  }
}
</script>
