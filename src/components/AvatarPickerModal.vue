<template>
  <div
    v-if="modelValue"
    class="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4 select-none"
    @click.self="close"
  >
    <div class="w-[560px] max-w-[94vw] rounded-[10px] border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden flex flex-col">
      <!-- Header -->
      <div class="flex h-[46px] shrink-0 items-center justify-between border-b border-[#E5E6EB] px-4">
        <div class="flex items-center gap-2">
          <span class="text-[14px] font-semibold text-[#1F2329]">{{ $t('选择头像') }}</span>
          <span class="rounded bg-[#EEF5FF] px-1.5 py-0.5 text-[11px] font-medium text-[#2F7CF6]">
            {{ currentLocale === 'en-US' ? `${AVATAR_PRESETS.length} presets` : `共 ${AVATAR_PRESETS.length} 款` }}
          </span>
        </div>
        <button
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="close"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Search & Category Filter -->
      <div class="border-b border-[#F0F1F5] bg-[#F9FAFB] px-4 py-2.5 space-y-2">
        <div class="flex items-center rounded-[5px] border border-[#DCE1E8] bg-white px-2.5 py-1.5">
          <Search class="mr-2 h-3.5 w-3.5 shrink-0 text-[#8F959E]" />
          <input
            v-model="query"
            type="text"
            :placeholder="$t('搜索头像名称或风格（如：橘猫、赛博、富士山）...')"
            class="w-full bg-transparent text-[12.5px] text-[#1F2329] placeholder-[#BBBFC4] focus:outline-none"
          />
          <button
            v-if="query"
            type="button"
            class="ml-1 text-[#8F959E] hover:text-[#1F2329]"
            @click="query = ''"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5">
          <button
            v-for="cat in AVATAR_CATEGORIES"
            :key="cat.id"
            type="button"
            class="rounded-full px-2.5 py-0.5 text-[11.5px] transition"
            :class="
              activeCategory === cat.id
                ? 'bg-[#2F7CF6] font-medium text-white'
                : 'bg-white border border-[#E5E6EB] text-[#5C6B7F] hover:bg-[#EEF5FF] hover:text-[#2F7CF6]'
            "
            @click="activeCategory = cat.id"
          >
            {{ $t(cat.label) }}
            <span class="opacity-75 text-[10.5px]">({{ getCategoryCount(cat.id) }})</span>
          </button>
        </div>
      </div>

      <!-- Avatar Grid -->
      <div class="h-[300px] overflow-y-auto p-4">
        <div v-if="filteredAvatars.length === 0" class="flex h-full items-center justify-center text-[13px] text-[#8F959E]">
          {{ $t('没有匹配的头像') }}
        </div>
        <div v-else class="grid grid-cols-8 gap-2.5">
          <button
            v-for="preset in filteredAvatars"
            :key="preset.id"
            type="button"
            class="group relative aspect-square rounded-[8px] overflow-hidden border-2 transition hover:scale-105"
            :class="
              draftAvatar === preset.id
                ? 'border-[#2F7CF6] ring-2 ring-[#2F7CF6]/30 shadow-sm'
                : 'border-transparent hover:border-[#BFDBFE]'
            "
            :title="preset.name"
            @click="draftAvatar = preset.id"
            @dblclick="confirmWith(preset.id)"
          >
            <img
              :src="preset.url"
              :alt="preset.name"
              class="h-full w-full object-cover"
              draggable="false"
            />
            <span
              v-if="draftAvatar === preset.id"
              class="absolute bottom-0.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#2F7CF6] text-white shadow"
            >
              <Check class="h-2.5 w-2.5" :stroke-width="3" />
            </span>
          </button>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex shrink-0 items-center justify-between border-t border-[#E5E6EB] bg-[#F9FAFB] px-4 py-2.5">
        <div class="flex items-center gap-2.5 min-w-0">
          <Avatar
            :name="fallbackName || '我'"
            :color="fallbackColor"
            :avatar="draftAvatar"
            :size="32"
          />
          <div class="min-w-0">
            <div class="truncate text-[12.5px] font-medium text-[#1F2329]">
              {{ $t(selectedLabel) }}
            </div>
            <div class="text-[11px] text-[#8F959E]">{{ $t('双击头像可直接应用') }}</div>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <button
            v-if="draftAvatar"
            type="button"
            class="rounded-[4px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
            @click="confirmWith('')"
          >
            {{ $t('恢复默认') }}
          </button>
          <button
            type="button"
            class="rounded-[4px] border border-[#DCE1E8] bg-white px-3 py-1.5 text-[12.5px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
            @click="close"
          >
            {{ $t('取消') }}
          </button>
          <button
            type="button"
            class="rounded-[4px] bg-[#2F7CF6] px-4 py-1.5 text-[12.5px] font-medium text-white hover:bg-[#246BE0]"
            @click="confirmWith(draftAvatar)"
          >
            {{ $t('确定') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { X, Search, Check } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { AVATAR_PRESETS, AVATAR_CATEGORIES } from '../utils/avatarPresets'
import { currentLocale } from '../utils/i18n'

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  selected: { type: String, default: '' },
  fallbackName: { type: String, default: '我' },
  fallbackColor: { type: String, default: '#2F7CF6' }
})

const emit = defineEmits(['update:modelValue', 'select'])

const query = ref('')
const activeCategory = ref('all')
const draftAvatar = ref(props.selected || '')

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      draftAvatar.value = props.selected || ''
      query.value = ''
      activeCategory.value = 'all'
    }
  }
)

function getCategoryCount(catId) {
  if (catId === 'all') return AVATAR_PRESETS.length
  return AVATAR_PRESETS.filter((p) => p.category === catId).length
}

const filteredAvatars = computed(() => {
  const q = query.value.trim().toLowerCase()
  return AVATAR_PRESETS.filter((p) => {
    if (activeCategory.value !== 'all' && p.category !== activeCategory.value) return false
    if (q && !p.name.toLowerCase().includes(q)) return false
    return true
  })
})

const selectedLabel = computed(() => {
  if (!draftAvatar.value) return '默认首字母头像'
  const found = AVATAR_PRESETS.find((p) => p.id === draftAvatar.value)
  return found ? found.name : '自定义头像'
})

function close() {
  emit('update:modelValue', false)
}

function confirmWith(val) {
  emit('select', val)
  emit('update:modelValue', false)
}
</script>
