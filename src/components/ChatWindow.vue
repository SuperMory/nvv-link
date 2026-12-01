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
        松开鼠标即可发送图片或本地文件
      </div>
    </div>

    <!-- Unselected Empty State -->
    <template v-if="!activeSession">
      <div class="flex h-[40px] shrink-0 items-center justify-end px-2 app-drag">
        <WindowControls />
      </div>
      <div class="flex flex-1 items-center justify-center">
        <!-- Minimalist WeCom-style Light Grey Bubble Logo -->
        <svg
          class="h-24 w-24 text-[#E3E5E9]"
          viewBox="0 0 100 100"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M50 16C28.46 16 11 30.86 11 49.2C11 59.58 16.58 68.84 25.35 74.92L21.5 86.5L35.42 80.12C39.96 81.6 44.88 82.4 50 82.4C71.54 82.4 89 67.54 89 49.2C89 30.86 71.54 16 50 16Z"
            stroke="currentColor"
            stroke-width="6.5"
            stroke-linejoin="round"
          />
        </svg>
      </div>
    </template>

    <!-- Active Chat State (3-part vertical layout) -->
    <template v-else>
      <!-- 1. Top Title Bar -->
      <header
        class="flex h-[56px] shrink-0 items-center justify-between border-b border-[#E5E6EB] bg-[#F5F6F7] px-5 app-drag"
      >
        <div class="flex items-center gap-2 min-w-0 app-no-drag">
          <h2 class="truncate text-[16px] font-semibold text-[#1F2329]">
            {{ sessionTitle }}
          </h2>

          <template v-if="activeSession.type === 'dm'">
            <Monitor
              class="h-4 w-4 shrink-0"
              :class="peerContact?.online ? 'text-[#2B7CD3]' : 'text-[#BBBFC4]'"
              :title="peerContact?.online ? '桌面端在线' : '离线'"
            />
            <span class="inline-flex items-center gap-1 rounded bg-[#EAEBEE] px-1.5 py-0.5 text-[11px] text-[#646A73] shrink-0">
              <Building2 class="h-3 w-3 text-[#8F959E]" />
              {{ peerContact?.dept || '内网同事' }}
              <template v-if="peerContact?.ip"> · {{ peerContact.ip }}</template>
            </span>
          </template>

          <template v-else>
            <span class="text-[13px] font-normal text-[#8F959E] shrink-0">
              ({{ activeSession.memberIds?.length || 0 }})
            </span>
            <span class="rounded bg-[#EAEBEE] px-1.5 py-0.5 text-[11px] text-[#646A73] shrink-0">
              内网群聊
            </span>
          </template>
        </div>

        <div class="flex items-center gap-1 app-no-drag">
          <button
            type="button"
            class="flex h-8 w-8 items-center justify-center rounded-[4px] text-[#5C6B7F] hover:bg-[#EAEBEE] hover:text-[#1F2329] transition"
            title="发起群聊 / 添加成员"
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
        <!-- Floating @Mention Banner in Group Chat -->
        <div
          v-if="activeSession.type === 'group' && activeSession.mentionMessageId"
          class="absolute left-6 right-6 top-2 z-20 flex items-center justify-between rounded-md border border-[#2F7CF6]/30 bg-[#EEF5FF] px-3 py-1.5 text-[12px] text-[#2F7CF6] shadow-sm"
        >
          <button
            type="button"
            class="flex items-center gap-1.5 font-medium hover:underline text-left flex-1"
            @click="jumpToMentionMessage"
          >
            <AtSign class="h-3.5 w-3.5 shrink-0" />
            <span>{{ activeSession.mentionLabel === '[@所有人]' ? '有人 @所有人' : '群里有人 @你' }} · 点击直达 @ 位置</span>
          </button>
          <button
            type="button"
            class="ml-2 text-[#5C6B7F] hover:text-[#1F2329]"
            title="忽略"
            @click="clearSessionMention(activeSession.id)"
          >
            ×
          </button>
        </div>

        <!-- 2. Middle Message Stream -->
        <div
          ref="messageContainerRef"
          class="flex-1 overflow-y-auto px-6 py-4 space-y-3 min-w-0"
          @click="closeOverlays"
        >
        <template v-for="(msg, idx) in activeMessages" :key="msg.id">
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
                  重新编辑
                </button>
              </template>
              <template v-else-if="msg.msgType === 'shake'">
                ⚡ {{ msg.senderId === state.currentUser.id ? '你' : getSenderDisplayName(msg) }} 发送了一个窗口抖动
              </template>
              <template v-else>
                {{ msg.content }}
              </template>
            </span>
          </div>

          <!-- Peer Message (Left) -->
          <div
            v-else-if="msg.senderId !== state.currentUser.id"
            :id="'msg-' + msg.id"
            class="flex w-full items-start justify-start gap-2.5 rounded-lg p-1 -m-1 transition"
            :class="highlightedMsgId === msg.id ? 'ring-2 ring-[#2F7CF6] bg-[#EEF5FF]/70' : ''"
          >
            <div
              title="双击头像拍一拍 · 右键查看更多"
              :class="nudgedUserId === msg.senderId ? 'nudge-shake' : ''"
              @dblclick="nudgeByMsg(msg)"
              @contextmenu.prevent.stop="openAvatarMenu($event, msg)"
            >
              <Avatar
                :name="getSenderDisplayName(msg)"
                :color="getSenderColor(msg.senderId)"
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
                class="min-w-0 max-w-full rounded-[6px] bg-[#EBECEE] px-3 py-2 text-[13.5px] leading-[1.55] text-[#1F2329] shadow-[0_1px_1px_rgba(0,0,0,0.03)] selectable-text"
                @contextmenu.prevent.stop="openContextMenu($event, msg)"
              >
                <MessageBody
                  :msg="msg"
                  @preview-image="state.previewImageUrl = $event"
                  @jump-to-message="jumpToMessage"
                />
              </div>
            </div>
          </div>

          <!-- Self Message (Right) -->
          <div
            v-else
            :id="'msg-' + msg.id"
            class="flex w-full items-start justify-end gap-2.5 rounded-lg p-1 -m-1 transition"
            :class="highlightedMsgId === msg.id ? 'ring-2 ring-[#2F7CF6] bg-[#EEF5FF]/70' : ''"
          >
            <div class="flex min-w-0 max-w-[65%] items-end gap-1.5">
              <!-- Sent/Read/Unread/Failed Status (DingTalk Style) -->
              <span
                v-if="msg.status === 'failed' || msg.pendingOffline"
                class="mb-1.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#FA5151] text-white"
                title="对方离线/未送达，上线后将自动重发"
              >
                <AlertCircle class="h-3 w-3" :stroke-width="2.5" />
              </span>
              <button
                v-else-if="activeSession.type === 'group'"
                type="button"
                class="mb-1 shrink-0 text-[11px] leading-none transition cursor-pointer"
                :class="getGroupUnreadCount(msg) === 0 ? 'text-[#8F959E]' : 'text-[#2F7CF6] hover:underline font-medium'"
                title="点击查看已读/未读成员列表"
                @click.stop="openReadStatusPanel(msg)"
              >
                {{ getGroupUnreadCount(msg) === 0 ? '全部已读' : `${getGroupUnreadCount(msg)}人未读` }}
              </button>
              <span
                v-else
                class="mb-1 shrink-0 text-[11px] leading-none"
                :class="msg.status === 'read' ? 'text-[#8F959E]' : 'text-[#2F7CF6]'"
              >
                {{ msg.status === 'read' ? '已读' : '未读' }}
              </span>

              <div
                class="min-w-0 max-w-full rounded-[6px] bg-[#C5E1FF] px-3 py-2 text-[13.5px] leading-[1.55] text-[#1F2329] shadow-[0_1px_1px_rgba(0,0,0,0.03)] selectable-text"
                @contextmenu.prevent.stop="openContextMenu($event, msg)"
              >
                <MessageBody
                  :msg="msg"
                  @preview-image="state.previewImageUrl = $event"
                  @jump-to-message="jumpToMessage"
                />
              </div>
            </div>

            <Avatar
              :name="state.currentUser.name"
              :color="state.currentUser.avatarColor"
              :size="36"
            />
          </div>
        </template>
        </div>
          </div>

          <!-- 3. Bottom Input Area (inside left column so width matches DM) -->
          <footer class="relative flex min-h-[160px] shrink-0 flex-col border-t border-[#E5E6EB] bg-white">
        <!-- WeChat-Style Emoji & Favorite Stickers Popover -->
        <div
          v-if="showEmojiPicker"
          class="absolute bottom-[164px] left-3 z-30 w-[336px] rounded-lg border border-[#E5E6EB] bg-white shadow-xl overflow-hidden"
          @click.stop
        >
          <div class="h-[220px] overflow-y-auto p-2.5">
            <template v-if="emojiTab === 'basic'">
              <div class="mb-1.5 text-[11px] font-medium text-[#8F959E]">基础表情</div>
              <div class="grid grid-cols-8 gap-1">
                <button
                  v-for="emoji in EMOJI_LIST"
                  :key="emoji"
                  type="button"
                  class="flex h-8 w-8 items-center justify-center rounded text-[18px] hover:bg-[#F5F6F7] transition"
                  @click="insertEmoji(emoji)"
                >
                  {{ emoji }}
                </button>
              </div>
            </template>

            <template v-else>
              <div class="mb-2 flex items-center justify-between">
                <span class="text-[11px] font-medium text-[#8F959E]">
                  收藏表情 ({{ state.favoriteStickers.length }})
                </span>
                <button
                  type="button"
                  class="rounded border border-[#2F7CF6] px-2 py-0.5 text-[11px] text-[#2F7CF6] hover:bg-[#EEF5FF]"
                  @click="stickerInputRef?.click()"
                >
                  + 添加表情
                </button>
                <input
                  ref="stickerInputRef"
                  type="file"
                  accept="image/*"
                  class="hidden"
                  @change="onPickSticker"
                />
              </div>

              <div
                v-if="state.favoriteStickers.length === 0"
                class="flex h-[155px] flex-col items-center justify-center text-center text-[12px] text-[#8F959E]"
              >
                <p>暂无收藏表情</p>
                <p class="mt-1 text-[11px]">右键聊天中的图片选择“添加到收藏表情”</p>
              </div>

              <div v-else class="grid grid-cols-4 gap-2">
                <div
                  v-for="(sticker, idx) in state.favoriteStickers"
                  :key="idx"
                  class="group relative flex h-16 items-center justify-center rounded border border-[#F0F1F4] bg-[#F7F8FA] p-1 cursor-pointer hover:border-[#2F7CF6]"
                  @click="sendFavoriteSticker(sticker)"
                >
                  <img :src="sticker" class="max-h-full max-w-full object-contain rounded" />
                  <button
                    type="button"
                    class="hidden group-hover:flex absolute -right-1.5 -top-1.5 h-4 w-4 items-center justify-center rounded-full bg-[#FA5151] text-[10px] text-white shadow"
                    title="移除收藏"
                    @click.stop="removeFavoriteSticker(idx)"
                  >
                    ×
                  </button>
                </div>
              </div>
            </template>
          </div>

          <!-- Bottom Tabs -->
          <div class="flex border-t border-[#E5E6EB] bg-[#F7F8FA] text-[12px]">
            <button
              type="button"
              class="flex-1 py-1.5 font-medium transition"
              :class="emojiTab === 'basic' ? 'bg-white text-[#2F7CF6]' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
              @click="emojiTab = 'basic'"
            >
              基础表情
            </button>
            <button
              type="button"
              class="flex-1 py-1.5 font-medium border-l border-[#E5E6EB] transition"
              :class="emojiTab === 'stickers' ? 'bg-white text-[#2F7CF6]' : 'text-[#5C6B7F] hover:text-[#1F2329]'"
              @click="emojiTab = 'stickers'"
            >
              收藏表情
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
              title="选择表情"
              @click.stop="showEmojiPicker = !showEmojiPicker"
            >
              <Smile class="h-[18px] w-[18px]" :stroke-width="1.8" />
            </button>

            <!-- Image -->
            <button
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
              title="发送图片 (也支持 Ctrl+V 粘贴截图)"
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
              title="发送本地文件 (也支持直接拖拽发送)"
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

            <!-- Screenshot Split Button + Dropdown -->
            <div class="relative flex items-center">
              <button
                type="button"
                class="flex h-7 w-7 items-center justify-center rounded-l text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
                title="屏幕截图"
                @click="takeScreenshot(false)"
              >
                <Scissors class="h-[17px] w-[17px]" :stroke-width="1.8" />
              </button>
              <button
                type="button"
                class="flex h-7 w-4 items-center justify-center rounded-r text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
                title="更多截图选项"
                @click.stop="showScreenshotMenu = !showScreenshotMenu"
              >
                <ChevronDown class="h-3 w-3" :stroke-width="2" />
              </button>

              <div
                v-if="showScreenshotMenu"
                class="absolute bottom-8 left-0 z-30 w-36 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[12.5px]"
              >
                <button
                  type="button"
                  class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
                  @click="takeScreenshot(false)"
                >
                  屏幕截图
                </button>
                <button
                  type="button"
                  class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
                  @click="takeScreenshot(true)"
                >
                  隐藏聊天窗口截图
                </button>
              </div>
            </div>

            <!-- DM Window Shake Button -->
            <button
              v-if="activeSession.type === 'dm'"
              type="button"
              class="flex h-7 w-7 items-center justify-center rounded text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#2F7CF6] transition"
              title="发送窗口抖动（30秒冷却）"
              @click="sendWindowShake"
            >
              <Zap class="h-[17px] w-[17px]" :stroke-width="1.8" />
            </button>
          </div>

          <!-- Right: Chat History Search -->
          <button
            type="button"
            class="flex h-7 items-center gap-1 rounded px-2 text-[12px] text-[#5C6B7F] hover:bg-[#F2F3F5] hover:text-[#1F2329] transition"
            title="查询聊天记录"
            @click="state.showHistoryDrawer = !state.showHistoryDrawer"
          >
            <MessageSquareText class="h-[16px] w-[16px]" :stroke-width="1.8" />
            <span class="hidden sm:inline">聊天记录</span>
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
              <span v-if="replyingTo.msgType === 'image'">[图片]</span>
              <span v-else-if="replyingTo.msgType === 'file'">[文件] {{ replyingTo.fileName }}</span>
              <span v-else>{{ replyingTo.content }}</span>
            </div>
          </div>
          <button
            type="button"
            class="ml-2 shrink-0 text-[#8F959E] hover:text-[#1F2329]"
            title="取消引用"
            @click="replyingTo = null"
          >
            ×
          </button>
        </div>

        <!-- @Mention Autocomplete Popover -->
        <div
          v-if="showMentionPicker && mentionCandidates.length > 0"
          class="absolute bottom-[164px] left-4 z-30 w-56 max-h-56 overflow-y-auto rounded-lg border border-[#E5E6EB] bg-white py-1 shadow-xl text-[12.5px]"
          @click.stop
        >
          <div class="px-3 py-1 text-[11px] font-medium text-[#8F959E]">选择要 @ 的成员</div>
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

        <!-- Pending Screenshot in Input Draft Area -->
        <div
          v-if="state.pendingScreenshot"
          class="mx-4 mb-1.5 flex items-center justify-between gap-2 rounded-[4px] border border-[#E5E6EB] bg-[#F7F8FA] px-2.5 py-1.5"
        >
          <div class="flex min-w-0 items-center gap-2.5">
            <img
              :src="state.pendingScreenshot"
              class="h-12 w-20 shrink-0 cursor-pointer rounded border border-[#E5E6EB] object-cover"
              title="点击查看大图"
              @click="state.previewImageUrl = state.pendingScreenshot"
            />
            <div class="min-w-0 text-[12px]">
              <div class="font-medium text-[#1F2329]">待发送图片 / 截图</div>
              <div class="truncate text-[11px] text-[#8F959E]">可切换任意会话，按 Enter 或点击发送</div>
            </div>
          </div>
          <button
            type="button"
            class="shrink-0 rounded px-1.5 py-0.5 text-[14px] text-[#8F959E] hover:bg-[#EAEBEE] hover:text-[#1F2329]"
            title="移除截图"
            @click="state.pendingScreenshot = ''"
          >
            ×
          </button>
        </div>

        <!-- Textarea -->
        <textarea
          ref="textareaRef"
          v-model="draftText"
          class="flex-1 w-full resize-none border-0 bg-white px-4 py-1 text-[14px] leading-[1.55] text-[#1F2329] placeholder-[#BBBFC4] focus:outline-none selectable-text"
          :placeholder="activeSession.type === 'group' ? '输入消息，输入 @ 可提醒群成员，Enter 发送，Shift+Enter 换行' : '输入消息，Enter 发送，Shift+Enter 换行，Ctrl+V 可直接粘贴截图'"
          @input="onTextareaInput"
          @keydown="onTextareaKeydown"
          @paste="onPaste"
        />

        <!-- Bottom-Right Send Button -->
        <div class="flex h-[38px] shrink-0 items-center justify-end px-4 pb-2">
          <button
            type="button"
            :disabled="!draftText.trim() && !state.pendingScreenshot"
            class="rounded-[4px] px-4 py-1 text-[13px] transition"
            :class="
              draftText.trim() || state.pendingScreenshot
                ? 'bg-[#2F7CF6] text-white hover:bg-[#246BE0] shadow-sm cursor-pointer'
                : 'bg-[#F5F6F7] text-[#BBBFC4] cursor-not-allowed'
            "
            @click="handleSendText"
          >
            发送(S)
          </button>
        </div>
          </footer>
        </div>

        <!-- Full-Height Group Right Sidebar (Announcement & Members, top to bottom) -->
        <aside
          v-if="activeSession.type === 'group' && !readStatusMsg"
          class="flex w-[220px] shrink-0 flex-col border-l border-[#E5E6EB] bg-[#F7F8FA] select-none"
        >
          <!-- Group Announcement -->
          <div class="shrink-0 border-b border-[#E5E6EB] bg-white/70 p-3">
            <div class="flex items-center justify-between text-[12px] mb-1.5">
              <span class="font-medium text-[#1F2329]">群公告</span>
              <button
                v-if="isGroupOwner && !editingAnnouncement"
                type="button"
                class="text-[11px] text-[#2F7CF6] hover:underline"
                @click="startEditAnnouncement"
              >
                {{ activeSession.announcement ? '编辑' : '设置' }}
              </button>
            </div>
            <div v-if="editingAnnouncement" class="space-y-1.5">
              <textarea
                v-model="announcementDraft"
                rows="3"
                maxlength="300"
                placeholder="输入群公告内容（留空则清空）"
                class="w-full resize-none rounded border border-[#2F7CF6] bg-white px-2 py-1 text-[12px] text-[#1F2329] focus:outline-none"
              />
              <div class="flex justify-end gap-1.5 text-[11px]">
                <button
                  type="button"
                  class="rounded border border-[#E5E6EB] bg-white px-2 py-0.5 text-[#5C6B7F] hover:bg-[#F5F6F7]"
                  @click="editingAnnouncement = false"
                >
                  取消
                </button>
                <button
                  type="button"
                  class="rounded bg-[#2F7CF6] px-2.5 py-0.5 text-white hover:bg-[#246BE0]"
                  @click="saveAnnouncement"
                >
                  发布
                </button>
              </div>
            </div>
            <p
              v-else
              class="text-[12px] leading-[1.45] whitespace-pre-wrap break-words"
              :class="activeSession.announcement ? 'text-[#4E5969]' : 'text-[#BBBFC4]'"
            >
              {{ activeSession.announcement || '暂无群公告' }}
            </p>
          </div>

          <!-- Group Members Header + Subtle More Menu -->
          <div class="relative flex h-9 shrink-0 items-center justify-between border-b border-[#E5E6EB] px-3 text-[12px]">
            <span class="font-medium text-[#1F2329]">群成员 ({{ groupMembers.length }})</span>
            <div class="flex items-center gap-1.5">
              <button
                type="button"
                class="text-[11px] text-[#2F7CF6] hover:underline"
                @click="openAddMembers"
              >
                + 邀请
              </button>
              <button
                v-if="isGroupOwner"
                type="button"
                class="flex h-5 w-5 items-center justify-center rounded text-[#8F959E] hover:bg-[#EAEBEE] hover:text-[#1F2329]"
                title="更多群管理"
                @click.stop="showGroupMoreMenu = !showGroupMoreMenu; confirmDissolve = false"
              >
                <MoreHorizontal class="h-3.5 w-3.5" />
              </button>
            </div>

            <!-- Subtle Group Owner Dropdown (Dissolve Group) -->
            <div
              v-if="isGroupOwner && showGroupMoreMenu"
              class="absolute right-2 top-9 z-40 w-44 rounded-md border border-[#E5E6EB] bg-white p-1.5 shadow-lg text-[12px]"
              @click.stop
            >
              <button
                v-if="!confirmDissolve"
                type="button"
                class="w-full rounded px-2.5 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
                @click="confirmDissolve = true"
              >
                解散群聊
              </button>
              <div v-else class="space-y-1.5 p-1">
                <div class="text-[11px] text-[#FA5151]">确定解散该群聊？</div>
                <div class="flex gap-1.5">
                  <button
                    type="button"
                    class="flex-1 rounded border border-[#E5E6EB] py-1 text-[11px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                    @click="confirmDissolve = false; showGroupMoreMenu = false"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    class="flex-1 rounded bg-[#FA5151] py-1 text-[11px] text-white hover:bg-[#E04343]"
                    @click="handleDissolveGroup"
                  >
                    确认
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="flex-1 overflow-y-auto py-1">
            <div
              v-for="member in groupMembers"
              :key="member.id"
              class="flex items-center gap-2 px-3 py-1.5 hover:bg-[#EAEBEE] cursor-pointer transition-colors"
              :title="member.id === state.currentUser.id ? '我自己' : '右键可发送消息、@TA 或拍一拍'"
              @dblclick="member.id !== state.currentUser.id && openOrCreateDm(member)"
              @contextmenu.prevent.stop="openMemberMenu($event, member)"
            >
              <div class="relative shrink-0">
                <Avatar :name="member.name" :color="member.avatarColor" :size="26" />
                <span
                  class="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#F7F8FA]"
                  :class="member.online ? 'bg-emerald-500' : 'bg-slate-300'"
                />
              </div>
              <span class="truncate text-[12.5px] text-[#1F2329] flex-1">
                {{ member.name }}
                <span v-if="member.id === groupOwnerId" class="ml-1 rounded bg-[#EEF5FF] px-1 py-0.5 text-[10px] text-[#2F7CF6]">群主</span>
                <span v-else-if="member.id === state.currentUser.id" class="text-[11px] text-[#8F959E]">(我)</span>
              </span>
            </div>
          </div>
        </aside>

        <!-- Full-Height DingTalk-Style Group Read / Unread Side Panel -->
        <aside
          v-if="activeSession.type === 'group' && readStatusMsg"
          class="flex w-[220px] shrink-0 flex-col border-l border-[#E5E6EB] bg-white select-none"
          @click.stop
        >
          <div class="flex h-9 shrink-0 items-center justify-between border-b border-[#E5E6EB] px-3 text-[12px]">
            <span class="font-semibold text-[#1F2329]">消息接收人列表</span>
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
              未读 ({{ readStatusLists.unread.length }})
            </button>
            <button
              type="button"
              class="flex-1 py-2 font-medium transition"
              :class="readPanelTab === 'read' ? 'border-b-2 border-[#2F7CF6] text-[#2F7CF6]' : 'text-[#646A73]'"
              @click="readPanelTab = 'read'"
            >
              已读 ({{ readStatusLists.read.length }})
            </button>
          </div>
          <div class="flex-1 overflow-y-auto py-1">
            <div
              v-if="(readPanelTab === 'unread' ? readStatusLists.unread : readStatusLists.read).length === 0"
              class="py-8 text-center text-[12px] text-[#8F959E]"
            >
              {{ readPanelTab === 'unread' ? '全部成员已读' : '暂无成员已读' }}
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
                {{ m.online ? '在线' : '离线' }}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </template>

    <!-- Message Right-Click Context Menu -->
    <div
      v-if="contextMenu.visible"
      class="fixed z-50 w-36 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[13px]"
      :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
    >
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="quoteContextMessage"
      >
        <Quote class="h-3.5 w-3.5 text-[#5C6B7F]" />
        引用
      </button>
      <button
        v-if="contextMenu.msg?.msgType !== 'shake'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="forwardContextMessage"
      >
        <Forward class="h-3.5 w-3.5 text-[#5C6B7F]" />
        转发
      </button>
      <button
        v-if="contextMenu.msg?.msgType === 'text'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="copyContextMessage"
      >
        <Copy class="h-3.5 w-3.5 text-[#5C6B7F]" />
        复制
      </button>
      <button
        v-if="contextMenu.msg?.msgType === 'image'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="addContextImageToStickers"
      >
        <Heart class="h-3.5 w-3.5 text-[#FA5151]" />
        添加到收藏表情
      </button>
      <button
        v-if="canRecall(contextMenu.msg)"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="recallContextMessage"
      >
        <Undo2 class="h-3.5 w-3.5" />
        撤回
      </button>
    </div>
    <!-- Group Member / Avatar Right-Click Context Menu -->
    <div
      v-if="memberMenu.visible && memberMenu.member"
      class="fixed z-50 w-36 rounded-md border border-[#E5E6EB] bg-white py-1 shadow-lg text-[13px]"
      :style="{ left: `${memberMenu.x}px`, top: `${memberMenu.y}px` }"
      @click.stop
    >
      <button
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="viewMemberProfile"
      >
        <User class="h-3.5 w-3.5 text-[#5C6B7F]" />
        查看资料
      </button>
      <button
        v-if="activeSession?.type === 'group'"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#1F2329] hover:bg-[#F5F6F7]"
        @click="sendMessageToMember"
      >
        <MessageSquareText class="h-3.5 w-3.5 text-[#2F7CF6]" />
        发送消息
      </button>
      <button
        v-if="activeSession?.type === 'group'"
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
        拍一拍
      </button>
      <button
        v-if="activeSession?.type === 'group' && isGroupOwner && memberMenu.member.id !== state.currentUser.id"
        type="button"
        class="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[#FA5151] hover:bg-[#FFF5F5]"
        @click="kickContextMember"
      >
        <UserMinus class="h-3.5 w-3.5" />
        移出群聊
      </button>
    </div>
  </main>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from 'vue'
import {
  Monitor,
  Building2,
  UserPlus,
  UserMinus,
  MoreHorizontal,
  User,
  AtSign,
  Smile,
  Image as ImageIcon,
  FolderOpen,
  Scissors,
  ChevronDown,
  MessageSquareText,
  Check,
  AlertCircle,
  Zap,
  Copy,
  Undo2,
  Quote,
  Forward,
  Heart
} from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import WindowControls from './WindowControls.vue'
import MessageBody from './MessageBody.vue'
import { useImStore } from '../stores/useImStore'
import { formatMessageTime, shouldShowTimestamp } from '../utils/time'

const EMOJI_LIST = [
  '😀', '😄', '😁', '😆', '😅', '😂', '🤣', '😊',
  '😇', '😉', '😍', '🥰', '😘', '😋', '😛', '🤔',
  '🤫', '🤭', '😶', '😏', '😒', '🙄', '😬', '😌',
  '😔', '😴', '😷', '🤒', '🤕', '🥳', '😎', '🤓',
  '😕', '😟', '🙁', '😮', '😯', '😲', '😳', '🥺',
  '😭', '😱', '😤', '😡', '👍', '👎', '👏', '🙌',
  '🤝', '🙏', '💪', '👌', '🎉', '🔥', '✨', '❤️',
  '💔', '💯', '☕', '🚀', '📌', '✅', '❌', '👀'
]

const {
  state,
  activeSession,
  getPeerForDm,
  getSessionTitle,
  getSenderDisplayName,
  getSessionMessages,
  getContactById,
  sendMessage,
  recallMessage,
  openOrCreateDm,
  clearSessionMention,
  sendNudge,
  removeMemberFromGroup,
  dissolveGroup,
  updateGroupAnnouncement,
  showToast,
  addFavoriteSticker,
  removeFavoriteSticker
} = useImStore()

const draftText = ref('')
const showEmojiPicker = ref(false)
const emojiTab = ref('basic')
const showScreenshotMenu = ref(false)
const showGroupMoreMenu = ref(false)
const editingAnnouncement = ref(false)
const announcementDraft = ref('')
const confirmDissolve = ref(false)
const readStatusMsg = ref(null)
const readPanelTab = ref('unread')
const showMentionPicker = ref(false)
const mentionQuery = ref('')
const mentionActiveIndex = ref(0)
const replyingTo = ref(null)
const highlightedMsgId = ref('')
const nudgedUserId = ref('')
let highlightTimer = null
let lastShakeSentAt = 0

const memberMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  member: null
})
const isDragging = ref(false)
const messageContainerRef = ref(null)
const textareaRef = ref(null)
const imageInputRef = ref(null)
const fileInputRef = ref(null)
const stickerInputRef = ref(null)

const contextMenu = ref({
  visible: false,
  x: 0,
  y: 0,
  msg: null
})

const sessionTitle = computed(() => getSessionTitle(activeSession.value))
const peerContact = computed(() => getPeerForDm(activeSession.value))
const activeMessages = computed(() =>
  activeSession.value ? getSessionMessages(activeSession.value.id) : []
)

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
    ...groupMembers.value.filter((m) => m.id !== state.currentUser.id)
  ]
  if (!q) return list
  return list.filter((m) => (m.name || '').toLowerCase().includes(q))
})

function scrollToBottom() {
  nextTick(() => {
    const el = messageContainerRef.value
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  })
}

function jumpToMentionMessage() {
  if (!activeSession.value?.mentionMessageId) return
  const targetId = activeSession.value.mentionMessageId
  clearSessionMention(activeSession.value.id)
  jumpToMessage(targetId)
}

function jumpToMessage(msgId) {
  if (!msgId) return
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
}

watch(
  () => [state.activeSessionId, activeMessages.value.length],
  () => {
    scrollToBottom()
  }
)

watch(
  () => state.activeSessionId,
  () => {
    readStatusMsg.value = null
    editingAnnouncement.value = false
    confirmDissolve.value = false
    showGroupMoreMenu.value = false
  }
)

const rightExtraWidth = computed(() => {
  if (!activeSession.value || activeSession.value.type !== 'group') return 0
  return 220
})

watch(rightExtraWidth, (nextW, prevW = 0) => {
  const delta = nextW - prevW
  if (delta !== 0 && window.electronAPI?.expandWindow) {
    window.electronAPI.expandWindow(delta)
  }
})

watch(
  () => state.lastNudgeTs,
  (val) => {
    if (!val || !state.lastNudgeTargetName) return
    const target = state.contacts.find((c) => c.name === state.lastNudgeTargetName)
    if (target) {
      nudgedUserId.value = target.id
      setTimeout(() => {
        if (nudgedUserId.value === target.id) nudgedUserId.value = ''
      }, 650)
    }
  }
)

function shouldShowTime(idx) {
  const list = activeMessages.value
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
  const hasScreenshot = Boolean(state.pendingScreenshot)
  if (!content && !hasScreenshot) return

  if (hasScreenshot) {
    await sendPendingScreenshot()
  }
  if (!content) {
    showEmojiPicker.value = false
    showMentionPicker.value = false
    return
  }

  const mentions = []
  if (activeSession.value?.type === 'group') {
    if (content.includes('@所有人')) mentions.push('all')
    for (const m of groupMembers.value) {
      if (m.id !== state.currentUser.id && content.includes(`@${m.name}`)) {
        mentions.push(m.id)
      }
    }
  }
  sendMessage({
    msgType: 'text',
    content,
    mentions,
    quote: replyingTo.value
      ? {
          id: replyingTo.value.id,
          senderName: getSenderDisplayName(replyingTo.value),
          msgType: replyingTo.value.msgType,
          content: replyingTo.value.content,
          fileName: replyingTo.value.fileName
        }
      : null
  })
  draftText.value = ''
  replyingTo.value = null
  showEmojiPicker.value = false
  showMentionPicker.value = false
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
  await sendMessage({
    msgType: 'image',
    content: dataUrl,
    fileName: `sticker-${Date.now()}.png`,
    mimeType: 'image/png'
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

async function sendPendingScreenshot() {
  if (!state.pendingScreenshot) return
  const dataUrl = state.pendingScreenshot
  state.pendingScreenshot = ''
  await sendMessage({
    msgType: 'image',
    content: dataUrl,
    fileName: `screenshot-${Date.now()}.png`,
    mimeType: 'image/png'
  })
  scrollToBottom()
}

function onTextareaInput() {
  if (activeSession.value?.type !== 'group') {
    showMentionPicker.value = false
    return
  }
  const el = textareaRef.value
  const pos = el?.selectionStart ?? draftText.value.length
  const before = draftText.value.slice(0, pos)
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
  const pos = el?.selectionStart ?? draftText.value.length
  const before = draftText.value.slice(0, pos)
  const after = draftText.value.slice(pos)
  const replaced = before.replace(/@([^@\s]*)$/, `@${member.name} `)
  draftText.value = replaced + after
  showMentionPicker.value = false
  nextTick(() => {
    if (el) {
      el.focus()
      const nextPos = replaced.length
      el.setSelectionRange(nextPos, nextPos)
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
  const start = el.selectionStart ?? draftText.value.length
  const end = el.selectionEnd ?? draftText.value.length
  const needSpace = start > 0 && !/\s/.test(draftText.value[start - 1]) ? ' ' : ''
  const finalInsert = needSpace + textToInsert
  draftText.value = draftText.value.slice(0, start) + finalInsert + draftText.value.slice(end)
  nextTick(() => {
    el.focus()
    const pos = start + finalInsert.length
    el.setSelectionRange(pos, pos)
  })
}

function openMemberMenu(e, member) {
  if (!member || member.id === state.currentUser.id) return
  memberMenu.value = {
    visible: true,
    x: Math.min(e.clientX, window.innerWidth - 155),
    y: Math.min(e.clientY, window.innerHeight - 95),
    member
  }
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

function openAvatarMenu(e, msg) {
  if (!msg || !msg.senderId || msg.senderId === state.currentUser.id) return
  const contact = getContactById(msg.senderId) || {
    id: msg.senderId,
    name: msg.senderName || '内网同事',
    avatarColor: getSenderColor(msg.senderId),
    online: false
  }
  openMemberMenu(e, contact)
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

function onTextareaKeydown(e) {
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

function insertEmoji(emoji) {
  const el = textareaRef.value
  if (!el) {
    draftText.value += emoji
    return
  }
  const start = el.selectionStart ?? draftText.value.length
  const end = el.selectionEnd ?? draftText.value.length
  draftText.value = draftText.value.slice(0, start) + emoji + draftText.value.slice(end)
  nextTick(() => {
    el.focus()
    const pos = start + emoji.length
    el.setSelectionRange(pos, pos)
  })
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

async function onPaste(e) {
  const items = e.clipboardData?.items || []
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      e.preventDefault()
      const file = item.getAsFile()
      if (file) {
        await sendLocalFile(file)
      }
      return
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
  const files = Array.from(e.dataTransfer?.files || [])
  for (const file of files) {
    if (file.type && file.type.startsWith('image/')) {
      const dataUrl = await readFileAsDataUrl(file)
      if (dataUrl) {
        state.pendingScreenshot = dataUrl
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
    y: Math.min(e.clientY, window.innerHeight - 135),
    msg
  }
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
    state.forwardTargetMsg = contextMenu.value.msg
  }
  contextMenu.value.visible = false
}

function addContextImageToStickers() {
  const msg = contextMenu.value.msg
  contextMenu.value.visible = false
  if (msg?.msgType === 'image' && msg.content) {
    addFavoriteSticker(msg.content)
  }
}

function closeOverlays() {
  showEmojiPicker.value = false
  showScreenshotMenu.value = false
  showMentionPicker.value = false
  showGroupMoreMenu.value = false
  contextMenu.value.visible = false
  memberMenu.value.visible = false
}

function handleGlobalKeydown(e) {
  if (e.key === 'Escape') {
    closeOverlays()
  }
}

onMounted(() => {
  window.addEventListener('click', closeOverlays)
  window.addEventListener('contextmenu', closeOverlays)
  window.addEventListener('blur', closeOverlays)
  window.addEventListener('keydown', handleGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('click', closeOverlays)
  window.removeEventListener('contextmenu', closeOverlays)
  window.removeEventListener('blur', closeOverlays)
  window.removeEventListener('keydown', handleGlobalKeydown)
})

async function copyContextMessage() {
  const text = contextMenu.value.msg?.content || ''
  if (text && navigator.clipboard) {
    await navigator.clipboard.writeText(text).catch(() => {})
    showToast('已复制到剪贴板')
  }
  contextMenu.value.visible = false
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
</style>
