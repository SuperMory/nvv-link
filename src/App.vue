<template>
  <div
    v-if="isSettingsWindow"
    class="relative h-screen w-screen overflow-hidden bg-white text-[#1F2329]"
  >
    <SettingsModal :standalone="true" />
    <Transition name="fade">
      <div
        v-if="state.toastMessage"
        class="pointer-events-none fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-md bg-[#1F2329]/85 px-4 py-2 text-[12.5px] text-white shadow-lg"
      >
        {{ state.toastMessage }}
      </div>
    </Transition>
  </div>
  <div
    v-else-if="isSupportWindow"
    class="relative h-screen w-screen overflow-hidden bg-white text-[#1F2329]"
  >
    <SponsorModal :standalone="true" />
    <Transition name="fade">
      <div
        v-if="state.toastMessage"
        class="pointer-events-none fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-md bg-[#1F2329]/85 px-4 py-2 text-[12.5px] text-white shadow-lg"
      >
        {{ state.toastMessage }}
      </div>
    </Transition>
  </div>
  <div
    v-else-if="isChatFilesWindow"
    class="relative h-screen w-screen overflow-hidden bg-white text-[#1F2329]"
  >
    <ChatFilesModal :standalone="true" />
    <Transition name="fade">
      <div
        v-if="state.toastMessage"
        class="pointer-events-none fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-md bg-[#1F2329]/85 px-4 py-2 text-[12.5px] text-white shadow-lg"
      >
        {{ state.toastMessage }}
      </div>
    </Transition>
  </div>
  <div
    v-else-if="isUpdateWindow"
    class="relative h-screen w-screen overflow-hidden bg-white text-[#1F2329]"
  >
    <UpdateModal :standalone="true" />
  </div>
  <div
    v-else-if="isWhatsNewWindow"
    class="relative h-screen w-screen overflow-hidden bg-white text-[#1F2329]"
  >
    <WhatsNewModal :standalone="true" />
  </div>
  <div
    v-else-if="isChatPopoutWindow"
    class="relative flex h-screen w-screen overflow-hidden bg-[#F5F6F7] text-[#1F2329]"
    :class="isAppShaking ? 'app-shake' : ''"
  >
    <ChatWindow />
    <HistoryDrawer />
    <CreateChatModal />
    <ImagePreviewModal />
    <UserProfileModal />
    <ForwardMessageModal />
    <ForwardDetailModal />
    <RemoteControlModal />
    <Transition name="fade">
      <div
        v-if="state.toastMessage"
        class="pointer-events-none fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-md bg-[#1F2329]/85 px-4 py-2 text-[12.5px] text-white shadow-lg"
      >
        {{ state.toastMessage }}
      </div>
    </Transition>
  </div>
  <div
    v-else
    class="relative flex h-screen w-screen overflow-hidden bg-[#F5F6F7] text-[#1F2329]"
    :class="isAppShaking ? 'app-shake' : ''"
  >
    <!-- Leftmost 60px Navigation Rail -->
    <NavRail />

    <!-- Efficiency Tools Workspace -->
    <ToolsWorkspace v-if="state.activeNav === 'tools'" />

    <template v-else>
      <!-- Middle 260px Session / Contacts List -->
      <SessionList />

      <!-- Right Main Chat Window -->
      <ChatWindow />

      <!-- Optional Right Chat History Search Drawer -->
      <HistoryDrawer />
    </template>

    <!-- Modals -->
    <CreateChatModal />
    <SettingsModal />
    <ImagePreviewModal />
    <LockScreenModal />
    <SponsorModal />
    <UserProfileModal />
    <PortConflictModal />
    <ForwardMessageModal />
    <ForwardDetailModal />
    <OnboardingModal />
    <UpdateModal />
    <ChatFilesModal />
    <RemoteControlModal />

    <!-- Toast Notification -->
    <Transition name="fade">
      <div
        v-if="state.toastMessage"
        class="pointer-events-none fixed left-1/2 top-5 z-[60] -translate-x-1/2 rounded-md bg-[#1F2329]/85 px-4 py-2 text-[12.5px] text-white shadow-lg"
      >
        {{ state.toastMessage }}
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, watch, onMounted } from 'vue'
import NavRail from './components/NavRail.vue'
import SessionList from './components/SessionList.vue'
import ChatWindow from './components/ChatWindow.vue'
import HistoryDrawer from './components/HistoryDrawer.vue'
import ToolsWorkspace from './components/ToolsWorkspace.vue'
import CreateChatModal from './components/CreateChatModal.vue'
import SettingsModal from './components/SettingsModal.vue'
import ImagePreviewModal from './components/ImagePreviewModal.vue'
import LockScreenModal from './components/LockScreenModal.vue'
import SponsorModal from './components/SponsorModal.vue'
import UserProfileModal from './components/UserProfileModal.vue'
import PortConflictModal from './components/PortConflictModal.vue'
import ForwardMessageModal from './components/ForwardMessageModal.vue'
import ForwardDetailModal from './components/ForwardDetailModal.vue'
import OnboardingModal from './components/OnboardingModal.vue'
import UpdateModal from './components/UpdateModal.vue'
import WhatsNewModal from './components/WhatsNewModal.vue'
import ChatFilesModal from './components/ChatFilesModal.vue'
import RemoteControlModal from './components/RemoteControlModal.vue'
import { useImStore } from './stores/useImStore'

const { state, initStore, initSettingsWindowState, initChatPopoutWindowState } = useImStore()
const searchParams =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null
const windowType = searchParams ? searchParams.get('window') || '' : ''
const popoutSessionId = searchParams ? searchParams.get('sessionId') || '' : ''
const isSettingsWindow = windowType === 'settings'
const isSupportWindow = windowType === 'support'
const isChatFilesWindow = windowType === 'chat-files'
const isUpdateWindow = windowType === 'update'
const isWhatsNewWindow = windowType === 'whats-new'
const isChatPopoutWindow = windowType === 'chat' && !!popoutSessionId
const isAppShaking = ref(false)
let shakeTimer = null

watch(
  () => state.lastShakenAt,
  (val) => {
    if (!val) return
    isAppShaking.value = false
    requestAnimationFrame(() => {
      isAppShaking.value = true
    })
    if (shakeTimer) clearTimeout(shakeTimer)
    shakeTimer = setTimeout(() => {
      isAppShaking.value = false
    }, 520)
  }
)

onMounted(() => {
  if (isSettingsWindow) {
    initSettingsWindowState()
  } else if (isChatPopoutWindow) {
    initChatPopoutWindowState(popoutSessionId)
  } else if (!isSupportWindow && !isChatFilesWindow && !isUpdateWindow && !isWhatsNewWindow) {
    initStore()
  }
})
</script>

<style scoped>
@keyframes app-window-shake {
  0%, 100% { transform: translate(0, 0); }
  12% { transform: translate(-8px, -4px); }
  25% { transform: translate(8px, 4px); }
  37% { transform: translate(-7px, 3px); }
  50% { transform: translate(7px, -3px); }
  62% { transform: translate(-5px, 2px); }
  75% { transform: translate(5px, -2px); }
  87% { transform: translate(-2px, 1px); }
}
.app-shake {
  animation: app-window-shake 0.48s ease-in-out;
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
