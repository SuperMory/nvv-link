<template>
  <div
    v-if="standalone || (state.showUpdateModal && info?.hasUpdate)"
    :class="
      standalone
        ? 'flex h-screen w-screen flex-col overflow-hidden bg-white select-none'
        : 'fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4'
    "
    @click.self="!standalone && handleDismiss()"
  >
    <div
      :class="
        standalone
          ? 'flex h-full w-full flex-col overflow-hidden bg-white'
          : 'flex max-h-[85vh] w-full max-w-[460px] flex-col rounded-lg border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden'
      "
    >
      <!-- Top Header -->
      <div class="app-drag flex shrink-0 items-center justify-between border-b border-[#E5E6EB] px-5 py-3.5">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EEF5FF] text-[#2F7CF6]">
            <Sparkles class="h-4 w-4" />
          </span>
          <div class="min-w-0">
            <div class="truncate text-[14.5px] font-semibold text-[#1F2329]">
              发现新版本 v{{ info?.latestVersion || '' }}
            </div>
            <div class="truncate text-[11px] text-[#8F959E]">
              当前版本 v{{ info?.currentVersion || '' }} · 来源：{{ info?.source === 'gitee' ? 'Gitee' : 'GitHub' }}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="app-no-drag shrink-0 rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="handleDismiss"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Middle Scrollable Update Content -->
      <div class="flex-1 overflow-y-auto px-5 py-4 space-y-3 text-[12.5px] text-[#4E5969]">
        <div v-if="info?.releaseName" class="text-[13.5px] font-semibold text-[#1F2329]">
          {{ info.releaseName }}
        </div>
        <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-3.5">
          <ReleaseNotesView
            :notes="info?.notes || ''"
            fallback="包含功能优化与稳定性修复，建议前往发行版页面下载升级。"
          />
        </div>
      </div>

      <!-- Bottom Fixed Action Bar -->
      <div class="flex shrink-0 items-center justify-between border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3">
        <button
          type="button"
          class="text-[12px] text-[#8F959E] hover:text-[#1F2329] transition"
          @click="handleIgnore"
        >
          不再提醒此版本
        </button>
        <div class="flex items-center gap-2">
          <button
            type="button"
            class="rounded-[4px] border border-[#E5E6EB] bg-white px-3.5 py-1.5 text-[12.5px] text-[#646A73] hover:bg-[#F5F6F7]"
            @click="handleDismiss"
          >
            稍后提醒
          </button>
          <a
            :href="info?.url || '#'"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 rounded-[4px] bg-[#2F7CF6] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition"
            @click="handleDismiss"
          >
            前往下载
            <ExternalLink class="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { X, Sparkles, ExternalLink } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'
import ReleaseNotesView from './ReleaseNotesView.vue'

const props = defineProps({
  standalone: { type: Boolean, default: false }
})

const { state, ignoreUpdateVersion, dismissUpdateModal } = useImStore()
const standaloneInfo = ref(null)
let unlistenUpdateInfo = null

const info = computed(() => (props.standalone ? standaloneInfo.value : state.updateInfo))

async function handleIgnore() {
  const ver = info.value?.latestVersion || ''
  if (props.standalone) {
    if (window.electronAPI?.saveDesktopConfig && ver) {
      await window.electronAPI.saveDesktopConfig({ ignoredUpdateVersion: ver }).catch(() => {})
    }
    if (window.electronAPI?.dispatchSettingsAction) {
      await window.electronAPI.dispatchSettingsAction({ type: 'ignoreUpdate', version: ver }).catch(() => {})
    }
    window.electronAPI?.closeUpdateWindow?.()
    return
  }
  await ignoreUpdateVersion(ver)
}

function handleDismiss() {
  if (props.standalone) {
    window.electronAPI?.closeUpdateWindow?.()
    return
  }
  dismissUpdateModal()
}

onMounted(async () => {
  if (!props.standalone) return
  if (window.electronAPI?.getUpdateInitInfo) {
    try {
      const init = await window.electronAPI.getUpdateInitInfo()
      if (init) standaloneInfo.value = init
    } catch {
      // ignore
    }
  }
  if (window.electronAPI?.onUpdateInfo) {
    unlistenUpdateInfo = window.electronAPI.onUpdateInfo((next) => {
      if (next) standaloneInfo.value = next
    })
  }
})

onUnmounted(() => {
  if (unlistenUpdateInfo) unlistenUpdateInfo()
})
</script>
