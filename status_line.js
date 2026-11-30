const fs = require('fs');
const path = require('path');
const { collectActivityStats } = require('./lib/activity');
const { applyHistoryCalibration } = require('./lib/calibration');
const { fetchRealQuota, runQuotaFetcher } = require('./lib/quota');
const { ansi } = require('./lib/render_utils');
const { buildStatusLines } = require('./lib/render_status');
const {
  createDefaultState,
  createDefaultSessionState,
  ensureSessionStateShape,
  loadStateFile,
  writeStateFile
} = require('./lib/state');
const { STATE_EMOJI, THEMES } = require('./lib/themes');

const statePath = path.join(__dirname, 'session_state.json');

// Handle direct execution helper commands
if (process.argv.includes('--version') || process.argv.includes('-v')) {
  console.log("agy-status-line v0.7.0");
  process.exit(0);
}
if (process.argv.includes('--help') || process.argv.includes('-h') || process.argv.includes('help')) {
  console.log("agy-status-line - Slim 2-line terminal status bar plugin for Antigravity CLI");
  console.log("Powered by Tiny (https://tiny-flowlab.com)");
  process.exit(0);
}

function formatCountdown(seconds, compact = false) {
  if (typeof seconds !== 'number' || !isFinite(seconds) || seconds < 0) return null;
  if (seconds >= 86400) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    return compact ? `${days}d${hours}h` : `${days}d ${hours}h`;
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return compact ? `${hours}h${minutes}m` : `${hours}h ${minutes}m`;
}

function isUnusedEpochReset(resetTime, resetSec) {
  return (resetSec === 0 || resetSec === null) && typeof resetTime === 'string' && resetTime.startsWith('1970-');
}

if (process.argv.includes('--fetch-quota')) {
  (async () => {
    await runQuotaFetcher({ argv: process.argv, statePath });
    process.exit(0);
  })();
  return;
}

// ── Main ───────────────────────────────────────────────────────────────────

let inputData = '';
process.stdin.setEncoding('utf8');

process.stdin.on('data', chunk => {
  inputData += chunk;
});

process.stdin.on('end', async () => {
  let stateNeedsSave = false;
  try {
    fs.writeFile(path.join(__dirname, 'stdin.log'), inputData, 'utf8', () => {});
  } catch (err) {}

  // ── 1. Parse JSON input ──────────────────────────────────────────────────
  let data = {};
  try {
    if (inputData.trim()) {
      const parsed = JSON.parse(inputData);
      // FIX #2: guard against JSON.parse("null") returning null (not an object)
      data = (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    }
  } catch (e) {
    // Fail-safe: keep data = {}
    if (process.env.DEBUG) process.stderr.write(`[status_line] JSON parse error: ${e.message}\n`);
  }

  const activeModelId = (data.model && data.model.id) || '';
  let modelName = 'Gemini';
  if (data.model && data.model.display_name) {
    modelName = data.model.display_name;
  } else if (data.model && data.model.id) {
    modelName = data.model.id;
  }

  let realQuota = null;
  let serverQuotaPercent = null;

  const themeName = (process.env.AGY_STATUS_THEME || 'aurora').toLowerCase();
  const theme = Object.prototype.hasOwnProperty.call(THEMES, themeName) ? THEMES[themeName] : THEMES.aurora;
  const reset = ansi('\x1b[0m');
  const t = {}; // convenience wrapper applying ansi() gate to each theme color
  for (const [k, v] of Object.entries(theme)) t[k] = ansi(v);

  // ── 2. Model name ────────────────────────────────────────────────────────
  // modelName and activeModelId parsed above for fetchRealQuota

  // ── 3. Agent state, cycle mode & Transcript telemetry ───────────────────
  const rawState = (typeof data.agent_state === 'string' ? data.agent_state : 'idle').toLowerCase();
  const stateEmoji = STATE_EMOJI[rawState] || '🤖';
  const stateLabel = rawState === 'tool_use'
    ? 'Tool'
    : rawState.charAt(0).toUpperCase() + rawState.slice(1).replace(/_/g, ' ');
  const cycleMode = (typeof data.cycle_mode === 'string' ? data.cycle_mode.trim().toLowerCase() : '');
  const activity = collectActivityStats(data);

  // ── 4. Token consumption ─────────────────────────────────────────────────
  let totalInput = 0;
  let totalOutput = 0;
  let currentInput = 0;
  let currentOutput = 0;
  let cacheHit = 0;
  let cacheCreation = 0;
  let totalWindow = 1048576;
  let remainingPercent = 100;
  let realContextUsed = 0;
  let realContextUsedPercent = 0;
  let isCheckingQuota = true;

  if (data.context_window) {
    totalInput  = data.context_window.total_input_tokens  || 0;
    totalOutput = data.context_window.total_output_tokens || 0;
    totalWindow = data.context_window.context_window_size || totalWindow;

    if (data.context_window.current_usage) {
      currentInput  = data.context_window.current_usage.input_tokens || 0;
      currentOutput = data.context_window.current_usage.output_tokens || 0;
      cacheHit      = data.context_window.current_usage.cache_read_input_tokens || 0;
      cacheCreation = data.context_window.current_usage.cache_creation_input_tokens || 0;
    }

    // Prioritize the platform-provided Google API Quota percentages
    let hasPlatformPercentage = false;
    if (typeof data.context_window.remaining_percentage === 'number' && isFinite(data.context_window.remaining_percentage)) {
      remainingPercent = data.context_window.remaining_percentage;
      hasPlatformPercentage = true;
    } else if (typeof data.context_window.used_percentage === 'number' && isFinite(data.context_window.used_percentage)) {
      remainingPercent = 100 - data.context_window.used_percentage;
      hasPlatformPercentage = true;
    }

    // Fallback only if platform values are completely missing
    if (!hasPlatformPercentage) {
      const safeWindow = totalWindow > 0 ? totalWindow : 1048576;
      const activeWindowTokens = currentInput + currentOutput + cacheHit + cacheCreation;
      const usedPercent = (activeWindowTokens / safeWindow) * 100;
      remainingPercent = 100 - usedPercent;
    }

    // Clamp remainingPercent so formatting never sees NaN or Infinity
    if (!isFinite(remainingPercent)) remainingPercent = 100;
    remainingPercent = Math.max(0, Math.min(100, remainingPercent));
  }

  // Load session state to accumulate usage
  let globalCumInput = 0;
  let globalCumOutput = 0;
  let globalCumCache = 0;
  let stepInputDelta = currentInput;
  let stepOutputDelta = currentOutput;

  // Fallbacks for session cumulative metrics (used if sessionId is not present)
  let sessionCumInput = totalInput;
  let sessionCumOutput = totalOutput;
  let sessionCumCache = cacheHit;
  let cachedWeekly = null;
  let cachedWeeklyR = '';
  let state = createDefaultState();

  const currentTime = Date.now();
  const quotaPayload = data.quota || data.rate_limits || null;
  let hasRealtimeQuota = false;
  let realtimeQ = null;
  let realtimeR = null;
  let realtimeResetSec = null;
  let realtimeWeekly = null;
  let realtimeWeeklyR = '';
  let realtimeWeeklyResetSec = null;

  if (quotaPayload && typeof quotaPayload === 'object') {
    const modelIdentifier = `${activeModelId} ${modelName}`;
    const is3p = /(claude|sonnet|opus|haiku|gpt|deepseek|\bo1\b|\bo3\b|\bo4\b)/i.test(modelIdentifier);
    const primaryKey = is3p ? '3p-5h' : 'gemini-5h';
    const secondaryKey = is3p ? 'gemini-5h' : '3p-5h';

    let quotaObj = quotaPayload[primaryKey] || quotaPayload[secondaryKey];
    if (!quotaObj) {
      const key5h = Object.keys(quotaPayload).find(k => k.endsWith('-5h'));
      if (key5h) quotaObj = quotaPayload[key5h];
    }
    if (quotaObj && typeof quotaObj.remaining_fraction === 'number' && isFinite(quotaObj.remaining_fraction)) {
      realtimeQ = quotaObj.remaining_fraction * 100;
      realtimeR = quotaObj.reset_time || '';
      if (typeof quotaObj.reset_in_seconds === 'number' && isFinite(quotaObj.reset_in_seconds) && quotaObj.reset_in_seconds >= 0) {
        realtimeResetSec = quotaObj.reset_in_seconds;
      }
      hasRealtimeQuota = true;
    }

    const weeklyKey = is3p ? '3p-weekly' : 'gemini-weekly';
    let weeklyObj = quotaPayload[weeklyKey] || quotaPayload[is3p ? 'gemini-weekly' : '3p-weekly'];
    if (!weeklyObj) {
      const keyWeekly = Object.keys(quotaPayload).find(k => k.endsWith('-weekly'));
      if (keyWeekly) weeklyObj = quotaPayload[keyWeekly];
    }
    if (weeklyObj && typeof weeklyObj.remaining_fraction === 'number' && isFinite(weeklyObj.remaining_fraction)) {
      realtimeWeekly = weeklyObj.remaining_fraction * 100;
      realtimeWeeklyR = weeklyObj.reset_time || '';
      if (typeof weeklyObj.reset_in_seconds === 'number' && isFinite(weeklyObj.reset_in_seconds) && weeklyObj.reset_in_seconds >= 0) {
        realtimeWeeklyResetSec = weeklyObj.reset_in_seconds;
      }
    }
  }

  const sessionId = data.session_id || data.conversation_id || '';
  if (sessionId) {
    state = loadStateFile(statePath);

    // ── 5-Hour Sliding Window & New Session Reset ───────────────────────────
    const fiveHoursAgo = currentTime - (5 * 60 * 60 * 1000); // 5 hours in milliseconds

    if (!state.sessions) {
      state.sessions = {};
    }

    // 1. If this is a brand new session, initialize its session metrics
    const persistedSession = state.sessions[sessionId];
    const sessionQuotaBaseline =
      (persistedSession && typeof persistedSession.cached_quota === 'number' && isFinite(persistedSession.cached_quota))
        ? persistedSession.cached_quota
        : (typeof state.last_known_quota === 'number' && isFinite(state.last_known_quota))
          ? state.last_known_quota
          : (serverQuotaPercent !== null ? serverQuotaPercent : remainingPercent);

    if (!state.sessions[sessionId]) {
      if (process.env.DEBUG) {
        process.stderr.write(`[status_line] New session detected: ${sessionId}. Initializing session-level cumulative metrics.\n`);
      }
      state.sessions[sessionId] = createDefaultSessionState(sessionQuotaBaseline);
      stateNeedsSave = true;
    }

    const sessionState = ensureSessionStateShape(
      state.sessions[sessionId],
      sessionQuotaBaseline
    );
    state.sessions[sessionId] = sessionState;

    if (hasRealtimeQuota) {
      sessionState.cached_quota = realtimeQ;
      sessionState.cached_reset_time = realtimeR;
      sessionState.quota_last_fetched = currentTime;
      sessionState.last_server_quota = realtimeQ;
      state.last_known_quota = realtimeQ;
      state.last_known_reset_time = realtimeR;
      if (realtimeWeekly !== null) {
        sessionState.cached_weekly_quota = realtimeWeekly;
        state.last_known_weekly_quota = realtimeWeekly;
      }
      if (realtimeWeeklyR) {
        sessionState.cached_weekly_reset_time = realtimeWeeklyR;
        state.last_known_weekly_reset_time = realtimeWeeklyR;
      }
      stateNeedsSave = true;
    }

    // Load cached quota if exists, otherwise fallback to global last known quota
    let cachedQ = hasRealtimeQuota
      ? realtimeQ
      : (sessionState.cached_quota !== undefined ? sessionState.cached_quota : state.last_known_quota);
    let cachedR = hasRealtimeQuota
      ? realtimeR
      : (sessionState.cached_reset_time !== undefined ? sessionState.cached_reset_time : state.last_known_reset_time);
    cachedWeekly = realtimeWeekly !== null
      ? realtimeWeekly
      : (sessionState.cached_weekly_quota !== undefined ? sessionState.cached_weekly_quota : state.last_known_weekly_quota);
    if (cachedWeekly === undefined) cachedWeekly = null;
    cachedWeeklyR = realtimeWeeklyR
      ? realtimeWeeklyR
      : (sessionState.cached_weekly_reset_time !== undefined ? sessionState.cached_weekly_reset_time : (state.last_known_weekly_reset_time || ''));

    // First-time load safeguard: perform synchronous fetch if absolutely no cache exists to prevent Checking... freeze
    if (cachedQ === undefined && !hasRealtimeQuota) {
      if (process.env.DEBUG) process.stderr.write(`[status_line] No cached quota found. Performing synchronous first-time fetch...\n`);
      try {
        const q = await fetchRealQuota(modelName || activeModelId || 'Gemini', process.env.ANTIGRAVITY_PROJECT_ID || 'shaped-array-sg251');
        if (q) {
          cachedQ = q.remainingFraction * 100;
          cachedR = q.resetTime;
          sessionState.cached_quota = cachedQ;
          sessionState.cached_reset_time = cachedR;
          sessionState.quota_last_fetched = Date.now();
          sessionState.last_server_quota = cachedQ;
          state.last_known_quota = cachedQ;
          state.last_known_reset_time = cachedR;
          stateNeedsSave = true;
        }
      } catch (err) {
        if (process.env.DEBUG) process.stderr.write(`[status_line] First-time sync fetch failed: ${err.message}\n`);
      }
    }

    if (cachedQ !== undefined) {
      serverQuotaPercent = cachedQ;
      realQuota = {
        remainingFraction: cachedQ / 100,
        resetTime: cachedR || ''
      };
    }

    // Trigger background async quota fetch if never fetched or cache stale (older than 30s) AND we do not have realtime quota
    const lastFetched = sessionState.quota_last_fetched || 0;
    if (!hasRealtimeQuota && (!lastFetched || (currentTime - lastFetched > 30000))) {
      try {
        const { spawn } = require('child_process');
        const child = spawn(process.execPath, [
          path.join(__dirname, 'status_line.js'),
          '--fetch-quota',
          modelName || activeModelId || 'Gemini',
          process.env.ANTIGRAVITY_PROJECT_ID || 'shaped-array-sg251',
          sessionId
        ], {
          detached: true,
          stdio: 'ignore',
          env: { ...process.env },
          cwd: __dirname
        });
        sessionState.quota_last_fetched = currentTime;
        stateNeedsSave = true;
        child.unref();
      } catch (err) {
        if (process.env.DEBUG) process.stderr.write(`[status_line] Failed to spawn background quota fetcher: ${err.message}\n`);
      }
    }

    if (sessionState.starting_quota === undefined || isNaN(sessionState.starting_quota) || (serverQuotaPercent !== null && sessionState.starting_quota === 100)) {
      sessionState.starting_quota = serverQuotaPercent !== null ? serverQuotaPercent : (state.last_known_quota !== undefined ? state.last_known_quota : remainingPercent);
    }

    // Ensure session-level cumulative tracking fields are initialized to 0
    if (sessionState.cumulative_input === undefined) sessionState.cumulative_input = 0;
    if (sessionState.cumulative_output === undefined) sessionState.cumulative_output = 0;
    if (sessionState.cumulative_cache === undefined) sessionState.cumulative_cache = 0;

    const calibration = applyHistoryCalibration({
      currentTime,
      sessionState,
      state,
      serverQuotaPercent,
      realQuota
    });
    serverQuotaPercent = calibration.serverQuotaPercent;
    realQuota = calibration.realQuota;
    stateNeedsSave = stateNeedsSave || calibration.stateNeedsSave;

    // ── Self-Healing / Realignment of legacy corrupted state ─────────────────
    const combinedInputAndCache = (sessionState.cumulative_input || 0) + (sessionState.cumulative_cache || 0);
    if ((sessionState.cumulative_output || 0) > combinedInputAndCache || 
        (sessionState.cumulative_output > 10000 && sessionState.cumulative_input === 0)) {
      if (process.env.DEBUG) {
        process.stderr.write(`[status_line] Legacy corrupted session state detected for ${sessionId}. Aligning to pristine 0.\n`);
      }
      sessionState.cumulative_input = 0;
      sessionState.cumulative_output = 0;
      sessionState.cumulative_cache = 0;
      sessionState.accumulated_cache_read_tokens = 0;
      sessionState.display_input = 0;
      sessionState.display_output = 0;
    }

    const lastSeenTotalInput = Number.isFinite(sessionState.last_seen_total_input)
      ? sessionState.last_seen_total_input
      : 0;
    const lastSeenTotalOutput = Number.isFinite(sessionState.last_seen_total_output)
      ? sessionState.last_seen_total_output
      : 0;
    const totalsMovedBackward = totalInput < lastSeenTotalInput || totalOutput < lastSeenTotalOutput;
    stepInputDelta = totalsMovedBackward
      ? currentInput
      : Math.max(0, totalInput - lastSeenTotalInput);
    stepOutputDelta = totalsMovedBackward
      ? currentOutput
      : Math.max(0, totalOutput - lastSeenTotalOutput);

    // Input/output deltas come from monotonic total counters; cache still uses
    // the per-render value until the host provides a stable monotonic cache total.
    const stepSignature = `${totalInput}-${totalOutput}-${cacheHit}`;
    if (sessionState.last_step_signature !== stepSignature) {
      if (!state.global_history) {
        state.global_history = [];
      }

      // 1. Record step-level raw deltas directly to global history array
      state.global_history.push({
        timestamp: currentTime,
        input: stepInputDelta,
        output: stepOutputDelta,
        cache: cacheHit
      });

      // 2. Pure session-level self-aggregation based on raw deltas
      sessionState.cumulative_input = (sessionState.cumulative_input || 0) + stepInputDelta;
      sessionState.cumulative_output = (sessionState.cumulative_output || 0) + stepOutputDelta;
      sessionState.cumulative_cache = (sessionState.cumulative_cache || 0) + cacheHit;

      // Keep backup helper keys and backwards compatibility fully synchronized
      sessionState.accumulated_cache_read_tokens = sessionState.cumulative_cache;
      sessionState.display_input = sessionState.cumulative_input;
      sessionState.display_output = sessionState.cumulative_output;
      sessionState.last_seen_total_input = totalInput;
      sessionState.last_seen_total_output = totalOutput;
      sessionState.last_step_signature = stepSignature;

      // Mark for deferred save
      stateNeedsSave = true;
    }

    sessionCumInput = sessionState.cumulative_input || 0;
    sessionCumOutput = sessionState.cumulative_output || 0;
    sessionCumCache = sessionState.cumulative_cache || 0;

    // 3. Filter history to keep only records within the 5-hour rolling window
    if (!state.global_history) {
      state.global_history = [];
    }
    state.global_history = state.global_history.filter(log => log.timestamp >= fiveHoursAgo);

    // 4. Dynamically compute global sums based on the active 5-hour window
    globalCumInput = 0;
    globalCumOutput = 0;
    globalCumCache = 0;

    for (const log of state.global_history) {
      globalCumInput += log.input;
      globalCumOutput += log.output;
      globalCumCache += log.cache;
    }

    // Update global_cumulative object for structure integrity
    state.global_cumulative = {
      input_tokens: globalCumInput,
      output_tokens: globalCumOutput,
      cache_tokens: globalCumCache
    };

    // Save state again after history filter (deferred)
    stateNeedsSave = true;
  } else {
    if (hasRealtimeQuota) {
      serverQuotaPercent = realtimeQ;
      realQuota = {
        remainingFraction: realtimeQ / 100,
        resetTime: realtimeR || ''
      };
      cachedWeekly = realtimeWeekly;
      cachedWeeklyR = realtimeWeeklyR || '';
    }
    globalCumInput = totalInput;
    globalCumOutput = totalOutput;
    globalCumCache = cacheHit;
  }

  // Ground-truth Remaining % directly from server quota
  const remaining5hPercent = (serverQuotaPercent !== null && isFinite(serverQuotaPercent))
    ? Math.max(0, Math.min(100, serverQuotaPercent))
    : null;
  const remainingWeeklyPercent = (cachedWeekly !== null && cachedWeekly !== undefined && isFinite(cachedWeekly))
    ? Math.max(0, Math.min(100, cachedWeekly))
    : null;
  isCheckingQuota = (remaining5hPercent === null);

  // Reset countdowns (5h and weekly): reset_in_seconds -> reset_time -> global_history oldest + 5h
  let reset5hSec = null;
  if (!isUnusedEpochReset(realtimeR, realtimeResetSec) && realtimeResetSec !== null) {
    reset5hSec = realtimeResetSec;
  } else if (realQuota !== null && realQuota.resetTime && !isUnusedEpochReset(realQuota.resetTime, null)) {
    const resetMs = new Date(realQuota.resetTime).getTime();
    if (isFinite(resetMs)) {
      reset5hSec = Math.max(0, Math.floor((resetMs - currentTime) / 1000));
    }
  } else if (state.global_history && state.global_history.length > 0) {
    const oldestLogTime = state.global_history[0].timestamp;
    reset5hSec = Math.max(0, Math.floor(((oldestLogTime + (5 * 60 * 60 * 1000)) - currentTime) / 1000));
  }

  let resetWeeklySec = null;
  if (!isUnusedEpochReset(realtimeWeeklyR, realtimeWeeklyResetSec) && realtimeWeeklyResetSec !== null) {
    resetWeeklySec = realtimeWeeklyResetSec;
  } else if (cachedWeeklyR && !isUnusedEpochReset(cachedWeeklyR, null)) {
    const resetMs = new Date(cachedWeeklyR).getTime();
    if (isFinite(resetMs)) {
      resetWeeklySec = Math.max(0, Math.floor((resetMs - currentTime) / 1000));
    }
  }

  const reset5hStr = reset5hSec !== null ? formatCountdown(reset5hSec, false) : null;
  const reset5hCompact = reset5hSec !== null ? formatCountdown(reset5hSec, true) : null;
  const resetWeeklyStr = resetWeeklySec !== null ? formatCountdown(resetWeeklySec, false) : null;
  const resetWeeklyCompact = resetWeeklySec !== null ? formatCountdown(resetWeeklySec, true) : null;

  // Authoritative Token & Cache Hit Rate metrics from transcript.jsonl (with stdin fallback)
  const tStats = (activity && activity.tokenStats && activity.tokenStats.modelSteps > 0)
    ? activity.tokenStats
    : null;
  const sessionInUncached = tStats ? tStats.uncachedInput : sessionCumInput;
  const sessionInCache = tStats ? tStats.cacheRead : sessionCumCache;
  const sessionOut = tStats ? tStats.output : sessionCumOutput;
  const totalPromptInput = sessionInUncached + sessionInCache;
  const cacheHitRate = totalPromptInput > 0 ? (sessionInCache / totalPromptInput) * 100 : null;

  // Accurate Context Window Usage from latest prompt step or platform context_window
  const safeWindow = totalWindow > 0 ? totalWindow : 1048576;
  if (tStats && tStats.lastContextTokens > 0) {
    realContextUsed = tStats.lastContextTokens;
    realContextUsedPercent = Math.max(0, Math.min(100, (realContextUsed / safeWindow) * 100));
  } else if (data.context_window && typeof data.context_window.used_percentage === 'number' && isFinite(data.context_window.used_percentage)) {
    realContextUsedPercent = Math.max(0, Math.min(100, data.context_window.used_percentage));
    realContextUsed = Math.round((realContextUsedPercent / 100) * safeWindow);
  } else if (data.context_window && typeof data.context_window.remaining_percentage === 'number' && isFinite(data.context_window.remaining_percentage)) {
    realContextUsedPercent = Math.max(0, Math.min(100, 100 - data.context_window.remaining_percentage));
    realContextUsed = Math.round((realContextUsedPercent / 100) * safeWindow);
  } else {
    realContextUsed = currentInput + cacheHit + cacheCreation;
    realContextUsedPercent = Math.max(0, Math.min(100, (realContextUsed / safeWindow) * 100));
  }

  const { line1, line2 } = buildStatusLines({
    data,
    modelName,
    stateEmoji,
    stateLabel,
    cycleMode,
    metrics: {
      cacheHit,
      cacheHitRate,
      currentInput: stepInputDelta,
      currentOutput: stepOutputDelta,
      globalCumCache,
      globalCumInput,
      globalCumOutput,
      realContextUsed,
      realContextUsedPercent,
      sessionCumCache,
      sessionCumInput,
      sessionCumOutput,
      sessionInCache,
      sessionInUncached,
      sessionOut,
      totalWindow: safeWindow
    },
    quota: {
      remaining5hPercent,
      remainingWeeklyPercent,
      hasRealQuota: hasRealtimeQuota || realQuota !== null,
      isCheckingQuota,
      reset5hStr,
      reset5hCompact,
      resetWeeklyStr,
      resetWeeklyCompact
    },
    themeName,
    themeTokens: t,
    reset
  });

  if (sessionId && stateNeedsSave) {
    try {
      writeStateFile(statePath, state);
    } catch (err) {}
  }

  process.stdout.write(line1 + '\n' + line2 + '\n');
});
