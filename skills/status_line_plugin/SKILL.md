---
name: status_line_plugin
description: Slim 2-line terminal status bar for Antigravity CLI v1.5.20 showing agent state, cycle mode, billing plan, model, 5h/weekly remaining quotas and reset timers, transcript-verified token & cache hit rate metrics, and current context utilization.
---

# Status Line Plugin Skill

This skill configures the Antigravity CLI terminal status bar renderer powered by `status_line.js`.

## Layout Overview

The status bar renders as 2 lines, each split-justified (left and right aligned to terminal margins):

### Line 1 — Agent State, Mode, Plan, Model & Quotas
```
{emoji} {AgentState} [{CycleMode}] [{BillingPlan}] {Sandbox} | 🤖 {ModelName}   ● Remain: {5h}%({5hRst}) / {w}%({wRst})
```

### Line 2 — Token Usage, Cache Hit Rate, Context & Version
```
📥 In:{uncached} | ⚡ In(cache):{cache} (Hit {hit}%) | 📤 Out:{output}          🧠 Context: {used}/{total} ({pct}%) ⚠️ >200k! | v{cliVersion}
```

## Field Reference

| Field | Description |
|---|---|
| `{emoji} {AgentState}` | Agent state (`⚡ Working`, `🔧 Tool`, `🧠 Thinking`, `💤 Idle`, etc.) |
| `[{CycleMode}]` | Active execution mode from `cycle_mode` (`Auto`, `Plan`, `Accept-Edits`, `Default`) |
| `[{BillingPlan}]` | Billing plan tier (e.g. `Google AI Pro`), always shown |
| `{Sandbox}` | Execution environment (`🔓 Native` or `🛡️ Sandbox`) |
| `🤖 {ModelName}` | Active model display name (e.g. `Orchestrator (Neon)`) |
| `● Remain: {5h}% / {w}%` | Ground-truth 5h and weekly remaining percentages with independent warning colors and dual reset timers |
| `📥 In` | Session cumulative uncached input tokens (`transcript.jsonl`) |
| `⚡ In(cache) (Hit %)` | Session cumulative cache-read input tokens and cache hit rate `cacheRead / (inUncached + cacheRead) * 100` |
| `📤 Out` | Session cumulative output tokens (`transcript.jsonl`) |
| `🧠 Context` | Current prompt context occupancy: used tokens / window size (`%`) + `⚠️ >200k!` alert |
| `v{cliVersion}` | Antigravity CLI version shown at bottom-right |

## Color Behavior

| Element | Color Logic |
|---|---|
| Model name | Bold purple/violet (theme-specific) |
| Remaining quota (5h / weekly) | Green (`>=50%`), Amber (`<50%`), Crimson (`<20%`) independently per bucket |
| Cache hit rate | Green (`>=70%`), Amber (`>=30%`), Crimson (`<30%`) |
| Context utilization | Green (`<50%`), Amber (`>=50%`), Crimson (`>=80%`) |

## Themes

Set via `AGY_STATUS_THEME` environment variable:

| Value | Description |
|---|---|
| `aurora` (default) | Purple / Cyan / Emerald — DeepMind palette |
| `cyberpunk` | Hot-Pink / Neon Cyan / Laser Yellow |
| `classic` | Purple / Cyan / Green |
| `minimal` | White / Gray monochrome |

```bash
AGY_STATUS_THEME=cyberpunk node status_line.js
```

## NO_COLOR & Debug

```bash
NO_COLOR=1 node status_line.js        # Disable all ANSI colors
DEBUG=1 node status_line.js           # Print parse errors to stderr
```

## Slash Commands

- `/status` — Manually trigger a detailed resource usage report (token counts, context state, subagent status) as a formatted markdown table in chat.

## Installation & Diagnostics

```bash
# 1. Clone repository
git clone https://github.com/tiny-flowlab/agy-statusline-custom.git
cd agy-status-line

# 2. Run installer
node install.js

# 3. Run self-diagnostics
node doctor.js
```

The installer auto-detects `~/.gemini/antigravity-cli/settings.json` or `~/.gemini/antigravity/settings.json`, creates a backup, and registers the status line command. Use `doctor.js` to ensure the installation succeeded.
