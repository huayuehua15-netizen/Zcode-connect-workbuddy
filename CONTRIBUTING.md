# 贡献指南

欢迎改进！请遵守以下约定，能显著加快合并。

## 开始之前

- **先开 issue 对齐方案**，尤其是涉及 ZCode/桥配置格式、新平台自启、面板大改的。
- 本项目定位是**薄适配层**：不实现登录、凭据管理、签到、风控绕过——这些属于上游桥的职责，PR 里出现这类代码会被拒。

## 开发环境

```bash
git clone <your-fork>
cd Zcode-connect-workbuddy
node --test test/*.mjs      # 零依赖，16 用例
node bin/cli.mjs doctor     # 需要本机已装上游桥才能全绿；CI 里只跑单测
```

- 运行时零第三方依赖（Node ≥18 标准库），请保持这一点。
- `plugin/` 是唯一允许有依赖的子项目（官方 MCP Apps SDK），改动后需 `node build.mjs` 并把 `dist/` 一并提交。

## 硬性红线（代码审查必查）

1. 任何监听地址只能是 `127.0.0.1`/`localhost`。
2. 任何日志/响应/页面不得输出令牌或凭据内容（长度与前缀除外）。
3. 写 ZCode `provider_config.json` 必须走 `src/zcode-config.mjs`（备份+原子写+无 templateId 约束都在里面），且不得绕过其单测。
4. 面板 API 新增路由必须过 `isCrossSite` 防护并补测试。

## 提交规范

- 一个 PR 一件事；conventional commits（`feat:` / `fix:` / `docs:` / `test:`）。
- 涉及行为变化时更新 `CHANGELOG.md` 与 README 对应小节。
