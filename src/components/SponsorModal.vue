<template>
  <div
    v-if="props.standalone || state.showSponsorModal"
    :class="
      props.standalone
        ? 'h-screen w-screen bg-[#F7F8FA]'
        : 'fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4'
    "
    @click.self="!props.standalone && closeSupport()"
  >
    <div
      :class="
        props.standalone
          ? 'flex h-full w-full flex-col bg-[#F7F8FA] overflow-hidden'
          : 'flex w-full max-w-[440px] flex-col rounded-[12px] border border-[#EBEEF5] bg-[#F7F8FA] shadow-[0_16px_44px_rgba(0,0,0,0.18)] overflow-hidden'
      "
    >
      <!-- Top Header -->
      <header
        class="flex h-[48px] shrink-0 items-center justify-between border-b border-[#EBEEF5] bg-white px-5 select-none"
        :class="props.standalone ? 'app-drag' : ''"
      >
        <div class="flex items-center gap-2 min-w-0">
          <Code2 class="h-4 w-4 shrink-0 text-[#1677FF]" />
          <h3 class="text-[15px] font-semibold text-[#1F2329] shrink-0">{{ $t('开源与支持') }}</h3>
          <span
            class="inline-flex items-center rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 truncate"
          >
            {{ $t('AGPL-3.0 开源免费 · 纯局域网直连') }}
          </span>
        </div>
        <button
          type="button"
          class="app-no-drag flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#8F959E] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition-colors"
          :title="$t('关闭')"
          @click="closeSupport"
        >
          <X class="h-4 w-4" />
        </button>
      </header>

      <!-- Segmented Control -->
      <div class="mx-4 mt-3.5 rounded-[8px] bg-[#ECEEF2] p-1 grid grid-cols-2 gap-1 select-none">
        <button
          type="button"
          class="flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 text-[12.5px] font-medium transition-all"
          :class="
            activeTab === 'opensource'
              ? 'bg-white text-[#1F2329] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
              : 'text-[#646A73] hover:text-[#1F2329]'
          "
          @click="activeTab = 'opensource'"
        >
          <Star class="h-3.5 w-3.5 text-[#F59E0B] fill-[#F59E0B]/30" />
          <span>{{ $t('开源共建 (Star)') }}</span>
        </button>
        <button
          type="button"
          class="flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 text-[12.5px] font-medium transition-all"
          :class="
            activeTab === 'sponsor'
              ? 'bg-white text-[#1F2329] shadow-[0_1px_3px_rgba(0,0,0,0.08)]'
              : 'text-[#646A73] hover:text-[#1F2329]'
          "
          @click="activeTab = 'sponsor'"
        >
          <Heart class="h-3.5 w-3.5 text-[#F43F5E] fill-[#F43F5E]/25" />
          <span>{{ $t('支持作者 (赞赏)') }}</span>
        </button>
      </div>

      <!-- Tab Content -->
      <div class="flex-1 overflow-hidden px-4 py-3.5">
        <!-- Tab 1: Open Source & Feedback -->
        <div v-if="activeTab === 'opensource'" class="space-y-3">
          <div class="rounded-[8px] bg-[#F8FAFC] px-3.5 py-2.5 text-[12px] leading-[1.6] text-[#4E5969]">
            <template v-if="currentLocale === 'en-US'">
              If <strong class="text-[#1F2329]">NVV-Link</strong> makes your LAN collaboration smoother, please consider giving a
              <strong class="text-[#D97706]">Star ⭐</strong> or opening an Issue!
            </template>
            <template v-else>
              {{ $t('如果') }} <strong class="text-[#1F2329]">{{ $t('内网Link') }}</strong> {{ $t('让局域网协作更顺畅，欢迎点亮') }}
              <strong class="text-[#D97706]">Star ⭐</strong> {{ $t('支持；遇到问题或有建议也欢迎随时提 Issue。') }}
            </template>
          </div>

          <!-- Repo Card: GitHub -->
          <div class="rounded-[10px] border border-[#E2E8F0] bg-white p-3 space-y-2.5">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-[#24292F] text-white">
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path
                    fill-rule="evenodd"
                    clip-rule="evenodd"
                    d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  />
                </svg>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-[12.5px] font-semibold text-[#1F2329]">GitHub</span>
                  <span class="rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] text-[#5C6B7F]">{{ $t('主仓库') }}</span>
                </div>
                <div class="truncate font-mono text-[11.5px] text-[#646A73]">moryHub/nvv-link</div>
              </div>
            </div>

            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="flex items-center justify-center gap-1 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4E5969] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition-colors"
                @click="copyRepoUrl('https://github.com/moryHub/nvv-link', 'GitHub')"
              >
                <Copy class="h-3 w-3" />
                <span>{{ $t('复制地址') }}</span>
              </button>
              <a
                href="https://github.com/moryHub/nvv-link"
                target="_blank"
                rel="noopener noreferrer"
                class="flex flex-1 items-center justify-center gap-1 rounded-[6px] border border-[#FCD34D] bg-[#FEF3C7] px-2.5 py-1 text-[11.5px] font-semibold text-[#B45309] hover:bg-[#FDE68A] transition-colors"
              >
                <Star class="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                <span>{{ $t('去 Star') }}</span>
              </a>
              <a
                href="https://github.com/moryHub/nvv-link/issues/new"
                target="_blank"
                rel="noopener noreferrer"
                class="flex items-center justify-center gap-1 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4E5969] hover:border-[#1677FF] hover:text-[#1677FF] transition-colors"
              >
                <MessageSquarePlus class="h-3 w-3" />
                <span>{{ $t('提 Issue') }}</span>
              </a>
            </div>
          </div>

          <!-- Repo Card: Gitee -->
          <div class="rounded-[10px] border border-[#E2E8F0] bg-white p-3 space-y-2.5">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] bg-[#C71D23] text-white">
                <svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path
                    d="M11.984 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.016 0zm6.09 5.333c.328 0 .593.266.592.593v1.482a.594.594 0 0 1-.593.592H9.777c-.982 0-1.778.796-1.778 1.778v5.63c0 .327.266.592.593.592h5.63c.982 0 1.778-.796 1.778-1.778v-.296a.593.593 0 0 0-.592-.593h-4.15a.592.592 0 0 1-.592-.592v-1.482a.593.593 0 0 1 .593-.592h6.815c.327 0 .593.265.593.592v3.408a4 4 0 0 1-4 4H5.926a.593.593 0 0 1-.593-.593V9.778a4.444 4.444 0 0 1 4.445-4.444h8.296z"
                  />
                </svg>
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-[12.5px] font-semibold text-[#1F2329]">Gitee</span>
                  <span class="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] text-emerald-700">
                    {{ $t('国内高速镜像') }}
                  </span>
                </div>
                <div class="truncate font-mono text-[11.5px] text-[#646A73]">moryHub/nvv-link</div>
              </div>
            </div>

            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="flex items-center justify-center gap-1 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4E5969] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition-colors"
                @click="copyRepoUrl('https://gitee.com/moryHub/nvv-link', 'Gitee')"
              >
                <Copy class="h-3 w-3" />
                <span>{{ $t('复制地址') }}</span>
              </button>
              <a
                href="https://gitee.com/moryHub/nvv-link"
                target="_blank"
                rel="noopener noreferrer"
                class="flex flex-1 items-center justify-center gap-1 rounded-[6px] border border-[#FCD34D] bg-[#FEF3C7] px-2.5 py-1 text-[11.5px] font-semibold text-[#B45309] hover:bg-[#FDE68A] transition-colors"
              >
                <Star class="h-3 w-3 fill-[#F59E0B] text-[#F59E0B]" />
                <span>{{ $t('去 Star') }}</span>
              </a>
              <a
                href="https://gitee.com/moryHub/nvv-link/issues/new"
                target="_blank"
                rel="noopener noreferrer"
                class="flex items-center justify-center gap-1 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4E5969] hover:border-[#1677FF] hover:text-[#1677FF] transition-colors"
              >
                <MessageSquarePlus class="h-3 w-3" />
                <span>{{ $t('提 Issue') }}</span>
              </a>
            </div>
          </div>

          <div class="pt-0.5 text-center text-[11.5px] text-[#8F959E]">
            {{ currentLocale === 'en-US' ? 'Air-gapped LAN? Copy URL and open in mobile browser to Star ⭐' : '内网环境无法直连外网？可复制链接用手机浏览器打开点亮 Star ⭐' }}
          </div>
        </div>

        <!-- Tab 2: Sponsor / Support Author -->
        <div v-else class="space-y-3.5">
          <div class="rounded-[8px] bg-[#F8FAFC] px-3.5 py-2.5 text-left text-[12px] leading-[1.6] text-[#4E5969] space-y-1">
            <template v-if="currentLocale === 'en-US'">
              <p>
                Thank you for using <strong class="text-[#1F2329]">NVV-Link</strong>! Forever free & open-source, zero-config LAN direct messenger for Windows & UOS.
              </p>
              <p class="text-[#646A73]">
                If it boosts your productivity, feel free to buy the author a coffee ☕ — your support keeps updates coming.
              </p>
            </template>
            <template v-else>
              <p>
                {{ $t('感谢使用') }}<strong class="text-[#1F2329]">{{ $t('内网Link') }}</strong>{{ $t('！本软件永久免费开源、零配置直连，专注适配 Windows 与统信 UOS。') }}
              </p>
              <p class="text-[#646A73]">
                {{ $t('若它提升了您的办公效率，欢迎请作者喝杯咖啡 ☕，您的支持是持续迭代的最大动力。') }}
              </p>
            </template>
          </div>

          <!-- Refined Warm-White QR Code Card with Scan Viewfinder -->
          <div class="flex flex-col items-center">
            <div
              class="flex w-[240px] flex-col items-center rounded-[14px] border border-[#EAE6DF] bg-[linear-gradient(180deg,#FFFDF8_0%,#FFFFFF_100%)] p-4 shadow-[0_8px_24px_rgba(15,23,42,0.06)]"
            >
              <div class="relative h-[164px] w-[164px]">
                <!-- L-shaped Scan Viewfinder Corners -->
                <span class="pointer-events-none absolute -left-1 -top-1 z-10 h-[10px] w-[10px] rounded-tl-[2px] border-l-2 border-t-2 border-[#07C160]" />
                <span class="pointer-events-none absolute -right-1 -top-1 z-10 h-[10px] w-[10px] rounded-tr-[2px] border-r-2 border-t-2 border-[#07C160]" />
                <span class="pointer-events-none absolute -bottom-1 -left-1 z-10 h-[10px] w-[10px] rounded-bl-[2px] border-b-2 border-l-2 border-[#07C160]" />
                <span class="pointer-events-none absolute -bottom-1 -right-1 z-10 h-[10px] w-[10px] rounded-br-[2px] border-b-2 border-r-2 border-[#07C160]" />

                <div class="h-full w-full overflow-hidden rounded-[8px] bg-white">
                  <img
                    :src="sponsorQrImg"
                    :alt="$t('微信扫一扫支持作者')"
                    class="h-full w-full object-cover scale-[1.15]"
                  />
                </div>
              </div>
              <div class="mt-3 flex items-center justify-center gap-1.5 text-[12px] font-medium text-[#1F2329]">
                <svg class="h-4 w-4 shrink-0 text-[#07C160]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path
                    d="M8.691 2.188C3.891 2.188 0 5.476 0 9.53c0 2.212 1.17 4.203 3.002 5.55a.59.59 0 0 1 .213.665l-.39 1.48c-.019.07-.048.141-.048.213 0 .163.13.295.29.295a.326.326 0 0 0 .167-.054l1.903-1.114a.864.864 0 0 1 .717-.098 10.16 10.16 0 0 0 2.837.403c.276 0 .543-.027.811-.05-.857-2.578.157-4.972 1.932-6.446 1.703-1.415 3.882-1.98 5.853-1.838-.576-3.583-4.196-6.348-8.596-6.348zM5.785 5.991c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178A1.17 1.17 0 0 1 4.623 7.17c0-.651.52-1.18 1.162-1.18zm5.813 0c.642 0 1.162.529 1.162 1.18a1.17 1.17 0 0 1-1.162 1.178 1.17 1.17 0 0 1-1.162-1.178c0-.651.52-1.18 1.162-1.18zm5.34 2.867c-1.797-.052-3.746.512-5.28 1.786-1.72 1.428-2.687 3.72-1.78 6.22.942 2.453 3.666 4.229 6.884 4.229.826 0 1.622-.12 2.361-.336a.722.722 0 0 1 .598.082l1.584.926a.272.272 0 0 0 .14.047c.134 0 .24-.111.24-.247 0-.06-.023-.12-.038-.177l-.327-1.233a.582.582 0 0 1-.023-.156.49.49 0 0 1 .201-.398C23.024 18.48 24 16.82 24 14.98c0-3.21-2.931-5.837-6.656-6.088V8.89c-.135-.01-.27-.027-.407-.03zm-2.53 3.274c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.97-.982zm4.844 0c.535 0 .969.44.969.982a.976.976 0 0 1-.969.983.976.976 0 0 1-.969-.983c0-.542.434-.982.969-.982z"
                  />
                </svg>
                <span>{{ $t('微信扫一扫 · 请作者喝杯咖啡') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { Heart, Star, X, Copy, MessageSquarePlus, Code2 } from 'lucide-vue-next'
import sponsorQrImg from '../assets/sponsor-qr.jpg'
import { useImStore } from '../stores/useImStore'
import { currentLocale } from '../utils/i18n'

const props = defineProps({
  standalone: { type: Boolean, default: false }
})

const { state, showToast } = useImStore()
const activeTab = ref(state.sponsorModalTab === 'opensource' ? 'opensource' : 'sponsor')
let unsubTabSwitch = null

watch(
  () => [state.showSponsorModal, state.sponsorModalTab],
  ([visible, tab]) => {
    if (visible) {
      activeTab.value = tab === 'opensource' ? 'opensource' : 'sponsor'
    }
  }
)

onMounted(() => {
  if (props.standalone && typeof window !== 'undefined') {
    const tabParam = new URLSearchParams(window.location.search).get('tab')
    if (tabParam === 'opensource' || tabParam === 'sponsor') {
      activeTab.value = tabParam
    }
    if (window.electronAPI?.onSupportTabSwitch) {
      unsubTabSwitch = window.electronAPI.onSupportTabSwitch((tab) => {
        activeTab.value = tab === 'opensource' ? 'opensource' : 'sponsor'
      })
    }
  }
})

onUnmounted(() => {
  if (typeof unsubTabSwitch === 'function') {
    unsubTabSwitch()
    unsubTabSwitch = null
  }
})

async function copyRepoUrl(url, platform) {
  try {
    await navigator.clipboard.writeText(url)
    showToast(`已复制 ${platform} 仓库地址：${url}`)
  } catch {
    showToast('复制失败，请手动选中链接复制')
  }
}

function closeSupport() {
  if (props.standalone && typeof window !== 'undefined' && window.electronAPI?.closeSupportWindow) {
    window.electronAPI.closeSupportWindow()
    return
  }
  state.showSponsorModal = false
}
</script>
