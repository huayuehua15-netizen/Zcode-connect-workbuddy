<div align="center">

<img src="assets/banner.svg" alt="Zcode-connect-workbuddy banner" width="100%">

**简体中文** | [English](README.en.md)

</div>

---

<div align="center">

### 让 ZCode 直接用上 WorkBuddy 的 62 个模型——价格、余额、账号，全部透明

一条命令安装 · 模型行内显示积分倍率 · 余额准实时 · ZCode 内嵌多账号面板 · 可完整卸载

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A518-brightgreen)](https://nodejs.org)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS-blue)]()
[![CI](https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy/actions/workflows/ci.yml/badge.svg)](https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/huayuehua15-netizen/Zcode-connect-workbuddy)](https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy/releases)

</div>

---

## 为什么需要它

用 WorkBuddy 的模型跑 ZCode 不是新鲜事，但每个使用者都要撞这三堵墙：

1. **选模型像开盲盒**——ZCode 的模型列表只显示 id，谁贵谁便宜、哪个免费，全靠自己背；
2. **余额是黑盒**——积分还剩多少、哪个包快过期，必须切出工作区去别处查；
3. **接入本身很劝退**——装桥、改配置、防手滑写坏供应商文件、想卸载找不到删了什么……

本项目把这三件事收进**一条命令**：

```bash
npm install && node bin/cli.mjs install --panel-plugin
```

装完你在 ZCode 里看到的模型列表长这样——**行名就是价格**：

| 你看到的 | 含义 |
|---|---|
| `hy4flash-free ×0` | 免费活动模型（夜间 0 消耗） |
| `glm-5.3-flash ×0.08` | 轻量首选，倍率最低档 |
| `deepseek-v4.1-flash ×0.11` | 日常主力 |
| `glm-5.3 ×0.69` | 旗舰编码/Agent |

Provider 标题实时显示余额（`WorkBuddy 1626.01分 ⚠️临期`），用完模型约 1 分钟自动更新；对话里问 agent"哪个模型便宜"即可实时作答。

<table>
<tr>
<td width="50%"><img src="assets/model-list-multipliers.png" alt="模型选择弹层：行内倍率" width="100%"></td>
<td width="50%"><img src="assets/provider-settings.png" alt="供应商设置页：余额标题与倍率列表" width="100%"></td>
</tr>
<tr>
<td align="center">模型弹层每行直接显示倍率<br><code>glm-5.3-flash ×0.08</code> 便宜，<code>glm-5.3 ×0.69</code> 旗舰</td>
<td align="center">Provider 标题实时显示余额<br>用完模型 ~1 分钟内自动刷新</td>
</tr>
</table>

## ✨ 特性一览

| | 功能 | 说明 |
|---|---|---|
| 🎯 | **一条命令接入** | `node bin/cli.mjs install` 自动完成 Provider 写入、MCP 工具注册、开机自启，全程带备份 |
| 💰 | **行内积分倍率** | 模型名即价格表，上游调价自动跟随（30 分钟同步 + 实时目录） |
| ⚡ | **余额准实时** | 每次模型调用后经桥本地缓存推送，零额外上游请求 |
| 🧩 | **ZCode 内嵌面板** | MCP App 会话面板：积分 / 签到 / 双凭据 / 协同池管理（`--panel-plugin` 自动装） |
| 🌐 | **浏览器面板** | `http://127.0.0.1:8791/panel`，功能等价，不装插件也有 |
| 🤖 | **Agent 可查询** | 对话里直接问"还剩多少积分 / 哪个模型便宜"，MCP 工具实时回答 |
| 🔐 | **零凭据暴露** | 令牌只存在于本机进程内存与 ZCode 自己的存储；页面、日志、仓库永不含密钥 |
| 🧯 | **可完整卸载** | 精确移除自己写入的每一条配置，备份保留 |

## ⚠️ 免责声明（请先阅读）

- 本项目依赖社区开源项目 [workbuddy-to-dsh](https://github.com/Ianzhyh/workbuddy-to-dsh)（下称"桥"），它是 **WorkBuddy 的非官方接入通道**：依赖未公开的上游协议与登录凭据格式，上游随时可能变更、限流或收紧风控，**可用性没有任何保证**。
- 使用可能不符合 WorkBuddy 服务条款。所有模型调用消耗的是**你自己账号**的积分额度；请仅用于**本机、本人、自有账号**，**严禁**多用户汇聚、公网中转、代调用、转售。
- 已知真实风险（来自上游社区案例）：高强度使用或**会话中途更换设备指纹**可能触发上游风控（`12153`）吊销整条登录链，需要等待数小时并在官方客户端重新登录。本项目 README 的[故障排查](#-故障排查)给出了完整规避与恢复方法。
- 本项目与 WorkBuddy、ZCode 官方均无关联。代码 MIT 授权，**按"现状"提供，不构成任何担保**；继续使用即视为你已接受上述风险并自行承担后果。
- 如果你不能接受这些不确定性，请使用 WorkBuddy 官方 API。

## 📦 前置条件

1. **Node.js ≥ 18**（`node -v` 确认）。
2. **一个 WorkBuddy 账号**（安装完成后浏览器里登录一次即可；装了 WorkBuddy 桌面端的 Windows 用户可自动复用登录态）。
3. **ZCode 已安装**，且在「模型设置」里成功添加过至少一个自定义供应商（保证配置文件已生成）。

> 上游桥（workbuddy-to-dsh）**已作为 npm 依赖内置**：`npm install` 自动带上，`install` 自动拉起——不需要你单独 clone 或手动启动。

## 🚀 安装教程

### 一键安装（推荐）

```bash
git clone https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy
cd Zcode-connect-workbuddy
npm install                                  # 同时装好上游桥（零额外依赖，MIT）
node bin/cli.mjs install --panel-plugin
```

首次运行若桥没在跑，install 会**自动启动内置的桥**并等待就绪；随后打开 `http://127.0.0.1:8792` 完成一次登录（桌面端自动复用，或"插件登录"设备码浏览器授权）——登录是你的账号授权，任何方案都省不掉这一步。

> ⚠️ 如需自定义桥的客户端身份（`WORKBUDDY_TURING_SDK_DIR` / `WORKBUDDY_APP_DIR` / `WORKBUDDY_APP_EXECUTABLE`），**必须在首次登录之前**配好。登录之后中途换指纹会触发上游风控吊销整条会话（详见免责声明与故障排查）。

正常输出长这样，每一行都是自检结果：

```
workbuddy-zcode install
  ✓ starting bundled WorkBuddy bridge…
  ✓ bridge reachable at http://127.0.0.1:8790
  ✓ local bridge token found (never printed)
  ✓ models: 11 verified against the live catalog
  ✓ provider config backed up to ~/.zcode/backup
  ✓ provider added: workbuddy-bridge -> http://127.0.0.1:8791/v1
  ✓ MCP tools registered in ZCode cli config
  ✓ autostart registered (bridge + shim + 30-min balance refresh)
  ✓ balance + multiplier labels applied
  ✓ in-ZCode panel plugin registered (restart ZCode fully, tray included)
```

完成后：**打开 ZCode → 设置 → 模型设置 → 点刷新**（或重启 ZCode），选择 `WorkBuddy …分` 供应商开聊。

### 安装都做了什么（以及怎么撤销）

| 步骤 | 写入位置 | 撤销方式 |
|---|---|---|
| 自定义 Provider（OpenAI Chat Completions 格式） | `~/.zcode/v2/provider_config.json` | `uninstall` 或恢复同目录备份 |
| MCP 工具（余额/用量/模型/健康 4 个） | `~/.zcode/cli/config.json` → `mcp.servers` | 同上 |
| 开机自启 shim + 30 分钟刷新任务 | Windows：HKCU Run + 计划任务；macOS：LaunchAgent | `uninstall` |
| 内嵌面板插件（可选） | ZCode 本地市场注册表 3 个文件 | `uninstall` |

### 验证与体检

```bash
node bin/cli.mjs doctor
```

全绿即成功。任何一行 ✗ 都对应[故障排查](#-故障排查)里的明确处置。

## 🕹️ 日常使用

- **看面板（三选一，按方便程度排）**：
  1. **桌面快捷方式**「WorkBuddy 面板」——双击直达（安装器在 Windows 上自动创建）；
  2. 浏览器直接开 `http://127.0.0.1:8791/panel`；
  3. ZCode 对话里输入 `/workbuddy-panel`（插件技能），agent 会在会话里渲染内嵌面板。
- **选模型**：ZCode 模型弹层里行名自带倍率，`×0` 为免费活动模型（夜间免费等以目录实时为准）。
- **看余额**：Provider 标题实时显示；明细在桥控制台 `http://127.0.0.1:8792` 或面板。
- **问 agent**：对话里直接说"查一下 WorkBuddy 积分余额"（MCP 工具自动应答）。
- **管理多账号/协同池**：面板内直接改协同池模式/策略/阈值、账号在池开关。
- **加模型**：桥目录共 60+ 模型，把 id 追加进 Provider 的模型列表即可（ZCode 里点"添加模型"，格式 `模型id ×倍率`）。

## 🏗️ 架构

想深入理解每个设计决策（为什么倍率要编进 id、为什么不改桥、防御层次与已知边界），见 [docs/architecture.md](docs/architecture.md)。

```mermaid
graph LR
    Z[ZCode<br/>自定义 Provider] -->|"OpenAI Chat Completions<br/>model = glm-5.3 ×0.69"| S["shim :8791<br/>剥倍率标签 / 装饰目录<br/>面板 + panel-api 代理"]
    S -->|"model = glm-5.3"| B["WorkBuddy 桥 :8790<br/>(workbuddy-to-dsh)"]
    B -->|非官方协议| W[(WorkBuddy 上游)]
    M[ZCode Agent] -.->|MCP stdio| T["MCP 工具×4<br/>余额/用量/模型/健康"]
    T --> S
    P["ZCode 内嵌面板<br/>(MCP App)"] --> T
```

**为什么倍率能显示在模型行里？** ZCode 个人配置的 schema 是 strict 的，模型条目没有显示名字段（源码级核实）。本项目的做法：把倍率编进模型 id 本身（`id ×倍率`），ZCode 原样显示、原样发送；shim 在转发前剥掉标签还原真实 id。上游调价后标签由定时任务自动重算——**显示是快照，扣费以账号侧为准**。

## ⚙️ 配置项

全部可选，环境变量或 `.env`（模板见 [.env.example](.env.example)）：

| 变量 | 默认 | 说明 |
|---|---|---|
| `WB_BRIDGE_PORT` | `8790` | 桥端口 |
| `WB_SHIM_PORT` | `8791` | shim 端口 |
| `WORKBUDDY_DATA_DIR` | `~/.workbuddy-bridge` | 桥数据目录（读本地令牌） |
| `WB_TOKEN_FILE` | 数据目录内 `bridge-token` | 令牌文件位置 |
| `ZCODE_DIR` | `~/.zcode` | ZCode 数据目录 |
| `WB_PROVIDER_ID` | `workbuddy-bridge` | 写入 ZCode 的 Provider id |

## 🔒 安全设计

- 三个本地进程（桥 / shim / MCP server）**只绑 `127.0.0.1`**，无公网、无局域网暴露，代码里不存在监听非回环的分支。
- 面板 API 拒绝跨站浏览器请求（Origin / Referer / `Sec-Fetch-Site` 三重判定），防止你访问过的网页攻击本机服务。
- 令牌仅存在于桥自己的文件、ZCode 自己的凭据存储与进程内存；**任何响应体、页面脚本、日志、仓库文件都不包含它**。
- 所有对 ZCode 配置文件的修改：先备份 → 读-改-写 → 临时文件原子替换；只动自己名下的条目。

## ❓ 故障排查

| 症状 | 处置 |
|---|---|
| ZCode 里所有自定义 Provider 消失 | 手改 `provider_config.json` 引入了非法字段（本项目不会）。看 `~/.zcode/v2/logs/<日期>.log` 的 ZodError；恢复 `~/.zcode/backup/` 里的备份 |
| 模型调用 404 | 行名不是 `id ×数字` 格式了。跑 `node bin/cli.mjs balance` 重新生成 |
| shim 返回 502 | 桥没在运行。先起桥（见前置条件 2） |
| 401 / `12153` | 上游风控吊销会话：**停止反复重登**（会加重标记），等 ≥1 小时，优先在 WorkBuddy 官方桌面客户端重新登录，桥会自动跟随。教训：身份类环境变量必须在首次登录前配置 |
| 6004 | 账号级用量上限，与请求体积/长上下文相关，重试无用，通常数小时~隔天重置 |
| 倍率/余额显示陈旧 | 标签是快照：余额 ~1 分钟、倍率 30 分钟自动刷新；急用跑 `balance` |
| 面板打不开 | `node bin/cli.mjs start` 把 shim 跑起来，再开 `http://127.0.0.1:8791/panel` |

## 🧭 多账号稳定性（桥侧能力）

本项目不实现登录/凭据/签到（全部交给上游桥），但推荐配置：桥控制台完成主号"桌面+插件"双凭据登录、开启协同池 `failover`、保持账号存档。**只把你自有账号入池，跨区账号上游强制隔离。**

## 🛠️ 开发

```bash
node --test test/*.mjs        # 16 个单元测试，无依赖
node bin/cli.mjs doctor       # 本机体检
cd plugin && npm i && node build.mjs   # 重建内嵌面板（产物已随仓库分发）
```

欢迎 PR：新模型预设、更多平台（Linux 自启）、面板主题。请先开 issue 对齐方案。

## 📄 License & 归属

- 本项目代码：[MIT](LICENSE)。
- WorkBuddy、ZCode 及上游桥（workbuddy-to-dsh，MIT）分属各自权利人；本项目与各方官方无关联。
- 若本方案对你有用，欢迎给上游 [workbuddy-to-dsh](https://github.com/Ianzhyh/workbuddy-to-dsh) 点 Star——真正的活儿是它干的。

---

<details>
<summary><b>English summary</b></summary>

One-command integration of the local WorkBuddy API bridge ([workbuddy-to-dsh](https://github.com/Ianzhyh/workbuddy-to-dsh), an **unofficial** community bridge) into ZCode as a custom model provider. Because ZCode's personal provider schema has no per-model display-name field, the adapter embeds credit multipliers into model ids (`glm-5.3 ×0.69`) and strips them in a loopback shim before proxying to the bridge — so the model picker shows live pricing. Includes near-realtime credit balance in the provider title, an in-chat account panel (MCP App), MCP query tools, a browser panel, full backup/rollback, and strict loopback-only security. All usage consumes your own account quota under an unofficial protocol that may break or be rate-limited at any time; use with your own accounts only and at your own risk.

</details>
