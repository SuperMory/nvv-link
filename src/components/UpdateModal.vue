<template>
  <div
    v-if="state.showUpdateModal && state.updateInfo?.hasUpdate"
    class="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
    @click.self="dismissUpdateModal"
  >
    <div class="w-full max-w-[440px] rounded-lg border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden">
      <div class="flex items-center justify-between border-b border-[#E5E6EB] px-5 py-3.5">
        <div class="flex items-center gap-2">
          <span class="flex h-7 w-7 items-center justify-center rounded-full bg-[#EEF5FF] text-[#2F7CF6]">
            <Sparkles class="h-4 w-4" />
          </span>
          <div>
            <div class="text-[14.5px] font-semibold text-[#1F2329]">
              发现新版本 v{{ state.updateInfo.latestVersion }}
            </div>
            <div class="text-[11px] text-[#8F959E]">
              当前版本 v{{ state.updateInfo.currentVersion }} · 来源：{{ state.updateInfo.source === 'gitee' ? 'Gitee' : 'GitHub' }}
            </div>
          </div>
        </div>
        <button
          type="button"
          class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="dismissUpdateModal"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <div class="p-5 space-y-3 text-[12.5px] text-[#4E5969]">
        <div v-if="state.updateInfo.releaseName" class="font-medium text-[#1F2329]">
          {{ state.updateInfo.releaseName }}
        </div>
        <div class="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-[5px] border border-[#E5E6EB] bg-[#F7F8FA] p-3 text-[12px] leading-[1.6]">
          {{ state.updateInfo.notes || '包含功能优化与稳定性修复，建议前往发行版页面下载升级。' }}
        </div>
      </div>

      <div class="flex items-center justify-between border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3">
        <button
          type="button"
          class="text-[12px] text-[#8F959E] hover:text-[#1F2329] transition"
          @click="ignoreUpdateVersion(state.updateInfo.latestVersion)"
        >
          不再提醒此版本
        </button>
        <div class="flex gap-2">
          <button
            type="button"
            class="rounded-[4px] border border-[#E5E6EB] bg-white px-3.5 py-1.5 text-[12.5px] text-[#646A73] hover:bg-[#F5F6F7]"
            @click="dismissUpdateModal"
          >
            稍后提醒
          </button>
          <a
            :href="state.updateInfo.url"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 rounded-[4px] bg-[#2F7CF6] px-4 py-1.5 text-[12.5px] text-white hover:bg-[#246BE0] transition"
            @click="dismissUpdateModal"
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
import { X, Sparkles, ExternalLink } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { state, ignoreUpdateVersion, dismissUpdateModal } = useImStore()
</script>
