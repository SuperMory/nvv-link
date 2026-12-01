<template>
  <div
    v-if="state.showOnboarding"
    class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-4"
  >
    <div class="w-full max-w-[440px] rounded-xl bg-white shadow-2xl border border-[#E5E6EB] overflow-hidden">
      <!-- Brand Header -->
      <div class="bg-[#2F7CF6] px-6 py-5 text-white">
        <div class="flex items-center gap-2.5">
          <div class="flex h-9 w-9 items-center justify-center rounded-lg bg-white/20">
            <MessageSquare class="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 class="text-[17px] font-semibold leading-tight">企微内网通 · NVV Link</h1>
            <p class="text-[12px] text-white/80 mt-0.5">零配置内网即时通讯 · 统信 UOS / Windows / Web</p>
          </div>
        </div>
      </div>

      <div class="p-6 space-y-4 text-[13px]">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">姓名 / 昵称 *</label>
            <input
              v-model="form.name"
              type="text"
              placeholder="例如：张工"
              class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-2 focus:border-[#2F7CF6] focus:outline-none"
            />
          </div>
          <div>
            <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">工号（选填）</label>
            <input
              v-model="form.empId"
              type="text"
              placeholder="例如：E10086"
              class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-2 focus:border-[#2F7CF6] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">所属部门</label>
          <input
            v-model="form.dept"
            type="text"
            placeholder="例如：信创研发中心"
            class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-2 focus:border-[#2F7CF6] focus:outline-none"
          />
        </div>

        <div>
          <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">内网服务端地址（WebSocket）</label>
          <input
            v-model="form.serverUrl"
            type="text"
            placeholder="ws://192.168.10.100:3001"
            class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-2 font-mono text-[12.5px] focus:border-[#2F7CF6] focus:outline-none"
          />
        </div>

        <div class="pt-1 flex flex-col gap-2">
          <button
            type="button"
            class="w-full rounded-[4px] bg-[#2F7CF6] py-2.5 text-[13.5px] font-medium text-white hover:bg-[#246BE0] transition shadow-sm"
            @click="enterLive"
          >
            连接已有内网服务端并进入
          </button>

          <button
            v-if="isElectron"
            type="button"
            class="w-full rounded-[4px] border border-[#2F7CF6] bg-[#EEF5FF] py-2 text-[13px] font-medium text-[#2F7CF6] hover:bg-[#E1EEFF] transition"
            @click="hostAndEnter"
          >
            本机作为主机启动服务端 (3001) 并连接
          </button>

          <button
            type="button"
            class="w-full rounded-[4px] border border-[#E5E6EB] bg-[#F7F8FA] py-2 text-[13px] text-[#5C6B7F] hover:bg-[#EAEBEE] hover:text-[#1F2329] transition"
            @click="enterMock"
          >
            暂不连接服务端，进入本地演示模式 (Mock)
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { MessageSquare } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { state, completeOnboarding, showToast } = useImStore()
const isElectron = typeof window !== 'undefined' && !!window.electronAPI?.isElectron

const form = reactive({
  name: state.currentUser.name || '张工',
  empId: state.currentUser.empId || 'E10086',
  dept: state.currentUser.dept || '平台研发部',
  serverUrl: state.serverUrl
})

function enterLive() {
  completeOnboarding({ ...form, mode: 'live' })
}

async function hostAndEnter() {
  if (!isElectron) return
  await window.electronAPI.saveDesktopConfig({ autoStartServer: true, serverPort: 3001 })
  const status = await window.electronAPI.startEmbeddedServer(3001)
  if (!status.running) {
    showToast(`内置服务端启动失败: ${status.error || '端口被占用'}`)
    return
  }
  const hostIp = status.ips?.[0] || '127.0.0.1'
  completeOnboarding({
    ...form,
    serverUrl: `ws://${hostIp}:3001`,
    mode: 'live'
  })
}

function enterMock() {
  completeOnboarding({ ...form, mode: 'mock' })
}
</script>
