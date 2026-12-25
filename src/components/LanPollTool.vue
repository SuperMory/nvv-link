<template>
  <div class="flex h-full w-full overflow-hidden bg-white select-text">
    <!-- Left Polls List -->
    <aside class="flex w-[250px] shrink-0 flex-col border-r border-[#EBEEF5] bg-[#F7F8FA]">
      <div class="p-3 border-b border-[#EBEEF5]">
        <button
          type="button"
          class="flex w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#2F7CF6] py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition"
          @click="creating = true"
        >
          <Plus class="h-3.5 w-3.5" />
          {{ $t('发起临时投票') }}
        </button>
      </div>

      <div class="flex-1 overflow-y-auto p-1.5 space-y-1">
        <div
          v-if="state.lanPolls.length === 0"
          class="px-3 py-8 text-center text-[12px] text-[#8F959E]"
        >
          {{ $t('暂无投票，点击上方发起') }}
        </div>

        <div
          v-for="poll in state.lanPolls"
          :key="poll.id"
          class="group cursor-pointer rounded-[6px] px-2.5 py-2 transition-colors"
          :class="
            !creating && activePollId === poll.id
              ? 'bg-[#E8F3FF] text-[#1F2329]'
              : 'hover:bg-[#ECEEF2] text-[#1F2329]'
          "
          @click="selectPoll(poll.id)"
        >
          <div class="flex items-center justify-between gap-1.5">
            <span class="truncate text-[12.5px] font-medium">{{ poll.title }}</span>
            <button
              type="button"
              class="hidden group-hover:flex h-5 w-5 shrink-0 items-center justify-center rounded text-[#8F959E] hover:bg-red-50 hover:text-red-600"
              :title="$t('删除记录')"
              @click.stop="onDeletePoll(poll.id)"
            >
              <Trash2 class="h-3 w-3" />
            </button>
          </div>
          <div class="mt-1 flex items-center justify-between text-[11px] text-[#8F959E]">
            <span>{{ poll.creatorName }} · {{ Object.keys(poll.votes || {}).length }} 人已投</span>
            <span
              class="rounded px-1.5 py-0.2 text-[10px]"
              :class="poll.closed ? 'bg-slate-200 text-slate-600' : 'bg-emerald-50 text-emerald-600'"
            >
              {{ poll.closed ? '已结束' : '进行中' }}
            </span>
          </div>
        </div>
      </div>
    </aside>

    <!-- Right Area: Create Form OR Poll Detail -->
    <section class="flex-1 overflow-y-auto p-6">
      <!-- Create Poll Form -->
      <div v-if="creating" class="mx-auto max-w-[520px] space-y-4">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-[16px] font-semibold text-[#1F2329]">{{ $t('发起局域网临时投票') }}</h3>
            <p class="mt-0.5 text-[12px] text-[#8F959E]">
              当前同网段在线 {{ onlinePeerCount }} 位内网Link同事，发起后将实时推送给在线同事，免建群统计。
            </p>
          </div>
        </div>

        <div class="space-y-3 rounded-[10px] border border-[#EBEEF5] bg-[#FAFBFC] p-4">
          <div>
            <label class="block text-[12px] font-medium text-[#4E5969] mb-1">{{ $t('投票主题') }}</label>
            <input
              v-model="draftTitle"
              type="text"
              maxlength="80"
              :placeholder="$t('例如：今天下午茶点哪家？ / 周五聚餐时间投票')"
              class="w-full rounded-[6px] border border-[#E5E6EB] bg-white px-3 py-1.5 text-[13px] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
            />
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-[12px] font-medium text-[#4E5969]">{{ $t('投票选项') }}</label>
              <button
                v-if="draftOptions.length < 10"
                type="button"
                class="text-[12px] text-[#2F7CF6] hover:underline"
                @click="draftOptions.push('')"
              >
                {{ $t('+ 添加选项') }}
              </button>
            </div>
            <div v-for="(opt, idx) in draftOptions" :key="idx" class="flex items-center gap-2">
              <input
                v-model="draftOptions[idx]"
                type="text"
                maxlength="60"
                :placeholder="`选项 ${idx + 1}`"
                class="flex-1 rounded-[6px] border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12.5px] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
              />
              <button
                v-if="draftOptions.length > 2"
                type="button"
                class="flex h-7 w-7 items-center justify-center rounded text-[#8F959E] hover:bg-red-50 hover:text-red-600"
                @click="draftOptions.splice(idx, 1)"
              >
                <X class="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-5 pt-1 text-[12.5px] text-[#4E5969]">
            <label class="flex items-center gap-1.5 cursor-pointer">
              <input v-model="draftMultiple" type="checkbox" class="rounded border-[#D1D5DB] text-[#2F7CF6]" />
              <span>{{ $t('允许复选（多选）') }}</span>
            </label>
            <label class="flex items-center gap-1.5 cursor-pointer">
              <input v-model="draftAnonymous" type="checkbox" class="rounded border-[#D1D5DB] text-[#2F7CF6]" />
              <span>{{ $t('匿名投票') }}</span>
            </label>
          </div>

          <!-- Participant Scope: All vs Selected Colleagues -->
          <div class="pt-2 border-t border-[#EBEEF5] space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-[12px] font-medium text-[#4E5969]">{{ $t('参与范围') }}</label>
              <div class="flex items-center gap-1 rounded-[6px] bg-[#E8ECF2] p-0.5 text-[11.5px]">
                <button
                  type="button"
                  class="rounded-[4px] px-2.5 py-0.5 font-medium transition"
                  :class="draftScope === 'all' ? 'bg-white text-[#1677FF] shadow-sm' : 'text-[#5C6B7F]'"
                  @click="draftScope = 'all'"
                >
                  全部在线同事 ({{ onlineNativePeers.length }})
                </button>
                <button
                  type="button"
                  class="rounded-[4px] px-2.5 py-0.5 font-medium transition"
                  :class="draftScope === 'selected' ? 'bg-white text-[#1677FF] shadow-sm' : 'text-[#5C6B7F]'"
                  @click="draftScope = 'selected'"
                >
                  指定同事{{ draftTargetIds.length > 0 ? ` (${draftTargetIds.length})` : '' }}
                </button>
              </div>
            </div>

            <div v-if="draftScope === 'selected'" class="rounded-[6px] border border-[#E5E6EB] bg-white p-2.5 space-y-2">
              <div class="flex items-center justify-between gap-2">
                <input
                  v-model="peerSearch"
                  type="text"
                  :placeholder="$t('搜索在线同事...')"
                  class="flex-1 rounded border border-[#E5E6EB] px-2 py-1 text-[12px] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
                />
                <button
                  type="button"
                  class="text-[11.5px] text-[#2F7CF6] hover:underline shrink-0"
                  @click="selectAllPeers"
                >
                  {{ $t('全选') }}
                </button>
                <button
                  type="button"
                  class="text-[11.5px] text-[#8F959E] hover:text-[#1F2329] shrink-0"
                  @click="draftTargetIds = []"
                >
                  {{ $t('清空') }}
                </button>
              </div>

              <div v-if="filteredNativePeers.length === 0" class="py-3 text-center text-[11.5px] text-[#8F959E]">
                {{ onlineNativePeers.length === 0 ? '当前暂无在线的内网Link同事' : '未找到匹配的同事' }}
              </div>
              <div v-else class="max-h-36 overflow-y-auto grid grid-cols-2 gap-1.5">
                <label
                  v-for="peer in filteredNativePeers"
                  :key="peer.id"
                  class="flex items-center gap-2 rounded px-2 py-1 text-[12px] cursor-pointer hover:bg-[#F5F6F7]"
                >
                  <input
                    v-model="draftTargetIds"
                    type="checkbox"
                    :value="peer.id"
                    class="rounded border-[#D1D5DB] text-[#2F7CF6]"
                  />
                  <span class="truncate text-[#1F2329]">{{ getContactDisplayName(peer) }}</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div class="flex justify-end gap-2">
          <button
            v-if="state.lanPolls.length > 0"
            type="button"
            class="rounded-[6px] border border-[#E5E6EB] px-3.5 py-1.5 text-[12.5px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
            @click="creating = false"
          >
            {{ $t('取消') }}
          </button>
          <button
            type="button"
            class="rounded-[6px] bg-[#2F7CF6] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition"
            @click="submitCreatePoll"
          >
            {{ $t('发起并推送给在线同事') }}
          </button>
        </div>
      </div>

      <!-- Active Poll Detail & Results -->
      <div v-else-if="activePoll" class="mx-auto max-w-[540px] space-y-5">
        <div class="flex items-start justify-between gap-4 border-b border-[#EBEEF5] pb-4">
          <div>
            <div class="flex items-center gap-2">
              <h3 class="text-[17px] font-semibold text-[#1F2329]">{{ activePoll.title }}</h3>
              <span
                class="rounded px-1.5 py-0.5 text-[10.5px] font-medium"
                :class="activePoll.closed ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-600'"
              >
                {{ activePoll.closed ? '已结束' : '进行中' }}
              </span>
            </div>
            <p class="mt-1 text-[12px] text-[#8F959E]">
              发起人：{{ activePoll.creatorName }} ·
              {{ activePoll.multiple ? '多选' : '单选' }} ·
              {{ activePoll.anonymous ? '匿名' : '实名' }} ·
              {{ activePoll.targetIds?.length > 0 ? `指定 ${activePoll.targetIds.length} 位同事` : '全部在线同事' }} ·
              共 {{ totalVoters }} 人参与
            </p>
          </div>

          <button
            v-if="!activePoll.closed && activePoll.creatorId === state.currentUser.id"
            type="button"
            class="shrink-0 rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#5C6B7F] hover:border-red-300 hover:text-red-600 transition"
            @click="closeLanPoll(activePoll.id)"
          >
            {{ $t('结束投票') }}
          </button>
        </div>

        <!-- Options with Live Progress Bars -->
        <div class="space-y-2.5">
          <div
            v-for="opt in activePoll.options"
            :key="opt.id"
            class="relative overflow-hidden rounded-[8px] border p-3 transition cursor-pointer"
            :class="
              isOptionChecked(opt.id)
                ? 'border-[#2F7CF6] bg-[#F5F9FF]'
                : 'border-[#E5E6EB] bg-white hover:border-[#BFD7FA]'
            "
            @click="toggleOption(opt.id)"
          >
            <!-- Progress Bar Background -->
            <div
              class="pointer-events-none absolute inset-y-0 left-0 bg-[#E8F3FF]/70 transition-all duration-300"
              :style="{ width: `${getOptionPercent(opt.id)}%` }"
            />

            <div class="relative flex items-center justify-between gap-3">
              <div class="flex items-center gap-2.5 min-w-0">
                <input
                  :type="activePoll.multiple ? 'checkbox' : 'radio'"
                  :checked="isOptionChecked(opt.id)"
                  :disabled="activePoll.closed"
                  class="pointer-events-none text-[#2F7CF6]"
                />
                <span class="text-[13.5px] font-medium text-[#1F2329] break-words">{{ opt.text }}</span>
              </div>
              <div class="shrink-0 text-right text-[12px] text-[#5C6B7F] font-mono">
                {{ getOptionCount(opt.id) }} 票 ({{ getOptionPercent(opt.id) }}%)
              </div>
            </div>

            <div
              v-if="!activePoll.anonymous && getOptionVoters(opt.id).length > 0"
              class="relative mt-1.5 pl-6 text-[11px] text-[#8F959E]"
            >
              {{ getOptionVoters(opt.id).join('、') }}
            </div>
          </div>
        </div>

        <div v-if="!activePoll.closed" class="flex items-center justify-between pt-1">
          <span class="text-[12px] text-[#8F959E]">
            {{ hasVoted ? '你已投票（可重新选择后更新）' : '点击选项后提交投票' }}
          </span>
          <button
            type="button"
            class="rounded-[6px] bg-[#2F7CF6] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] disabled:opacity-50 transition"
            :disabled="pendingOptionIds.length === 0"
            @click="submitVote"
          >
            {{ hasVoted ? '更新投票' : '提交投票' }}
          </button>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else class="flex h-full flex-col items-center justify-center text-[#8F959E]">
        <Vote class="h-10 w-10 text-[#CBD5E1]" />
        <p class="mt-2 text-[13px]">{{ $t('点击左侧「发起临时投票」或选择已有投票查看结果') }}</p>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Plus, Trash2, X, Vote } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { state, getContactDisplayName, createLanPoll, submitLanPollVote, closeLanPoll, deleteLanPoll, showToast } = useImStore()

const creating = ref(state.lanPolls.length === 0)
const activePollId = ref(state.lanPolls[0]?.id || '')

const draftTitle = ref('')
const draftOptions = ref(['', ''])
const draftMultiple = ref(false)
const draftAnonymous = ref(false)
const draftScope = ref('all') // 'all' | 'selected'
const draftTargetIds = ref([])
const peerSearch = ref('')
const pendingOptionIds = ref([])

const onlineNativePeers = computed(() =>
  state.contacts.filter(
    (c) => c.id !== state.currentUser.id && c.online && !String(c.id).startsWith('ipmsg-')
  )
)

const onlinePeerCount = computed(() => onlineNativePeers.value.length)

const filteredNativePeers = computed(() => {
  const q = peerSearch.value.trim().toLowerCase()
  if (!q) return onlineNativePeers.value
  return onlineNativePeers.value.filter(
    (p) =>
      getContactDisplayName(p).toLowerCase().includes(q) ||
      (p.name || '').toLowerCase().includes(q) ||
      (p.ip || '').includes(q)
  )
})

function selectAllPeers() {
  draftTargetIds.value = onlineNativePeers.value.map((p) => p.id)
}

const activePoll = computed(() => state.lanPolls.find((p) => p.id === activePollId.value) || null)

watch(
  activePoll,
  (poll) => {
    if (!poll) {
      pendingOptionIds.value = []
      return
    }
    const mine = poll.votes?.[state.currentUser.id]?.optionIds
    pendingOptionIds.value = Array.isArray(mine) ? [...mine] : []
  },
  { immediate: true }
)

const totalVoters = computed(() => Object.keys(activePoll.value?.votes || {}).length)
const hasVoted = computed(() => Boolean(activePoll.value?.votes?.[state.currentUser.id]))

function selectPoll(id) {
  creating.value = false
  activePollId.value = id
}

function submitCreatePoll() {
  const validOpts = draftOptions.value.map((o) => o.trim()).filter(Boolean)
  if (!draftTitle.value.trim()) {
    showToast('请输入投票主题')
    return
  }
  if (validOpts.length < 2) {
    showToast('请至少填写 2 个有效选项')
    return
  }
  if (draftScope.value === 'selected' && draftTargetIds.value.length === 0) {
    showToast('请至少选择一位参与投票的同事')
    return
  }
  const created = createLanPoll({
    title: draftTitle.value,
    options: validOpts,
    multiple: draftMultiple.value,
    anonymous: draftAnonymous.value,
    targetIds: draftScope.value === 'selected' ? draftTargetIds.value : []
  })
  if (created) {
    draftTitle.value = ''
    draftOptions.value = ['', '']
    draftMultiple.value = false
    draftAnonymous.value = false
    draftScope.value = 'all'
    draftTargetIds.value = []
    peerSearch.value = ''
    creating.value = false
    activePollId.value = created.id
    showToast(
      created.targetIds?.length > 0
        ? `已发起投票并推送给指定的 ${created.targetIds.length} 位同事`
        : '已发起投票并同步给在线同事'
    )
  }
}

function isOptionChecked(optId) {
  return pendingOptionIds.value.includes(optId)
}

function toggleOption(optId) {
  if (!activePoll.value || activePoll.value.closed) return
  if (activePoll.value.multiple) {
    if (pendingOptionIds.value.includes(optId)) {
      pendingOptionIds.value = pendingOptionIds.value.filter((x) => x !== optId)
    } else {
      pendingOptionIds.value = [...pendingOptionIds.value, optId]
    }
  } else {
    pendingOptionIds.value = [optId]
  }
}

function submitVote() {
  if (!activePoll.value || pendingOptionIds.value.length === 0) return
  submitLanPollVote(activePoll.value.id, pendingOptionIds.value)
  showToast('投票已提交')
}

function onDeletePoll(id) {
  deleteLanPoll(id)
  if (activePollId.value === id) {
    activePollId.value = state.lanPolls[0]?.id || ''
    if (!activePollId.value) creating.value = true
  }
}

function getOptionVoters(optId) {
  const votes = activePoll.value?.votes || {}
  const list = []
  for (const v of Object.values(votes)) {
    if (Array.isArray(v?.optionIds) && v.optionIds.includes(optId)) {
      list.push(v.voterName || '同事')
    }
  }
  return list
}

function getOptionCount(optId) {
  return getOptionVoters(optId).length
}

function getOptionPercent(optId) {
  const votes = Object.values(activePoll.value?.votes || {})
  let totalSelections = 0
  for (const v of votes) {
    totalSelections += Array.isArray(v?.optionIds) ? v.optionIds.length : 0
  }
  if (totalSelections === 0) return 0
  return Math.round((getOptionCount(optId) / totalSelections) * 100)
}
</script>
