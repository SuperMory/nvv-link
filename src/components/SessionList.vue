<template>
  <section
    class="relative flex h-full shrink-0 flex-col border-r border-[#E5E6EB] bg-[#F5F6F7] select-none"
    :style="{ width: `${sessionListWidth}px` }"
    @click="closeSessionMenu"
  >
    <!-- Right-edge Resize Handle -->
    <div
      class="absolute right-0 top-0 bottom-0 z-20 w-1 cursor-ew-resize hover:bg-[#2F7CF6]/40 transition-colors"
      :class="isResizingSessionList ? 'bg-[#2F7CF6]/50' : ''"
      :title="$t('拖动调整列表宽度')"
      @mousedown="startResizeSessionList"
    />
    <!-- Top Search Bar -->
    <div class="flex h-[56px] shrink-0 items-center gap-2 px-3 pt-1 app-drag">
      <div
        class="flex flex-1 items-center gap-1.5 rounded-[4px] bg-[#EAEBEE] px-2.5 h-[28px] app-no-drag focus-within:bg-white focus-within:ring-1 focus-within:ring-[#2F7CF6]"
      >
        <Search class="h-3.5 w-3.5 shrink-0 text-[#8F959E]" />
        <input
          ref="searchInputRef"
          v-model="state.searchQuery"
          type="text"
          :placeholder="t('search.placeholder')"
          class="w-full min-w-0 bg-transparent text-[12px] text-[#1F2329] placeholder-[#8F959E] focus:outline-none"
        />
        <button
          v-if="state.searchQuery"
          type="button"
          class="text-[#8F959E] hover:text-[#1F2329]"
          @click="state.searchQuery = ''"
        >
          <X class="h-3.5 w-3.5" />
        </button>
      </div>

      <button
        type="button"
        class="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-[4px] bg-[#EAEBEE] text-[#5C6B7F] hover:bg-[#DFE1E5] hover:text-[#1F2329] transition app-no-drag"
        :title="t('session.createChat')"
        @click="openCreateChat"
      >
        <Plus class="h-4 w-4" />
      </button>
    </div>

    <!-- Unified Aggregated Search Results -->
    <div v-if="trimmedSearchQuery" class="flex-1 overflow-y-auto">
      <div
        v-if="searchContacts.length === 0 && searchGroups.length === 0 && searchMessages.length === 0"
        class="px-4 py-10 text-center text-[12px] text-[#8F959E]"
      >
        未找到与“{{ trimmedSearchQuery }}”相关的联系人、群聊或消息
      </div>

      <!-- Contacts -->
      <template v-if="searchContacts.length > 0">
        <div class="px-3 pt-2.5 pb-1 text-[11px] font-medium text-[#8F959E]">
          {{ $t('联系人') }} ({{ searchContacts.length }})
        </div>
        <div
          v-for="contact in searchContacts"
          :key="'sc-' + contact.id"
          class="flex h-[54px] cursor-pointer items-center gap-2.5 px-3 hover:bg-[#EAEBEE] transition-colors"
          @click="openSearchContact(contact)"
          @dblclick="openContactPopout(contact)"
          @contextmenu.prevent.stop="openContactMenu($event, contact)"
        >
          <div class="relative shrink-0">
            <Avatar :name="contact.name" :color="contact.avatarColor" :avatar="contact.avatar" :size="34" />
            <span
              class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F5F6F7]"
              :class="contact.online ? 'bg-emerald-500' : 'bg-slate-300'"
            />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <span class="truncate text-[13px] font-medium text-[#1F2329]">
                {{ getContactDisplayName(contact) }}
                <span v-if="state.contactRemarks?.[contact.id]" class="text-[11px] font-normal text-[#8F959E]">
                  ({{ contact.name }})
                </span>
              </span>
              <span class="shrink-0 text-[10.5px]" :class="contact.online ? 'text-emerald-600' : 'text-[#8F959E]'">
                {{ contact.online ? $t('在线') : $t('离线') }}
              </span>
            </div>
            <div class="truncate text-[11px] text-[#8F959E]">
              {{ contact.dept || '内网部门' }}{{ contact.ip ? ` · ${contact.ip}` : '' }}
            </div>
          </div>
        </div>
      </template>

      <!-- Groups -->
      <template v-if="searchGroups.length > 0">
        <div class="px-3 pt-2.5 pb-1 text-[11px] font-medium text-[#8F959E]">
          {{ $t('群聊') }} ({{ searchGroups.length }})
        </div>
        <div
          v-for="session in searchGroups"
          :key="'sg-' + session.id"
          class="flex h-[54px] cursor-pointer items-center gap-2.5 px-3 hover:bg-[#EAEBEE] transition-colors"
          @click="openSearchSession(session.id)"
          @dblclick="popoutSearchSession(session.id)"
        >
          <Avatar
            :name="getSessionTitle(session)"
            :is-group="true"
            :members="getGroupMembers(session)"
            :size="34"
          />
          <div class="min-w-0 flex-1">
            <div class="truncate text-[13px] font-medium text-[#1F2329]">{{ getSessionTitle(session) }}</div>
            <div class="truncate text-[11px] text-[#8F959E]">
              {{ (session.memberIds || []).length }} 名成员
            </div>
          </div>
        </div>
      </template>

      <!-- Chat Messages -->
      <template v-if="searchMessages.length > 0">
        <div class="px-3 pt-2.5 pb-1 text-[11px] font-medium text-[#8F959E]">
          {{ $t('聊天记录') }} ({{ searchMessages.length }})
        </div>
        <div
          v-for="item in searchMessages"
          :key="'sm-' + item.msg.id"
          class="flex cursor-pointer items-start gap-2.5 px-3 py-2 hover:bg-[#EAEBEE] transition-colors"
          @click="openSearchSession(item.session.id)"
        >
          <Avatar
            :name="getSessionTitle(item.session)"
            :color="getPeerForDm(item.session)?.avatarColor"
            :is-group="item.session.type === 'group'"
            :members="getGroupMembers(item.session)"
            :size="32"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1">
              <span class="truncate text-[12.5px] font-medium text-[#1F2329]">
                {{ getSessionTitle(item.session) }}
              </span>
              <span class="shrink-0 text-[10.5px] text-[#BBBFC4]">
                {{ formatSessionTime(item.msg.timestamp) }}
              </span>
            </div>
            <div class="mt-0.5 truncate text-[11.5px] text-[#646A73]">
              <span class="text-[#8F959E]">{{ item.senderName }}：</span>{{ item.snippet }}
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Messages Session List -->
    <div v-else-if="state.activeNav === 'messages'" class="flex-1 overflow-y-auto">
      <div
        v-if="!state.initialized"
        class="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center text-[12px] text-[#8F959E]"
      >
        <span
          v-if="!state.initTimedOut"
          class="h-5 w-5 animate-spin rounded-full border-2 border-[#2F7CF6] border-t-transparent"
        />
        <div class="w-full max-w-[190px] space-y-1.5">
          <div class="flex items-center justify-between text-[11.5px] text-[#5C6B7F]">
            <span class="truncate">{{ state.initStage || '正在初始化...' }}</span>
            <span class="font-mono shrink-0 ml-1">{{ state.initProgress || 0 }}%</span>
          </div>
          <div class="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E6EB]">
            <div
              class="h-full rounded-full transition-all duration-300"
              :class="state.initTimedOut ? 'bg-amber-500' : 'bg-[#2F7CF6]'"
              :style="{ width: `${Math.max(5, Math.min(100, state.initProgress || 0))}%` }"
            />
          </div>
        </div>
        <div v-if="state.initTimedOut || state.initError" class="space-y-2 pt-1">
          <div class="text-[11.5px] text-amber-700">{{ state.initError || '恢复超时' }}</div>
          <div class="flex items-center justify-center gap-2">
            <button
              type="button"
              class="rounded bg-[#2F7CF6] px-2.5 py-1 text-[11.5px] text-white hover:bg-[#246BE0]"
              @click="retryInitStore"
            >
              {{ $t('重试恢复') }}
            </button>
            <button
              type="button"
              class="rounded border border-[#E5E6EB] bg-white px-2.5 py-1 text-[11.5px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
              @click="skipInitAndEnter"
            >
              {{ $t('跳过直接进入') }}
            </button>
          </div>
        </div>
      </div>

      <div
        v-else-if="sortedSessions.length === 0"
        class="px-4 py-10 text-center text-[12px] text-[#8F959E]"
      >
        {{ state.searchQuery ? $t('暂无聊天会话') : $t('暂无聊天会话') }}
      </div>

      <div
        v-for="session in sortedSessions"
        :key="session.id"
        class="group relative flex h-[64px] cursor-pointer items-center gap-2.5 px-3 transition-colors"
        :class="
          state.activeSessionId === session.id
            ? 'bg-[#2F7CF6]'
            : session.pinned
              ? 'bg-[#ECEEF2] hover:bg-[#E4E7EC]'
              : 'bg-[#F5F6F7] hover:bg-[#EAEBEE]'
        "
        @click="selectSession(session.id)"
        @dblclick="popoutChatSession(session.id)"
        @contextmenu.prevent.stop="openSessionMenu($event, session)"
      >
        <!-- Left Avatar + Unread Badge -->
        <div class="relative shrink-0">
          <Avatar
            :name="getSessionTitle(session)"
            :color="getPeerForDm(session)?.avatarColor"
            :avatar="getPeerForDm(session)?.avatar"
            :is-group="session.type === 'group'"
            :members="getGroupMembers(session)"
            :size="40"
          />

          <!-- Online / Offline Dot for DM Sessions -->
          <span
            v-if="session.type === 'dm'"
            class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2"
            :class="[
              state.activeSessionId === session.id ? 'border-[#2F7CF6]' : 'border-[#F5F6F7]',
              getPeerForDm(session)?.online ? 'bg-emerald-500' : 'bg-slate-300'
            ]"
            :title="getPeerForDm(session)?.online ? $t('在线') : $t('离线')"
          />

          <!-- Red Dot (muted unread) or Numeric Badge -->
          <span
            v-if="session.unreadCount > 0 && session.muted"
            class="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-[#FA5151]"
          />
          <span
            v-else-if="session.unreadCount > 0"
            class="absolute -right-1.5 -top-1.5 min-w-[16px] rounded-full bg-[#FA5151] px-1 text-center text-[10px] font-semibold leading-[16px] text-white shadow-sm"
          >
            {{ session.unreadCount > 99 ? '99+' : session.unreadCount }}
          </span>
        </div>

        <!-- Middle Title + Preview -->
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-1.5">
            <span
              class="truncate text-[14px] font-normal leading-[20px] flex items-center gap-1"
              :class="state.activeSessionId === session.id ? 'text-white font-medium' : 'text-[#1F2329]'"
            >
              <Pin
                v-if="session.pinned"
                class="h-3 w-3 shrink-0"
                :class="state.activeSessionId === session.id ? 'text-white/90' : 'text-[#2F7CF6]'"
              />
              <span class="truncate">{{ getSessionTitle(session) }}</span>
            </span>
            <span
              class="shrink-0 text-[11px] leading-[16px]"
              :class="state.activeSessionId === session.id ? 'text-white/85' : 'text-[#BBBFC4]'"
            >
              {{ formatSessionTime(session.updatedAt) }}
            </span>
          </div>

          <div class="mt-0.5 flex items-center justify-between gap-1.5">
            <p
              class="truncate text-[12px] leading-[17px]"
              :class="state.activeSessionId === session.id ? 'text-white/90' : 'text-[#8F959E]'"
            >
              <span
                v-if="session.hasMention && session.unreadCount > 0 && state.activeSessionId !== session.id"
                class="text-[#FA5151] font-semibold mr-0.5"
              >
                {{ session.mentionLabel || '[@所有人]' }}
              </span>
              <template v-if="state.activeSessionId !== session.id && state.draftsBySession[session.id]?.text?.trim()">
                <span class="text-[#FA5151] font-medium mr-0.5">{{ $t('[草稿]') }}</span>{{ state.draftsBySession[session.id].text }}
              </template>
              <template v-else>
                {{ getLastPreview(session) || $t('暂无消息') }}
              </template>
            </p>
            <span
              v-if="session.hasMention && session.unreadCount > 0 && state.activeSessionId !== session.id"
              class="inline-flex h-4 items-center rounded bg-[#FA5151] px-1 text-[10px] font-bold text-white shrink-0"
              :title="$t('群里有人 @你 / @所有人')"
            >
              @
            </span>
            <BellOff
              v-if="session.muted"
              class="h-3 w-3 shrink-0"
              :class="state.activeSessionId === session.id ? 'text-white/75' : 'text-[#BBBFC4]'"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Contacts Directory List -->
    <div v-else class="flex-1 overflow-y-auto">
      <div class="px-3 py-2">
        <button
          type="button"
          class="flex w-full items-center justify-between rounded-[6px] bg-white px-3 py-2 text-[13px] font-medium text-[#1F2329] border border-[#E5E6EB] hover:border-[#2F7CF6] hover:text-[#2F7CF6] transition"
          @click="openCreateGroup"
        >
          <span class="flex items-center gap-2">
            <Users class="h-4 w-4 text-[#2F7CF6]" />
            {{ $t('发起内网群聊 / 添加成员') }}
          </span>
          <ChevronRight class="h-4 w-4 text-[#8F959E]" />
        </button>
      </div>

      <!-- Online Contacts Collapsible Group -->
      <button
        type="button"
        class="flex w-full items-center justify-between px-3 py-1.5 text-[11.5px] font-medium text-[#5C6B7F] hover:bg-[#EAEBEE] transition"
        @click="showOnlineGroup = !showOnlineGroup"
      >
        <span class="flex items-center gap-1">
          <ChevronDown
            class="h-3.5 w-3.5 transition-transform"
            :class="showOnlineGroup ? '' : '-rotate-90'"
          />
          {{ $t('在线成员') }} ({{ onlineContacts.length }})
        </span>
      </button>

      <template v-if="showOnlineGroup">
        <template v-for="group in onlineContactGroups" :key="`online-${group.letter}`">
          <div class="mx-3 mt-1.5 mb-0.5 border-b border-[#EAECEF] pb-1 text-[11.5px] font-medium text-[#8F959E]">
            {{ group.letter }}
          </div>
          <div
            v-for="contact in group.items"
            :key="contact.id"
            class="flex h-[56px] cursor-pointer items-center gap-2.5 px-3 transition-colors"
            :class="state.selectedContactId === contact.id ? 'bg-[#E3E6EC]' : 'hover:bg-[#EAEBEE]'"
            @click="selectContact(contact)"
            @dblclick="openContactPopout(contact)"
            @contextmenu.prevent.stop="openContactMenu($event, contact)"
          >
            <div class="relative shrink-0">
              <Avatar :name="contact.name" :color="contact.avatarColor" :avatar="contact.avatar" :size="36" />
              <span class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F5F6F7] bg-emerald-500" />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="truncate text-[13.5px] font-medium text-[#1F2329]">
                  {{ getContactDisplayName(contact) }}
                  <span v-if="state.contactRemarks?.[contact.id]" class="text-[11px] font-normal text-[#8F959E]">
                    ({{ contact.name }})
                  </span>
                </span>
                <span class="text-[10.5px] text-emerald-600 shrink-0">{{ $t('在线') }}</span>
              </div>
              <div class="truncate text-[11.5px] text-[#8F959E]">
                {{ contact.dept || '内网部门' }}
                <span v-if="contact.ip" class="text-[#BBBFC4]"> · {{ contact.ip }}</span>
              </div>
            </div>
          </div>
        </template>
      </template>

      <!-- Offline Contacts Collapsible Group -->
      <button
        type="button"
        class="mt-1 flex w-full items-center justify-between px-3 py-1.5 text-[11.5px] font-medium text-[#8F959E] hover:bg-[#EAEBEE] transition"
        @click="showOfflineGroup = !showOfflineGroup"
      >
        <span class="flex items-center gap-1">
          <ChevronDown
            class="h-3.5 w-3.5 transition-transform"
            :class="showOfflineGroup ? '' : '-rotate-90'"
          />
          {{ $t('离线成员') }} ({{ offlineContacts.length }})
        </span>
      </button>

      <template v-if="showOfflineGroup">
        <template v-for="group in offlineContactGroups" :key="`offline-${group.letter}`">
          <div class="mx-3 mt-1.5 mb-0.5 border-b border-[#EAECEF] pb-1 text-[11.5px] font-medium text-[#8F959E]">
            {{ group.letter }}
          </div>
          <div
            v-for="contact in group.items"
            :key="contact.id"
            class="flex h-[56px] cursor-pointer items-center gap-2.5 px-3 opacity-75 transition-colors"
            :class="state.selectedContactId === contact.id ? 'bg-[#E3E6EC] opacity-100' : 'hover:bg-[#EAEBEE]'"
            @click="selectContact(contact)"
            @dblclick="openContactPopout(contact)"
            @contextmenu.prevent.stop="openContactMenu($event, contact)"
          >
            <div class="relative shrink-0">
              <Avatar :name="contact.name" :color="contact.avatarColor" :avatar="contact.avatar" :size="36" />
              <span class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#F5F6F7] bg-slate-300" />
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex items-center justify-between gap-1">
                <span class="truncate text-[13.5px] font-medium text-[#5C6B7F]">
                  {{ getContactDisplayName(contact) }}
                  <span v-if="state.contactRemarks?.[contact.id]" class="text-[11px] font-normal text-[#8F959E]">
                    ({{ contact.name }})
                  </span>
                </span>
                <span class="text-[10.5px] text-[#8F959E] shrink-0">{{ $t('离线') }}</span>
              </div>
              <div class="truncate text-[11.5px] text-[#8F959E]">
                {{ contact.dept || '内网部门' }}
                <span v-if="contact.ip" class="text-[#BBBFC4]"> · {{ contact.ip }}</span>
              </div>
            </div>
          </div>
        </template>
      </template>
    </div>

    <!-- Session Right-Click Context Menu -->
    <div
      v-if="sessionMenu.visible && sessionMenu.session"
      class="fixed z-50 w-40 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-xl text-[12.5px]"
      :style="{ left: `${sessionMenu.x}px`, top: `${sessionMenu.y}px` }"
      @click.stop
    >
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onPopoutSession"
      >
        <ExternalLink class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('独立窗口打开') }}
      </button>
      <button
        v-if="sessionMenu.session.type === 'dm'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onEditSessionPeerRemark"
      >
        <Pencil class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('设置备注') }}
      </button>
      <button
        v-if="sessionMenu.session.type === 'dm'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onNudgeSessionPeer"
      >
        <Smile class="h-3.5 w-3.5 text-[#2F7CF6]" />
        {{ $t('拍一拍') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onToggleUnread"
      >
        <MailOpen class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ (sessionMenu.session.unreadCount || 0) > 0 ? $t('标为已读') : $t('标为未读') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onTogglePin"
      >
        <Pin class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ sessionMenu.session.pinned ? $t('取消置顶') : $t('置顶') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onToggleMute"
      >
        <BellOff class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ sessionMenu.session.muted ? $t('取消免打扰') : $t('消息免打扰') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onHideSession"
      >
        <EyeOff class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('不显示该聊天') }}
      </button>
      <div class="my-1 border-t border-[#F0F1F4]" />
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onClearMessages"
      >
        <Eraser class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('清空聊天记录') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="onDeleteSession"
      >
        <Trash2 class="h-3.5 w-3.5" />
        {{ $t('删除聊天') }}
      </button>
    </div>

    <!-- Contacts Right-Click Context Menu -->
    <div
      v-if="contactMenu.visible && contactMenu.contact"
      class="fixed z-50 w-40 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-xl text-[12.5px]"
      :style="{ left: `${contactMenu.x}px`, top: `${contactMenu.y}px` }"
      @click.stop
    >
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onContactSendMessage"
      >
        <MessageSquareText class="h-3.5 w-3.5 text-[#2F7CF6]" />
        {{ $t('发送消息') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onContactNudge"
      >
        <Smile class="h-3.5 w-3.5 text-[#2F7CF6]" />
        {{ $t('拍一拍') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onContactEditRemark"
      >
        <Pencil class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ state.contactRemarks?.[contactMenu.contact.id] ? $t('修改备注') : $t('设置备注') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="onContactViewProfile"
      >
        <User class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('查看资料') }}
      </button>
      <div class="my-1 border-t border-[#F0F1F4]" />
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="onContactDeletePrompt"
      >
        <Trash2 class="h-3.5 w-3.5" />
        {{ $t('删除好友') }}
      </button>
    </div>

    <!-- Remark Edit Modal -->
    <div
      v-if="remarkModal.visible && remarkModal.contact"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      @click.self="remarkModal.visible = false"
    >
      <div class="w-full max-w-[340px] rounded-lg border border-[#E5E6EB] bg-white p-4 shadow-2xl space-y-3" @click.stop>
        <div class="flex items-center justify-between">
          <h4 class="text-[14px] font-semibold text-[#1F2329]">{{ $t('设置备注名') }}</h4>
          <button
            type="button"
            class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
            @click="remarkModal.visible = false"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
        <div class="text-[12px] text-[#8F959E]">
          {{ $t('联系人昵称：') }}<span class="text-[#1F2329] font-medium">{{ remarkModal.contact.name }}</span>
        </div>
        <input
          ref="remarkInputRef"
          v-model="remarkModal.draft"
          type="text"
          maxlength="24"
          :placeholder="$t('输入备注名（留空则恢复原昵称）')"
          class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 text-[13px] text-[#1F2329] focus:border-[#2F7CF6] focus:outline-none"
          @keydown.enter.prevent="saveRemarkModal"
          @keydown.esc.prevent="remarkModal.visible = false"
        />
        <div class="flex justify-end gap-2 pt-1">
          <button
            type="button"
            class="rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
            @click="remarkModal.visible = false"
          >
            {{ $t('取消') }}
          </button>
          <button
            type="button"
            class="rounded-[4px] bg-[#2F7CF6] px-3.5 py-1.5 text-[12px] text-white hover:bg-[#246BE0]"
            @click="saveRemarkModal"
          >
            {{ $t('保存') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Delete Friend Confirmation Modal -->
    <div
      v-if="deleteFriendModal.visible && deleteFriendModal.contact"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
      @click.self="deleteFriendModal.visible = false"
    >
      <div class="w-full max-w-[340px] rounded-lg border border-[#E5E6EB] bg-white p-4 shadow-2xl space-y-3" @click.stop>
        <h4 class="text-[14px] font-semibold text-[#1F2329]">{{ $t('删除好友') }}</h4>
        <p class="text-[12.5px] leading-[1.6] text-[#5C6B7F]">
          {{ $t('确定删除好友') }} <span class="font-medium text-[#1F2329]">「{{ getContactDisplayName(deleteFriendModal.contact) }}」</span> {{ $t('吗？将同时删除与其相关的单聊会话记录。') }}
        </p>
        <div class="flex justify-end gap-2 pt-1">
          <button
            type="button"
            class="rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
            @click="deleteFriendModal.visible = false"
          >
            {{ $t('取消') }}
          </button>
          <button
            type="button"
            class="rounded-[4px] bg-[#FA5151] px-3.5 py-1.5 text-[12px] text-white hover:bg-[#E04343]"
            @click="confirmDeleteFriend"
          >
            {{ $t('确认删除') }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { t } from '../utils/i18n'
import {
  Search,
  Plus,
  X,
  BellOff,
  Users,
  ChevronRight,
  ChevronDown,
  Pin,
  MailOpen,
  EyeOff,
  Eraser,
  Trash2,
  Smile,
  Pencil,
  MessageSquareText,
  User,
  ExternalLink
} from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { useImStore } from '../stores/useImStore'
import { formatSessionTime } from '../utils/time'
import { useResizable } from '../utils/resizable'
import { groupContactsByPinyinInitial } from '../utils/contacts'

const {
  size: sessionListWidth,
  isResizing: isResizingSessionList,
  startResize: startResizeSessionList
} = useResizable({
  storageKey: 'nvv_session_list_width',
  defaultSize: 260,
  min: 200,
  max: 420,
  axis: 'x',
  direction: 1
})

const {
  state,
  sortedSessions,
  filteredContacts,
  selectSession,
  popoutChatSession,
  selectContact,
  openOrCreateDm,
  getContactById,
  getContactDisplayName,
  setContactRemark,
  deleteFriend,
  getPeerForDm,
  getSessionTitle,
  getLastMessage,
  getMessagePreview,
  toggleMuteSession,
  toggleSessionUnread,
  toggleSessionPin,
  hideSession,
  clearSessionMessages,
  deleteSession,
  sendNudge,
  retryInitStore,
  skipInitAndEnter
} = useImStore()

const sessionMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  session: null
})

const contactMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  contact: null
})

const remarkModal = ref({
  visible: false,
  contact: null,
  draft: ''
})
const remarkInputRef = ref(null)

const deleteFriendModal = ref({
  visible: false,
  contact: null
})

function openSessionMenu(e, session) {
  contactMenu.value.visible = false
  sessionMenu.value = {
    visible: true,
    x: Math.min(e.clientX, window.innerWidth - 170),
    y: Math.min(e.clientY, window.innerHeight - 250),
    session
  }
}

function openContactMenu(e, contact) {
  sessionMenu.value.visible = false
  contactMenu.value = {
    visible: true,
    x: Math.min(e.clientX, window.innerWidth - 170),
    y: Math.min(e.clientY, window.innerHeight - 210),
    contact
  }
}

function closeSessionMenu() {
  sessionMenu.value.visible = false
  contactMenu.value.visible = false
}

function openRemarkModalFor(contact) {
  if (!contact) return
  remarkModal.value = {
    visible: true,
    contact,
    draft: state.contactRemarks?.[contact.id] || ''
  }
  nextTick(() => {
    remarkInputRef.value?.focus()
    remarkInputRef.value?.select()
  })
}

function saveRemarkModal() {
  if (!remarkModal.value.contact) return
  setContactRemark(remarkModal.value.contact.id, remarkModal.value.draft)
  remarkModal.value.visible = false
}

function onEditSessionPeerRemark() {
  const s = sessionMenu.value.session
  closeSessionMenu()
  if (!s || s.type !== 'dm') return
  const peer = getPeerForDm(s)
  if (peer) openRemarkModalFor(peer)
}

function onContactSendMessage() {
  const c = contactMenu.value.contact
  closeSessionMenu()
  if (c) openOrCreateDm(c)
}

function onContactNudge() {
  const c = contactMenu.value.contact
  closeSessionMenu()
  if (!c) return
  const sid = openOrCreateDm(c)
  if (sid) sendNudge(c, sid)
}

function onContactEditRemark() {
  const c = contactMenu.value.contact
  closeSessionMenu()
  if (c) openRemarkModalFor(c)
}

function onContactViewProfile() {
  const c = contactMenu.value.contact
  closeSessionMenu()
  if (c) state.profileModalUser = c
}

function onContactDeletePrompt() {
  const c = contactMenu.value.contact
  closeSessionMenu()
  if (!c) return
  deleteFriendModal.value = {
    visible: true,
    contact: c
  }
}

function confirmDeleteFriend() {
  const c = deleteFriendModal.value.contact
  deleteFriendModal.value.visible = false
  if (c) deleteFriend(c.id)
}

function onNudgeSessionPeer() {
  const s = sessionMenu.value.session
  closeSessionMenu()
  if (!s || s.type !== 'dm') return
  const peer = getPeerForDm(s)
  if (peer) sendNudge(peer, s.id)
}

function onPopoutSession() {
  if (sessionMenu.value.session) popoutChatSession(sessionMenu.value.session.id)
  closeSessionMenu()
}

function onToggleUnread() {
  if (sessionMenu.value.session) toggleSessionUnread(sessionMenu.value.session.id)
  closeSessionMenu()
}

function onTogglePin() {
  if (sessionMenu.value.session) toggleSessionPin(sessionMenu.value.session.id)
  closeSessionMenu()
}

function onToggleMute() {
  if (sessionMenu.value.session) toggleMuteSession(sessionMenu.value.session.id)
  closeSessionMenu()
}

function onHideSession() {
  if (sessionMenu.value.session) hideSession(sessionMenu.value.session.id)
  closeSessionMenu()
}

function onClearMessages() {
  if (sessionMenu.value.session) clearSessionMessages(sessionMenu.value.session.id)
  closeSessionMenu()
}

function onDeleteSession() {
  if (sessionMenu.value.session) deleteSession(sessionMenu.value.session.id)
  closeSessionMenu()
}

const searchInputRef = ref(null)
const showOnlineGroup = ref(true)
const showOfflineGroup = ref(true)
const onlineContacts = computed(() => filteredContacts.value.filter((c) => c.online))
const offlineContacts = computed(() => filteredContacts.value.filter((c) => !c.online))
const onlineContactGroups = computed(() => groupContactsByPinyinInitial(onlineContacts.value, getContactDisplayName))
const offlineContactGroups = computed(() => groupContactsByPinyinInitial(offlineContacts.value, getContactDisplayName))

const trimmedSearchQuery = computed(() => state.searchQuery.trim())
const searchContacts = computed(() => (trimmedSearchQuery.value ? filteredContacts.value : []))
const searchGroups = computed(() => {
  const q = trimmedSearchQuery.value.toLowerCase()
  if (!q) return []
  return state.sessions.filter((s) => {
    if (s.type !== 'group' || s.hidden) return false
    if ((getSessionTitle(s) || '').toLowerCase().includes(q)) return true
    return (s.memberIds || []).some((id) => (getContactById(id)?.name || '').toLowerCase().includes(q))
  })
})
const searchMessages = computed(() => {
  const q = trimmedSearchQuery.value.toLowerCase()
  if (!q) return []
  const hits = []
  for (const session of state.sessions) {
    if (session.hidden) continue
    const msgs = state.messagesBySession[session.id] || []
    for (let i = msgs.length - 1; i >= 0; i--) {
      const m = msgs[i]
      if (m.recalled) continue
      const text = m.msgType === 'file' ? m.fileName || m.content || '' : m.content || ''
      if (text.toLowerCase().includes(q)) {
        hits.push({
          session,
          msg: m,
          senderName: m.senderId === state.currentUser.id ? '我' : getContactById(m.senderId)?.name || m.senderName || '同事',
          snippet: text
        })
      }
      if (hits.length >= 40) return hits
    }
  }
  return hits.sort((a, b) => (b.msg.timestamp || 0) - (a.msg.timestamp || 0))
})

function openSearchContact(contact) {
  state.searchQuery = ''
  state.activeNav = 'messages'
  openOrCreateDm(contact)
}

function openSearchSession(sessionId) {
  state.searchQuery = ''
  state.activeNav = 'messages'
  selectSession(sessionId)
}

function openContactPopout(contact) {
  state.searchQuery = ''
  const sid = openOrCreateDm(contact)
  if (sid) popoutChatSession(sid)
}

function popoutSearchSession(sessionId) {
  state.searchQuery = ''
  popoutChatSession(sessionId)
}

function handleGlobalSearchShortcut(e) {
  if (e.key === 'Escape') {
    closeSessionMenu()
    return
  }
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === 'f') {
    e.preventDefault()
    searchInputRef.value?.focus()
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleGlobalSearchShortcut)
  window.addEventListener('click', closeSessionMenu)
  window.addEventListener('contextmenu', closeSessionMenu)
  window.addEventListener('blur', closeSessionMenu)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleGlobalSearchShortcut)
  window.removeEventListener('click', closeSessionMenu)
  window.removeEventListener('contextmenu', closeSessionMenu)
  window.removeEventListener('blur', closeSessionMenu)
})

function getGroupMembers(session) {
  return (session.memberIds || []).map(
    (id) => getContactById(id) || { id, name: id, avatarColor: '#2F7CF6' }
  )
}

function getLastPreview(session) {
  const last = getLastMessage(session.id)
  if (!last) return ''
  let text = getMessagePreview(last, session)
  if (session.hasMention && session.unreadCount > 0) {
    text = text.replace(/^(@所有人|@[^ ]+)\s*/, '')
  }
  return text
}

function openCreateChat() {
  state.createChatPreset = 'dm'
  state.showCreateChatModal = true
}

function openCreateGroup() {
  state.createChatPreset = 'group'
  state.showCreateChatModal = true
}
</script>
