<template>
  <div class="flex h-full w-full flex-col bg-white overflow-hidden select-text">
    <!-- Top Sub-toolbar -->
    <div class="flex h-[46px] shrink-0 items-center justify-between border-b border-[#EBEEF5] bg-[#F7F8FA] px-5">
      <div class="flex items-center gap-1 rounded-[7px] bg-[#E8ECF2] p-0.5">
        <button
          type="button"
          class="rounded-[5px] px-3 py-1 text-[12.5px] font-medium transition"
          :class="tab === 'codec' ? 'bg-white text-[#1677FF] shadow-sm' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
          @click="tab = 'codec'"
        >
          {{ $t('常用编解码') }}
        </button>
        <button
          type="button"
          class="rounded-[5px] px-3 py-1 text-[12.5px] font-medium transition"
          :class="tab === 'hash' ? 'bg-white text-[#1677FF] shadow-sm' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
          @click="tab = 'hash'"
        >
          {{ $t('文件 / 文本校验') }}
        </button>
      </div>
    </div>

    <!-- Tab 1: Codec -->
    <div v-if="tab === 'codec'" class="flex flex-1 flex-col gap-3 p-5 overflow-y-auto">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-[260px]">
        <div class="flex flex-col min-h-0">
          <div class="mb-1.5 flex items-center justify-between text-[12px] text-[#5C6B7F]">
            <span>{{ $t('输入内容') }}</span>
            <button
              type="button"
              class="text-[#8F959E] hover:text-[#1F2329]"
              @click="codecInput = ''; codecOutput = ''; codecError = ''"
            >
              {{ $t('清空') }}
            </button>
          </div>
          <textarea
            v-model="codecInput"
            spellcheck="false"
            :placeholder="$t('输入待编码或解码的文本、URL、Unicode 或时间戳...')"
            class="flex-1 w-full resize-none rounded-[8px] border border-[#E5E6EB] bg-[#FAFBFC] p-3 font-mono text-[12.5px] leading-[1.6] text-[#1F2329] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
          />
        </div>

        <div class="flex flex-col min-h-0">
          <div class="mb-1.5 flex items-center justify-between text-[12px] text-[#5C6B7F]">
            <span>{{ $t('转换结果') }}</span>
            <button
              type="button"
              class="text-[#2F7CF6] hover:underline"
              @click="copyText(codecOutput)"
            >
              {{ $t('复制结果') }}
            </button>
          </div>
          <textarea
            :value="codecOutput"
            readonly
            spellcheck="false"
            :placeholder="$t('转换结果将显示在这里...')"
            class="flex-1 w-full resize-none rounded-[8px] border border-[#E5E6EB] bg-[#F7F8FA] p-3 font-mono text-[12.5px] leading-[1.6] text-[#1F2329] focus:outline-none"
          />
        </div>
      </div>

      <div v-if="codecError" class="rounded-[6px] border border-red-200 bg-red-50 px-3 py-1.5 text-[12px] text-red-700">
        {{ codecError }}
      </div>

      <div class="flex flex-wrap items-center gap-2 pt-1">
        <button type="button" class="codec-btn-primary" @click="runCodec('b64enc')">{{ $t('Base64 编码') }}</button>
        <button type="button" class="codec-btn" @click="runCodec('b64dec')">{{ $t('Base64 解码') }}</button>
        <button type="button" class="codec-btn-primary" @click="runCodec('urlenc')">{{ $t('URL 编码') }}</button>
        <button type="button" class="codec-btn" @click="runCodec('urldec')">{{ $t('URL 解码') }}</button>
        <button type="button" class="codec-btn" @click="runCodec('unienc')">{{ $t('文本 → Unicode') }}</button>
        <button type="button" class="codec-btn" @click="runCodec('unidec')">{{ $t('Unicode → 文本') }}</button>
        <button type="button" class="codec-btn" @click="runCodec('ts2date')">{{ $t('时间戳 → 日期') }}</button>
        <button type="button" class="codec-btn" @click="runCodec('nowts')">{{ $t('当前时间戳') }}</button>
      </div>
    </div>

    <!-- Tab 2: File & Text Hash -->
    <div v-else class="flex flex-1 flex-col gap-4 p-5 overflow-y-auto">
      <!-- File Drop Zone -->
      <div
        class="flex flex-col items-center justify-center rounded-[10px] border-2 border-dashed px-4 py-6 transition cursor-pointer"
        :class="isDraggingFile ? 'border-[#2F7CF6] bg-[#E8F3FF]/50' : 'border-[#DCE1E8] bg-[#FAFBFC] hover:border-[#2F7CF6]'"
        @click="fileInputRef?.click()"
        @dragover.prevent="isDraggingFile = true"
        @dragleave.prevent="isDraggingFile = false"
        @drop.prevent="onDropFile"
      >
        <input ref="fileInputRef" type="file" class="hidden" @change="onSelectFile" />
        <FileCheck2 class="h-7 w-7 text-[#2F7CF6]" />
        <p class="mt-2 text-[13px] font-medium text-[#1F2329]">
          {{ fileInfo ? `${fileInfo.name}（${formatSize(fileInfo.size)}）` : '点击选择或拖拽本地文件到此计算校验值' }}
        </p>
        <p class="mt-0.5 text-[11.5px] text-[#8F959E]">
          {{ $t('纯本地计算 MD5 / SHA-1 / SHA-256 / SHA-512，不上传任何数据') }}
        </p>
      </div>

      <!-- Or Text Hash -->
      <div class="flex items-center gap-2">
        <input
          v-model="hashTextInput"
          type="text"
          :placeholder="$t('或输入文本内容计算哈希值...')"
          class="flex-1 rounded-[6px] border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12.5px] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
        />
        <button
          type="button"
          class="rounded-[6px] bg-[#2F7CF6] px-3 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition"
          @click="computeTextHashes"
        >
          {{ $t('计算文本哈希') }}
        </button>
      </div>

      <!-- Hash Results -->
      <div class="rounded-[8px] border border-[#EBEEF5] bg-[#FAFBFC] divide-y divide-[#EBEEF5]">
        <div
          v-for="item in hashRows"
          :key="item.label"
          class="flex items-center justify-between gap-3 px-4 py-2.5 text-[12.5px]"
        >
          <span class="w-20 shrink-0 font-semibold text-[#5C6B7F]">{{ item.label }}</span>
          <span class="flex-1 font-mono text-[12px] text-[#1F2329] break-all">
            {{ computingHash ? '计算中...' : (item.value || '-') }}
          </span>
          <button
            v-if="item.value"
            type="button"
            class="shrink-0 rounded border border-[#E5E6EB] bg-white px-2 py-0.5 text-[11.5px] text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6]"
            @click="copyText(item.value)"
          >
            {{ $t('复制') }}
          </button>
        </div>
      </div>

      <!-- Expected Hash Compare -->
      <div class="flex items-center gap-2.5">
        <input
          v-model="expectedHash"
          type="text"
          :placeholder="$t('粘贴官方/期望的 MD5 或 SHA 值自动比对...')"
          class="flex-1 rounded-[6px] border border-[#E5E6EB] bg-white px-3 py-1.5 font-mono text-[12px] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
        />
        <span
          v-if="expectedHash.trim() && hasAnyHash"
          class="shrink-0 rounded-[6px] px-2.5 py-1 text-[12px] font-medium"
          :class="expectedMatch ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'"
        >
          {{ expectedMatch ? `✅ 与 ${expectedMatch} 一致` : '❌ 校验不一致' }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { FileCheck2 } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const { showToast } = useImStore()

const tab = ref('codec')
const codecInput = ref('')
const codecOutput = ref('')
const codecError = ref('')

function runCodec(op) {
  codecError.value = ''
  const val = codecInput.value
  try {
    if (op === 'b64enc') {
      const bytes = new TextEncoder().encode(val)
      let bin = ''
      for (const b of bytes) bin += String.fromCharCode(b)
      codecOutput.value = btoa(bin)
    } else if (op === 'b64dec') {
      const bin = atob(val.trim())
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
      codecOutput.value = new TextDecoder().decode(bytes)
    } else if (op === 'urlenc') {
      codecOutput.value = encodeURIComponent(val)
    } else if (op === 'urldec') {
      codecOutput.value = decodeURIComponent(val)
    } else if (op === 'unienc') {
      codecOutput.value = Array.from(val)
        .map((ch) => {
          const code = ch.codePointAt(0)
          return code > 127 ? `\\u${code.toString(16).padStart(4, '0')}` : ch
        })
        .join('')
    } else if (op === 'unidec') {
      codecOutput.value = val.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16))
      )
    } else if (op === 'ts2date') {
      const num = Number(val.trim())
      if (!Number.isFinite(num)) throw new Error('请输入有效的数字时间戳')
      const ms = val.trim().length <= 10 ? num * 1000 : num
      const d = new Date(ms)
      if (Number.isNaN(d.getTime())) throw new Error('无效的时间戳')
      codecOutput.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`
    } else if (op === 'nowts') {
      const now = Date.now()
      codecOutput.value = `秒级: ${Math.floor(now / 1000)}\n毫秒级: ${now}`
    }
  } catch (err) {
    codecError.value = `转换失败：${err.message}`
  }
}

async function copyText(text) {
  if (!text) return
  await navigator.clipboard?.writeText(text).catch(() => {})
  showToast('已复制到剪贴板')
}

// File / Text Hash
const fileInputRef = ref(null)
const isDraggingFile = ref(false)
const fileInfo = ref(null)
const hashTextInput = ref('')
const computingHash = ref(false)
const expectedHash = ref('')
const hashes = ref({ md5: '', sha1: '', sha256: '', sha512: '' })

const hashRows = computed(() => [
  { label: 'MD5', value: hashes.value.md5 },
  { label: 'SHA-1', value: hashes.value.sha1 },
  { label: 'SHA-256', value: hashes.value.sha256 },
  { label: 'SHA-512', value: hashes.value.sha512 }
])

const hasAnyHash = computed(() => Boolean(hashes.value.md5 || hashes.value.sha256))

const expectedMatch = computed(() => {
  const target = expectedHash.value.trim().toLowerCase()
  if (!target) return ''
  for (const r of hashRows.value) {
    if (r.value && r.value.toLowerCase() === target) return r.label
  }
  return ''
})

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

// Compact pure-JS MD5 for Uint8Array
function md5Hex(bytes) {
  const S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
  ]
  const K = new Uint32Array(64)
  for (let i = 0; i < 64; i += 1) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000) >>> 0

  const len = bytes.length
  const padLen = ((len + 8) >> 6) * 64 + 64
  const padded = new Uint8Array(padLen)
  padded.set(bytes)
  padded[len] = 0x80
  const bitLen = len * 8
  const dv = new DataView(padded.buffer)
  dv.setUint32(padLen - 8, bitLen >>> 0, true)
  dv.setUint32(padLen - 4, Math.floor(bitLen / 0x100000000) >>> 0, true)

  let a0 = 0x67452301
  let b0 = 0xefcdab89
  let c0 = 0x98badcfe
  let d0 = 0x10325476

  for (let offset = 0; offset < padLen; offset += 64) {
    let A = a0, B = b0, C = c0, D = d0
    for (let i = 0; i < 64; i += 1) {
      let F, g
      if (i < 16) { F = (B & C) | (~B & D); g = i }
      else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16 }
      else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16 }
      else { F = C ^ (B | ~D); g = (7 * i) % 16 }
      const M = dv.getUint32(offset + g * 4, true)
      const sum = (A + F + K[i] + M) >>> 0
      A = D
      D = C
      C = B
      B = (B + ((sum << S[i]) | (sum >>> (32 - S[i])))) >>> 0
    }
    a0 = (a0 + A) >>> 0
    b0 = (b0 + B) >>> 0
    c0 = (c0 + C) >>> 0
    d0 = (d0 + D) >>> 0
  }

  const out = new Uint8Array(16)
  const outDv = new DataView(out.buffer)
  outDv.setUint32(0, a0, true)
  outDv.setUint32(4, b0, true)
  outDv.setUint32(8, c0, true)
  outDv.setUint32(12, d0, true)
  return toHex(out.buffer)
}

async function computeBufferHashes(arrayBuffer) {
  computingHash.value = true
  try {
    const u8 = new Uint8Array(arrayBuffer)
    const [sha1Buf, sha256Buf, sha512Buf] = await Promise.all([
      crypto.subtle.digest('SHA-1', arrayBuffer),
      crypto.subtle.digest('SHA-256', arrayBuffer),
      crypto.subtle.digest('SHA-512', arrayBuffer)
    ])
    hashes.value = {
      md5: md5Hex(u8),
      sha1: toHex(sha1Buf),
      sha256: toHex(sha256Buf),
      sha512: toHex(sha512Buf)
    }
  } finally {
    computingHash.value = false
  }
}

async function onSelectFile(e) {
  const file = e.target.files?.[0]
  if (!file) return
  fileInfo.value = { name: file.name, size: file.size }
  const buf = await file.arrayBuffer()
  await computeBufferHashes(buf)
}

async function onDropFile(e) {
  isDraggingFile.value = false
  const file = e.dataTransfer?.files?.[0]
  if (!file) return
  fileInfo.value = { name: file.name, size: file.size }
  const buf = await file.arrayBuffer()
  await computeBufferHashes(buf)
}

async function computeTextHashes() {
  fileInfo.value = null
  const bytes = new TextEncoder().encode(hashTextInput.value)
  await computeBufferHashes(bytes.buffer)
}
</script>

<style scoped>
.codec-btn {
  @apply rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12px] text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition;
}
.codec-btn-primary {
  @apply rounded-[6px] bg-[#2F7CF6] px-2.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#246BE0] transition;
}
</style>
