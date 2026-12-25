<template>
  <div
    v-if="state.isLocked"
    class="fixed inset-0 z-[100] flex items-center justify-center bg-[#DFE6EE]/95 backdrop-blur-md p-4 select-none"
  >
    <div class="w-full max-w-[360px] rounded-xl bg-white p-6 shadow-2xl border border-[#E5E6EB] text-center">
      <div class="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF5FF] text-[#2F7CF6]">
        <Lock class="h-6 w-6" />
      </div>

      <h3 class="text-[16px] font-semibold text-[#1F2329]">{{ $t('界面已锁定') }}</h3>
      <p class="mt-1 text-[12px] text-[#8F959E]">
        {{ state.currentUser.name }} · 请输入解锁密码继续使用
      </p>

      <div class="mt-4 space-y-3">
        <input
          v-model="passwordInput"
          type="password"
          :placeholder="$t('输入锁屏密码')"
          autofocus
          class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-2 text-center text-[14px] focus:border-[#2F7CF6] focus:outline-none"
          @keyup.enter="handleUnlock"
        />
        <div v-if="errorMsg" class="text-[12px] text-[#FA5151]">
          {{ errorMsg }}
        </div>
        <button
          type="button"
          class="w-full rounded-[4px] bg-[#2F7CF6] py-2 text-[13.5px] font-medium text-white hover:bg-[#246BE0] transition"
          @click="handleUnlock"
        >
          {{ $t('解锁') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Lock } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { state, unlockScreen } = useImStore()
const passwordInput = ref('')
const errorMsg = ref('')

function handleUnlock() {
  if (unlockScreen(passwordInput.value)) {
    passwordInput.value = ''
    errorMsg.value = ''
  } else {
    errorMsg.value = '密码错误，请重新输入'
  }
}
</script>
