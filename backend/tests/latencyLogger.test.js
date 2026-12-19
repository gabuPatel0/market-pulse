const express = require('express');
const request = require('supertest');
const {
  createRequestTimer,
  recordDbOp,
  traceSpan,
  instrumentMongoose,
  logEvent,
} = require('../utils/latencyLogger');

const parseJsonLogs = (spy) =>
  spy.mock.calls
    .map((args) => args[0])
    .filter((entry) => typeof entry === 'string')
    .map((entry) => {
      try {
        return JSON.parse(entry);
      } catch {
        return null;
      }
    })
    .filter(Boolean);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('latencyLogger', () => {
  let infoSpy;
  let warnSpy;

  beforeEach(() => {
    infoSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs slow HTTP requests with route template, db breakdown, and spans without leaking query params', async () => {
    const app = express();
    app.use(createRequestTimer({ slowRequestMs: 15, slowDbQueryMs: 5, logAllRequests: false }));
    app.get('/api/companies/:id', async (req, res) => {
      await traceSpan('auth', async () => {
        recordDbOp('User.findOne', 8.4);
      });
      await traceSpan('scoring.calc', async () => {
        recordDbOp('Activity.find', 14.2);
        await sleep(25);
      });
      res.status(200).json({ success: true });
    });

    const res = await request(app)
      .get('/api/companies/507f1f77bcf86cd799439011?token=secret-value')
      .set('x-request-id', 'req-test-123');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });
    expect(res.headers['x-request-id']).toBe('req-test-123');
    expect(res.headers['server-timing']).toMatch(/total;dur=\d/);
    expect(res.headers['server-timing']).toMatch(/db;dur=22\.6/);

    const warnLogs = parseJsonLogs(warnSpy);
    const slowDbLogs = warnLogs.filter((l) => l.event === 'db.query.slow');
    expect(slowDbLogs).toHaveLength(2);
    expect(slowDbLogs[0]).toMatchObject({
      event: 'db.query.slow',
      requestId: 'req-test-123',
      op: 'User.findOne',
      ms: 8.4,
    });

    const slowReqLog = warnLogs.find((l) => l.event === 'http.request.slow');
    expect(slowReqLog).toBeDefined();
    expect(slowReqLog).toMatchObject({
      event: 'http.request.slow',
      requestId: 'req-test-123',
      method: 'GET',
      path: '/api/companies/:id',
      status: 200,
      dbCount: 2,
      dbMs: 22.6,
      slowestDb: { op: 'Activity.find', ms: 14.2 },
    });
    expect(slowReqLog.spans.auth).toBeGreaterThanOrEqual(0);
    expect(slowReqLog.spans['scoring.calc']).toBeGreaterThanOrEqual(15);
    expect(JSON.stringify(slowReqLog)).not.toContain('secret-value');
    expect(parseJsonLogs(infoSpy)).toHaveLength(0);
  });

  it('logs normal requests at info level only when logAllRequests is true', async () => {
    const app = express();
    app.use(createRequestTimer({ slowRequestMs: 1000, logAllRequests: true }));
    app.get('/api/health', (req, res) => res.status(200).json({ ok: true }));

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-request-id']).toBeTruthy();

    const infoLogs = parseJsonLogs(infoSpy);
    expect(infoLogs).toHaveLength(1);
    expect(infoLogs[0]).toMatchObject({
      event: 'http.request',
      method: 'GET',
      path: '/api/health',
      status: 200,
      dbCount: 0,
      dbMs: 0,
    });
    expect(parseJsonLogs(warnSpy)).toHaveLength(0);
  });

  it('instruments Mongoose Query, Aggregate, Model.save, and insertMany idempotently', async () => {
    const fakeMongoose = {
      Query: {
        prototype: {
          exec: async function exec() {
            await sleep(5);
            return [{ id: 1 }];
          },
        },
      },
      Aggregate: {
        prototype: {
          exec: async function exec() {
            await sleep(5);
            return [{ count: 1 }];
          },
        },
      },
      Model: {
        prototype: {
          save: async function save() {
            await sleep(5);
            return this;
          },
        },
        insertMany: async function insertMany(docs) {
          await sleep(5);
          return docs;
        },
      },
    };

    instrumentMongoose(fakeMongoose);
    instrumentMongoose(fakeMongoose);

    const app = express();
    app.use(createRequestTimer({ slowRequestMs: 5000, slowDbQueryMs: 1000, logAllRequests: true }));
    app.get('/api/test-db', async (req, res) => {
      await fakeMongoose.Query.prototype.exec.call({
        model: { modelName: 'Company' },
        op: 'find',
      });
      await fakeMongoose.Aggregate.prototype.exec.call({
        _model: { modelName: 'Lead' },
      });
      await fakeMongoose.Model.prototype.save.call({
        constructor: { modelName: 'Note' },
      });
      await fakeMongoose.Model.insertMany.call({ modelName: 'CampaignAccount' }, [{ a: 1 }]);
      res.status(200).json({ ok: true });
    });

    await request(app).get('/api/test-db');

    const infoLogs = parseJsonLogs(infoSpy);
    const reqLog = infoLogs.find((l) => l.event === 'http.request');
    expect(reqLog.dbCount).toBe(4);
    expect(reqLog.dbMs).toBeGreaterThan(0);
    expect(['Company.find', 'Lead.aggregate', 'Note.save', 'CampaignAccount.insertMany']).toContain(
      reqLog.slowestDb.op
    );
  });

  it('skips instrumentation safely when mongoose mock lacks Query/Aggregate/Model', () => {
    expect(() => instrumentMongoose({})).not.toThrow();
    expect(() => instrumentMongoose(null)).not.toThrow();
  });

  it('emits structured JSON via logEvent', () => {
    logEvent('info', 'db.connect', { ms: 42.1 });
    const logs = parseJsonLogs(infoSpy);
    expect(logs[0]).toMatchObject({ level: 'info', event: 'db.connect', ms: 42.1 });
    expect(logs[0].ts).toBeTruthy();
  });

  it('skips headers, context, and logs when enabled is false', async () => {
    const rules = require('../config/rules');
    const prevEnabled = rules.latency.enabled;
    rules.latency.enabled = false;
    try {
      const app = express();
      app.use(
        createRequestTimer({
          enabled: false,
          slowRequestMs: 0,
          slowDbQueryMs: 0,
          logAllRequests: true,
        })
      );
      app.get('/api/off', async (req, res) => {
        await traceSpan('auth', async () => {
          recordDbOp('User.findOne', 500);
        });
        res.status(200).json({ ok: true });
      });

      const res = await request(app).get('/api/off');

      expect(res.status).toBe(200);
      expect(res.headers['x-request-id']).toBeUndefined();
      expect(res.headers['server-timing']).toBeUndefined();
      expect(parseJsonLogs(infoSpy)).toHaveLength(0);
      expect(parseJsonLogs(warnSpy)).toHaveLength(0);
    } finally {
      rules.latency.enabled = prevEnabled;
    }
  });
});
