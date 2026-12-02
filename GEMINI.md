# NVV-Link 开发与发布规范

- 每次完成代码优化或功能修改后，在汇报结果时务必主动询问用户：
  1. 是否需要更新版本号（例如递增 `package.json` 的 patch 版本）；
  2. 是否需要执行打包，以及需要打包的目标平台（Windows：`npm run build:win`；统信 UOS：`npm run build:uos-x64` / `npm run build:uos-arm64`）。
- 仅在用户明确确认后再执行版本号更新与打包命令。
