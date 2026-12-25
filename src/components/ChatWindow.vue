<template>
  <main
    class="relative flex h-full flex-1 flex-col bg-[#F5F6F7] min-w-0"
    @click="closeOverlays(); showGroupMoreMenu = false"
    @dragover.prevent="onDragOver"
    @dragleave.prevent="onDragLeave"
    @drop.prevent="onDropFile"
  >
    <!-- Drag & Drop Overlay -->
    <div
      v-if="isDragging && activeSession"
      class="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[#2F7CF6]/10 border-2 border-dashed border-[#2F7CF6] m-2 rounded-lg"
    >
      <div class="rounded-lg bg-white px-5 py-3 shadow-md text-[14px] font-medium text-[#2F7CF6]">
        {{ $t('松开鼠标即可发送图片、本地文件或文件夹') }}
      </div>
    </div>

    <!-- Contacts Tab: Third Column Contact Detail View -->
    <template v-if="state.activeNav === 'contacts'">
      <div
        class="flex h-[40px] shrink-0 items-center justify-end px-2 app-drag"
        :class="selectedContact ? 'bg-white' : 'bg-[#F5F6F7]'"
      >
        <WindowControls />
      </div>
      <ContactDetailPane
        v-if="selectedContact"
        :user="selectedContact"
        @send-message="openOrCreateDm"
        @nudge="onContactDetailNudge"
      />
      <div v-else class="flex flex-1 items-center justify-center">
        <img
          :src="appIconUrl"
          :alt="$t('内网Link')"
          draggable="false"
          class="h-24 w-24 rounded-[22px] opacity-20 grayscale select-none pointer-events-none"
        />
      </div>
    </template>

    <!-- Unselected Empty State -->
    <template v-else-if="!activeSession">
      <div class="flex h-[40px] shrink-0 items-center justify-end px-2 app-drag">
        <WindowControls />
      </div>
      <div class="flex flex-1 items-center justify-center">
        <!-- Minimalist Brand Watermark Logo -->
        <img
          :src="appIconUrl"
          :alt="$t('内网Link')"
          draggable="false"
          class="h-24 w-24 rounded-[22px] opacity-20 grayscale select-none pointer-events-none"
        />
      </div>
    </template>

    <!-- Active Chat State (3-part vertical layout) -->
    <template v-else>
      <!-- 1. Top Title Bar -->
      <header
        class="relative flex h-[56px] shrink-0 items-center justify-between border-b border-[#E5E6EB] bg-[#F5F6F7] px-5 app-drag"
      >
        <div class="flex items-center gap-2 min-w-0 app-no-drag">
          <template v-if="activeSession.type === 'dm'">
            <button
              type="button"
              class="truncate text-[16px] font-semibold text-[#1F2329] hover:text-[#2F7CF6] transition cursor-pointer text-left"
              :title="$t('点击查看对方资料')"
              @click.stop="showDmProfileCard = !showDmProfileCard"
            >
              {{ sessionTitle }}
            </button>
            <Monitor
              class="h-4 w-4 shrink-0"
              :class="peerContact?.online ? 'text-[#2B7CD3]' : 'text-[#BBBFC4]'"
              :title="peerContact?.online ? $t('桌面端在线') : $t('离线')"
            />
            <span class="inline-flex items-center gap-1 rounded bg-[#EAEBEE] px-1.5 py-0.5 text-[11px] text-[#646A73] shrink-0">
              <Building2 class="h-3 w-3 text-[#8F959E]" />
              {{ peerContact?.dept || '内网同事' }}
              <button
                v-if="peerContact?.ip"
                type="button"
                class="font-mono hover:text-[#2F7CF6] hover:underline cursor-pointer"
                :title="$t('点击复制对方 IP')"
                @click.stop="copyIpAddress(peerContact.ip)"
              >
                · {{ peerContact.ip }}
              </button>
            </span>
            <span
              v-if="peerVersionTip"
              class="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10.5px] text-amber-700 shrink-0"
              :title="peerVersionTip.detail"
            >
              {{ peerVersionTip.label }}
            </span>
            <span
              v-if="activeTypingText"
              class="text-[12px] text-[#2F7CF6] animate-pulse shrink-0"
            >
              {{ activeTypingText }}
            </span>

            <!-- Non-blocking DM User Profile Card -->
            <div
              v-if="showDmProfileCard && peerContact"
              class="absolute left-5 top-[52px] z-40"
              @click.stop
            >
              <UserProfileCard
                :user="peerContact"
                :closable="true"
                :show-message-btn="false"
                @close="showDmProfileCard = false"
              />
            </div>
          </template>

          <template v-else>
            <template v-if="editingGroupName">
              <input
                ref="groupNameInputRef"
                v-model="groupNameDraft"
                type="text"
                maxlength="40"
                class="w-48 rounded border border-[#2F7CF6] bg-white px-2 py-0.5 text-[15px] font-semibold text-[#1F2329] focus:outline-none"
                @keydown.enter.prevent="saveGroupName"
                @keydown.esc.prevent="editingGroupName = false"
                @blur="saveGroupName"
              />
            </template>
            <template v-else>
              <h2
                class="truncate text-[16px] font-semibold text-[#1F2329] cursor-pointer hover:text-[#2F7CF6] transition"
                :title="$t('双击编辑群名称')"
                @dblclick="startEditGroupName"
              >
                {{ sessionTitle }}
              </h2>
              <button
                type="button"
                class="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#8F959E] hover:bg-[#EAEBEE] hover:text-[#1F2329] transition"
                :title="$t('修改群名称')"
                @click.stop="startEditGroupName"
              >
                <Pencil class="h-3.5 w-3.5" />
              </button>
            </template>
            <span class="text-[13px] font-normal text-[#8F959E] shrink-0">
              ({{ activeSession.memberIds?.length || 0 }})
            </span>
            <span class="rounded bg-[#EAEBEE] px-1.5 py-0.5 text-[11px] text-[#646A73] shrink-0">
              {{ $t('内网群聊') }}
            </span>
          </template>
        </div>

        <div class="flex items-center gap-1 app-no-drag">
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-[4px] text-[#5C6B7F] hover:bg-[#EAEBEE] hover:text-[#1F2329] transition"
            :title="$t('发起群聊 / 添加成员')"
            @click="openAddMembers"
          >
            <UserPlus class="h-[18px] w-[18px]" :stroke-width="1.8" />
          </button>

          <WindowControls />
        </div>
      </header>

      <!-- Body: Left Chat Column (Messages + Input) + Full-Height Right Sidebar -->
      <div class="flex flex-1 min-h-0 overflow-hidden">
        <!-- Left Chat Column (exact same width as DM) -->
        <div class="relative flex flex-1 min-w-0 flex-col">
          <!-- Middle Area: Message Stream -->
          <div class="relative flex flex-1 min-h-0">
        <!-- Group Pinned Message Bar -->
        <div
          v-if="activeSession.type === 'group' && activeSession.pinnedMessage"
          class="absolute left-6 top-2.5 z-10 flex max-w-[65%] items-center gap-2 rounded-md border border-[#E5E6EB] bg-white/95 px-2.5 py-1 text-[11.5px] text-[#4E5969] shadow-sm backdrop-blur-sm"
        >
          <Pin class="h-3 w-3 shrink-0 text-[#2F7CF6]" />
          <button
            type="button"
            class="truncate text-left hover:text-[#2F7CF6] transition"
            :title="$t('点击跳转到置顶消息')"
            @click="jumpToMessage(activeSession.pinnedMessage.id)"
          >
            <span class="font-medium text-[#1F2329]">{{ activeSession.pinnedMessage.senderName }}：</span>
            <span v-if="activeSession.pinnedMessage.msgType === 'image'">{{ $t('[图片]') }}</span>
            <span v-else-if="activeSession.pinnedMessage.msgType === 'file'">[文件] {{ activeSession.pinnedMessage.fileName }}</span>
            <span v-else>{{ activeSession.pinnedMessage.content }}</span>
          </button>
          <button
            type="button"
            class="shrink-0 text-[#8F959E] hover:text-[#1F2329]"
            :title="$t('取消置顶')"
            @click="togglePinGroupMessage(activeSession.id, null)"
          >
            ×
          </button>
        </div>

        <!-- Compact Floating @Mention Pill in Group Chat (WeChat-style, does not occupy a full row) -->
        <div
          v-if="activeSession.type === 'group' && activeSession.mentionMessageId"
          class="absolute right-4 top-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-[#FA5151]/30 bg-white/95 px-3 py-1 text-[11.5px] text-[#FA5151] shadow-md backdrop-blur-sm"
        >
          <button
            type="button"
            class="flex items-center gap-1 font-medium hover:underline"
            @click="jumpToMentionMessage"
          >
            <AtSign class="h-3 w-3 shrink-0" />
            <span>{{ activeSession.mentionLabel === '[@所有人]' ? $t('@所有人') : $t('有人@你') }}</span>
          </button>
          <button
            type="button"
            class="ml-0.5 text-[#8F959E] hover:text-[#1F2329]"
            :title="$t('忽略')"
            @click="clearSessionMention(activeSession.id)"
          >
            ×
          </button>
        </div>

        <!-- 2. Middle Message Stream -->
        <div class="relative flex-1 min-h-0 flex flex-col">
          <div
            ref="messageContainerRef"
            class="flex-1 overflow-y-auto px-6 py-4 min-w-0"
            @scroll="onMessageScroll"
            @wheel.passive="onUserScrollIntent"
            @pointerdown="onUserScrollIntent"
            @click="closeOverlays"
          >
            <div ref="messageListContentRef" class="space-y-3">
        <div v-if="hasOlderMessages" class="flex justify-center pb-1">
          <button
            type="button"
            class="rounded-full border border-[#E5E6EB] bg-white px-3 py-1 text-[11.5px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition shadow-sm"
            @click="loadOlderMessages"
          >
            {{ olderMessagesRemainingCount > 0 ? `加载更早消息（还有 ${olderMessagesRemainingCount} 条）` : '加载更早消息' }}
          </button>
        </div>
        <template v-for="(msg, idx) in visibleMessages" :key="msg.id">
          <!-- Timestamp Divider (>5 min gap) -->
          <div
            v-if="shouldShowTime(idx)"
            class="flex justify-center py-1.5 select-none"
          >
            <span class="text-[11px] text-[#8F959E]">
              {{ formatMessageTime(msg.timestamp) }}
            </span>
          </div>

          <!-- System, Shake or Recalled Message -->
          <div
            v-if="msg.msgType === 'system' || msg.msgType === 'shake' || msg.recalled"
            :id="'msg-' + msg.id"
            data-msg-item="true"
            :data-msg-id="msg.id"
            class="flex justify-center py-1 select-none"
          >
            <span class="rounded px-2 py-0.5 text-[11.5px] text-[#8F959E]">
              <template v-if="msg.recalled">
                {{ msg.senderId === state.currentUser.id ? '你撤回了一条消息' : `${msg.recalledBy || msg.senderName}撤回了一条消息` }}
                <button
                  v-if="msg.senderId === state.currentUser.id && msg.msgType === 'text' && (msg.originalContent || msg.content)"
                  type="button"
                  class="ml-1.5 text-[#2F7CF6] hover:underline cursor-pointer"
                  @click="reEditRecalledMessage(msg)"
                >
                  {{ $t('重新编辑') }}
                </button>
              </template>
              <template v-else-if="msg.msgType === 'shake'">
                ⚡ {{ currentLocale === 'en-US' ? `${msg.senderId === state.currentUser.id ? 'You' : getSenderDisplayName(msg)} sent a window shake` : `${msg.senderId === state.currentUser.id ? '你' : getSenderDisplayName(msg)} 发送了一个窗口抖动` }}
              </template>
              <template v-else>
                {{ msg.content }}
                <button
                  v-if="canRecallNudge(msg)"
                  type="button"
                  class="ml-1.5 text-[#2F7CF6] hover:underline cursor-pointer"
                  @click.stop="handleSilentRecallNudge(msg)"
                >
                  {{ $t('撤回') }}
                </button>
              </template>
            </span>
          </div>

          <!-- Peer Message (Left) -->
          <div
            v-else-if="msg.senderId !== state.currentUser.id"
            :id="'msg-' + msg.id"
            data-msg-item="true"
            :data-msg-id="msg.id"
            class="flex w-full items-start justify-start gap-2.5 rounded-lg p-1 -m-1 transition"
            :class="[
              highlightedMsgId === msg.id ? 'ring-2 ring-[#2F7CF6] bg-[#EEF5FF]/70' : '',
              multiSelectMode ? 'cursor-pointer hover:bg-[#EAEBEE]/60' : ''
            ]"
            @click="multiSelectMode && toggleMsgSelection(msg.id)"
          >
            <div v-if="multiSelectMode" class="flex items-center self-center pr-1 shrink-0">
              <span
                class="flex h-4 w-4 items-center justify-center rounded-full border transition"
                :class="
                  selectedMsgIds.includes(msg.id)
                    ? 'border-[#2F7CF6] bg-[#2F7CF6] text-white'
                    : 'border-[#C9CDD4] bg-white'
                "
              >
                <Check v-if="selectedMsgIds.includes(msg.id)" class="h-3 w-3" :stroke-width="2.5" />
              </span>
            </div>
            <div
              :class="nudgedUserId === msg.senderId ? 'nudge-shake' : ''"
              @click.stop="!multiSelectMode && handleAvatarClick($event, msg)"
              @dblclick.stop="!multiSelectMode && handleAvatarDblClick(msg)"
              @contextmenu.prevent.stop="!multiSelectMode && openAvatarMenu($event, msg)"
            >
              <Avatar
                :name="getSenderDisplayName(msg)"
                :color="getSenderColor(msg.senderId)"
                :avatar="getSenderAvatar(msg.senderId)"
                :size="36"
                class="cursor-pointer transition-transform active:scale-90"
              />
            </div>
            <div class="flex min-w-0 max-w-[65%] flex-col items-start">
              <span
                v-if="activeSession.type === 'group'"
                class="mb-1 text-[11px] text-[#8F959E]"
              >
                {{ getSenderDisplayName(msg) }}
              </span>

              <div
                class="min-w-0 max-w-full text-[13.5px] leading-[1.55] text-[#1F2329] selectable-text transition"
                :class="[
                  (msg.isSticker || String(msg.fileName || '').startsWith('sticker-')) && !msg.quote && msg.msgType === 'image'
                    ? '!bg-transparent !p-0 !shadow-none !border-0'
                    : 'rounded-[6px] bg-[#EBECEE] px-3 py-2 shadow-[0_1px_1px_rgba(0,0,0,0.03)]',
                  selectedMsg?.id === msg.id && !multiSelectMode ? 'ring-2 ring-[#2F7CF6]/50 rounded-[6px]' : '',
                  multiSelectMode ? 'pointer-events-none' : ''
                ]"
                @click.stop="multiSelectMode ? toggleMsgSelection(msg.id) : (selectedMsg = msg)"
                @contextmenu.prevent.stop="!multiSelectMode && openContextMenu($event, msg)"
              >
                <MessageBody
                  :msg="msg"
                  @preview-image="state.previewImageUrl = $event"
                  @jump-to-message="jumpToMessage"
                  @image-contextmenu="openImageContextMenu"
                />
              </div>
            </div>
          </div>

          <!-- Self Message (Right) -->
          <div
            v-else
            :id="'msg-' + msg.id"
            data-msg-item="true"
            :data-msg-id="msg.id"
            class="flex w-full items-start justify-end gap-2.5 rounded-lg p-1 -m-1 transition"
            :class="[
              highlightedMsgId === msg.id ? 'ring-2 ring-[#2F7CF6] bg-[#EEF5FF]/70' : '',
              multiSelectMode ? 'cursor-pointer hover:bg-[#EAEBEE]/60' : ''
            ]"
            @click="multiSelectMode && toggleMsgSelection(msg.id)"
          >
            <div v-if="multiSelectMode" class="flex items-center self-center mr-auto pr-1 shrink-0">
              <span
                class="flex h-4 w-4 items-center justify-center rounded-full border transition"
                :class="
                  selectedMsgIds.includes(msg.id)
                    ? 'border-[#2F7CF6] bg-[#2F7CF6] text-white'
                    : 'border-[#C9CDD4] bg-white'
                "
              >
                <Check v-if="selectedMsgIds.includes(msg.id)" class="h-3 w-3" :stroke-width="2.5" />
              </span>
            </div>
            <div class="flex min-w-0 max-w-[65%] items-end gap-1.5">
              <!-- Sent/Read/Unread/Failed Status (DingTalk Style) -->
              <button
                v-if="msg.status === 'failed' || msg.pendingOffline"
                type="button"
                class="mb-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FA5151] text-white hover:bg-[#E03E3E] transition cursor-pointer"
                :title="$t('发送失败（对方离线或未送达），点击手动重发')"
                @click.stop="resendMessage(activeSession.id, msg.id)"
              >
                <AlertCircle class="h-3 w-3" :stroke-width="2.5" />
              </button>
              <button
                v-else-if="activeSession.type === 'group'"
                type="button"
                class="mb-1 shrink-0 text-[11px] leading-none transition cursor-pointer flex items-center"
                :class="isGroupAllRead(msg) ? 'text-[#8F959E]' : 'text-[#2F7CF6] hover:underline font-medium'"
                :title="getGroupReadCount(msg) === 0 ? '暂无成员已读，点击查看详情' : '点击查看已读/未读成员列表'"
                @click.stop="!multiSelectMode && openReadStatusPanel(msg)"
              >
                <span
                  v-if="getGroupReadCount(msg) === 0"
                  class="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-[#2F7CF6]"
                />
                <template v-else>
                  {{ isGroupAllRead(msg) ? $t('全部已读') : (currentLocale === 'en-US' ? `${getGroupReadCount(msg)} read` : `${getGroupReadCount(msg)}人已读`) }}
                </template>
              </button>
              <span
                v-else
                class="mb-1 shrink-0 text-[11px] leading-none"
                :class="msg.status === 'read' ? 'text-[#8F959E]' : 'text-[#2F7CF6]'"
              >
                {{ msg.status === 'read' ? $t('已读') : $t('未读') }}
              </span>

              <div
                class="min-w-0 max-w-full text-[13.5px] leading-[1.55] text-[#1F2329] selectable-text transition"
                :class="[
                  (msg.isSticker || String(msg.fileName || '').startsWith('sticker-')) && !msg.quote && msg.msgType === 'image'
                    ? '!bg-transparent !p-0 !shadow-none !border-0'
                    : 'rounded-[6px] bg-[#C5E1FF] px-3 py-2 shadow-[0_1px_1px_rgba(0,0,0,0.03)]',
                  selectedMsg?.id === msg.id && !multiSelectMode ? 'ring-2 ring-[#2F7CF6]/70 rounded-[6px]' : '',
                  multiSelectMode ? 'pointer-events-none' : ''
                ]"
                @click.stop="multiSelectMode ? toggleMsgSelection(msg.id) : (selectedMsg = msg)"
                @contextmenu.prevent.stop="!multiSelectMode && openContextMenu($event, msg)"
              >
                <MessageBody
                  :msg="msg"
                  @preview-image="state.previewImageUrl = $event"
                  @jump-to-message="jumpToMessage"
                  @image-contextmenu="openImageContextMenu"
                />
              </div>
            </div>

            <Avatar
              :name="state.currentUser.name"
              :color="state.currentUser.avatarColor"
              :avatar="state.currentUser.avatar"
              :size="36"
              :class="nudgedUserId === state.currentUser.id ? 'nudge-shake' : ''"
            />
          </div>
        </template>
            </div>
        </div>

          <!-- Floating Back-to-Latest Pill -->
          <Transition name="fade">
            <button
              v-if="showScrollToBottomBtn"
              type="button"
              class="absolute bottom-3 right-5 z-20 inline-flex items-center gap-1 rounded-full border border-[#E5E6EB] bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#2F7CF6] shadow-md hover:bg-[#F7F8FA] transition"
              @click.stop="jumpToLatestPosition"
            >
              <ChevronsDown class="h-3.5 w-3.5" :stroke-width="2.2" />
              <span>{{ $t('回到最新位置') }}</span>
            </button>
          </Transition>
        </div>
          </div>

          <!-- 3. Bottom Multi-Select Action Bar (WeChat Style) -->
          <footer
            v-if="multiSelectMode"
            class="flex h-[84px] shrink-0 items-center justify-between border-t border-[#E5E6EB] bg-[#F7F8FA] px-6 select-none"
          >
            <div class="flex items-center gap-3 text-[12.5px] text-[#5C6B7F]">
              <span>{{ $t('已选择') }} <strong class="text-[#1F2329]">{{ selectedMsgIds.length }}</strong> {{ $t('条消息') }}</span>
              <button
                type="button"
                class="text-[#2F7CF6] hover:underline"
                @click="selectAllVisibleMessages"
              >
                {{ $t('全选当前') }}
              </button>
              <button
                v-if="selectedMsgIds.length > 0"
                type="button"
                class="text-[#8F959E] hover:text-[#1F2329]"
                @click="selectedMsgIds = []"
              >
                {{ $t('清空') }}
              </button>
            </div>

            <div class="flex items-center gap-3">
              <button
                type="button"
                :disabled="selectedMsgIds.length === 0"
                class="flex flex-col items-center gap-1 rounded-md border border-[#E5E6EB] bg-white px-4 py-1.5 text-[12px] text-[#1F2329] hover:border-[#2F7CF6] hover:text-[#2F7CF6] disabled:opacity-45 transition"
                @click="startMultiForward('individual')"
              >
                <Forward class="h-4 w-4" />
                <span>{{ $t('逐条转发') }}</span>
              </button>
              <button
                type="button"
                :disabled="selectedMsgIds.length === 0"
                class="flex flex-col items-center gap-1 rounded-md bg-[#2F7CF6] px-4 py-1.5 text-[12px] text-white hover:bg-[#246BE0] disabled:opacity-45 transition shadow-sm"
                @click="startMultiForward('merged')"
              >
                <CheckSquare class="h-4 w-4" />
                <span>{{ $t('合并转发') }}</span>
              </button>
              <button
                type="button"
                :disabled="selectedMsgIds.length === 0"
                class="flex flex-col items-center gap-1 rounded-md border border-[#FA5151]/30 bg-white px-3.5 py-1.5 text-[12px] text-[#FA5151] hover:bg-[#FFF5F5] disabled:opacity-45 transition"
                @click="deleteSelectedMessages"
              >
                <Trash2 class="h-4 w-4" />
                <span>{{ $t('删除') }}</span>
              </button>
              <button
                type="button"
                class="rounded-md px-3 py-2 text-[12.5px] text-[#5C6B7F] hover:bg-[#EAEBEE] transition"
                @click="exitMultiSelect"
              >
                {{ $t('取消') }}
              </button>
            </div>
          </footer>

          <!-- 3. Bottom Input Area (inside left column so width matches DM) -->
          <footer
            v-else
            class="relative flex shrink-0 flex-col border-t border-[#E5E6EB] bg-white"
            :style="{ height: `${inputHeight}px` }"
          >
            <!-- Top Resize Handle -->
            <div
              class="absolute left-0 right-0 -top-1 z-20 h-2 cursor-ns-resize hover:bg-[#2F7CF6]/30 transition-colors"
              :class="isResizingInput ? 'bg-[#2F7CF6]/40' : ''"
              :title="$t('上下拖动调整输入框高度')"
              @mousedown="startResizeInput"
            />
        <!-- WeChat-Style Emoji & Favorite Stickers Popover -->
        <div
          v-if="showEmojiPicker"
          ref="emojiPickerRef"
          class="absolute bottom-[calc(100%+4px)] left-3 z-30 w-[448px] rounded-lg border border-[#E5E6EB] bg-white shadow-xl"
          @click.stop
        >
          <!-- Hovered Emoji Large Preview Card -->
          <div
            v-if="hoveredEmoji"
            class="pointer-events-none absolute z-40 flex w-[100px] flex-col items-center justify-center gap-1.5 rounded-[10px] border border-[#E5E6EB] bg-white px-3 py-3 shadow-xl"
            :style="{ left: `${hoveredEmojiPos.left}px`, top: `${hoveredEmojiPos.top}px` }"
          >
            <img
              :key="hoveredEmoji.token"
              :src="hoveredEmoji.src"
              :alt="hoveredEmoji.label"
              class="h-12 w-12 pointer-events-none"
              :class="getEmojiAnimClass(hoveredEmoji.label)"
              draggable="false"
            />
            <span class="text-[12px] text-[#5C6B7F] truncate max-w-full">{{ $t(hoveredEmoji.label) }}</span>
          </div>

          <!-- Sticker Enlarged Hover Preview (WeChat Style) -->
          <div
            v-if="hoveredSticker"
            class="pointer-events-none absolute z-40 flex h-[164px] w-[164px] items-center justify-center rounded-[10px] border border-[#E5E6EB] bg-white p-2 shadow-2xl transition-opacity duration-100"
            :style="{ left: `${hoveredStickerPos.left}px`, top: `${hoveredStickerPos.top}px` }"
          >
            <img
              :src="hoveredSticker"
              :alt="$t('表情预览')"
              class="h-full w-full rounded-[6px] object-contain pointer-events-none"
              draggable="false"
            />
          </div>

          <div class="h-[336px] overflow-y-auto p-3 rounded-t-lg">
            <template v-if="emojiTab === 'basic'">
              <div class="mb-2 flex items-center gap-1.5 flex-wrap">
                <button
                  v-for="cat in EMOJI_CATEGORIES"
                  :key="cat.id"
                  type="button"
                  class="rounded-full px-2.5 py-0.5 text-[11px] transition"
                  :class="emojiCategory === cat.id ? 'bg-[#EEF5FF] text-[#2F7CF6] font-medium' : 'bg-[#F5F6F7] text-[#5C6B7F] hover:text-[#1F2329]'"
                  @click="emojiCategory = cat.id"
                >
                  {{ $t(cat.label) }}
                </button>
              </div>
              <!-- Recently Used Emojis -->
              <div v-if="recentEmojiItems.length > 0" class="mb-2.5">
                <div class="mb-1 text-[11px] font-medium text-[#8F959E]">{{ $t('最近使用') }}</div>
                <div class="grid grid-cols-9 gap-1">
                  <button
                    v-for="item in recentEmojiItems"
                    :key="`recent-${item.token}`"
                    type="button"
                    class="flex h-9 w-9 items-center justify-center rounded hover:bg-[#F5F6F7] transition"
                    @mouseenter="onEmojiHover($event, item)"
                    @mouseleave="hoveredEmoji = null"
                    @click="insertEmoji(item)"
                  >
                    <img
                      :src="item.src"
                      :alt="item.token"
                      class="h-[24px] w-[24px] pointer-events-none"
                      draggable="false"
                    />
                  </button>
                </div>
              </div>

              <div v-if="recentEmojiItems.length > 0" class="mb-1 text-[11px] font-medium text-[#8F959E]">{{ $t('所有表情') }}</div>
              <div class="grid grid-cols-9 gap-1">
                <button
                  v-for="item in filteredBasicEmojis"
                  :key="item.token"
                  type="button"
                  class="flex h-9 w-9 items-center justify-center rounded hover:bg-[#F5F6F7] transition"
                  @mouseenter="onEmojiHover($event, item)"
                  @mouseleave="hoveredEmoji = null"
                  @click="insertEmoji(item)"
                >
                  <img
                    :src="item.src"
                    :alt="item.token"
                    class="h-[24px] w-[24px] pointer-events-none"
                    draggable="false"
                  />
                </button>
              </div>
            </template>

            <template v-else>
              <div class="mb-2 flex items-center justify-between">
                <span class="text-[11px] font-medium text-[#8F959E]">
                  {{ currentLocale === 'en-US' ? `Favorite Stickers (${state.favoriteStickers.length})` : `收藏表情 (${state.favoriteStickers.length})` }}
                </span>
                <button
                  type="button"
                  class="rounded border border-[#2F7CF6] px-2 py-0.5 text-[11px] text-[#2F7CF6] hover:bg-[#EEF5FF]"
                  @click="stickerInputRef?.click()"
                >
                  {{ currentLocale === 'en-US' ? '+ Add Sticker' : '+ 添加表情' }}
                </button>
                <input
                  ref="stickerInputRef"
                  type="file"
                  accept="image/png,image/jpeg,image/gif,image/webp,image/*"
                  class="hidden"
                  @change="onPickSticker"
                />
              </div>

              <div
                v-if="state.favoriteStickers.length === 0"
                class="flex h-[220px] flex-col items-center justify-center text-center text-[12px] text-[#8F959E]"
              >
                <p>{{ $t('暂无收藏表情') }}</p>
                <p class="mt-1 text-[11px]">{{ $t('右键聊天图片可添加至收藏，支持静态图与 GIF 动图') }}</p>
              </div>

              <div v-else class="grid grid-cols-5 gap-2.5">
                <div
                  v-for="(sticker, idx) in state.favoriteStickers"
                  :key="idx"
                  class="group relative aspect-square overflow-hidden rounded-[6px] border border-[#F0F1F4] bg-[#F7F8FA] cursor-pointer hover:border-[#2F7CF6] transition"
                  @mouseenter="onStickerHover($event, sticker)"
                  @mouseleave="hoveredSticker = null"
                  @click="sendFavoriteSticker(sticker)"
                  @contextmenu.prevent.stop="openStickerMenu($event, idx)"
                >
                  <img :src="sticker" class="h-full w-full object-cover pointer-events-none" draggable="false" />
                </div>
              </div>
            </template>
          </div>

          <!-- Bottom Icon Tabs (WeChat Style) -->
          <div class="flex items-center gap-1.5 border-t border-[#E5E6EB] bg-[#F7F8FA] px-2.5 py-1.5">
            <button
              type="button"
              class="flex h-8 w-10 items-center justify-center rounded-[6px] transition"
              :class="emojiTab === 'basic' ? 'bg-white text-[#2F7CF6] shadow-sm' : 'text-[#5C6B7F] hover:bg-[#EAECEF] hover:text-[#1F2329]'"
              :title="$t('默认表情')"
              @click="emojiTab = 'basic'; hoveredSticker = null"
            >
              <Smile class="h-[18px] w-[18px]" :stroke-width="1.9" />
            </button>
            <button
              type="button"
              class="flex h-8 w-10 items-center justify-center rounded-[6px] transition"
              :class="emojiTab === 'stickers' ? 'bg-white text-[#F43F5E] shadow-sm' : 'text-[#5C6B7F] hover:bg-[#EAECEF] hover:text-[#1F2329]'"
              :title="$t('收藏与自定义表情包')"
              @click="emojiTab = 'stickers'; hoveredEmoji = null"
            >
              <Heart class="h-[18px] w-[18px]" :stroke-width="1.9" />
            </button>
          </div>
        </div>

        <!-- Input Toolbar -->
        <div class="flex h-[38px] shrink-0 items-center justify-between px-4">
          <div class="flex items-center gap-3">
            <!-- Emoji -->
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
              :title="$t('选择表情')"
              @click.stop="showEmojiPicker = !showEmojiPicker"
            >
              <Smile class="h-[18px] w-[18px]" :stroke-width="1.8" />
            </button>

            <!-- Image -->
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
              :title="$t('发送图片 (也支持 Ctrl+V 粘贴截图)')"
              @click="imageInputRef?.click()"
            >
              <ImageIcon class="h-[18px] w-[18px]" :stroke-width="1.8" />
            </button>
            <input
              ref="imageInputRef"
              type="file"
              accept="image/*"
              class="hidden"
              @change="onPickImage"
            />

            <!-- File -->
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
              :title="$t('发送本地文件 (也支持直接拖拽发送)')"
              @click="fileInputRef?.click()"
            >
              <FolderOpen class="h-[18px] w-[18px]" :stroke-width="1.8" />
            </button>
            <input
              ref="fileInputRef"
              type="file"
              class="hidden"
              @change="onPickFile"
            />

            <!-- Folder -->
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
              :title="$t('发送文件夹内容 (支持递归发送文件夹内所有文件)')"
              @click="pickFolderToSend"
            >
              <FolderUp class="h-[18px] w-[18px]" :stroke-width="1.8" />
            </button>
            <input
              ref="folderInputRef"
              type="file"
              webkitdirectory
              multiple
              class="hidden"
              @change="onPickFolderWeb"
            />

            <!-- Screenshot Split Button + Downward Dropdown -->
            <div class="relative flex items-center">
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center rounded-l text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
                :title="$t('屏幕截图')"
                @click="takeScreenshot(!state.keepWindowOnScreenshot)"
              >
                <Scissors class="h-[17px] w-[17px]" :stroke-width="1.8" />
              </button>
              <button
                type="button"
                class="flex h-7 w-4 items-center justify-center rounded-r text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
                :title="$t('更多截图选项')"
                @click.stop="showScreenshotMenu = !showScreenshotMenu; showRemoteMenu = false"
              >
                <ChevronDown class="h-3 w-3" :stroke-width="2" />
              </button>

              <div
                v-if="showScreenshotMenu"
                class="absolute top-8 left-0 z-40 w-36 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[12.5px]"
                @click.stop
              >
                <button
                  type="button"
                  class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
                  @click="takeScreenshot(true)"
                >
                  {{ $t('隐藏窗口截图') }}
                </button>
                <div class="my-1 border-t border-[#F2F3F5]" />
                <button
                  type="button"
                  class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
                  @click="showScreenshotMenu = false; openSettings('system')"
                >
                  {{ $t('设置') }}
                </button>
              </div>
            </div>

            <!-- DM Window Shake Button -->
            <button
              v-if="activeSession.type === 'dm'"
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#2F7CF6] transition"
              :title="$t('发送窗口抖动（30秒冷却）')"
              @click="sendWindowShake"
            >
              <Zap class="h-[17px] w-[17px]" :stroke-width="1.8" />
            </button>

            <!-- DM Remote Assistance Split Button + Downward Dropdown -->
            <div
              v-if="activeSession.type === 'dm' && !String(peerContact?.id || '').startsWith('ipmsg-')"
              class="relative flex items-center"
            >
              <button
                type="button"
                :disabled="!peerContact?.online"
                class="flex h-7 w-7 items-center justify-center rounded-l transition"
                :class="
                  peerContact?.online
                    ? 'text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#2F7CF6]'
                    : 'text-[#2B2F36]/35 opacity-50 cursor-not-allowed'
                "
                :title="peerContact?.online ? $t('请求远程控制对方') : $t('对方当前离线，无法发起远程协助')"
                @click="peerContact?.online && requestRemoteControl(peerContact)"
              >
                <MonitorUp class="h-[17px] w-[17px]" :stroke-width="1.8" />
              </button>
              <button
                type="button"
                :disabled="!peerContact?.online"
                class="flex h-7 w-4 items-center justify-center rounded-r transition"
                :class="
                  peerContact?.online
                    ? 'text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#2F7CF6]'
                    : 'text-[#2B2F36]/35 opacity-50 cursor-not-allowed'
                "
                :title="peerContact?.online ? $t('更多远程协助方式') : $t('对方当前离线，无法发起远程协助')"
                @click.stop="peerContact?.online && (showRemoteMenu = !showRemoteMenu, showScreenshotMenu = false)"
              >
                <ChevronDown class="h-3 w-3" :stroke-width="2" />
              </button>

              <div
                v-if="showRemoteMenu"
                class="absolute top-8 left-0 z-40 w-44 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[12.5px]"
                @click.stop
              >
                <button
                  type="button"
                  class="flex w-full flex-col items-start px-3 py-1.5 text-left hover:bg-[#F5F6F7]"
                  @click="showRemoteMenu = false; requestRemoteControl(peerContact)"
                >
                  <span class="text-[#1F2329] font-medium">{{ $t('请求控制对方') }}</span>
                  <span class="text-[11px] text-[#8F959E]">{{ $t('由我远程协助操作 TA 的电脑') }}</span>
                </button>
                <div class="my-1 border-t border-[#F2F3F5]" />
                <button
                  type="button"
                  class="flex w-full flex-col items-start px-3 py-1.5 text-left hover:bg-[#F5F6F7]"
                  @click="showRemoteMenu = false; inviteRemoteAssist(peerContact)"
                >
                  <span class="text-[#1F2329] font-medium">{{ $t('邀请协助本机') }}</span>
                  <span class="text-[11px] text-[#8F959E]">{{ $t('共享屏幕并邀请 TA 帮我操作') }}</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Right: Chat History Search -->
          <button
            type="button"
            class="flex h-7 items-center gap-1 rounded px-2 text-[12px] text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
            :title="$t('查找聊天记录')"
            @click="state.showHistoryDrawer = !state.showHistoryDrawer"
          >
            <MessageSquareText class="h-[16px] w-[16px]" :stroke-width="1.8" />
            <span class="hidden sm:inline">{{ $t('聊天记录') }}</span>
          </button>
        </div>

        <!-- Quote Reply Bar -->
        <div
          v-if="replyingTo"
          class="mx-4 mb-1 flex items-center justify-between gap-2 rounded bg-[#F5F6F7] px-2.5 py-1 text-[12px] text-[#5C6B7F] border border-[#E5E6EB]"
        >
          <div class="flex min-w-0 items-center gap-2">
            <img
              v-if="replyingTo.msgType === 'image' && replyingTo.content"
              :src="replyingTo.content"
              class="h-6 w-6 shrink-0 rounded object-cover border border-[#E5E6EB]"
            />
            <div class="truncate">
              <span class="font-medium text-[#1F2329]">引用 {{ getSenderDisplayName(replyingTo) }}：</span>
              <span v-if="replyingTo.msgType === 'image'">{{ $t('[图片]') }}</span>
              <span v-else-if="replyingTo.msgType === 'file'">[文件] {{ replyingTo.fileName }}</span>
              <span v-else>{{ replyingTo.content }}</span>
            </div>
          </div>
          <button
            type="button"
            class="ml-2 shrink-0 text-[#8F959E] hover:text-[#1F2329]"
            :title="$t('取消引用')"
            @click="replyingTo = null"
          >
            ×
          </button>
        </div>

        <!-- @Mention Autocomplete Popover -->
        <div
          v-if="showMentionPicker && mentionCandidates.length > 0"
          class="absolute bottom-[calc(100%+4px)] left-4 z-30 w-56 max-h-56 overflow-y-auto rounded-lg border border-[#E5E6EB] bg-white py-1 shadow-xl text-[12.5px]"
          @click.stop
        >
          <div class="px-3 py-1 text-[11px] font-medium text-[#8F959E]">{{ $t('选择要 @ 的成员') }}</div>
          <button
            v-for="(m, idx) in mentionCandidates"
            :key="m.id"
            type="button"
            class="flex w-full items-center gap-2 px-3 py-1.5 text-left transition"
            :class="idx === mentionActiveIndex ? 'bg-[#EEF5FF] text-[#2F7CF6]' : 'text-[#1F2329] hover:bg-[#F5F6F7]'"
            @click="selectMentionCandidate(m)"
          >
            <Avatar v-if="!m.isAll" :name="m.name" :color="m.avatarColor" :size="22" />
            <span
              v-else
              class="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded bg-[#2F7CF6] text-[11px] font-semibold text-white"
            >
              @
            </span>
            <span class="truncate font-medium">{{ m.name }}</span>
          </button>
        </div>

        <!-- Rich Color-Emoji Composer with Inline Pending Images/Files -->
        <div
          class="flex-1 w-full overflow-y-auto px-4 py-1.5 cursor-text"
          @click="focusComposer"
        >
          <div class="flex flex-wrap items-center gap-2 min-h-full content-start">
            <div
              v-for="img in state.pendingImages"
              :key="img.id"
              tabindex="0"
              class="relative group inline-flex shrink-0 items-center rounded focus:outline-none focus:ring-2 focus:ring-[#2F7CF6]"
              :title="$t('点击查看大图，按 Backspace / Delete 删除')"
              @click.stop="state.previewImageUrl = img.dataUrl"
              @keydown.backspace.prevent="removePendingImage(img.id)"
              @keydown.delete.prevent="removePendingImage(img.id)"
            >
              <img
                :src="img.dataUrl"
                class="h-12 w-14 cursor-pointer rounded border border-[#E5E6EB] object-cover bg-[#F7F8FA]"
              />
            </div>

            <div
              v-for="f in state.pendingFiles"
              :key="f.id"
              tabindex="0"
              class="inline-flex shrink-0 items-center gap-1.5 rounded-[5px] border border-[#E5E6EB] bg-[#F7F8FA] px-2.5 py-1.5 text-[12px] text-[#1F2329] max-w-[260px] cursor-default focus:outline-none focus:ring-2 focus:ring-[#2F7CF6]"
              :title="$t('按 Backspace / Delete 删除')"
              @click.stop
              @keydown.backspace.prevent="removePendingFile(f.id)"
              @keydown.delete.prevent="removePendingFile(f.id)"
            >
              <FolderUp v-if="f.isFolder" class="h-3.5 w-3.5 shrink-0 text-[#2F7CF6]" />
              <FolderOpen v-else class="h-3.5 w-3.5 shrink-0 text-[#2F7CF6]" />
              <span class="truncate">{{ f.isFolder ? `${f.folderName || f.fileName} (${f.fileCount}个文件)` : f.fileName }}</span>
              <span class="shrink-0 text-[10.5px] text-[#8F959E]">({{ formatFileSize(f.fileSize) }})</span>
            </div>

            <div
              ref="textareaRef"
              contenteditable="true"
              role="textbox"
              aria-multiline="true"
              class="rich-chat-editor min-w-[140px] flex-1 break-words whitespace-pre-wrap border-0 bg-white py-0.5 text-[14px] leading-[1.55] text-[#1F2329] focus:outline-none selectable-text"
              :class="state.pendingImages.length === 0 && state.pendingFiles.length === 0 ? 'w-full min-h-full' : ''"
              :data-placeholder="composerPlaceholder"
              @input="onTextareaInput"
              @keydown="onTextareaKeydown"
              @paste="onPaste"
            />
          </div>
        </div>

        <!-- Bottom-Right Send Button -->
        <div class="flex h-[38px] shrink-0 items-center justify-end px-4 pb-2">
          <button
            type="button"
            :disabled="!draftText.trim() && state.pendingImages.length === 0 && state.pendingFiles.length === 0"
            class="rounded-[4px] px-4 py-1 text-[13px] transition"
            :class="
              draftText.trim() || state.pendingImages.length > 0 || state.pendingFiles.length > 0
                ? 'bg-[#2F7CF6] text-white hover:bg-[#246BE0] shadow-sm cursor-pointer'
                : 'bg-[#F5F6F7] text-[#BBBFC4] cursor-not-allowed'
            "
            @click="handleSendText"
          >
            {{ $t('发送') }}(S)
          </button>
        </div>
          </footer>
        </div>

        <!-- Full-Height Group Right Sidebar (Announcement & Members, top to bottom) -->
        <aside
          v-if="activeSession.type === 'group' && !readStatusMsg"
          class="relative flex shrink-0 flex-col border-l border-[#E5E6EB] bg-[#F7F8FA] select-none"
          :style="{ width: `${groupSidebarWidth}px` }"
        >
          <!-- Left-edge Resize Handle -->
          <div
            class="absolute left-0 top-0 bottom-0 z-20 w-1 cursor-ew-resize hover:bg-[#2F7CF6]/40 transition-colors"
            :class="isResizingGroupSidebar ? 'bg-[#2F7CF6]/50' : ''"
            :title="$t('拖动调整群侧边栏宽度')"
            @mousedown="startResizeGroupSidebar"
          />
          <!-- Group Announcement -->
          <div class="relative shrink-0 border-b border-[#E5E6EB] bg-white/70 p-3">
            <div class="flex items-center justify-between text-[12px] mb-1.5">
              <span class="font-medium text-[#1F2329]">{{ $t('群公告') }}</span>
              <button
                v-if="isGroupOwner && !editingAnnouncement"
                type="button"
                class="text-[11px] text-[#2F7CF6] hover:underline"
                @click="startEditAnnouncement"
              >
                {{ activeSession.announcement ? $t('编辑') : $t('设置') }}
              </button>
            </div>
            <div v-if="editingAnnouncement" class="space-y-1.5">
              <textarea
                v-model="announcementDraft"
                rows="3"
                maxlength="300"
                :placeholder="$t('输入群公告内容（留空则清空）')"
                class="w-full min-h-[60px] max-h-[240px] resize-y rounded border border-[#2F7CF6] bg-white px-2 py-1 text-[12px] text-[#1F2329] focus:outline-none"
              />
              <div class="flex justify-end gap-1.5 text-[11px]">
                <button
                  type="button"
                  class="rounded border border-[#E5E6EB] bg-white px-2 py-0.5 text-[#5C6B7F] hover:bg-[#F5F6F7]"
                  @click="editingAnnouncement = false"
                >
                  {{ $t('取消') }}
                </button>
                <button
                  type="button"
                  class="rounded bg-[#2F7CF6] px-2.5 py-0.5 text-white hover:bg-[#246BE0]"
                  @click="saveAnnouncement"
                >
                  {{ $t('发布') }}
                </button>
              </div>
            </div>
            <p
              v-else
              class="text-[12px] leading-[1.45] whitespace-pre-wrap break-words overflow-y-auto"
              :style="{ maxHeight: `${announcementMaxHeight}px` }"
              :class="activeSession.announcement ? 'text-[#4E5969]' : 'text-[#BBBFC4]'"
            >
              {{ activeSession.announcement || $t('暂无群公告') }}
            </p>
            <!-- Bottom Resize Handle for Announcement Box -->
            <div
              v-if="!editingAnnouncement"
              class="absolute left-0 right-0 -bottom-0.5 z-10 h-1.5 cursor-ns-resize hover:bg-[#2F7CF6]/30 transition-colors"
              :title="$t('上下拖动调整群公告区域高度')"
              @mousedown="startResizeAnnouncement"
            />
          </div>

          <!-- Group Sidebar Tabs: 群成员 / 群文件 -->
          <div class="relative flex h-9 shrink-0 items-center justify-between border-b border-[#E5E6EB] px-2.5 text-[12px]">
            <div class="flex items-center gap-2">
              <button
                type="button"
                class="py-1 font-medium transition"
                :class="groupSidebarTab === 'members' ? 'text-[#2F7CF6] border-b-2 border-[#2F7CF6]' : 'text-[#646A73] hover:text-[#1F2329]'"
                @click="groupSidebarTab = 'members'"
              >
                {{ $t('群成员') }} ({{ groupMembers.length }})
              </button>
              <button
                type="button"
                class="py-1 font-medium transition"
                :class="groupSidebarTab === 'files' ? 'text-[#2F7CF6] border-b-2 border-[#2F7CF6]' : 'text-[#646A73] hover:text-[#1F2329]'"
                @click="groupSidebarTab = 'files'; activeSession && requestGroupSync(activeSession.id, true)"
              >
                {{ $t('群文件') }} ({{ groupFilesList.length }})
              </button>
            </div>
            <div class="flex items-center gap-1">
              <button
                v-if="groupSidebarTab === 'members'"
                type="button"
                class="text-[11px] text-[#2F7CF6] hover:underline"
                @click="openAddMembers"
              >
                {{ $t('+ 邀请') }}
              </button>
              <button
                v-else
                type="button"
                class="text-[11px] text-[#2F7CF6] hover:underline"
                @click="groupFileInputRef?.click()"
              >
                {{ $t('+ 上传') }}
              </button>
              <input
                ref="groupFileInputRef"
                type="file"
                class="hidden"
                @change="onPickGroupFile"
              />
              <button
                type="button"
                class="flex h-5 w-5 items-center justify-center rounded text-[#8F959E] hover:bg-[#EAEBEE] hover:text-[#1F2329]"
                :title="$t('更多群管理')"
                @click.stop="showGroupMoreMenu = !showGroupMoreMenu; confirmDissolve = false; confirmLeave = false"
              >
                <MoreHorizontal class="h-3.5 w-3.5" />
              </button>
            </div>

            <!-- Group Dropdown (Dissolve for Owner / Leave for Member) -->
            <div
              v-if="showGroupMoreMenu"
              class="absolute right-2 top-9 z-40 w-44 rounded-md border border-[#E5E6EB] bg-white p-1.5 shadow-lg text-[12px]"
              @click.stop
            >
              <template v-if="isGroupOwner">
                <button
                  v-if="!confirmDissolve"
                  type="button"
                  class="w-full rounded px-2.5 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
                  @click="confirmDissolve = true"
                >
                  {{ $t('解散群聊') }}
                </button>
                <div v-else class="space-y-1.5 p-1">
                  <div class="text-[11px] text-[#FA5151]">{{ $t('确定解散该群聊？') }}</div>
                  <div class="flex gap-1.5">
                    <button
                      type="button"
                      class="flex-1 rounded border border-[#E5E6EB] py-1 text-[11px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                      @click="confirmDissolve = false; showGroupMoreMenu = false"
                    >
                      {{ $t('取消') }}
                    </button>
                    <button
                      type="button"
                      class="flex-1 rounded bg-[#FA5151] py-1 text-[11px] text-white hover:bg-[#E04343]"
                      @click="handleDissolveGroup"
                    >
                      {{ $t('确认') }}
                    </button>
                  </div>
                </div>
              </template>
              <template v-else>
                <button
                  v-if="!confirmLeave"
                  type="button"
                  class="w-full rounded px-2.5 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
                  @click="confirmLeave = true"
                >
                  {{ $t('退出群聊') }}
                </button>
                <div v-else class="space-y-1.5 p-1">
                  <div class="text-[11px] text-[#FA5151]">{{ $t('确定退出该群聊？') }}</div>
                  <div class="flex gap-1.5">
                    <button
                      type="button"
                      class="flex-1 rounded border border-[#E5E6EB] py-1 text-[11px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                      @click="confirmLeave = false; showGroupMoreMenu = false"
                    >
                      {{ $t('取消') }}
                    </button>
                    <button
                      type="button"
                      class="flex-1 rounded bg-[#FA5151] py-1 text-[11px] text-white hover:bg-[#E04343]"
                      @click="handleLeaveGroup"
                    >
                      {{ $t('确认') }}
                    </button>
                  </div>
                </div>
              </template>
            </div>
          </div>

          <div v-if="groupSidebarTab === 'members'" class="flex-1 overflow-y-auto py-1">
            <div
              v-for="member in groupMembers"
              :key="member.id"
              class="flex items-center gap-2 px-3 py-1.5 hover:bg-[#EAEBEE] cursor-pointer transition-colors"
              :title="member.id === state.currentUser.id ? '我自己' : '右键可发送消息、@TA 或拍一拍'"
              @mouseenter="onMemberMouseEnter($event, member)"
              @mouseleave="onMemberMouseLeave"
              @dblclick="member.id !== state.currentUser.id && openOrCreateDm(member)"
              @contextmenu.prevent.stop="openMemberMenu($event, member)"
            >
              <div class="relative shrink-0">
                <Avatar :name="member.name" :color="member.avatarColor" :avatar="member.avatar" :size="26" />
                <span
                  class="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#F7F8FA]"
                  :class="member.online ? 'bg-emerald-500' : 'bg-slate-300'"
                />
              </div>
              <span class="truncate text-[12.5px] text-[#1F2329] flex-1">
                {{ getContactDisplayName(member) }}
                <span v-if="member.id === groupOwnerId" class="ml-1 rounded bg-[#EEF5FF] px-1 py-0.5 text-[10px] text-[#2F7CF6]">{{ $t('群主') }}</span>
                <span v-else-if="member.id === state.currentUser.id" class="text-[11px] text-[#8F959E]">{{ $t('(我)') }}</span>
              </span>
            </div>
          </div>

          <!-- Group Files List -->
          <div v-else class="flex-1 overflow-y-auto p-2 space-y-1.5">
            <div
              v-if="groupFilesList.length === 0"
              class="py-10 text-center text-[12px] text-[#8F959E]"
            >
              {{ $t('暂无群文件，点击右上角“+ 上传”共享给所有群成员') }}
            </div>
            <div
              v-for="gf in groupFilesList"
              :key="gf.id"
              class="rounded border border-[#E5E6EB] bg-white p-2 text-[12px] space-y-1"
            >
              <div class="truncate font-medium text-[#1F2329]" :title="gf.fileName">{{ gf.fileName }}</div>
              <div class="flex items-center justify-between text-[10.5px] text-[#8F959E]">
                <span class="truncate">{{ gf.uploaderName }} · {{ formatFileSize(gf.fileSize) }}</span>
                <div class="flex items-center gap-2 shrink-0 ml-1">
                  <button
                    type="button"
                    class="text-[#2F7CF6] hover:underline"
                    @click="downloadGroupFile(activeSession.id, gf)"
                  >
                    {{ gf.localPath ? '打开目录' : '下载' }}
                  </button>
                  <button
                    v-if="isGroupOwner || gf.uploaderId === state.currentUser.id"
                    type="button"
                    class="text-[#FA5151] hover:underline"
                    :title="$t('删除群文件')"
                    @click="deleteGroupFile(activeSession.id, gf.id)"
                  >
                    {{ $t('删除') }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>

        <!-- Full-Height DingTalk-Style Group Read / Unread Side Panel -->
        <aside
          v-if="activeSession.type === 'group' && readStatusMsg"
          class="flex shrink-0 flex-col border-l border-[#E5E6EB] bg-white select-none"
          :style="{ width: `${groupSidebarWidth}px` }"
          @click.stop
        >
          <div class="flex h-9 shrink-0 items-center justify-between border-b border-[#E5E6EB] px-3 text-[12px]">
            <span class="font-semibold text-[#1F2329]">{{ $t('消息接收人列表') }}</span>
            <button
              type="button"
              class="rounded px-1.5 py-0.5 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
              @click="readStatusMsg = null"
            >
              ×
            </button>
          </div>
          <div class="flex border-b border-[#E5E6EB] text-[12px]">
            <button
              type="button"
              class="flex-1 py-2 font-medium transition"
              :class="readPanelTab === 'unread' ? 'border-b-2 border-[#2F7CF6] text-[#2F7CF6]' : 'text-[#646A73]'"
              @click="readPanelTab = 'unread'"
            >
              {{ $t('未读') }} ({{ readStatusLists.unread.length }})
            </button>
            <button
              type="button"
              class="flex-1 py-2 font-medium transition"
              :class="readPanelTab === 'read' ? 'border-b-2 border-[#2F7CF6] text-[#2F7CF6]' : 'text-[#646A73]'"
              @click="readPanelTab = 'read'"
            >
              {{ $t('已读') }} ({{ readStatusLists.read.length }})
            </button>
          </div>
          <div class="flex-1 overflow-y-auto py-1">
            <div
              v-if="(readPanelTab === 'unread' ? readStatusLists.unread : readStatusLists.read).length === 0"
              class="py-8 text-center text-[12px] text-[#8F959E]"
            >
              {{ readPanelTab === 'unread' ? $t('全部成员已读') : $t('暂无成员已读') }}
            </div>
            <div
              v-for="m in (readPanelTab === 'unread' ? readStatusLists.unread : readStatusLists.read)"
              :key="m.id"
              class="flex items-center gap-2 px-3 py-1.5 hover:bg-[#F7F8FA]"
            >
              <Avatar :name="m.name" :color="m.avatarColor" :size="24" />
              <span class="truncate text-[12.5px] text-[#1F2329] flex-1">{{ m.name }}</span>
              <span
                class="text-[10.5px] shrink-0"
                :class="m.online ? 'text-emerald-600' : 'text-[#BBBFC4]'"
              >
                {{ m.online ? $t('在线') : $t('离线') }}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </template>

    <!-- Custom Sticker Right-Click Context Menu -->
    <div
      v-if="stickerMenu.visible"
      class="fixed z-50 w-28 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[12.5px]"
      :style="{ left: `${stickerMenu.x}px`, top: `${stickerMenu.y}px` }"
      @click.stop
    >
      <button
        v-if="stickerMenu.index > 0"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="handleMoveStickerToTop"
      >
        <span>{{ $t('移到最前') }}</span>
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="handleDeleteSticker"
      >
        <span>{{ $t('删除') }}</span>
      </button>
    </div>

    <!-- Message Right-Click Context Menu -->
    <div
      v-if="contextMenu.visible"
      ref="contextMenuRef"
      class="fixed z-50 w-36 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[13px]"
      :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
    >
      <button
        v-if="contextMenu.msg?.status === 'failed' || contextMenu.msg?.pendingOffline"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#2F7CF6] hover:bg-[#EEF5FF]"
        @click="resendContextMessage"
      >
        <Undo2 class="h-3.5 w-3.5" />
        {{ $t('重新发送') }}
      </button>
      <button
        v-if="['text', 'file', 'image'].includes(contextMenu.msg?.msgType) || contextMenu.targetImageUrl || contextMenu.msg?.content"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="copyContextMessage"
      >
        <Copy class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ contextMenu.targetImageUrl ? $t('复制图片') : $t('复制') }}
      </button>
      <button
        v-if="contextMenu.msg?.msgType !== 'shake'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="forwardContextMessage"
      >
        <Forward class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('转发') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="enterMultiSelectFromContext"
      >
        <CheckSquare class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('多选') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="quoteContextMessage"
      >
        <Quote class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('引用') }}
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="deleteContextMessage"
      >
        <Trash2 class="h-3.5 w-3.5" />
        {{ $t('删除') }}
      </button>
      <button
        v-if="contextMenu.msg?.msgType === 'file' && (contextMenu.msg?.savedLocalPath || contextMenu.msg?.filePath)"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="openContextFileFolder"
      >
        <FolderOpen class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('打开文件路径') }}
      </button>
      <button
        v-if="contextMenu.msg?.msgType === 'file' || contextMenu.msg?.msgType === 'image' || contextMenu.targetImageUrl"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="saveContextFileAs"
      >
        <Download class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('另存为...') }}
      </button>
      <button
        v-if="activeSession?.type === 'group'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="pinContextMessage"
      >
        <Pin class="h-3.5 w-3.5 text-[#2F7CF6]" />
        {{ activeSession.pinnedMessage?.id === contextMenu.msg?.id ? $t('取消置顶') : $t('置顶') }}
      </button>
      <button
        v-if="contextMenu.msg?.msgType === 'image' || contextMenu.targetImageUrl"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="addContextImageToStickers"
      >
        <Heart class="h-3.5 w-3.5 text-[#FA5151]" />
        {{ $t('添加到收藏表情') }}
      </button>
      <button
        v-if="canRecall(contextMenu.msg)"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="recallContextMessage"
      >
        <Undo2 class="h-3.5 w-3.5" />
        {{ $t('撤回') }}
      </button>
    </div>
    <!-- Group Member / Avatar Right-Click Context Menu -->
    <div
      v-if="memberMenu.visible && memberMenu.member"
      ref="memberMenuRef"
      class="fixed z-50 w-36 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[13px]"
      :style="{ left: `${memberMenu.x}px`, top: `${memberMenu.y}px` }"
      @click.stop
    >
      <button
        v-if="memberMenu.source !== 'avatar' && activeSession?.type !== 'group'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="viewMemberProfile"
      >
        <User class="h-3.5 w-3.5 text-[#5C6B7F]" />
        {{ $t('查看资料') }}
      </button>
      <button
        v-if="memberMenu.source !== 'avatar' && activeSession?.type === 'group'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="sendMessageToMember"
      >
        <MessageSquareText class="h-3.5 w-3.5 text-[#2F7CF6]" />
        {{ $t('发送消息') }}
      </button>
      <button
        v-if="memberMenu.source !== 'avatar' && activeSession?.type === 'group'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="mentionContextMember"
      >
        <AtSign class="h-3.5 w-3.5 text-[#5C6B7F]" />
        @TA
      </button>
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="nudgeContextMember"
      >
        <Smile class="h-3.5 w-3.5 text-[#2F7CF6]" />
        {{ $t('拍一拍') }}
      </button>
      <button
        v-if="memberMenu.source !== 'avatar' && activeSession?.type === 'group' && isGroupOwner && memberMenu.member.id !== state.currentUser.id"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="kickContextMember"
      >
        <UserMinus class="h-3.5 w-3.5" />
        {{ $t('移出群聊') }}
      </button>
    </div>

    <!-- WeChat-style Floating Colleague Info Card (Left-click on Avatar) -->
    <div
      v-if="avatarPopover.visible && avatarPopover.contact"
      ref="avatarPopoverRef"
      class="fixed z-50 w-[290px] rounded-[10px] border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden text-[12.5px]"
      :style="{ left: `${avatarPopover.x}px`, top: `${avatarPopover.y}px` }"
      @click.stop
    >
      <div class="p-4 flex items-start gap-3">
        <Avatar
          :name="getContactDisplayName(avatarPopover.contact)"
          :color="avatarPopover.contact.avatarColor"
          :avatar="avatarPopover.contact.avatar"
          :size="52"
          class="shrink-0 rounded-[8px]"
        />
        <div class="min-w-0 flex-1 space-y-0.5">
          <div class="flex items-center gap-1.5">
            <span class="truncate text-[15px] font-semibold text-[#1F2329]">
              {{ getContactDisplayName(avatarPopover.contact) }}
            </span>
            <span
              class="h-2 w-2 shrink-0 rounded-full"
              :class="avatarPopover.contact.online ? 'bg-[#07C160]' : 'bg-[#C9CDD4]'"
              :title="avatarPopover.contact.online ? '在线' : '离线'"
            />
          </div>
          <div v-if="state.contactRemarks?.[avatarPopover.contact.id]" class="truncate text-[11.5px] text-[#8F959E]">
            {{ $t('昵称：') }}{{ avatarPopover.contact.name }}
          </div>
          <div class="truncate text-[11.5px] text-[#8F959E]">
            部门：{{ avatarPopover.contact.dept || '内网同事' }}
          </div>
          <div class="truncate text-[11.5px] text-[#8F959E]">
            IP：{{ avatarPopover.contact.ip || avatarPopover.contact.empId || '未知' }}
          </div>
        </div>
      </div>

      <div class="border-t border-[#F2F3F5] px-4 py-2.5 space-y-2">
        <div class="text-[11.5px] text-[#8F959E]">{{ $t('朋友资料') }}</div>
        <div class="flex items-center justify-between gap-2">
          <span class="text-[#8F959E] shrink-0">{{ $t('备注') }}</span>
          <div v-if="editingPopoverRemark" class="flex items-center gap-1 flex-1 justify-end">
            <input
              v-model="popoverRemarkDraft"
              type="text"
              maxlength="32"
              :placeholder="$t('输入备注名称')"
              class="w-32 rounded border border-[#2F7CF6] bg-white px-2 py-0.5 text-[12px] text-[#1F2329] focus:outline-none"
              @keydown.enter.prevent="savePopoverRemark"
              @keydown.escape.prevent="editingPopoverRemark = false"
            />
            <button
              type="button"
              class="text-[11.5px] text-[#2F7CF6] hover:underline shrink-0"
              @click="savePopoverRemark"
            >
              {{ $t('保存') }}
            </button>
          </div>
          <button
            v-else
            type="button"
            class="truncate text-right text-[#1F2329] hover:text-[#2F7CF6] transition"
            @click="startEditPopoverRemark"
          >
            {{ state.contactRemarks?.[avatarPopover.contact.id] || $t('点击设置备注') }}
          </button>
        </div>
      </div>

      <div class="border-t border-[#F2F3F5] px-4 py-2.5 space-y-1.5">
        <div class="text-[11.5px] text-[#8F959E]">{{ $t('更多信息') }}</div>
        <div class="flex items-center justify-between text-[12px]">
          <span class="text-[#8F959E]">{{ $t('共同群聊') }}</span>
          <span class="text-[#1F2329]">{{ avatarPopoverCommonGroups }}</span>
        </div>
        <div class="flex items-center justify-between text-[12px]">
          <span class="text-[#8F959E]">{{ $t('来源') }}</span>
          <span class="text-[#1F2329]">{{ avatarPopover.contact.isIpmsg ? $t('飞鸽 / 飞秋兼容') : $t('局域网直连发现') }}</span>
        </div>
      </div>

      <div class="border-t border-[#F2F3F5] grid grid-cols-2 divide-x divide-[#F2F3F5] bg-[#FAFBFD]">
        <button
          type="button"
          class="flex flex-col items-center justify-center gap-1 py-2.5 text-[#576B95] hover:bg-[#F2F3F5] transition"
          @click="sendMessageFromPopover"
        >
          <MessageSquareText class="h-4 w-4" />
          <span class="text-[11.5px]">{{ $t('发消息') }}</span>
        </button>
        <button
          type="button"
          class="flex flex-col items-center justify-center gap-1 py-2.5 text-[#576B95] hover:bg-[#F2F3F5] transition"
          @click="nudgeFromPopover"
        >
          <Smile class="h-4 w-4" />
          <span class="text-[11.5px]">{{ $t('拍一拍') }}</span>
        </button>
      </div>
    </div>

    <!-- Group Member Hover Profile Card -->
    <div
      v-if="hoveredMember.visible && hoveredMember.member"
      class="fixed z-50"
      :style="{ left: `${hoveredMember.x}px`, top: `${hoveredMember.y}px` }"
      @mouseenter="cancelHideHoveredMember"
      @mouseleave="onMemberMouseLeave"
    >
      <UserProfileCard
        :user="hoveredMember.member"
        :closable="false"
        :show-message-btn="true"
        @send-message="openOrCreateDm($event); hoveredMember.visible = false"
      />
    </div>
  </main>
</template>

<script>
// Module-level scroll state so switching tabs (e.g. Tools <-> Messages) preserves per-session positions
const sessionScrollState = new Map()
</script>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import { t, currentLocale } from '../utils/i18n'
import {
  Monitor,
  MonitorUp,
  Building2,
  UserPlus,
  UserMinus,
  MoreHorizontal,
  User,
  AtSign,
  Smile,
  Image as ImageIcon,
  FolderOpen,
  FolderUp,
  Scissors,
  ChevronDown,
  ChevronsDown,
  MessageSquareText,
  Check,
  AlertCircle,
  Zap,
  Copy,
  Undo2,
  Quote,
  Forward,
  Heart,
  Pencil,
  Trash2,
  Pin,
  Download,
  CheckSquare
} from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import WindowControls from './WindowControls.vue'
import MessageBody from './MessageBody.vue'
import UserProfileCard from './UserProfileCard.vue'
import ContactDetailPane from './ContactDetailPane.vue'
import { useImStore } from '../stores/useImStore'
import appIconUrl from '../assets/app-icon.png'
import { formatMessageTime, shouldShowTimestamp, formatFileSize } from '../utils/time'
import { useResizable } from '../utils/resizable'
import { EMOJI_CATALOG, EMOJI_CATEGORIES, COLOR_EMOJI_MAP, splitTextWithColorEmojis, getEmojiAnimClass } from '../utils/colorEmojis'
import { isVersionOlderThan, MIN_FEATURE_COMPAT_VERSION } from '../utils/version'

const {
  state,
  activeSession,
  selectedContact,
  getPeerForDm,
  getSessionTitle,
  getSenderDisplayName,
  getSessionMessages,
  loadMoreSessionMessages,
  getContactById,
  getContactDisplayName,
  sendMessage,
  resendMessage,
  sendTypingStatus,
  recallMessage,
  deleteMessage,
  togglePinGroupMessage,
  openOrCreateDm,
  clearSessionMention,
  sendNudge,
  silentRecallNudge,
  setContactRemark,
  requestRemoteControl,
  inviteRemoteAssist,
  openSettings,
  removeMemberFromGroup,
  dissolveGroup,
  leaveGroup,
  updateGroupAnnouncement,
  updateGroupName,
  uploadGroupFile,
  downloadGroupFile,
  deleteGroupFile,
  requestGroupSync,
  setSessionDraft,
  getSessionDraft,
  showToast,
  addFavoriteSticker,
  removeFavoriteSticker,
  moveFavoriteStickerToTop,
  addPendingImage,
  removePendingImage,
  clearPendingImages,
  addPendingFile,
  removePendingFile,
  clearPendingFiles
} = useImStore()

function onContactDetailNudge(contact) {
  if (!contact) return
  const sid = openOrCreateDm(contact)
  if (sid) sendNudge(contact, sid)
}

const {
  size: inputHeight,
  isResizing: isResizingInput,
  startResize: startResizeInput
} = useResizable({
  storageKey: 'nvv_input_height',
  defaultSize: 165,
  min: 120,
  max: 440,
  axis: 'y',
  direction: -1
})

const {
  size: groupSidebarWidth,
  isResizing: isResizingGroupSidebar,
  startResize: startResizeGroupSidebar
} = useResizable({
  storageKey: 'nvv_group_sidebar_width',
  defaultSize: 220,
  min: 180,
  max: 380,
  axis: 'x',
  direction: -1
})

const {
  size: announcementMaxHeight,
  startResize: startResizeAnnouncement
} = useResizable({
  storageKey: 'nvv_announcement_max_height',
  defaultSize: 110,
  min: 48,
  max: 280,
  axis: 'y',
  direction: 1
})

const showDmProfileCard = ref(false)
const editingGroupName = ref(false)
const groupNameDraft = ref('')
const groupNameInputRef = ref(null)
const groupSidebarTab = ref('members')
const groupFileInputRef = ref(null)
const hoveredMember = ref({
  visible: false,
  x: 0,
  y: 0,
  member: null
})
let hoverHideTimer = null
const memberMenuRef = ref(null)
const contextMenuRef = ref(null)

const draftText = ref('')
const showEmojiPicker = ref(false)
const emojiPickerRef = ref(null)
const hoveredEmoji = ref(null)
const hoveredEmojiPos = ref({ left: 0, top: 0 })
const hoveredSticker = ref(null)
const hoveredStickerPos = ref({ left: 0, top: 0 })
const stickerMenu = ref({ visible: false, x: 0, y: 0, index: -1 })
const emojiTab = ref('basic')
const RECENT_EMOJI_KEY = 'nvv_recent_emojis_v1'

function loadRecentEmojiKeys() {
  try {
    const raw = localStorage.getItem(RECENT_EMOJI_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(0, 16) : []
  } catch {
    return []
  }
}

const recentEmojiKeys = ref(loadRecentEmojiKeys())
const recentEmojiItems = computed(() =>
  recentEmojiKeys.value
    .map((k) => EMOJI_CATALOG.find((e) => e.token === k || e.char === k))
    .filter(Boolean)
)

function recordRecentEmoji(item) {
  const key = typeof item === 'object' ? item?.token || item?.char : item
  if (!key) return
  recentEmojiKeys.value = [key, ...recentEmojiKeys.value.filter((x) => x !== key)].slice(0, 16)
  try {
    localStorage.setItem(RECENT_EMOJI_KEY, JSON.stringify(recentEmojiKeys.value))
  } catch {
    // ignore
  }
}
const showScreenshotMenu = ref(false)
const showRemoteMenu = ref(false)

function onEmojiHover(event, item) {
  hoveredEmoji.value = item
  const pickerEl = emojiPickerRef.value
  const btnEl = event?.currentTarget
  if (!pickerEl || !btnEl) return
  const pickerRect = pickerEl.getBoundingClientRect()
  const btnRect = btnEl.getBoundingClientRect()
  const cardW = 100
  const cardH = 106
  const rawLeft = btnRect.left - pickerRect.left + btnRect.width / 2 - cardW / 2
  const left = Math.max(8, Math.min(pickerRect.width - cardW - 8, rawLeft))
  const aboveTop = btnRect.top - pickerRect.top - cardH - 6
  const top = aboveTop >= -36 ? aboveTop : btnRect.bottom - pickerRect.top + 6
  hoveredEmojiPos.value = { left: Math.round(left), top: Math.round(top) }
}

function onStickerHover(event, sticker) {
  hoveredSticker.value = sticker
  const pickerEl = emojiPickerRef.value
  const cellEl = event?.currentTarget
  if (!pickerEl || !cellEl) return
  const pickerRect = pickerEl.getBoundingClientRect()
  const cellRect = cellEl.getBoundingClientRect()
  const cardW = 164
  const cardH = 164
  const rawLeft = cellRect.left - pickerRect.left + cellRect.width / 2 - cardW / 2
  const left = Math.max(8, Math.min(pickerRect.width - cardW - 8, rawLeft))
  const aboveTop = cellRect.top - pickerRect.top - cardH - 8
  const top = aboveTop >= -120 ? aboveTop : cellRect.bottom - pickerRect.top + 8
  hoveredStickerPos.value = { left: Math.round(left), top: Math.round(top) }
}

function openStickerMenu(e, index) {
  hoveredSticker.value = null
  stickerMenu.value = {
    visible: true,
    x: Math.max(8, Math.min(e.clientX, window.innerWidth - 124)),
    y: Math.max(8, Math.min(e.clientY, window.innerHeight - 90)),
    index
  }
}

function handleMoveStickerToTop() {
  const idx = stickerMenu.value.index
  stickerMenu.value.visible = false
  if (idx > 0) moveFavoriteStickerToTop(idx)
}

function handleDeleteSticker() {
  const idx = stickerMenu.value.index
  stickerMenu.value.visible = false
  if (idx >= 0) removeFavoriteSticker(idx)
}
const showGroupMoreMenu = ref(false)
const editingAnnouncement = ref(false)
const announcementDraft = ref('')
const confirmDissolve = ref(false)
const confirmLeave = ref(false)
const readStatusMsg = ref(null)
const readPanelTab = ref('unread')
const showMentionPicker = ref(false)
const mentionQuery = ref('')
const mentionActiveIndex = ref(0)
const replyingTo = ref(null)
const highlightedMsgId = ref('')
const selectedMsg = ref(null)
const multiSelectMode = ref(false)
const selectedMsgIds = ref([])
const copiedChatMsg = ref(null)
const nudgedUserId = ref('')
const nowTick = ref(Date.now())
let nudgeTickTimer = null
let avatarClickTimer = null
let nudgeShakeTimer = null
let highlightTimer = null
let lastShakeSentAt = 0

const avatarPopoverRef = ref(null)
const avatarPopover = ref({
  visible: false,
  x: 0,
  y: 0,
  contact: null
})
const editingPopoverRemark = ref(false)
const popoverRemarkDraft = ref('')

const avatarPopoverCommonGroups = computed(() => {
  const c = avatarPopover.value.contact
  if (!c) return 0
  return state.sessions.filter(
    (s) =>
      s.type === 'group' &&
      !s.hidden &&
      Array.isArray(s.memberIds) &&
      s.memberIds.includes(c.id) &&
      s.memberIds.includes(state.currentUser.id)
  ).length
})

const memberMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  member: null,
  source: 'group'
})
const isDragging = ref(false)
const showScrollToBottomBtn = ref(false)
const messageContainerRef = ref(null)
const messageListContentRef = ref(null)
const textareaRef = ref(null)
const imageInputRef = ref(null)
const fileInputRef = ref(null)
const folderInputRef = ref(null)
const stickerInputRef = ref(null)

const contextMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  msg: null
})

const sessionTitle = computed(() => getSessionTitle(activeSession.value))
const peerContact = computed(() => getPeerForDm(activeSession.value))
const activeTypingText = computed(() => {
  if (!state.enableTypingIndicator || !activeSession.value || activeSession.value.type !== 'dm') return ''
  const map = state.typingBySession[activeSession.value.id]
  if (!map) return ''
  const now = Date.now()
  const active = Object.values(map).filter((v) => v && v.expiresAt > now)
  if (active.length === 0) return ''
  return t('对方正在输入...')
})
const groupFilesList = computed(() => activeSession.value?.groupFiles || [])
const peerVersionTip = computed(() => {
  const p = peerContact.value
  if (!p || !p.online || p.protocol === 'ipmsg' || String(p.id || '').startsWith('ipmsg-')) return null
  if (!p.appVersion || isVersionOlderThan(p.appVersion, MIN_FEATURE_COMPAT_VERSION)) {
    return {
      label: '对方版本较低',
      detail: `对方当前版本 ${p.appVersion ? 'v' + p.appVersion : '未知（旧版）'}，部分新特性或特效可能无法展示，建议升级`
    }
  }
  if (state.currentUser.appVersion && isVersionOlderThan(state.currentUser.appVersion, p.appVersion)) {
    return {
      label: `对方已用 v${p.appVersion}`,
      detail: `当前客户端版本 v${state.currentUser.appVersion} 低于对方版本，建议升级以获得完整体验`
    }
  }
  return null
})

function getSenderAvatar(senderId) {
  if (!senderId) return ''
  if (senderId === state.currentUser.id) return state.currentUser.avatar || ''
  return getContactById(senderId)?.avatar || ''
}

function onPickGroupFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file || !activeSession.value) return
  uploadGroupFile(activeSession.value.id, file)
}
const activeMessages = computed(() =>
  activeSession.value ? getSessionMessages(activeSession.value.id) : []
)

const visibleMsgCount = ref(80)
const visibleMessages = computed(() => {
  const list = activeMessages.value
  if (list.length <= visibleMsgCount.value) return list
  return list.slice(list.length - visibleMsgCount.value)
})
const hasOlderMessages = computed(() => {
  if (activeMessages.value.length > visibleMessages.value.length) return true
  const sid = activeSession.value?.id
  return Boolean(sid && state.sessionHistoryMeta[sid]?.hasMore)
})

const olderMessagesRemainingCount = computed(() => {
  const sid = activeSession.value?.id
  const total = Math.max(
    activeMessages.value.length,
    (sid && state.sessionHistoryMeta[sid]?.totalCount) || 0
  )
  return Math.max(0, total - visibleMessages.value.length)
})

async function loadOlderMessages() {
  const container = messageContainerRef.value
  const prevHeight = container ? container.scrollHeight : 0
  const sid = activeSession.value?.id
  if (sid && activeMessages.value.length <= visibleMsgCount.value && state.sessionHistoryMeta[sid]?.hasMore) {
    await loadMoreSessionMessages(sid, 80)
  }
  visibleMsgCount.value += 80
  const token = beginProgrammaticScroll(120)
  nextTick(() => {
    if (container && activeSession.value?.id === sid) {
      const diff = container.scrollHeight - prevHeight
      if (diff > 0) container.scrollTop += diff
      const snap = captureScrollSnapshot(sid)
      if (snap) sessionScrollState.set(sid, snap)
    }
    requestAnimationFrame(() => endProgrammaticScroll(token))
  })
}

const groupOwnerId = computed(() => {
  if (!activeSession.value || activeSession.value.type !== 'group') return ''
  return activeSession.value.ownerId || activeSession.value.memberIds?.[0] || ''
})

const isGroupOwner = computed(() => groupOwnerId.value === state.currentUser.id)

const groupMembers = computed(() => {
  if (!activeSession.value || activeSession.value.type !== 'group') return []
  return (activeSession.value.memberIds || []).map((id) => {
    if (id === state.currentUser.id) {
      return { ...state.currentUser, online: true }
    }
    return getContactById(id) || { id, name: id, avatarColor: '#2F7CF6', online: false }
  })
})

const readStatusLists = computed(() => {
  if (!readStatusMsg.value || activeSession.value?.type !== 'group') {
    return { read: [], unread: [] }
  }
  const readSet = new Set(readStatusMsg.value.readBy || [])
  const others = groupMembers.value.filter((m) => m.id !== state.currentUser.id)
  return {
    read: others.filter((m) => readSet.has(m.id)),
    unread: others.filter((m) => !readSet.has(m.id))
  }
})

function getGroupReadCount(msg) {
  const others = groupMembers.value.filter((m) => m.id !== state.currentUser.id)
  const readSet = new Set(msg?.readBy || [])
  return others.filter((m) => readSet.has(m.id)).length
}

function isGroupAllRead(msg) {
  const others = groupMembers.value.filter((m) => m.id !== state.currentUser.id)
  if (others.length === 0) return false
  const readSet = new Set(msg?.readBy || [])
  return others.every((m) => readSet.has(m.id))
}

function getGroupUnreadCount(msg) {
  const others = groupMembers.value.filter((m) => m.id !== state.currentUser.id)
  const readSet = new Set(msg?.readBy || [])
  return others.filter((m) => !readSet.has(m.id)).length
}

function openReadStatusPanel(msg) {
  readStatusMsg.value = msg
  readPanelTab.value = getGroupUnreadCount(msg) > 0 ? 'unread' : 'read'
}

const mentionCandidates = computed(() => {
  if (!activeSession.value || activeSession.value.type !== 'group') return []
  const q = mentionQuery.value.trim().toLowerCase()
  const list = [
    { id: 'all', name: '所有人', isAll: true },
    ...groupMembers.value
      .filter((m) => m.id !== state.currentUser.id)
      .map((m) => ({ ...m, name: getContactDisplayName(m) }))
  ]
  if (!q) return list
  return list.filter((m) => (m.name || '').toLowerCase().includes(q))
})

let programmaticScrollToken = 0
let isProgrammaticScroll = false
let programmaticScrollTimer = null
let contentResizeObserver = null

function beginProgrammaticScroll(durationMs = 160) {
  programmaticScrollToken += 1
  const token = programmaticScrollToken
  isProgrammaticScroll = true
  if (programmaticScrollTimer) clearTimeout(programmaticScrollTimer)
  programmaticScrollTimer = setTimeout(() => {
    if (token === programmaticScrollToken) {
      isProgrammaticScroll = false
      programmaticScrollTimer = null
    }
  }, durationMs)
  return token
}

function endProgrammaticScroll(token) {
  if (token !== programmaticScrollToken) return
  isProgrammaticScroll = false
  if (programmaticScrollTimer) {
    clearTimeout(programmaticScrollTimer)
    programmaticScrollTimer = null
  }
}

function onUserScrollIntent() {
  if (isProgrammaticScroll) {
    isProgrammaticScroll = false
    if (programmaticScrollTimer) {
      clearTimeout(programmaticScrollTimer)
      programmaticScrollTimer = null
    }
  }
}

function captureScrollSnapshot(sid) {
  const el = messageContainerRef.value
  if (!el || !sid) return null
  const distanceFromBottom = Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight)
  const isAtBottom = distanceFromBottom <= 40
  if (isAtBottom) {
    return {
      isAtBottom: true,
      anchorMsgId: null,
      anchorOffset: 0,
      distanceFromBottom: 0,
      scrollTop: el.scrollTop,
      visibleMsgCount: visibleMsgCount.value
    }
  }
  const containerRect = el.getBoundingClientRect()
  const items = el.querySelectorAll('[data-msg-item]')
  let anchorMsgId = null
  let anchorOffset = 0
  for (const item of items) {
    const rect = item.getBoundingClientRect()
    if (rect.bottom > containerRect.top + 4) {
      anchorMsgId = item.getAttribute('data-msg-id') || null
      anchorOffset = rect.top - containerRect.top
      break
    }
  }
  return {
    isAtBottom: false,
    anchorMsgId,
    anchorOffset,
    distanceFromBottom,
    scrollTop: el.scrollTop,
    visibleMsgCount: visibleMsgCount.value
  }
}

function scrollToBottom(targetSid) {
  const sid = targetSid || activeSession.value?.id
  if (sid) {
    sessionScrollState.set(sid, {
      isAtBottom: true,
      anchorMsgId: null,
      anchorOffset: 0,
      distanceFromBottom: 0,
      scrollTop: 0,
      visibleMsgCount: visibleMsgCount.value
    })
  }
  showScrollToBottomBtn.value = false
  const token = beginProgrammaticScroll(180)
  nextTick(() => {
    if (sid && activeSession.value?.id !== sid) return
    const el = messageContainerRef.value
    if (el) {
      el.scrollTop = el.scrollHeight
      requestAnimationFrame(() => {
        if (token !== programmaticScrollToken) return
        if (sid && activeSession.value?.id !== sid) return
        if (messageContainerRef.value) {
          messageContainerRef.value.scrollTop = messageContainerRef.value.scrollHeight
        }
        requestAnimationFrame(() => endProgrammaticScroll(token))
      })
    } else {
      endProgrammaticScroll(token)
    }
  })
}

function onMessageScroll() {
  const el = messageContainerRef.value
  const sid = activeSession.value?.id
  if (!el || !sid || isProgrammaticScroll) return
  const snap = captureScrollSnapshot(sid)
  if (snap) {
    sessionScrollState.set(sid, snap)
    showScrollToBottomBtn.value = !snap.isAtBottom && snap.distanceFromBottom > 120
  }
}

function jumpToLatestPosition() {
  scrollToBottom(activeSession.value?.id)
}

function jumpToMentionMessage() {
  if (!activeSession.value?.mentionMessageId) return
  const targetId = activeSession.value.mentionMessageId
  clearSessionMention(activeSession.value.id)
  jumpToMessage(targetId)
}

function jumpToMessage(msgId) {
  if (!msgId) return
  const all = activeMessages.value
  const idx = all.findIndex((m) => m.id === msgId)
  if (idx === -1) {
    showToast('未找到原消息（可能已被清理）')
    return
  }
  const needed = all.length - idx
  if (needed > visibleMsgCount.value) {
    visibleMsgCount.value = needed + 10
  }
  nextTick(() => {
    const el = document.getElementById(`msg-${msgId}`)
    if (!el) {
      showToast('未找到原消息（可能已被清理）')
      return
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    highlightedMsgId.value = msgId
    if (highlightTimer) clearTimeout(highlightTimer)
    highlightTimer = setTimeout(() => {
      highlightedMsgId.value = ''
    }, 1800)
  })
}

function restoreSessionScrollPosition(sid) {
  if (!sid) return
  const saved = sessionScrollState.get(sid)
  if (!saved || saved.isAtBottom) {
    scrollToBottom(sid)
    return
  }

  let targetVisible = Math.max(80, saved.visibleMsgCount || 80)
  if (saved.anchorMsgId) {
    const all = activeMessages.value
    const idx = all.findIndex((m) => m.id === saved.anchorMsgId)
    if (idx !== -1) {
      const needed = all.length - idx + 10
      if (needed > targetVisible) targetVisible = needed
    }
  }
  visibleMsgCount.value = targetVisible

  const token = beginProgrammaticScroll(200)
  const applyAnchorScroll = () => {
    const el = messageContainerRef.value
    if (!el || activeSession.value?.id !== sid) return
    let applied = false
    if (saved.anchorMsgId) {
      const anchorEl = document.getElementById(`msg-${saved.anchorMsgId}`)
      if (anchorEl && el.contains(anchorEl)) {
        const containerRect = el.getBoundingClientRect()
        const anchorRect = anchorEl.getBoundingClientRect()
        el.scrollTop += (anchorRect.top - containerRect.top) - (saved.anchorOffset || 0)
        applied = true
      }
    }
    if (!applied) {
      if (typeof saved.distanceFromBottom === 'number') {
        el.scrollTop = Math.max(0, el.scrollHeight - el.clientHeight - saved.distanceFromBottom)
      } else {
        el.scrollTop = saved.scrollTop || 0
      }
    }
    const dist = Math.max(0, el.scrollHeight - el.scrollTop - el.clientHeight)
    showScrollToBottomBtn.value = dist > 120
  }

  nextTick(() => {
    if (token !== programmaticScrollToken || activeSession.value?.id !== sid) return
    applyAnchorScroll()
    requestAnimationFrame(() => {
      if (token !== programmaticScrollToken || activeSession.value?.id !== sid) return
      applyAnchorScroll()
      requestAnimationFrame(() => endProgrammaticScroll(token))
    })
  })
}

watch(
  () => activeMessages.value.length,
  (newLen, oldLen) => {
    if (state.activeNav === 'messages' && activeSession.value) {
      const sid = activeSession.value.id
      const saved = sessionScrollState.get(sid)
      if (!saved || saved.isAtBottom) {
        showScrollToBottomBtn.value = false
        scrollToBottom(sid)
      } else {
        if (typeof oldLen === 'number' && newLen > oldLen && newLen > visibleMsgCount.value) {
          visibleMsgCount.value += newLen - oldLen
        }
        showScrollToBottomBtn.value = true
      }
    }
  }
)

watch(
  () => state.activeNav,
  (newNav) => {
    if (newNav === 'messages' && activeSession.value) {
      restoreSessionScrollPosition(activeSession.value.id)
    }
  }
)

watch(
  () => state.scrollToBottomRequest?.ts,
  (ts) => {
    if (!ts) return
    const reqSid = state.scrollToBottomRequest?.sessionId
    if (!reqSid || reqSid === activeSession.value?.id) {
      const sid = activeSession.value?.id || reqSid
      scrollToBottom(sid)
      setTimeout(() => {
        if (activeSession.value?.id === sid && state.activeNav === 'messages') {
          const saved = sessionScrollState.get(sid)
          if (!saved || saved.isAtBottom) {
            scrollToBottom(sid)
          }
        }
      }, 90)
    }
  }
)

watch(
  () => state.activeSessionId,
  (newId, oldId) => {
    if (oldId) {
      setSessionDraft(oldId, draftText.value, replyingTo.value)
      if (!isProgrammaticScroll) {
        const snap = captureScrollSnapshot(oldId)
        if (snap) {
          sessionScrollState.set(oldId, snap)
        }
      }
    }
    beginProgrammaticScroll(200)
    const nextDraft = getSessionDraft(newId)
    visibleMsgCount.value = 80
    draftText.value = nextDraft.text || ''
    replyingTo.value = nextDraft.quote || null
    showMentionPicker.value = false
    readStatusMsg.value = null
    editingAnnouncement.value = false
    editingGroupName.value = false
    multiSelectMode.value = false
    selectedMsgIds.value = []
    showDmProfileCard.value = false
    hoveredMember.value.visible = false
    confirmDissolve.value = false
    showGroupMoreMenu.value = false

    restoreSessionScrollPosition(newId)
  }
)

watch([draftText, replyingTo], ([txt, quote]) => {
  if (state.activeSessionId) {
    setSessionDraft(state.activeSessionId, txt, quote)
  }
  const el = textareaRef.value
  if (el && serializeEditorToText(el) !== txt) {
    setEditorFromText(txt)
  }
})

const isGroupSession = computed(() => activeSession.value?.type === 'group')

const composerPlaceholder = computed(() => {
  if (state.pendingImages.length > 0 || state.pendingFiles.length > 0) {
    return '可继续输入文字，Backspace 删除附件，Enter 发送'
  }
  return activeSession.value?.type === 'group'
    ? '输入消息，输入 @ 可提醒群成员，Enter 发送，Shift+Enter 换行'
    : t('输入消息，Enter 发送，Shift+Enter 换行，Ctrl+V 可直接粘贴图片/截图/文件')
})

function focusComposer() {
  textareaRef.value?.focus()
}

watch(isGroupSession, (nowGroup, prevGroup) => {
  if (nowGroup === prevGroup) return
  const delta = nowGroup ? groupSidebarWidth.value : -groupSidebarWidth.value
  if (delta !== 0 && window.electronAPI?.expandWindow) {
    window.electronAPI.expandWindow(delta)
  }
})

function triggerAvatarNudgeShake(targetId) {
  if (!targetId || !state.enableNudgeAnimation) return
  nudgedUserId.value = ''
  requestAnimationFrame(() => {
    nudgedUserId.value = targetId
  })
  if (nudgeShakeTimer) clearTimeout(nudgeShakeTimer)
  nudgeShakeTimer = setTimeout(() => {
    if (nudgedUserId.value === targetId) nudgedUserId.value = ''
  }, 650)
}

function flushPendingNudgeForActiveSession() {
  const sid = activeSession.value?.id
  if (!sid) return
  const pendingId = state.pendingNudgeBySession?.[sid]
  if (pendingId && typeof document !== 'undefined' && document.hasFocus()) {
    delete state.pendingNudgeBySession[sid]
    triggerAvatarNudgeShake(pendingId)
  }
}

watch(
  () => state.lastNudgeTs,
  (val) => {
    if (!val) return
    let targetId = state.lastNudgeTargetId || ''
    if (!targetId && state.lastNudgeTargetName) {
      if (state.lastNudgeTargetName === state.currentUser.name) {
        targetId = state.currentUser.id
      } else {
        const target = state.contacts.find(
          (c) => c.name === state.lastNudgeTargetName || getContactDisplayName(c) === state.lastNudgeTargetName
        )
        if (target) targetId = target.id
      }
    }
    const sid = state.lastNudgeSessionId || activeSession.value?.id
    if (targetId && sid === activeSession.value?.id && (typeof document === 'undefined' || document.hasFocus())) {
      if (state.pendingNudgeBySession?.[sid]) delete state.pendingNudgeBySession[sid]
      triggerAvatarNudgeShake(targetId)
    }
  }
)

watch(
  () => activeSession.value?.id,
  () => {
    nextTick(() => flushPendingNudgeForActiveSession())
  }
)

function shouldShowTime(idx) {
  const list = visibleMessages.value
  if (idx === 0) return true
  return shouldShowTimestamp(list[idx - 1].timestamp, list[idx].timestamp)
}

function getSenderName(senderId) {
  return getContactById(senderId)?.name || senderId
}

function getSenderColor(senderId) {
  return getContactById(senderId)?.avatarColor || '#2F7CF6'
}

function openAddMembers() {
  state.createChatPreset = 'add-to-session'
  state.showCreateChatModal = true
}

async function handleSendText() {
  const content = draftText.value.trim()
  const queue = state.pendingImages.slice()
  const fileQueue = state.pendingFiles.slice()
  if (!content && queue.length === 0 && fileQueue.length === 0) return

  const mentions = []
  if (content && activeSession.value?.type === 'group') {
    if (content.includes('@所有人')) mentions.push('all')
    for (const m of groupMembers.value) {
      const dName = getContactDisplayName(m)
      if (m.id !== state.currentUser.id && (content.includes(`@${m.name}`) || content.includes(`@${dName}`))) {
        mentions.push(m.id)
      }
    }
  }
  const quoteObj = replyingTo.value
    ? {
        id: replyingTo.value.id,
        senderName: getSenderDisplayName(replyingTo.value),
        msgType: replyingTo.value.msgType,
        isSticker: Boolean(replyingTo.value.isSticker),
        content: replyingTo.value.content,
        images: replyingTo.value.images,
        fileName: replyingTo.value.fileName
      }
    : null

  draftText.value = ''
  replyingTo.value = null
  clearPendingImages()
  clearPendingFiles()
  showEmojiPicker.value = false
  showMentionPicker.value = false

  // Single pasted file + optional caption -> send as one unified file message
  if (fileQueue.length === 1 && !fileQueue[0].isFolder && queue.length === 0) {
    const f = fileQueue[0]
    await sendMessage({
      msgType: 'file',
      content: content || f.dataUrl || '',
      filePath: f.filePath || '',
      fileName: f.fileName,
      fileSize: f.fileSize || 0,
      mimeType: f.mimeType || '',
      relativePath: f.relativePath || '',
      folderName: f.folderName || '',
      mentions,
      quote: quoteObj
    })
    scrollToBottom()
    return
  }

  if (queue.length === 1 && !content) {
    const img = queue[0]
    await sendMessage({
      msgType: 'image',
      content: img.dataUrl,
      fileName: img.fileName || `image-${Date.now()}.png`,
      mimeType: img.mimeType || 'image/png',
      quote: quoteObj
    })
  } else if (queue.length === 0 && content) {
    await sendMessage({
      msgType: 'text',
      content,
      mentions,
      quote: quoteObj
    })
  } else if (queue.length > 0) {
    await sendMessage({
      msgType: 'mixed',
      content,
      images: queue.map((img) => ({
        content: img.dataUrl,
        fileName: img.fileName || `image-${Date.now()}.png`,
        mimeType: img.mimeType || 'image/png'
      })),
      mentions,
      quote: quoteObj
    })
  }

  for (const f of fileQueue) {
    if (f.isFolder && Array.isArray(f.folderFiles)) {
      await sendFolderFilesList(f.folderName, f.folderFiles)
    } else {
      await sendMessage({
        msgType: 'file',
        content: f.dataUrl || '',
        filePath: f.filePath || '',
        fileName: f.fileName,
        fileSize: f.fileSize || 0,
        mimeType: f.mimeType || '',
        relativePath: f.relativePath || '',
        folderName: f.folderName || ''
      })
    }
  }
  scrollToBottom()
}

async function onPickSticker(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  if (file.size > 5 * 1024 * 1024) {
    showToast('收藏表情图片请小于 5MB')
    return
  }
  const dataUrl = await readFileAsDataUrl(file)
  addFavoriteSticker(dataUrl)
}

async function sendFavoriteSticker(dataUrl) {
  showEmojiPicker.value = false
  hoveredSticker.value = null
  const isGif = /^data:image\/gif/i.test(String(dataUrl)) || /\.gif($|\?)/i.test(String(dataUrl))
  const isWebp = /^data:image\/webp/i.test(String(dataUrl)) || /\.webp($|\?)/i.test(String(dataUrl))
  const ext = isGif ? 'gif' : isWebp ? 'webp' : 'png'
  const mime = isGif ? 'image/gif' : isWebp ? 'image/webp' : 'image/png'
  await sendMessage({
    msgType: 'image',
    content: dataUrl,
    fileName: `sticker-${Date.now()}.${ext}`,
    mimeType: mime,
    isSticker: true
  })
  scrollToBottom()
}

async function takeScreenshot(hideWindow = false) {
  showScreenshotMenu.value = false
  if (window.electronAPI?.captureScreen) {
    const res = await window.electronAPI.captureScreen({ hideWindow })
    if (!res?.ok) {
      showToast('截图失败，可使用 Ctrl+V 直接粘贴系统截图')
    }
  } else {
    showToast('网页版暂不支持直接截屏，请截图后按 Ctrl+V 粘贴')
  }
}

async function sendPendingImages() {
  if (state.pendingImages.length === 0) return
  const queue = state.pendingImages.slice()
  clearPendingImages()
  for (const img of queue) {
    await sendMessage({
      msgType: 'image',
      content: img.dataUrl,
      fileName: img.fileName || `image-${Date.now()}.png`,
      mimeType: img.mimeType || 'image/png'
    })
  }
  scrollToBottom()
}

function buildEmojiImgElement(char, svgUrl, label = '') {
  const img = document.createElement('img')
  img.src = svgUrl
  img.alt = char
  img.title = label || char
  img.className = 'composer-emoji'
  img.setAttribute('data-emoji', char)
  img.setAttribute('draggable', 'false')
  return img
}

function serializeEditorNode(node) {
  if (!node) return ''
  if (node.nodeType === Node.TEXT_NODE) {
    return node.nodeValue || ''
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''
  const tag = node.tagName
  if (tag === 'IMG') {
    return node.getAttribute('data-emoji') || node.getAttribute('alt') || ''
  }
  if (tag === 'BR') {
    return '\n'
  }
  let inner = ''
  const children = Array.from(node.childNodes)
  for (let i = 0; i < children.length; i++) {
    const child = children[i]
    if (child.nodeType === Node.ELEMENT_NODE && (child.tagName === 'DIV' || child.tagName === 'P')) {
      if (i > 0 || inner.length > 0) {
        if (!inner.endsWith('\n')) inner += '\n'
      }
      if (child.childNodes.length === 1 && child.firstChild?.tagName === 'BR') {
        if (i === 0 && inner.length === 0) inner += '\n'
      } else {
        inner += serializeEditorNode(child).replace(/\n$/, '')
      }
    } else {
      inner += serializeEditorNode(child)
    }
  }
  return inner
}

function serializeEditorToText(el) {
  if (!el) return ''
  return serializeEditorNode(el)
}

function buildFragmentFromText(text) {
  const frag = document.createDocumentFragment()
  const str = String(text || '')
  if (!str) return frag
  const segments = splitTextWithColorEmojis(str)
  for (const seg of segments) {
    if (seg.type === 'emoji' && seg.src) {
      frag.appendChild(buildEmojiImgElement(seg.value, seg.src, seg.label || seg.value))
    } else {
      const lines = seg.value.split('\n')
      for (let i = 0; i < lines.length; i++) {
        if (i > 0) frag.appendChild(document.createElement('br'))
        if (lines[i]) frag.appendChild(document.createTextNode(lines[i]))
      }
    }
  }
  return frag
}

function setEditorFromText(text) {
  const el = textareaRef.value
  if (!el) return
  el.innerHTML = ''
  if (text) {
    el.appendChild(buildFragmentFromText(text))
  }
}

function insertNodesAtCaret(el, nodes) {
  if (!el || !nodes || nodes.length === 0) return
  el.focus()
  const sel = window.getSelection()
  if (!sel) return
  let range
  if (sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).startContainer)) {
    range = sel.getRangeAt(0).cloneRange()
  } else {
    range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
  }
  range.deleteContents()
  let lastNode = null
  for (const node of nodes) {
    range.insertNode(node)
    range.setStartAfter(node)
    range.collapse(true)
    lastNode = node
  }
  if (lastNode) {
    const nextRange = document.createRange()
    nextRange.setStartAfter(lastNode)
    nextRange.collapse(true)
    sel.removeAllRanges()
    sel.addRange(nextRange)
  }
}

function getTextBeforeCaret(el) {
  if (!el) return draftText.value
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return serializeEditorToText(el)
  const activeRange = sel.getRangeAt(0)
  if (!el.contains(activeRange.startContainer)) return serializeEditorToText(el)
  const range = document.createRange()
  range.setStart(el, 0)
  range.setEnd(activeRange.startContainer, activeRange.startOffset)
  const box = document.createElement('div')
  box.appendChild(range.cloneContents())
  return serializeEditorNode(box)
}

function onTextareaInput() {
  const el = textareaRef.value
  if (el) {
    if (el.childNodes.length === 1 && el.firstChild?.tagName === 'BR') {
      el.innerHTML = ''
    }
    draftText.value = serializeEditorToText(el)
  }
  if (activeSession.value && draftText.value.trim().length > 0) {
    sendTypingStatus(activeSession.value.id)
  }
  if (activeSession.value?.type !== 'group') {
    showMentionPicker.value = false
    return
  }
  const before = getTextBeforeCaret(el)
  const match = before.match(/(?:^|\s)@([^@\s]*)$/)
  if (match) {
    mentionQuery.value = match[1]
    mentionActiveIndex.value = 0
    showMentionPicker.value = true
  } else {
    showMentionPicker.value = false
  }
}

function selectMentionCandidate(member) {
  const el = textareaRef.value
  const sel = window.getSelection()
  if (el && sel && sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).startContainer)) {
    const r = sel.getRangeAt(0)
    if (r.startContainer.nodeType === Node.TEXT_NODE) {
      const nodeText = r.startContainer.nodeValue || ''
      const before = nodeText.slice(0, r.startOffset)
      const m = before.match(/@([^@\s]*)$/)
      if (m) {
        const startIdx = r.startOffset - m[0].length
        const replacement = `@${member.name} `
        r.startContainer.nodeValue =
          nodeText.slice(0, startIdx) + replacement + nodeText.slice(r.startOffset)
        const nextRange = document.createRange()
        const nextPos = startIdx + replacement.length
        nextRange.setStart(r.startContainer, nextPos)
        nextRange.collapse(true)
        sel.removeAllRanges()
        sel.addRange(nextRange)
        draftText.value = serializeEditorToText(el)
        showMentionPicker.value = false
        nextTick(() => el.focus())
        return
      }
    }
  }
  const fullBefore = getTextBeforeCaret(el)
  const replaced = fullBefore.replace(/@([^@\s]*)$/, `@${member.name} `)
  const full = serializeEditorToText(el)
  const after = full.slice(fullBefore.length)
  draftText.value = replaced + after
  showMentionPicker.value = false
  nextTick(() => {
    setEditorFromText(draftText.value)
    if (el) {
      el.focus()
      const range = document.createRange()
      range.selectNodeContents(el)
      range.collapse(false)
      const s = window.getSelection()
      s?.removeAllRanges()
      s?.addRange(range)
    }
  })
}

function insertMentionName(name) {
  const el = textareaRef.value
  const textToInsert = `@${name} `
  if (!el) {
    draftText.value += textToInsert
    return
  }
  const before = getTextBeforeCaret(el)
  const needSpace = before.length > 0 && !/\s$/.test(before) ? ' ' : ''
  const finalInsert = needSpace + textToInsert
  insertNodesAtCaret(el, [document.createTextNode(finalInsert)])
  draftText.value = serializeEditorToText(el)
}

function openMemberMenu(e, member, source = 'group') {
  if (!member || member.id === state.currentUser.id) return
  hoveredMember.value.visible = false
  avatarPopover.value.visible = false
  memberMenu.value = {
    visible: true,
    x: Math.min(e.clientX, window.innerWidth - 155),
    y: Math.min(e.clientY, window.innerHeight - 180),
    member,
    source
  }
  nextTick(() => {
    const el = memberMenuRef.value
    if (!el) return
    const w = el.offsetWidth || 150
    const h = el.offsetHeight || 160
    memberMenu.value.x = Math.max(8, Math.min(e.clientX, window.innerWidth - w - 8))
    memberMenu.value.y = Math.max(8, Math.min(e.clientY, window.innerHeight - h - 8))
  })
}

function startEditGroupName() {
  if (!activeSession.value || activeSession.value.type !== 'group') return
  groupNameDraft.value = activeSession.value.name || ''
  editingGroupName.value = true
  nextTick(() => {
    groupNameInputRef.value?.focus()
    groupNameInputRef.value?.select()
  })
}

function saveGroupName() {
  if (!editingGroupName.value) return
  editingGroupName.value = false
  if (!activeSession.value || activeSession.value.type !== 'group') return
  const next = groupNameDraft.value.trim()
  if (next && next !== activeSession.value.name) {
    updateGroupName(activeSession.value.id, next)
  }
}

function onMemberMouseEnter(e, member) {
  if (!member) return
  cancelHideHoveredMember()
  const rect = e.currentTarget.getBoundingClientRect()
  const cardWidth = 290
  const cardHeight = 310
  const canPlaceRight = rect.right + 8 + cardWidth <= window.innerWidth - 8
  const x = canPlaceRight
    ? rect.right + 8
    : Math.max(8, rect.left - cardWidth - 8)
  const y = Math.max(8, Math.min(rect.top, window.innerHeight - cardHeight - 8))
  hoveredMember.value = {
    visible: true,
    x,
    y,
    member
  }
}

function cancelHideHoveredMember() {
  if (hoverHideTimer) {
    clearTimeout(hoverHideTimer)
    hoverHideTimer = null
  }
}

function onMemberMouseLeave() {
  cancelHideHoveredMember()
  hoverHideTimer = setTimeout(() => {
    hoveredMember.value.visible = false
  }, 120)
}

async function nudgeByMsg(msg) {
  if (!msg || !msg.senderId || msg.senderId === state.currentUser.id) return
  const contact = getContactById(msg.senderId) || {
    id: msg.senderId,
    name: msg.senderName || '内网同事',
    nudgeSuffix: ''
  }
  const ok = await sendNudge(contact, activeSession.value?.id)
  if (ok) {
    nudgedUserId.value = contact.id
    setTimeout(() => {
      if (nudgedUserId.value === contact.id) nudgedUserId.value = ''
    }, 650)
  }
}

async function sendWindowShake() {
  if (!activeSession.value || activeSession.value.type !== 'dm') return
  const now = Date.now()
  const elapsed = now - lastShakeSentAt
  if (elapsed < 30000) {
    const remainSec = Math.ceil((30000 - elapsed) / 1000)
    showToast(`抖动太频繁了，请 ${remainSec} 秒后再试`)
    return
  }
  lastShakeSentAt = now
  state.lastShakenAt = now
  if (window.electronAPI?.shakeWindow) {
    window.electronAPI.shakeWindow()
  }
  await sendMessage({ msgType: 'shake', content: '发送了一个窗口抖动' })
  scrollToBottom()
}

function startEditAnnouncement() {
  announcementDraft.value = activeSession.value?.announcement || ''
  editingAnnouncement.value = true
}

function saveAnnouncement() {
  if (!activeSession.value) return
  updateGroupAnnouncement(activeSession.value.id, announcementDraft.value)
  editingAnnouncement.value = false
}

function handleDissolveGroup() {
  if (!activeSession.value) return
  confirmDissolve.value = false
  showGroupMoreMenu.value = false
  dissolveGroup(activeSession.value.id)
}

function handleLeaveGroup() {
  if (!activeSession.value) return
  confirmLeave.value = false
  showGroupMoreMenu.value = false
  leaveGroup(activeSession.value.id)
}

function kickContextMember() {
  const m = memberMenu.value.member
  memberMenu.value.visible = false
  if (m && activeSession.value) {
    removeMemberFromGroup(activeSession.value.id, m.id)
  }
}

function nudgeContextMember() {
  const m = memberMenu.value.member
  memberMenu.value.visible = false
  if (m && activeSession.value) sendNudge(m, activeSession.value.id)
}

function canRecallNudge(msg) {
  return (
    msg &&
    msg.msgType === 'system' &&
    !msg.recalled &&
    msg.senderId === state.currentUser.id &&
    typeof msg.content === 'string' &&
    msg.content.includes('拍了拍') &&
    nowTick.value - (msg.timestamp || 0) <= 5000
  )
}

function handleSilentRecallNudge(msg) {
  if (!msg || !activeSession.value) return
  silentRecallNudge(activeSession.value.id, msg.id)
}

function resolveContactFromMsg(msg) {
  return (
    getContactById(msg.senderId) || {
      id: msg.senderId,
      name: msg.senderName || '内网同事',
      avatarColor: getSenderColor(msg.senderId),
      online: false
    }
  )
}

function handleAvatarClick(e, msg) {
  if (!msg || !msg.senderId || msg.senderId === state.currentUser.id) return
  if (avatarClickTimer) {
    clearTimeout(avatarClickTimer)
    avatarClickTimer = null
  }
  const rect = e.currentTarget?.getBoundingClientRect?.()
  const baseX = rect ? rect.right + 8 : e.clientX
  const baseY = rect ? rect.top : e.clientY
  avatarClickTimer = setTimeout(() => {
    avatarClickTimer = null
    closeOverlays()
    editingPopoverRemark.value = false
    const contact = resolveContactFromMsg(msg)
    avatarPopover.value = {
      visible: true,
      x: Math.max(8, Math.min(baseX, window.innerWidth - 300)),
      y: Math.max(8, Math.min(baseY, window.innerHeight - 310)),
      contact
    }
    nextTick(() => {
      const el = avatarPopoverRef.value
      if (!el) return
      const w = el.offsetWidth || 290
      const h = el.offsetHeight || 290
      avatarPopover.value.x = Math.max(8, Math.min(baseX, window.innerWidth - w - 8))
      avatarPopover.value.y = Math.max(8, Math.min(baseY, window.innerHeight - h - 8))
    })
  }, 220)
}

function handleAvatarDblClick(msg) {
  if (avatarClickTimer) {
    clearTimeout(avatarClickTimer)
    avatarClickTimer = null
  }
  avatarPopover.value.visible = false
  nudgeByMsg(msg)
}

function startEditPopoverRemark() {
  const c = avatarPopover.value.contact
  if (!c) return
  popoverRemarkDraft.value = state.contactRemarks?.[c.id] || ''
  editingPopoverRemark.value = true
}

function savePopoverRemark() {
  const c = avatarPopover.value.contact
  if (!c) return
  setContactRemark(c.id, popoverRemarkDraft.value)
  editingPopoverRemark.value = false
}

function sendMessageFromPopover() {
  const c = avatarPopover.value.contact
  avatarPopover.value.visible = false
  if (c) openOrCreateDm(c)
}

function nudgeFromPopover() {
  const c = avatarPopover.value.contact
  avatarPopover.value.visible = false
  if (c && activeSession.value) {
    sendNudge(c, activeSession.value.id)
  }
}

function openAvatarMenu(e, msg) {
  if (!msg || !msg.senderId || msg.senderId === state.currentUser.id) return
  avatarPopover.value.visible = false
  const contact = resolveContactFromMsg(msg)
  openMemberMenu(e, contact, 'avatar')
}

function viewMemberProfile() {
  const m = memberMenu.value.member
  memberMenu.value.visible = false
  if (m) state.profileModalUser = m
}

function sendMessageToMember() {
  const m = memberMenu.value.member
  memberMenu.value.visible = false
  if (m) openOrCreateDm(m)
}

function mentionContextMember() {
  const m = memberMenu.value.member
  memberMenu.value.visible = false
  if (m) insertMentionName(m.name)
}

function isCaretAtEditorStart(el) {
  if (!el) return false
  const sel = window.getSelection?.()
  if (!sel || sel.rangeCount === 0) return false
  const range = sel.getRangeAt(0)
  if (!range.collapsed || !el.contains(range.startContainer)) return false
  const pre = range.cloneRange()
  pre.selectNodeContents(el)
  pre.setEnd(range.startContainer, range.startOffset)
  return pre.toString().length === 0 && !pre.cloneContents().querySelector('img')
}

function onTextareaKeydown(e) {
  if (
    e.key === 'Backspace' &&
    (state.pendingFiles.length > 0 || state.pendingImages.length > 0) &&
    isCaretAtEditorStart(textareaRef.value)
  ) {
    e.preventDefault()
    if (state.pendingFiles.length > 0) {
      removePendingFile(state.pendingFiles[state.pendingFiles.length - 1].id)
    } else if (state.pendingImages.length > 0) {
      removePendingImage(state.pendingImages[state.pendingImages.length - 1].id)
    }
    return
  }
  if (showMentionPicker.value && mentionCandidates.value.length > 0) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      mentionActiveIndex.value = (mentionActiveIndex.value + 1) % mentionCandidates.value.length
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      mentionActiveIndex.value =
        (mentionActiveIndex.value - 1 + mentionCandidates.value.length) % mentionCandidates.value.length
      return
    }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault()
      selectMentionCandidate(mentionCandidates.value[mentionActiveIndex.value])
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      showMentionPicker.value = false
      return
    }
  }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleSendText()
  } else if (e.altKey && (e.key === 's' || e.key === 'S')) {
    e.preventDefault()
    handleSendText()
  }
}

const emojiCategory = ref('all')
const filteredBasicEmojis = computed(() =>
  emojiCategory.value === 'all'
    ? EMOJI_CATALOG
    : EMOJI_CATALOG.filter((e) => e.category === emojiCategory.value)
)

function insertEmoji(item) {
  const value = typeof item === 'string' ? item : item?.char || item?.token || ''
  if (!value) return
  recordRecentEmoji(item)
  const el = textareaRef.value
  if (!el) {
    draftText.value += value
    return
  }
  const src = (typeof item === 'object' && item?.src) || COLOR_EMOJI_MAP[value]
  const node = src
    ? buildEmojiImgElement(value, src, (typeof item === 'object' && item?.label) || value)
    : document.createTextNode(value)
  insertNodesAtCaret(el, [node])
  draftText.value = serializeEditorToText(el)
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

async function sendLocalFile(file) {
  if (!file) return
  const isSmallImage = file.type.startsWith('image/') && file.size <= 10 * 1024 * 1024
  const diskPath = window.electronAPI?.getFilePath ? window.electronAPI.getFilePath(file) : ''

  // Use zero-copy disk streaming in Electron for all non-image files or large files (>10MB)
  if (!isSmallImage && diskPath) {
    await sendMessage({
      msgType: 'file',
      content: '',
      filePath: diskPath,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type
    })
    scrollToBottom()
    return
  }

  const dataUrl = await readFileAsDataUrl(file)
  if (file.type.startsWith('image/')) {
    await sendMessage({
      msgType: 'image',
      content: dataUrl,
      fileName: file.name || 'screenshot.png',
      fileSize: file.size,
      mimeType: file.type
    })
  } else {
    await sendMessage({
      msgType: 'file',
      content: dataUrl,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type
    })
  }
  scrollToBottom()
}

async function onPickImage(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  await sendLocalFile(file)
}

async function onPickFile(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  await sendLocalFile(file)
}

function queueFolderSummary(folder) {
  if (!folder || !Array.isArray(folder.files) || folder.files.length === 0) {
    showToast(`文件夹「${folder?.folderName || ''}」内没有可发送的文件`)
    return
  }
  addPendingFile({
    isFolder: true,
    filePath: folder.folderPath || '',
    folderName: folder.folderName || '文件夹',
    fileName: folder.folderName || '文件夹',
    fileCount: folder.files.length,
    fileSize: folder.totalSize || 0,
    folderFiles: folder.files
  })
  if (folder.truncated) {
    showToast(`文件夹「${folder.folderName}」文件较多，已选取前 ${folder.files.length} 个文件，按 Enter 发送`)
  } else {
    showToast(`已添加文件夹「${folder.folderName}」（${folder.files.length} 个文件），按 Enter 发送`)
  }
  nextTick(() => textareaRef.value?.focus())
}

async function sendFolderFilesList(folderName, files) {
  if (!Array.isArray(files) || files.length === 0) return
  showToast(`正在发送文件夹「${folderName}」（共 ${files.length} 个文件）...`)
  for (const item of files) {
    let dataUrl = item.dataUrl || ''
    if (!item.filePath && !dataUrl && item.rawFile) {
      dataUrl = await readFileAsDataUrl(item.rawFile)
    }
    await sendMessage({
      msgType: 'file',
      content: dataUrl,
      filePath: item.filePath || '',
      fileName: item.fileName,
      fileSize: item.fileSize || 0,
      mimeType: item.mimeType || '',
      relativePath: item.relativePath || '',
      folderName: folderName || ''
    })
  }
  showToast(`已发送文件夹「${folderName}」（${files.length} 个文件）`)
}

async function pickFolderToSend() {
  if (window.electronAPI?.selectFolderForSend) {
    const res = await window.electronAPI.selectFolderForSend()
    if (!res || res.canceled) return
    queueFolderSummary(res)
    return
  }
  folderInputRef.value?.click()
}

async function onPickFolderWeb(e) {
  const rawList = Array.from(e.target.files || [])
  e.target.value = ''
  if (rawList.length === 0) return
  const firstRel = rawList[0].webkitRelativePath || rawList[0].name || '文件夹'
  const folderName = firstRel.split('/')[0] || '文件夹'
  const files = []
  let totalSize = 0
  for (const f of rawList.slice(0, 500)) {
    const diskPath = window.electronAPI?.getFilePath ? window.electronAPI.getFilePath(f) : ''
    files.push({
      filePath: diskPath,
      rawFile: diskPath ? null : f,
      fileName: f.name,
      fileSize: f.size || 0,
      mimeType: f.type || '',
      relativePath: f.webkitRelativePath || `${folderName}/${f.name}`
    })
    totalSize += f.size || 0
  }
  queueFolderSummary({ folderName, files, totalSize, truncated: rawList.length > 500 })
}

async function onPaste(e) {
  const files = Array.from(e.clipboardData?.files || [])
  if (files.length > 0) {
    e.preventDefault()
    for (const file of files) {
      if (file.type && file.type.startsWith('image/')) {
        const dataUrl = await readFileAsDataUrl(file)
        if (dataUrl) {
          addPendingImage({
            dataUrl,
            fileName: file.name || `image-${Date.now()}.png`,
            mimeType: file.type || 'image/png'
          })
        }
      } else {
        const diskPath = window.electronAPI?.getFilePath ? window.electronAPI.getFilePath(file) : ''
        const dataUrl = !diskPath ? await readFileAsDataUrl(file) : ''
        addPendingFile({
          filePath: diskPath,
          dataUrl,
          fileName: file.name,
          fileSize: file.size || 0,
          mimeType: file.type || ''
        })
      }
    }
    return
  }

  const items = Array.from(e.clipboardData?.items || [])
  const imageItems = items.filter((item) => item.type && item.type.startsWith('image/'))
  if (imageItems.length > 0) {
    e.preventDefault()
    for (const item of imageItems) {
      const file = item.getAsFile()
      if (file) {
        const dataUrl = await readFileAsDataUrl(file)
        if (dataUrl) {
          addPendingImage({
            dataUrl,
            fileName: file.name || `image-${Date.now()}.png`,
            mimeType: file.type || 'image/png'
          })
        }
      }
    }
    return
  }

  // When no plain text is in clipboard, check OS file clipboard (Explorer / UOS File Manager) or internal copied file/image
  const plainText = e.clipboardData?.getData('text/plain') || ''
  if (plainText) {
    e.preventDefault()
    const el = textareaRef.value
    if (el) {
      const frag = buildFragmentFromText(plainText)
      insertNodesAtCaret(el, Array.from(frag.childNodes))
      onTextareaInput()
    }
    return
  }
  if (!plainText) {
    if (window.electronAPI?.readClipboardFiles) {
      const clipFiles = await window.electronAPI.readClipboardFiles()
      if (Array.isArray(clipFiles) && clipFiles.length > 0) {
        e.preventDefault()
        const dirPaths = clipFiles.filter((f) => f.isDirectory).map((f) => f.path)
        const normalFiles = clipFiles.filter((f) => !f.isDirectory)
        for (const f of normalFiles) {
          addPendingFile({
            filePath: f.path,
            fileName: f.name,
            fileSize: f.size || 0
          })
        }
        if (dirPaths.length > 0 && window.electronAPI?.inspectPathsForSend) {
          const inspected = await window.electronAPI.inspectPathsForSend(dirPaths)
          for (const folder of inspected?.folders || []) {
            queueFolderSummary(folder)
          }
        }
        return
      }
    }
    if (copiedChatMsg.value && activeSession.value) {
      e.preventDefault()
      const m = copiedChatMsg.value
      if (m.msgType === 'image' && m.content) {
        addPendingImage({
          dataUrl: m.content,
          fileName: m.fileName || `image-${Date.now()}.png`,
          mimeType: m.mimeType || 'image/png'
        })
      } else if (m.msgType === 'file') {
        addPendingFile({
          filePath: m.savedLocalPath || m.filePath || '',
          dataUrl: m.content || '',
          fileName: m.fileName || '',
          fileSize: m.fileSize || 0,
          mimeType: m.mimeType || ''
        })
      } else {
        draftText.value += m.content || ''
      }
    }
  }
}

function onDragOver(e) {
  if (!activeSession.value) return
  const types = Array.from(e.dataTransfer?.types || [])
  if (types.includes('Files')) {
    isDragging.value = true
  }
}

function onDragLeave(e) {
  if (e.currentTarget.contains(e.relatedTarget)) return
  isDragging.value = false
}

async function onDropFile(e) {
  isDragging.value = false
  if (!activeSession.value) return
  const dropped = Array.from(e.dataTransfer?.files || [])
  if (dropped.length === 0) return

  if (window.electronAPI?.inspectPathsForSend && window.electronAPI?.getFilePath) {
    const pathPairs = dropped.map((file) => ({ file, diskPath: window.electronAPI.getFilePath(file) }))
    const diskPaths = pathPairs.map((p) => p.diskPath).filter(Boolean)
    if (diskPaths.length > 0) {
      const inspected = await window.electronAPI.inspectPathsForSend(diskPaths)
      const folderPathSet = new Set((inspected?.folders || []).map((fld) => fld.folderPath))
      for (const folder of inspected?.folders || []) {
        queueFolderSummary(folder)
      }
      for (const { file, diskPath } of pathPairs) {
        if (diskPath && folderPathSet.has(diskPath)) continue
        if (file.type && file.type.startsWith('image/')) {
          const dataUrl = await readFileAsDataUrl(file)
          if (dataUrl) {
            addPendingImage({
              dataUrl,
              fileName: file.name || `image-${Date.now()}.png`,
              mimeType: file.type || 'image/png'
            })
          }
        } else {
          await sendLocalFile(file)
        }
      }
      return
    }
  }

  for (const file of dropped) {
    if (file.type && file.type.startsWith('image/')) {
      const dataUrl = await readFileAsDataUrl(file)
      if (dataUrl) {
        addPendingImage({
          dataUrl,
          fileName: file.name || `image-${Date.now()}.png`,
          mimeType: file.type || 'image/png'
        })
      }
    } else {
      await sendLocalFile(file)
    }
  }
}

function canRecall(msg) {
  if (!msg || msg.recalled || msg.msgType === 'system') return false
  if (msg.senderId !== state.currentUser.id) return false
  return Date.now() - msg.timestamp <= 2 * 60 * 1000
}

function openContextMenu(e, msg) {
  if (!msg || msg.recalled || msg.msgType === 'system') return
  contextMenu.value = {
    visible: true,
    x: Math.min(e.clientX, window.innerWidth - 155),
    y: Math.min(e.clientY, window.innerHeight - 180),
    msg,
    targetImageUrl: '',
    targetImageName: ''
  }
  nextTick(() => {
    const el = contextMenuRef.value
    if (!el) return
    const w = el.offsetWidth || 150
    const h = el.offsetHeight || 160
    contextMenu.value.x = Math.max(8, Math.min(e.clientX, window.innerWidth - w - 8))
    contextMenu.value.y = Math.max(8, Math.min(e.clientY, window.innerHeight - h - 8))
  })
}

function openImageContextMenu({ event, msg, imageUrl, fileName }) {
  if (!msg || msg.recalled) return
  contextMenu.value = {
    visible: true,
    x: Math.min(event.clientX, window.innerWidth - 155),
    y: Math.min(event.clientY, window.innerHeight - 200),
    msg,
    targetImageUrl: imageUrl || '',
    targetImageName: fileName || 'image.png'
  }
  nextTick(() => {
    const el = contextMenuRef.value
    if (!el) return
    const w = el.offsetWidth || 150
    const h = el.offsetHeight || 180
    contextMenu.value.x = Math.max(8, Math.min(event.clientX, window.innerWidth - w - 8))
    contextMenu.value.y = Math.max(8, Math.min(event.clientY, window.innerHeight - h - 8))
  })
}

function quoteContextMessage() {
  if (contextMenu.value.msg) {
    replyingTo.value = contextMenu.value.msg
    nextTick(() => textareaRef.value?.focus())
  }
  contextMenu.value.visible = false
}

function forwardContextMessage() {
  if (contextMenu.value.msg) {
    state.forwardMode = 'individual'
    state.forwardTargetMsgs = []
    if (contextMenu.value.targetImageUrl && contextMenu.value.msg.msgType === 'mixed') {
      state.forwardTargetMsg = {
        ...contextMenu.value.msg,
        msgType: 'image',
        content: contextMenu.value.targetImageUrl,
        fileName: contextMenu.value.targetImageName || 'image.png'
      }
    } else {
      state.forwardTargetMsg = contextMenu.value.msg
    }
  }
  contextMenu.value.visible = false
}

function enterMultiSelectFromContext() {
  const msg = contextMenu.value.msg
  contextMenu.value.visible = false
  if (!msg) return
  multiSelectMode.value = true
  selectedMsgIds.value = [msg.id]
  selectedMsg.value = null
}

function toggleMsgSelection(msgId) {
  if (!msgId) return
  const idx = selectedMsgIds.value.indexOf(msgId)
  if (idx === -1) {
    selectedMsgIds.value.push(msgId)
  } else {
    selectedMsgIds.value.splice(idx, 1)
  }
}

function selectAllVisibleMessages() {
  selectedMsgIds.value = visibleMessages.value
    .filter((m) => m && !m.recalled && m.msgType !== 'system' && m.msgType !== 'shake')
    .map((m) => m.id)
}

function exitMultiSelect() {
  multiSelectMode.value = false
  selectedMsgIds.value = []
}

function startMultiForward(mode = 'individual') {
  if (selectedMsgIds.value.length === 0) return
  const idSet = new Set(selectedMsgIds.value)
  const picked = activeMessages.value.filter((m) => idSet.has(m.id))
  if (picked.length === 0) return
  state.forwardMode = mode
  state.forwardTargetMsg = null
  state.forwardTargetMsgs = picked
  exitMultiSelect()
}

function deleteSelectedMessages() {
  if (!activeSession.value || selectedMsgIds.value.length === 0) return
  for (const id of selectedMsgIds.value) {
    deleteMessage(activeSession.value.id, id)
  }
  showToast(`已删除 ${selectedMsgIds.value.length} 条消息`)
  exitMultiSelect()
}

function addContextImageToStickers() {
  const msg = contextMenu.value.msg
  const url = contextMenu.value.targetImageUrl || (msg?.msgType === 'image' ? msg.content : '')
  contextMenu.value.visible = false
  if (url) {
    addFavoriteSticker(url)
  }
}

function closeOverlays() {
  showEmojiPicker.value = false
  hoveredEmoji.value = null
  hoveredSticker.value = null
  stickerMenu.value.visible = false
  showScreenshotMenu.value = false
  showRemoteMenu.value = false
  showMentionPicker.value = false
  showGroupMoreMenu.value = false
  showDmProfileCard.value = false
  hoveredMember.value.visible = false
  avatarPopover.value.visible = false
  editingPopoverRemark.value = false
  contextMenu.value.visible = false
  memberMenu.value.visible = false
  selectedMsg.value = null
}

async function copyMessageAction(msg, overrideImageUrl = '', overrideImageName = '') {
  if (!msg) return false
  const imgUrl = overrideImageUrl || (msg.msgType === 'image' ? msg.content : '')
  if (imgUrl && (overrideImageUrl || msg.msgType === 'image')) {
    copiedChatMsg.value = {
      ...msg,
      msgType: 'image',
      content: imgUrl,
      fileName: overrideImageName || msg.fileName || `image-${Date.now()}.png`
    }
    const localPath = msg.savedLocalPath || msg.filePath || ''
    if (window.electronAPI?.writeClipboardImage) {
      await window.electronAPI.writeClipboardImage({
        dataUrl: imgUrl,
        filePath: localPath
      })
    } else if (localPath && window.electronAPI?.writeClipboardFile) {
      await window.electronAPI.writeClipboardFile(localPath)
    }
    showToast('已复制图片，可 Ctrl+V 粘贴到输入框')
    return true
  }
  if (msg.msgType === 'text' || msg.msgType === 'mixed') {
    const text = msg.content || ''
    if (text && navigator.clipboard) {
      await navigator.clipboard.writeText(text).catch(() => {})
      showToast('已复制到剪贴板')
      return true
    }
    return false
  }
  if (msg.msgType === 'file') {
    copiedChatMsg.value = { ...msg }
    const localPath = msg.savedLocalPath || msg.filePath
    if (localPath && window.electronAPI?.writeClipboardFile) {
      await window.electronAPI.writeClipboardFile(localPath)
    }
    showToast(`已复制文件「${msg.fileName || '文件'}」`)
    return true
  }
  return false
}

async function handleGlobalKeydown(e) {
  if (e.key === 'Escape') {
    if (multiSelectMode.value) {
      exitMultiSelect()
      return
    }
    closeOverlays()
    return
  }
  const activeTag = document.activeElement?.tagName?.toLowerCase()
  const isEditing = activeTag === 'input' || activeTag === 'textarea' || document.activeElement?.isContentEditable
  const hasTextSelection = Boolean(window.getSelection?.()?.toString())

  if ((e.ctrlKey || e.metaKey) && !isEditing && !hasTextSelection && selectedMsg.value) {
    const key = e.key.toLowerCase()
    if (key === 'c') {
      e.preventDefault()
      await copyMessageAction(selectedMsg.value)
    } else if (key === 'x') {
      e.preventDefault()
      const target = selectedMsg.value
      await copyMessageAction(target)
      if (canRecall(target) && activeSession.value) {
        recallMessage(activeSession.value.id, target.id)
        selectedMsg.value = null
      }
    }
  }
}

onMounted(() => {
  window.addEventListener('click', closeOverlays)
  window.addEventListener('contextmenu', closeOverlays)
  window.addEventListener('blur', closeOverlays)
  window.addEventListener('focus', flushPendingNudgeForActiveSession)
  window.addEventListener('keydown', handleGlobalKeydown)
  nudgeTickTimer = setInterval(() => {
    nowTick.value = Date.now()
  }, 1000)
  nextTick(() => {
    if (draftText.value) setEditorFromText(draftText.value)
    if (state.activeNav === 'messages' && activeSession.value) {
      restoreSessionScrollPosition(activeSession.value.id)
    }
    if (typeof ResizeObserver !== 'undefined') {
      contentResizeObserver = new ResizeObserver(() => {
        if (state.activeNav !== 'messages') return
        const sid = activeSession.value?.id
        const el = messageContainerRef.value
        if (!sid || !el) return
        const saved = sessionScrollState.get(sid)
        if (!saved || saved.isAtBottom) {
          if (el.scrollHeight - el.scrollTop - el.clientHeight > 2) {
            const token = beginProgrammaticScroll(80)
            el.scrollTop = el.scrollHeight
            requestAnimationFrame(() => endProgrammaticScroll(token))
          }
        }
      })
      if (messageListContentRef.value) contentResizeObserver.observe(messageListContentRef.value)
      if (messageContainerRef.value) contentResizeObserver.observe(messageContainerRef.value)
    }
    flushPendingNudgeForActiveSession()
  })
})

onUnmounted(() => {
  window.removeEventListener('click', closeOverlays)
  window.removeEventListener('contextmenu', closeOverlays)
  window.removeEventListener('blur', closeOverlays)
  window.removeEventListener('focus', flushPendingNudgeForActiveSession)
  window.removeEventListener('keydown', handleGlobalKeydown)
  if (nudgeTickTimer) clearInterval(nudgeTickTimer)
  if (avatarClickTimer) clearTimeout(avatarClickTimer)
  if (nudgeShakeTimer) clearTimeout(nudgeShakeTimer)
  if (programmaticScrollTimer) clearTimeout(programmaticScrollTimer)
  if (contentResizeObserver) {
    contentResizeObserver.disconnect()
    contentResizeObserver = null
  }
})

async function copyContextMessage() {
  await copyMessageAction(
    contextMenu.value.msg,
    contextMenu.value.targetImageUrl,
    contextMenu.value.targetImageName
  )
  contextMenu.value.visible = false
}

async function resendContextMessage() {
  const msg = contextMenu.value.msg
  contextMenu.value.visible = false
  if (msg && activeSession.value) {
    await resendMessage(activeSession.value.id, msg.id)
  }
}

function deleteContextMessage() {
  const msg = contextMenu.value.msg
  contextMenu.value.visible = false
  if (msg && activeSession.value) {
    deleteMessage(activeSession.value.id, msg.id)
  }
}

function pinContextMessage() {
  const msg = contextMenu.value.msg
  contextMenu.value.visible = false
  if (msg && activeSession.value?.type === 'group') {
    togglePinGroupMessage(activeSession.value.id, msg)
  }
}

async function copyIpAddress(ip) {
  if (!ip || !navigator.clipboard) return
  await navigator.clipboard.writeText(ip).catch(() => {})
  showToast(`已复制 IP：${ip}`)
}

async function openContextFileFolder() {
  const msg = contextMenu.value.msg
  contextMenu.value.visible = false
  const localPath = msg?.savedLocalPath || msg?.filePath
  if (!localPath) return
  if (window.electronAPI?.openPathInFolder) {
    const res = await window.electronAPI.openPathInFolder(localPath)
    if (res && !res.ok) {
      showToast(res.error || '文件或目录不存在')
    }
  } else {
    showToast('仅桌面端支持打开本地文件路径')
  }
}

async function saveContextFileAs() {
  const msg = contextMenu.value.msg
  const targetUrl = contextMenu.value.targetImageUrl
  const targetName = contextMenu.value.targetImageName
  contextMenu.value.visible = false
  if (!msg) return
  if (msg.msgType !== 'file' && msg.msgType !== 'image' && !targetUrl) return
  const sourcePath = msg.savedLocalPath || msg.filePath || ''
  const dataUrl = targetUrl || msg.content || ''
  const fileName = targetName || msg.fileName || (msg.msgType === 'image' || targetUrl ? `image-${Date.now()}.png` : 'file.bin')
  if (window.electronAPI?.saveFileAs) {
    const res = await window.electronAPI.saveFileAs({
      sourcePath,
      fileName,
      dataUrl
    })
    if (res?.ok && res.savedPath) {
      showToast(`已另存为：${res.savedPath}`)
    } else if (res && !res.canceled && res.error) {
      showToast(res.error)
    }
    return
  }
  const url = msg.fileUrl || dataUrl
  if (url) {
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
  }
}

function recallContextMessage() {
  const msg = contextMenu.value.msg
  contextMenu.value.visible = false
  if (msg && activeSession.value) {
    recallMessage(activeSession.value.id, msg.id)
  }
}

function reEditRecalledMessage(msg) {
  const text = msg.originalContent || msg.content || ''
  if (!text) return
  draftText.value = text
  if (msg.quote) {
    replyingTo.value = msg.quote
  }
  nextTick(() => {
    textareaRef.value?.focus()
  })
}
</script>

<style scoped>
@keyframes nudge-shake {
  0%, 100% { transform: translateX(0) rotate(0deg); }
  20% { transform: translateX(-5px) rotate(-6deg); }
  40% { transform: translateX(5px) rotate(6deg); }
  60% { transform: translateX(-4px) rotate(-4deg); }
  80% { transform: translateX(4px) rotate(4deg); }
}
.nudge-shake {
  animation: nudge-shake 0.55s ease-in-out;
}
:deep(img) {
  -webkit-user-drag: none;
  user-drag: none;
}
.rich-chat-editor:empty::before {
  content: attr(data-placeholder);
  color: #BBBFC4;
  pointer-events: none;
}
.rich-chat-editor :deep(img.composer-emoji),
.rich-chat-editor img.composer-emoji {
  display: inline-block;
  width: 20px;
  height: 20px;
  vertical-align: -4px;
  margin: 0 1px;
  pointer-events: none;
}
</style>
