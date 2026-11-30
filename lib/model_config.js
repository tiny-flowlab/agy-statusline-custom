function getRateLimits(modelId, modelName, plan) {
  const id = (modelId || modelName || '').toLowerCase();
  const planStr = (plan || '').toLowerCase();
  const isPaid = planStr.includes('pro') || planStr.includes('enterprise') || planStr.includes('pay');

  if (id.includes('pro')) {
    return isPaid ? { tpm: 10000000, rpm: 1000 } : { tpm: 2000000, rpm: 360 };
  }

  if (id.includes('3.1') && id.includes('flash')) {
    return isPaid ? { tpm: 10000000, rpm: 2000 } : { tpm: 4000000, rpm: 15 };
  }

  if (id.includes('3.5') && id.includes('flash')) {
    return isPaid ? { tpm: 4000000, rpm: 1000 } : { tpm: 1000000, rpm: 15 };
  }

  return isPaid ? { tpm: 4000000, rpm: 1000 } : { tpm: 1000000, rpm: 15 };
}

function getPricing(modelId, displayName, contextTokens) {
  const id = (modelId || displayName || '').toLowerCase();

  if (id.includes('opus')) {
    return { input: 15.00 / 1e6, output: 75.00 / 1e6, cache: 1.50 / 1e6 };
  }

  if (id.includes('sonnet')) {
    return { input: 3.00 / 1e6, output: 15.00 / 1e6, cache: 0.30 / 1e6 };
  }

  if (id.includes('4') && id.includes('gemini')) {
    const isOver200k = (contextTokens || 0) > 200000;
    if (isOver200k) {
      return { input: 4.00 / 1e6, output: 18.00 / 1e6, cache: 0.40 / 1e6 };
    }
    return { input: 2.00 / 1e6, output: 12.00 / 1e6, cache: 0.20 / 1e6 };
  }

  if (id.includes('3.1') && id.includes('pro')) {
    const isOver200k = (contextTokens || 0) > 200000;
    if (isOver200k) {
      return { input: 4.00 / 1e6, output: 18.00 / 1e6, cache: 0.40 / 1e6 };
    }
    return { input: 2.00 / 1e6, output: 12.00 / 1e6, cache: 0.20 / 1e6 };
  }

  if (id.includes('3.1') && id.includes('flash')) {
    return { input: 0.25 / 1e6, output: 1.50 / 1e6, cache: 0.025 / 1e6 };
  }

  if (id.includes('3.5') && id.includes('flash')) {
    return { input: 1.50 / 1e6, output: 9.00 / 1e6, cache: 0.15 / 1e6 };
  }

  return { input: 1.50 / 1e6, output: 9.00 / 1e6, cache: 0.15 / 1e6 };
}

module.exports = {
  getPricing,
  getRateLimits
};
