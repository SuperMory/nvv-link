<template>
  <div
    v-if="props.standalone || state.showSettingsModal"
    :class="props.standalone ? 'h-screen w-screen' : 'fixed inset-0 z-50 bg-black/15'"
    @click.self="!props.standalone && closeSettings()"
  >
    <div
      ref="modalRef"
      :class="
        props.standalone
          ? 'flex h-full w-full bg-white overflow-hidden'
          : 'fixed flex h-[560px] w-[720px] max-w-[94vw] max-h-[90vh] rounded-[8px] bg-white shadow-[0_12px_40px_rgba(0,0,0,0.18)] border border-[#E5E6EB] overflow-hidden'
      "
      :style="props.standalone ? undefined : { left: `${modalPos.x}px`, top: `${modalPos.y}px` }"
    >
      <!-- Left Full-Height Sidebar (Reference Style) -->
      <aside class="w-[186px] shrink-0 bg-[#F5F6F8] px-3 pt-5 pb-4 flex flex-col select-none border-r border-[#ECEEF2]">
        <div
          class="px-3.5 pb-4 text-[18px] font-semibold text-[#1F2329]"
          :class="props.standalone ? 'app-drag cursor-move' : 'cursor-move'"
          title="按住拖动设置窗口"
          @mousedown="startModalDrag"
        >
          设置
        </div>
        <nav class="flex-1 space-y-1 text-[13.5px] overflow-y-auto app-no-drag">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="flex w-full items-center justify-between rounded-[6px] px-3.5 py-2 text-left transition"
            :class="
              activeTab === tab.id
                ? 'bg-gradient-to-r from-[#2D7DF6] to-[#4A95FA] text-white font-medium shadow-sm'
                : 'text-[#1F2329] hover:bg-[#EAECEF]'
            "
            @click="activeTab = tab.id"
          >
            <span>{{ tab.label }}</span>
            <span
              v-if="tab.id === 'about' && hasUnreadUpdate"
              class="h-2 w-2 rounded-full bg-[#FA5151]"
              :class="activeTab === tab.id ? 'ring-2 ring-white' : ''"
            />
          </button>
        </nav>
      </aside>

      <!-- Right Content Area + Footer -->
      <div class="flex flex-1 flex-col min-w-0 bg-white">
        <!-- Top Draggable Strip + Minimal Close Button -->
        <div
          class="flex h-10 shrink-0 items-center justify-end px-3 select-none"
          :class="props.standalone ? 'app-drag cursor-move' : 'cursor-move'"
          title="按住拖动设置窗口"
          @mousedown="startModalDrag"
        >
          <button
            type="button"
            class="app-no-drag rounded p-1 text-[#8F959E] hover:bg-[#F5F6F7] hover:text-[#1F2329] transition"
            @click="closeSettings"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <div class="flex-1 overflow-y-auto px-8 pb-6 pt-0.5 text-[13px] space-y-4">
          <!-- Tab 1: System Settings -->
          <template v-if="activeTab === 'system'">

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
                  placeholder="直接输入网段前缀即可，如：172.16 或 192.168.10"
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
              <div class="text-[11px] text-[#8F959E]">
                支持简写前缀，无需记忆斜杠和 0：例如输入 <span class="font-mono text-[#5C6B7F]">172.16</span> 自动识别为 172.16.0.0/16，输入 <span class="font-mono text-[#5C6B7F]">192.168.10</span> 自动识别为 192.168.10.0/24。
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

              <!-- 防火墙与跨段连通性检测 -->
              <div v-if="isElectron" class="border-t border-[#E5E6EB] pt-3 space-y-2.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <div class="text-[12px] font-medium text-[#1F2329]">防火墙与跨段连通性检测</div>
                    <div class="text-[11px] text-[#8F959E]">
                      排查跨网段（如 172.16 ↔ 172.26）看得到飞鸽却看不到内网Link的问题
                    </div>
                  </div>
                  <button
                    type="button"
                    :disabled="checkingFirewall"
                    class="shrink-0 rounded-[4px] border border-[#2F7CF6] bg-white px-2.5 py-1 text-[11.5px] text-[#2F7CF6] hover:bg-[#EEF5FF] disabled:opacity-50 transition"
                    @click="runFirewallCheck"
                  >
                    {{ checkingFirewall ? '检测中...' : '检测防火墙与端口' }}
                  </button>
                </div>

                <div class="flex gap-2">
                  <input
                    v-model="probeTargetIp"
                    type="text"
                    placeholder="可选：输入同事 IP 进行直连探测（如 172.26.1.88）"
                    class="flex-1 rounded-[4px] border border-[#E5E6EB] bg-white px-2.5 py-1 font-mono text-[12px] focus:border-[#2F7CF6] focus:outline-none"
                    @keyup.enter="runFirewallCheck"
                  />
                </div>

                <div v-if="firewallDiag" class="rounded border border-[#E5E6EB] bg-white p-3 text-[11.5px] space-y-2">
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
                    <span class="font-medium text-[#1F2329]">系统防火墙：</span>{{ firewallDiag.firewall.summary }}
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
                    <div class="font-medium">⚠ 检测到通过 2425 广播发现但 P2P 探测不通的内网Link同事：</div>
                    <div class="font-mono text-[11px]">
                      {{ firewallDiag.unreachableHints.map((h) => `${h.ip}:${h.port}`).join('，') }}
                    </div>
                    <div class="text-[11px]">通常是因为双方或网络防火墙只放行了 2425，拦截了 {{ firewallDiag.localPorts.p2pHttp.port }}/TCP。</div>
                  </div>

                  <div v-if="firewallDiag.firewall.commands && firewallDiag.firewall.commands.length" class="pt-1 border-t border-[#F0F1F5] space-y-1">
                    <div class="flex items-center justify-between">
                      <span class="text-[11px] text-[#8F959E]">如需手动放行端口（管理员终端执行）：</span>
                      <button
                        type="button"
                        class="text-[11px] text-[#2F7CF6] hover:underline"
                        @click="copyFirewallCommands"
                      >
                        复制放行命令
                      </button>
                    </div>
                    <pre class="overflow-x-auto rounded bg-[#F7F8FA] p-2 font-mono text-[10.5px] text-[#4E5969]">{{ firewallDiag.firewall.commands.join('\n') }}</pre>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <!-- Tab: 消息通知 -->
          <template v-else-if="activeTab === 'notify'">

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

              <label class="flex items-center justify-between border-t border-[#E5E6EB] pt-3 cursor-pointer">
                <div>
                  <div class="font-medium text-[#1F2329]">显示“对方正在输入...”状态</div>
                  <div class="text-[11.5px] text-[#8F959E]">关闭后聊天窗口顶部将不再显示对方正在输入的实时提示</div>
                </div>
                <input v-model="desktopCfg.enableTypingIndicator" type="checkbox" class="h-4 w-4 rounded text-[#2F7CF6]" />
              </label>
            </div>
          </template>

          <!-- Tab: 文档/文件管理 -->
          <template v-else-if="activeTab === 'files'">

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

              <div class="border-t border-[#E5E6EB] pt-3 space-y-2">
                <div class="text-[12px] font-medium text-[#5C6B7F]">聊天记录持久化目录（防重启丢失）</div>
                <div class="rounded-[4px] border border-[#E5E6EB] bg-white px-3 py-2 font-mono text-[12px] text-[#1F2329] break-all">
                  {{ desktopCfg.chatStoreDir || '系统默认用户数据目录' }}
                </div>
                <div class="flex gap-2 pt-1">
                  <button
                    type="button"
                    class="rounded-[4px] border border-[#2F7CF6] bg-white px-3 py-1.5 text-[12px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition"
                    @click="openChatStoreDir"
                  >
                    打开目录
                  </button>
                  <button
                    type="button"
                    class="rounded-[4px] bg-[#2F7CF6] px-3 py-1.5 text-[12px] text-white hover:bg-[#246BE0] transition"
                    @click="changeChatStoreDir"
                  >
                    更改目录
                  </button>
                  <button
                    type="button"
                    class="rounded-[4px] border border-emerald-600 bg-white px-3 py-1.5 text-[12px] text-emerald-700 hover:bg-emerald-50 transition"
                    title="从持久化目录的 chat-store.json 恢复聊天记录"
                    @click="restoreChatStoreFromDir"
                  >
                    从本地恢复
                  </button>
                </div>
                <div v-if="isElectron && chatStoreStatus" class="rounded bg-white border border-[#E5E6EB] px-2.5 py-2 text-[11px] text-[#5C6B7F] space-y-1">
                  <div class="flex items-center justify-between">
                    <span>
                      主备份：
                      <span v-if="chatStoreStatus.primary?.exists" class="text-emerald-700 font-medium">
                        正常 ({{ formatBytesShort(chatStoreStatus.primary.size) }} · {{ formatTimeShort(chatStoreStatus.primary.mtimeMs) }})
                      </span>
                      <span v-else class="text-amber-700">未生成</span>
                    </span>
                    <button type="button" class="text-[#2F7CF6] hover:underline" @click="refreshChatStoreStatus">
                      刷新状态
                    </button>
                  </div>
                  <div v-if="chatStoreStatus.fallback && chatStoreStatus.fallback.path !== chatStoreStatus.primary?.path">
                    兜底备份：
                    <span v-if="chatStoreStatus.fallback.exists" class="text-emerald-700 font-medium">
                      正常 ({{ formatBytesShort(chatStoreStatus.fallback.size) }} · {{ formatTimeShort(chatStoreStatus.fallback.mtimeMs) }})
                    </span>
                    <span v-else class="text-amber-700">未生成</span>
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
                @click="handleResetCache"
              >
                清空缓存
              </button>
            </div>
          </template>

          <!-- Tab: 自定义面板 -->
          <template v-else-if="activeTab === 'panel'">
            <div class="rounded-[8px] border border-[#E5E6EB] bg-[#F7F9FC] p-4 space-y-3">
              <div class="flex items-center justify-between">
                <div>
                  <div class="text-[13.5px] font-semibold text-[#1F2329]">左侧边栏快捷功能</div>
                  <div class="mt-0.5 text-[12px] text-[#8F959E]">
                    选择需要直接显示在左侧导航栏底部的快捷按钮；其余功能仍可在左下角「菜单」中找到。
                  </div>
                </div>
                <button
                  type="button"
                  class="shrink-0 rounded-[4px] border border-[#DCE1E8] bg-white px-2.5 py-1 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7]"
                  @click="resetNavPanelDefaults"
                >
                  恢复默认
                </button>
              </div>
            </div>

            <div class="mt-3 space-y-2">
              <label
                v-for="opt in navPanelOptions"
                :key="opt.id"
                class="flex items-center justify-between rounded-[6px] border border-[#E5E6EB] bg-white px-3.5 py-2.5 cursor-pointer hover:bg-[#F9FAFB] transition"
              >
                <div>
                  <div class="text-[13px] font-medium text-[#1F2329]">{{ opt.label }}</div>
                  <div class="text-[11.5px] text-[#8F959E]">{{ opt.desc }}</div>
                </div>
                <input
                  type="checkbox"
                  :checked="isNavPanelItemEnabled(opt.id)"
                  class="h-4 w-4 rounded accent-[#2F7CF6]"
                  @change="toggleNavPanelItem(opt.id)"
                />
              </label>
            </div>
          </template>

          <!-- Tab: 关于 -->
          <template v-else-if="activeTab === 'about'">
            <!-- Centered Brand Hero Section -->
            <div class="flex flex-col items-center text-center rounded-[8px] border border-[#E5E6EB] bg-gradient-to-b from-[#F7FAFF] to-[#FFFFFF] px-5 py-6 space-y-2.5">
              <img
                :src="appIconUrl"
                alt="内网Link"
                class="h-16 w-16 drop-shadow-md"
              />
              <div class="flex items-center gap-2 pt-1">
                <span class="text-[17px] font-semibold text-[#1F2329]">内网Link (nvv-link)</span>
                <span class="rounded bg-[#EEF5FF] px-2 py-0.5 font-mono text-[11.5px] font-medium text-[#2F7CF6]">
                  v{{ desktopInfo.version || '1.0.0' }}
                </span>
              </div>
              <div class="text-[12px] text-[#5C6B7F]">轻量级企业内网即时通讯桌面客户端</div>
              <p class="max-w-[440px] text-[12px] leading-[1.65] text-[#8F959E]">
                专为企业局域网与国产统信 UOS / Windows 桌面环境打造，开箱即用、无需部署中心服务器，支持点对点高效沟通、Snipaste 风格高清截图与飞鸽传书互通。
              </p>
              <div class="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  :disabled="checkingUpdate"
                  class="rounded-[5px] bg-[#2F7CF6] px-3.5 py-1.5 text-[12px] text-white hover:bg-[#246BE0] disabled:opacity-50 transition shadow-sm"
                  @click="handleCheckUpdate"
                >
                  {{ checkingUpdate ? '检查中...' : '检查更新' }}
                </button>
                <button
                  type="button"
                  class="rounded-[5px] border border-[#E5E6EB] bg-white px-3.5 py-1.5 text-[12px] text-[#5C6B7F] hover:bg-[#F5F6F7] transition"
                  @click="openGuide"
                >
                  查看功能引导
                </button>
              </div>
              <label v-if="isElectron" class="flex items-center gap-2 pt-1 text-[11.5px] text-[#5C6B7F] cursor-pointer">
                <input v-model="desktopCfg.autoCheckUpdate" type="checkbox" class="h-3.5 w-3.5 rounded text-[#2F7CF6]" />
                <span>自动低频检查更新（每日最多一次，纯内网环境静默跳过）</span>
              </label>
            </div>

            <!-- Update Banner if new version found -->
            <div
              v-if="state.updateInfo?.hasUpdate"
              class="rounded-[6px] border border-amber-200 bg-amber-50 p-3.5 text-[12px] space-y-2"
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
                    忽略此版本
                  </button>
                  <a
                    :href="state.updateInfo.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="rounded bg-[#2F7CF6] px-2.5 py-1 text-[11.5px] text-white hover:bg-[#246BE0] transition"
                  >
                    前往下载
                  </a>
                </div>
              </div>
              <div v-if="state.updateInfo.notes" class="max-h-24 overflow-y-auto whitespace-pre-wrap text-[11.5px] text-amber-800/90">
                {{ state.updateInfo.notes }}
              </div>
            </div>

            <!-- Core Features -->
            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-4 space-y-2">
              <div class="text-[12.5px] font-semibold text-[#1F2329]">核心功能</div>
              <ul class="list-disc pl-4 text-[12px] leading-[1.65] text-[#4E5969] space-y-1">
                <li>免服务器局域网自动发现与直连通讯（UDP 广播 + 单播扫段 + 简化白名单网段）</li>
                <li>微信式分片增量本地存储，独立媒体目录与按需加载，长时运行低内存占用</li>
                <li>单聊与群聊（群公告、群主管理、逐条/合并转发、引用、撤回重编、@提醒、已读回执）</li>
                <li>兼容飞鸽传书 / 飞秋 / 内网通（2425 端口）双向文字与文件互通</li>
                <li>Snipaste 风格 1:1 高清截屏标注、放大镜取色与桌面置顶贴图</li>
                <li>趣味互动（拍一拍碎屏特效、整窗抖动）、锁屏保护与多图独立预览窗口</li>
              </ul>
            </div>

            <!-- Open Source Repositories -->
            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-4 space-y-2 text-[12px]">
              <div class="text-[12.5px] font-semibold text-[#1F2329]">开源地址</div>
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center gap-2">
                  <span class="text-[#8F959E] w-14 shrink-0">GitHub:</span>
                  <a
                    href="https://github.com/SuperMory/nvv-link"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="text-[#2F7CF6] hover:underline break-all"
                  >
                    https://github.com/SuperMory/nvv-link
                  </a>
                </div>
                <div class="flex items-center gap-2">
                  <span class="text-[#8F959E] w-14 shrink-0">Gitee:</span>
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
              <div class="border-t border-[#E5E6EB] pt-2.5 text-[11.5px] text-[#8F959E] space-y-1">
                <div>作者：Mory &lt;mory88@126.com&gt;</div>
                <div>开源协议：MIT License（允许商用，须保留原作者版权声明）</div>
                <div>运行平台：{{ desktopInfo.platform }} ({{ desktopInfo.arch }}) · Vue 3 · Electron</div>
              </div>
            </div>
          </template>

          <!-- Tab 2: Personal Profile -->
          <template v-else-if="activeTab === 'profile'">
            <div class="rounded-[6px] border border-[#E5E6EB] bg-[#F7F8FA] p-3 space-y-2.5">
              <div class="flex items-center justify-between">
                <div class="flex items-center gap-3">
                  <button
                    type="button"
                    class="group relative rounded-[4px] overflow-hidden cursor-pointer ring-1 ring-black/10 hover:ring-[#2F7CF6] transition"
                    title="点击更换头像"
                    @click="showAvatarPicker = true"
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
                    <div class="text-[11px] text-[#8F959E]">点击左侧头像或右侧按钮从 88 款头像中选择</div>
                  </div>
                </div>
                <div class="flex items-center gap-1.5">
                  <button
                    type="button"
                    class="rounded border border-[#2F7CF6] bg-white px-2.5 py-1 text-[11px] text-[#2F7CF6] hover:bg-[#EEF5FF] transition"
                    @click="showAvatarPicker = true"
                  >
                    更换头像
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
              <AvatarPickerModal
                v-model="showAvatarPicker"
                :selected="form.avatar"
                :fallback-name="form.name || state.currentUser.name"
                :fallback-color="state.currentUser.avatarColor"
                @select="form.avatar = $event"
              />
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

        <!-- Footer -->
        <div class="flex shrink-0 justify-between items-center border-t border-[#F0F1F5] bg-[#FAFAFB] px-6 py-2.5">
          <div class="flex items-center gap-1.5 text-[11.5px] text-[#8F959E]">
            <span>
              本机 IP：<button
                type="button"
                class="font-mono hover:text-[#2F7CF6] hover:underline cursor-pointer"
                title="点击复制本机 IP"
                @click="copySelfIp"
              >{{ state.currentUser.ip || '-' }}</button>
            </span>
            <span>· 平台：{{ desktopInfo.platform }} ({{ desktopInfo.arch }})</span>
          </div>
          <div class="flex gap-2.5">
            <button
              type="button"
              class="rounded-[4px] border border-[#E5E6EB] bg-white px-4 py-1.5 text-[13px] text-[#646A73] hover:bg-[#F5F6F7]"
              @click="closeSettings"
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
  </div>
</template>

<script setup>
import { ref, reactive, watch, onMounted, onUnmounted } from 'vue'
import { X, Settings2, User, Radio, FolderOpen, Info, Share2, Bell, Copy, LayoutGrid } from 'lucide-vue-next'
import Avatar from './Avatar.vue'
import AvatarPickerModal from './AvatarPickerModal.vue'
import { useImStore } from '../stores/useImStore'
import { formatHMS as formatTimeShort, formatBackupStamp } from '../utils/time'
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
  hasUnreadUpdate,
  checkForUpdates,
  ignoreUpdateVersion,
  showToast
} = useImStore()
const isElectron = typeof window !== 'undefined' && !!window.electronAPI?.isElectron

const activeTab = ref('profile')
const modalRef = ref(null)
const modalPos = reactive({ x: 120, y: 60 })
let dragOffset = null

function centerModalPosition() {
  if (typeof window === 'undefined') return
  const w = Math.min(720, Math.round(window.innerWidth * 0.94))
  const h = Math.min(560, Math.round(window.innerHeight * 0.9))
  modalPos.x = Math.max(8, Math.round((window.innerWidth - w) / 2))
  modalPos.y = Math.max(8, Math.round((window.innerHeight - h) / 2))
}

function onModalDragMove(e) {
  if (!dragOffset || typeof window === 'undefined') return
  const el = modalRef.value
  const w = el?.offsetWidth || 720
  const h = el?.offsetHeight || 560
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
}

onMounted(async () => {
  if (props.standalone) {
    await initSettingsWindowState()
    syncFormFromState()
    refreshDesktopSettings()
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

const tabs = [
  { id: 'profile', label: '个人名片', icon: User },
  { id: 'system', label: '系统设置', icon: Settings2 },
  { id: 'compat', label: '兼容配置', icon: Share2 },
  { id: 'notify', label: '消息通知', icon: Bell },
  { id: 'files', label: '文档/文件管理', icon: FolderOpen },
  { id: 'mode', label: '运行模式', icon: Radio },
  { id: 'panel', label: '自定义面板', icon: LayoutGrid },
  { id: 'about', label: '关于', icon: Info }
]

const navPanelOptions = [
  { id: 'status', label: '局域网状态', desc: '显示局域网连通状态指示与快捷切换入口' },
  { id: 'refresh', label: '刷新', desc: '一键刷新局域网在线成员与网络状态' },
  { id: 'lock', label: '锁定界面', desc: '快速锁定客户端界面，保护桌面隐私' },
  { id: 'chatFiles', label: '聊天文件', desc: '在左侧栏直接固定「聊天文件」管理入口' },
  { id: 'support', label: '支持作者', desc: '在左侧栏固定支持作者入口' }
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
  enableNudgeAnimation: true,
  enableScreenCrackNudge: true,
  bindInterface: '0.0.0.0',
  serverPort: 3001,
  autoAcceptFiles: true,
  autoSaveDir: '',
  chatStoreDir: '',
  ipmsg2425Enabled: true,
  ipmsgPort: 2425,
  lockEnabled: false,
  lockPassword: '',
  showHotkey: 'Alt+W',
  screenshotHotkey: 'Alt+A',
  autoCheckUpdate: true,
  whitelistSubnets: ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12'],
  navPanelItems: ['status', 'refresh', 'lock']
})

function isNavPanelItemEnabled(id) {
  return Array.isArray(desktopCfg.navPanelItems) && desktopCfg.navPanelItems.includes(id)
}

function toggleNavPanelItem(id) {
  const list = Array.isArray(desktopCfg.navPanelItems) ? desktopCfg.navPanelItems.slice() : ['status', 'refresh', 'lock']
  const idx = list.indexOf(id)
  if (idx >= 0) {
    list.splice(idx, 1)
  } else {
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
    if (!Array.isArray(desktopCfg.navPanelItems)) {
      desktopCfg.navPanelItems = ['status', 'refresh', 'lock']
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
          autoCheckUpdate: desktopCfg.autoCheckUpdate !== false,
          navPanelItems: Array.isArray(desktopCfg.navPanelItems) ? desktopCfg.navPanelItems.slice() : ['status', 'refresh', 'lock']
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
    if (Array.isArray(desktopCfg.navPanelItems)) {
      state.navPanelItems = desktopCfg.navPanelItems.slice()
    }
    if (!state.enableTypingIndicator) {
      state.typingBySession = {}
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
