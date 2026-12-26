# workbuddy-zcode-adapter

把本机 **WorkBuddy 本地 API 桥**接入 **ZCode 自定义模型供应商** 的一条命令适配层：

- ZCode 模型选择弹层里**每行直接显示积分倍率**（`glm-5.3 ×0.69`，ZCode 原生不支持显示名，本仓库用薄 shim 解决）；
- Provider 标题实时显示**积分余额**（含临期预警）；
- ZCode 内嵌 **MCP 工具**（余额/用量/模型目录/桥健康），agent 可随查；
- 可选 **MCP App 账号面板**（源码在 `plugin/`，见 README 末尾）；
- 全部只绑 `127.0.0.1`，安装/卸载自带备份与回滚，任何凭据不落仓库、不落日志。

```
ZCode ──HTTP──> shim 127.0.0.1:8791 ──HTTP──> WorkBuddy 桥 127.0.0.1:8790 ──非官方协议──> WorkBuddy
                    │
                    └── /panel 账号管理页（令牌仅存在于服务端进程）
```

## ⚠️ 先读这个（法律与风险）

- WorkBuddy 桥（[workbuddy-to-dsh](https://github.com/Ianzhyh/workbuddy-to-dsh)）是**社区非官方项目**，依赖未公开的上游协议与登录凭据格式。上游随时可能变更协议、限流或收紧风控，**可用性无任何保证**。
- 使用可能不符合 WorkBuddy 服务条款；额度消耗的是**你自己账号**的积分。仅限本机、本人、自有账号使用；**禁止**多用户汇聚、公网中转、转售额度。
- 本适配器只是薄转发层：**不实现**登录、凭据解密、签到，也不绕过任何验证码/风控。风险与合规由使用者自行承担。
- 若不接受上述风险，请等待 WorkBuddy 官方模型 API。

## 前置条件

1. Windows 10/11 或 macOS；Node.js ≥ 18。
2. 已安装并启动 WorkBuddy 桌面端（或已完成桥的插件登录），且 **WorkBuddy 本地桥已在 `127.0.0.1:8790` 运行**（见上游 README：`启动.cmd` / `node dashboard/server.mjs`）。
3. 已安装 ZCode 并在「模型设置」里成功添加过至少一个自定义供应商（保证配置文件存在）。

## 安装

```bash
git clone https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy
cd Zcode-connect-workbuddy
node bin/cli.mjs install --panel-plugin
```

install 会依次：探测桥 → 校验模型目录 → **备份** ZCode 配置 → 写入 Provider（不带 `templateId`，这是 ZCode 校验的硬要求）→ 注册 MCP 工具 → 注册开机自启（Windows HKCU Run + 每 30 分钟余额/倍率刷新任务；macOS LaunchAgent）→ 拉起 shim → **立即**应用余额标题与倍率标签 → （`--panel-plugin`）把 ZCode 内嵌账号面板插件注册进本地市场。

完成后：打开 ZCode → 模型设置 → 点刷新（或重启 ZCode）→ 选 `deepseek-v4.1-flash ×0.11` 直接开聊。

其他命令：

```bash
node bin/cli.mjs doctor      # 只读体检：桥/shim/配置形状/令牌
node bin/cli.mjs start       # 前台运行 shim（排障用）
node bin/cli.mjs balance     # 手动刷新余额与倍率标签
node bin/cli.mjs uninstall   # 精确移除本工具添加的内容（备份保留）
node --test                  # 跑单元测试
```

## 配置

无必填项。可覆盖（见 `.env.example`，或直接设环境变量）：

| 变量 | 默认 | 说明 |
|---|---|---|
| `WB_BRIDGE_PORT` | 8790 | 桥端口 |
| `WB_SHIM_PORT` | 8791 | shim 端口 |
| `WORKBUDDY_DATA_DIR` | `~/.workbuddy-bridge` | 桥数据目录（读 bridge-token） |
| `WB_TOKEN_FILE` | 数据目录/bridge-token | 令牌文件位置 |
| `ZCODE_DIR` | `~/.zcode` | ZCode 数据目录 |
| `WB_PROVIDER_ID` | `workbuddy-bridge` | 写入 ZCode 的 Provider id |

## 工作原理（为什么行名能当倍率表）

ZCode 4.2.1 的个人 Provider 配置 schema 是 strict 的：模型条目只有 `id + properties`，**没有显示名字段**（`modelDisplayNames` 属内置模板的运行时内部结构）。因此：

1. `install` 把模型 id 写成 `真实id ×倍率`（如 `glm-5.3 ×0.69`）——ZCode 原样显示、原样发送；
2. shim 收到请求后**剥掉 ` ×N` 标签**还原真实 id 再转发桥（桥只认精确目录 id）；
3. `/v1/models` 反向装饰，保证任何走“拉列表”路径的客户端看到的也是带倍率的行名；
4. 每 30 分钟从桥的实时目录重算标签——上游调价/夜间免费自动跟随。

## 安全边界

- 三个进程（桥/shim/MCP server）只绑回环；无 0.0.0.0、无公网、无局域网暴露。
- 令牌只存在于：桥自己的文件、ZCode 自己的凭据存储、shim/MCP 进程内存。**不出现在**：仓库、日志、面板页面、任何响应体。
- 写 ZCode 配置前自动备份（`~/.zcode/backup/provider_config.pre-wbadapter-<date>.json`），`uninstall` 精确回退。
- Windows 回环不按用户隔离：共用电脑上不用时请 `uninstall` 或停掉 shim。

## 故障排查

| 症状 | 处理 |
|---|---|
| ZCode 里所有自定义 Provider 消失 | 你手改过 `provider_config.json` 且带上了空 `templateId`（本工具不会）。看 `~/.zcode/v2/logs/<date>.log` 的 ZodError，恢复 `~/.zcode/backup/` 里的备份 |
| 模型回复 404 | 行名标签被改坏（模型必须保持 `id ×数字` 形状）；跑 `balance` 重生成 |
| shim 502 | 桥没在运行，先起桥（上游 `启动.cmd`） |
| 401/额度错误 | 桥侧登录过期/风控，处理见上游 README；本层不重试不绕过。**特别注意**：上游 12153 风控会在“会话中途更换设备指纹”时吊销整链——`WORKBUDDY_TURING_SDK_DIR` / `WORKBUDDY_APP_DIR` / `WORKBUDDY_APP_EXECUTABLE` 这类身份环境变量**必须在首次登录之前配好**；被吊销后不要反复重登，等 ≥1 小时并优先在官方桌面客户端重新登录 |
| 倍率显示与实际不符 | 标签是快照，30 分钟自动刷新；急用 `balance` 手动刷 |

## ZCode 内嵌账号面板（MCP App）

`node bin/cli.mjs install --panel-plugin` 自动注册（预构建产物已随仓库分发，无需 pnpm；插件清单里的 node 路径在注册时替换为你本机 `process.execPath`）。注册后**完全退出 ZCode（含托盘）再重启**，在会话面板打开「WorkBuddy 账号面板」，或对话里让 agent 调 `workbuddy_panel`。`uninstall` 会精确移除该注册。手工方式见 `plugin/README.md`。

## 多账号稳定性（桥侧能力，非本仓库实现）

本仓库不实现登录/凭据/签到——这些都是上游桥自带的。推荐在桥控制台完成：

1. **双凭据**：主号除桌面登录外，再做一次「插件登录（设备码）」，同账号 401/403 自动接管，桌面端退出登录不影响 ZCode 使用；
2. **协同池**：开启 `failover`（异常换号），仅把你**自有**账号入池（上游红线：跨区不混池、他人账号禁止入池）；
3. **账号存档**：保持默认开启，桌面端覆盖/删除登录文件后可找回；
4. 签到结果一律以 WorkBuddy 客户端账号侧记录为准。

## License

MIT（本仓库代码）。WorkBuddy、ZCode 分属各自权利人；本仓库与二者官方均无关联。
