<template>
  <div
    v-if="state.showSettingsModal"
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4"
    @click.self="state.showSettingsModal = false"
  >
    <div class="flex h-[560px] w-full max-w-[680px] flex-col rounded-lg bg-white shadow-2xl border border-[#E5E6EB] overflow-hidden">
      <!-- Header -->
      <div class="flex h-[50px] shrink-0 items-center justify-between border-b border-[#E5E6EB] px-5">
        <h3 class="text-[15px] font-semibold text-[#1F2329]">设置</h3>
        <button
          type="button"
          class="rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329]"
          @click="state.showSettingsModal = false"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <!-- Body: Left Tabs + Right Content -->
      <div class="flex flex-1 min-h-0">
        <nav class="w-[152px] shrink-0 border-r border-[#E5E6EB] bg-[#F7F8FA] p-2 space-y-1 text-[13px]">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="flex w-full items-center gap-2 rounded-[5px] px-3 py-2 text-left transition"
            :class="
              activeTab === tab.id
                ? 'bg-[#EEF5FF] text-[#2F7CF6] font-medium'
                : 'text-[#5C6B7F] hover:bg-[#EAEBEE] hover:text-[#1F2329]'
            "
            @click="activeTab = tab.id"
          >
            <component :is="tab.icon" class="h-4 w-4 shrink-0" />
            <span>{{ tab.label }}</span>
          </button>
        </nav>

        <div class="flex-1 overflow-y-auto p-5 text-[13px] space-y-4">
          <!-- Tab 1: System Settings -->
          <template v-if="activeTab === 'system'">
            <div class="text-[14px] font-semibold text-[#1F2329]">系统设置</div>

            <!-- 1. 绑定网卡 & 2. 默认端口 -->
            <div class="grid grid-cols-3 gap-3">
              <div class="col-span-2">
                <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">绑定网卡</label>
                <select
                  v-model="desktopCfg.bindInterface"
                  class="w-full rounded-[4px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 text-[12.5px] focus:border-[#2F7CF6] focus:outline-none"
                >
                  <option value="0.0.0.0">0.0.0.0 (自动监听所有内网网卡)</option>
                  <option
                    v-for="nic in desktopInfo.nics"
                    :key="nic.address + nic.name"
                    :value="nic.address"
                  >
                    {{ nic.name }} ({{ nic.address }})
                  </option>
                </select>
              </div>
              <div>
                <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">默认端口</label>
                <input
                  v-model.number="desktopCfg.serverPort"
                  type="number"
                  min="1024"
                  max="65535"
                  class="w-full rounded-[4px] border border-[#E5E6EB] px-2.5 py-1.5 font-mono text-[12.5px] focus:border-[#2F7CF6] focus:outline-none"
                />
              </div>
            </div>

            <!-- 4. 界面锁定（输入密码） -->
            <div class="rounded-[6px] border border-[#E5E6EB] p-3 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="font-medium text-[#1F2329]">界面锁定（输入密码）</span>
                <label class="flex items-center gap-1.5 text-[12px] text-[#5C6B7F] cursor-pointer">
                  <input
                    v-model="desktopCfg.lockEnabled"
                    type="checkbox"
                    class="h-4 w-4 rounded border-[#D0D7E2] text-[#2F7CF6]"
                  />
                  启动时自动锁定
                </label>
              </div>
              <div class="flex gap-2">
                <input
                  v-model="desktopCfg.lockPassword"
                  type="password"
                  placeholder="设置锁屏密码（留空则不启用）"
                  class="flex-1 rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 text-[12.5px] focus:border-[#2F7CF6] focus:outline-none"
                />
                <button
                  type="button"
                  class="shrink-0 rounded-[4px] border border-[#2F7CF6] px-3 py-1.5 text-[12px] text-[#2F7CF6] hover:bg-[#EEF5FF]"
                  @click="lockImmediately"
                >
                  立即锁定
                </button>
              </div>
            </div>

            <!-- 5. 显示热键 & 6. 截图热键 -->
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">显示热键（呼出/隐藏窗口）</label>
                <input
                  :value="desktopCfg.showHotkey"
                  type="text"
                  readonly
                  placeholder="点击后按下组合键"
                  class="w-full cursor-pointer rounded-[4px] border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-1.5 font-mono text-[12.5px] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
                  @keydown.prevent="recordHotkey($event, 'showHotkey')"
                />
              </div>
              <div>
                <label class="block text-[12px] font-medium text-[#5C6B7F] mb-1">截图热键（全局截屏）</label>
                <input
                  :value="desktopCfg.screenshotHotkey"
                  type="text"
                  readonly
                  placeholder="点击后按下组合键"
                  class="w-full cursor-pointer rounded-[4px] border border-[#E5E6EB] bg-[#F7F8FA] px-3 py-1.5 font-mono text-[12.5px] focus:border-[#2F7CF6] focus:bg-white focus:outline-none"
                  @keydown.prevent="recordHotkey($event, 'screenshotHotkey')"
                />
              </div>
            </div>

            <!-- 7. 添加网段（白名单网段） -->
            <div class="rounded-[6px] border border-[#E5E6EB] p-3 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="font-medium text-[#1F2329]">白名单网段（无需加好友，直接发现网段内用户）</span>
              </div>
              <div class="flex gap-2">
                <input
                  v-model="newSubnet"
                  type="text"
                  placeholder="例如：192.168.10.0/24"
                  class="flex-1 rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 font-mono text-[12.5px] focus:border-[#2F7CF6] focus:outline-none"
                  @keyup.enter="addSubnet"
                />
                <button
                  type="button"
                  class="shrink-0 rounded-[4px] bg-[#2F7CF6] px-3 py-1.5 text-[12px] text-white hover:bg-[#246BE0]"
                  @click="addSubnet"
                >
                  添加网段
                </button>
              </div>
              <div class="flex flex-wrap gap-1.5">
                <span
                  v-for="cidr in desktopCfg.whitelistSubnets"
                  :key="cidr"
                  class="inline-flex items-center gap-1 rounded bg-[#EEF5FF] px-2.5 py-1 font-mono text-[12px] text-[#2F7CF6]"
                >
                  {{ cidr }}
                  <button
                    type="button"
                    class="ml-0.5 text-[#2F7CF6]/70 hover:text-[#FA5151]"
                    @click="removeSubnet(cidr)"
                  >
                    ×
                  </button>
                </span>
              </div>
            </div>

            <!-- Window Behavior -->
            <div v-if="isElectron" class="space-y-2 pt-1 text-[12.5px]">
              <label class="flex items-center justify-between cursor-pointer">
                <span>点击关闭按钮时最小化到系统托盘</span>
                <input v-model="desktopCfg.minimizeToTray" type="checkbox" class="h-4 w-4 rounded text-[#2F7CF6]" />
              </label>
            </div>
          </template>

          <!-- Tab: 兼容配置 -->
          <template v-else-if="activeTab === 'compat'">
            <div class="text-[14px] font-semibold text-[#1F2329]">兼容配置</div>

            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-3.5 space-y-3">
              <label class="flex items-center justify-between cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">兼容飞鸽传书 / 飞秋 / 内网通（IPMsg 协议）</div>
                  <div class="text-[11.5px] text-[#8F959E]">
                    开启后自动发现局域网内的飞鸽传书、飞秋、内网通用户，支持互发消息、图片与文件
                  </div>
                </div>
                <input
                  v-model="desktopCfg.ipmsg2425Enabled"
                  type="checkbox"
                  class="h-4 w-4 rounded border-[#D0D7E2] text-[#2F7CF6]"
                />
              </label>

              <div class="border-t border-[#E5E6EB] pt-3 grid grid-cols-3 gap-3 items-end">
                <div class="col-span-2">
                  <div class="text-[12px] font-medium text-[#5C6B7F]">兼容通信端口（UDP / TCP）</div>
                  <div class="text-[11px] text-[#8F959E] mt-0.5">
                    默认 2425；若本机同时运行其他 IPMsg 客户端或公司内网定制了端口，可在此修改
                  </div>
                </div>
                <div>
                  <input
                    v-model.number="desktopCfg.ipmsgPort"
                    type="number"
                    min="1"
                    max="65535"
                    class="w-full rounded-[4px] border border-[#E5E6EB] bg-white px-2.5 py-1.5 font-mono text-[12.5px] focus:border-[#2F7CF6] focus:outline-none"
                  />
                </div>
              </div>

              <!-- 端口占用检测与一键强制恢复 -->
              <div v-if="isElectron" class="border-t border-[#E5E6EB] pt-3 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div class="text-[12px] font-medium text-[#1F2329]">端口占用检测与恢复</div>
                  <div class="flex gap-2">
                    <button
                      type="button"
                      class="rounded-[4px] border border-[#2F7CF6] bg-white px-2.5 py-1 text-[11.5px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition"
                      @click="checkCompatPortStatus"
                    >
                      检测端口状态
                    </button>
                    <button
                      type="button"
                      class="rounded-[4px] bg-[#FA5151] px-2.5 py-1 text-[11.5px] text-white hover:bg-[#E04343] transition"
                      @click="forceRecoverCompat"
                    >
                      强制关闭占用并恢复兼容
                    </button>
                  </div>
                </div>

                <div
                  v-if="compatStatus"
                  class="rounded border px-3 py-2 text-[11.5px] space-y-1"
                  :class="
                    compatStatus.running
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-rose-200 bg-rose-50 text-rose-700'
                  "
                >
                  <div class="font-medium">
                    <template v-if="compatStatus.running">
                      ✓ 端口 {{ compatStatus.checkedPort }} 正常运行中（已发现 {{ compatStatus.peerCount }} 位兼容用户）
                    </template>
                    <template v-else-if="compatStatus.occupiedByOther">
                      ✕ 端口 {{ compatStatus.checkedPort }} 被第三方程序占用，请点击“强制关闭占用并恢复兼容”
                    </template>
                    <template v-else>
                      ⚠ 兼容模式未启动：{{ compatStatus.lastError || '请检查配置后保存或点击恢复' }}
                    </template>
                  </div>
                  <div v-if="compatStatus.occupantInfo" class="font-mono text-[10.5px] opacity-85 break-all">
                    {{ compatStatus.occupantInfo }}
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- Tab: 消息通知 -->
          <template v-else-if="activeTab === 'notify'">
            <div class="text-[14px] font-semibold text-[#1F2329]">消息通知</div>

            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-4 space-y-3.5 text-[13px]">
              <label class="flex items-center justify-between cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">收到新消息时弹出系统桌面通知</div>
                  <div class="text-[11.5px] text-[#8F959E]">窗口未激活或最小化时在桌面右下角弹出消息提示</div>
                </div>
                <input v-model="desktopCfg.enableNotifications" type="checkbox" class="h-4 w-4 rounded text-[#2F7CF6]" />
              </label>

              <label class="flex items-center justify-between border-t border-[#E5E6EB] pt-3 cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">未读消息托盘图标闪烁</div>
                  <div class="text-[11.5px] text-[#8F959E]">收到新消息且窗口不在前台时，托盘图标闪烁提醒</div>
                </div>
                <input v-model="desktopCfg.enableTrayFlash" type="checkbox" class="h-4 w-4 rounded text-[#2F7CF6]" />
              </label>

              <label class="flex items-center justify-between border-t border-[#E5E6EB] pt-3 cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">允许单聊窗口抖动提醒</div>
                  <div class="text-[11.5px] text-[#8F959E]">收到好友发送的“窗口抖动”时自动弹出聊天窗口并震动</div>
                </div>
                <input v-model="desktopCfg.enableWindowShake" type="checkbox" class="h-4 w-4 rounded text-[#2F7CF6]" />
              </label>

              <label class="flex items-center justify-between border-t border-[#E5E6EB] pt-3 cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">开启“拍一拍”头像互动动画</div>
                  <div class="text-[11.5px] text-[#8F959E]">群聊/单聊双击头像或被拍一拍时展示头像抖动动画</div>
                </div>
                <input v-model="desktopCfg.enableNudgeAnimation" type="checkbox" class="h-4 w-4 rounded text-[#2F7CF6]" />
              </label>

              <label class="flex items-center justify-between border-t border-[#E5E6EB] pt-3 cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">开启“拍一拍”全屏碎屏动画特效</div>
                  <div class="text-[11.5px] text-[#8F959E]">被同事拍一拍时在屏幕中央展示玻璃碎裂特效（不遮挡鼠标操作）</div>
                </div>
                <input v-model="desktopCfg.enableScreenCrackNudge" type="checkbox" class="h-4 w-4 rounded text-[#2F7CF6]" />
              </label>
            </div>
          </template>

          <!-- Tab: 文档/文件管理 -->
          <template v-else-if="activeTab === 'files'">
            <div class="text-[14px] font-semibold text-[#1F2329]">文档 / 文件管理</div>

            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-3.5 space-y-3">
              <label class="flex items-center justify-between cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">自动接受内网文件</div>
                  <div class="text-[11.5px] text-[#8F959E]">开启后收到同事或飞鸽传书发送的文件时自动保存到本地目录</div>
                </div>
                <input
                  v-model="desktopCfg.autoAcceptFiles"
                  type="checkbox"
                  class="h-4 w-4 rounded border-[#D0D7E2] text-[#2F7CF6]"
                />
              </label>

              <div class="border-t border-[#E5E6EB] pt-3 space-y-2">
                <div class="text-[12px] font-medium text-[#5C6B7F]">文件自动保存目录</div>
                <div class="rounded-[4px] border border-[#E5E6EB] bg-white px-3 py-2 font-mono text-[12px] text-[#1F2329] break-all">
                  {{ desktopCfg.autoSaveDir || '下载目录/NVV-Link' }}
                </div>
                <div class="flex gap-2 pt-1">
                  <button
                    type="button"
                    class="rounded-[4px] border border-[#2F7CF6] bg-white px-3 py-1.5 text-[12px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition"
                    @click="openSaveDir"
                  >
                    打开目录
                  </button>
                  <button
                    type="button"
                    class="rounded-[4px] bg-[#2F7CF6] px-3 py-1.5 text-[12px] text-white hover:bg-[#246BE0] transition"
                    @click="changeSaveDir"
                  >
                    更改目录
                  </button>
                </div>
              </div>
            </div>

            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-3.5 space-y-2.5">
              <div class="flex items-center justify-between gap-3">
                <div>
                  <div class="font-medium text-[#1F2329]">记录与配置迁移（导出 / 导入）</div>
                  <div class="text-[11.5px] text-[#8F959E]">导出全部会话、聊天记录、联系人及收藏表情为 JSON 文件，方便跨设备迁移恢复</div>
                </div>
              </div>
              <div class="flex gap-2 pt-0.5">
                <button
                  type="button"
                  class="rounded-[4px] border border-[#2F7CF6] bg-white px-3 py-1.5 text-[12px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition"
                  @click="handleExportBackup"
                >
                  导出记录备份
                </button>
                <button
                  type="button"
                  class="rounded-[4px] bg-[#2F7CF6] px-3 py-1.5 text-[12px] text-white hover:bg-[#246BE0] transition"
                  @click="importFileInputRef?.click()"
                >
                  导入记录备份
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

            <div class="rounded-[6px] border border-[#E5E6EB] p-3.5 flex items-center justify-between">
              <div>
                <div class="font-medium text-[#1F2329]">本地聊天缓存</div>
                <div class="text-[11.5px] text-[#8F959E]">清空本地 IndexedDB 中保存的会话与历史消息记录</div>
              </div>
              <button
                type="button"
                class="rounded-[4px] border border-[#FA5151]/40 px-3 py-1.5 text-[12px] text-[#FA5151] hover:bg-[#FFF5F5]"
                @click="resetLocalCache"
              >
                清空缓存
              </button>
            </div>
          </template>

          <!-- Tab: 关于 -->
          <template v-else-if="activeTab === 'about'">
            <div class="text-[14px] font-semibold text-[#1F2329]">关于 内网Link</div>
            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-4 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-[16px] font-semibold text-[#1F2329]">内网Link (nvv-link)</div>
                  <div class="text-[12px] text-[#8F959E]">轻量级企业内网即时通讯桌面客户端</div>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    type="button"
                    class="rounded border border-[#2F7CF6] bg-white px-2.5 py-1 text-[11.5px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition"
                    @click="state.showSettingsModal = false; state.showOnboarding = true"
                  >
                    查看功能引导
                  </button>
                  <span class="rounded bg-[#EEF5FF] px-2.5 py-1 font-mono text-[12px] font-medium text-[#2F7CF6]">
                    v{{ desktopInfo.version || '1.0.0' }}
                  </span>
                </div>
              </div>
              <p class="text-[12.5px] leading-[1.65] text-[#4E5969]">
                专为企业局域网与国产统信 UOS / Windows 桌面环境打造的轻量级三栏式即时通讯工具，开箱即用、无需部署中心服务器。
              </p>

              <!-- Core Features -->
              <div class="border-t border-[#E5E6EB] pt-2.5 space-y-1.5">
                <div class="text-[12px] font-semibold text-[#1F2329]">核心功能</div>
                <ul class="list-disc pl-4 text-[12px] leading-[1.6] text-[#4E5969] space-y-0.5">
                  <li>免服务器局域网自动发现与直连通讯（UDP 广播 + 单播扫段 + 白名单网段）</li>
                  <li>单聊与群聊（群公告、群主踢人/解散、消息转发、引用、撤回重编、@提醒、已读/未读回执）</li>
                  <li>兼容飞鸽传书 / 飞秋 / 内网通（2425 端口）双向文字与文件互通</li>
                  <li>区域截屏标注（跨会话待发送区）、拖拽/流式大文件传输与按对方 IP 归档</li>
                  <li>趣味互动（拍一拍碎屏特效、自定义后缀、整窗抖动及 30 秒防骚扰冷却）</li>
                  <li>全局聚合搜索、锁屏密码保护，适配统信 UOS 与 Windows 双平台</li>
                </ul>
              </div>

              <!-- Open Source Repositories -->
              <div class="border-t border-[#E5E6EB] pt-2.5 space-y-1.5 text-[12px]">
                <div class="font-semibold text-[#1F2329]">开源地址</div>
                <div class="flex flex-col gap-1">
                  <div class="flex items-center gap-1.5">
                    <span class="text-[#8F959E] w-12 shrink-0">GitHub:</span>
                    <a
                      href="https://github.com/SuperMory/nvv-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-[#2F7CF6] hover:underline break-all"
                    >
                      https://github.com/SuperMory/nvv-link
                    </a>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <span class="text-[#8F959E] w-12 shrink-0">Gitee:</span>
                    <a
                      href="https://gitee.com/mzh5544/nvv-link"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-[#2F7CF6] hover:underline break-all"
                    >
                      https://gitee.com/mzh5544/nvv-link
                    </a>
                  </div>
                </div>
              </div>

              <div class="border-t border-[#E5E6EB] pt-2.5 text-[11.5px] text-[#8F959E] space-y-1">
                <div>作者：Mory &lt;mory88@126.com&gt;</div>
                <div>开源协议：MIT License（允许商用，须保留原作者版权声明）</div>
                <div>运行平台：{{ desktopInfo.platform }} ({{ desktopInfo.arch }})</div>
                <div>技术栈：Vue 3 · TailwindCSS · Electron · 离线内网专用</div>
              </div>
            </div>
          </template>

          <!-- Tab 2: Personal Profile -->
          <template v-else-if="activeTab === 'profile'">
            <div class="text-[14px] font-semibold text-[#1F2329]">个人名片与状态</div>
            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-3 space-y-2.5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <button
                    type="button"
                    class="group relative rounded-[4px] overflow-hidden cursor-pointer ring-1 ring-black/10 hover:ring-[#2F7CF6] transition"
                    title="点击更换头像"
                    @click="showAvatarPicker = !showAvatarPicker"
                  >
                    <Avatar
                      :name="form.name || state.currentUser.name"
                      :color="state.currentUser.avatarColor"
                      :avatar="form.avatar"
                      :size="44"
                    />
                  </button>
                  <div>
                    <div class="text-[12.5px] font-medium text-[#1F2329]">头像设置</div>
                    <div class="text-[11px] text-[#8F959E]">点击左侧头像或右侧按钮从 30 款头像中选择</div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    class="rounded border border-[#2F7CF6] bg-white px-2.5 py-1 text-[11px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition"
                    @click="showAvatarPicker = !showAvatarPicker"
                  >
                    {{ showAvatarPicker ? '收起列表' : '更换头像' }}
                  </button>
                  <button
                    v-if="form.avatar"
                    type="button"
                    class="rounded border border-[#E5E6EB] bg-white px-2 py-1 text-[11px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                    @click="form.avatar = ''"
                  >
                    恢复默认
                  </button>
                </div>
              </div>
              <div
                v-if="showAvatarPicker"
                class="grid grid-cols-10 gap-1.5 max-h-[140px] overflow-y-auto p-1.5 bg-white rounded border border-[#E5E6EB]"
              >
                <button
                  v-for="preset in AVATAR_PRESETS"
                  :key="preset.id"
                  type="button"
                  class="relative flex h-9 w-9 items-center justify-center rounded overflow-hidden border-2 transition hover:scale-105"
                  :class="form.avatar === preset.id ? 'border-[#2F7CF6] ring-2 ring-[#2F7CF6]/30' : 'border-transparent'"
                  :title="preset.name"
                  @click="form.avatar = preset.id; showAvatarPicker = false"
                >
                  <img :src="preset.url" :alt="preset.name" class="h-full w-full object-cover" draggable="false" />
                </button>
              </div>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-[12px] text-[#5C6B7F] mb-1">姓名 / 昵称</label>
                <input
                  v-model="form.name"
                  type="text"
                  maxlength="20"
                  class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
                />
              </div>
              <div>
                <label class="block text-[12px] text-[#5C6B7F] mb-1">工号</label>
                <input
                  v-model="form.empId"
                  type="text"
                  maxlength="20"
                  class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label class="block text-[12px] text-[#5C6B7F] mb-1">部门 / 终端说明</label>
              <input
                v-model="form.dept"
                type="text"
                maxlength="30"
                class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
              />
            </div>
            <div>
              <label class="block text-[12px] text-[#5C6B7F] mb-1">个人介绍</label>
              <textarea
                v-model="form.bio"
                rows="2"
                maxlength="120"
                placeholder="介绍一下自己的职责、负责项目或个性签名（最多 120 字）"
                class="w-full resize-none rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
              />
            </div>
            <div>
              <label class="block text-[12px] text-[#5C6B7F] mb-1">拍一拍后缀（群聊/单聊双击头像触发）</label>
              <input
                v-model="form.nudgeSuffix"
                type="text"
                maxlength="20"
                placeholder="例如：的肩膀、的工位（留空则无后缀）"
                class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 focus:border-[#2F7CF6] focus:outline-none"
              />
              <div class="mt-1 text-[11px] text-[#8F959E]">
                预览：同事 拍了拍 “{{ form.name || '我' }}”{{ form.nudgeSuffix ? ` ${form.nudgeSuffix}` : '' }}
              </div>
            </div>
            <div>
              <label class="block text-[12px] text-[#5C6B7F] mb-1.5">在线状态</label>
              <div class="flex gap-2">
                <button
                  v-for="s in statusChoices"
                  :key="s.value"
                  type="button"
                  class="flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-[12.5px] transition"
                  :class="
                    form.status === s.value
                      ? 'border-[#2F7CF6] bg-[#EEF5FF] text-[#2F7CF6] font-medium'
                      : 'border-[#E5E6EB] text-[#646A73] hover:bg-[#F5F6F7]'
                  "
                  @click="form.status = s.value"
                >
                  <span class="h-2 w-2 rounded-full" :class="s.dot" />
                  {{ s.label }}
                </button>
              </div>
            </div>
          </template>

          <!-- Tab 3: Communication Mode & Cache -->
          <template v-else-if="activeTab === 'mode'">
            <div class="text-[14px] font-semibold text-[#1F2329]">运行模式与数据管理</div>

            <div class="grid grid-cols-1 gap-2.5">
              <button
                v-if="isElectron"
                type="button"
                class="rounded-[5px] border p-3 text-left transition"
                :class="form.mode === 'lan' ? 'border-[#2F7CF6] bg-[#EEF5FF]' : 'border-[#E5E6EB] hover:bg-[#F7F8FA]'"
                @click="form.mode = 'lan'"
              >
                <div class="font-medium text-[#1F2329]">免服务端局域网直连模式（推荐）</div>
                <div class="mt-0.5 text-[11.5px] text-[#8F959E]">无需开启中心服务器，按白名单网段自动发现并直接与在线同事聊天</div>
              </button>

              <button
                type="button"
                class="rounded-[5px] border p-3 text-left transition"
                :class="form.mode === 'mock' ? 'border-[#2F7CF6] bg-[#EEF5FF]' : 'border-[#E5E6EB] hover:bg-[#F7F8FA]'"
                @click="form.mode = 'mock'"
              >
                <div class="font-medium text-[#1F2329]">离线演示模式 (Mock)</div>
                <div class="mt-0.5 text-[11.5px] text-[#8F959E]">单机内置演示数据预览，自动模拟同事回复</div>
              </button>

              <button
                type="button"
                class="rounded-[5px] border p-3 text-left transition"
                :class="form.mode === 'live' ? 'border-[#2F7CF6] bg-[#EEF5FF]' : 'border-[#E5E6EB] hover:bg-[#F7F8FA]'"
                @click="form.mode = 'live'"
              >
                <div class="font-medium text-[#1F2329]">中心服务端模式 (WebSocket)</div>
                <div class="mt-0.5 text-[11.5px] text-[#8F959E]">跨网段或浏览器 Web 版接入中心服务端时使用</div>
              </button>
            </div>

            <div v-if="form.mode === 'live'" class="space-y-1.5">
              <label class="block text-[12px] font-medium text-[#5C6B7F]">服务端地址</label>
              <input
                v-model="form.serverUrl"
                type="text"
                placeholder="ws://192.168.10.100:3001"
                class="w-full rounded-[4px] border border-[#E5E6EB] px-3 py-1.5 font-mono text-[12.5px] focus:border-[#2F7CF6] focus:outline-none"
              />
            </div>
          </template>
        </div>
      </div>

      <!-- Footer -->
      <div class="flex shrink-0 justify-between items-center border-t border-[#E5E6EB] bg-[#F7F8FA] px-5 py-3">
        <span class="text-[11.5px] text-[#8F959E]">
          本机 IP：{{ state.currentUser.ip }} · 平台：{{ desktopInfo.platform }} ({{ desktopInfo.arch }})
        </span>
        <div class="flex gap-2.5">
          <button
            type="button"
            class="rounded-[4px] border border-[#E5E6EB] bg-white px-4 py-1.5 text-[13px] text-[#646A73] hover:bg-[#F5F6F7]"
            @click="state.showSettingsModal = false"
          >
            取消
          </button>
          <button
            type="button"
            class="rounded-[4px] bg-[#2F7CF6] px-4 py-1.5 text-[13px] text-white hover:bg-[#246BE0]"
            @click="saveAll"
          >
            保存并生效
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch } from 'vue'
import { X, Settings2, User, Radio, FolderOpen, Info, Share2, Bell } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import { AVATAR_PRESETS } from '../utils/avatarPresets'
import { useImStore } from '../stores/useImStore'

const {
  state,
  updateProfile,
  applyServerSettings,
  resetLocalCache,
  exportBackupData,
  importBackupData,
  showToast
} = useImStore()
const isElectron = typeof window !== 'undefined' && !!window.electronAPI?.isElectron

const activeTab = ref('profile')
const newSubnet = ref('')
const compatStatus = ref(null)
const importFileInputRef = ref(null)
const showAvatarPicker = ref(false)

const tabs = [
  { id: 'profile', label: '个人名片', icon: User },
  { id: 'system', label: '系统设置', icon: Settings2 },
  { id: 'compat', label: '兼容配置', icon: Share2 },
  { id: 'notify', label: '消息通知', icon: Bell },
  { id: 'files', label: '文档/文件管理', icon: FolderOpen },
  { id: 'mode', label: '运行模式', icon: Radio },
  { id: 'about', label: '关于', icon: Info }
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
  enableNudgeAnimation: true,
  enableScreenCrackNudge: true,
  bindInterface: '0.0.0.0',
  serverPort: 3001,
  autoAcceptFiles: true,
  autoSaveDir: '',
  ipmsg2425Enabled: true,
  ipmsgPort: 2425,
  lockEnabled: false,
  lockPassword: '',
  showHotkey: 'Alt+W',
  screenshotHotkey: 'Alt+A',
  whitelistSubnets: ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12']
})

const desktopInfo = reactive({
  platform: 'web',
  arch: 'x64',
  version: '1.0.0',
  nics: []
})

async function refreshDesktopSettings() {
  if (!isElectron) return
  try {
    const [cfg, info] = await Promise.all([
      window.electronAPI.getDesktopConfig(),
      window.electronAPI.getDesktopInfo()
    ])
    Object.assign(desktopCfg, cfg)
    if (!Array.isArray(desktopCfg.whitelistSubnets)) {
      desktopCfg.whitelistSubnets = ['192.168.0.0/16']
    }
    desktopInfo.platform = info.platform
    desktopInfo.arch = info.arch
    desktopInfo.version = info.version || '1.0.0'
    desktopInfo.nics = info.nics || []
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

async function checkCompatPortStatus() {
  if (!isElectron || !window.electronAPI?.checkCompatPort) return
  compatStatus.value = await window.electronAPI.checkCompatPort(desktopCfg.ipmsgPort)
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
    if (visible) {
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
      refreshDesktopSettings()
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

function addSubnet() {
  const val = newSubnet.value.trim()
  if (!val) return
  const cidrPattern = /^\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?$/
  if (!cidrPattern.test(val)) {
    showToast('网段格式不正确，示例：192.168.10.0/24')
    return
  }
  const normalized = val.includes('/') ? val : `${val}/24`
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
  state.lockPassword = desktopCfg.lockPassword
  state.showSettingsModal = false
  state.isLocked = true
}

function handleExportBackup() {
  try {
    const backup = exportBackupData()
    const json = JSON.stringify(backup, null, 2)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const d = new Date()
    const pad = (n) => String(n).padStart(2, '0')
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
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
    await importBackupData(parsed)
  } catch (err) {
    showToast(`导入失败：${err?.message || '文件格式无效'}`)
  }
}

async function saveAll() {
  try {
    updateProfile({
      name: form.name,
      empId: form.empId,
      dept: form.dept,
      bio: form.bio,
      nudgeSuffix: form.nudgeSuffix,
      avatar: form.avatar,
      status: form.status
    })
    state.lockPassword = desktopCfg.lockPassword || ''
    if (isElectron && window.electronAPI?.saveDesktopConfig) {
      const plainConfig = JSON.parse(JSON.stringify(desktopCfg))
      await window.electronAPI.saveDesktopConfig(plainConfig)
    }
    await applyServerSettings({
      mode: form.mode,
      serverUrl: form.serverUrl
    })
    showToast('设置已保存并生效')
    state.showSettingsModal = false
  } catch (err) {
    console.error('[Settings] saveAll error:', err)
    showToast(`保存设置失败：${err?.message || '未知错误'}`)
  }
}
</script>
