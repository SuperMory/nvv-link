<template>
  <!-- 1. Incoming Request Authorization Modal (Host) -->
  <div
    v-if="remote.status === 'incoming' && remote.incomingRequest"
    class="fixed inset-0 z-[70] flex items-center justify-center bg-black/40"
  >
    <div class="w-[380px] rounded-[12px] border border-[#EBEEF5] bg-white p-5 shadow-2xl">
      <div class="flex items-center gap-2.5">
        <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E8F3FF] text-[#1677FF]">
          <MonitorUp class="h-5 w-5" />
        </div>
        <div>
          <h3 class="text-[15px] font-semibold text-[#1F2329]">
            {{ remote.incomingRequest.mode === 'invite' ? $t('远程协助邀请') : $t('远程协助请求') }}
          </h3>
          <p class="text-[12px] text-[#8F959E]">{{ $t('纯局域网点对点加密直连') }}</p>
        </div>
      </div>

      <p class="mt-3.5 text-[13px] leading-relaxed text-[#4E5969]">
        <template v-if="remote.incomingRequest.mode === 'invite'">
          {{ $t('同事') }} <strong class="text-[#1F2329]">{{ remote.incomingRequest.fromName }}</strong> {{ currentLocale === 'en-US' ? 'invites you to view and assist with their screen.' : '邀请您查看并协助操作 TA 的电脑屏幕。' }}
        </template>
        <template v-else>
          {{ $t('同事') }} <strong class="text-[#1F2329]">{{ remote.incomingRequest.fromName }}</strong> {{ currentLocale === 'en-US' ? 'requests to view and control your screen. You can pause or stop anytime.' : '请求查看并协助操作您的电脑屏幕。您随时可以暂停控制或一键断开。' }}
        </template>
      </p>

      <div class="mt-5 flex flex-col gap-2">
        <button
          type="button"
          class="w-full rounded-[6px] bg-[#1677FF] py-2 text-[13px] font-medium text-white hover:bg-[#0958D9] transition"
          @click="acceptRemoteRequest({ allowControl: true })"
        >
          {{ remote.incomingRequest.mode === 'invite' ? $t('接受并协助控制') : $t('允许远程控制（可看可操作）') }}
        </button>
        <div class="flex gap-2">
          <button
            type="button"
            class="flex-1 rounded-[6px] border border-[#DCDFE6] bg-white py-1.5 text-[12.5px] text-[#4E5969] hover:bg-[#F5F6F7] transition"
            @click="acceptRemoteRequest({ allowControl: false })"
          >
            {{ remote.incomingRequest.mode === 'invite' ? $t('仅观看对方屏幕') : $t('仅允许观看') }}
          </button>
          <button
            type="button"
            class="flex-1 rounded-[6px] border border-red-200 bg-red-50 py-1.5 text-[12.5px] text-red-600 hover:bg-red-100 transition"
            @click="rejectRemoteRequest"
          >
            {{ $t('拒绝') }}
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- 2. Outgoing Request Waiting Modal (Controller) -->
  <div
    v-else-if="remote.status === 'requesting'"
    class="fixed inset-0 z-[70] flex items-center justify-center bg-black/35"
  >
    <div class="w-[340px] rounded-[12px] border border-[#EBEEF5] bg-white p-5 text-center shadow-2xl">
      <MonitorUp class="mx-auto h-9 w-9 text-[#1677FF] animate-pulse" />
      <h3 class="mt-2.5 text-[15px] font-semibold text-[#1F2329]">{{ $t('正在发起远程协助') }}</h3>
      <p class="mt-1 text-[12.5px] text-[#8F959E]">
        {{ $t('等待') }} <strong class="text-[#1F2329]">{{ remote.peerName }}</strong> {{ $t('确认授权...') }}
      </p>
      <button
        type="button"
        class="mt-4 rounded-[6px] border border-[#DCDFE6] px-4 py-1.5 text-[12.5px] text-[#5C6B7F] hover:bg-[#F5F6F7] transition"
        @click="stopRemoteSession(true)"
      >
        {{ $t('取消请求') }}
      </button>
    </div>
  </div>

  <!-- 3. Controller Active Remote Viewer -->
  <div
    v-else-if="remote.role === 'controller' && (remote.status === 'connecting' || remote.status === 'active')"
    ref="viewerRootRef"
    tabindex="0"
    class="fixed inset-0 z-[70] flex flex-col bg-[#111317] text-white outline-none select-none"
    @keydown="onKeyEvent($event, true)"
    @keyup="onKeyEvent($event, false)"
  >
    <!-- Top Bar -->
    <header class="flex h-[44px] shrink-0 items-center justify-between border-b border-white/10 bg-[#181A20] px-4">
      <div class="flex items-center gap-2.5 text-[13px]">
        <span class="h-2 w-2 rounded-full" :class="remote.status === 'active' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'" />
        <span>{{ $t('正在协助：') }}<strong class="font-semibold">{{ remote.peerName }}</strong></span>
        <span
          class="rounded px-2 py-0.5 text-[11px]"
          :class="remote.allowControl ? 'bg-[#1677FF]/30 text-[#93C5FD]' : 'bg-white/10 text-white/75'"
        >
          {{ remote.allowControl ? $t('远程控制中') : $t('仅观看模式') }}
        </span>
      </div>

      <div class="flex items-center gap-2">
        <button
          type="button"
          class="rounded-[5px] bg-white/10 px-2.5 py-1 text-[12px] hover:bg-white/20 transition"
          @click="toggleFullscreen"
        >
          {{ isFullscreen ? $t('退出全屏') : $t('全屏显示') }}
        </button>
        <button
          type="button"
          class="rounded-[5px] bg-red-500 px-3 py-1 text-[12px] font-medium text-white hover:bg-red-600 transition"
          @click="stopRemoteSession(true)"
        >
          {{ $t('断开连接') }}
        </button>
      </div>
    </header>

    <!-- Video Surface -->
    <div class="relative flex flex-1 items-center justify-center overflow-hidden p-2">
      <div v-if="remote.status === 'connecting'" class="text-[13px] text-white/70">
        {{ $t('正在建立局域网 P2P 视频连接...') }}
      </div>
      <video
        ref="remoteVideoRef"
        autoplay
        playsinline
        class="max-h-full max-w-full object-contain shadow-2xl"
        :class="remote.allowControl ? 'cursor-crosshair' : 'cursor-default'"
        @mousemove="onMouseMove"
        @mousedown.prevent="onMouseButton($event, 'down')"
        @mouseup.prevent="onMouseButton($event, 'up')"
        @wheel.prevent="onMouseWheel"
        @contextmenu.prevent
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { MonitorUp } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'
import { currentLocale } from '../utils/i18n'

const {
  state,
  setRemoteSignalListener,
  acceptRemoteRequest,
  rejectRemoteRequest,
  sendRemoteSignal,
  toggleHostRemoteControl,
  stopRemoteSession,
  showToast
} = useImStore()

const remote = computed(() => state.remoteSession)
const remoteVideoRef = ref(null)
const viewerRootRef = ref(null)
const isFullscreen = ref(false)

let pc = null
let dataChannel = null
let localStream = null
let lastMoveSentAt = 0

function cleanupRtc() {
  if (dataChannel) {
    try { dataChannel.close() } catch {}
    dataChannel = null
  }
  if (pc) {
    try { pc.close() } catch {}
    pc = null
  }
  if (localStream) {
    for (const track of localStream.getTracks()) {
      try { track.stop() } catch {}
    }
    localStream = null
  }
  if (remoteVideoRef.value) {
    remoteVideoRef.value.srcObject = null
  }
  isFullscreen.value = false
}

function createPeerConnection() {
  cleanupRtc()
  const conn = new RTCPeerConnection({ iceServers: [] })
  conn.onicecandidate = (e) => {
    if (e.candidate) {
      sendRemoteSignal('remote:ice', { candidate: e.candidate.toJSON() })
    }
  }
  conn.onconnectionstatechange = () => {
    if (conn.connectionState === 'connected') {
      state.remoteSession.status = 'active'
    } else if (conn.connectionState === 'failed' || conn.connectionState === 'disconnected') {
      if (state.remoteSession.status !== 'idle') {
        stopRemoteSession(false)
        showToast('远程协助连接已断开')
      }
    }
  }
  return conn
}

async function startControllerOffer() {
  try {
    pc = createPeerConnection()
    pc.addTransceiver('video', { direction: 'recvonly' })
    pc.ontrack = (e) => {
      if (remoteVideoRef.value && e.streams?.[0]) {
        remoteVideoRef.value.srcObject = e.streams[0]
        state.remoteSession.status = 'active'
        viewerRootRef.value?.focus()
      }
    }
    dataChannel = pc.createDataChannel('remote-control', { ordered: true })
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    sendRemoteSignal('remote:offer', { sdp: offer })
  } catch (err) {
    showToast(`建立远程画面失败：${err.message}`)
    stopRemoteSession(true)
  }
}

async function handleHostOffer(sdp) {
  try {
    const sources = await window.electronAPI?.getRemoteScreenSources?.()
    if (!sources || sources.length === 0) {
      showToast('无法获取本机屏幕采集源')
      stopRemoteSession(true)
      return
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        mandatory: {
          chromeMediaSource: 'desktop',
          chromeMediaSourceId: sources[0].id,
          maxWidth: 1920,
          maxHeight: 1080,
          maxFrameRate: 20
        }
      }
    })
    pc = createPeerConnection()
    localStream = stream
    for (const track of localStream.getTracks()) {
      pc.addTrack(track, localStream)
    }
    pc.ondatachannel = (e) => {
      dataChannel = e.channel
      dataChannel.onmessage = (msgEvt) => {
        if (state.remoteSession.role !== 'host' || !state.remoteSession.allowControl) return
        try {
          const inputEvt = JSON.parse(msgEvt.data)
          window.electronAPI?.injectRemoteInput?.(inputEvt)
        } catch {}
      }
    }
    await pc.setRemoteDescription(new RTCSessionDescription(sdp))
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    sendRemoteSignal('remote:answer', { sdp: answer })
    state.remoteSession.status = 'active'
  } catch (err) {
    showToast(`共享屏幕失败：${err.message}`)
    stopRemoteSession(true)
  }
}

watch(
  () => [state.remoteSession.status, state.remoteSession.role],
  ([status, role]) => {
    if (status === 'connecting' && role === 'controller') {
      startControllerOffer()
    } else if (status === 'idle') {
      cleanupRtc()
    }
  }
)

function sendInput(evt) {
  if (!state.remoteSession.allowControl || !dataChannel || dataChannel.readyState !== 'open') return
  try {
    dataChannel.send(JSON.stringify(evt))
  } catch {}
}

function getNormalizedPos(e) {
  const el = remoteVideoRef.value
  if (!el) return null
  const rect = el.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  return {
    x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
  }
}

function onMouseMove(e) {
  const now = Date.now()
  if (now - lastMoveSentAt < 25) return
  lastMoveSentAt = now
  const pos = getNormalizedPos(e)
  if (pos) sendInput({ t: 'move', x: pos.x, y: pos.y })
}

function onMouseButton(e, type) {
  viewerRootRef.value?.focus()
  const pos = getNormalizedPos(e)
  if (pos) sendInput({ t: type, x: pos.x, y: pos.y, b: e.button })
}

function onMouseWheel(e) {
  const dy = e.deltaY < 0 ? 120 : -120
  sendInput({ t: 'wheel', dy })
}

function onKeyEvent(e, down) {
  if (state.remoteSession.role !== 'controller' || !state.remoteSession.allowControl) return
  e.preventDefault()
  sendInput({ t: 'key', code: e.code, down })
}

function toggleFullscreen() {
  if (!viewerRootRef.value) return
  if (!document.fullscreenElement) {
    viewerRootRef.value.requestFullscreen?.().then(() => { isFullscreen.value = true }).catch(() => {})
  } else {
    document.exitFullscreen?.().then(() => { isFullscreen.value = false }).catch(() => {})
  }
}

onMounted(() => {
  setRemoteSignalListener(async (payload) => {
    if (!payload) return
    if (payload.type === 'remote:stop') {
      cleanupRtc()
      return
    }
    if (payload.type === 'remote:offer' && payload.data?.sdp) {
      await handleHostOffer(payload.data.sdp)
    } else if (payload.type === 'remote:answer' && payload.data?.sdp && pc) {
      await pc.setRemoteDescription(new RTCSessionDescription(payload.data.sdp)).catch(() => {})
    } else if (payload.type === 'remote:ice' && payload.data?.candidate && pc) {
      await pc.addIceCandidate(new RTCIceCandidate(payload.data.candidate)).catch(() => {})
    }
  })
})

onUnmounted(() => {
  setRemoteSignalListener(null)
  cleanupRtc()
})
</script>
