# 统信 UOS 64位（x86_64 / arm64）与企业内网部署指南

本文档说明如何将 **NVV E-Link（企微内网通）** 打包为统信 UOS 64位（含 **x86_64/amd64** 与 **arm64/鲲鹏/飞腾**）桌面客户端及 Web 网页版、Windows 版，并在纯内网/离线环境下完成部署。

---

## 一、全平台构建脚本一览

在项目根目录执行：

```bash
# 1. 构建纯静态 Web 网页版（输出到 dist-web/）
npm run build:web

# 2. 构建统信 UOS 64位 x86_64（兆芯/海光/Intel/AMD）标准 .deb 安装包（支持 Windows / Linux 跨平台构建）
npm run build:uos-x64

# 3. 构建统信 UOS 64位 arm64（鲲鹏/飞腾）标准 .deb 安装包（支持 Windows / Linux 跨平台构建）
npm run build:uos-arm64

# 3b. （仅 Linux 构建机可选）生成免安装 .AppImage
npm run build:uos-x64:appimage

# 4. 构建 Windows 64位 NSIS 安装包 + 免安装绿色便携版
npm run build:win
```

产物输出路径：`release/<版本号>/`。

---

## 二、统信 UOS 离线打包前置准备

> **架构提示**：`electron-builder` 构建 Linux `.deb` 需要 `dpkg` / `fakeroot` / `fpm` 等工具，建议直接在**统信 UOS（或 Debian/Ubuntu Linux）构建机**中执行 `build:uos-x64` 与 `build:uos-arm64`；若构建机完全断网，请提前准备好离线缓存。

### 1. 构建机环境准备（Debian / 统信 UOS 终端）
```bash
sudo apt-get update
sudo apt-get install -y nodejs npm dpkg fakeroot rpm libarchive-tools
```

### 2. 纯离线环境 Electron 二进制缓存预置
`electron-builder` 打包时会读取本地缓存目录 `~/.cache/electron/` 和 `~/.cache/electron-builder/`：
1. 在有网机器下载对应架构的 Electron 压缩包与 `fpm`：
   - `electron-v33.4.11-linux-x64.zip`（x86_64）
   - `electron-v33.4.11-linux-arm64.zip`（arm64）
2. 将 zip 包复制到内网构建机的 `~/.cache/electron/` 目录。
3. 打包前设置离线环境变量（可选）：
   ```bash
   export ELECTRON_BUILDER_CACHE=~/.cache/electron-builder
   npm run build:uos-x64
   npm run build:uos-arm64
   ```

---

## 三、统信 UOS 64位终端安装与使用

### 方式 A：安装标准 `.deb` 安装包（推荐）
1. 将打包产物复制到目标 UOS 终端：
   - 兆芯 / 海光 / Intel / AMD 机器：`nvv-elink_1.0.0_amd64.deb`
   - 鲲鹏 / 飞腾机器：`nvv-elink_1.0.0_arm64.deb`
2. 终端执行安装（或直接双击用“统信软件安装器”安装）：
   ```bash
   sudo dpkg -i nvv-elink_1.0.0_amd64.deb
   # 若提示缺少系统依赖，执行：
   sudo apt-get install -f -y
   ```
3. 安装后会自动注册开始菜单快捷方式 **“企微内网通”**（`/usr/share/applications/nvv-elink.desktop`），双击即可启动。

### 方式 B：免 root 便携版 `.AppImage`（无管理员权限终端）
```bash
chmod +x NVV-ELink-1.0.0-x86_64.AppImage
./NVV-ELink-1.0.0-x86_64.AppImage --no-sandbox
```

### 统信 UOS 常见兼容性说明
1. **沙箱权限报错（`SUID sandbox helper binary was found, but is not configured correctly`）**：
   - 应用已在 `electron/main.cjs` 中自动追加 `--no-sandbox` 与 `--disable-dev-shm-usage`，且 `build/linux/after-install.sh` 会同步修复 `/opt/NVV-ELink/chrome-sandbox` 权限与 `.desktop` 启动参数。
2. **部分老旧显卡 / 虚拟机黑屏**：
   - 启动时可附加环境变量关闭 GPU 硬件加速：`NVV_DISABLE_GPU=1 nvv-elink`
3. **系统托盘（Tray）图标不显示**：
   - 项目默认使用纯 PNG 图标（`build/icons/tray.png`），兼容统信 DDE 桌面任务栏与通知区域。

---

## 四、界面化配置与内置服务端（开箱即用，无需命令行）

在客户端桌面版中，点击左下角 **齿轮（系统配置中心）** 即可在界面上完成全部配置：
- **个人名片**：修改姓名、工号、部门与在线状态。
- **内网连接**：切换“内网联机 / 离线演示”、填入服务端 `ws://IP:端口`、一键**探测连通性**、并支持**导出/导入 `.json` 配置文件**分发给同事。
- **内置服务端（本机作为聊天主机）**：任选一台内网终端一键开启内置服务端（默认端口 `3001`），自动展示本机所有局域网 IP 接入地址，支持客户端启动时自动拉起服务端。
- **桌面与缓存**：配置系统弹窗通知、托盘图标闪烁、关闭窗口最小化到托盘以及重置本地 IndexedDB 缓存。

---

## 五、独立服务端命令行部署（可选）

服务端位于 `server/` 目录，**零原生 C++ 编译依赖**，可直接运行或打包为单文件二进制：

### 方式 1：Node.js 一键启动（同时托管 Web 版与 WebSocket）
```bash
# 如需同时开放浏览器 Web 网页版，先在根目录执行 npm run build:web
cd server
npm install --production
PORT=3001 node index.js
```
启动后控制台会自动打印本机所有局域网 IP（例如 `ws://192.168.10.100:3001` 与 `http://192.168.10.100:3001`）。

### 方式 2：打包为统信 Linux 单文件可执行程序（无需目标机安装 Node）
```bash
cd server
npm run build:uos-x64    # 生成 dist/nvv-elink-server-linux-x64
npm run build:uos-arm64  # 生成 dist/nvv-elink-server-linux-arm64
```

### 方式 3：Docker 一键部署
```bash
npm run build:web
docker build -f server/Dockerfile -t nvv-elink-server:1.0.0 .
docker run -d --name nvv-elink -p 3001:3001 -v /opt/nvv-elink-data:/app/data nvv-elink-server:1.0.0
```
