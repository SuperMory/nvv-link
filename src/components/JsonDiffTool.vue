<template>
  <div class="flex h-full w-full flex-col bg-white overflow-hidden select-text">
    <!-- Top Sub-toolbar -->
    <div class="flex h-[46px] shrink-0 items-center justify-between border-b border-[#EBEEF5] bg-[#F7F8FA] px-5">
      <div class="flex items-center gap-1 rounded-[7px] bg-[#E8ECF2] p-0.5">
        <button
          type="button"
          class="rounded-[5px] px-3 py-1 text-[12.5px] font-medium transition"
          :class="mode === 'format' ? 'bg-white text-[#1677FF] shadow-sm' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
          @click="mode = 'format'"
        >
          {{ $t('JSON 格式化 / 校验') }}
        </button>
        <button
          type="button"
          class="rounded-[5px] px-3 py-1 text-[12.5px] font-medium transition"
          :class="mode === 'diff' ? 'bg-white text-[#1677FF] shadow-sm' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
          @click="mode = 'diff'"
        >
          {{ $t('文本 / JSON 对比') }}
        </button>
      </div>

      <!-- Format Mode Actions -->
      <div v-if="mode === 'format'" class="flex items-center gap-2">
        <button
          type="button"
          class="rounded-[6px] bg-[#2F7CF6] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#246BE0] transition"
          @click="formatJson(2)"
        >
          {{ $t('格式化') }}
        </button>
        <button
          type="button"
          class="rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
          @click="minifyJson"
        >
          {{ $t('压缩') }}
        </button>
        <button
          type="button"
          class="rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
          @click="sortKeysJson"
        >
          {{ $t('Key 排序') }}
        </button>
        <button
          type="button"
          class="rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
          @click="copyFormatted"
        >
          {{ $t('复制结果') }}
        </button>
        <button
          type="button"
          class="rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#8F959E] hover:text-[#1F2329] transition"
          @click="jsonInput = ''; jsonError = ''"
        >
          {{ $t('清空') }}
        </button>
      </div>

      <!-- Diff Mode Actions -->
      <div v-else class="flex items-center gap-2">
        <button
          type="button"
          class="rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
          @click="formatBothJson"
        >
          {{ $t('格式化两侧 JSON') }}
        </button>
        <button
          type="button"
          class="rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
          @click="swapDiffSides"
        >
          {{ $t('左右互换') }}
        </button>
        <button
          type="button"
          class="rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1 text-[12px] text-[#8F959E] hover:text-[#1F2329] transition"
          @click="leftText = ''; rightText = ''"
        >
          {{ $t('清空') }}
        </button>
      </div>
    </div>

    <!-- Mode 1: JSON Formatter -->
    <div v-if="mode === 'format'" class="flex flex-1 flex-col p-4 overflow-hidden">
      <div
        v-if="jsonError"
        class="mb-2.5 flex items-center gap-2 rounded-[6px] border border-red-200 bg-red-50 px-3 py-1.5 text-[12px] text-red-700"
      >
        <span>JSON 语法错误：{{ jsonError }}</span>
      </div>
      <div
        v-else-if="jsonInput.trim()"
        class="mb-2.5 flex items-center gap-2 rounded-[6px] border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[12px] text-emerald-700"
      >
        <span>JSON 格式有效（{{ jsonStats }}）</span>
      </div>

      <textarea
        v-model="jsonInput"
        spellcheck="false"
        placeholder='在此粘贴 JSON 内容，例如 {"name": "nvv-link", "port": 3001}'
        class="flex-1 w-full resize-none rounded-[8px] border border-[#E5E6EB] bg-[#FAFBFC] p-3.5 font-mono text-[12.5px] leading-[1.6] text-[#1F2329] placeholder:text-[#BBBFC4] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
        @input="validateJson"
      />
    </div>

    <!-- Mode 2: Text / JSON Diff -->
    <div v-else class="flex flex-1 flex-col overflow-hidden">
      <!-- Side-by-side Inputs -->
      <div class="grid grid-cols-2 gap-3 p-4 pb-2 h-[44%] shrink-0">
        <div class="flex flex-col min-h-0">
          <div class="mb-1 flex items-center justify-between text-[11.5px] text-[#8F959E]">
            <span>{{ $t('左侧（原文）') }}</span>
            <span>{{ leftText.split(/\r?\n/).length }} 行</span>
          </div>
          <textarea
            v-model="leftText"
            spellcheck="false"
            :placeholder="$t('粘贴左侧文本或 JSON...')"
            class="flex-1 w-full resize-none rounded-[6px] border border-[#E5E6EB] bg-[#FAFBFC] p-2.5 font-mono text-[12px] leading-[1.55] text-[#1F2329] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
          />
        </div>
        <div class="flex flex-col min-h-0">
          <div class="mb-1 flex items-center justify-between text-[11.5px] text-[#8F959E]">
            <span>{{ $t('右侧（新文）') }}</span>
            <span>{{ rightText.split(/\r?\n/).length }} 行</span>
          </div>
          <textarea
            v-model="rightText"
            spellcheck="false"
            :placeholder="$t('粘贴右侧文本或 JSON...')"
            class="flex-1 w-full resize-none rounded-[6px] border border-[#E5E6EB] bg-[#FAFBFC] p-2.5 font-mono text-[12px] leading-[1.55] text-[#1F2329] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      <!-- Diff Result Header -->
      <div class="flex items-center justify-between border-y border-[#EBEEF5] bg-[#F7F8FA] px-4 py-1.5 text-[11.5px] text-[#5C6B7F]">
        <span>{{ $t('对比结果') }}</span>
        <div class="flex items-center gap-3">
          <span class="text-emerald-600">+{{ diffSummary.added }} 新增</span>
          <span class="text-red-600">-{{ diffSummary.removed }} 删除</span>
          <span>{{ diffSummary.same }} 相同</span>
        </div>
      </div>

      <!-- Diff Output Lines -->
      <div class="flex-1 overflow-y-auto bg-white font-mono text-[12px] leading-[1.6]">
        <div
          v-if="!leftText && !rightText"
          class="flex h-full items-center justify-center text-[12.5px] font-sans text-[#8F959E]"
        >
          {{ $t('在上方两侧输入内容即可实时逐行对比差异') }}
        </div>
        <div
          v-for="(row, idx) in diffRows"
          :key="idx"
          class="flex border-b border-[#F5F6F7] px-3 py-0.5"
          :class="
            row.type === 'add'
              ? 'bg-emerald-50/80 text-emerald-900'
              : row.type === 'del'
                ? 'bg-red-50/80 text-red-900'
                : 'text-[#4E5969]'
          "
        >
          <span class="w-8 shrink-0 text-right pr-2 text-[#BBBFC4] select-none">{{ row.leftNo ?? '' }}</span>
          <span class="w-8 shrink-0 text-right pr-2 text-[#BBBFC4] select-none">{{ row.rightNo ?? '' }}</span>
          <span class="w-5 shrink-0 text-center font-bold select-none">
            {{ row.type === 'add' ? '+' : row.type === 'del' ? '-' : ' ' }}
          </span>
          <span class="flex-1 whitespace-pre-wrap break-all">{{ row.text }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useImStore } from '../stores/useImStore'

const { showToast } = useImStore()

const mode = ref('format')
const jsonInput = ref('')
const jsonError = ref('')
const jsonStats = ref('')

const leftText = ref('')
const rightText = ref('')

function validateJson() {
  const raw = jsonInput.value.trim()
  if (!raw) {
    jsonError.value = ''
    jsonStats.value = ''
    return null
  }
  try {
    const parsed = JSON.parse(raw)
    jsonError.value = ''
    if (Array.isArray(parsed)) {
      jsonStats.value = `数组 · ${parsed.length} 项`
    } else if (parsed && typeof parsed === 'object') {
      jsonStats.value = `对象 · ${Object.keys(parsed).length} 个字段`
    } else {
      jsonStats.value = typeof parsed
    }
    return parsed
  } catch (err) {
    jsonError.value = err.message
    jsonStats.value = ''
    return null
  }
}

function formatJson(spaces = 2) {
  const parsed = validateJson()
  if (parsed === null && jsonInput.value.trim()) return
  if (!jsonInput.value.trim()) return
  jsonInput.value = JSON.stringify(parsed, null, spaces)
  validateJson()
}

function minifyJson() {
  const parsed = validateJson()
  if (parsed === null && jsonInput.value.trim()) return
  if (!jsonInput.value.trim()) return
  jsonInput.value = JSON.stringify(parsed)
  validateJson()
}

function sortObjectDeep(val) {
  if (Array.isArray(val)) return val.map(sortObjectDeep)
  if (val && typeof val === 'object') {
    const out = {}
    for (const k of Object.keys(val).sort()) {
      out[k] = sortObjectDeep(val[k])
    }
    return out
  }
  return val
}

function sortKeysJson() {
  const parsed = validateJson()
  if (parsed === null && jsonInput.value.trim()) return
  if (!jsonInput.value.trim()) return
  jsonInput.value = JSON.stringify(sortObjectDeep(parsed), null, 2)
  validateJson()
}

async function copyFormatted() {
  if (!jsonInput.value.trim()) return
  await navigator.clipboard?.writeText(jsonInput.value).catch(() => {})
  showToast('已复制到剪贴板')
}

function formatBothJson() {
  try {
    if (leftText.value.trim()) leftText.value = JSON.stringify(JSON.parse(leftText.value), null, 2)
    if (rightText.value.trim()) rightText.value = JSON.stringify(JSON.parse(rightText.value), null, 2)
    showToast('已格式化两侧 JSON')
  } catch (err) {
    showToast(`JSON 解析失败：${err.message}`)
  }
}

function swapDiffSides() {
  const tmp = leftText.value
  leftText.value = rightText.value
  rightText.value = tmp
}

// Lightweight LCS line-by-line diff
const diffRows = computed(() => {
  if (!leftText.value && !rightText.value) return []
  const a = leftText.value.split(/\r?\n/)
  const b = rightText.value.split(/\r?\n/)
  const m = a.length
  const n = b.length
  // Cap DP table size to avoid UI lag on huge files
  if (m * n > 250000) {
    const maxLen = Math.max(m, n)
    const rows = []
    for (let i = 0; i < maxLen; i += 1) {
      if (i < m && i < n && a[i] === b[i]) {
        rows.push({ type: 'same', leftNo: i + 1, rightNo: i + 1, text: a[i] })
      } else {
        if (i < m) rows.push({ type: 'del', leftNo: i + 1, rightNo: null, text: a[i] })
        if (i < n) rows.push({ type: 'add', leftNo: null, rightNo: i + 1, text: b[i] })
      }
    }
    return rows
  }

  const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1))
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }

  const rows = []
  let i = 0
  let j = 0
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      rows.push({ type: 'same', leftNo: i + 1, rightNo: j + 1, text: a[i] })
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rows.push({ type: 'del', leftNo: i + 1, rightNo: null, text: a[i] })
      i += 1
    } else {
      rows.push({ type: 'add', leftNo: null, rightNo: j + 1, text: b[j] })
      j += 1
    }
  }
  while (i < m) {
    rows.push({ type: 'del', leftNo: i + 1, rightNo: null, text: a[i] })
    i += 1
  }
  while (j < n) {
    rows.push({ type: 'add', leftNo: null, rightNo: j + 1, text: b[j] })
    j += 1
  }
  return rows
})

const diffSummary = computed(() => {
  let added = 0
  let removed = 0
  let same = 0
  for (const r of diffRows.value) {
    if (r.type === 'add') added += 1
    else if (r.type === 'del') removed += 1
    else same += 1
  }
  return { added, removed, same }
})
</script>
