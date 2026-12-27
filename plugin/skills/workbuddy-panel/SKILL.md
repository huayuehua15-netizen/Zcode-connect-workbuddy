---
name: workbuddy-panel
description: 打开 WorkBuddy 多账号管理面板——积分余额与临期包、今日签到（可手动触发）、双凭据有效期、今日用量、协同池设置与账号在池开关。当用户提到"面板/余额/积分/签到/协同池/账号管理"或要求打开 WorkBuddy 面板时使用。
---

# WorkBuddy 账号面板

## 步骤

1. 调用 `workbuddy_panel` 工具（本插件 MCP server 提供，带内嵌 UI）——宿主会在会话中渲染面板。
2. 用户在面板内可直接操作：改协同池模式/策略/阈值（保存按钮）、账号"在池"开关、手动签到。
3. 如需刷新数据，再次调用 `workbuddy_panel` 即可；面板自身也会每 60 秒自动刷新。

## 备注

- 面板数据链路：面板 → 本插件 → shim(127.0.0.1:8791) → 桥(127.0.0.1:8790)，全部仅回环，进程与页面均不接触令牌。
- 若工具调用报"bridge unreachable"，说明 WorkBuddy 桥没在运行——提示用户先启动桥（`C:\Users\ddntq\tools\workbuddy-to-dsh\启动.cmd`，或仓库版 `node node_modules/workbuddy-to-dsh/dashboard/server.mjs`），不要自行重试超过一次。
- 手动签到的结果以 WorkBuddy 客户端账号侧记录为准；积分余额显示是快照。
