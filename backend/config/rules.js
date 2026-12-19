const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

module.exports = {
  companySizeCutoffs: {
    Small: { min: 1, max: 49 },
    Medium: { min: 50, max: 249 },
    Large: { min: 250, max: Infinity },
  },
  defaultPriceListINR: {
    Small: 50000,
    Medium: 150000,
    Large: 400000,
  },
  intentWeights: {
    homepage: 5,
    product: 10,
    pricing: 20,
    brochure: 15,
    contactForm: 30,
    repeatVisitBonus: 10,
  },
  maxIntentScore: 100,
  mediumIntentThreshold: 40,
  highIntentThreshold: 70,
  visitWindowDays: toPositiveInt(process.env.VISIT_WINDOW_DAYS, 7),
  repeatVisitThreshold: toPositiveInt(process.env.REPEAT_VISIT_THRESHOLD, 3),
  sessionTimeoutMinutes: toPositiveInt(process.env.SESSION_TIMEOUT_MINUTES, 30),
  taskDueSoonHours: toPositiveInt(process.env.TASK_DUE_SOON_HOURS, 24),
  latency: {
    enabled: process.env.LATENCY_LOGS_ENABLED !== 'false',
    slowRequestMs: toPositiveInt(process.env.SLOW_REQUEST_MS, 500),
    slowDbQueryMs: toPositiveInt(process.env.SLOW_DB_QUERY_MS, 100),
    logAllRequests:
      process.env.LOG_ALL_REQUESTS !== undefined
        ? process.env.LOG_ALL_REQUESTS === 'true'
        : process.env.NODE_ENV !== 'test',
  },
};
