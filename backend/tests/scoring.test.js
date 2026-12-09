const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const mockUsers = [];
const mockCompanies = [];
const mockContacts = [];
const mockActivities = [];
let mockSeq = 1;

const mockNextId = (prefix) => `${prefix}${String(mockSeq++).padStart(20, '0')}`.slice(0, 24);

const mockMatches = (item, filter = {}) =>
  Object.entries(filter).every(([key, val]) => {
    if (key === '$or') return val.some((branch) => mockMatches(item, branch));
    if (val && typeof val === 'object' && !(val instanceof RegExp) && !Array.isArray(val)) {
      if ('$in' in val) return val.$in.map(String).includes(String(item[key]));
      if ('$ne' in val) {
        return val.$ne === null
          ? item[key] !== null && item[key] !== undefined
          : String(item[key]) !== String(val.$ne);
      }
      if ('$gte' in val && !(item[key] >= val.$gte)) return false;
      if ('$lte' in val && !(item[key] <= val.$lte)) return false;
      return true;
    }
    if (val === null) return item[key] === null || item[key] === undefined;
    if (typeof val === 'boolean') return Boolean(item[key]) === val;
    return String(item[key]) === String(val);
  });

const mockApplySort = (items, sortSpec = {}) => {
  const entries = Object.entries(sortSpec);
  if (!entries.length) return items;
  const [field, dir] = entries[0];
  return [...items].sort((a, b) => {
    const va = a[field] instanceof Date ? a[field].getTime() : a[field];
    const vb = b[field] instanceof Date ? b[field].getTime() : b[field];
    if (va < vb) return dir === 1 ? -1 : 1;
    if (va > vb) return dir === 1 ? 1 : -1;
    return 0;
  });
};

const mockListQuery = (collection, filter) => {
  const state = { sortSpec: null };
  const exec = async () => {
    let items = collection.filter((x) => mockMatches(x, filter));
    if (state.sortSpec) items = mockApplySort(items, state.sortSpec);
    return items.map((x) => ({ ...x }));
  };
  const q = {
    populate() {
      return q;
    },
    select() {
      return q;
    },
    sort(s) {
      state.sortSpec = s;
      return q;
    },
    skip() {
      return q;
    },
    limit() {
      return q;
    },
    lean() {
      return q;
    },
    then(res, rej) {
      return exec().then(res, rej);
    },
  };
  return q;
};

const mockOneQuery = (collection, matcher) => {
  const state = { sortSpec: null };
  const exec = async () => {
    let items = collection.filter(matcher);
    if (state.sortSpec) items = mockApplySort(items, state.sortSpec);
    return items[0] ? { ...items[0] } : null;
  };
  const q = {
    sort(s) {
      state.sortSpec = s;
      return q;
    },
    lean() {
      return q;
    },
    then(res, rej) {
      return exec().then(res, rej);
    },
  };
  return q;
};

jest.mock('../models/User', () => {
  const actual = jest.requireActual('../models/User');
  return {
    schema: actual.schema,
    ROLES: actual.ROLES,
    STATUSES: actual.STATUSES,
    findById(id) {
      return mockOneQuery(mockUsers, (u) => String(u._id) === String(id));
    },
  };
});

jest.mock('../models/Company', () => {
  const actual = jest.requireActual('../models/Company');
  return {
    schema: actual.schema,
    SIZES: actual.SIZES,
    async create(data) {
      const doc = {
        _id: mockNextId('comp'),
        archived: false,
        intentScore: 0,
        scoreBreakdown: {},
        highIntentNotified: false,
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockCompanies.push(doc);
      return { ...doc };
    },
    findById(id) {
      return mockOneQuery(mockCompanies, (c) => String(c._id) === String(id));
    },
    find(filter = {}) {
      return mockListQuery(mockCompanies, filter);
    },
    async findByIdAndUpdate(id, update) {
      const idx = mockCompanies.findIndex((c) => String(c._id) === String(id));
      if (idx === -1) return null;
      const setData = update.$set || update;
      mockCompanies[idx] = { ...mockCompanies[idx], ...setData, updatedAt: new Date() };
      return { ...mockCompanies[idx] };
    },
    async findOneAndUpdate(filter, update) {
      const idx = mockCompanies.findIndex((c) => mockMatches(c, filter));
      if (idx === -1) return null;
      const setData = update.$set || update;
      mockCompanies[idx] = { ...mockCompanies[idx], ...setData, updatedAt: new Date() };
      return { ...mockCompanies[idx] };
    },
  };
});

jest.mock('../models/Contact', () => {
  const actual = jest.requireActual('../models/Contact');
  return {
    schema: actual.schema,
    async create(data) {
      const doc = {
        _id: mockNextId('cont'),
        ...data,
        email: String(data.email).trim().toLowerCase(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockContacts.push(doc);
      return { ...doc };
    },
    findOne(filter = {}) {
      return mockOneQuery(mockContacts, (c) => mockMatches(c, filter));
    },
  };
});

jest.mock('../models/Activity', () => {
  const actual = jest.requireActual('../models/Activity');
  return {
    schema: actual.schema,
    TYPES: actual.TYPES,
    async create(data) {
      const now = new Date();
      const doc = {
        _id: mockNextId('actv'),
        company: null,
        contact: null,
        campaign: null,
        campaignTag: null,
        pageUrl: '',
        metadata: {},
        pointsAwarded: 0,
        ...data,
        occurredAt: data.occurredAt ? new Date(data.occurredAt) : now,
        createdAt: now,
        updatedAt: now,
      };
      mockActivities.push(doc);
      return { ...doc };
    },
    findOne(filter = {}) {
      return mockOneQuery(mockActivities, (a) => mockMatches(a, filter));
    },
    find(filter = {}) {
      return mockListQuery(mockActivities, filter);
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      let modifiedCount = 0;
      mockActivities.forEach((a, idx) => {
        if (mockMatches(a, filter)) {
          mockActivities[idx] = { ...a, ...setData, updatedAt: new Date() };
          modifiedCount += 1;
        }
      });
      return { modifiedCount };
    },
  };
});

jest.mock('../models/Campaign', () => {
  const actual = jest.requireActual('../models/Campaign');
  return {
    schema: actual.schema,
    STATUSES: actual.STATUSES,
    findOne: () => ({ lean: async () => null }),
  };
});

const app = require('../app');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Activity = require('../models/Activity');
const notificationService = require('../services/notification.service');
const scoringService = require('../services/scoring.service');

const seedUser = (role) => {
  const user = {
    _id: mockNextId('user'),
    name: role,
    email: `${role.toLowerCase().replace(/\s+/g, '')}@mp.in`,
    role,
    status: 'active',
    team: null,
  };
  mockUsers.push(user);
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  return { user, token };
};

describe('Step 6: Buying Intent Scoring Engine', () => {
  let company;
  let contact;
  let managerAuth;
  let repAuth;

  beforeEach(async () => {
    mockUsers.length = 0;
    mockCompanies.length = 0;
    mockContacts.length = 0;
    mockActivities.length = 0;
    mockSeq = 1;

    managerAuth = seedUser('Sales Manager');
    repAuth = seedUser('Sales Representative');

    company = await Company.create({
      name: 'Acme India',
      industry: 'SaaS',
      employeeCount: 150,
      size: 'Medium',
    });
    contact = await Contact.create({
      company: company._id,
      name: 'Priya Nair',
      email: 'priya@acme.in',
      jobTitle: 'VP Ops',
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('has compound Activity index { company: 1, occurredAt: -1, sessionId: 1 }', () => {
    const indexes = Activity.schema.indexes();
    expect(indexes.some(([f]) => f.company === 1 && f.occurredAt === -1 && f.sessionId === 1)).toBe(
      true
    );
  });

  it('weights all 5 activity types, updates pointsAwarded, and reaches 80 High intent', async () => {
    const events = [
      { id: 'w1', type: 'homepage_visit', expected: 5 },
      { id: 'w2', type: 'product_visit', expected: 10 },
      { id: 'w3', type: 'pricing_visit', expected: 20 },
      { id: 'w4', type: 'brochure_download', expected: 15 },
      { id: 'w5', type: 'contact_form', expected: 30 },
    ];

    for (const ev of events) {
      await request(app).post('/api/activities/track').send({
        activityId: ev.id,
        type: ev.type,
        sessionId: 'sess-single',
        anonymousVisitorId: 'anon-1',
        email: contact.email,
      });
    }

    for (const ev of events) {
      const saved = mockActivities.find((a) => a.activityId === ev.id);
      expect(saved.pointsAwarded).toBe(ev.expected);
    }

    const updatedCo = mockCompanies.find((c) => String(c._id) === String(company._id));
    expect(updatedCo.intentScore).toBe(80);
    expect(updatedCo.scoreBreakdown).toMatchObject({
      homepage_visit: 5,
      product_visit: 10,
      pricing_visit: 20,
      brochure_download: 15,
      contact_form: 30,
      repeat_visit_bonus: 0,
      rawTotal: 80,
    });
  });

  it('awards 0 to anonymous activities and retroactively scores on identify', async () => {
    await request(app).post('/api/activities/track').send({
      activityId: 'anon-1',
      type: 'product_visit',
      sessionId: 'sess-retro',
      anonymousVisitorId: 'anon-retro',
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'anon-2',
      type: 'pricing_visit',
      sessionId: 'sess-retro',
      anonymousVisitorId: 'anon-retro',
    });

    expect(mockActivities.every((a) => a.pointsAwarded === 0)).toBe(true);
    expect(mockCompanies[0].intentScore).toBe(0);

    await request(app).post('/api/activities/identify').send({
      email: contact.email,
      sessionId: 'sess-retro',
      anonymousVisitorId: 'anon-retro',
    });

    expect(mockActivities.find((a) => a.activityId === 'anon-1').pointsAwarded).toBe(10);
    expect(mockActivities.find((a) => a.activityId === 'anon-2').pointsAwarded).toBe(20);
    expect(mockCompanies[0].intentScore).toBe(30);
  });

  it('awards +10 repeat-visit bonus once for 3+ distinct sessions within 7 days only', async () => {
    // 3 homepage_visit events in SAME session -> deduplicated to 1x +5 and NO bonus
    for (let i = 1; i <= 3; i += 1) {
      await request(app)
        .post('/api/activities/track')
        .send({
          activityId: `same-${i}`,
          type: 'homepage_visit',
          sessionId: 'same-sess',
          anonymousVisitorId: 'anon-s',
          email: contact.email,
        });
    }
    expect(mockCompanies[0].intentScore).toBe(5);
    expect(mockCompanies[0].scoreBreakdown.repeat_visit_bonus).toBe(0);

    // Create second company with 3 sessions spread > 7 days -> NO bonus (3 * 5 = 15)
    const oldCo = await Company.create({
      name: 'Slow Co',
      industry: 'Retail',
      employeeCount: 40,
      size: 'Small',
    });
    await Contact.create({ company: oldCo._id, name: 'Bob', email: 'bob@slow.in' });

    await request(app).post('/api/activities/track').send({
      activityId: 'old-1',
      type: 'homepage_visit',
      sessionId: 's-day0',
      anonymousVisitorId: 'anon-old',
      email: 'bob@slow.in',
      occurredAt: '2026-11-20T10:00:00.000Z',
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'old-2',
      type: 'homepage_visit',
      sessionId: 's-day2',
      anonymousVisitorId: 'anon-old',
      email: 'bob@slow.in',
      occurredAt: '2026-11-22T10:00:00.000Z',
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'old-3',
      type: 'homepage_visit',
      sessionId: 's-day12',
      anonymousVisitorId: 'anon-old',
      email: 'bob@slow.in',
      occurredAt: '2026-12-05T10:00:00.000Z',
    });
    const slowUpdated = mockCompanies.find((c) => String(c._id) === String(oldCo._id));
    expect(slowUpdated.intentScore).toBe(15);
    expect(slowUpdated.scoreBreakdown.repeat_visit_bonus).toBe(0);

    // Back to Acme India: add 2 more distinct sessions within 7 days (total 3 sessions) -> +10 once!
    await request(app).post('/api/activities/track').send({
      activityId: 'sess-2',
      type: 'homepage_visit',
      sessionId: 'sess-b',
      anonymousVisitorId: 'anon-s',
      email: contact.email,
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'sess-3',
      type: 'homepage_visit',
      sessionId: 'sess-c',
      anonymousVisitorId: 'anon-s',
      email: contact.email,
    });
    expect(mockCompanies[0].scoreBreakdown.repeat_visit_bonus).toBe(10);
    expect(mockCompanies[0].intentScore).toBe(25); // 3*5 + 10 bonus

    // 4th and 5th distinct sessions do NOT add another +10 bonus
    await request(app).post('/api/activities/track').send({
      activityId: 'sess-4',
      type: 'homepage_visit',
      sessionId: 'sess-d',
      anonymousVisitorId: 'anon-s',
      email: contact.email,
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'sess-5',
      type: 'homepage_visit',
      sessionId: 'sess-e',
      anonymousVisitorId: 'anon-s',
      email: contact.email,
    });
    expect(mockCompanies[0].scoreBreakdown.repeat_visit_bonus).toBe(10);
    expect(mockCompanies[0].intentScore).toBe(35); // 5*5 + 10 bonus
  });

  it('scores page-view types at most once per sessionId while scoring new sessions again', async () => {
    await request(app).post('/api/activities/track').send({
      activityId: 'pv-1',
      type: 'pricing_visit',
      sessionId: 'sess-pv-1',
      anonymousVisitorId: 'anon-pv',
      email: contact.email,
    });
    // Reload / revisit pricing within same session -> 0 points
    await request(app).post('/api/activities/track').send({
      activityId: 'pv-2',
      type: 'pricing_visit',
      sessionId: 'sess-pv-1',
      anonymousVisitorId: 'anon-pv',
      email: contact.email,
    });
    // Different page type in same session -> +10
    await request(app).post('/api/activities/track').send({
      activityId: 'pv-3',
      type: 'product_visit',
      sessionId: 'sess-pv-1',
      anonymousVisitorId: 'anon-pv',
      email: contact.email,
    });
    // Same pricing page in a NEW session -> +20 again
    await request(app).post('/api/activities/track').send({
      activityId: 'pv-4',
      type: 'pricing_visit',
      sessionId: 'sess-pv-2',
      anonymousVisitorId: 'anon-pv',
      email: contact.email,
    });

    expect(mockActivities.find((a) => a.activityId === 'pv-1').pointsAwarded).toBe(20);
    expect(mockActivities.find((a) => a.activityId === 'pv-2').pointsAwarded).toBe(0);
    expect(mockActivities.find((a) => a.activityId === 'pv-3').pointsAwarded).toBe(10);
    expect(mockActivities.find((a) => a.activityId === 'pv-4').pointsAwarded).toBe(20);
    expect(mockCompanies[0].intentScore).toBe(50);
    expect(mockCompanies[0].scoreBreakdown).toMatchObject({
      pricing_visit: 40,
      product_visit: 10,
      rawTotal: 50,
    });
  });

  it('caps score at 100 while preserving rawTotal and triggers high-intent hook once at 70+', async () => {
    const highIntentSpy = jest
      .spyOn(notificationService, 'onHighIntentCompany')
      .mockResolvedValue(undefined);

    // 2 contact_form (60) -> still under 70
    for (let i = 1; i <= 2; i += 1) {
      await request(app)
        .post('/api/activities/track')
        .send({
          activityId: `cap-${i}`,
          type: 'contact_form',
          sessionId: 'sess-cap',
          anonymousVisitorId: 'anon-cap',
          email: contact.email,
        });
    }
    expect(mockCompanies[0].intentScore).toBe(60);
    expect(mockCompanies[0].highIntentNotified).toBe(false);
    expect(highIntentSpy).not.toHaveBeenCalled();

    // +15 brochure_download -> 75 (>=70), triggers once
    await request(app).post('/api/activities/track').send({
      activityId: 'cap-3',
      type: 'brochure_download',
      sessionId: 'sess-cap',
      anonymousVisitorId: 'anon-cap',
      email: contact.email,
    });
    expect(mockCompanies[0].intentScore).toBe(75);
    expect(mockCompanies[0].highIntentNotified).toBe(true);
    expect(highIntentSpy).toHaveBeenCalledTimes(1);

    // +60 more -> rawTotal 135, capped at 100, hook NOT re-fired
    await request(app).post('/api/activities/track').send({
      activityId: 'cap-4',
      type: 'contact_form',
      sessionId: 'sess-cap',
      anonymousVisitorId: 'anon-cap',
      email: contact.email,
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'cap-5',
      type: 'contact_form',
      sessionId: 'sess-cap',
      anonymousVisitorId: 'anon-cap',
      email: contact.email,
    });
    expect(mockCompanies[0].intentScore).toBe(100);
    expect(mockCompanies[0].scoreBreakdown.rawTotal).toBe(135);
    expect(highIntentSpy).toHaveBeenCalledTimes(1);

    // Monotonicity: even if score was higher previously, recalculate never drops it
    mockCompanies[0].intentScore = 100;
    mockActivities.pop();
    mockActivities.pop();

    const repBlocked = await request(app)
      .post(`/api/companies/${company._id}/recalculate-score`)
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(repBlocked.status).toBe(403);

    const recalcRes = await request(app)
      .post(`/api/companies/${company._id}/recalculate-score`)
      .set('Authorization', `Bearer ${managerAuth.token}`);
    expect(recalcRes.status).toBe(200);
    expect(recalcRes.body.data).toMatchObject({
      intentScore: 100,
      tier: 'High',
      repeatBonusAwarded: false,
      highIntentTriggered: false,
    });
  });

  it('serializes concurrent calculateCompanyScore calls per company without downward overwrite', async () => {
    await Activity.create({
      activityId: 'conc-1',
      company: company._id,
      type: 'product_visit',
      sessionId: 'sess-conc',
      anonymousVisitorId: 'anon-conc',
      occurredAt: new Date('2026-12-05T10:00:00Z'),
      pointsAwarded: 0,
    });

    const origUpdateMany = Activity.updateMany.bind(Activity);
    let releaseFirst;
    const firstBlocked = new Promise((resolve) => {
      releaseFirst = resolve;
    });
    let callCount = 0;

    jest.spyOn(Activity, 'updateMany').mockImplementation(async (...args) => {
      callCount += 1;
      const res = await origUpdateMany(...args);
      if (callCount === 1) {
        await firstBlocked;
      }
      return res;
    });

    const p1 = scoringService.calculateCompanyScore(company._id);
    await new Promise((r) => setTimeout(r, 15));

    await Activity.create({
      activityId: 'conc-2',
      company: company._id,
      type: 'pricing_visit',
      sessionId: 'sess-conc',
      anonymousVisitorId: 'anon-conc',
      occurredAt: new Date('2026-12-05T10:01:00Z'),
      pointsAwarded: 0,
    });

    const p2 = scoringService.calculateCompanyScore(company._id);
    await new Promise((r) => setTimeout(r, 25));
    releaseFirst();

    await Promise.all([p1, p2]);
    expect(mockCompanies[0].intentScore).toBe(30);
  });
});
