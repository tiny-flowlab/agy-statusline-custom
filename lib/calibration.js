const fs = require('fs');

const { resolveHistoryPath } = require('./quota');

function applyHistoryCalibration({
  currentTime,
  sessionState,
  state,
  serverQuotaPercent,
  realQuota
}) {
  let nextServerQuotaPercent = serverQuotaPercent;
  let nextRealQuota = realQuota;
  let stateNeedsSave = false;

  try {
    const historyPath = resolveHistoryPath();
    if (!fs.existsSync(historyPath)) {
      return { serverQuotaPercent: nextServerQuotaPercent, realQuota: nextRealQuota, stateNeedsSave };
    }

    const rawHistory = fs.readFileSync(historyPath, 'utf8').trim();
    if (!rawHistory) {
      return { serverQuotaPercent: nextServerQuotaPercent, realQuota: nextRealQuota, stateNeedsSave };
    }

    const lines = rawHistory.split('\n');
    const lastLineJson = JSON.parse(lines[lines.length - 1]);
    const lastMsg = lastLineJson.display || '';
    const lastMsgTime = lastLineJson.timestamp || 0;

    if (!lastMsgTime || (sessionState.last_sync_timestamp && sessionState.last_sync_timestamp >= lastMsgTime)) {
      return { serverQuotaPercent: nextServerQuotaPercent, realQuota: nextRealQuota, stateNeedsSave };
    }

    const cmdMatch = lastMsg.match(/^\s*\/(?:sync|calibrate|quota)\s+(\d+(?:\.\d+)?)\s+(\d+)\s*(?:시간|hours?|hrs?|h)\s+(\d+)\s*(?:분|minutes?|mins?|m)\s*$/i) ||
      lastMsg.match(/^\s*\/(?:sync|calibrate|quota)\s+(\d+(?:\.\d+)?)\s+(\d+)\s*(?:시간|hours?|hrs?|h)\s*$/i) ||
      lastMsg.match(/^\s*\/(?:sync|calibrate|quota)\s+(\d+(?:\.\d+)?)\s+(\d+)\s*(?:분|minutes?|mins?|m)\s*$/i);

    if (!cmdMatch) {
      return { serverQuotaPercent: nextServerQuotaPercent, realQuota: nextRealQuota, stateNeedsSave };
    }

    const commandTargetPercent = parseFloat(cmdMatch[1]);
    const hours = parseInt(cmdMatch[2] || '0', 10);
    const minutes = parseInt(cmdMatch[3] || '0', 10);

    sessionState.starting_quota = commandTargetPercent;
    sessionState.cached_quota = commandTargetPercent;
    sessionState.cached_reset_time = '';
    state.last_known_quota = commandTargetPercent;
    state.last_known_reset_time = '';
    nextServerQuotaPercent = commandTargetPercent;
    nextRealQuota = {
      remainingFraction: commandTargetPercent / 100,
      resetTime: ''
    };
    sessionState.quota_consumed_input = 0;
    sessionState.quota_consumed_output = 0;
    sessionState.last_server_quota = commandTargetPercent;
    sessionState.last_live_quota = commandTargetPercent;

    const remainingMinutes = (hours * 60) + minutes;
    const remainingMs = remainingMinutes * 60 * 1000;
    const targetOldestLogTime = currentTime + remainingMs - (5 * 60 * 60 * 1000);
    const safetyLimitDenominator = 10000000;
    const consumedPercent = 100 - commandTargetPercent;
    const dummyTokens = Math.max(0, Math.floor((consumedPercent / 100) * safetyLimitDenominator));

    state.global_history = [
      {
        timestamp: targetOldestLogTime,
        input: dummyTokens,
        output: 0,
        cache: 0
      }
    ];

    sessionState.last_sync_timestamp = lastMsgTime;
    stateNeedsSave = true;
  } catch (err) {
    if (process.env.DEBUG) process.stderr.write(`[status_line] Calibration error: ${err.message}\n`);
  }

  return {
    serverQuotaPercent: nextServerQuotaPercent,
    realQuota: nextRealQuota,
    stateNeedsSave
  };
}

module.exports = {
  applyHistoryCalibration
};
