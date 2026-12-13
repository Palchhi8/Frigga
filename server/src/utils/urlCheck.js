const isPrivateHost = (url) => {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    return true;
  }
  if (host === 'localhost' || host === '0.0.0.0') return true;
  if (host.startsWith('127.')) return true;
  if (host.startsWith('10.')) return true;
  if (host.startsWith('192.168.')) return true;
  if (host.startsWith('172.')) {
    const parts = host.split('.');
    if (parts.length === 2) return true;
    const second = Number(parts[1]);
    if (!isNaN(second) && second >= 16 && second <= 31) return true;
  }
  return false;
};

module.exports = { isPrivateHost };
