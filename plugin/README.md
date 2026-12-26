# workbuddy-panel — ZCode 内嵌账号面板（MCP App）

在 ZCode 会话里直接打开 WorkBuddy 多账号管理面板（积分/签到/协同池/账号开关）。
基于官方 `@modelcontextprotocol/ext-apps` SDK，符合 ZCode 插件的 `mcpServers + ui.surfaces` 规范。

## 构建

```bash
npm install          # ext-apps / sdk / esbuild
node build.mjs       # 产出 dist/server.mjs（自包含）+ dist/ui.html
```

## 安装（本地市场方式）

1. 把本目录打包为插件文件夹（含 `.zcode-plugin/plugin.json`、`dist/`、`README.md`）。
   `plugin.json` 模板见仓库根的示例安装流程；`mcpServers.app.command` 填你本机 `node` 的绝对路径（`node -e "console.log(process.execPath)"`）。
2. ZCode → 设置 → 插件 → 添加本地市场（目录型），指向包含 `marketplace.json + plugins/workbuddy-panel/` 的目录。
3. 安装 `workbuddy-panel`，启用，重启 ZCode。
4. 会话面板里打开「WorkBuddy 账号面板」，或对话里让 agent 调 `workbuddy_panel`。

## 前置条件

- 仓库主流程已 `install`（面板数据来自 shim `127.0.0.1:8791/panel-api/*`）。
- 插件进程与页面都不接触任何令牌：数据链路 面板 → 插件 server → shim → 桥。

## 注意

- UI 资源上限 4MiB（当前约 0.5MiB，安全）。
- 面板里的“手动签到”结果仍以 WorkBuddy 客户端账号侧记录为准。
