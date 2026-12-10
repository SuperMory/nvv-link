<template>
  <div
    v-if="props.standalone || state.showSponsorModal"
    :class="props.standalone ? 'h-screen w-screen bg-white' : 'fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4'"
    @click.self="!props.standalone && closeSupport()"
  >
    <div
      :class="
        props.standalone
          ? 'flex h-full w-full flex-col bg-white overflow-hidden'
          : 'w-full max-w-[380px] rounded-lg border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden'
      "
    >
      <div
        class="flex h-[46px] shrink-0 items-center justify-between border-b border-[#E5E6EB] px-5 select-none"
        :class="props.standalone ? 'app-drag' : ''"
      >
        <div class="flex items-center gap-2">
          <Heart class="h-4 w-4 text-[#FA5151]" />
          <h3 class="text-[15px] font-semibold text-[#1F2329]">支持作者</h3>
        </div>
        <button
          type="button"
          class="app-no-drag rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="closeSupport"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="flex-1 px-6 py-4 flex flex-col items-center justify-center text-center overflow-hidden">
        <p class="text-[13px] leading-[1.65] text-[#4E5969]">
          感谢使用 <span class="font-semibold text-[#1F2329]">内网Link (nvv-link)</span>！<br />
          本软件坚持免费开源、离线零配置，专注局域网高速直连沟通与文件传输，持续适配 Windows 与统信 UOS 国产系统。<br />
          如果它为您的日常办公带来了便利，欢迎请作者喝杯咖啡 ☕，您的支持是持续维护与优化的最大动力！
        </p>

        <div class="mt-3.5 rounded-lg border border-[#E5E6EB] bg-[#F7F8FA] p-2.5">
          <img
            :src="sponsorQrImg"
            alt="微信扫一扫支持作者"
            class="h-[196px] w-[196px] rounded object-contain bg-white"
          />
          <div class="mt-1.5 text-[12px] font-medium text-[#5C6B7F]">微信扫一扫 · 感谢您的鼓励</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { Heart, X } from 'lucide-vue-next'
import sponsorQrImg from '../assets/sponsor-qr.jpg'
import { useImStore } from '../stores/useImStore'

const props = defineProps({
  standalone: { type: Boolean, default: false }
})

const { state } = useImStore()

function closeSupport() {
  if (props.standalone && typeof window !== 'undefined' && window.electronAPI?.closeSupportWindow) {
    window.electronAPI.closeSupportWindow()
    return
  }
  state.showSponsorModal = false
}
</script>
