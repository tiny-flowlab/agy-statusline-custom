const fs = require('fs');
const path = require('path');
const os = require('os');

const {
  ensureSessionStateShape,
  loadStateFile,
  writeStateFile
} = require('./state');

async function fetchRealQuota(activeModelId, projectId) {
  const port = process.env.ANTIGRAVITY_LS_ADDRESS ? process.env.ANTIGRAVITY_LS_ADDRESS.split(':')[1] : '40443';
  const url = `http://localhost:${port}/exa.language_server_pb.LanguageServerService/GetUserStatus`;

  if (process.env.DEBUG) {
    process.stderr.write(`[status_line] Fetching real quota from Local Antigravity LS: ${url}\n`);
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({}),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      if (process.env.DEBUG) process.stderr.write(`[status_line] LS GetUserStatus HTTP error: ${response.status}\n`);
      return null;
    }

    const data = await response.json();
    if (!data || !data.userStatus || !data.userStatus.cascadeModelConfigData || !Array.isArray(data.userStatus.cascadeModelConfigData.clientModelConfigs)) {
      if (process.env.DEBUG) process.stderr.write('[status_line] Invalid LS response structure\n');
      return null;
    }

    const configs = data.userStatus.cascadeModelConfigData.clientModelConfigs;
    const model = (activeModelId || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    let matchedConfig = configs.find(c => {
      const label = (c.label || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return label.includes(model) || model.includes(label);
    });

    if (!matchedConfig && model) {
      if (model.includes('flash')) {
        matchedConfig = configs.find(c => (c.label || '').toLowerCase().includes('flash'));
      } else if (model.includes('pro')) {
        matchedConfig = configs.find(c => (c.label || '').toLowerCase().includes('pro'));
      } else if (model.includes('sonnet')) {
        matchedConfig = configs.find(c => (c.label || '').toLowerCase().includes('sonnet'));
      } else if (model.includes('opus')) {
        matchedConfig = configs.find(c => (c.label || '').toLowerCase().includes('opus'));
      } else if (model.includes('gpt')) {
        matchedConfig = configs.find(c => (c.label || '').toLowerCase().includes('gpt'));
      }
    }

    if (!matchedConfig) {
      matchedConfig = configs[0];
    }

    if (matchedConfig && matchedConfig.quotaInfo) {
      const q = matchedConfig.quotaInfo;
      if (process.env.DEBUG) {
        process.stderr.write(`[status_line] Matched LS Model: ${matchedConfig.label}, remainingFraction: ${q.remainingFraction}, resetTime: ${q.resetTime}\n`);
      }
      return {
        remainingFraction: typeof q.remainingFraction === 'number' ? q.remainingFraction : 1.0,
        resetTime: q.resetTime || ''
      };
    }
  } catch (err) {
    if (process.env.DEBUG) process.stderr.write(`[status_line] Error in fetchRealQuota from LS: ${err.message}\n`);
  }

  return null;
}

function resolveHistoryPath() {
  const homeDir = os.homedir() || '';
  if (!homeDir) return '';

  const candidatePaths = [
    path.join(homeDir, '.gemini/antigravity-cli/history.jsonl'),
    path.join(homeDir, '.gemini/antigravity/history.jsonl')
  ];

  return candidatePaths.find(candidate => fs.existsSync(candidate)) || candidatePaths[0];
}

async function runQuotaFetcher({ argv, statePath }) {
  const idx = argv.indexOf('--fetch-quota');
  const modelName = argv[idx + 1] || 'Gemini';
  const projectId = argv[idx + 2] || '';
  const sessionId = argv[idx + 3] || '';

  try {
    const quota = await fetchRealQuota(modelName, projectId);
    if (!quota || !sessionId) {
      if (process.env.DEBUG && !quota) {
        process.stderr.write('[status_line] Background quota fetch returned no quota data\n');
      }
      return;
    }

    const state = loadStateFile(statePath);
    const quotaValue = quota.remainingFraction * 100;
    state.sessions[sessionId] = ensureSessionStateShape(state.sessions[sessionId], quotaValue);
    state.sessions[sessionId].cached_quota = quotaValue;
    state.sessions[sessionId].cached_reset_time = quota.resetTime;
    state.sessions[sessionId].quota_last_fetched = Date.now();
    state.sessions[sessionId].last_server_quota = quotaValue;
    state.last_known_quota = quotaValue;
    state.last_known_reset_time = quota.resetTime;
    writeStateFile(statePath, state);
  } catch (err) {
    if (process.env.DEBUG) {
      process.stderr.write(`[status_line] Background quota fetch failed: ${err.message}\n`);
    }
  }
}

module.exports = {
  fetchRealQuota,
  resolveHistoryPath,
  runQuotaFetcher
};
