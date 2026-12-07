const normalizeOriginList = (rawValue, fallback) => {
  const source = rawValue && rawValue.trim() ? rawValue : fallback;
  return source
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const getAllowedOrigins = ({ includeDemoSite = true } = {}) => {
  const clientOrigins = normalizeOriginList(process.env.CLIENT_URL, 'http://localhost:5173');
  const demoOrigins = includeDemoSite
    ? normalizeOriginList(process.env.DEMO_SITE_URL, 'http://localhost:5174')
    : [];
  return [...new Set([...clientOrigins, ...demoOrigins])];
};

module.exports = { normalizeOriginList, getAllowedOrigins };
