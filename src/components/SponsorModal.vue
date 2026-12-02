<template>
  <div
    v-if="state.showSponsorModal"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    @click.self="state.showSponsorModal = false"
  >
    <div class="w-full max-w-[360px] rounded-lg border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <div class="flex h-[48px] items-center justify-between border-b border-[#E5E6EB] px-5">
        <div class="flex items-center gap-2">
          <Heart class="h-4 w-4 text-[#FA5151]" />
          <h3 class="text-[15px] font-semibold text-[#1F2329]">赞助支持</h3>
        </div>
        <button
          type="button"
          class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="state.showSponsorModal = false"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="p-6 flex flex-col items-center text-center">
        <p class="text-[13.5px] leading-[1.65] text-[#4E5969]">
          感谢使用 <span class="font-semibold text-[#1F2329]">内网Link (nvv-link)</span>！<br />
          本软件完全免费、离线零配置运行并持续适配统信 UOS 与飞鸽传书互通。<br />
          如果它提升了您的内网办公协作效率，欢迎请作者喝杯咖啡 ☕
        </p>

        <div class="mt-4 rounded-lg border border-[#E5E6EB] bg-[#F7F8FA] p-3">
          <img
            :src="sponsorQrImg"
            alt="微信扫一扫赞助二维码"
            class="h-[210px] w-[210px] rounded object-contain bg-white"
          />
          <div class="mt-2 text-[12px] font-medium text-[#5C6B7F]">微信扫一扫</div>
        </div>

        <button
          type="button"
          class="mt-5 w-full rounded-[4px] bg-[#2F7CF6] py-2 text-[13px] font-medium text-white hover:bg-[#246BE0] transition"
          @click="state.showSponsorModal = false"
        >
          关闭
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { Heart, X } from 'lucide-vue-next'
import sponsorQrImg from '../assets/sponsor-qr.jpg'
import { useImStore } from '../stores/useImStore'

const { state } = useImStore()
</script>
