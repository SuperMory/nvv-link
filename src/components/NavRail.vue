<template>
  <aside
    class="flex h-full w-[60px] shrink-0 flex-col items-center justify-between bg-[#DFE6EE] border-r border-[#D2DCE7] py-3 select-none app-drag"
  >
    <!-- Top Section: User Avatar + Core Nav -->
    <div class="flex flex-col items-center w-full gap-4">
      <!-- User Avatar + Status Popover -->
      <div class="relative app-no-drag mt-1">
        <button
          type="button"
          class="relative block rounded-[4px] ring-1 ring-black/10 hover:opacity-90 transition cursor-pointer"
          :title="`${state.currentUser.name} (${statusLabel}) - 点击修改状态`"
          @click="showProfilePopover = !showProfilePopover"
        >
          <Avatar
            :name="state.currentUser.name"
            :color="state.currentUser.avatarColor"
            :avatar="state.currentUser.avatar"
            :size="40"
          />
          <span
            class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#DFE6EE]"
            :class="statusDotClass"
          />
        </button>

        <!-- Quick Profile & Status Popover -->
        <div
          v-if="showProfilePopover"
          class="fixed left-[68px] top-3 z-50 w-64 rounded-lg border border-[#E5E6EB] bg-white p-3.5 shadow-xl text-left"
        >
          <div class="flex items-center gap-3 pb-3 border-b border-[#E5E6EB]">
            <Avatar
              :name="state.currentUser.name"
              :color="state.currentUser.avatarColor"
              :avatar="state.currentUser.avatar"
              :size="42"
            />
            <div class="min-w-0 flex-1">
              <div class="text-[14px] font-semibold text-[#1F2329] truncate">
                {{ state.currentUser.name }}
              </div>
              <div class="text-[12px] text-[#8F959E] truncate">
                {{ state.currentUser.dept }} · {{ state.currentUser.empId || '内网终端' }}
              </div>
            </div>
          </div>

          <div class="mt-2.5 space-y-2">
            <div class="text-[11px] font-medium text-[#8F959E]">{{ $t('在线状态') }}</div>
            <div class="grid grid-cols-3 gap-1.5">
              <button
                v-for="opt in statusOptions"
                :key="opt.value"
                type="button"
                class="flex items-center justify-center gap-1 rounded py-1 text-[12px] border transition"
                :class="
                  state.currentUser.status === opt.value
                    ? 'border-[#2F7CF6] bg-[#EEF5FF] text-[#2F7CF6] font-medium'
                    : 'border-[#E5E6EB] text-[#646A73] hover:bg-[#F5F6F7]'
                "
                @click="changeStatus(opt.value)"
              >
                <span class="h-2 w-2 rounded-full" :class="opt.dot" />
                {{ $t(opt.label) }}
              </button>
            </div>

            <div class="pt-1 space-y-2">
              <div>
                <label class="block text-[11px] font-medium text-[#8F959E] mb-1">{{ $t('姓名 / 昵称') }}</label>
                <input
                  v-model="draftName"
                  type="text"
                  maxlength="20"
                  class="w-full rounded border border-[#E5E6EB] px-2 py-1 text-[12px] focus:border-[#2F7CF6] focus:outline-none"
                  @keyup.enter="saveQuickProfile"
                />
              </div>
              <div class="grid grid-cols-2 gap-1.5">
                <div>
                  <label class="block text-[11px] font-medium text-[#8F959E] mb-1">{{ $t('工号') }}</label>
                  <input
                    v-model="draftEmpId"
                    type="text"
                    maxlength="20"
                    :placeholder="$t('选填')"
                    class="w-full rounded border border-[#E5E6EB] px-2 py-1 text-[12px] focus:border-[#2F7CF6] focus:outline-none"
                    @keyup.enter="saveQuickProfile"
                  />
                </div>
                <div>
                  <label class="block text-[11px] font-medium text-[#8F959E] mb-1">{{ $t('部门/终端') }}</label>
                  <input
                    v-model="draftDept"
                    type="text"
                    maxlength="30"
                    :placeholder="$t('选填')"
                    class="w-full rounded border border-[#E5E6EB] px-2 py-1 text-[12px] focus:border-[#2F7CF6] focus:outline-none"
                    @keyup.enter="saveQuickProfile"
                  />
                </div>
              </div>
              <div>
                <label class="block text-[11px] font-medium text-[#8F959E] mb-1">{{ $t('拍一拍后缀') }}</label>
                <input
                  v-model="draftNudgeSuffix"
                  type="text"
                  maxlength="20"
                  :placeholder="$t('例如：的肩膀（选填）')"
                  class="w-full rounded border border-[#E5E6EB] px-2 py-1 text-[12px] focus:border-[#2F7CF6] focus:outline-none"
                  @keyup.enter="saveQuickProfile"
                />
              </div>
              <div class="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  class="flex-1 rounded bg-[#2F7CF6] py-1 text-[12px] text-white hover:bg-[#256AE0]"
                  @click="saveQuickProfile"
                >
                  {{ $t('保存资料') }}
                </button>
                <button
                  type="button"
                  class="rounded border border-[#E5E6EB] px-2.5 py-1 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                  @click="openProfileSettings"
                >
                  {{ $t('更多设置') }}
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            class="mt-3 w-full rounded border border-[#E5E6EB] py-1 text-[12px] text-[#646A73] hover:bg-[#F5F6F7]"
            @click="showProfilePopover = false"
          >
            {{ $t('关闭') }}
          </button>
        </div>
      </div>

      <!-- Nav Buttons: Messages & Contacts -->
      <nav class="flex flex-col items-center gap-2 w-full px-1.5 app-no-drag">
        <!-- Messages Tab -->
        <button
          type="button"
          class="relative flex w-full flex-col items-center justify-center rounded-[8px] py-2 transition"
          :class="
            state.activeNav === 'messages'
              ? 'bg-[#C9D8E8] text-[#2B7CD3]'
              : 'text-[#5C6B7F] hover:bg-[#D4DFEB]'
          "
          @click="state.activeNav = 'messages'"
        >
          <MessageCircle
            class="h-[22px] w-[22px]"
            :stroke-width="state.activeNav === 'messages' ? 2.2 : 1.8"
          />
          <span class="mt-0.5 text-[11px] leading-tight font-medium">{{ t('nav.messages') }}</span>

          <!-- Unread Badge -->
          <span
            v-if="totalUnreadBadge > 0"
            class="absolute right-1.5 top-1 min-w-[17px] rounded-full bg-[#FA5151] px-1 py-[1px] text-center text-[10px] font-semibold leading-[14px] text-white shadow-sm"
          >
            {{ totalUnreadBadge > 99 ? '99+' : totalUnreadBadge }}
          </span>
        </button>

        <!-- Contacts Tab -->
        <button
          type="button"
          class="relative flex w-full flex-col items-center justify-center rounded-[8px] py-2 transition"
          :class="
            state.activeNav === 'contacts'
              ? 'bg-[#C9D8E8] text-[#2B7CD3]'
              : 'text-[#5C6B7F] hover:bg-[#D4DFEB]'
          "
          @click="state.activeNav = 'contacts'"
        >
          <Network
            class="h-[22px] w-[22px]"
            :stroke-width="state.activeNav === 'contacts' ? 2.2 : 1.8"
          />
          <span class="mt-0.5 text-[11px] leading-tight font-medium">{{ t('nav.contacts') }}</span>
        </button>

        <!-- Efficiency Tools Tab -->
        <button
          type="button"
          class="relative flex w-full flex-col items-center justify-center rounded-[8px] py-2 transition"
          :class="
            state.activeNav === 'tools'
              ? 'bg-[#C9D8E8] text-[#2B7CD3]'
              : 'text-[#5C6B7F] hover:bg-[#D4DFEB]'
          "
          @click="state.activeNav = 'tools'"
        >
          <LayoutGrid
            class="h-[22px] w-[22px]"
            :stroke-width="state.activeNav === 'tools' ? 2.2 : 1.8"
          />
          <span class="mt-0.5 text-[11px] leading-tight font-medium">{{ t('nav.tools') }}</span>
        </button>
      </nav>
    </div>

    <!-- Middle & Bottom Sections -->
    <div class="relative flex flex-col items-center w-full px-1.5 app-no-drag">
      <!-- Middle Section: Single Entry for Open Source & Support -->
      <button
        type="button"
        class="nvv-support-btn relative flex w-full flex-col items-center justify-center rounded-[8px] py-2 text-[#5C6B7F]"
        :title="$t('开源支持 · 点亮 Star、提 Issue 与赞赏支持')"
        @click="openSupportModal('opensource')"
      >
        <Star class="nvv-support-star h-[18px] w-[18px]" :stroke-width="1.75" />
        <span class="mt-0.5 text-[11px] leading-tight font-medium">{{ $t('开源支持') }}</span>
      </button>

      <!-- Centered 24px Divider -->
      <div class="my-3 h-[1px] w-[24px] bg-[#DCE1E8]" />

      <!-- Bottom Status & System Tools Section (14px uniform spacing) -->
      <div class="flex flex-col items-center gap-[14px] w-full">
        <!-- Intranet Connection Status Pill -->
        <button
          v-if="isPanelItemVisible('status')"
          type="button"
          class="flex flex-col items-center gap-1 rounded-md px-1 py-1 hover:bg-[#D4DFEB] transition w-full"
          :title="$t(connectionTooltip)"
          @click="openModeSettings"
        >
          <span class="relative inline-flex items-center justify-center">
            <component :is="connModeIcon" class="h-[18px] w-[18px] text-[#64748B]" :stroke-width="1.75" />
            <span class="absolute -right-0.5 -top-0.5 flex h-[6px] w-[6px]">
              <span
                v-if="state.connectionStatus === 'connected' || state.connectionStatus === 'lan'"
                class="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"
              />
              <span
                class="relative inline-flex h-[6px] w-[6px] rounded-full ring-[1.5px] ring-[#DFE6EE]"
                :class="connDotClass"
              />
            </span>
          </span>
          <span class="text-[10px] leading-tight text-[#5C6B7F] scale-95 whitespace-nowrap">
            {{ $t(connShortLabel) }}
          </span>
        </button>

        <!-- Refresh Network & Contacts -->
        <button
          v-if="isPanelItemVisible('refresh')"
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#5C6B7F] hover:bg-[#D4DFEB] hover:text-[#2B7CD3] transition"
          :title="$t('刷新网络状态与在线用户列表')"
          @click="refreshNetworkAndPeers"
        >
          <RefreshCw class="h-[18px] w-[18px]" :stroke-width="1.8" />
        </button>

        <!-- Lock Screen Button -->
        <button
          v-if="isPanelItemVisible('lock')"
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#5C6B7F] hover:bg-[#D4DFEB] hover:text-[#2B7CD3] transition"
          :title="$t('锁定界面')"
          @click="lockScreen"
        >
          <Lock class="h-[18px] w-[18px]" :stroke-width="1.8" />
        </button>

        <!-- Optional Pinned: Chat Files -->
        <button
          v-if="isPanelItemVisible('chatFiles')"
          type="button"
          class="flex h-8 w-8 items-center justify-center rounded-[8px] text-[#5C6B7F] hover:bg-[#D4DFEB] hover:text-[#2B7CD3] transition"
          :title="$t('聊天文件')"
          @click="openChatFilesModal"
        >
          <FolderOpen class="h-[18px] w-[18px]" :stroke-width="1.8" />
        </button>

        <!-- Hamburger Menu Button -->
        <button
          type="button"
          class="relative flex h-8 w-8 items-center justify-center rounded-[8px] text-[#5C6B7F] hover:bg-[#D4DFEB] hover:text-[#2B7CD3] transition"
          :class="showMainMenu ? 'bg-[#D4DFEB] text-[#2B7CD3]' : ''"
          :title="hasUnreadUpdate ? $t('菜单（发现新版本）') : $t('菜单')"
          @click.stop="showMainMenu = !showMainMenu"
        >
          <Menu class="h-[19px] w-[19px]" :stroke-width="1.9" />
          <span
            v-if="hasUnreadUpdate"
            class="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#FA5151] ring-2 ring-[#E5ECF4]"
          />
        </button>
      </div>

      <!-- Popover Menu -->
      <div
        v-if="showMainMenu"
        class="fixed inset-0 z-40"
        @click="showMainMenu = false"
      />
      <div
        v-if="showMainMenu"
        class="absolute left-[54px] bottom-1 z-50 w-[160px] rounded-[8px] border border-[#E5E6EB] bg-white py-1.5 shadow-xl"
        @click.stop
      >
        <button
          type="button"
          class="flex w-full items-center gap-2.5 px-4 py-2 text-left text-[13px] text-[#1F2329] hover:bg-[#F5F6F7] transition"
          @click="handleMenuAction('chatFiles')"
        >
          <span>{{ $t('聊天文件') }}</span>
        </button>
        <button
          type="button"
          class="flex w-full items-center gap-2.5 px-4 py-2 text-left text-[13px] text-[#1F2329] hover:bg-[#F5F6F7] transition"
          @click="handleMenuAction('lock')"
        >
          <span>{{ $t('锁定') }}</span>
        </button>
        <button
          type="button"
          class="flex w-full items-center gap-2.5 px-4 py-2 text-left text-[13px] text-[#1F2329] hover:bg-[#F5F6F7] transition"
          @click="handleMenuAction('support')"
        >
          <span>{{ $t('支持作者') }}</span>
        </button>
        <div class="my-1 border-t border-[#F0F1F5]" />
        <button
          type="button"
          class="flex w-full items-center justify-between px-4 py-2 text-left text-[13px] text-[#1F2329] hover:bg-[#F5F6F7] transition"
          @click="handleMenuAction('settings')"
        >
          <span>{{ $t('设置') }}</span>
          <span v-if="hasUnreadUpdate" class="h-2 w-2 rounded-full bg-[#FA5151]" />
        </button>
      </div>
    </div>
  </aside>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { MessageCircle, Network, LayoutGrid, Lock, Heart, RefreshCw, Menu, FolderOpen, Star, Wifi, Server, MonitorPlay } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'
import { t } from '../utils/i18n'

const { state, totalUnreadBadge, hasUnreadUpdate, updateProfile, lockScreen, refreshNetworkAndPeers, openSettings, openSupportModal, openChatFilesModal } = useImStore()

const showMainMenu = ref(false)
function isPanelItemVisible(id) {
  const list = Array.isArray(state.navPanelItems) ? state.navPanelItems : ['status', 'refresh', 'lock']
  return list.slice(0, 3).includes(id)
}
function handleMenuAction(action) {
  showMainMenu.value = false
  if (action === 'chatFiles') {
    openChatFilesModal()
  } else if (action === 'lock') {
    lockScreen()
  } else if (action === 'support') {
    openSupportModal('sponsor')
  } else if (action === 'settings') {
    openSystemSettings()
  }
}

const showProfilePopover = ref(false)
const draftName = ref(state.currentUser.name)
const draftEmpId = ref(state.currentUser.empId || '')
const draftDept = ref(state.currentUser.dept || '')
const draftNudgeSuffix = ref(state.currentUser.nudgeSuffix || '')

watch(
  () => [state.currentUser.name, state.currentUser.empId, state.currentUser.dept, state.currentUser.nudgeSuffix, showProfilePopover.value],
  () => {
    draftName.value = state.currentUser.name
    draftEmpId.value = state.currentUser.empId || ''
    draftDept.value = state.currentUser.dept || ''
    draftNudgeSuffix.value = state.currentUser.nudgeSuffix || ''
  }
)

const statusOptions = [
  { value: 'online', label: '在线', dot: 'bg-emerald-500' },
  { value: 'busy', label: '忙碌', dot: 'bg-amber-500' },
  { value: 'away', label: '离开', dot: 'bg-slate-400' }
]

const statusLabel = computed(() => {
  return statusOptions.find((o) => o.value === state.currentUser.status)?.label || '在线'
})

const statusDotClass = computed(() => {
  return statusOptions.find((o) => o.value === state.currentUser.status)?.dot || 'bg-emerald-500'
})

const connModeIcon = computed(() => {
  if (state.mode === 'mock') return MonitorPlay
  if (state.mode === 'live') return Server
  return Wifi
})

const connDotClass = computed(() => {
  switch (state.connectionStatus) {
    case 'lan':
    case 'connected':
      return 'bg-emerald-500'
    case 'mock':
      return 'bg-sky-500'
    case 'connecting':
    case 'reconnecting':
      return 'bg-amber-500'
    default:
      return 'bg-rose-500'
  }
})

const connShortLabel = computed(() => {
  switch (state.connectionStatus) {
    case 'lan':
      return '局域网通'
    case 'connected':
      return '内网已连'
    case 'mock':
      return '演示模式'
    case 'connecting':
    case 'reconnecting':
      return '连接中...'
    default:
      return '未连接'
  }
})

const connectionTooltip = computed(() => {
  if (state.mode === 'lan') return '免服务端局域网直连（自动发现白名单网段内在线用户）'
  if (state.mode === 'mock') return '当前处于离线演示模式（点击打开系统设置）'
  if (state.connectionStatus === 'connected') return `内网已连接: ${state.serverUrl}`
  return `内网连接状态: ${state.connectionStatus} (${state.serverUrl})`
})

function changeStatus(status) {
  updateProfile({ status })
}

function saveQuickProfile() {
  if (!draftName.value.trim()) return
  updateProfile({
    name: draftName.value,
    empId: draftEmpId.value,
    dept: draftDept.value,
    nudgeSuffix: draftNudgeSuffix.value
  })
  showProfilePopover.value = false
}

function openProfileSettings() {
  showProfilePopover.value = false
  openSettings('profile')
}

function openModeSettings() {
  openSettings('mode')
}

function openSystemSettings() {
  openSettings('system')
}
</script>
