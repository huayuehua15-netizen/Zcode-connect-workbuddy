# 架构深读（Architecture）

> 面向贡献者与好奇者。只想用的看 README 即可。

## 总览

```
ZCode（模型选择器 / Agent）
   │  ① 模型 id 形如 "glm-5.3 ×0.69"（倍率编进 id）
   ▼
shim  127.0.0.1:8791        src/shim.mjs（零依赖，仅回环）
   │  ② 剥掉 " ×0.69" 还原真实 id；/v1/models 反向装饰
   │  ③ /panel + /panel-api/*：面板静态页 + 白名单代理（服务端注入令牌）
   ▼
WorkBuddy 本地桥  127.0.0.1:8790      （上游 workbuddy-to-dsh，npm 依赖）
   │  ④ OpenAI Chat / Anthropic Messages / Responses 三协议转换
   │  ⑤ 凭据管理（桌面端复用 / 插件设备码）、CN 设备令牌、协同池
   ▼
WorkBuddy 上游（非官方协议）
```

## 三个设计决策

### 1. 为什么把倍率编进模型 id？

ZCode 4.2.1 个人 Provider 配置的 Zod schema 是 **strict** 的：

- `providerRules[i].config` 只接受 8 个字段（group/logo/access/api/builtinModelIds/personalModelIds/modelOrder/visibility）；
- `personalModelIds` 是纯字符串数组，`manualProviderModelRules.config` 只有 enabled/properties/optionSpecs；
- `modelDisplayNames` 存在于**内置模板**的运行时结构（`zcode.model-providers.v2`），个人配置写不进去，多写一个未知字段会让整份文件解析失败（我们踩过：空 `templateId` 直接让用户所有自定义 Provider 从界面消失）。

所以 UI 行内只能显示 id 本身。让 id 承载倍率是唯一不动宿主、不 patch 应用、不降级体验的通道。

### 2. 为什么 shim 而不是改桥？

- 桥是上游的活跃项目（几乎一天一个版本），改桥 = 维护分叉；
- 桥对模型 id 做**精确目录匹配**，任何带额外字符的 id 都会 404——标签必须在到达桥之前剥离；
- 薄 shim 天然隔离：上游更新我们零成本跟随；`npm install` 时桥作为依赖一起装好。

### 3. 为什么余额推送走桥本地缓存而不是直接打上游？

每次模型调用的响应头里带实时余额，桥的 `/v1/quota` 是本地缓存聚合。shim 在代理完一次对话后读**本地**缓存并原子改写 Provider 名——**零额外上游流量**。这对风控敏感场景至关重要：真实案例（2026-12-27，高强度使用 + 会话中途更换设备指纹触发 `12153` 整链吊销）证明所有额外的上游请求都在加深"机器画像"。

## 防御层次

| 层 | 机制 |
|---|---|
| 网络 | 三进程只绑回环；面板 API 拒绝跨站浏览器请求（Origin/Referer/Sec-Fetch-Site） |
| 凭据 | shim/MCP/面板全程经服务端注入，页面拿不到；仓库/日志零凭据 |
| 配置 | 备份 → 读-改-写 → 原子 rename；只动自己的 providerId；**绝不写 templateId** |
| 卸载 | 按端口找 PID 停服务；注册表/计划任务/市场注册精确回退 |

## 已知边界

- Windows 回环不按用户隔离（同机其它进程可达 shim）；
- 倍率标签是快照（30 分钟任务 + 每次调用后推送），真实扣费以账号侧为准；
- 上游桥协议随时可能变化——本层无法兜底上游 BREAKING CHANGE，只能跟版本。
