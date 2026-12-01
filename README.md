# 内网Link (nvv-link)

轻量级企业内网即时通讯桌面客户端，专为局域网无外网环境与国产统信 UOS / Windows 桌面环境打造。开箱即用、无需部署中心服务器即可实现局域网自动发现与高效沟通。

- **GitHub**：https://github.com/SuperMory/nvv-link
- **Gitee**：https://gitee.com/mzh5544/nvv-link

---

## 核心功能

- **免服务器局域网发现与直连通讯**：支持 UDP 广播 + 单播扫段发现同网段同事，内置白名单网段管理与离线消息自动重发队列。
- **单聊与群聊协作**：
  - 单聊支持实时已读/未读状态、窗口抖动（30 秒防骚扰冷却）。
  - 群聊支持群公告设置、群主移出成员与解散群聊、消息接收人已读/未读列表、`@成员` / `@所有人` 提醒。
  - 支持消息引用、多选转发、撤回并重新编辑、收藏表情与历史记录检索。
- **兼容飞鸽传书 / 飞秋 / 内网通（2425 端口）**：支持 2425 端口双向文字与文件互通，局域网升级过渡零成本。
- **高清区域截屏与标注**：支持快捷键全局截屏，选区物理像素 1:1 对齐清晰不模糊，支持矩形、箭头、画笔、文字标注，截图进入底部待发送区可跨会话发送。
- **大文件流式传输与归档**：支持拖拽与流式文件传输，接收文件自动按「发送方昵称 + IP」分目录归档。
- **趣味互动**：支持双击头像或右键拍一拍（自定义后缀 + 全屏碎屏特效 + 30 秒冷却）。
- **全局聚合搜索与安全保护**：第二列搜索框支持联系人、群聊与聊天记录聚合搜索（`Ctrl+Alt+F`）；支持界面锁屏密码保护。

---

## 技术栈

- **前端渲染层**：Vue 3 + TailwindCSS + Lucide Icons + Vite
- **桌面端外壳与 P2P 引擎**：Electron + Node.js（UDP/HTTP 局域网发现与流式文件传输、IPMsg 2425 兼容引擎）
- **可选中心服务端**：`server/`（Node.js + `ws`，用于跨网段/WebSocket 模式）
- **单元测试**：Vitest

---

## 目录结构

```text
nvv-link/
├── build/                 # 图标资源与 Linux 安装后脚本
├── electron/              # Electron 主进程、预加载、LAN P2P、2425 兼容、截屏/碎屏窗口
├── scripts/               # 图标生成与 UOS .deb 打包脚本
├── server/                # 可选中心化 WebSocket 服务端
├── src/
│   ├── components/        # Vue 界面组件（三栏布局、弹窗、截屏/消息展示等）
│   ├── services/          # WebSocket 客户端与演示数据
│   ├── stores/            # 全局状态管理（useImStore）
│   └── utils/             # IndexedDB 持久化、时间格式、联系人排序等工具
└── tests/                 # Vitest 核心单元测试
```

---

## 本地开发与打包

### 1. 安装依赖
```bash
npm install
```

### 2. 启动桌面端开发环境
```bash
npm run dev:electron
```

### 3. 运行单元测试
```bash
npm test
```

### 4. 打包发行版本
- **统信 UOS (x64 `.deb`)**：
  ```bash
  npm run build:uos-x64
  ```
- **统信 UOS (arm64 `.deb`)**：
  ```bash
  npm run build:uos-arm64
  ```
- **Windows (x64 便携版 / 压缩包 / 安装包)**：
  ```bash
  npm run build:win
  # 或仅构建免安装便携版与压缩包：
  npx electron-builder --win portable zip --x64
  ```

---

## 分支管理规范

- `main`：**生产发行分支**，保持稳定可发布状态，每次发行打对应版本 Tag（如 `v1.0.22`）。
- `dev`：**日常开发分支**，所有新功能开发与缺陷修复先提交到 `dev`，验证通过后合并至 `main` 并发布新版本。

---

## 开源协议与商用说明

本项目基于 **MIT License** 开源（详见 [LICENSE](./LICENSE)）。

**允许个人及企业免费使用、修改、分发与商业应用**，但无论在源码还是衍生作品的版权声明/关于页面中，**必须保留原作者署名与邮箱信息**：

> **Copyright (c) 2026 Mory `<mory88@126.com>`**
