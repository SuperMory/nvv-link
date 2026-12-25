<template>
  <div
    v-if="standalone || visible"
    :class="
      standalone
        ? 'flex h-screen w-screen flex-col overflow-hidden bg-white text-[#1F2329] select-none'
        : 'fixed inset-0 z-[75] flex items-center justify-center bg-black/45 p-4'
    "
    @click.self="!standalone && acknowledge()"
  >
    <div
      :class="
        standalone
          ? 'flex h-full w-full flex-col overflow-hidden bg-white'
          : 'flex max-h-[85vh] w-full max-w-[540px] flex-col overflow-hidden rounded-[12px] border border-[#E5E6EB] bg-white shadow-2xl'
      "
    >
      <!-- Top App Name & Version Header -->
      <div class="app-drag flex shrink-0 items-center justify-between border-b border-[#E5E6EB] px-5 py-3.5">
        <div class="flex items-center gap-3 min-w-0">
          <img
            :src="appIcon"
            :alt="$t('内网Link')"
            class="h-9 w-9 shrink-0 rounded-[8px] border border-[#E5E6EB] object-cover"
          />
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="truncate text-[15px] font-semibold text-[#1F2329]">{{ $t('内网Link') }} (nvv-link)</span>
              <span class="rounded bg-[#E8F3FF] px-1.5 py-0.5 text-[11px] font-medium text-[#1677FF]">
                v{{ currentVersion }}
              </span>
            </div>
            <div class="truncate text-[11.5px] text-[#8F959E]">
              <template v-if="matched && matched.version !== normalizedCurrent">
                {{ currentLocale === 'en-US' ? `Current v${normalizedCurrent} · Release notes v${matched.version}` : `当前版本 v${normalizedCurrent} · 对应更新说明 v${matched.version}` }}
              </template>
              <template v-else>
                {{ $t('新版本特性与更新说明') }}
              </template>
            </div>
          </div>
        </div>
        <button
          type="button"
          class="app-no-drag shrink-0 rounded-[6px] p-1.5 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329] transition"
          :title="$t('关闭')"
          @click="acknowledge"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Markdown Changelog Content -->
      <div class="flex-1 overflow-y-auto px-5 py-4">
        <div class="rounded-[8px] border border-[#E5E6EB] bg-[#F7F8FA] p-4">
          <ReleaseNotesView
            :notes="matched?.content || ''"
            fallback="欢迎使用新版本内网Link！本次更新包含体验优化与稳定性提升。"
          />
        </div>
      </div>

      <!-- Bottom Action Bar -->
      <div class="flex shrink-0 items-center justify-between border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3">
        <span class="text-[11.5px] text-[#8F959E]">
          {{ $t('仅在首次启动新版本时展示') }}
        </span>
        <button
          type="button"
          class="rounded-[6px] bg-[#1677FF] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#0958D9] transition"
          @click="acknowledge"
        >
          {{ $t('我知道了，开始使用') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { X } from 'lucide-vue-next'
import appIcon from '../assets/app-icon.png'
import ReleaseNotesView from './ReleaseNotesView.vue'
import { getChangelogForVersion, parseSemver } from '../utils/changelog'
import { currentLocale } from '../utils/i18n'

const props = defineProps({
  standalone: { type: Boolean, default: false },
  visible: { type: Boolean, default: false },
  version: { type: String, default: '' }
})

const emit = defineEmits(['close'])

const currentVersion = ref(props.version || '1.2.9')

onMounted(async () => {
  if (props.standalone && typeof document !== 'undefined') {
    document.documentElement.classList.remove('theme-dark')
    document.documentElement.dataset.theme = 'light'
  }
  const params = new URLSearchParams(window.location.search)
  const qVer = params.get('version')
  if (qVer) {
    currentVersion.value = qVer
  } else if (window.electronAPI?.getDesktopInfo) {
    try {
      const info = await window.electronAPI.getDesktopInfo()
      if (info?.version) currentVersion.value = info.version
    } catch {}
  }
})

const normalizedCurrent = computed(() => {
  const parsed = parseSemver(currentVersion.value)
  return parsed ? parsed.join('.') : currentVersion.value
})

const matched = computed(() => getChangelogForVersion(normalizedCurrent.value))

async function acknowledge() {
  try {
    await window.electronAPI?.markWhatsNewSeen?.(normalizedCurrent.value)
  } catch {}
  if (props.standalone) {
    try {
      await window.electronAPI?.closeWhatsNewWindow?.()
    } catch {}
    window.close()
  } else {
    emit('close')
  }
}
</script>
