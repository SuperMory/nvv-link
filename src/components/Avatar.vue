<template>
  <div
    class="nvv-avatar-root relative shrink-0 overflow-hidden select-none"
    :style="{ width: `${size}px`, height: `${size}px`, borderRadius: '4px' }"
  >
    <!-- 3x3 Group Collage Avatar -->
    <div
      v-if="isGroup"
      class="grid h-full w-full grid-cols-3 grid-rows-3 gap-[1.5px] bg-[#E2E5E9] p-[1.5px]"
    >
      <div
        v-for="(member, idx) in gridMembers"
        :key="member.id + '-' + idx"
        class="flex items-center justify-center text-white font-medium leading-none overflow-hidden"
        :style="{
          backgroundColor: member.avatarColor || getAvatarColor(member.name || member.id),
          fontSize: `${Math.max(7, Math.floor(size / 5.2))}px`,
          borderRadius: '1.5px'
        }"
      >
        <img
          v-if="resolveAvatarUrl(member.avatar)"
          :src="resolveAvatarUrl(member.avatar)"
          :alt="member.name"
          class="h-full w-full object-cover"
          draggable="false"
        />
        <template v-else>{{ getShortName(member.name).slice(0, 1) }}</template>
      </div>
    </div>

    <!-- Single User Avatar -->
    <img
      v-else-if="resolvedAvatar"
      :src="resolvedAvatar"
      :alt="name"
      class="h-full w-full object-cover"
      draggable="false"
    />
    <div
      v-else
      class="flex h-full w-full items-center justify-center text-white font-semibold tracking-tight"
      :style="{
        backgroundColor: color || getAvatarColor(name || 'user'),
        fontSize: `${Math.max(11, Math.floor(size * 0.36))}px`
      }"
    >
      {{ getShortName(name) }}
    </div>
    <span class="nvv-avatar-frame pointer-events-none absolute inset-0 rounded-[4px]" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { getAvatarColor, getShortName } from '../utils/avatar'
import { resolveAvatarUrl } from '../utils/avatarPresets'

const props = defineProps({
  name: { type: String, default: '' },
  color: { type: String, default: '' },
  avatar: { type: String, default: '' },
  size: { type: Number, default: 40 },
  isGroup: { type: Boolean, default: false },
  members: { type: Array, default: () => [] }
})

const resolvedAvatar = computed(() => resolveAvatarUrl(props.avatar))

const gridMembers = computed(() => {
  const list = props.members.slice(0, 9)
  return list
})
</script>
