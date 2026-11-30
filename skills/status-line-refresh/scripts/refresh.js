const fs = require('fs');
const path = require('path');
const { execSync, spawn } = require('child_process');

console.log('🔄 Force-refreshing Antigravity CLI status bar quota cache...');

const pluginDir = path.resolve(__dirname, '../../..');
const statePath = path.join(pluginDir, 'session_state.json');
const statusLineScript = path.join(pluginDir, 'status_line.js');

if (!fs.existsSync(statePath)) {
  console.log('ℹ️ No session_state.json found. Creating pristine state...');
  try {
    fs.writeFileSync(statePath, JSON.stringify({ sessions: {} }, null, 2), 'utf8');
  } catch (err) {
    console.error('❌ Failed to create session_state.json:', err.message);
    process.exit(1);
  }
}

try {
  const stateContent = fs.readFileSync(statePath, 'utf8');
  const state = JSON.parse(stateContent) || { sessions: {} };

  if (!state.sessions) {
    state.sessions = {};
  }

  const sessionIds = Object.keys(state.sessions);
  console.log(`🧹 Invalidation started. Found ${sessionIds.length} active session(s).`);

  // Reset cached quota info to trigger fresh fetch on next tick
  for (const sId of sessionIds) {
    const s = state.sessions[sId];
    delete s.cached_quota;
    delete s.cached_reset_time;
    s.quota_last_fetched = 0; // force stale status
  }

  // Clear global fallback cache
  delete state.last_known_quota;
  delete state.last_known_reset_time;

  fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf8');
  console.log('✓ Cache cleared successfully.');

  // Trigger an immediate background fetch for each session to pre-populate the fresh data
  console.log('📡 Triggering background server quota sync...');
  const projectId = process.env.ANTIGRAVITY_PROJECT_ID || 'shaped-array-sg251';
  
  for (const sId of sessionIds) {
    try {
      const child = spawn(process.execPath, [
        statusLineScript,
        '--fetch-quota',
        'Gemini',
        projectId,
        sId
      ], {
        detached: true,
        stdio: 'ignore',
        env: { ...process.env },
        cwd: pluginDir
      });
      child.unref();
      console.log(`  → Spawned background quota fetcher for session: ${sId}`);
    } catch (spawnErr) {
      console.error(`  ⚠️ Failed to spawn fetcher for ${sId}:`, spawnErr.message);
    }
  }

  console.log('\n✨ Status bar cache refreshed! Updates will be visible on the next command execution or chat message.');
} catch (e) {
  console.error('❌ Invalidation failed:', e.message);
  process.exit(1);
}
