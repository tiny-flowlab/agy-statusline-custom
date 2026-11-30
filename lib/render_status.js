const { formatToken, renderSplitLine } = require('./render_utils');

function getQuotaRemainColor(themeTokens, remainPercent) {
  if (remainPercent === null || remainPercent === undefined || !isFinite(remainPercent)) {
    return themeTokens.divider;
  }
  if (remainPercent < 20) {
    return themeTokens.crit;
  }
  if (remainPercent < 50) {
    return themeTokens.warn;
  }
  return themeTokens.ok;
}

function getCacheHitColor(themeTokens, cacheHitRate) {
  if (cacheHitRate === null || cacheHitRate === undefined || !isFinite(cacheHitRate)) {
    return themeTokens.divider;
  }
  if (cacheHitRate >= 70) {
    return themeTokens.ok;
  }
  if (cacheHitRate >= 30) {
    return themeTokens.warn;
  }
  return themeTokens.crit;
}

function getContextColor(themeTokens, realContextUsedPercent) {
  if (realContextUsedPercent >= 80) {
    return themeTokens.crit;
  }
  if (realContextUsedPercent >= 50) {
    return themeTokens.warn;
  }
  return themeTokens.ok;
}

function formatCycleMode(cycleMode, themeTokens, reset, compact = false) {
  if (!cycleMode) return '';
  if (cycleMode === 'plan') {
    return `${themeTokens.tasks}Plan${reset}`;
  }
  if (cycleMode === 'auto') {
    return `${themeTokens.ok}Auto${reset}`;
  }
  if (cycleMode === 'accept-edits') {
    return `${themeTokens.warn}${compact ? 'Edits' : 'Accept-Edits'}${reset}`;
  }
  if (cycleMode === 'default') {
    return `${themeTokens.divider}${compact ? 'Def' : 'Default'}${reset}`;
  }
  return `${themeTokens.label}${cycleMode.charAt(0).toUpperCase() + cycleMode.slice(1)}${reset}`;
}

function buildStatusLines({
  data,
  modelName,
  stateEmoji,
  stateLabel,
  cycleMode,
  metrics,
  quota,
  themeTokens,
  reset
}) {
  const t = themeTokens;
  const pStr = `${t.divider}|${reset}`;
  const planTier = data.plan_tier || 'Google AI Pro';
  const compactPlan = planTier.replace(/Google\s+/gi, '');
  const realCtxColor = getContextColor(t, metrics.realContextUsedPercent);
  const q5hColor = getQuotaRemainColor(t, quota.remaining5hPercent);
  const qWeeklyColor = getQuotaRemainColor(t, quota.remainingWeeklyPercent);
  const hitColor = getCacheHitColor(t, metrics.cacheHitRate);
  const exceeds200k = data.exceeds_200k_tokens === true || metrics.realContextUsed > 200000;
  const exceedWarning = exceeds200k ? ` ⚠️ ${t.crit}>200k!${reset}` : '';
  const isSandbox = data.sandbox && data.sandbox.enabled === true;
  const sandboxStatus = isSandbox ? ` 🛡️ ${t.warn}Sandbox${reset}` : ` 🔓 ${t.ok}Native${reset}`;
  const sandboxStatusIcon = isSandbox ? ' 🛡️' : '';
  const syncIndicator = quota.hasRealQuota ? `${t.ok}●${reset}` : `${t.warn}○${reset}`;

  const hitStr = (metrics.cacheHitRate !== null && metrics.cacheHitRate !== undefined)
    ? `${metrics.cacheHitRate.toFixed(1)}%`
    : '--';
  const hitStrCompact = (metrics.cacheHitRate !== null && metrics.cacheHitRate !== undefined)
    ? `${metrics.cacheHitRate.toFixed(0)}%`
    : '--';
  const versionSuffix = data.version ? ` ${pStr} ${t.divider}v${data.version}${reset}` : '';

  const inUncachedStr = formatToken(metrics.sessionInUncached, true);
  const inCacheStr = formatToken(metrics.sessionInCache, true);
  const outStr = formatToken(metrics.sessionOut, true);
  const ctxUsedStr = formatToken(metrics.realContextUsed, true);
  const ctxWinStr = formatToken(metrics.totalWindow, true);

  const modeWide = formatCycleMode(cycleMode, t, reset, false);
  const modeCompact = formatCycleMode(cycleMode, t, reset, true);

  const termWidth = data.terminal_width || process.stdout.columns || 120;
  let line1 = '';
  let line2 = '';

  if (termWidth >= 132) {
    const modeBadge = modeWide ? ` ${t.divider}[${reset}${modeWide}${t.divider}]${reset}` : '';
    const l1Left = `${stateEmoji} ${t.state}${stateLabel}${reset}${modeBadge} ${t.divider}[${reset}${t.tasks}${planTier}${reset}${t.divider}]${reset}${sandboxStatus} ${pStr} 🤖 ${t.model}${modelName}${reset}`;

    let l1Right;
    if (quota.isCheckingQuota) {
      l1Right = `${syncIndicator} ${t.divider}Remain: Checking...${reset}`;
    } else {
      const part5h = `${q5hColor}${quota.remaining5hPercent.toFixed(1)}%${reset}${t.divider}(5h${quota.reset5hStr ? ', ' + quota.reset5hStr : ''})${reset}`;
      const partWeekly = (quota.remainingWeeklyPercent !== null && quota.remainingWeeklyPercent !== undefined)
        ? `${qWeeklyColor}${quota.remainingWeeklyPercent.toFixed(1)}%${reset}${t.divider}(w${quota.resetWeeklyStr ? ', ' + quota.resetWeeklyStr : ''})${reset}`
        : `${t.divider}N/A(w)${reset}`;
      l1Right = `${syncIndicator} ${t.label}Remain:${reset} ${part5h} ${t.divider}/${reset} ${partWeekly}`;
    }
    line1 = renderSplitLine(l1Left, l1Right, termWidth);

    const l2Left = [
      `📥 ${t.label}In:${reset}${t.value}${inUncachedStr}${reset}`,
      `⚡ ${t.label}In(cache):${reset}${t.value}${inCacheStr}${reset} ${t.divider}(Hit ${reset}${hitColor}${hitStr}${reset}${t.divider})${reset}`,
      `📤 ${t.label}Out:${reset}${t.value}${outStr}${reset}`
    ].join(` ${pStr} `);
    const l2Right = `🧠 ${t.label}Context:${reset} ${realCtxColor}${ctxUsedStr}/${ctxWinStr} (${metrics.realContextUsedPercent.toFixed(1)}%)${exceedWarning}${reset}${versionSuffix}`;
    line2 = renderSplitLine(l2Left, l2Right, termWidth);
  } else if (termWidth >= 95) {
    const modeBadge = modeCompact ? ` ${t.divider}[${reset}${modeCompact}${t.divider}]${reset}` : '';
    const l1Left = `${stateEmoji} ${t.state}${stateLabel}${reset}${modeBadge} ${t.divider}[${reset}${t.tasks}${compactPlan}${reset}${t.divider}]${reset}${sandboxStatusIcon} ${pStr} 🤖 ${t.model}${modelName}${reset}`;

    let l1Right;
    if (quota.isCheckingQuota) {
      l1Right = `${syncIndicator} ${t.divider}Checking...${reset}`;
    } else {
      const part5h = `${q5hColor}${quota.remaining5hPercent.toFixed(1)}%${reset}${t.divider}(5h${quota.reset5hCompact ? ',' + quota.reset5hCompact : ''})${reset}`;
      const partWeekly = (quota.remainingWeeklyPercent !== null && quota.remainingWeeklyPercent !== undefined)
        ? `${qWeeklyColor}${quota.remainingWeeklyPercent.toFixed(1)}%${reset}${t.divider}(w${quota.resetWeeklyCompact ? ',' + quota.resetWeeklyCompact : ''})${reset}`
        : `${t.divider}N/A(w)${reset}`;
      l1Right = `${syncIndicator} ${part5h}${t.divider}/${reset}${partWeekly}`;
    }
    line1 = renderSplitLine(l1Left, l1Right, termWidth);

    const l2Left = [
      `📥 ${t.label}In:${reset}${t.value}${inUncachedStr}${reset}`,
      `⚡ ${t.label}In(c):${reset}${t.value}${inCacheStr}${reset} ${t.divider}(${reset}${hitColor}${hitStrCompact}${reset}${t.divider})${reset}`,
      `📤 ${t.label}Out:${reset}${t.value}${outStr}${reset}`
    ].join(` ${pStr} `);
    const l2Right = `🧠 ${t.label}Context:${reset}${realCtxColor}${ctxUsedStr}/${ctxWinStr} (${metrics.realContextUsedPercent.toFixed(0)}%)${exceedWarning}${reset}${versionSuffix}`;
    line2 = renderSplitLine(l2Left, l2Right, termWidth);
  } else {
    const modePart = modeCompact ? `${modeCompact} ` : '';
    const l1Left = `${stateEmoji}${modePart}${t.divider}[${reset}${t.tasks}${compactPlan.substring(0, 8)}${reset}${t.divider}]${reset}${sandboxStatusIcon} ${pStr} 🤖${t.model}${modelName.substring(0, 10)}${reset}`;

    let l1Right;
    if (quota.isCheckingQuota) {
      l1Right = `${syncIndicator} ${t.divider}Check...${reset}`;
    } else {
      const part5h = `${q5hColor}${quota.remaining5hPercent.toFixed(0)}%${reset}${t.divider}(${quota.reset5hCompact || '5h'})${reset}`;
      const partWeekly = (quota.remainingWeeklyPercent !== null && quota.remainingWeeklyPercent !== undefined)
        ? `${qWeeklyColor}${quota.remainingWeeklyPercent.toFixed(0)}%${reset}${t.divider}(${quota.resetWeeklyCompact || 'w'})${reset}`
        : `${t.divider}-%(w)${reset}`;
      l1Right = `${syncIndicator} ${part5h}${t.divider}/${reset}${partWeekly}`;
    }
    line1 = renderSplitLine(l1Left, l1Right, termWidth);

    const l2Left = [
      `📥${t.value}${inUncachedStr}${reset}`,
      `⚡c:${t.value}${inCacheStr}${reset}${t.divider}(${reset}${hitColor}${hitStrCompact}${reset}${t.divider})${reset}`,
      `📤${t.value}${outStr}${reset}`
    ].join(` ${pStr} `);
    const l2Right = `🧠${t.label}Context:${reset}${realCtxColor}${metrics.realContextUsedPercent.toFixed(0)}%${exceedWarning}${reset}${versionSuffix}`;
    line2 = renderSplitLine(l2Left, l2Right, termWidth);
  }

  return { line1, line2 };
}

module.exports = {
  buildStatusLines
};
