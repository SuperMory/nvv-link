<template>
  <div class="flex h-full w-full overflow-hidden bg-white select-text">
    <!-- Left Todo Checklist -->
    <section class="flex flex-1 flex-col border-r border-[#EBEEF5] min-w-0">
      <!-- Add Todo Bar -->
      <div class="p-4 border-b border-[#EBEEF5] bg-[#FAFBFC] space-y-2.5">
        <div class="flex items-center gap-2">
          <input
            v-model="newTodoText"
            type="text"
            maxlength="120"
            :placeholder="$t('输入今日待办事项，按回车快速添加...')"
            class="flex-1 rounded-[6px] border border-[#E5E6EB] bg-white px-3 py-1.5 text-[13px] text-[#1F2329] placeholder:text-[#BBBFC4] focus:border-[#2F7CF6] focus:outline-none"
            @keydown.enter.prevent="addTodo"
          />
          <button
            type="button"
            class="rounded-[6px] bg-[#2F7CF6] px-3.5 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition shrink-0"
            @click="addTodo"
          >
            {{ $t('添加') }}
          </button>
        </div>

        <div class="flex items-center justify-between text-[12px]">
          <div class="flex items-center gap-1">
            <button
              v-for="f in FILTERS"
              :key="f.id"
              type="button"
              class="rounded-[5px] px-2.5 py-1 font-medium transition"
              :class="filter === f.id ? 'bg-[#E8F3FF] text-[#1677FF]' : 'text-[#5C6B7F] hover:bg-[#EAEBEE]'"
              @click="filter = f.id"
            >
              {{ f.label }}
              <span class="ml-0.5 text-[11px] opacity-80">({{ getFilterCount(f.id) }})</span>
            </button>
          </div>

          <button
            v-if="completedTodos.length > 0"
            type="button"
            class="text-[11.5px] text-[#8F959E] hover:text-red-600 transition"
            @click="clearCompleted"
          >
            {{ $t('清理已完成') }}
          </button>
        </div>
      </div>

      <!-- Todo Items List -->
      <div class="flex-1 overflow-y-auto p-3 space-y-1.5">
        <div
          v-if="visibleTodos.length === 0"
          class="flex h-full flex-col items-center justify-center text-[#8F959E]"
        >
          <CheckSquare class="h-9 w-9 text-[#CBD5E1]" />
          <p class="mt-2 text-[12.5px]">{{ filter === 'done' ? '今天还没有勾选完成的事项' : '暂无待办事项，保持专注' }}</p>
        </div>

        <div
          v-for="item in visibleTodos"
          :key="item.id"
          class="group flex items-center justify-between gap-3 rounded-[8px] border px-3 py-2.5 transition"
          :class="item.done ? 'border-[#F2F3F5] bg-[#FAFBFC]' : 'border-[#EBEEF5] bg-white hover:border-[#BFD7FA]'"
        >
          <label class="flex flex-1 items-center gap-2.5 cursor-pointer min-w-0">
            <input
              type="checkbox"
              :checked="item.done"
              class="h-4 w-4 rounded border-[#D1D5DB] text-[#2F7CF6] cursor-pointer"
              @change="toggleTodo(item.id)"
            />
            <span
              class="text-[13px] break-words"
              :class="item.done ? 'line-through text-[#8F959E]' : 'text-[#1F2329]'"
            >
              {{ item.text }}
            </span>
          </label>

          <div class="flex items-center gap-2 shrink-0">
            <span v-if="item.done && item.completedAt" class="text-[11px] text-[#BBBFC4]">
              {{ formatHourMin(item.completedAt) }} 完成
            </span>
            <button
              type="button"
              class="hidden group-hover:flex h-6 w-6 items-center justify-center rounded text-[#8F959E] hover:bg-red-50 hover:text-red-600"
              :title="$t('删除')"
              @click="deleteTodo(item.id)"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>

    <!-- Right Daily Report Generator -->
    <aside class="flex w-[360px] shrink-0 flex-col bg-[#F7F8FA] p-4">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1.5">
          <FileText class="h-4 w-4 text-[#2F7CF6]" />
          <h3 class="text-[14px] font-semibold text-[#1F2329]">{{ $t('每日工作日报生成器') }}</h3>
        </div>
        <div class="flex items-center gap-1 rounded-[5px] bg-[#E8ECF2] p-0.5 text-[11px]">
          <button
            type="button"
            class="rounded px-2 py-0.5 font-medium transition"
            :class="reportFormat === 'markdown' ? 'bg-white text-[#1677FF]' : 'text-[#5C6B7F]'"
            @click="reportFormat = 'markdown'; generateReport()"
          >
            Markdown
          </button>
          <button
            type="button"
            class="rounded px-2 py-0.5 font-medium transition"
            :class="reportFormat === 'plain' ? 'bg-white text-[#1677FF]' : 'text-[#5C6B7F]'"
            @click="reportFormat = 'plain'; generateReport()"
          >
            {{ $t('纯文本') }}
          </button>
        </div>
      </div>

      <div class="mt-3 flex items-center justify-between text-[12px] text-[#5C6B7F]">
        <label class="flex items-center gap-1.5 cursor-pointer">
          <input
            v-model="includePendingAsPlan"
            type="checkbox"
            class="rounded border-[#D1D5DB] text-[#2F7CF6]"
            @change="generateReport"
          />
          <span>{{ $t('将未完成待办列入「明日计划」') }}</span>
        </label>
      </div>

      <button
        type="button"
        class="mt-3 flex w-full items-center justify-center gap-1.5 rounded-[6px] bg-[#2F7CF6] py-2 text-[12.5px] font-medium text-white hover:bg-[#246BE0] transition"
        @click="generateReport(true)"
      >
        <Sparkles class="h-3.5 w-3.5" />
        {{ $t('一键生成今日工作日报') }}
      </button>

      <textarea
        v-model="reportContent"
        spellcheck="false"
        :placeholder="$t('点击上方按钮，自动汇总今日勾选完成的待办事项...')"
        class="mt-3 flex-1 w-full resize-none rounded-[8px] border border-[#E5E6EB] bg-white p-3 font-mono text-[12px] leading-[1.6] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
      />

      <!-- Copy or Send to Colleague / Team Lead -->
      <div class="mt-3 space-y-2">
        <div class="flex items-center gap-2">
          <select
            v-model="selectedRecipientId"
            class="flex-1 rounded-[6px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12px] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
          >
            <option value="">{{ $t('选择发送对象（同事/组长/群聊）') }}</option>
            <option v-for="c in sendableContacts" :key="c.id" :value="`contact:${c.id}`">
              [同事] {{ getContactDisplayName(c) }}
            </option>
            <option v-for="g in groupSessions" :key="g.id" :value="`session:${g.id}`">
              [群聊] {{ g.name }}
            </option>
          </select>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="flex flex-1 items-center justify-center gap-1 rounded-[6px] border border-[#E5E6EB] bg-white py-1.5 text-[12px] font-medium text-[#4E5969] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
            @click="copyReport"
          >
            <Copy class="h-3.5 w-3.5" />
            {{ $t('复制日报') }}
          </button>
          <button
            type="button"
            class="flex flex-1 items-center justify-center gap-1 rounded-[6px] bg-emerald-600 py-1.5 text-[12px] font-medium text-white hover:bg-emerald-700 disabled:opacity-50 transition"
            :disabled="!selectedRecipientId || !reportContent.trim()"
            @click="sendReportToRecipient"
          >
            <Send class="h-3.5 w-3.5" />
            {{ $t('发送给TA') }}
          </button>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { CheckSquare, Trash2, FileText, Sparkles, Copy, Send } from 'lucide-vue-next'
import { useImStore } from '../stores/useImStore'

const STORAGE_KEY = 'nvv_todo_items_v1'
const FILTERS = [
  { id: 'pending', label: '今日待办' },
  { id: 'done', label: '已完成' },
  { id: 'all', label: '全部' }
]

const {
  state,
  getContactDisplayName,
  openOrCreateDm,
  selectSession,
  sendMessage,
  showToast
} = useImStore()

function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const todos = ref(loadTodos())
const newTodoText = ref('')
const filter = ref('pending')
const reportFormat = ref('markdown')
const includePendingAsPlan = ref(true)
const reportContent = ref('')
const selectedRecipientId = ref('')

function saveTodos() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos.value))
  } catch {
    // ignore
  }
}

const pendingTodos = computed(() => todos.value.filter((t) => !t.done))
const completedTodos = computed(() => todos.value.filter((t) => t.done))

const visibleTodos = computed(() => {
  if (filter.value === 'pending') return pendingTodos.value
  if (filter.value === 'done') return completedTodos.value
  return todos.value
})

const sendableContacts = computed(() =>
  state.contacts.filter((c) => c.id !== state.currentUser.id)
)

const groupSessions = computed(() =>
  state.sessions.filter((s) => s.type === 'group')
)

function getFilterCount(id) {
  if (id === 'pending') return pendingTodos.value.length
  if (id === 'done') return completedTodos.value.length
  return todos.value.length
}

function addTodo() {
  const text = newTodoText.value.trim()
  if (!text) return
  todos.value.unshift({
    id: `todo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    text,
    done: false,
    createdAt: Date.now(),
    completedAt: null
  })
  newTodoText.value = ''
  saveTodos()
}

function toggleTodo(id) {
  const item = todos.value.find((t) => t.id === id)
  if (!item) return
  item.done = !item.done
  item.completedAt = item.done ? Date.now() : null
  saveTodos()
}

function deleteTodo(id) {
  todos.value = todos.value.filter((t) => t.id !== id)
  saveTodos()
}

function clearCompleted() {
  todos.value = todos.value.filter((t) => !t.done)
  saveTodos()
}

function isToday(ts) {
  if (!ts) return false
  const d = new Date(ts)
  const now = new Date()
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

function generateReport(notify = false) {
  const now = new Date()
  const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const todayDone = completedTodos.value.filter((t) => !t.completedAt || isToday(t.completedAt))
  const doneList = todayDone.length > 0 ? todayDone : completedTodos.value

  if (reportFormat.value === 'markdown') {
    const lines = [`### 📅 工作日报（${dateStr}）`, '', '**今日完成**']
    if (doneList.length === 0) {
      lines.push('- 暂无已勾选完成的待办事项')
    } else {
      doneList.forEach((t, i) => lines.push(`${i + 1}. ${t.text}`))
    }
    if (includePendingAsPlan.value && pendingTodos.value.length > 0) {
      lines.push('', '**待跟进 / 明日计划**')
      pendingTodos.value.forEach((t, i) => lines.push(`${i + 1}. ${t.text}`))
    }
    reportContent.value = lines.join('\n')
  } else {
    const lines = [`【工作日报 ${dateStr}】`, '一、今日完成：']
    if (doneList.length === 0) {
      lines.push('  - 暂无已勾选完成的待办事项')
    } else {
      doneList.forEach((t, i) => lines.push(`  ${i + 1}. ${t.text}`))
    }
    if (includePendingAsPlan.value && pendingTodos.value.length > 0) {
      lines.push('', '二、待跟进 / 明日计划：')
      pendingTodos.value.forEach((t, i) => lines.push(`  ${i + 1}. ${t.text}`))
    }
    reportContent.value = lines.join('\n')
  }
  if (notify) showToast('已生成今日工作日报')
}

async function copyReport() {
  if (!reportContent.value.trim()) generateReport(false)
  if (!reportContent.value.trim()) return
  await navigator.clipboard?.writeText(reportContent.value).catch(() => {})
  showToast('日报已复制到剪贴板')
}

async function sendReportToRecipient() {
  if (!selectedRecipientId.value || !reportContent.value.trim()) return
  const [kind, targetId] = selectedRecipientId.value.split(':')
  let sessionId = ''
  if (kind === 'contact') {
    const contact = state.contacts.find((c) => c.id === targetId)
    if (!contact) return
    sessionId = openOrCreateDm(contact)
  } else if (kind === 'session') {
    sessionId = targetId
    selectSession(targetId)
    state.activeNav = 'messages'
  }
  if (sessionId) {
    await sendMessage({ msgType: 'text', content: reportContent.value, targetSessionId: sessionId })
    showToast('工作日报已发送')
  }
}

function formatHourMin(ts) {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Initialize preview on mount
generateReport(false)
</script>
