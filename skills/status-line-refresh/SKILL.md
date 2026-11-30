---
name: status-line-refresh
description: Utility skill to force-refresh and synchronize the Antigravity CLI status bar quota and resource cache.
---

# Status Line Refresh Skill

This skill allows you to force-refresh and synchronize the status bar cache and real-time quota data immediately.

## Why Refresh?

The status bar caches server quota information and reset countdowns to maintain high performance and prevent freezing. By default:
- Quota information is cached in `session_state.json`.
- The cache expires and refreshes automatically in the background every 30 seconds.

If you have performed major operations or want to see the absolutely latest ground-truth server quota instantly, you can use this skill to clear the cache and force an immediate synchronisation.

## How to Use

You can run the refresh script from this skill folder:

```bash
node /home/tiny/my_work/_tools/agy_status_line_plugin/skills/status-line-refresh/scripts/refresh.js
```

This script will:
1. Clear the cached quota and reset timestamps in `session_state.json` for all sessions.
2. Trigger an immediate foreground/background sync with the Language Server to fetch the latest ground-truth data.
3. Force the status line to render the updated metrics on its next display tick.
