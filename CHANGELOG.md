# Changelog

## v0.1.0 — 2026-12-27
- 一条命令把 WorkBuddy 本地桥接入 ZCode 自定义 Provider（备份/原子写/幂等/精确卸载）。
- 模型选择弹层行内显示积分倍率（shim 剥离 ` ×N` 标签，绕开 ZCode 无显示名字段的限制）。
- Provider 标题显示积分余额：30 分钟定时 + 每次模型调用后经桥本地缓存准实时推送。
- ZCode MCP 工具：余额 / 用量 / 模型目录 / 桥健康。
- 浏览器账号面板 `/panel` 与 ZCode 内嵌 MCP App 面板插件（`--panel-plugin` 自动注册，含预构建产物）。
- 单元测试 + 三平台 CI。
