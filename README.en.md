<div align="center">

# Zcode-connect-workbuddy

**Use WorkBuddy's 62 models inside ZCode — with live credit pricing, balance, and account management**

[简体中文](README.md) | **English**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A518-brightgreen)](https://nodejs.org)
[![Platforms](https://img.shields.io/badge/platforms-Windows%20%7C%20macOS-blue)]()
[![CI](https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy/actions/workflows/ci.yml/badge.svg)](https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/huayuehua15-netizen/Zcode-connect-workbuddy)](https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy/releases)

</div>

---

## Why this exists

Running WorkBuddy models inside ZCode hits three walls:

1. **Blind model picking** — ZCode renders bare model ids; you can't see which model costs ×0.08 and which costs ×0.69.
2. **Invisible balance** — remaining credits and expiring packages live outside your workflow.
3. **Painful setup** — installing the bridge, hand-editing provider config, breaking it, and never knowing what to uninstall.

This project fixes all three with one command:

```bash
npm install && node bin/cli.mjs install --panel-plugin
```

After installing, your model picker shows **the price on every row** (`hy4flash-free ×0`, `glm-5.3-flash ×0.08`, `glm-5.3 ×0.69`), the provider title shows your **live credit balance**, and an in-ZCode panel manages accounts.

> Full documentation (installation guide, architecture deep-dive, troubleshooting) is in the [Chinese README](README.md) — this file is a summary. The tool itself is bilingual-neutral; all commands below work as documented.

## ⚠️ Disclaimer — read first

- Depends on the community project [workbuddy-to-dsh](https://github.com/Ianzhyh/workbuddy-to-dsh) — an **unofficial** bridge over unpublished upstream protocols. Availability is **not guaranteed**; the upstream can change, rate-limit, or revoke sessions at any time.
- Usage may not comply with WorkBuddy's terms of service. All model calls consume **your own** account credits. Local machine, personal, own-accounts only. **No** multi-user pooling, public relays, resale, or proxying for others.
- Known real risk: heavy usage or changing device fingerprint mid-session can trigger upstream risk control (`12153`) revoking the whole login chain. Set identity-related env vars **before** first login.
- Not affiliated with WorkBuddy or ZCode. MIT, provided "as is", no warranty. Use at your own risk.

## Quick start

Prerequisites: Node ≥ 18, a WorkBuddy account, ZCode installed (add any custom provider once so the config file exists).

```bash
git clone https://github.com/huayuehua15-netizen/Zcode-connect-workbuddy
cd Zcode-connect-workbuddy
npm install                      # brings the upstream bridge (npm dependency, zero extra deps)
node bin/cli.mjs install --panel-plugin
```

The installer probes the bridge (auto-starts the bundled one), backs up your ZCode config, writes the provider **without** the `templateId` key (a ZCode schema trap that breaks the whole file), registers 4 MCP tools, sets up autostart, applies balance + multiplier labels, and registers the in-ZCode panel.

Then: open `http://127.0.0.1:8792` once and log in (desktop session is reused automatically, or device-code login in the browser). Open ZCode → refresh model settings → pick `deepseek-v4.1-flash ×0.11` and go.

## What gets installed & how to undo

| Step | Location | Undo |
|---|---|---|
| Custom provider (OpenAI Chat Completions) | `~/.zcode/v2/provider_config.json` | `uninstall` or restore backup |
| MCP tools (balance/usage/models/health) | `~/.zcode/cli/config.json` | `uninstall` |
| Autostart (bridge + shim + 30-min refresh) | Win: HKCU Run + schtasks; macOS: LaunchAgent | `uninstall` |
| In-ZCode panel plugin (optional) | ZCode local marketplace registry (3 files) | `uninstall` |

Verify with `node bin/cli.mjs doctor`. Uninstall with `node bin/cli.mjs uninstall` (stops services, removes precisely, keeps backups).

## How the multiplier labels work

ZCode's personal provider schema is strict — model entries have **no display-name field** (verified against the app bundle). So the adapter embeds the multiplier into the model id itself (`glm-5.3 ×0.69`); ZCode displays and sends it verbatim, and a loopback shim strips the label before proxying to the bridge, which requires exact catalog ids. `/v1/models` responses are decorated in reverse. Labels refresh from the live catalog every 30 minutes — they're a snapshot, actual billing follows your account.

## Security design

- All three local processes bind **127.0.0.1 only**; no LAN/public exposure.
- Panel API rejects cross-site browser requests (Origin / Referer / `Sec-Fetch-Site`).
- Tokens never appear in repo files, pages, logs, or responses — they live in bridge/ZCode storage and process memory only.
- Every config write: backup → read-modify-write → atomic rename, touching only this adapter's own entries.

## Troubleshooting (summary)

| Symptom | Fix |
|---|---|
| All custom providers vanish in ZCode | A hand-edited `provider_config.json` introduced an invalid key. Check `~/.zcode/v2/logs/<date>.log` for ZodError; restore from `~/.zcode/backup/` |
| Model calls return 404 | Row label isn't `id ×number` anymore — run `node bin/cli.mjs balance` |
| Shim 502 | Bridge isn't running — start it |
| 401 / `12153` | Upstream revoked the session. **Stop retrying logins** (deepens the flag), wait ≥1h, re-login in the official desktop app; the bridge follows automatically |
| Stale labels | Balance refreshes ~1 min after calls, multipliers every 30 min; run `balance` to force |

See the [Chinese README](README.md) for the full troubleshooting table and architecture deep-dive ([docs/architecture.md](docs/architecture.md)).

## Contributing

PRs welcome — read [CONTRIBUTING.md](CONTRIBUTING.md). The hard rules: loopback-only listeners, zero credential leakage, config writes only through `src/zcode-config.mjs`, tests for anything new.

## License

MIT — see [LICENSE](LICENSE). Not affiliated with WorkBuddy or ZCode. If this helps you, star the upstream [workbuddy-to-dsh](https://github.com/Ianzhyh/workbuddy-to-dsh) — the real work lives there.
