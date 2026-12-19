const { AsyncLocalStorage } = require('node:async_hooks');
const { randomUUID } = require('node:crypto');
const rules = require('../config/rules');

const requestContext = new AsyncLocalStorage();
const INSTRUMENTED_FLAG = Symbol('marketpulseLatencyInstrumented');
const MAX_SLOW_DB_ENTRIES = 5;
const MAX_REQUEST_ID_LENGTH = 128;

const nowNs = () => process.hrtime.bigint();
const elapsedMs = (startNs) => Number(nowNs() - startNs) / 1e6;
const roundMs = (ms) => Math.round(ms * 10) / 10;

const logEvent = (level, event, fields = {}) => {
  const payload = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...fields,
  });
  if (level === 'error') {
    console.error(payload);
  } else if (level === 'warn') {
    console.warn(payload);
  } else {
    console.log(payload);
  }
};

const getRequestId = (req) => {
  const incoming = req.headers?.['x-request-id'];
  if (typeof incoming === 'string') {
    const cleaned = incoming.trim().replace(/[^\w.-]/g, '');
    if (cleaned) return cleaned.slice(0, MAX_REQUEST_ID_LENGTH);
  }
  return randomUUID();
};

const getRouteLabel = (req) => {
  if (req.route?.path) {
    return `${req.baseUrl || ''}${req.route.path}`;
  }
  const raw = req.originalUrl || req.url || '';
  return raw.split('?')[0] || '/';
};

const recordDbOp = (op, ms) => {
  const store = requestContext.getStore();
  if (!store && !rules.latency.enabled) return;

  const duration = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const rounded = roundMs(duration);
  const slowThreshold = store ? store.slowDbQueryMs : rules.latency.slowDbQueryMs;

  if (store) {
    store.dbCount += 1;
    store.dbMs += duration;
    if (!store.slowestDb || duration > store.slowestDb.ms) {
      store.slowestDb = { op, ms: rounded };
    }
    store.topDbOps.push({ op, ms: rounded });
    if (store.topDbOps.length > MAX_SLOW_DB_ENTRIES) {
      store.topDbOps.sort((a, b) => b.ms - a.ms);
      store.topDbOps.length = MAX_SLOW_DB_ENTRIES;
    }
  }

  if (duration >= slowThreshold) {
    logEvent('warn', 'db.query.slow', {
      requestId: store?.requestId || null,
      op,
      ms: rounded,
    });
  }
};

const recordSpan = (name, ms) => {
  const store = requestContext.getStore();
  if (!store || !name) return;
  const duration = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  store.spans[name] = roundMs((store.spans[name] || 0) + duration);
};

const traceSpan = async (name, fn) => {
  if (!requestContext.getStore()) {
    return fn();
  }
  const start = nowNs();
  try {
    return await fn();
  } finally {
    recordSpan(name, elapsedMs(start));
  }
};

const buildServerTimingHeader = (store) => {
  const total = elapsedMs(store.startNs);
  const db = store.dbMs;
  const app = Math.max(0, total - db);
  return `total;dur=${roundMs(total)}, db;dur=${roundMs(db)}, app;dur=${roundMs(app)}`;
};

const createRequestTimer = (options = {}) => {
  const enabled = options.enabled ?? rules.latency.enabled;
  if (!enabled) {
    return (req, res, next) => next();
  }

  const slowRequestMs = options.slowRequestMs ?? rules.latency.slowRequestMs;
  const slowDbQueryMs = options.slowDbQueryMs ?? rules.latency.slowDbQueryMs;
  const logAllRequests = options.logAllRequests ?? rules.latency.logAllRequests;

  return (req, res, next) => {
    const requestId = getRequestId(req);
    const store = {
      requestId,
      startNs: nowNs(),
      slowDbQueryMs,
      dbCount: 0,
      dbMs: 0,
      slowestDb: null,
      topDbOps: [],
      spans: {},
    };

    res.setHeader('X-Request-Id', requestId);

    const originalWriteHead = res.writeHead;
    res.writeHead = function writeHeadWithTiming(...args) {
      if (!res.headersSent) {
        res.setHeader('Server-Timing', buildServerTimingHeader(store));
      }
      return originalWriteHead.apply(this, args);
    };

    let logged = false;
    const emitSummary = (eventOverride) => {
      if (logged) return;
      logged = true;

      const totalMs = roundMs(elapsedMs(store.startNs));
      const dbMs = roundMs(store.dbMs);
      const isSlow = totalMs >= slowRequestMs;
      const isAborted = Boolean(eventOverride);

      if (!isAborted && !isSlow && !logAllRequests) return;

      const fields = {
        requestId,
        method: req.method,
        path: getRouteLabel(req),
        status: res.statusCode,
        totalMs,
        dbMs,
        dbCount: store.dbCount,
      };

      if (store.slowestDb) fields.slowestDb = store.slowestDb;
      if (Object.keys(store.spans).length > 0) fields.spans = store.spans;
      if ((isSlow || isAborted) && store.topDbOps.length > 0) {
        fields.slowDb = [...store.topDbOps].sort((a, b) => b.ms - a.ms);
      }

      if (isAborted) {
        logEvent('warn', eventOverride, fields);
      } else if (isSlow) {
        logEvent('warn', 'http.request.slow', fields);
      } else {
        logEvent('info', 'http.request', fields);
      }
    };

    res.on('finish', () => emitSummary(null));
    res.on('close', () => {
      if (!res.writableEnded) {
        emitSummary('http.request.aborted');
      }
    });

    requestContext.run(store, next);
  };
};

const wrapAsyncMethod = (target, methodName, getOpLabel) => {
  if (!target || typeof target[methodName] !== 'function') return;
  const original = target[methodName];
  if (original[INSTRUMENTED_FLAG]) return;

  const wrapped = async function instrumentedOp(...args) {
    if (!rules.latency.enabled && !requestContext.getStore()) {
      return original.apply(this, args);
    }
    const start = nowNs();
    try {
      return await original.apply(this, args);
    } finally {
      recordDbOp(getOpLabel(this), elapsedMs(start));
    }
  };
  wrapped[INSTRUMENTED_FLAG] = true;
  target[methodName] = wrapped;
};

const instrumentMongoose = (mongoose) => {
  if (!mongoose || typeof mongoose !== 'object') return;

  wrapAsyncMethod(
    mongoose.Query?.prototype,
    'exec',
    (ctx) => `${ctx?.model?.modelName || 'Unknown'}.${ctx?.op || 'query'}`
  );
  wrapAsyncMethod(
    mongoose.Aggregate?.prototype,
    'exec',
    (ctx) => `${ctx?._model?.modelName || 'Unknown'}.aggregate`
  );
  wrapAsyncMethod(
    mongoose.Model?.prototype,
    'save',
    (ctx) => `${ctx?.constructor?.modelName || 'Unknown'}.save`
  );
  wrapAsyncMethod(
    mongoose.Model,
    'insertMany',
    (ctx) => `${ctx?.modelName || 'Unknown'}.insertMany`
  );
};

module.exports = {
  createRequestTimer,
  recordDbOp,
  recordSpan,
  traceSpan,
  instrumentMongoose,
  logEvent,
  nowNs,
  elapsedMs,
  roundMs,
};
