# Security Policy

## 本项目是什么范围的安全模型

- 所有本地服务（shim / MCP server / 面板）**只监听 127.0.0.1**，不存在把端口暴露到局域网或公网的配置分支。
- 面板 API 拒绝跨站浏览器请求（Origin / Referer / Sec-Fetch-Site）。
- 凭据（桥本地令牌、WorkBuddy 登录态）**从不**出现在：仓库文件、面板页面、任何 HTTP 响应体、日志输出。
- 对 ZCode 配置的写入：备份 → 读-改-写 → 原子替换，只动自己 `providerId` 名下的条目。

## 已知边界（如实声明）

- Windows 回环端口**不按用户隔离**：同一台电脑上的其它本机进程可以访问 shim。共用电脑请 `uninstall` 或停止 shim。
- 本项目依赖的上游桥本身是非官方通道，其凭据处理安全边界见上游仓库 SECURITY.md。
- 本项目无法防御"以你身份运行的恶意本机程序"——这是所有本地凭据方案的共同边界。

## 报告漏洞

请开 **私有安全报告**（GitHub Security Advisories → Report a vulnerability），不要开公开 issue。
标题带 `[security]`，我们承诺 72 小时内回复；确认的漏洞会在修复版本公告中致谢（除非你要求匿名）。
