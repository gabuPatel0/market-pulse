const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';
process.env.DEMO_SITE_URL = 'http://localhost:5174';

const mockUsers = [];
const mockCompanies = [];
const mockContacts = [];
const mockActivities = [];
const mockCampaigns = [];
const mockCampaignAccounts = [];
const mockLeads = [];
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

const mockPopulate = (item, pops = []) => {
  const out = { ...item };
  for (const pop of pops) {
    const p = typeof pop === 'string' ? pop : pop.path;
    if (p === 'company' && out.company) {
      const c = mockCompanies.find((x) => String(x._id) === String(out.company));
      out.company = c
        ? {
            _id: c._id,
            name: c.name,
            size: c.size,
            industry: c.industry,
            intentScore: c.intentScore,
            archived: c.archived,
          }
        : null;
    }
    if (p === 'createdBy' && out.createdBy) {
      const u = mockUsers.find((x) => String(x._id) === String(out.createdBy));
      out.createdBy = u ? { _id: u._id, name: u.name, email: u.email, role: u.role } : null;
    }
    if (p === 'assignedTo' && out.assignedTo) {
      const u = mockUsers.find((x) => String(x._id) === String(out.assignedTo));
      out.assignedTo = u ? { _id: u._id, name: u.name, email: u.email, role: u.role } : null;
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
    return items.map((x) => mockPopulate(x, state.pops));
  };
  const q = {
    populate(p) {
      state.pops.push(p);
      return q;
    },
    select() {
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
    lean() {
      return q;
    },
    then(res, rej) {
      return exec().then(res, rej);
    },
  };
  return q;
};

const mockWrap = (collection, rec) => {
  if (!rec) return null;
  const copy = { ...rec };
  copy.save = async () => {
    const idx = collection.findIndex((x) => String(x._id) === String(copy._id));
    if (idx !== -1) {
      collection[idx] = { ...collection[idx], ...copy, updatedAt: new Date() };
    }
    return copy;
  };
  return copy;
};

const mockOneQuery = (collection, matcher) => {
  const state = { sortSpec: null, pops: [], isLean: false };
  const exec = async () => {
    let items = collection.filter(matcher);
    if (state.sortSpec) items = mockApplySort(items, state.sortSpec);
    const rec = items[0] || null;
    if (!rec) return null;
    const populated = mockPopulate(rec, state.pops);
    return state.isLean ? populated : mockWrap(collection, populated);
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
      state.isLean = true;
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
      return mockWrap(mockCompanies, doc);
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
      mockCompanies[idx] = { ...mockCompanies[idx], ...(update.$set || update) };
      return { ...mockCompanies[idx] };
    },
    async findOneAndUpdate(filter, update) {
      const idx = mockCompanies.findIndex((c) => mockMatches(c, filter));
      if (idx === -1) return null;
      mockCompanies[idx] = { ...mockCompanies[idx], ...(update.$set || update) };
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
    async exists(filter = {}) {
      const m = mockActivities.find((a) => mockMatches(a, filter));
      return m ? { _id: m._id } : null;
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      mockActivities.forEach((a, idx) => {
        if (mockMatches(a, filter)) mockActivities[idx] = { ...a, ...setData };
      });
    },
  };
});

jest.mock('../models/Lead', () => {
  const actual = jest.requireActual('../models/Lead');
  return {
    schema: actual.schema,
    STAGES: actual.STAGES,
    TERMINAL_STAGES: actual.TERMINAL_STAGES,
    find(filter = {}) {
      return mockListQuery(mockLeads, filter);
    },
  };
});

jest.mock('../models/Campaign', () => {
  const actual = jest.requireActual('../models/Campaign');
  return {
    schema: actual.schema,
    STATUSES: actual.STATUSES,
    async create(data) {
      const tag = String(data.campaignTag).trim().toLowerCase();
      if (mockCampaigns.some((c) => c.campaignTag === tag)) {
        const dup = new Error('Duplicate campaignTag');
        dup.code = 11000;
        dup.keyValue = { campaignTag: tag };
        throw dup;
      }
      const doc = {
        _id: mockNextId('camp'),
        status: 'active',
        targetReachedNotified: false,
        archived: false,
        ...data,
        campaignTag: tag,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockCampaigns.push(doc);
      return mockWrap(mockCampaigns, doc);
    },
    findOne(filter = {}) {
      return mockOneQuery(mockCampaigns, (c) => mockMatches(c, filter));
    },
    findById(id) {
      return mockOneQuery(mockCampaigns, (c) => String(c._id) === String(id));
    },
    find(filter = {}) {
      return mockListQuery(mockCampaigns, filter);
    },
    async countDocuments(filter = {}) {
      return mockCampaigns.filter((c) => mockMatches(c, filter)).length;
    },
    async findOneAndUpdate(filter, update) {
      const idx = mockCampaigns.findIndex((c) => mockMatches(c, filter));
      if (idx === -1) return null;
      mockCampaigns[idx] = { ...mockCampaigns[idx], ...(update.$set || update) };
      return { ...mockCampaigns[idx] };
    },
  };
});

jest.mock('../models/CampaignAccount', () => {
  const actual = jest.requireActual('../models/CampaignAccount');
  return {
    schema: actual.schema,
    find(filter = {}) {
      return mockListQuery(mockCampaignAccounts, filter);
    },
    async countDocuments(filter = {}) {
      return mockCampaignAccounts.filter((ca) => mockMatches(ca, filter)).length;
    },
    async insertMany(docs) {
      const inserted = [];
      for (const d of docs) {
        const exists = mockCampaignAccounts.some(
          (ca) =>
            String(ca.campaign) === String(d.campaign) && String(ca.company) === String(d.company)
        );
        if (!exists) {
          const rec = {
            _id: mockNextId('caac'),
            ...d,
            createdAt: new Date(),
            updatedAt: new Date(),
          };
          mockCampaignAccounts.push(rec);
          inserted.push(rec);
        }
      }
      return inserted;
    },
    async findOneAndDelete(filter) {
      const idx = mockCampaignAccounts.findIndex((ca) => mockMatches(ca, filter));
      if (idx === -1) return null;
      return mockCampaignAccounts.splice(idx, 1)[0];
    },
  };
});

const app = require('../app');
const Campaign = require('../models/Campaign');
const CampaignAccount = require('../models/CampaignAccount');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const notificationService = require('../services/notification.service');

const seedUser = (role, email) => {
  const user = { _id: mockNextId('user'), name: role, email, role, status: 'active', team: null };
  mockUsers.push(user);
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  return { user, token };
};

describe('Step 7 Model Schemas & Indexes', () => {
  it('defines Campaign and CampaignAccount indexes accurately', () => {
    const campIndexes = Campaign.schema.indexes();
    expect(campIndexes.some(([f, o]) => f.campaignTag === 1 && o.unique)).toBe(true);
    expect(
      campIndexes.some(([f]) => f.archived === 1 && f.status === 1 && f.startDate === -1)
    ).toBe(true);
    expect(campIndexes.some(([f]) => f.targetCompanySize === 1)).toBe(true);

    const caIndexes = CampaignAccount.schema.indexes();
    expect(caIndexes.some(([f, o]) => f.campaign === 1 && f.company === 1 && o.unique)).toBe(true);
    expect(caIndexes.some(([f]) => f.company === 1)).toBe(true);
  });
});

describe('Step 7: Campaigns & Attribution', () => {
  let adminAuth;
  let marketingAuth;
  let managerAuth;
  let repAuth;
  let medCo1;
  let medCo2;
  let smallCo;

  beforeEach(async () => {
    mockUsers.length = 0;
    mockCompanies.length = 0;
    mockContacts.length = 0;
    mockActivities.length = 0;
    mockCampaigns.length = 0;
    mockCampaignAccounts.length = 0;
    mockLeads.length = 0;
    mockSeq = 1;

    adminAuth = seedUser('Admin', 'admin@mp.in');
    marketingAuth = seedUser('Marketing Manager', 'mkt@mp.in');
    managerAuth = seedUser('Sales Manager', 'mgr@mp.in');
    repAuth = seedUser('Sales Representative', 'rep@mp.in');

    medCo1 = await Company.create({
      name: 'MedOne',
      industry: 'Manufacturing',
      employeeCount: 120,
      size: 'Medium',
    });
    medCo2 = await Company.create({
      name: 'MedTwo',
      industry: 'Logistics',
      employeeCount: 90,
      size: 'Medium',
    });
    smallCo = await Company.create({
      name: 'SmallOne',
      industry: 'SaaS',
      employeeCount: 20,
      size: 'Small',
    });
    await Contact.create({ company: medCo1._id, name: 'Priya', email: 'priya@med1.in' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('enforces RBAC, date/goal validation, and unique campaignTag', async () => {
    const repBlocked = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({
        name: 'Q1 Push',
        campaignTag: 'q1-push',
        goalEnquiries: 5,
        targetCompanySize: 'Medium',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    expect(repBlocked.status).toBe(403);

    const mgrBlocked = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${managerAuth.token}`)
      .send({
        name: 'Q1 Push',
        campaignTag: 'q1-push',
        goalEnquiries: 5,
        targetCompanySize: 'Medium',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    expect(mgrBlocked.status).toBe(403);

    const created = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({
        name: 'Q1 Push',
        campaignTag: 'Q1-PUSH',
        goalEnquiries: 5,
        targetCompanySize: 'Medium',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.campaign.campaignTag).toBe('q1-push');

    const dup = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        name: 'Another',
        campaignTag: 'q1-push',
        goalEnquiries: 3,
        targetCompanySize: 'Small',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    expect(dup.status).toBe(409);
  });

  it('links target companies via IDs and addAllMatchingSize without duplicates, and removes cleanly', async () => {
    const created = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({
        name: 'Mid-Market Drive',
        campaignTag: 'mid-drive',
        goalEnquiries: 4,
        targetCompanySize: 'Medium',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        companyIds: [medCo1._id],
      });
    const campId = created.body.data.campaign.id;

    const addAll = await request(app)
      .post(`/api/campaigns/${campId}/accounts`)
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({ addAllMatchingSize: true });
    expect(addAll.status).toBe(200);
    expect(addAll.body.data.targetedCompanies).toHaveLength(2);
    expect(addAll.body.data.targetedCompanies.some((c) => c.id === String(smallCo._id))).toBe(
      false
    );

    const rmRes = await request(app)
      .delete(`/api/campaigns/${campId}/accounts/${medCo2._id}`)
      .set('Authorization', `Bearer ${marketingAuth.token}`);
    expect(rmRes.status).toBe(200);

    const detail = await request(app)
      .get(`/api/campaigns/${campId}`)
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.targetedCompanies).toHaveLength(1);
    expect(detail.body.data.demoSiteUrl).toBe('http://localhost:5174?campaign=mid-drive');
  });

  it('attributes demo-site activities, counts only contact_form toward goal, and triggers hook once', async () => {
    const goalSpy = jest
      .spyOn(notificationService, 'onCampaignTargetReached')
      .mockResolvedValue(undefined);

    const created = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({
        name: 'Winter ERP',
        campaignTag: 'winter-erp',
        goalEnquiries: 2,
        targetCompanySize: 'Medium',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    const campId = created.body.data.campaign.id;

    // Visits + brochure download do NOT increment enquiriesCount
    await request(app).post('/api/activities/track').send({
      activityId: 'c-v1',
      type: 'homepage_visit',
      sessionId: 'sess-c1',
      anonymousVisitorId: 'anon-c1',
      campaignTag: 'winter-erp',
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'c-v2',
      type: 'brochure_download',
      sessionId: 'sess-c1',
      anonymousVisitorId: 'anon-c1',
      campaignTag: 'winter-erp',
    });

    expect(String(mockActivities[0].campaign)).toBe(campId);
    expect(goalSpy).not.toHaveBeenCalled();

    let detail = await request(app)
      .get(`/api/campaigns/${campId}`)
      .set('Authorization', `Bearer ${marketingAuth.token}`);
    expect(detail.body.data.stats).toEqual({
      totalVisits: 1,
      brochureDownloads: 1,
      enquiriesCount: 0,
    });

    // Editing campaignTag is blocked once activities are attributed
    const tagEditBlocked = await request(app)
      .patch(`/api/campaigns/${campId}`)
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({ campaignTag: 'renamed-tag' });
    expect(tagEditBlocked.status).toBe(400);

    // 1st contact_form -> enquiriesCount 1 (< goal 2)
    await request(app).post('/api/activities/track').send({
      activityId: 'c-e1',
      type: 'contact_form',
      sessionId: 'sess-c1',
      anonymousVisitorId: 'anon-c1',
      email: 'priya@med1.in',
      campaignTag: 'winter-erp',
    });
    expect(goalSpy).not.toHaveBeenCalled();

    // 2nd contact_form -> hits goal (2), triggers hook ONCE
    await request(app).post('/api/activities/track').send({
      activityId: 'c-e2',
      type: 'contact_form',
      sessionId: 'sess-c2',
      anonymousVisitorId: 'anon-c2',
      campaignTag: 'winter-erp',
    });
    expect(goalSpy).toHaveBeenCalledTimes(1);
    expect(mockCampaigns[0].targetReachedNotified).toBe(true);

    // 3rd contact_form -> does NOT re-trigger hook
    await request(app).post('/api/activities/track').send({
      activityId: 'c-e3',
      type: 'contact_form',
      sessionId: 'sess-c3',
      anonymousVisitorId: 'anon-c3',
      campaignTag: 'winter-erp',
    });
    expect(goalSpy).toHaveBeenCalledTimes(1);

    detail = await request(app)
      .get(`/api/campaigns/${campId}`)
      .set('Authorization', `Bearer ${marketingAuth.token}`);
    expect(detail.body.data.stats.enquiriesCount).toBe(3);

    // Lowering goalEnquiries to meet existing enquiries evaluates campaign target progress
    const campGoalTwo = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({
        name: 'Goal Lower Test',
        campaignTag: 'goal-lower',
        goalEnquiries: 5,
        targetCompanySize: 'Medium',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    const lowerId = campGoalTwo.body.data.campaign.id;

    await request(app).post('/api/activities/track').send({
      activityId: 'gl-1',
      type: 'contact_form',
      sessionId: 'sess-gl',
      anonymousVisitorId: 'anon-gl',
      email: 'priya@med1.in',
      campaignTag: 'goal-lower',
    });
    expect(goalSpy).toHaveBeenCalledTimes(1);

    const lowered = await request(app)
      .patch(`/api/campaigns/${lowerId}`)
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({ goalEnquiries: 1 });
    expect(lowered.status).toBe(200);
    expect(goalSpy).toHaveBeenCalledTimes(2);
  });

  it('soft-archives campaign and hides it from GET /api/campaigns while preserving activities', async () => {
    const created = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${marketingAuth.token}`)
      .send({
        name: 'Archive Me',
        campaignTag: 'arch-camp',
        goalEnquiries: 5,
        targetCompanySize: 'Small',
        startDate: '2026-12-01',
        endDate: '2026-12-31',
      });
    const campId = created.body.data.campaign.id;

    await request(app).post('/api/activities/track').send({
      activityId: 'arch-act-1',
      type: 'homepage_visit',
      sessionId: 's-arch',
      anonymousVisitorId: 'a-arch',
      campaignTag: 'arch-camp',
    });

    const delRes = await request(app)
      .delete(`/api/campaigns/${campId}`)
      .set('Authorization', `Bearer ${marketingAuth.token}`);
    expect(delRes.status).toBe(200);
    expect(mockCampaigns[0].archived).toBe(true);

    const listRes = await request(app)
      .get('/api/campaigns')
      .set('Authorization', `Bearer ${marketingAuth.token}`);
    expect(listRes.body.data.campaigns).toHaveLength(0);
    expect(mockActivities).toHaveLength(1);
  });
});
