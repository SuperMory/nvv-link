<div align="center">
  <img src="./src/assets/app-icon.png" alt="内网Link Logo" width="108" height="108" />

  <h1>内网Link (nvv-link)</h1>

  <p><strong>轻量级、零配置、全平台与国产信创兼容的局域网高速直连即时通讯工具</strong></p>

  <p>
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/License-AGPL--3.0-blue.svg?style=flat-square" alt="AGPL-3.0 License" />
    </a>
    <img src="https://img.shields.io/badge/Version-v1.2.8-1677FF?style=flat-square" alt="Version" />
    <img src="https://img.shields.io/badge/Windows-10%20%2F%2011%20(x64)-0078D6?style=flat-square&logo=windows&logoColor=white" alt="Windows" />
    <img src="https://img.shields.io/badge/macOS-%E8%A7%84%E5%88%92%E4%B8%AD-999999?style=flat-square&logo=apple&logoColor=white" alt="macOS" />
    <img src="https://img.shields.io/badge/Linux-Ubuntu%20%2F%20Debian-FCC624?style=flat-square&logo=linux&logoColor=black" alt="Linux" />
    <img src="https://img.shields.io/badge/%E7%BB%9F%E4%BF%A1%20UOS-x64%20%2F%20ARM64-E11D48?style=flat-square" alt="统信 UOS" />
    <img src="https://img.shields.io/badge/%E9%93%B6%E6%B2%B3%E9%BA%92%E9%BA%9F-Kylin%20%E5%85%BC%E5%AE%B9-059669?style=flat-square" alt="银河麒麟" />
    <img src="https://img.shields.io/badge/%E5%8D%8F%E8%AE%AE%E5%85%BC%E5%AE%B9-%E9%A3%9E%E9%B8%BD%20%2F%20%E9%A3%9E%E7%A7%8B%20%2F%20%E5%86%85%E7%BD%91%E9%80%9A%20(2425)-F59E0B?style=flat-square" alt="飞鸽协议兼容" />
  </p>

  <p>
    <a href="https://github.com/moryHub/nvv-link">⭐ GitHub 仓库</a>
    &nbsp;·&nbsp;
    <a href="https://gitee.com/moryHub/nvv-link">🚀 Gitee 国内镜像</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/moryHub/nvv-link/releases">📦 下载发行版</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/moryHub/nvv-link/issues/new">💬 提交反馈 / Issue</a>
    &nbsp;·&nbsp;
    <a href="https://moryhub.com">🌐 官方网站 · 魔力空间站</a>
  </p>
</div>

---

## 📋 多平台与国产信创系统支持矩阵

基于 `electron-builder.yml` 与 `scripts/build-deb.mjs` 构建配置，当前支持以下操作系统与处理器架构：

| 平台分类 | 适配系统 | 支持架构 | 发行产物格式 | 对应打包脚本 / 状态 |
| :--- | :--- | :--- | :--- | :--- |
| **Windows 桌面端** | Windows 10 / 11（暂不支持 Win7） | `x64` | 安装版（`setup.exe`）<br />绿色便携版（`portable.exe`） | `npm run build:win`（已支持） |
| **国产信创 Linux** | 统信 UOS、银河麒麟 Kylin、深度 Deepin | `x86_64 (amd64)` | `.deb` 安装包 | `npm run build:uos-x64`（已支持） |
| **国产信创 Linux** | 统信 UOS、银河麒麟 Kylin（飞腾 / 鲲鹏） | `ARM64 (arm64)` | `.deb` 安装包 | `npm run build:uos-arm64`（已支持） |
| **通用 Linux 桌面** | Ubuntu / Debian / CentOS 等 | `x86_64` | `.AppImage` / `.deb` | `npm run build:uos-x64:appimage`（已支持） |
| **Web / 中心端模式** | 现代浏览器（Chrome / Edge / Firefox） | 跨平台 | 静态 Web + `ws` 服务端 | `npm run build:web` / `npm run dev:server` |
| **macOS** | macOS（Intel & Apple Silicon） | `x64` / `arm64` | — | 规划中（可基于源码自行构建） |

> ℹ️ **关于 Windows 7 终端的说明**：桌面端基于 Electron 33 构建（官方已停止支持 Win7/Win8）。如内网仍有 Windows 7 电脑需要接入沟通，推荐使用 **Web 模式**（`Chrome 109` 等浏览器访问）或保留飞鸽/飞秋通过 **`2425` 兼容协议**互通。

> 💡 **无中心服务器跨网段发现机制**
>
> 针对企业内网常见的多 VLAN / 跨子网（如 `172.16.x.x` ↔ `172.26.x.x`）UDP 广播无法穿透的问题，内网Link 在「设置 → 系统设置 → 白名单网段」中支持**简写网段前缀**：
> - 输入 `172.16` 自动识别为 `172.16.0.0/16`
> - 输入 `192.168.10` 自动识别为 `192.168.10.0/24`
> - 引擎自动结合 **UDP 广播（`41234/UDP`） + 定向单播扫段 + HTTP `/p2p/ping`（`3001/TCP`）** 与节点互推（`peerHints`），无需部署中心服务器即可实现跨网段自动发现与直连。

---

## ✨ 核心功能全景清单

### 1. 🌐 零配置极速组网与好友管理
- **多网卡智能识别**：支持在系统设置中绑定指定物理网卡 IP 或 `0.0.0.0` 全网卡监听，自动过滤 Docker / VMware / WSL 等虚拟网卡干扰。
- **实时在线感知**：毫秒级感知同网段与白名单网段同事上下线状态，支持「在线 / 忙碌 / 离开」个人状态切换与一键刷新网络。
- **微信式好友管理**：
  - 支持设置**好友备注名**（名片卡片、个人资料弹窗、通讯录/单聊右键均可修改，支持按备注名拼音首字母分组与全局搜索）。
  - 通讯录右键菜单支持**发送消息、拍一拍、设置备注、查看资料、删除好友**。
  - 支持开启**自动删除 N 天未登录好友**（开关 + 天数配置），定期清理离职或换机产生的离线历史联系人，同时保留聊天记录。

### 2. 💬 高效办公沟通体验
- **单聊与群聊协作**：
  - **单聊**：支持实时已读/未读状态回执、窗口抖动提醒（30 秒防骚扰冷却）、对方正在输入实时提示。
  - **群聊**：支持群公告发布与高度拖拽调节、群主移出成员与解散群聊、消息接收人已读/未读明细列表、群消息置顶、`@成员` / `@所有人` 提醒（支持带时间戳墓碑机制，彻底防止离线成员同步时将已踢成员重新拉回）。
- **富媒体与消息交互**：
  - 内置跨平台彩色 Emoji 与**收藏表情包**面板，支持右键图片收藏，单个表情消息支持轻量微动效展示。
  - 支持截图直接 `Ctrl+V` 粘贴进入输入框、多图图文混排发送、消息引用回复、逐条/合并转发、2 分钟内撤回与重新编辑。
- **局域网点对点远程协助**：
  - 支持在单聊中发起远程控制请求或邀请对方协助自己的屏幕，纯局域网点对点直连传输。
  - 授权时支持选择「可看可操作」或「仅观看」，被控端随时可暂停控制或一键断开连接。
- **Snipaste 风格高清截屏**：
  - 支持全局热键（默认 `Alt+A`）或工具栏呼出 1:1 物理像素高清区域截屏，支持矩形、箭头、画笔、文字标注、放大镜取色与桌面置顶贴图。
- **趣味互动与全局检索**：
  - 双击头像或右键「拍一拍」，支持自定义后缀与全屏碎屏玻璃裂纹动画特效。
  - 支持 `Ctrl+Alt+F` 全局聚合搜索联系人、群聊与聊天记录，右侧独立抽屉支持按发送人、日期与消息类型筛选。

### 3. 📁 局域网高速文件与文件夹传输
- **点对点满速流式传输**：基于内网 HTTP 流直连传输，不经过公网或中心服务器，无文件大小限制，大文件零拷贝读写。
- **文件夹内容发送**：支持工具栏「发送文件夹」、直接拖拽文件夹或复制粘贴文件夹（单次上限 500 个文件），自动递归扫描并在接收端按原始相对目录结构安全落盘（带路径穿越校验）。
- **自动接收与归档管理**：
  - 可配置自动接收目录，收到的文件按「发送方昵称 + IP」自动分目录归档。
  - 独立「聊天文件」管理窗口，按全部 / 最近使用 / 发送人 / 聊天会话 / 文档类型（文稿、表格、幻灯片、压缩包、音频、应用）聚合检索与一键直达目录。
- **微信式分片增量持久化**：采用 `meta.json` + `sessions/*.jsonl` + `media/`（SHA1 去重）架构与主备双目录容灾，支持自定义持久化目录与 JSON 一键备份导出/导入。

### 4. 🔒 安全隐私与桌面效率
- **多主题外观切换**：支持在设置中切换浅色、深色模式或自动跟随系统外观，深色模式下对头像边框、消息卡片及内置效率工具均进行了高对比度适配。
- **全局快捷键**：支持自定义呼出/隐藏主窗口热键（默认 `Alt+W`）与全局截屏热键（默认 `Alt+A`）。
- **一键界面密码锁屏**：支持配置锁屏密码、启动自动锁屏及工具栏/菜单一键立即锁定，离开工位保护桌面隐私。
- **微信风托盘驻留与悬停预览**：支持关闭最小化到系统托盘、未读消息托盘闪烁；鼠标悬停在托盘图标上方可弹出富文本新消息预览浮窗（直观展示头像、名称、消息摘要与未读角标，支持单点直达或一键忽略全部）。

### 5. 🧩 效率工具中心与开放插件扩展
左侧导航栏内置「效率工具」工作台，支持多标签页并行开启与「我的常用」卡片收藏（点击卡片右上角 `...` 即可添加/移出常用）：
- **5 款开箱即用的轻量级内置工具**：
  - **轻便签**：左列表 + 右编辑器极简布局，支持颜色标签、置顶、检索与离线本地自动保存。
  - **待办 & 日报生成**：极简勾选今日待办，下班前一键生成结构化 Markdown/纯文本工作日报，支持一键复制或直接发送给组长/群聊。
  - **局域网临时投票**：支持单选/多选、匿名/实名，并可指定同事或全网段推送，实时统计进度与票数，免建群刷屏“+1”。
  - **JSON / 文本对比**：支持 JSON 格式化、压缩、Key 递归排序、语法校验与左右逐行差异高亮对比。
  - **编解码 & 文件校验**：支持 Base64 / URL / Unicode / 时间戳互转，以及纯本地拖拽计算文件 MD5 / SHA-1 / SHA-256 / SHA-512 与期望值比对。
- **开放插件包扩展机制（免编译热加载）**：
  - 支持将任意基于 HTML/CSS/JS 构建的独立离线工具打包为插件目录放入本地插件目录（Windows 默认为 `%APPDATA%/nvv-link/plugins`，Linux / 统信 UOS 默认为 `~/.config/nvv-link/plugins`；也可在工作台点击「导入插件」或「插件目录」直达），点击「刷新」即可在沙箱标签页中直接运行。
  - 插件目录内仅需包含入口页面（默认 `index.html`）与一份 `manifest.json`：
    ```json
    {
      "id": "my-intranet-tool",
      "name": "我的内网工具",
      "description": "一句话说明工具用途",
      "category": "日常办公",
      "version": "1.0.0",
      "icon": "🛠️",
      "entry": "index.html"
    }
    ```

---

## 🤝 传统内网协议与第三方软件兼容适配

企业内部往往存在大量仍在使用 **飞鸽传书（IPMsg）**、**飞秋（FeiQ）**、**内网通** 的终端设备。内网Link 内置完整的 **IPMsg 协议兼容引擎（默认 `2425` 端口）**，让团队无需一次性全员替换即可平滑过渡：

- **双向在线发现**：自动识别局域网内飞鸽 / 飞秋 / 内网通在线用户（支持 `2425` UDP 广播与跨网段单播扫段），并在联系人列表自动标注协议类型。
- **编码智能兼容**：收发消息自动适配新版 **UTF-8（`IPMSG_UTF8OPT`）** 与旧版 **GBK** 编码，彻底解决传统内网软件跨版本中文乱码问题。
- **双向消息与文件互通**：支持单聊文字（引用回复自动降级为纯文本引用前缀）、图片与本地文件通过 TCP `2425` 流式收发；文件夹将按单文件逐一传输兼容接收。
- **端口冲突诊断与一键恢复**：设置中心内置 `2425` 端口占用检测（自动定位占用进程 PID）与「强制关闭占用并恢复兼容」工具，并提供防火墙与跨段连通性自检及放行命令生成。

### 与传统内网通讯软件对比

| 对比维度 | 传统软件（飞鸽 / 飞秋 / 旧版内网通） | 内网Link (nvv-link) |
| :--- | :--- | :--- |
| **界面与高分屏适配** | 界面年代感强，高 DPI 缩放易模糊 | 现代化三栏桌面 UI，1:1 高清矢量与缩放适配 |
| **国产信创系统** | 多数无官方 ARM64 / 统信 UOS 原生包或易闪退 | 原生适配统信 UOS / 银河麒麟（`x64` & `arm64` `.deb`） |
| **跨网段发现** | 依赖手工逐个加好友或配置复杂网段广播 | 支持白名单网段简写（如 `172.16`）自动扫段 + 端口直连自检 |
| **群聊与消息能力** | 群聊简陋、无撤回重编、无已读回执与合并转发 | 完整群公告/群文件/已读列表/撤回重编/@提醒/合并转发 |
| **截图与文件管理** | 截图功能基础、历史文件散落难查 | Snipaste 风格高清截屏标注贴图 + 独立聚合文件管理窗口 |
| **安全与维护** | 闭源久未维护，易出现安全或兼容性隐患 | AGPL-3.0 协议完全开源，微信式分片增量持久化防数据丢失 |

---

## 🚀 快速上手与开发打包指南

### 普通用户：下载与运行

1. **下载安装包**：前往 [GitHub Releases](https://github.com/moryHub/nvv-link/releases) 或 [Gitee Releases](https://gitee.com/moryHub/nvv-link/releases) 下载对应系统版本。
2. **Windows 运行**：
   - 安装版运行 `nvv-link-x.x.x-win-x64-setup.exe`，便携版直接解压/双击 `nvv-link-x.x.x-win-x64-portable.exe`。
   - 首次启动如弹出 Windows 防火墙提示，请**允许访问专用网络/公用网络**；若手动配置防火墙，需放行 **`3001/TCP`**（P2P 通信与文件传输）、**`41234/UDP`**（局域网自动发现）以及 **`2425/UDP & TCP`**（飞鸽兼容协议）。
3. **统信 UOS / 银河麒麟安装**：
   - 双击 `.deb` 安装包通过系统应用安装器安装，或在终端执行：
     ```bash
     sudo apt install ./nvv-link_1.2.8_amd64.deb
     # 若为 ARM64（飞腾/鲲鹏）架构：
     sudo apt install ./nvv-link_1.2.8_arm64.deb
     ```
   - 若使用 `.AppImage`，请先赋予可执行权限后运行：
     ```bash
     chmod +x nvv-link-*.AppImage && ./nvv-link-*.AppImage --no-sandbox
     ```

---

### 开发者：源码编译与多平台打包

#### 环境要求
- **Node.js** `>= 18`（推荐 LTS 20+）
- **npm** `>= 9`

#### 1. 克隆仓库并安装依赖
```bash
git clone https://github.com/moryHub/nvv-link.git
cd nvv-link
npm install
```

#### 2. 启动本地开发环境与测试
```bash
# 启动 Vite + Electron 桌面端热重载开发环境
npm run dev:electron

# 仅启动 Web 前端开发服务器
npm run dev

# 启动可选的中心化 WebSocket 服务端（默认端口 3001）
npm run dev:server

# 运行 Vitest 单元测试
npm test
```

#### 3. 多平台生产打包命令（源自 `package.json`）
```bash
# 打包 Windows（x64 NSIS 安装包 + 绿色便携版）
npm run build:win

# 打包统信 UOS / Debian x86_64 (.deb)
npm run build:uos-x64

# 打包统信 UOS / 银河麒麟 ARM64 (.deb)
npm run build:uos-arm64

# 打包通用 Linux x86_64 (.AppImage)
npm run build:uos-x64:appimage

# 仅构建 Web 静态版本
npm run build:web
```
打包输出产物统一生成于 `release/<version>/` 目录。

---

## 🖼️ 界面预览

> 建议将实际运行截图保存至 `./docs/images/` 目录后替换下方占位图路径即可正常展示。

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/images/preview-chat.png" alt="三栏式主聊天窗口" width="100%" />
      <br />
      <sub><strong>三栏式主聊天窗口</strong>（单聊/群聊、已读回执、彩色表情与截屏直发）</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/images/preview-files.png" alt="高速文件传输与聊天文件管理" width="100%" />
      <br />
      <sub><strong>高速文件与文件夹传输</strong>（独立聊天文件聚合检索与自动归档）</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/images/preview-settings.png" alt="系统设置与跨网段白名单" width="100%" />
      <br />
      <sub><strong>现代化设置中心</strong>（网卡绑定、快捷键、锁屏密码、白名单网段）</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/images/preview-compat.png" alt="飞鸽 2425 兼容配置与端口检测" width="100%" />
      <br />
      <sub><strong>协议兼容与网络自检</strong>（2425 端口占用恢复、防火墙检测与兼容对照表）</sub>
    </td>
  </tr>
</table>

---

## 🐛 Issue 反馈规范与免责声明

- **提交 Issue 前**：请尽量在「设置 → 兼容配置」运行一次端口与防火墙检测，并在提交 [GitHub Issues](https://github.com/moryHub/nvv-link/issues/new) 或 [Gitee Issues](https://gitee.com/moryHub/nvv-link/issues/new) 时附上您的**操作系统与架构**（如 Windows 11 x64 / 统信 UOS arm64）、**软件版本号**及**复现步骤**。
- **免责声明**：本软件专为企业/组织内部合法局域网办公沟通设计，请在遵守所在组织网络安全管理规范的前提下使用；软件传输内容仅在您的局域网设备间点对点流转，作者不搭建任何公网中转或数据收集服务器，不对因网络环境或用户误操作导致的数据损失承担法律责任。

---

## 📄 开源协议与版权声明

本项目基于 **[GNU AGPL-3.0 License](./LICENSE)** 开源发布。

- **允许个人及企业免费使用、学习与内网部署**；
- 若对本项目进行修改、二次开发、分发或通过网络向他人提供衍生服务，**须依据 AGPL-3.0 协议同步公开修改后的完整源代码，并保留原作者署名与版权声明**；
- 如需商业闭源授权或企业定制服务，请联系作者另行沟通。

> **Copyright (c) 2026 Mory `<mory88@126.com>`**

---

<div align="center">
  <h3>🌐 官方网站 · 魔力空间站 (MoryHub)</h3>
  <p>
    欢迎访问官方网站：<a href="https://moryhub.com"><strong>https://moryhub.com</strong></a><br />
    汇集旗下效率产品（魔力步数助手、魔力拼豆工坊、魔力自动化、魔力Win哨兵等）、在线工具、技术文章与精选导航。
  </p>
</div>

---

<div align="center">
  <h3>🧋 支持作者与开源共建</h3>
  <p>
    感谢 <strong>Star ⭐</strong> 和 <strong>Follow</strong>，项目会持续更新<br />
    作者联系方式在主页，有问题随时联系<br />
    欢迎 <strong>PR</strong> 和 <strong>Issue</strong>，也欢迎关注作者其他项目<br />
    如果此项目对您有帮助，欢迎请作者喝一杯奶茶 ~~
  </p>
  <img src="./src/assets/sponsor-qr.jpg" alt="微信扫一扫请作者喝一杯奶茶" width="220" />
  <p><sub>（内网隔离环境可复制仓库地址用手机打开：GitHub <code>moryHub/nvv-link</code> · Gitee <code>moryHub/nvv-link</code>）</sub></p>
</div>
