<template>
  <div
    v-if="props.standalone || state.showSettingsModal"
    :class="props.standalone ? 'h-screen w-screen' : 'fixed inset-0 z-50 bg-black/20'"
    @click.self="!props.standalone && closeSettings()"
  >
    <div
      ref="modalRef"
      :class="
        props.standalone
          ? 'flex h-full w-full bg-white overflow-hidden'
          : 'nvv-modal-elevated fixed flex h-[590px] w-[760px] max-w-[94vw] max-h-[90vh] rounded-[10px] bg-white shadow-2xl border border-[#E5E6EB] overflow-hidden'
      "
      :style="props.standalone ? undefined : { left: `${modalPos.x}px`, top: `${modalPos.y}px` }"
    >
      <!-- Left Full-Height Sidebar -->
      <aside class="w-[192px] shrink-0 bg-[#F3F4F6] px-3 pt-5 pb-4 flex flex-col select-none border-r border-[#EBEEF5]">
        <div
          class="px-3 pb-4 text-[18px] font-semibold tracking-tight text-[#1F2329]"
          :class="props.standalone ? 'app-drag cursor-move' : 'cursor-move'"
          :title="$t('按住拖动设置窗口')"
          @mousedown="startModalDrag"
        >
          {{ t('settings.title') }}
        </div>
        <nav class="flex-1 space-y-1 text-[13px] overflow-y-auto app-no-drag">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="flex w-full items-center justify-between rounded-[6px] px-3 py-2 text-left transition-colors"
            :class="
              activeTab === tab.id
                ? 'bg-[#E8F3FF] text-[#1677FF] font-semibold'
                : 'text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329]'
            "
            @click="activeTab = tab.id"
          >
            <span class="flex items-center gap-2.5 min-w-0">
              <component
                :is="tab.icon"
                class="h-4 w-4 shrink-0"
                :class="activeTab === tab.id ? 'text-[#1677FF]' : 'text-[#646A73]'"
                :stroke-width="1.8"
              />
              <span class="truncate">{{ tab.label }}</span>
            </span>
            <span
              v-if="tab.id === 'about' && hasUnreadUpdate"
              class="h-2 w-2 shrink-0 rounded-full bg-[#FA5151]"
            />
          </button>
        </nav>
      </aside>

      <!-- Right Content Area + Footer -->
      <div class="flex flex-1 flex-col min-w-0 bg-[#F7F8FA]">
        <!-- Top Fixed Category Header + Minimal Close Button -->
        <header
          class="flex h-[52px] shrink-0 items-center justify-between border-b border-[#EBEEF5] bg-[#F7F8FA] px-6 select-none"
          :class="props.standalone ? 'app-drag cursor-move' : 'cursor-move'"
          :title="$t('按住拖动设置窗口')"
          @mousedown="startModalDrag"
        >
          <h2 class="text-[16px] font-semibold text-[#1F2329]">{{ activeTabLabel }}</h2>
          <button
            type="button"
            class="app-no-drag flex h-7 w-7 items-center justify-center rounded-[6px] text-[#8F959E] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
            :title="$t('关闭')"
            @click="closeSettings"
          >
            <X class="h-4 w-4" />
          </button>
        </header>

        <div class="flex-1 overflow-y-auto px-6 py-5 text-[13px] space-y-5">
          <!-- Tab 1: System Settings -->
          <template v-if="activeTab === 'system'">
            <!-- Group 1: 网络与连接 -->
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('网络与连接') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <!-- 绑定网卡 -->
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('绑定网卡') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('默认自动监听所有内网网卡') }}</div>
                  </div>
                  <select
                    v-model="desktopCfg.bindInterface"
                    class="w-[220px] shrink-0 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1.5 text-[12.5px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                  >
                    <option value="0.0.0.0">{{ $t('0.0.0.0 (自动监听所有内网网卡)') }}</option>
                    <option
                      v-for="nic in desktopInfo.nics"
                      :key="nic.address + nic.name"
                      :value="nic.address"
                    >
                      {{ nic.name }} ({{ nic.address }})
                    </option>
                  </select>
                </div>

                <!-- 默认端口 -->
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('默认端口') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('局域网 P2P 服务监听端口（1024–65535）') }}</div>
                  </div>
                  <input
                    v-model.number="desktopCfg.serverPort"
                    type="number"
                    min="1024"
                    max="65535"
                    class="w-[96px] shrink-0 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1.5 text-right font-mono text-[12.5px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                  />
                </div>

                <!-- 白名单网段 -->
                <div class="px-4 py-3.5 space-y-3">
                  <div>
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('白名单网段') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('无需加好友，直接发现网段内用户') }}</div>
                  </div>

                  <div class="flex gap-2">
                    <input
                      v-model="newSubnet"
                      type="text"
                      :placeholder="$t('输入网段前缀，如：172.16 或 192.168.10')"
                      class="flex-1 rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 font-mono text-[12.5px] text-[#1F2329] placeholder-[#BBBFC4] focus:border-[#1677FF] focus:outline-none"
                      @keyup.enter="addSubnet"
                    />
                    <button
                      type="button"
                      class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3.5 py-1.5 text-[12.5px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="addSubnet"
                    >
                      {{ $t('添加网段') }}
                    </button>
                  </div>

                  <div v-if="desktopCfg.whitelistSubnets.length" class="flex flex-wrap gap-1.5">
                    <span
                      v-for="cidr in desktopCfg.whitelistSubnets"
                      :key="cidr"
                      class="inline-flex items-center gap-1.5 rounded-full bg-[#E8F3FF] px-2.5 py-1 font-mono text-[12px] text-[#1677FF]"
                    >
                      {{ cidr }}
                      <button
                        type="button"
                        class="flex h-3.5 w-3.5 items-center justify-center rounded-full text-[#1677FF]/70 hover:bg-[#1677FF]/15 hover:text-[#FA5151] transition-colors"
                        :title="$t('移除网段')"
                        @click="removeSubnet(cidr)"
                      >
                        ×
                      </button>
                    </span>
                  </div>

                  <div class="text-[12px] leading-[1.55] text-[#8F959E]">
                    {{ currentLocale === 'en-US' ? 'Shorthand supported: enter' : '支持简写前缀：输入' }}
                    <code class="mx-0.5 rounded bg-[#F2F3F5] px-1.5 py-0.5 font-mono text-[11px] text-[#4E5969]">172.16</code>
                    {{ currentLocale === 'en-US' ? 'for' : '自动识别为' }} 172.16.0.0/16{{ currentLocale === 'en-US' ? ', or' : '，输入' }}
                    <code class="mx-0.5 rounded bg-[#F2F3F5] px-1.5 py-0.5 font-mono text-[11px] text-[#4E5969]">192.168.10</code>
                    {{ currentLocale === 'en-US' ? 'for' : '自动识别为' }} 192.168.10.0/24{{ currentLocale === 'en-US' ? '.' : '。' }}
                  </div>
                </div>
              </div>
            </section>

            <!-- Group: 外观与主题 -->
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('外观与主题') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('界面主题') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('支持浅色、深色模式，或自动跟随系统外观') }}</div>
                  </div>
                  <div class="flex items-center gap-1 rounded-[7px] bg-[#ECEEF2] p-1 shrink-0">
                    <button
                      v-for="opt in themeOptions"
                      :key="opt.value"
                      type="button"
                      class="rounded-[5px] px-3 py-1 text-[12px] font-medium transition-colors"
                      :class="
                        desktopCfg.themeMode === opt.value
                          ? 'bg-white text-[#1677FF] shadow-sm'
                          : 'text-[#5C6B7F] hover:text-[#1F2329]'
                      "
                      @click="onSelectThemeMode(opt.value)"
                    >
                      {{ $t(opt.label) }}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            <!-- Group 2: 安全与锁定 -->
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('安全与锁定') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('界面锁定') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('设置锁屏密码保护桌面隐私，留空则不启用') }}</div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <input
                      v-model="desktopCfg.lockPassword"
                      type="password"
                      :placeholder="$t('输入锁屏密码')"
                      class="w-[156px] rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1.5 text-[12.5px] text-[#1F2329] placeholder-[#BBBFC4] focus:border-[#1677FF] focus:outline-none"
                    />
                    <button
                      type="button"
                      class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="lockImmediately"
                    >
                      {{ $t('立即锁定') }}
                    </button>
                  </div>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('启动时自动锁定') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('客户端启动后直接进入锁屏界面，需验证密码解锁') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.lockEnabled" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>
            </section>

            <!-- Group 3: 快捷键 -->
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('快捷键') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('显示热键') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('呼出/隐藏窗口，点击右侧按键后按下新组合键') }}</div>
                  </div>
                  <input
                    :value="desktopCfg.showHotkey"
                    type="text"
                    readonly
                    :placeholder="$t('按下组合键')"
                    class="w-[132px] shrink-0 cursor-pointer rounded-[6px] border border-[#DCDFE6] bg-[#F5F6F8] px-3 py-1 text-center font-mono text-[12px] font-medium text-[#1F2329] shadow-[0_1px_0_#D0D5DD] focus:border-[#1677FF] focus:bg-[#E8F3FF] focus:text-[#1677FF] focus:outline-none transition-colors"
                    @keydown.prevent="recordHotkey($event, 'showHotkey')"
                  />
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('截图热键') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('全局截屏，点击右侧按键后按下新组合键') }}</div>
                  </div>
                  <input
                    :value="desktopCfg.screenshotHotkey"
                    type="text"
                    readonly
                    :placeholder="$t('按下组合键')"
                    class="w-[132px] shrink-0 cursor-pointer rounded-[6px] border border-[#DCDFE6] bg-[#F5F6F8] px-3 py-1 text-center font-mono text-[12px] font-medium text-[#1F2329] shadow-[0_1px_0_#D0D5DD] focus:border-[#1677FF] focus:bg-[#E8F3FF] focus:text-[#1677FF] focus:outline-none transition-colors"
                    @keydown.prevent="recordHotkey($event, 'screenshotHotkey')"
                  />
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('点击截图按钮时保留当前窗口') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('关闭后点击截图图标将自动隐藏主窗口再截屏') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.keepWindowOnScreenshot" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>
            </section>

            <!-- Group 4: 好友与清理 -->
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('好友与清理') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('自动删除长期未登录好友') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('定期清理超时未在线的离线联系人，保留已有聊天记录') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.autoDeleteInactiveFriends" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('未登录清理天数') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('离线超过设定天数后自动清理，对方再次上线可重新发现') }}</div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0 text-[12.5px] text-[#4E5969]">
                    <input
                      v-model.number="desktopCfg.autoDeleteInactiveDays"
                      type="number"
                      min="1"
                      max="3650"
                      :disabled="!desktopCfg.autoDeleteInactiveFriends"
                      class="w-[80px] rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1.5 text-right font-mono text-[12.5px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none disabled:bg-[#F5F6F7] disabled:text-[#BBBFC4]"
                    />
                    <span>{{ $t('天') }}</span>
                  </div>
                </div>

                <div v-if="isElectron" class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ t('settings.system.minimizeToTray') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ t('settings.system.minimizeToTrayDesc') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.minimizeToTray" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>
            </section>

            <!-- Group 5: 语言设置 -->
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ t('settings.system.languageGroup') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ t('settings.system.languageLabel') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ t('settings.system.languageDesc') }}</div>
                  </div>
                  <select
                    :value="desktopCfg.language"
                    class="w-[160px] shrink-0 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1.5 text-[12.5px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                    @change="onSelectLanguage($event.target.value)"
                  >
                    <option
                      v-for="loc in SUPPORTED_LOCALES"
                      :key="loc.id"
                      :value="loc.id"
                    >
                      {{ loc.label }}
                    </option>
                  </select>
                </div>
              </div>
            </section>
          </template>

          <!-- Tab: 兼容配置 -->
          <template v-else-if="activeTab === 'compat'">
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('协议兼容与端口') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('兼容飞鸽传书 / 飞秋 / 内网通（IPMsg 协议）') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">
                      {{ $t('开启后自动发现局域网内的飞鸽传书、飞秋、内网通用户，支持互发消息、图片与文件') }}
                    </div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.ipmsg2425Enabled" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('兼容通信端口（UDP / TCP）') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">
                      {{ $t('默认 2425；若本机同时运行其他 IPMsg 客户端或公司内网定制了端口，可在此修改') }}
                    </div>
                  </div>
                  <input
                    v-model.number="desktopCfg.ipmsgPort"
                    type="number"
                    min="1"
                    max="65535"
                    class="w-[96px] shrink-0 rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1.5 text-right font-mono text-[12.5px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                  />
                </div>

                <!-- 端口占用检测与恢复 -->
                <div v-if="isElectron" class="px-4 py-3.5 space-y-2.5">
                  <div class="flex items-center justify-between gap-3">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('端口占用检测与恢复') }}</div>
                    <div class="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                        @click="checkCompatPortStatus"
                      >
                        {{ $t('检测端口状态') }}
                      </button>
                      <button
                        type="button"
                        class="rounded-[6px] border border-[#EF4444]/40 bg-[#EF4444]/5 px-3 py-1.5 text-[12px] font-medium text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
                        @click="forceRecoverCompat"
                      >
                        {{ $t('释放占用并恢复') }}
                      </button>
                    </div>
                  </div>

                  <div
                    v-if="compatStatus"
                    class="rounded-[6px] px-3 py-2 text-[12px] space-y-1"
                    :class="
                      compatStatus.running
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-rose-50 text-rose-700'
                    "
                  >
                    <div class="font-medium">
                      <template v-if="compatStatus.running">
                        ✓ 端口 {{ compatStatus.checkedPort }} 正常运行中（已发现 {{ compatStatus.peerCount }} 位兼容用户）
                      </template>
                      <template v-else-if="compatStatus.occupiedByOther">
                        ✕ 端口 {{ compatStatus.checkedPort }} 被第三方程序占用，请点击“释放占用并恢复”
                      </template>
                      <template v-else>
                        ⚠ 兼容模式未启动：{{ compatStatus.lastError || '请检查配置后保存或点击恢复' }}
                      </template>
                    </div>
                    <div v-if="compatStatus.occupantInfo" class="font-mono text-[11px] opacity-85 break-all">
                      {{ compatStatus.occupantInfo }}
                    </div>
                  </div>
                </div>

                <!-- 防火墙与跨段连通性检测 -->
                <div v-if="isElectron" class="px-4 py-3.5 space-y-2.5">
                  <div>
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('防火墙与跨段连通性检测') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">
                      {{ $t('排查跨网段（如 172.16 ↔ 172.26）看得到飞鸽却看不到内网Link的问题') }}
                    </div>
                  </div>

                  <div class="flex gap-2">
                    <input
                      v-model="probeTargetIp"
                      type="text"
                      :placeholder="$t('可选：输入同事 IP 进行直连探测（如 172.26.1.88）')"
                      class="flex-1 rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 font-mono text-[12px] text-[#1F2329] placeholder-[#BBBFC4] focus:border-[#1677FF] focus:outline-none"
                      @keyup.enter="runFirewallCheck"
                    />
                    <button
                      type="button"
                      :disabled="checkingFirewall"
                      class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] disabled:opacity-50 transition-colors"
                      @click="runFirewallCheck"
                    >
                      {{ checkingFirewall ? $t('检测中...') : $t('检测防火墙与端口') }}
                    </button>
                  </div>

                  <div v-if="firewallDiag" class="rounded-[6px] bg-[#F7F8FA] p-3 text-[12px] space-y-2">
                    <div class="flex flex-wrap gap-2">
                      <span
                        class="rounded px-2 py-0.5 font-mono text-[11px]"
                        :class="firewallDiag.localPorts.p2pHttp.running && firewallDiag.loopbackOk ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'"
                      >
                        P2P TCP {{ firewallDiag.localPorts.p2pHttp.port }}: {{ firewallDiag.localPorts.p2pHttp.running && firewallDiag.loopbackOk ? '正常' : '异常' }}
                      </span>
                      <span
                        class="rounded px-2 py-0.5 font-mono text-[11px]"
                        :class="firewallDiag.localPorts.p2pUdp.running ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'"
                      >
                        发现 UDP {{ firewallDiag.localPorts.p2pUdp.port }}: {{ firewallDiag.localPorts.p2pUdp.running ? '正常' : '未监听' }}
                      </span>
                      <span
                        class="rounded px-2 py-0.5 font-mono text-[11px]"
                        :class="firewallDiag.localPorts.compat.running ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'"
                      >
                        兼容 {{ firewallDiag.localPorts.compat.port }}: {{ firewallDiag.localPorts.compat.running ? '正常' : '未运行' }}
                      </span>
                    </div>

                    <div class="text-[#4E5969]">
                      <span class="font-medium text-[#1F2329]">{{ $t('系统防火墙：') }}</span>{{ firewallDiag.firewall.summary }}
                    </div>

                    <div
                      v-if="firewallDiag.targetProbe"
                      class="rounded px-2.5 py-1.5"
                      :class="firewallDiag.targetProbe.p2pReachable ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'"
                    >
                      <template v-if="firewallDiag.targetProbe.invalid">
                        ✕ 目标 IP 格式不正确：{{ firewallDiag.targetProbe.ip }}
                      </template>
                      <template v-else-if="firewallDiag.targetProbe.p2pReachable">
                        ✓ 已成功连通 {{ firewallDiag.targetProbe.ip }}:{{ firewallDiag.targetProbe.p2pPort }}，对方已加入联系人列表
                      </template>
                      <template v-else-if="!firewallDiag.targetProbe.inWhitelist">
                        ⚠ {{ firewallDiag.targetProbe.ip }} 不在当前白名单网段内
                      </template>
                      <template v-else>
                        ✕ 无法连通 {{ firewallDiag.targetProbe.ip }}:{{ firewallDiag.targetProbe.p2pPort }}（TCP 探测超时或被拒，请确认对方已开启内网Link且双方防火墙已放行 {{ firewallDiag.localPorts.p2pHttp.port }}/TCP 与 {{ firewallDiag.localPorts.p2pUdp.port }}/UDP）
                      </template>
                    </div>

                    <div
                      v-if="firewallDiag.unreachableHints && firewallDiag.unreachableHints.length"
                      class="rounded bg-amber-50 px-2.5 py-1.5 text-amber-800 space-y-0.5"
                    >
                      <div class="font-medium">{{ $t('⚠ 检测到通过 2425 广播发现但 P2P 探测不通的内网Link同事：') }}</div>
                      <div class="font-mono text-[11px]">
                        {{ firewallDiag.unreachableHints.map((h) => `${h.ip}:${h.port}`).join('，') }}
                      </div>
                      <div class="text-[11px]">通常是因为双方或网络防火墙只放行了 2425，拦截了 {{ firewallDiag.localPorts.p2pHttp.port }}/TCP。</div>
                    </div>

                    <div v-if="firewallDiag.firewall.commands && firewallDiag.firewall.commands.length" class="pt-1 border-t border-[#F2F3F5] space-y-1">
                      <div class="flex items-center justify-between">
                        <span class="text-[11px] text-[#8F959E]">{{ $t('如需手动放行端口（管理员终端执行）：') }}</span>
                        <button
                          type="button"
                          class="text-[11px] text-[#2F7CF6] hover:underline"
                          @click="copyFirewallCommands"
                        >
                          {{ $t('复制放行命令') }}
                        </button>
                      </div>
                      <pre class="overflow-x-auto rounded bg-white p-2 font-mono text-[10.5px] text-[#4E5969]">{{ firewallDiag.firewall.commands.join('\n') }}</pre>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <!-- 协议与客户端兼容明细折叠面板 -->
            <section>
              <button
                type="button"
                class="flex w-full items-center justify-between rounded-[6px] bg-[#F7F8FA] px-4 py-2.5 text-left hover:bg-[#F2F3F5] transition-colors"
                @click="showCompatMatrix = !showCompatMatrix"
              >
                <div class="min-w-0">
                  <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('协议与客户端兼容明细') }}</div>
                  <div class="text-[11.5px] text-[#8F959E]">
                    {{ $t('内网Link 原生直连与飞鸽传书 / 飞秋 / 内网通 (IPMsg 2425) 互通能力对照') }}
                  </div>
                </div>
                <ChevronDown
                  class="h-4 w-4 shrink-0 text-[#8F959E] transition-transform duration-200"
                  :class="showCompatMatrix ? 'rotate-180' : ''"
                />
              </button>

              <div v-show="showCompatMatrix" class="mt-2 overflow-hidden">
                <table class="w-full border-collapse text-left text-[11.5px]">
                  <thead class="border-b border-[#F2F3F5] text-[#8F959E]">
                    <tr>
                      <th class="px-2.5 py-2 font-medium w-[112px]">{{ $t('功能项目') }}</th>
                      <th class="px-2.5 py-2 font-medium w-[108px]">{{ $t('内网Link 互通') }}</th>
                      <th class="px-2.5 py-2 font-medium w-[124px]">{{ $t('飞鸽 / 飞秋 / 内网通') }}</th>
                      <th class="px-2.5 py-2 font-medium">{{ $t('明细说明') }}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-[#F2F3F5] text-[#4E5969]">
                    <tr v-for="row in compatMatrix" :key="row.feature" class="hover:bg-[#FAFBFD]">
                      <td class="px-2.5 py-2 font-medium text-[#1F2329]">{{ row.feature }}</td>
                      <td class="px-2.5 py-2">
                        <span class="inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium bg-emerald-50 text-emerald-700">
                          {{ row.nvv }}
                        </span>
                      </td>
                      <td class="px-2.5 py-2">
                        <span
                          class="inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium"
                          :class="row.ipmsgClass"
                        >
                          {{ row.ipmsg }}
                        </span>
                      </td>
                      <td class="px-2.5 py-2 text-[11px] text-[#646A73]">{{ row.detail }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </template>

          <!-- Tab: 消息通知 -->
          <template v-else-if="activeTab === 'notify'">
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('消息提醒') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('收到新消息时弹出系统桌面通知') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('窗口未激活或最小化时在桌面右下角弹出消息提示') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.enableNotifications" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('未读消息托盘图标闪烁') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('收到新消息且窗口不在前台时，托盘图标闪烁提醒') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.enableTrayFlash" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('显示“对方正在输入...”状态') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('关闭后聊天窗口顶部将不再显示对方正在输入的实时提示') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.enableTypingIndicator" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>
            </section>

            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('互动与特效') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('允许单聊窗口抖动提醒') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('收到好友发送的“窗口抖动”时自动弹出聊天窗口并震动') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.enableWindowShake" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('开启“拍一拍”头像互动动画') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('群聊/单聊双击头像或被拍一拍时展示头像抖动动画') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.enableNudgeAnimation" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('开启“拍一拍”全屏碎屏动画特效') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('被同事拍一拍时在屏幕中央展示玻璃碎裂特效（不遮挡鼠标操作）') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.enableScreenCrackNudge" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>
            </section>

            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('协作权限') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('允许接收远程协助邀请') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('关闭后将自动拒收同事发来的远程控制或协助观看请求，保护桌面隐私') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.enableRemoteAssistReceive" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>
            </section>
          </template>

          <!-- Tab: 文档/文件管理 -->
          <template v-else-if="activeTab === 'files'">
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('文件接收策略') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('自动接受内网文件') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('开启后收到同事或飞鸽传书发送的文件时自动保存到本地目录') }}</div>
                  </div>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.autoAcceptFiles" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>

                <template v-if="desktopCfg.autoAcceptFiles">
                  <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div class="min-w-0">
                      <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('仅自动接收小于指定大小的文件') }}</div>
                      <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('超过该大小的文件将由您手动点击下载，防止大文件占满磁盘') }}</div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0 text-[12.5px] text-[#4E5969]">
                      <input
                        v-model.number="desktopCfg.autoAcceptMaxMB"
                        type="number"
                        min="1"
                        max="2048"
                        class="w-[80px] rounded-[6px] border border-[#DCDFE6] bg-white px-2.5 py-1.5 text-right font-mono text-[12.5px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                      />
                      <span>MB</span>
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                    <div class="min-w-0">
                      <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('高危可执行文件需手动确认下载') }}</div>
                      <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('如 .exe / .bat / .ps1 / .sh / .msi / .vbs 等脚本与程序不自动落盘') }}</div>
                    </div>
                    <label class="relative inline-flex cursor-pointer items-center shrink-0">
                      <input v-model="desktopCfg.blockDangerousAutoAccept" type="checkbox" class="sr-only peer" />
                      <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                    </label>
                  </div>
                </template>
              </div>
            </section>

            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('存储目录与备份') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="px-4 py-3.5 space-y-2">
                  <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('文件自动保存目录') }}</div>
                  <div class="flex items-center gap-2">
                    <div
                      class="flex-1 min-w-0 truncate rounded-[6px] bg-[#F7F8FA] px-3 py-1.5 font-mono text-[12px] text-[#4E5969]"
                      :title="desktopCfg.autoSaveDir || '下载目录/NVV-Link'"
                    >
                      {{ desktopCfg.autoSaveDir || '下载目录/NVV-Link' }}
                    </div>
                    <button
                      type="button"
                      class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="openSaveDir"
                    >
                      {{ $t('打开目录') }}
                    </button>
                    <button
                      type="button"
                      class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="changeSaveDir"
                    >
                      {{ $t('更改目录') }}
                    </button>
                  </div>
                </div>

                <div class="px-4 py-3.5 space-y-2">
                  <div class="flex items-center justify-between gap-2">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('聊天记录持久化目录（防重启丢失）') }}</div>
                    <button
                      type="button"
                      class="text-[11.5px] text-[#2F7CF6] hover:underline"
                      :title="$t('从持久化目录的 chat-store.json 恢复聊天记录')"
                      @click="restoreChatStoreFromDir"
                    >
                      {{ $t('从本地恢复') }}
                    </button>
                  </div>
                  <div class="flex items-center gap-2">
                    <div
                      class="flex-1 min-w-0 truncate rounded-[6px] bg-[#F7F8FA] px-3 py-1.5 font-mono text-[12px] text-[#4E5969]"
                      :title="desktopCfg.chatStoreDir || '系统默认用户数据目录'"
                    >
                      {{ desktopCfg.chatStoreDir || '系统默认用户数据目录' }}
                    </div>
                    <button
                      type="button"
                      class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="openChatStoreDir"
                    >
                      {{ $t('打开目录') }}
                    </button>
                    <button
                      type="button"
                      class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="changeChatStoreDir"
                    >
                      {{ $t('更改目录') }}
                    </button>
                  </div>
                  <div v-if="isElectron && chatStoreStatus" class="rounded-[6px] bg-[#F7F8FA] px-3 py-2 text-[11.5px] text-[#5C6B7F] space-y-1">
                    <div class="flex items-center justify-between">
                      <span>
                        {{ $t('主备份：') }}
                        <span v-if="chatStoreStatus.primary?.exists" class="text-emerald-700 font-medium">
                          {{ $t('正常') }} ({{ formatBytesShort(chatStoreStatus.primary.size) }} · {{ formatTimeShort(chatStoreStatus.primary.mtimeMs) }})
                        </span>
                        <span v-else class="text-amber-700">{{ $t('未生成') }}</span>
                      </span>
                      <button type="button" class="text-[#2F7CF6] hover:underline" @click="refreshChatStoreStatus">
                        {{ $t('刷新状态') }}
                      </button>
                    </div>
                    <div v-if="chatStoreStatus.fallback && chatStoreStatus.fallback.path !== chatStoreStatus.primary?.path">
                      {{ $t('兜底备份：') }}
                      <span v-if="chatStoreStatus.fallback.exists" class="text-emerald-700 font-medium">
                        {{ $t('正常') }} ({{ formatBytesShort(chatStoreStatus.fallback.size) }} · {{ formatTimeShort(chatStoreStatus.fallback.mtimeMs) }})
                      </span>
                      <span v-else class="text-amber-700">{{ $t('未生成') }}</span>
                    </div>
                    <div v-if="chatStoreStatus.lastSave?.primaryError" class="text-rose-600 break-all">
                      主目录写入错误：{{ chatStoreStatus.lastSave.primaryError }}
                    </div>
                    <div v-if="chatStoreStatus.lastSave?.fallbackError" class="text-rose-600 break-all">
                      兜底目录写入错误：{{ chatStoreStatus.lastSave.fallbackError }}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('数据迁移与清理') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('记录与配置迁移（导出 / 导入）') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('导出全部会话、聊天记录、联系人、收藏表情及效率工具为 JSON') }}</div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="handleExportBackup"
                    >
                      {{ $t('导出记录备份') }}
                    </button>
                    <button
                      type="button"
                      class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="importFileInputRef?.click()"
                    >
                      {{ $t('导入记录备份') }}
                    </button>
                    <input
                      ref="importFileInputRef"
                      type="file"
                      accept=".json,application/json"
                      class="hidden"
                      @change="handleImportBackup"
                    />
                  </div>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('本地聊天缓存') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('清空本地 IndexedDB 中保存的会话与历史消息记录') }}</div>
                  </div>
                  <button
                    type="button"
                    class="shrink-0 rounded-[6px] border border-[#EF4444]/40 bg-[#EF4444]/5 px-3 py-1.5 text-[12px] font-medium text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
                    @click="handleResetCache"
                  >
                    {{ $t('清空缓存') }}
                  </button>
                </div>
              </div>
            </section>
          </template>

          <!-- Tab: 自定义面板 -->
          <template v-else-if="activeTab === 'panel'">
            <section>
              <div class="flex items-center justify-between gap-3 px-1 pb-3">
                <div>
                  <div class="flex items-center gap-2 text-[13px] font-medium text-[#1F2329]">
                    <span>{{ $t('左侧边栏快捷功能') }}</span>
                    <span class="rounded bg-[#E8F3FF] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#1677FF]">
                      {{ enabledNavPanelCount }} / {{ MAX_NAV_PANEL_ITEMS }}
                    </span>
                  </div>
                  <div class="mt-0.5 text-[12px] text-[#8F959E]">
                    {{ $t('选择需要直接显示在左侧导航栏底部的快捷按钮（最多勾选 3 个）；其余功能仍可在左下角「菜单」中找到。') }}
                  </div>
                </div>
                <button
                  type="button"
                  class="shrink-0 rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                  @click="resetNavPanelDefaults"
                >
                  {{ $t('恢复默认') }}
                </button>
              </div>

              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div
                  v-for="opt in navPanelOptions"
                  :key="opt.id"
                  class="flex items-center justify-between gap-4 px-4 py-3.5 transition-opacity"
                  :class="!isNavPanelItemEnabled(opt.id) && enabledNavPanelCount >= MAX_NAV_PANEL_ITEMS ? 'opacity-55' : ''"
                >
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t(opt.label) }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t(opt.desc) }}</div>
                  </div>
                  <label
                    class="relative inline-flex items-center shrink-0"
                    :class="!isNavPanelItemEnabled(opt.id) && enabledNavPanelCount >= MAX_NAV_PANEL_ITEMS ? 'cursor-not-allowed' : 'cursor-pointer'"
                  >
                    <input
                      type="checkbox"
                      :checked="isNavPanelItemEnabled(opt.id)"
                      :disabled="!isNavPanelItemEnabled(opt.id) && enabledNavPanelCount >= MAX_NAV_PANEL_ITEMS"
                      class="sr-only peer"
                      @change="toggleNavPanelItem(opt.id)"
                    />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>
            </section>
          </template>

          <!-- Tab: 关于 -->
          <template v-else-if="activeTab === 'about'">
            <div class="space-y-4">
              <!-- Section 1: Compact Horizontal Brand & Actions -->
              <div class="space-y-3 pb-2">
                <div class="flex items-center gap-3.5">
                  <img
                    :src="appIconUrl"
                    :alt="$t('内网Link')"
                    class="h-14 w-14 shrink-0 rounded-[12px] object-cover"
                  />
                  <div class="min-w-0 space-y-1">
                    <div class="flex items-center gap-2">
                      <span class="text-[15.5px] font-semibold text-[#1F2329]">{{ $t('内网Link') }}</span>
                      <span class="rounded bg-[#E8F3FF] px-2 py-0.5 font-mono text-[11px] font-medium text-[#1677FF]">
                        v{{ desktopInfo.version || '1.3.2' }}
                      </span>
                    </div>
                    <div class="text-[12px] text-[#8F959E]">{{ $t('轻量级纯局域网直连即时通讯客户端') }}</div>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    :disabled="checkingUpdate"
                    class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] disabled:opacity-50 transition-colors"
                    @click="handleCheckUpdate"
                  >
                    {{ checkingUpdate ? $t('检查中...') : $t('检查更新') }}
                  </button>
                  <button
                    v-if="isElectron"
                    type="button"
                    class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                    @click="openWhatsNew"
                  >
                    {{ $t('版本更新说明') }}
                  </button>
                  <button
                    type="button"
                    class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                    @click="openGuide"
                  >
                    {{ $t('查看功能引导') }}
                  </button>
                  <button
                    v-if="isElectron"
                    type="button"
                    class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                    @click="openLogExportModal"
                  >
                    {{ $t('导出日志') }}
                  </button>
                </div>

                <div v-if="isElectron" class="flex items-center justify-between gap-4 pt-1">
                  <span class="text-[12px] text-[#8F959E]">{{ $t('自动低频检查更新（纯内网静默跳过）') }}</span>
                  <label class="relative inline-flex cursor-pointer items-center shrink-0">
                    <input v-model="desktopCfg.autoCheckUpdate" type="checkbox" class="sr-only peer" />
                    <div class="h-5 w-9 rounded-full bg-[#DCDFE6] transition-colors peer-checked:bg-[#1677FF] after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow-sm after:transition-transform peer-checked:translate-x-4" />
                  </label>
                </div>
              </div>

              <!-- Update Banner if new version found -->
              <div
                v-if="state.updateInfo?.hasUpdate"
                class="rounded-[8px] bg-amber-50 p-3 text-[12px] space-y-1.5"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="font-semibold text-amber-900">
                    发现新版本 v{{ state.updateInfo.latestVersion }}（{{ state.updateInfo.source === 'gitee' ? 'Gitee' : 'GitHub' }}）
                  </span>
                  <div class="flex items-center gap-2">
                    <button
                      v-if="hasUnreadUpdate"
                      type="button"
                      class="text-[11px] text-amber-700 hover:underline"
                      @click="handleIgnoreUpdate(state.updateInfo.latestVersion)"
                    >
                      {{ $t('忽略此版本') }}
                    </button>
                    <a
                      :href="state.updateInfo.url"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="rounded-[6px] bg-[#2F7CF6] px-2.5 py-1 text-[11.5px] text-white hover:bg-[#246BE0] transition"
                    >
                      {{ $t('前往下载') }}
                    </a>
                  </div>
                </div>
                <div v-if="state.updateInfo.notes" class="max-h-24 overflow-y-auto pr-1">
                  <ReleaseNotesView :notes="state.updateInfo.notes" compact />
                </div>
              </div>

              <!-- Section 2: Minimal Open Source & Feedback -->
              <section>
                <div class="mb-2 flex items-center justify-between px-1">
                  <div class="text-[12px] font-medium text-[#8F959E]">{{ $t('开源仓库与反馈') }}</div>
                  <span class="text-[11px] text-[#8F959E]">{{ $t('⭐ 欢迎 Star 与提 Issues') }}</span>
                </div>

                <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                  <div class="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div class="flex items-center gap-2 min-w-0">
                      <svg class="h-4 w-4 shrink-0 text-[#1F2329]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                      </svg>
                      <span class="text-[12.5px] font-medium text-[#1F2329]">GitHub</span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <a
                        href="https://github.com/moryHub/nvv-link"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1 rounded-[6px] bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-100 transition"
                      >
                        ⭐ {{ currentLocale === 'en-US' ? 'Star' : '去 Star' }}
                      </a>
                      <a
                        href="https://github.com/moryHub/nvv-link/issues/new"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1 rounded-[6px] bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-medium text-[#2F7CF6] hover:bg-[#DFEBFB] transition"
                      >
                        💬 {{ currentLocale === 'en-US' ? 'Issue' : '提 Issue' }}
                      </a>
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div class="flex items-center gap-2 min-w-0">
                      <svg class="h-4 w-4 shrink-0 text-[#C71D23]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M11.984 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.016 0zm6.09 5.333c.328 0 .593.266.592.593v1.482a.594.594 0 0 1-.593.592H9.777c-.982 0-1.778.796-1.778 1.778v5.63c0 .327.266.592.593.592h5.63c.982 0 1.778-.796 1.778-1.778v-.296a.593.593 0 0 0-.592-.593h-4.15a.592.592 0 0 1-.592-.592v-1.482a.593.593 0 0 1 .593-.592h6.815c.327 0 .593.265.593.592v3.408a4 4 0 0 1-4 4H5.926a.593.593 0 0 1-.593-.593V9.778a4.444 4.444 0 0 1 4.445-4.444h8.296z" />
                      </svg>
                      <span class="text-[12.5px] font-medium text-[#1F2329]">Gitee</span>
                      <span class="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] text-emerald-700">
                        {{ $t('国内镜像') }}
                      </span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <a
                        href="https://gitee.com/moryHub/nvv-link"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1 rounded-[6px] bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-100 transition"
                      >
                        ⭐ {{ currentLocale === 'en-US' ? 'Star' : '去 Star' }}
                      </a>
                      <a
                        href="https://gitee.com/moryHub/nvv-link/issues/new"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1 rounded-[6px] bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-medium text-[#2F7CF6] hover:bg-[#DFEBFB] transition"
                      >
                        💬 {{ currentLocale === 'en-US' ? 'Issue' : '提 Issue' }}
                      </a>
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div class="flex items-center gap-2 min-w-0">
                      <svg class="h-4 w-4 shrink-0 text-[#2F7CF6]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M2 12h20" />
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                      </svg>
                      <span class="text-[12.5px] font-medium text-[#1F2329]">{{ $t('官方网站') }}</span>
                      <span class="font-mono text-[11.5px] text-[#8F959E]">moryhub.com</span>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <a
                        href="https://moryhub.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        class="inline-flex items-center gap-1 rounded-[6px] bg-[#EEF5FF] px-2.5 py-1 text-[11px] font-medium text-[#2F7CF6] hover:bg-[#DFEBFB] transition"
                      >
                        {{ $t('访问官网') }}
                      </a>
                    </div>
                  </div>
                </div>
              </section>

              <!-- Section 3: Minimal Single-line Footer -->
              <div class="pt-0.5 text-center text-[11.5px] text-[#8F959E]">
                {{ $t('作者：Mory <mory88@126.com> · 开源协议：AGPL-3.0') }}
              </div>
            </div>

            <!-- Log Export Modal -->
            <div
              v-if="showLogExportModal"
              class="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4"
              @click.self="showLogExportModal = false"
            >
              <div class="w-full max-w-[420px] rounded-[10px] border border-[#E5E6EB] bg-white shadow-2xl overflow-hidden text-[12px]">
                <div class="flex items-center justify-between border-b border-[#E5E6EB] px-4 py-3">
                  <div class="flex items-center gap-2">
                    <span class="text-[14px] font-semibold text-[#1F2329]">{{ $t('导出日志') }}</span>
                    <span class="rounded bg-[#F7F8FA] border border-[#E5E6EB] px-2 py-0.5 text-[10.5px] text-[#8F959E]">
                      <template v-if="logSummary && logSummary.fileCount > 0">
                        {{ currentLocale === 'en-US' ? `${logSummary.fileCount} days · ${formatBytes(logSummary.totalBytes)}` : `共 ${logSummary.fileCount} 天 · ${formatBytes(logSummary.totalBytes)}` }}
                      </template>
                      <template v-else>{{ $t('暂无日志') }}</template>
                    </span>
                  </div>
                  <button
                    type="button"
                    class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
                    @click="showLogExportModal = false"
                  >
                    <X class="h-4 w-4" />
                  </button>
                </div>

                <div class="p-4 space-y-3.5">
                  <div class="rounded-[6px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11.5px] leading-[1.6] text-emerald-800">
                    <template v-if="currentLocale === 'en-US'">
                      Logs only contain app status, network diagnostics, and stack traces. <strong>No chat content or passwords</strong> are included—safe to attach to GitHub / Gitee Issues.
                    </template>
                    <template v-else>
                      {{ $t('日志仅包含应用运行状态、网络诊断与异常堆栈，') }}<strong>{{ $t('不包含聊天内容、密码等任何敏感信息') }}</strong>{{ $t('，可放心贴到 GitHub / Gitee Issue 中，方便作者快速定位问题。') }}
                    </template>
                  </div>

                  <div class="space-y-2">
                    <div class="text-[12px] font-medium text-[#1F2329]">{{ $t('选择需要下载的时间范围') }}</div>
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button
                        v-for="opt in logRangeOptions"
                        :key="opt.id"
                        type="button"
                        :class="
                          logRangePreset === opt.id
                            ? 'border-[#1677FF] bg-[#E8F3FF] text-[#1677FF] font-medium'
                            : 'border-[#E5E6EB] bg-white text-[#5C6B7F] hover:bg-[#F5F6F7]'
                        "
                        class="rounded-[5px] border px-2.5 py-1 text-[11.5px] transition"
                        @click="selectLogRange(opt.id)"
                      >
                        {{ $t(opt.label) }}
                      </button>
                    </div>
                  </div>

                  <div v-if="logRangePreset === 'custom'" class="flex items-center gap-2">
                    <input
                      v-model="logStartDate"
                      type="date"
                      class="flex-1 rounded-[5px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12px] text-[#1F2329]"
                    />
                    <span class="text-[#8F959E]">{{ $t('至') }}</span>
                    <input
                      v-model="logEndDate"
                      type="date"
                      class="flex-1 rounded-[5px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12px] text-[#1F2329]"
                    />
                  </div>
                </div>

                <div class="flex items-center justify-between border-t border-[#E5E6EB] bg-[#F7F8FA] px-4 py-3">
                  <button
                    type="button"
                    class="text-[11.5px] text-[#5C6B7F] hover:text-[#1F2329] hover:underline"
                    @click="handleOpenLogsDir"
                  >
                    {{ $t('打开日志目录') }}
                  </button>
                  <div class="flex items-center gap-2">
                    <button
                      type="button"
                      class="rounded-[5px] border border-[#E5E6EB] bg-white px-3 py-1.5 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                      @click="showLogExportModal = false"
                    >
                      {{ $t('取消') }}
                    </button>
                    <button
                      type="button"
                      :disabled="exportingLogs || !logSummary?.fileCount"
                      class="rounded-[5px] bg-[#2F7CF6] px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-[#246BE0] disabled:opacity-50 transition"
                      @click="handleExportLogs"
                    >
                      {{ exportingLogs ? $t('下载中...') : $t('下载日志 (.zip)') }}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- Tab 2: Personal Profile -->
          <template v-else-if="activeTab === 'profile'">
            <section>
              <div class="mb-2 px-1 text-[12px] font-medium text-[#8F959E]">{{ $t('基本信息') }}</div>
              <div class="divide-y divide-[#F2F3F5] border-t border-[#F2F3F5]">
                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      class="group relative shrink-0 rounded-[6px] overflow-hidden cursor-pointer ring-1 ring-black/10 hover:ring-[#1677FF] transition"
                      :title="$t('更换头像')"
                      @click="showAvatarPicker = true"
                    >
                      <Avatar
                        :name="form.name || state.currentUser.name"
                        :color="state.currentUser.avatarColor"
                        :avatar="form.avatar"
                        :size="44"
                      />
                    </button>
                    <div class="min-w-0">
                      <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('头像设置') }}</div>
                      <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('点击左侧头像或右侧按钮从 88 款头像中选择') }}</div>
                    </div>
                  </div>
                  <div class="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="showAvatarPicker = true"
                    >
                      {{ $t('更换头像') }}
                    </button>
                    <button
                      v-if="form.avatar"
                      type="button"
                      class="rounded-[6px] border border-[#DCDFE6] bg-[#F7F8FA] px-3 py-1.5 text-[12px] font-medium text-[#4E5969] hover:bg-[#EAECEF] hover:text-[#1F2329] transition-colors"
                      @click="form.avatar = ''"
                    >
                      {{ $t('恢复默认') }}
                    </button>
                  </div>
                  <AvatarPickerModal
                    v-model="showAvatarPicker"
                    :selected="form.avatar"
                    :fallback-name="form.name || state.currentUser.name"
                    :fallback-color="state.currentUser.avatarColor"
                    @select="form.avatar = $event"
                  />
                </div>

                <div class="grid grid-cols-2 gap-4 px-4 py-3.5">
                  <div>
                    <label class="block text-[12px] font-medium text-[#8F959E] mb-1.5">{{ $t('姓名 / 昵称') }}</label>
                    <input
                      v-model="form.name"
                      type="text"
                      maxlength="20"
                      class="w-full rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 text-[13px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label class="block text-[12px] font-medium text-[#8F959E] mb-1.5">{{ $t('工号') }}</label>
                    <input
                      v-model="form.empId"
                      type="text"
                      maxlength="20"
                      class="w-full rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 text-[13px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                    />
                  </div>
                </div>

                <div class="px-4 py-3.5">
                  <label class="block text-[12px] font-medium text-[#8F959E] mb-1.5">{{ $t('部门 / 终端说明') }}</label>
                  <input
                    v-model="form.dept"
                    type="text"
                    maxlength="30"
                    class="w-full rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 text-[13px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                  />
                </div>

                <div class="px-4 py-3.5">
                  <label class="block text-[12px] font-medium text-[#8F959E] mb-1.5">{{ $t('个人介绍') }}</label>
                  <textarea
                    v-model="form.bio"
                    rows="2"
                    maxlength="120"
                    :placeholder="$t('介绍一下自己的职责、负责项目或个性签名（最多 120 字）')"
                    class="w-full resize-none rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 text-[13px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                  />
                </div>

                <div class="px-4 py-3.5">
                  <label class="block text-[12px] font-medium text-[#8F959E] mb-1.5">{{ $t('拍一拍后缀（群聊/单聊双击头像触发）') }}</label>
                  <input
                    v-model="form.nudgeSuffix"
                    type="text"
                    maxlength="20"
                    :placeholder="$t('例如：的肩膀、的工位（留空则无后缀）')"
                    class="w-full rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 text-[13px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
                  />
                  <div class="mt-1.5 text-[11.5px] text-[#8F959E]">
                    {{ currentLocale === 'en-US' ? `Preview: Colleague nudged "${form.name || 'Me'}"${form.nudgeSuffix ? ` ${form.nudgeSuffix}` : ''}` : `预览：同事 拍了拍 “${form.name || '我'}”${form.nudgeSuffix ? ` ${form.nudgeSuffix}` : ''}` }}
                  </div>
                </div>

                <div class="flex items-center justify-between gap-4 px-4 py-3.5">
                  <div class="min-w-0">
                    <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('在线状态') }}</div>
                    <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('向局域网同事展示当前工作状态') }}</div>
                  </div>
                  <div class="flex items-center gap-1 rounded-[7px] bg-[#ECEEF2] p-1 shrink-0">
                    <button
                      v-for="s in statusChoices"
                      :key="s.value"
                      type="button"
                      class="flex items-center gap-1.5 rounded-[5px] px-3 py-1 text-[12px] font-medium transition-colors"
                      :class="
                        form.status === s.value
                          ? 'bg-white text-[#1677FF] shadow-sm'
                          : 'text-[#5C6B7F] hover:text-[#1F2329]'
                      "
                      @click="form.status = s.value"
                    >
                      <span class="h-2 w-2 rounded-full" :class="s.dot" />
                      {{ $t(s.label) }}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </template>

          <!-- Tab 3: Communication Mode & Cache -->
          <template v-else-if="activeTab === 'mode'">
            <div class="space-y-2.5">
              <button
                v-if="isElectron"
                type="button"
                class="flex w-full items-center justify-between gap-4 rounded-[8px] border px-4 py-3.5 text-left transition-colors"
                :class="form.mode === 'lan' ? 'border-[#2F7CF6] bg-[#2F7CF6]/5' : 'border-[#DCDFE6] hover:bg-[#F7F8FA]'"
                @click="form.mode = 'lan'"
              >
                <div class="min-w-0">
                  <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('免服务端局域网直连模式（推荐）') }}</div>
                  <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('无需开启中心服务器，按白名单网段自动发现并直接与在线同事聊天') }}</div>
                </div>
                <span
                  class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                  :class="form.mode === 'lan' ? 'border-[#2F7CF6]' : 'border-[#C9CDD4]'"
                >
                  <span v-if="form.mode === 'lan'" class="h-2 w-2 rounded-full bg-[#2F7CF6]" />
                </span>
              </button>

              <button
                type="button"
                class="flex w-full items-center justify-between gap-4 rounded-[8px] border px-4 py-3.5 text-left transition-colors"
                :class="form.mode === 'mock' ? 'border-[#2F7CF6] bg-[#2F7CF6]/5' : 'border-[#DCDFE6] hover:bg-[#F7F8FA]'"
                @click="form.mode = 'mock'"
              >
                <div class="min-w-0">
                  <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('离线演示模式 (Mock)') }}</div>
                  <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('单机内置演示数据预览，自动模拟同事回复') }}</div>
                </div>
                <span
                  class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                  :class="form.mode === 'mock' ? 'border-[#2F7CF6]' : 'border-[#C9CDD4]'"
                >
                  <span v-if="form.mode === 'mock'" class="h-2 w-2 rounded-full bg-[#2F7CF6]" />
                </span>
              </button>

              <button
                type="button"
                class="flex w-full items-center justify-between gap-4 rounded-[8px] border px-4 py-3.5 text-left transition-colors"
                :class="form.mode === 'live' ? 'border-[#2F7CF6] bg-[#2F7CF6]/5' : 'border-[#DCDFE6] hover:bg-[#F7F8FA]'"
                @click="form.mode = 'live'"
              >
                <div class="min-w-0">
                  <div class="text-[13px] font-medium text-[#1F2329]">{{ $t('中心服务端模式 (WebSocket)') }}</div>
                  <div class="mt-0.5 text-[12px] text-[#8F959E]">{{ $t('跨网段或浏览器 Web 版接入中心服务端时使用') }}</div>
                </div>
                <span
                  class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors"
                  :class="form.mode === 'live' ? 'border-[#2F7CF6]' : 'border-[#C9CDD4]'"
                >
                  <span v-if="form.mode === 'live'" class="h-2 w-2 rounded-full bg-[#2F7CF6]" />
                </span>
              </button>
            </div>

            <div v-if="form.mode === 'live'" class="pt-1 space-y-1.5">
              <label class="block text-[12px] font-medium text-[#8F959E]">{{ $t('服务端地址') }}</label>
              <input
                v-model="form.serverUrl"
                type="text"
                placeholder="ws://192.168.10.100:3001"
                class="w-full rounded-[6px] border border-[#DCDFE6] bg-white px-3 py-1.5 font-mono text-[12.5px] text-[#1F2329] focus:border-[#1677FF] focus:outline-none"
              />
            </div>
          </template>
        </div>

        <!-- Footer -->
        <div class="flex shrink-0 justify-between items-center border-t border-[#EBEEF5] bg-white px-6 py-3">
          <div class="flex items-center gap-1.5 font-mono text-[11.5px] text-[#8F959E]">
            <span>
              {{ $t('本机 IP') }}: <button
                type="button"
                class="hover:text-[#1677FF] hover:underline cursor-pointer"
                :title="$t('点击复制本机 IP')"
                @click="copySelfIp"
              >{{ state.currentUser.ip || '-' }}</button>
            </span>
            <span>· {{ $t('平台') }}: {{ desktopInfo.platform }} ({{ desktopInfo.arch }})</span>
          </div>
          <div class="flex gap-2.5">
            <button
              type="button"
              class="rounded-[6px] border border-[#DCDFE6] bg-white px-4 py-1.5 text-[13px] font-medium text-[#4E5969] hover:bg-[#F5F6F7] transition-colors"
              @click="closeSettings"
            >
              {{ t('modal.cancel') }}
            </button>
            <button
              type="button"
              class="rounded-[6px] bg-[#1677FF] px-4 py-1.5 text-[13px] font-medium text-white hover:bg-[#0958D9] transition-colors"
              @click="saveAll"
            >
              {{ t('settings.save') }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import { X, Settings2, User, Radio, FolderOpen, Info, Share2, Bell, Copy, LayoutGrid, ChevronDown } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import AvatarPickerModal from './AvatarPickerModal.vue'
import ReleaseNotesView from './ReleaseNotesView.vue'
import { useImStore } from '../stores/useImStore'
import { formatHMS as formatTimeShort, formatBackupStamp } from '../utils/time'
import { applyThemeMode, getStoredThemeMode, normalizeThemeMode } from '../utils/theme'
import { t, SUPPORTED_LOCALES, currentLocale, setLocale, normalizeLocale } from '../utils/i18n'
import appIconUrl from '../assets/app-icon.png'

const props = defineProps({
  standalone: { type: Boolean, default: false }
})

const {
  state,
  initSettingsWindowState,
  updateProfile,
  applyServerSettings,
  resetLocalCache,
  exportBackupData,
  exportBackupDataAsync,
  importBackupData,
  restoreFromDiskChatStore,
  pruneInactiveContacts,
  hasUnreadUpdate,
  checkForUpdates,
  ignoreUpdateVersion,
  showToast
} = useImStore()
const isElectron = typeof window !== 'undefined' && !!window.electronAPI?.isElectron

const activeTab = ref('profile')
const activeTabLabel = computed(() => tabs.value.find((tab) => tab.id === activeTab.value)?.label || t('settings.title'))
const modalRef = ref(null)
const modalPos = reactive({ x: 120, y: 60 })
let dragOffset = null

function centerModalPosition() {
  if (typeof window === 'undefined') return
  const w = Math.min(760, Math.round(window.innerWidth * 0.94))
  const h = Math.min(590, Math.round(window.innerHeight * 0.9))
  modalPos.x = Math.max(8, Math.round((window.innerWidth - w) / 2))
  modalPos.y = Math.max(8, Math.round((window.innerHeight - h) / 2))
}

function onModalDragMove(e) {
  if (!dragOffset || typeof window === 'undefined') return
  const el = modalRef.value
  const w = el?.offsetWidth || 760
  const h = el?.offsetHeight || 590
  const nextX = e.clientX - dragOffset.dx
  const nextY = e.clientY - dragOffset.dy
  modalPos.x = Math.max(8, Math.min(nextX, Math.max(8, window.innerWidth - Math.min(w, 240))))
  modalPos.y = Math.max(8, Math.min(nextY, Math.max(8, window.innerHeight - Math.min(h, 120))))
}

function stopModalDrag() {
  dragOffset = null
  if (typeof window !== 'undefined') {
    window.removeEventListener('mousemove', onModalDragMove)
    window.removeEventListener('mouseup', stopModalDrag)
  }
}

function startModalDrag(e) {
  if (props.standalone) return
  if (e.button !== 0 || e.target?.closest?.('button, input, select, a, label')) return
  dragOffset = {
    dx: e.clientX - modalPos.x,
    dy: e.clientY - modalPos.y
  }
  window.addEventListener('mousemove', onModalDragMove)
  window.addEventListener('mouseup', stopModalDrag)
}

function closeSettings() {
  if (props.standalone && window.electronAPI?.closeSettingsWindow) {
    window.electronAPI.closeSettingsWindow()
    return
  }
  state.showSettingsModal = false
}

function syncFormFromState() {
  activeTab.value = state.settingsTab || 'system'
  form.name = state.currentUser.name
  form.empId = state.currentUser.empId
  form.dept = state.currentUser.dept
  form.bio = state.currentUser.bio || ''
  form.nudgeSuffix = state.currentUser.nudgeSuffix || ''
  form.avatar = state.currentUser.avatar || ''
  form.status = state.currentUser.status || 'online'
  showAvatarPicker.value = false
  form.mode = state.mode
  form.serverUrl = state.serverUrl
  if (!isElectron) {
    desktopCfg.autoDeleteInactiveFriends = Boolean(state.autoDeleteInactiveFriends)
    desktopCfg.autoDeleteInactiveDays = Math.max(1, Number(state.autoDeleteInactiveDays) || 30)
  }
}

onMounted(async () => {
  if (props.standalone) {
    await initSettingsWindowState()
    syncFormFromState()
    refreshDesktopSettings()
  }
  if (activeTab.value === 'about') {
    selectLogRange(logRangePreset.value)
    refreshLogSummary()
  }
})

watch(
  () => state.settingsTab,
  (tab) => {
    if (props.standalone && tab) {
      activeTab.value = tab
    }
  }
)

onUnmounted(() => {
  stopModalDrag()
})
const newSubnet = ref('')
const compatStatus = ref(null)
const firewallDiag = ref(null)
const checkingFirewall = ref(false)
const checkingUpdate = ref(false)
const probeTargetIp = ref('')
const chatStoreStatus = ref(null)
const importFileInputRef = ref(null)
const showAvatarPicker = ref(false)
const showCompatMatrix = ref(false)
const showLogExportModal = ref(false)
const logSummary = ref(null)
const logRangePreset = ref('7d')
const logStartDate = ref('')
const logEndDate = ref('')
const exportingLogs = ref(false)
const logRangeOptions = [
  { id: 'today', label: '今天' },
  { id: '3d', label: '最近 3 天' },
  { id: '7d', label: '最近 7 天' },
  { id: 'all', label: '全部日志' },
  { id: 'custom', label: '自定义时段' }
]

function formatDateInput(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function selectLogRange(preset) {
  logRangePreset.value = preset
  const now = new Date()
  const todayStr = formatDateInput(now)
  if (preset === 'today') {
    logStartDate.value = todayStr
    logEndDate.value = todayStr
  } else if (preset === '3d') {
    const start = new Date(now.getTime() - 2 * 86400 * 1000)
    logStartDate.value = formatDateInput(start)
    logEndDate.value = todayStr
  } else if (preset === '7d') {
    const start = new Date(now.getTime() - 6 * 86400 * 1000)
    logStartDate.value = formatDateInput(start)
    logEndDate.value = todayStr
  } else if (preset === 'all') {
    logStartDate.value = ''
    logEndDate.value = ''
  } else if (!logStartDate.value || !logEndDate.value) {
    const start = new Date(now.getTime() - 6 * 86400 * 1000)
    logStartDate.value = formatDateInput(start)
    logEndDate.value = todayStr
  }
}

async function refreshLogSummary() {
  if (!window.electronAPI?.getLogSummary) return
  try {
    logSummary.value = await window.electronAPI.getLogSummary()
  } catch {}
}

async function handleExportLogs() {
  if (!window.electronAPI?.exportLogs || exportingLogs.value) return
  if (logRangePreset.value === 'custom' && logStartDate.value && logEndDate.value && logStartDate.value > logEndDate.value) {
    showToast('开始日期不能晚于结束日期')
    return
  }
  exportingLogs.value = true
  try {
    const res = await window.electronAPI.exportLogs({
      startDate: logRangePreset.value === 'all' ? '' : logStartDate.value,
      endDate: logRangePreset.value === 'all' ? '' : logEndDate.value
    })
    if (res?.ok) {
      showToast(`已导出 ${res.fileCount} 个日志文件`)
      showLogExportModal.value = false
    } else if (!res?.canceled) {
      showToast(res?.error || '日志导出失败')
    }
  } finally {
    exportingLogs.value = false
  }
}

function openLogExportModal() {
  selectLogRange(logRangePreset.value)
  refreshLogSummary()
  showLogExportModal.value = true
}

async function handleOpenLogsDir() {
  await window.electronAPI?.openLogsDir?.()
}

function openWhatsNew() {
  window.electronAPI?.openWhatsNewWindow?.(desktopInfo.value?.version || '')
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

watch(activeTab, (tab) => {
  if (tab === 'about') {
    selectLogRange(logRangePreset.value)
    refreshLogSummary()
  }
})

const tabs = computed(() => [
  { id: 'profile', label: t('settings.tab.profile'), icon: User },
  { id: 'system', label: t('settings.tab.system'), icon: Settings2 },
  { id: 'compat', label: t('settings.tab.compat'), icon: Share2 },
  { id: 'notify', label: t('settings.tab.notifications'), icon: Bell },
  { id: 'files', label: t('settings.tab.files'), icon: FolderOpen },
  { id: 'mode', label: t('settings.tab.network'), icon: Radio },
  { id: 'panel', label: t('settings.tab.shortcuts'), icon: LayoutGrid },
  { id: 'about', label: t('settings.tab.about'), icon: Info }
])

const MAX_NAV_PANEL_ITEMS = 3

const navPanelOptions = [
  { id: 'status', label: '局域网状态', desc: '显示局域网连通状态指示与快捷切换入口' },
  { id: 'refresh', label: '刷新', desc: '一键刷新局域网在线成员与网络状态' },
  { id: 'lock', label: '锁定界面', desc: '快速锁定客户端界面，保护桌面隐私' },
  { id: 'chatFiles', label: '聊天文件', desc: '在左侧栏直接固定「聊天文件」管理入口' }
]

const compatMatrix = [
  {
    feature: '在线自动发现',
    nvv: '✓ 原生支持',
    ipmsg: '✓ 支持',
    ipmsgClass: 'bg-emerald-50 text-emerald-700',
    detail: 'UDP 广播 + 跨段单播扫段发现（2425 / 41234）'
  },
  {
    feature: '单聊文本消息',
    nvv: '✓ 完整支持',
    ipmsg: '✓ 支持',
    ipmsgClass: 'bg-emerald-50 text-emerald-700',
    detail: '彩色表情、引用回复（对 IPMsg 自动转纯文本引用前缀）'
  },
  {
    feature: '图片 / 截屏发送',
    nvv: '✓ 完整支持',
    ipmsg: '✓ 附件互通',
    ipmsgClass: 'bg-emerald-50 text-emerald-700',
    detail: '多图混排与截屏直发；IPMsg 通过 TCP 2425 附件收发'
  },
  {
    feature: '文件 / 文件夹',
    nvv: '✓ 完整支持',
    ipmsg: '△ 单文件互通',
    ipmsgClass: 'bg-sky-50 text-sky-700',
    detail: '原生支持目录层级保存；对飞鸽/飞秋按单文件逐个发送'
  },
  {
    feature: '群聊与群文件',
    nvv: '✓ 完整支持',
    ipmsg: '✕ 不支持',
    ipmsgClass: 'bg-slate-100 text-slate-500',
    detail: '群公告、群文件、@提醒、置顶仅限内网Link客户端之间使用'
  },
  {
    feature: '自定义表情 / GIF',
    nvv: '✓ 完整支持',
    ipmsg: '△ 图片附件',
    ipmsgClass: 'bg-sky-50 text-sky-700',
    detail: '支持动图收藏、悬浮放大预览与无边框直发；对 IPMsg 按图片附件发送'
  },
  {
    feature: '逐条 / 合并转发',
    nvv: '✓ 完整支持',
    ipmsg: '✕ 不支持',
    ipmsgClass: 'bg-slate-100 text-slate-500',
    detail: '多选逐条或合并聊天记录转发仅限内网Link客户端之间使用'
  },
  {
    feature: '撤回 / 已读回执',
    nvv: '✓ 完整支持',
    ipmsg: '△ 仅送达回执',
    ipmsgClass: 'bg-amber-50 text-amber-700',
    detail: '原生支持 2 分钟消息撤回与 5 秒拍一拍静默撤回；IPMsg 仅支持基础 ACK'
  },
  {
    feature: '抖动 / 拍一拍',
    nvv: '✓ 完整支持',
    ipmsg: '△ 文字提示',
    ipmsgClass: 'bg-amber-50 text-amber-700',
    detail: '窗口抖动对 IPMsg 转为文本提醒，头像晃动与碎屏动画仅原生支持'
  },
  {
    feature: '局域网远程协助',
    nvv: '✓ 完整支持',
    ipmsg: '✕ 不支持',
    ipmsgClass: 'bg-slate-100 text-slate-500',
    detail: '支持请求控制/邀请协助、仅观看与控制切换及顶部悬浮条（仅限内网Link）'
  },
  {
    feature: '局域网投票协同',
    nvv: '✓ 完整支持',
    ipmsg: '✕ 不支持',
    ipmsgClass: 'bg-slate-100 text-slate-500',
    detail: '效率工具支持发起单选/多选局域网投票并实时统计（仅限内网Link）'
  },
  {
    feature: '编码与跨网段',
    nvv: '✓ UTF-8 原生',
    ipmsg: '✓ GBK + UTF-8',
    ipmsgClass: 'bg-emerald-50 text-emerald-700',
    detail: '自动兼容旧版 GBK 飞鸽/飞秋及新版 UTF-8 内网通'
  }
]

const themeOptions = [
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
  { value: 'system', label: '跟随系统' }
]

const statusChoices = [
  { value: 'online', label: '在线', dot: 'bg-emerald-500' },
  { value: 'busy', label: '忙碌', dot: 'bg-amber-500' },
  { value: 'away', label: '离开', dot: 'bg-slate-400' }
]

const form = reactive({
  name: state.currentUser.name,
  empId: state.currentUser.empId,
  dept: state.currentUser.dept,
  bio: state.currentUser.bio || '',
  nudgeSuffix: state.currentUser.nudgeSuffix || '',
  avatar: state.currentUser.avatar || '',
  status: state.currentUser.status || 'online',
  mode: state.mode,
  serverUrl: state.serverUrl
})

const desktopCfg = reactive({
  minimizeToTray: true,
  enableNotifications: true,
  enableTrayFlash: true,
  enableWindowShake: true,
  enableTypingIndicator: true,
  enableRemoteAssistReceive: true,
  enableNudgeAnimation: true,
  enableScreenCrackNudge: true,
  bindInterface: '0.0.0.0',
  serverPort: 3001,
  autoAcceptFiles: true,
  autoAcceptMaxMB: 50,
  blockDangerousAutoAccept: true,
  autoSaveDir: '',
  chatStoreDir: '',
  ipmsg2425Enabled: true,
  ipmsgPort: 2425,
  lockEnabled: false,
  lockPassword: '',
  showHotkey: 'Alt+W',
  screenshotHotkey: 'Alt+A',
  autoCheckUpdate: true,
  autoDeleteInactiveFriends: false,
  autoDeleteInactiveDays: 30,
  whitelistSubnets: ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'],
  navPanelItems: ['status', 'refresh', 'lock'],
  themeMode: getStoredThemeMode(),
  language: currentLocale.value,
  keepWindowOnScreenshot: true
})

function onSelectLanguage(lang) {
  const normalized = normalizeLocale(lang)
  desktopCfg.language = normalized
  setLocale(normalized, { persist: true })
}

function onSelectThemeMode(mode) {
  const normalized = normalizeThemeMode(mode)
  desktopCfg.themeMode = normalized
  applyThemeMode(normalized, { persist: false })
}

const allowedNavPanelIds = new Set(navPanelOptions.map((o) => o.id))

function normalizeNavPanelList(raw) {
  const base = Array.isArray(raw) ? raw : ['status', 'refresh', 'lock']
  return Array.from(new Set(base.filter((id) => allowedNavPanelIds.has(id)))).slice(0, MAX_NAV_PANEL_ITEMS)
}

const enabledNavPanelCount = computed(() => normalizeNavPanelList(desktopCfg.navPanelItems).length)

function isNavPanelItemEnabled(id) {
  return normalizeNavPanelList(desktopCfg.navPanelItems).includes(id)
}

function toggleNavPanelItem(id) {
  const list = normalizeNavPanelList(desktopCfg.navPanelItems)
  const idx = list.indexOf(id)
  if (idx >= 0) {
    list.splice(idx, 1)
  } else {
    if (list.length >= MAX_NAV_PANEL_ITEMS) {
      showToast(`左侧边栏最多可勾选 ${MAX_NAV_PANEL_ITEMS} 个快捷功能`)
      return
    }
    list.push(id)
  }
  desktopCfg.navPanelItems = list
}

function resetNavPanelDefaults() {
  desktopCfg.navPanelItems = ['status', 'refresh', 'lock']
}

const desktopInfo = reactive({
  platform: 'web',
  arch: 'x64',
  version: '1.0.0',
  nics: []
})

async function refreshChatStoreStatus() {
  if (!isElectron || !window.electronAPI?.getChatStoreStatus) return
  try {
    chatStoreStatus.value = await window.electronAPI.getChatStoreStatus()
  } catch {
    // ignore
  }
}

function formatBytesShort(bytes = 0) {
  const n = Number(bytes) || 0
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

async function refreshDesktopSettings() {
  if (!isElectron) return
  try {
    const [cfg, info, storeStat] = await Promise.all([
      window.electronAPI.getDesktopConfig(),
      window.electronAPI.getDesktopInfo(),
      window.electronAPI.getChatStoreStatus ? window.electronAPI.getChatStoreStatus() : Promise.resolve(null)
    ])
    Object.assign(desktopCfg, cfg)
    if (!Array.isArray(desktopCfg.whitelistSubnets)) {
      desktopCfg.whitelistSubnets = ['192.168.0.0/16']
    }
    desktopCfg.navPanelItems = normalizeNavPanelList(desktopCfg.navPanelItems)
    desktopCfg.themeMode = normalizeThemeMode(cfg?.themeMode || state.themeMode || getStoredThemeMode())
    applyThemeMode(desktopCfg.themeMode, { persist: false })
    desktopCfg.language = normalizeLocale(cfg?.language || currentLocale.value)
    setLocale(desktopCfg.language, { persist: true })
    if (cfg?.keepWindowOnScreenshot !== undefined) {
      desktopCfg.keepWindowOnScreenshot = Boolean(cfg.keepWindowOnScreenshot)
    }
    desktopInfo.platform = info.platform
    desktopInfo.arch = info.arch
    desktopInfo.version = info.version || '1.0.0'
    desktopInfo.nics = info.nics || []
    if (storeStat) chatStoreStatus.value = storeStat
  } catch {
    // ignore
  }
}

async function openSaveDir() {
  if (!isElectron || !window.electronAPI?.openPathInFolder) {
    showToast('仅桌面端支持打开本地目录')
    return
  }
  await window.electronAPI.openPathInFolder(desktopCfg.autoSaveDir)
}

async function changeSaveDir() {
  if (!isElectron || !window.electronAPI?.selectSaveDir) {
    showToast('仅桌面端支持更改保存目录')
    return
  }
  const res = await window.electronAPI.selectSaveDir()
  if (res && !res.canceled && res.path) {
    desktopCfg.autoSaveDir = res.path
    showToast('已选择新目录，请点击“保存并生效”')
  }
}

async function openChatStoreDir() {
  if (!isElectron || !window.electronAPI?.openPathInFolder) {
    showToast('仅桌面端支持打开本地目录')
    return
  }
  await window.electronAPI.openPathInFolder(desktopCfg.chatStoreDir)
}

async function changeChatStoreDir() {
  if (!isElectron || !window.electronAPI?.selectChatStoreDir) {
    showToast('仅桌面端支持更改持久化目录')
    return
  }
  const res = await window.electronAPI.selectChatStoreDir()
  if (res && !res.canceled && res.path) {
    desktopCfg.chatStoreDir = res.path
    showToast('已选择新持久化目录，点击“保存并生效”后自动迁移')
  }
}

async function restoreChatStoreFromDir() {
  if (!isElectron) {
    showToast('仅桌面端支持从持久化目录恢复')
    return
  }
  try {
    if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
      const diskCheck = await window.electronAPI.loadChatStore()
      if (diskCheck && (Array.isArray(diskCheck.sessions) && diskCheck.sessions.length > 0 || diskCheck.messagesBySession && Object.keys(diskCheck.messagesBySession).length > 0)) {
        await window.electronAPI.dispatchSettingsAction({ type: 'restoreFromDisk' })
        showToast('已通知主窗口从本地持久化文件恢复记录')
        return
      }
      showToast('当前目录未检测到有效记录，请手动选择 chat-store.json')
      importFileInputRef.value?.click()
      return
    }
    const res = await restoreFromDiskChatStore()
    if (res?.ok) {
      showToast(`已恢复 ${res.sessionCount} 个会话、${res.msgCount} 条聊天记录`)
      return
    }
    showToast('当前目录未检测到有效记录，请手动选择 chat-store.json')
    importFileInputRef.value?.click()
  } catch (err) {
    showToast(`恢复失败：${err?.message || '文件格式无效'}`)
  }
}

async function checkCompatPortStatus() {
  if (!isElectron || !window.electronAPI?.checkCompatPort) return
  compatStatus.value = await window.electronAPI.checkCompatPort(desktopCfg.ipmsgPort)
}

async function runFirewallCheck() {
  if (!isElectron || !window.electronAPI?.checkCompatFirewall) return
  checkingFirewall.value = true
  try {
    firewallDiag.value = await window.electronAPI.checkCompatFirewall(probeTargetIp.value.trim())
  } finally {
    checkingFirewall.value = false
  }
}

async function copyFirewallCommands() {
  const cmds = firewallDiag.value?.firewall?.commands
  if (!cmds?.length || !navigator.clipboard) return
  await navigator.clipboard.writeText(cmds.join('\n')).catch(() => {})
  showToast('已复制防火墙放行命令')
}

async function handleCheckUpdate() {
  checkingUpdate.value = true
  try {
    const res = await checkForUpdates({ force: true, silent: false })
    if (props.standalone && res?.ok && window.electronAPI?.dispatchSettingsAction) {
      window.electronAPI.dispatchSettingsAction({ type: 'updateInfo', updateInfo: res })
    }
  } finally {
    checkingUpdate.value = false
  }
}

async function handleIgnoreUpdate(ver) {
  await ignoreUpdateVersion(ver)
  if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
    window.electronAPI.dispatchSettingsAction({ type: 'ignoreUpdate', version: ver })
  }
}

function openGuide() {
  if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
    window.electronAPI.dispatchSettingsAction({ type: 'openOnboarding' })
    closeSettings()
    return
  }
  state.showSettingsModal = false
  state.showOnboarding = true
}

async function handleResetCache() {
  if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
    await window.electronAPI.dispatchSettingsAction({ type: 'resetCache' })
    showToast('已重置本地聊天缓存')
    return
  }
  await resetLocalCache()
}

async function forceRecoverCompat() {
  if (!isElectron || !window.electronAPI?.forceRecoverCompatPort) return
  const res = await window.electronAPI.forceRecoverCompatPort(desktopCfg.ipmsgPort)
  compatStatus.value = res
  if (res?.recovered) {
    desktopCfg.ipmsg2425Enabled = true
    showToast(`已释放端口 ${res.checkedPort} 并恢复兼容模式`)
  } else {
    showToast('未能释放端口，请检查是否需要管理员权限手动关闭占用程序')
  }
}

watch(
  () => state.showSettingsModal,
  (visible) => {
    if (visible && !props.standalone) {
      centerModalPosition()
      syncFormFromState()
      refreshDesktopSettings()
    } else if (!visible && !props.standalone) {
      applyThemeMode(state.themeMode, { persist: false })
    }
  }
)

function recordHotkey(e, field) {
  const keys = []
  if (e.ctrlKey) keys.push('Ctrl')
  if (e.altKey) keys.push('Alt')
  if (e.shiftKey) keys.push('Shift')
  const key = e.key
  if (!['Control', 'Alt', 'Shift', 'Meta'].includes(key)) {
    const upper = key.length === 1 ? key.toUpperCase() : key
    keys.push(upper)
    desktopCfg[field] = keys.join('+')
  }
}

function normalizeSubnetInput(raw) {
  let s = String(raw || '').trim()
  if (!s) return ''
  if (!s.includes('/')) {
    s = s.replace(/\.\*+$/, '').replace(/\.+$/, '')
    const segs = s.split('.').filter((p) => p.length > 0)
    if (segs.length === 0 || segs.length > 4) return ''
    if (segs.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) return ''
    if (segs.length === 1) return `${segs[0]}.0.0.0/8`
    if (segs.length === 2) return `${segs[0]}.${segs[1]}.0.0/16`
    if (segs.length === 3) return `${segs[0]}.${segs[1]}.${segs[2]}.0/24`
    const last = Number(segs[3])
    return last === 0 ? `${segs[0]}.${segs[1]}.${segs[2]}.0/24` : `${segs.join('.')}/32`
  }
  const cidrPattern = /^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/
  if (!cidrPattern.test(s)) return ''
  const [ipPart, prefixStr] = s.split('/')
  const prefix = Number(prefixStr)
  if (Number.isNaN(prefix) || prefix < 0 || prefix > 32) return ''
  if (ipPart.split('.').some((p) => Number(p) > 255)) return ''
  return s
}

function addSubnet() {
  const normalized = normalizeSubnetInput(newSubnet.value)
  if (!normalized) {
    showToast('网段格式不正确，可直接输入如：172.16、192.168.10 或 172.26.1.0/24')
    return
  }
  if (!desktopCfg.whitelistSubnets.includes(normalized)) {
    desktopCfg.whitelistSubnets.push(normalized)
  }
  newSubnet.value = ''
}

function removeSubnet(cidr) {
  desktopCfg.whitelistSubnets = desktopCfg.whitelistSubnets.filter((x) => x !== cidr)
}

function lockImmediately() {
  if (!desktopCfg.lockPassword) {
    showToast('请先输入锁屏密码')
    return
  }
  if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
    window.electronAPI.dispatchSettingsAction({ type: 'lockNow', password: desktopCfg.lockPassword })
    closeSettings()
    return
  }
  state.lockPassword = desktopCfg.lockPassword
  state.showSettingsModal = false
  state.isLocked = true
}

async function handleExportBackup() {
  if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
    await window.electronAPI.dispatchSettingsAction({ type: 'exportBackup' })
    showToast('已触发主窗口导出备份')
    return
  }
  try {
    const backup = await exportBackupDataAsync()
    const json = JSON.stringify(backup, null, 2)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const stamp = formatBackupStamp()
    const a = document.createElement('a')
    a.href = url
    a.download = `nvv-link-backup-${stamp}.json`
    a.click()
    URL.revokeObjectURL(url)
    showToast('已导出聊天记录与配置备份')
  } catch (err) {
    showToast(`导出失败：${err?.message || '未知错误'}`)
  }
}

async function handleImportBackup(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    const text = await file.text()
    const parsed = JSON.parse(text)
    if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
      await window.electronAPI.dispatchSettingsAction({ type: 'importBackup', backup: parsed })
      showToast('已导入并合并备份记录')
      return
    }
    await importBackupData(parsed)
  } catch (err) {
    showToast(`导入失败：${err?.message || '文件格式无效'}`)
  }
}

async function copySelfIp() {
  const ip = state.currentUser.ip
  if (!ip || !navigator.clipboard) return
  await navigator.clipboard.writeText(ip).catch(() => {})
  showToast(`已复制本机 IP：${ip}`)
}

async function saveAll() {
  try {
    desktopCfg.autoAcceptMaxMB = Math.max(
      1,
      Math.min(2048, Math.round(Number(desktopCfg.autoAcceptMaxMB) || 50))
    )
    desktopCfg.autoDeleteInactiveDays = Math.max(
      1,
      Math.min(3650, Math.round(Number(desktopCfg.autoDeleteInactiveDays) || 30))
    )
    const profilePayload = {
      name: form.name,
      empId: form.empId,
      dept: form.dept,
      bio: form.bio,
      nudgeSuffix: form.nudgeSuffix,
      avatar: form.avatar,
      status: form.status
    }
    if (isElectron && window.electronAPI?.saveDesktopConfig) {
      const plainConfig = JSON.parse(JSON.stringify(desktopCfg))
      await window.electronAPI.saveDesktopConfig(plainConfig)
    }
    if (props.standalone && window.electronAPI?.dispatchSettingsAction) {
      await window.electronAPI.dispatchSettingsAction({
        type: 'saveSettings',
        profile: profilePayload,
        desktopFlags: {
          lockPassword: desktopCfg.lockPassword || '',
          enableTypingIndicator: desktopCfg.enableTypingIndicator !== false,
          enableRemoteAssistReceive: desktopCfg.enableRemoteAssistReceive !== false,
          autoCheckUpdate: desktopCfg.autoCheckUpdate !== false,
          autoDeleteInactiveFriends: Boolean(desktopCfg.autoDeleteInactiveFriends),
          autoDeleteInactiveDays: desktopCfg.autoDeleteInactiveDays,
          navPanelItems: normalizeNavPanelList(desktopCfg.navPanelItems),
          themeMode: normalizeThemeMode(desktopCfg.themeMode),
          keepWindowOnScreenshot: Boolean(desktopCfg.keepWindowOnScreenshot)
        },
        server: {
          mode: form.mode,
          serverUrl: form.serverUrl
        }
      })
      closeSettings()
      return
    }
    updateProfile(profilePayload)
    state.lockPassword = desktopCfg.lockPassword || ''
    state.enableTypingIndicator = desktopCfg.enableTypingIndicator !== false
    state.enableRemoteAssistReceive = desktopCfg.enableRemoteAssistReceive !== false
    state.autoDeleteInactiveFriends = Boolean(desktopCfg.autoDeleteInactiveFriends)
    state.autoDeleteInactiveDays = desktopCfg.autoDeleteInactiveDays
    if (Array.isArray(desktopCfg.navPanelItems)) {
      state.navPanelItems = normalizeNavPanelList(desktopCfg.navPanelItems)
    }
    state.themeMode = normalizeThemeMode(desktopCfg.themeMode)
    applyThemeMode(state.themeMode)
    state.keepWindowOnScreenshot = Boolean(desktopCfg.keepWindowOnScreenshot)
    if (!state.enableTypingIndicator) {
      state.typingBySession = {}
    }
    if (state.autoDeleteInactiveFriends) {
      pruneInactiveContacts()
    }
    await applyServerSettings({
      mode: form.mode,
      serverUrl: form.serverUrl
    })
    showToast('设置已保存并生效')
    closeSettings()
  } catch (err) {
    console.error('[Settings] saveAll error:', err)
    showToast(`保存设置失败：${err?.message || '未知错误'}`)
  }
}
</script>
