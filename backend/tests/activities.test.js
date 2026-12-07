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
      if ('$nin' in val) return !val.$nin.map(String).includes(String(item[key]));
      if ('$ne' in val) {
        return val.$ne === null
          ? item[key] !== null && item[key] !== undefined
          : String(item[key]) !== String(val.$ne);
      }
      return true;
    }
    if (val instanceof RegExp) return val.test(String(item[key] || ''));
    if (val === null) return item[key] === null || item[key] === undefined;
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

const mockPopulateActivity = (item, pops = []) => {
  if (!item) return null;
  const out = { ...item };
  for (const pop of pops) {
    const p = typeof pop === 'string' ? pop : pop.path;
    if (p === 'company' && out.company) {
      const c = mockCompanies.find((x) => String(x._id) === String(out.company));
      out.company = c ? { _id: c._id, name: c.name, size: c.size } : null;
    }
    if (p === 'contact' && out.contact) {
      const ct = mockContacts.find((x) => String(x._id) === String(out.contact));
      out.contact = ct
        ? { _id: ct._id, name: ct.name, email: ct.email, jobTitle: ct.jobTitle }
        : null;
    }
  }
  return out;
};

const mockListQuery = (collection, filter) => {
  const state = { sortSpec: null, skipN: 0, limitN: 0, pops: [] };
  const exec = async () => {
    let items = collection.filter((x) => mockMatches(x, filter));
    if (state.sortSpec) items = mockApplySort(items, state.sortSpec);
    if (state.skipN) items = items.slice(state.skipN);
    if (state.limitN) items = items.slice(0, state.limitN);
    return items.map((item) => mockPopulateActivity(item, state.pops));
  };
  const q = {
    populate(p) {
      state.pops.push(p);
      return q;
    },
    sort(s) {
      state.sortSpec = s;
      return q;
    },
    skip(n) {
      state.skipN = n;
      return q;
    },
    limit(n) {
      state.limitN = n;
      return q;
    },
    select() {
      return q;
    },
    lean() {
      return q;
    },
    then(res, rej) {
      return exec().then(res, rej);
    },
    catch(rej) {
      return exec().catch(rej);
    },
  };
  return q;
};

const mockOneQuery = (collection, matcher) => {
  const state = { sortSpec: null, pops: [] };
  const exec = async () => {
    let candidates = collection.filter(matcher);
    if (state.sortSpec) candidates = mockApplySort(candidates, state.sortSpec);
    const rec = candidates[0] || null;
    return rec ? mockPopulateActivity(rec, state.pops) : null;
  };
  const q = {
    populate(p) {
      state.pops.push(p);
      return q;
    },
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
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockCompanies.push(doc);
      return doc;
    },
    findById(id) {
      return mockOneQuery(mockCompanies, (c) => String(c._id) === String(id));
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
      return doc;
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
      if (mockActivities.some((a) => a.activityId === data.activityId)) {
        const dup = new Error('Duplicate activityId');
        dup.code = 11000;
        dup.keyValue = { activityId: data.activityId };
        throw dup;
      }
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
    async countDocuments(filter = {}) {
      return mockActivities.filter((a) => mockMatches(a, filter)).length;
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
const Activity = require('../models/Activity');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const scoringService = require('../services/scoring.service');

const seedUser = (role = 'Sales Representative') => {
  const user = {
    _id: mockNextId('user'),
    name: 'Asha Rep',
    email: 'asha@mp.in',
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

describe('Activity Model Schema & Indexes', () => {
  it('enforces unique activityId and required compound indexes', () => {
    const indexes = Activity.schema.indexes();
    expect(indexes.some(([f, o]) => f.activityId === 1 && o.unique)).toBe(true);
    expect(indexes.some(([f]) => f.company === 1 && f.occurredAt === -1)).toBe(true);
    expect(indexes.some(([f]) => f.sessionId === 1 && f.occurredAt === -1)).toBe(true);
    expect(indexes.some(([f]) => f.anonymousVisitorId === 1 && f.company === 1)).toBe(true);
    expect(indexes.some(([f]) => f.campaignTag === 1 && f.type === 1)).toBe(true);
  });
});

describe('Step 5: Activity Ingestion, Deduplication & Attribution', () => {
  let activeCo;
  let archivedCo;
  let activeContact;
  let archivedContact;
  let repAuth;

  beforeEach(async () => {
    mockUsers.length = 0;
    mockCompanies.length = 0;
    mockContacts.length = 0;
    mockActivities.length = 0;
    mockSeq = 1;

    repAuth = seedUser();
    activeCo = await Company.create({
      name: 'Acme India',
      industry: 'SaaS',
      employeeCount: 120,
      size: 'Medium',
    });
    archivedCo = await Company.create({
      name: 'Archived Corp',
      industry: 'Retail',
      employeeCount: 30,
      size: 'Small',
      archived: true,
    });
    activeContact = await Contact.create({
      company: activeCo._id,
      name: 'Priya Nair',
      email: 'priya@acme.in',
      jobTitle: 'VP Ops',
    });
    archivedContact = await Contact.create({
      company: archivedCo._id,
      name: 'Old Contact',
      email: 'old@archived.in',
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('tracks valid activity with matched Contact email and rejects invalid type or missing fields', async () => {
    const hookSpy = jest.spyOn(scoringService, 'onActivityRecorded').mockResolvedValue(undefined);

    const res = await request(app).post('/api/activities/track').send({
      activityId: 'evt-1001',
      type: 'homepage_visit',
      sessionId: 'sess-1',
      anonymousVisitorId: 'anon-1',
      email: 'PRIYA@ACME.IN',
      pageUrl: '/',
    });

    expect(res.status).toBe(201);
    expect(res.body.data.identified).toBe(true);
    expect(String(res.body.data.activity.company)).toBe(String(activeCo._id));
    expect(String(res.body.data.activity.contact)).toBe(String(activeContact._id));
    expect(hookSpy).toHaveBeenCalledTimes(1);

    const badType = await request(app).post('/api/activities/track').send({
      activityId: 'evt-1002',
      type: 'random_click',
      sessionId: 'sess-1',
      anonymousVisitorId: 'anon-1',
    });
    expect(badType.status).toBe(400);

    const missingIds = await request(app).post('/api/activities/track').send({
      type: 'homepage_visit',
    });
    expect(missingIds.status).toBe(400);
  });

  it('deduplicates repeated activityId idempotently without re-triggering hook', async () => {
    const hookSpy = jest.spyOn(scoringService, 'onActivityRecorded').mockResolvedValue(undefined);

    const payload = {
      activityId: 'evt-dup-1',
      type: 'pricing_visit',
      sessionId: 'sess-dup',
      anonymousVisitorId: 'anon-dup',
      email: 'priya@acme.in',
      pageUrl: '/pricing',
    };

    const first = await request(app).post('/api/activities/track').send(payload);
    expect(first.status).toBe(201);

    const second = await request(app).post('/api/activities/track').send(payload);
    expect(second.status).toBe(200);
    expect(second.body.data.deduplicated).toBe(true);
    expect(mockActivities).toHaveLength(1);
    expect(hookSpy).toHaveBeenCalledTimes(1);
  });

  it('stores anonymous activities and retroactively attributes them on form submit or identify', async () => {
    const r1 = await request(app).post('/api/activities/track').send({
      activityId: 'evt-a1',
      type: 'product_visit',
      sessionId: 'sess-anon-1',
      anonymousVisitorId: 'anon-99',
      pageUrl: '/products',
      occurredAt: '2026-12-06T10:00:00.000Z',
    });
    expect(r1.status).toBe(201);
    expect(r1.body.data.identified).toBe(false);
    expect(r1.body.data.activity.company).toBeNull();

    const r2 = await request(app).post('/api/activities/track').send({
      activityId: 'evt-a2',
      type: 'pricing_visit',
      sessionId: 'sess-anon-1',
      anonymousVisitorId: 'anon-99',
      pageUrl: '/pricing',
      occurredAt: '2026-12-06T10:05:00.000Z',
    });
    expect(r2.status).toBe(201);

    const r3 = await request(app)
      .post('/api/activities/track')
      .send({
        activityId: 'evt-a3',
        type: 'contact_form',
        sessionId: 'sess-anon-1',
        anonymousVisitorId: 'anon-99',
        email: 'priya@acme.in',
        campaignTag: 'q1-erp',
        pageUrl: '/contact',
        metadata: { plan: 'Medium' },
        occurredAt: '2026-12-06T10:10:00.000Z',
      });
    expect(r3.status).toBe(201);
    expect(r3.body.data.identified).toBe(true);

    // All 3 events in session are now linked to Acme India & Priya
    expect(mockActivities.every((a) => String(a.company) === String(activeCo._id))).toBe(true);
    expect(mockActivities.every((a) => String(a.contact) === String(activeContact._id))).toBe(true);

    // Unknown email stays anonymous without failing
    const unknownRes = await request(app).post('/api/activities/track').send({
      activityId: 'evt-stranger',
      type: 'contact_form',
      sessionId: 'sess-stranger',
      anonymousVisitorId: 'anon-stranger',
      email: 'stranger@unknown-domain.com',
      pageUrl: '/contact',
    });
    expect(unknownRes.status).toBe(201);
    expect(unknownRes.body.data.identified).toBe(false);
    expect(unknownRes.body.data.activity.company).toBeNull();

    // Archived company's contact is not attributed
    const archIdRes = await request(app).post('/api/activities/identify').send({
      email: archivedContact.email,
      sessionId: 'sess-arch',
      anonymousVisitorId: 'anon-arch',
    });
    expect(archIdRes.status).toBe(200);
    expect(archIdRes.body.data.identified).toBe(false);
  });

  it('supports identify endpoint and paginated newest-first company & global activity endpoints', async () => {
    await request(app).post('/api/activities/track').send({
      activityId: 'evt-t1',
      type: 'homepage_visit',
      sessionId: 'sess-t',
      anonymousVisitorId: 'anon-t',
      occurredAt: '2026-12-05T09:00:00.000Z',
    });

    const idRes = await request(app).post('/api/activities/identify').send({
      email: 'priya@acme.in',
      sessionId: 'sess-t',
      anonymousVisitorId: 'anon-t',
    });
    expect(idRes.status).toBe(200);
    expect(idRes.body.data).toMatchObject({
      identified: true,
      contactName: 'Priya Nair',
      companyName: 'Acme India',
    });

    await request(app).post('/api/activities/track').send({
      activityId: 'evt-t2',
      type: 'brochure_download',
      sessionId: 'sess-t',
      anonymousVisitorId: 'anon-t',
      campaignTag: 'winter-erp',
      occurredAt: '2026-12-06T09:00:00.000Z',
    });

    const unauth = await request(app).get(`/api/companies/${activeCo._id}/activities`);
    expect(unauth.status).toBe(401);

    const timeline = await request(app)
      .get(`/api/companies/${activeCo._id}/activities?page=1&limit=10`)
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(timeline.status).toBe(200);
    expect(timeline.body.data.activities.map((a) => a.activityId)).toEqual(['evt-t2', 'evt-t1']);
    expect(timeline.body.data.activities[0].contact.name).toBe('Priya Nair');

    const globalFeed = await request(app)
      .get('/api/activities?identifiedOnly=true&campaignTag=WINTER-ERP')
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(globalFeed.status).toBe(200);
    expect(globalFeed.body.data.activities).toHaveLength(1);
    expect(globalFeed.body.data.activities[0].activityId).toBe('evt-t2');
  });
});
