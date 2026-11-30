const fs = require('fs');
const path = require('path');
const os = require('os');
const { execSync } = require('child_process');

function resolveTranscriptPath(transcriptPath, convId, homeDir) {
  let resolvedTranscriptPath = (typeof transcriptPath === 'string') ? transcriptPath : '';

  if (resolvedTranscriptPath) {
    const resolvedPath = path.resolve(resolvedTranscriptPath);
    const allowedPrefix1 = path.join(homeDir, '.gemini/antigravity/');
    const allowedPrefix2 = path.join(homeDir, '.gemini/antigravity-cli/');
    const allowedPrefix3 = os.tmpdir();
    if (!resolvedPath.startsWith(allowedPrefix1) &&
        !resolvedPath.startsWith(allowedPrefix2) &&
        !resolvedPath.startsWith(allowedPrefix3)) {
      resolvedTranscriptPath = '';
    }
  }

  if (resolvedTranscriptPath && !fs.existsSync(resolvedTranscriptPath)) {
    if (resolvedTranscriptPath.includes('.gemini/antigravity/')) {
      const alt = resolvedTranscriptPath.replace('.gemini/antigravity/', '.gemini/antigravity-cli/');
      if (fs.existsSync(alt)) {
        resolvedTranscriptPath = alt;
      }
    } else if (resolvedTranscriptPath.includes('.gemini/antigravity-cli/')) {
      const alt = resolvedTranscriptPath.replace('.gemini/antigravity-cli/', '.gemini/antigravity/');
      if (fs.existsSync(alt)) {
        resolvedTranscriptPath = alt;
      }
    }
  }

  if ((!resolvedTranscriptPath || !fs.existsSync(resolvedTranscriptPath)) && convId) {
    const possibleTranscriptPaths = [
      path.join(homeDir, `.gemini/antigravity-cli/brain/${convId}/.system_generated/logs/transcript.jsonl`),
      path.join(homeDir, `.gemini/antigravity/brain/${convId}/.system_generated/logs/transcript.jsonl`),
    ];
    for (const candidatePath of possibleTranscriptPaths) {
      if (fs.existsSync(candidatePath)) {
        resolvedTranscriptPath = candidatePath;
        break;
      }
    }
  }

  return resolvedTranscriptPath;
}

function toNonNegativeToken(value) {
  return (typeof value === 'number' && Number.isFinite(value) && value >= 0) ? value : 0;
}

/**
 * Parses a transcript JSONL file once for active subagents and token usage stats.
 */
function parseTranscript(transcriptPath) {
  let subagentCount = 0;
  const tokenStats = {
    modelSteps: 0,
    uncachedInput: 0,
    cacheRead: 0,
    cacheCreate: 0,
    output: 0,
    lastContextTokens: 0,
    lastUncachedInput: 0,
    lastCacheRead: 0,
    lastCacheCreate: 0,
    lastOutput: 0
  };

  if (!transcriptPath || !fs.existsSync(transcriptPath)) {
    return { subagentCount, tokenStats };
  }

  try {
    const transcriptContent = fs.readFileSync(transcriptPath, 'utf8');
    const lines = transcriptContent.split('\n');
    const spawned = new Set();
    const completed = new Set();

    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const step = JSON.parse(line);

        if (step.type === 'INVOKE_SUBAGENT' && step.content) {
          const uuidMatches = step.content.match(/"conversationId":\s*"([a-f0-9-]+)"/g);
          if (uuidMatches) {
            for (const match of uuidMatches) {
              const uuidMatch = match.match(/"conversationId":\s*"([a-f0-9-]+)"/);
              if (uuidMatch && uuidMatch[1]) {
                spawned.add(uuidMatch[1]);
              }
            }
          }
        }

        if (step.type === 'SYSTEM_MESSAGE' && step.content) {
          const senderMatch = step.content.match(/sender=([a-f0-9-]+)/);
          if (senderMatch && senderMatch[1]) {
            const senderUuid = senderMatch[1];
            if (spawned.has(senderUuid)) {
              completed.add(senderUuid);
            }
          }
        }

        if (typeof step.input_tokens === 'number' ||
            typeof step.cache_read_tokens === 'number' ||
            typeof step.output_tokens === 'number') {
          const stepIn = toNonNegativeToken(step.input_tokens);
          const stepCacheRead = toNonNegativeToken(step.cache_read_tokens);
          const stepCacheCreate = toNonNegativeToken(step.cache_creation_tokens);
          const stepOut = toNonNegativeToken(step.output_tokens);

          tokenStats.uncachedInput += stepIn;
          tokenStats.cacheRead += stepCacheRead;
          tokenStats.cacheCreate += stepCacheCreate;
          tokenStats.output += stepOut;
          tokenStats.lastUncachedInput = stepIn;
          tokenStats.lastCacheRead = stepCacheRead;
          tokenStats.lastCacheCreate = stepCacheCreate;
          tokenStats.lastOutput = stepOut;
          tokenStats.lastContextTokens = stepIn + stepCacheRead + stepCacheCreate;
          tokenStats.modelSteps++;
        }
      } catch (err) {
      }
    }

    for (const uuid of spawned) {
      if (!completed.has(uuid)) {
        subagentCount++;
      }
    }
  } catch (err) {
    if (process.env.DEBUG) process.stderr.write(`[status_line] transcript parsing error: ${err.message}\n`);
  }

  return { subagentCount, tokenStats };
}

function countSubagents(transcriptPath) {
  return parseTranscript(transcriptPath).subagentCount;
}

function countBackgroundTasks(parentPid) {
  let taskCount = 0;
  if (!parentPid) {
    return taskCount;
  }

  try {
    const output = execSync('ps -o pid,ppid,cmd -e', { encoding: 'utf8' });
    for (const line of output.trim().split('\n')) {
      const match = line.trim().match(/^(\d+)\s+(\d+)\s+(.+)$/);
      if (!match) continue;
      const pid = parseInt(match[1], 10);
      const ppid = parseInt(match[2], 10);
      const cmd = match[3];
      if (ppid !== parentPid || pid === process.pid) continue;
      if (cmd.includes('status_line') || cmd.includes('ps -o') || cmd.includes('grep')) continue;
      if (cmd.includes('agy') || cmd.includes('antigravity')) {
      } else {
        taskCount++;
      }
    }
  } catch (err) {
    if (process.env.DEBUG) process.stderr.write(`[status_line] ps error: ${err.message}\n`);
  }

  return taskCount;
}

function readTaskProgress(convId, homeDir) {
  let progress = 0;
  if (!convId) {
    return progress;
  }

  const possiblePaths = [
    path.join(homeDir, `.gemini/antigravity-cli/brain/${convId}/task.md`),
    path.join(homeDir, `.gemini/antigravity/brain/${convId}/task.md`),
  ];

  for (const candidatePath of possiblePaths) {
    if (!fs.existsSync(candidatePath)) {
      continue;
    }

    try {
      const lines = fs.readFileSync(candidatePath, 'utf8').split('\n');
      let taskTotal = 0;
      let taskCompleted = 0;
      for (const line of lines) {
        const match = line.match(/^\s*- \[( |\/|x|X)\]/);
        if (!match) continue;
        taskTotal++;
        if (match[1].toLowerCase() === 'x') {
          taskCompleted++;
        }
      }
      if (taskTotal > 0) {
        progress = Math.round((taskCompleted / taskTotal) * 100);
      }
    } catch (err) {
      if (process.env.DEBUG) process.stderr.write(`[status_line] task.md error: ${err.message}\n`);
    }
    break;
  }

  return progress;
}

function collectActivityStats(data) {
  const homeDir = os.homedir() || os.tmpdir() || '';
  const convId = (typeof data.conversation_id === 'string' && /^[a-f0-9-]+$/i.test(data.conversation_id)) ? data.conversation_id : '';
  const transcriptPath = resolveTranscriptPath(data.transcript_path, convId, homeDir);
  const parsed = parseTranscript(transcriptPath);

  return {
    subagentCount: parsed.subagentCount,
    taskCount: 0,
    progress: 0,
    tokenStats: parsed.tokenStats
  };
}

module.exports = {
  collectActivityStats,
  parseTranscript,
  countSubagents,
  resolveTranscriptPath
};
