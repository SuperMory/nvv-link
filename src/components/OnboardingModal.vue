<template>
  <Transition name="onboarding-fade">
    <div
      v-if="state.showOnboarding"
      class="fixed inset-0 z-50 flex flex-col bg-gradient-to-br from-[#EEF5FF] via-[#F7F9FC] to-[#FFFFFF] text-[#1F2329] select-none overflow-hidden"
    >
      <!-- Top Window Drag Bar -->
      <div class="flex h-[42px] shrink-0 items-center justify-between px-5 app-drag">
        <div class="flex items-center gap-2 text-[13px] font-semibold text-[#1F2329]">
          <span class="flex h-6 w-6 items-center justify-center rounded-md bg-[#2F7CF6] text-white shadow-sm">
            <MessageSquare class="h-3.5 w-3.5" />
          </span>
          <span>内网Link (nvv-link)</span>
          <span v-if="state.currentUser.appVersion" class="rounded bg-[#E5E6EB]/80 px-1.5 py-0.5 font-mono text-[10.5px] font-normal text-[#5C6B7F]">
            v{{ state.currentUser.appVersion }}
          </span>
        </div>
        <div class="flex items-center gap-2 app-no-drag">
          <button
            v-if="step < totalSteps - 1"
            type="button"
            class="rounded px-2.5 py-1 text-[12px] text-[#5C6B7F] hover:bg-black/5 hover:text-[#1F2329] transition"
            @click="step = totalSteps - 1"
          >
            跳过介绍
          </button>
          <WindowControls />
        </div>
      </div>

      <!-- Main Slide Content Area -->
      <div class="flex flex-1 min-h-0 items-center justify-center px-8 py-4">
        <Transition name="slide-fade" mode="out-in">
          <!-- Screen 1: LAN P2P & 2425 Compat -->
          <div
            v-if="step === 0"
            key="slide-0"
            class="flex w-full max-w-[760px] flex-col items-center text-center"
          >
            <div class="relative mb-7 flex h-[220px] w-[360px] items-center justify-center">
              <!-- Animated Radar Rings -->
              <div class="radar-ring absolute h-48 w-48 rounded-full border border-[#2F7CF6]/25" />
              <div class="radar-ring-delay absolute h-36 w-36 rounded-full border border-[#2F7CF6]/35" />
              <!-- Center Hub -->
              <div class="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#2F7CF6] text-white shadow-lg shadow-[#2F7CF6]/30">
                <Wifi class="h-8 w-8" />
              </div>
              <!-- Floating Peer Nodes -->
              <div class="float-slow absolute left-4 top-6 flex items-center gap-1.5 rounded-lg border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12px] shadow-md">
                <span class="h-2 w-2 rounded-full bg-emerald-500" />
                <span class="font-medium">统信 UOS</span>
              </div>
              <div class="float-slow-delay absolute right-4 top-8 flex items-center gap-1.5 rounded-lg border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12px] shadow-md">
                <span class="h-2 w-2 rounded-full bg-emerald-500" />
                <span class="font-medium">Windows</span>
              </div>
              <div class="float-slow absolute bottom-4 left-12 flex items-center gap-1.5 rounded-lg border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12px] shadow-md">
                <span class="h-2 w-2 rounded-full bg-amber-500" />
                <span class="font-medium">飞鸽 / 飞秋 2425</span>
              </div>
              <div class="float-slow-delay absolute bottom-5 right-10 flex items-center gap-1.5 rounded-lg border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12px] shadow-md">
                <span class="h-2 w-2 rounded-full bg-[#2F7CF6]" />
                <span class="font-medium">跨网段白名单</span>
              </div>
            </div>

            <h2 class="text-[24px] font-bold tracking-tight text-[#1F2329]">
              免服务器局域网直连，开箱即用
            </h2>
            <p class="mt-3 max-w-[560px] text-[14px] leading-[1.7] text-[#5C6B7F]">
              无需部署中心服务器，自动发现同网段及白名单网段同事；原生兼容飞鸽传书 / 飞秋 / 内网通（2425 端口）双向文字与文件互通。
            </p>
          </div>

          <!-- Screen 2: Group Chat, Group Files & Read Receipts -->
          <div
            v-else-if="step === 1"
            key="slide-1"
            class="flex w-full max-w-[760px] flex-col items-center text-center"
          >
            <div class="relative mb-7 flex h-[220px] w-[380px] flex-col justify-center gap-3 rounded-2xl border border-[#E5E6EB] bg-white/90 p-5 shadow-xl">
              <div class="pop-in-1 flex items-center gap-2.5 self-start rounded-lg bg-[#F2F3F5] px-3.5 py-2 text-[12.5px] text-[#1F2329]">
                <span class="rounded bg-[#2F7CF6]/15 px-1.5 py-0.5 text-[11px] font-medium text-[#2F7CF6]">@所有人</span>
                <span>项目方案已更新，请查收群文件</span>
              </div>
              <div class="pop-in-2 flex items-center gap-3 self-end rounded-lg bg-[#EEF5FF] border border-[#2F7CF6]/20 px-3.5 py-2 text-[12.5px]">
                <FolderUp class="h-4 w-4 text-[#2F7CF6]" />
                <span class="font-medium text-[#1F2329]">架构设计文档_v2.pdf</span>
                <span class="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10.5px] text-emerald-700">全部已读</span>
              </div>
              <div class="pop-in-3 flex items-center justify-between rounded-lg border border-dashed border-[#D0D7E2] bg-[#F7F8FA] px-3 py-1.5 text-[11.5px] text-[#5C6B7F]">
                <span>新成员入群自动同步群文件</span>
                <span class="text-[#2F7CF6] font-medium">引用 · 转发 · 撤回重编</span>
              </div>
            </div>

            <h2 class="text-[24px] font-bold tracking-tight text-[#1F2329]">
              高效单聊与群聊协作
            </h2>
            <p class="mt-3 max-w-[560px] text-[14px] leading-[1.7] text-[#5C6B7F]">
              支持实时已读/未读回执、群公告与群名称编辑、群文件共享（新入群成员亦可查看下载）、消息引用、多选转发与撤回重新编辑。
            </p>
          </div>

          <!-- Screen 3: Screenshot, File Transfer, Nudge & Security -->
          <div
            v-else-if="step === 2"
            key="slide-2"
            class="flex w-full max-w-[760px] flex-col items-center text-center"
          >
            <div class="relative mb-7 flex h-[220px] w-[380px] items-center justify-center gap-4">
              <div class="float-slow flex h-[150px] w-[165px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-[#E5E6EB] bg-white p-4 shadow-lg">
                <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF5FF] text-[#2F7CF6]">
                  <Scissors class="h-6 w-6" />
                </div>
                <div class="text-[13px] font-semibold text-[#1F2329]">1:1 高清截屏标注</div>
                <div class="text-[11px] text-[#8F959E]">跨会话待发送区</div>
              </div>
              <div class="float-slow-delay flex h-[150px] w-[165px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-[#E5E6EB] bg-white p-4 shadow-lg">
                <div class="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-500">
                  <Sparkles class="h-6 w-6" />
                </div>
                <div class="text-[13px] font-semibold text-[#1F2329]">拍一拍 & 锁屏保护</div>
                <div class="text-[11px] text-[#8F959E]">碎屏特效 · 密码锁屏</div>
              </div>
            </div>

            <h2 class="text-[24px] font-bold tracking-tight text-[#1F2329]">
              高清截图、流式传文件与趣味互动
            </h2>
            <p class="mt-3 max-w-[560px] text-[14px] leading-[1.7] text-[#5C6B7F]">
              支持快捷键区域截屏标注、大文件流式直传并按发送方归档、双击头像拍一拍碎屏特效、全彩表情包及记录导出导入迁移。
            </p>
          </div>

          <!-- Screen 4 (Final Screen): User Profile Setup -->
          <div
            v-else
            key="slide-3"
            class="w-full max-w-[540px] rounded-xl border border-[#E5E6EB] bg-white p-6 shadow-xl"
          >
            <div class="mb-4 flex items-center justify-between border-b border-[#E5E6EB] pb-3.5">
              <div>
                <h2 class="text-[18px] font-semibold text-[#1F2329]">设置您的个人名片</h2>
                <p class="mt-0.5 text-[12px] text-[#8F959E]">完善信息后点击“开始使用”即可进入聊天界面</p>
              </div>
              <button
                type="button"
                class="flex items-center gap-2 rounded-lg border border-[#E5E6EB] bg-[#F7F8FA] px-2.5 py-1.5 hover:border-[#2F7CF6] transition"
                title="点击更换头像"
                @click="showAvatarPicker = !showAvatarPicker"
              >
                <Avatar
                  :name="form.name || '我'"
                  :color="state.currentUser.avatarColor"
                  :avatar="form.avatar"
                  :size="36"
                />
                <span class="text-[12px] text-[#2F7CF6]">{{ showAvatarPicker ? '收起' : '选头像' }}</span>
              </button>
            </div>

            <!-- Collapsible 30-Avatar Picker -->
            <div
              v-if="showAvatarPicker"
              class="mb-4 grid grid-cols-10 gap-1.5 max-h-[120px] overflow-y-auto rounded-lg border border-[#E5E6EB] bg-[#F7F8FA] p-2"
            >
              <button
                v-for="preset in AVATAR_PRESETS"
                :key="preset.id"
                type="button"
                class="flex h-9 w-9 items-center justify-center rounded overflow-hidden border-2 transition hover:scale-105"
                :class="form.avatar === preset.id ? 'border-[#2F7CF6] ring-2 ring-[#2F7CF6]/30' : 'border-transparent'"
                :title="preset.name"
                @click="form.avatar = preset.id; showAvatarPicker = false"
              >
                <img :src="preset.url" :alt="preset.name" class="h-full w-full object-cover" draggable="false" />
              </button>
            </div>

            <div class="space-y-3 text-[13px]">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">姓名 / 昵称 *</label>
                  <input
                    v-model="form.name"
                    type="text"
                    maxlength="20"
                    placeholder="例如：张工"
                    class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">工号（选填）</label>
                  <input
                    v-model="form.empId"
                    type="text"
                    maxlength="20"
                    placeholder="例如：E10086"
                    class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
                  />
                </div>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div>
                  <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">所属部门 / 终端说明</label>
                  <input
                    v-model="form.dept"
                    type="text"
                    maxlength="30"
                    placeholder="例如：信创研发中心"
                    class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
                  />
                </div>
                <div>
                  <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">拍一拍后缀（选填）</label>
                  <input
                    v-model="form.nudgeSuffix"
                    type="text"
                    maxlength="20"
                    placeholder="例如：的咖啡杯"
                    class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">个人介绍（选填）</label>
                <input
                  v-model="form.bio"
                  type="text"
                  maxlength="120"
                  placeholder="一句话介绍自己的职责或个性签名"
                  class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </Transition>
      </div>

      <!-- Bottom Navigation Controls -->
      <div class="flex h-[72px] shrink-0 items-center justify-between border-t border-[#E5E6EB]/70 bg-white/70 px-8 backdrop-blur-sm">
        <div class="flex items-center gap-2">
          <button
            v-for="idx in totalSteps"
            :key="idx"
            type="button"
            class="h-2 rounded-full transition-all"
            :class="step === idx - 1 ? 'w-6 bg-[#2F7CF6]' : 'w-2 bg-[#D0D7E2] hover:bg-[#8F959E]'"
            @click="step = idx - 1"
          />
        </div>

        <div class="flex items-center gap-3">
          <button
            v-if="step > 0"
            type="button"
            class="rounded-[5px] border border-[#E5E6EB] bg-white px-4 py-2 text-[13px] text-[#5C6B7F] hover:bg-[#F5F6F7] transition"
            @click="step--"
          >
            上一步
          </button>
          <button
            v-if="step < totalSteps - 1"
            type="button"
            class="rounded-[5px] bg-[#2F7CF6] px-5 py-2 text-[13px] font-medium text-white hover:bg-[#246BE0] shadow-sm transition"
            @click="step++"
          >
            下一步
          </button>
          <button
            v-else
            type="button"
            class="rounded-[5px] bg-[#2F7CF6] px-6 py-2 text-[13.5px] font-medium text-white hover:bg-[#246BE0] shadow-sm transition"
            @click="finishOnboarding"
          >
            开始使用
          </button>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { MessageSquare, Wifi, FolderUp, Scissors, Sparkles } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import WindowControls from './WindowControls.vue'
import { AVATAR_PRESETS } from '../utils/avatarPresets'
import { useImStore } from '../stores/useImStore'

const { state, completeOnboarding, showToast } = useImStore()
const totalSteps = 4
const step = ref(0)
const showAvatarPicker = ref(false)

const form = reactive({
  name: state.currentUser.name || '',
  empId: state.currentUser.empId || '',
  dept: state.currentUser.dept || '',
  bio: state.currentUser.bio || '',
  nudgeSuffix: state.currentUser.nudgeSuffix || '',
  avatar: state.currentUser.avatar || ''
})

watch(
  () => state.showOnboarding,
  (visible) => {
    if (visible) {
      step.value = 0
      showAvatarPicker.value = false
      form.name = state.currentUser.name || ''
      form.empId = state.currentUser.empId || ''
      form.dept = state.currentUser.dept || ''
      form.bio = state.currentUser.bio || ''
      form.nudgeSuffix = state.currentUser.nudgeSuffix || ''
      form.avatar = state.currentUser.avatar || ''
    }
  }
)

function finishOnboarding() {
  if (!String(form.name || '').trim()) {
    showToast('请填写姓名或昵称')
    return
  }
  completeOnboarding({
    name: form.name,
    empId: form.empId,
    dept: form.dept,
    bio: form.bio,
    nudgeSuffix: form.nudgeSuffix,
    avatar: form.avatar
  })
}
</script>

<style scoped>
.onboarding-fade-enter-active,
.onboarding-fade-leave-active {
  transition: opacity 0.28s ease;
}
.onboarding-fade-enter-from,
.onboarding-fade-leave-to {
  opacity: 0;
}

.slide-fade-enter-active,
.slide-fade-leave-active {
  transition: all 0.24s ease;
}
.slide-fade-enter-from {
  opacity: 0;
  transform: translateX(18px);
}
.slide-fade-leave-to {
  opacity: 0;
  transform: translateX(-18px);
}

@keyframes radar-pulse {
  0% { transform: scale(0.75); opacity: 0.7; }
  100% { transform: scale(1.35); opacity: 0; }
}
.radar-ring {
  animation: radar-pulse 2.4s ease-out infinite;
}
.radar-ring-delay {
  animation: radar-pulse 2.4s ease-out 1.1s infinite;
}

@keyframes float-y {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6px); }
}
.float-slow {
  animation: float-y 3.2s ease-in-out infinite;
}
.float-slow-delay {
  animation: float-y 3.2s ease-in-out 1.4s infinite;
}

@keyframes pop-in {
  0% { opacity: 0; transform: translateY(8px) scale(0.96); }
  100% { opacity: 1; transform: translateY(0) scale(1); }
}
.pop-in-1 {
  animation: pop-in 0.45s ease both;
}
.pop-in-2 {
  animation: pop-in 0.45s ease 0.2s both;
}
.pop-in-3 {
  animation: pop-in 0.45s ease 0.4s both;
}
</style>
