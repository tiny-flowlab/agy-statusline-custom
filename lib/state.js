const fs = require('fs');

function createDefaultState() {
  return {
    sessions: {},
    global_cumulative: {
      window_start_time: Date.now(),
      input_tokens: 0,
      output_tokens: 0,
      cache_tokens: 0
    }
  };
}

function createDefaultSessionState(initialQuota) {
  const quota = (typeof initialQuota === 'number' && isFinite(initialQuota)) ? initialQuota : undefined;
  const sessionState = {
    accumulated_cache_read_tokens: 0,
    last_step_timestamp: 0,
    cumulative_input: 0,
    cumulative_output: 0,
    cumulative_cache: 0,
    display_input: 0,
    display_output: 0,
    last_seen_total_input: 0,
    last_seen_total_output: 0,
    last_step_signature: '',
    quota_consumed_input: 0,
    quota_consumed_output: 0
  };

  if (quota !== undefined) {
    sessionState.starting_quota = quota;
    sessionState.last_server_quota = quota;
    sessionState.last_live_quota = quota;
  }

  return sessionState;
}

function ensureSessionStateShape(sessionState, initialQuota) {
  const mergedState = {
    ...createDefaultSessionState(initialQuota),
    ...(sessionState && typeof sessionState === 'object' ? sessionState : {})
  };

  if ((mergedState.starting_quota === undefined || isNaN(mergedState.starting_quota)) &&
      typeof initialQuota === 'number' && isFinite(initialQuota)) {
    mergedState.starting_quota = initialQuota;
  }

  return mergedState;
}

function loadStateFile(statePath) {
  let state = createDefaultState();

  try {
    if (fs.existsSync(statePath)) {
      const fileContent = fs.readFileSync(statePath, 'utf8');
      const parsedState = JSON.parse(fileContent);
      if (parsedState && typeof parsedState === 'object') {
        state = { ...state, ...parsedState };
      }
    }
  } catch (err) {
    if (process.env.DEBUG) process.stderr.write(`[status_line] Failed to read session state: ${err.message}\n`);
  }

  if (!state.sessions || typeof state.sessions !== 'object') {
    state.sessions = {};
  }
  if (!state.global_cumulative || typeof state.global_cumulative !== 'object') {
    state.global_cumulative = createDefaultState().global_cumulative;
  }

  return state;
}

function mergeStateForWrite(diskState, nextState) {
  const mergedState = {
    ...diskState,
    ...nextState,
    global_cumulative: {
      ...((diskState && diskState.global_cumulative) || {}),
      ...((nextState && nextState.global_cumulative) || {})
    },
    sessions: {
      ...((diskState && diskState.sessions) || {})
    }
  };

  if (Array.isArray(diskState && diskState.global_history) || Array.isArray(nextState && nextState.global_history)) {
    mergedState.global_history = Array.isArray(nextState && nextState.global_history)
      ? nextState.global_history
      : diskState.global_history;
  }

  for (const [sessionId, nextSession] of Object.entries((nextState && nextState.sessions) || {})) {
    const diskSession = mergedState.sessions[sessionId] || {};
    const mergedSession = { ...diskSession, ...nextSession };
    const diskFetchedAt = diskSession.quota_last_fetched || 0;
    const nextFetchedAt = nextSession.quota_last_fetched || 0;

    if (diskFetchedAt > nextFetchedAt) {
      if (diskSession.cached_quota !== undefined) mergedSession.cached_quota = diskSession.cached_quota;
      if (diskSession.cached_reset_time !== undefined) mergedSession.cached_reset_time = diskSession.cached_reset_time;
      if (diskSession.quota_last_fetched !== undefined) mergedSession.quota_last_fetched = diskSession.quota_last_fetched;
      if (diskSession.last_server_quota !== undefined) mergedSession.last_server_quota = diskSession.last_server_quota;
    }

    mergedState.sessions[sessionId] = mergedSession;
  }

  return mergedState;
}

function writeStateFile(statePath, nextState) {
  const diskState = loadStateFile(statePath);
  const mergedState = mergeStateForWrite(diskState, nextState);
  const tempPath = `${statePath}.${process.pid}.tmp`;

  try {
    fs.writeFileSync(tempPath, JSON.stringify(mergedState, null, 2), 'utf8');
    fs.renameSync(tempPath, statePath);
  } finally {
    if (fs.existsSync(tempPath)) {
      try {
        fs.unlinkSync(tempPath);
      } catch (err) {}
    }
  }
}

module.exports = {
  createDefaultState,
  createDefaultSessionState,
  ensureSessionStateShape,
  loadStateFile,
  mergeStateForWrite,
  writeStateFile
};
