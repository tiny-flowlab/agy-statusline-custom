function getVisibleLength(str) {
  if (typeof str !== 'string') return 0;
  return str.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').length;
}

function renderSplitLine(left, right, termWidth) {
  const leftLen = getVisibleLength(left);
  const rightLen = getVisibleLength(right);
  const paddingSize = termWidth - leftLen - rightLen;
  if (paddingSize > 0) {
    return left + ' '.repeat(paddingSize) + right;
  }
  return left + ' ' + right;
}

function makeProgressBar(percent, size = 6) {
  const safePercent = (isFinite(percent) && percent >= 0) ? Math.min(percent, 100) : 100;
  const filledCount = Math.min(size, Math.max(0, Math.round((safePercent / 100) * size)));
  const emptyCount = size - filledCount;
  return '■'.repeat(filledCount) + '□'.repeat(emptyCount);
}

function formatToken(num, compact = false) {
  if (typeof num !== 'number' || isNaN(num)) return '0';
  if (compact) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    }
    return num.toString();
  }
  return num.toLocaleString('en-US');
}

const useColor = (process.env.NO_COLOR === undefined);

function ansi(code) {
  return useColor ? code : '';
}

module.exports = {
  ansi,
  formatToken,
  getVisibleLength,
  makeProgressBar,
  renderSplitLine,
  useColor
};
