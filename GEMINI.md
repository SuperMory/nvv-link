# NVV-Link 开发与发布规范

- 每次完成代码优化或功能修改后，在汇报结果时务必主动询问用户：
  1. 是否需要更新版本号（例如递增 `package.json` 的 patch 版本）；
  2. 是否需要执行打包，以及需要打包的目标平台（Windows：`npm run build:win`；统信 UOS：`npm run build:uos-x64` / `npm run build:uos-arm64`）；
  3. 是否需要发布发行版。如果用户选择了这个，则按顺序执行以下动作：
     1. 梳理本次更新内容，在 `changelogs/` 目录初始化对应版本的 `.md` 更新日志，并输出便于复制的更新日志文本供手动创建发行版；
     2. 推送更新到 Gitee 和 GitHub 的 `dev` 分支，并将 `dev` 合并到 `main` 分支（同步推送至 Gitee 和 GitHub）；
     3. 基于 `main` 打一个当前版本的标签（`v<version>`）并推送至 Gitee 和 GitHub；
     4. 执行全量打包（`npm run build:win`、`npm run build:uos-x64`、`npm run build:uos-arm64`）。
- 仅在用户明确确认后再执行版本号更新、分支合并打标与打包命令。
