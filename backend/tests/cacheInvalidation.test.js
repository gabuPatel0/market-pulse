const http = require('http');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { io: ioClient } = require('socket.io-client');

process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const mockUsers = [];
const mockTeams = [];
const mockCompanies = [];
const mockContacts = [];
const mockActivities = [];
const mockCampaigns = [];
const mockCampaignAccounts = [];
const mockLeads = [];
const mockNotes = [];
const mockTasks = [];
const mockNotifications = [];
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
      if ('$gte' in val && !(new Date(item[key]) >= new Date(val.$gte))) return false;
      if ('$lte' in val && !(new Date(item[key]) <= new Date(val.$lte))) return false;
      if ('$lt' in val && !(new Date(item[key]) < new Date(val.$lt))) return false;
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
    if ((p === 'assignedTo' || p === 'createdBy' || p === 'author' || p === 'manager') && out[p]) {
      const u = mockUsers.find((x) => String(x._id) === String(out[p]));
      out[p] = u ? { _id: u._id, name: u.name, email: u.email, role: u.role } : null;
    }
    if (p === 'company' && out.company) {
      const c = mockCompanies.find((x) => String(x._id) === String(out.company));
      out.company = c
        ? {
            _id: c._id,
            name: c.name,
            size: c.size,
            industry: c.industry,
            intentScore: c.intentScore ?? 0,
            archived: Boolean(c.archived),
          }
        : null;
    }
    if (p === 'contact' && out.contact) {
      const ct = mockContacts.find((x) => String(x._id) === String(out.contact));
      out.contact = ct
        ? { _id: ct._id, name: ct.name, email: ct.email, jobTitle: ct.jobTitle }
        : null;
    }
    if (p === 'lead' && out.lead) {
      const l = mockLeads.find((x) => String(x._id) === String(out.lead));
      out.lead = l ? { _id: l._id, title: l.title, stage: l.stage } : null;
    }
    if (p === 'campaign' && out.campaign) {
      const cp = mockCampaigns.find((x) => String(x._id) === String(out.campaign));
      out.campaign = cp ? { _id: cp._id, name: cp.name, campaignTag: cp.campaignTag } : null;
    }
    if (p === 'stageHistory.changedBy' && Array.isArray(out.stageHistory)) {
      out.stageHistory = out.stageHistory.map((h) => {
        const u = mockUsers.find((x) => String(x._id) === String(h.changedBy));
        return {
          ...h,
          changedBy: u ? { _id: u._id, name: u.name, email: u.email, role: u.role } : h.changedBy,
        };
      });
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
  copy.toObject = () => ({ ...copy });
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
    select() {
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
    async create(data) {
      const now = new Date();
      const doc = { _id: mockNextId('user'), team: null, ...data, createdAt: now, updatedAt: now };
      mockUsers.push(doc);
      return mockWrap(mockUsers, doc);
    },
    findById(id) {
      return mockOneQuery(mockUsers, (u) => String(u._id) === String(id));
    },
    findOne(filter = {}) {
      return mockOneQuery(mockUsers, (u) => mockMatches(u, filter));
    },
    find(filter = {}) {
      return mockListQuery(mockUsers, filter);
    },
    async countDocuments(filter = {}) {
      return mockUsers.filter((u) => mockMatches(u, filter)).length;
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      mockUsers.forEach((u, idx) => {
        if (mockMatches(u, filter)) mockUsers[idx] = { ...u, ...setData, updatedAt: new Date() };
      });
    },
  };
});

jest.mock('../models/Team', () => {
  const actual = jest.requireActual('../models/Team');
  return {
    schema: actual.schema,
    async create(data) {
      const now = new Date();
      const doc = { _id: mockNextId('team'), ...data, createdAt: now, updatedAt: now };
      mockTeams.push(doc);
      return mockWrap(mockTeams, doc);
    },
    findById(id) {
      return mockOneQuery(mockTeams, (t) => String(t._id) === String(id));
    },
    findOne(filter = {}) {
      return mockOneQuery(mockTeams, (t) => mockMatches(t, filter));
    },
    find(filter = {}) {
      return mockListQuery(mockTeams, filter);
    },
    async exists(filter = {}) {
      const found = mockTeams.find((t) => mockMatches(t, filter));
      return found ? { _id: found._id } : null;
    },
    async findByIdAndDelete(id) {
      const idx = mockTeams.findIndex((t) => String(t._id) === String(id));
      return idx === -1 ? null : mockTeams.splice(idx, 1)[0];
    },
  };
});

jest.mock('../models/Company', () => {
  const actual = jest.requireActual('../models/Company');
  return {
    schema: actual.schema,
    SIZES: actual.SIZES,
    async create(data) {
      const now = new Date();
      const doc = {
        _id: mockNextId('comp'),
        archived: false,
        intentScore: 0,
        scoreBreakdown: {},
        highIntentNotified: false,
        ...data,
        createdAt: now,
        updatedAt: now,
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
      mockCompanies[idx] = {
        ...mockCompanies[idx],
        ...(update.$set || update),
        updatedAt: new Date(),
      };
      return { ...mockCompanies[idx] };
    },
    async findOneAndUpdate(filter, update) {
      const idx = mockCompanies.findIndex((c) => mockMatches(c, filter));
      if (idx === -1) return null;
      mockCompanies[idx] = {
        ...mockCompanies[idx],
        ...(update.$set || update),
        updatedAt: new Date(),
      };
      return { ...mockCompanies[idx] };
    },
  };
});

jest.mock('../models/Contact', () => {
  const actual = jest.requireActual('../models/Contact');
  return {
    schema: actual.schema,
    async create(data) {
      const now = new Date();
      const doc = {
        _id: mockNextId('cont'),
        ...data,
        email: String(data.email).trim().toLowerCase(),
        createdAt: now,
        updatedAt: now,
      };
      mockContacts.push(doc);
      return mockWrap(mockContacts, doc);
    },
    findOne(filter = {}) {
      return mockOneQuery(mockContacts, (c) => mockMatches(c, filter));
    },
    findById(id) {
      return mockOneQuery(mockContacts, (c) => String(c._id) === String(id));
    },
    find(filter = {}) {
      return mockListQuery(mockContacts, filter);
    },
    async findByIdAndDelete(id) {
      const idx = mockContacts.findIndex((c) => String(c._id) === String(id));
      return idx === -1 ? null : mockContacts.splice(idx, 1)[0];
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
    async exists(filter = {}) {
      const found = mockActivities.find((a) => mockMatches(a, filter));
      return found ? { _id: found._id } : null;
    },
    async countDocuments(filter = {}) {
      return mockActivities.filter((a) => mockMatches(a, filter)).length;
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      mockActivities.forEach((a, idx) => {
        if (mockMatches(a, filter)) mockActivities[idx] = { ...a, ...setData };
      });
    },
  };
});

jest.mock('../models/Campaign', () => {
  const actual = jest.requireActual('../models/Campaign');
  return {
    schema: actual.schema,
    STATUSES: actual.STATUSES,
    async create(data) {
      const now = new Date();
      const doc = {
        _id: mockNextId('camp'),
        status: 'active',
        targetReachedNotified: false,
        archived: false,
        ...data,
        createdAt: now,
        updatedAt: now,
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
    async insertMany(docs) {
      const inserted = docs.map((d) => {
        const rec = { _id: mockNextId('cacc'), ...d, createdAt: new Date(), updatedAt: new Date() };
        mockCampaignAccounts.push(rec);
        return rec;
      });
      return inserted;
    },
    async findOneAndDelete(filter) {
      const idx = mockCampaignAccounts.findIndex((a) => mockMatches(a, filter));
      return idx === -1 ? null : mockCampaignAccounts.splice(idx, 1)[0];
    },
  };
});

jest.mock('../models/Lead', () => {
  const actual = jest.requireActual('../models/Lead');
  return {
    schema: actual.schema,
    STAGES: actual.STAGES,
    TERMINAL_STAGES: actual.TERMINAL_STAGES,
    async create(data) {
      const now = new Date();
      const doc = {
        _id: mockNextId('lead'),
        contact: null,
        campaign: null,
        stage: 'New',
        valueManuallyAdjusted: false,
        source: 'Manual',
        stageHistory: [],
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      mockLeads.push(doc);
      return mockWrap(mockLeads, doc);
    },
    findById(id) {
      return mockOneQuery(mockLeads, (l) => String(l._id) === String(id));
    },
    find(filter = {}) {
      return mockListQuery(mockLeads, filter);
    },
    async exists(filter = {}) {
      const found = mockLeads.find((l) => mockMatches(l, filter));
      return found ? { _id: found._id } : null;
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      mockLeads.forEach((l, idx) => {
        if (mockMatches(l, filter)) mockLeads[idx] = { ...l, ...setData, updatedAt: new Date() };
      });
    },
    async findByIdAndDelete(id) {
      const idx = mockLeads.findIndex((l) => String(l._id) === String(id));
      return idx === -1 ? null : mockLeads.splice(idx, 1)[0];
    },
  };
});

jest.mock('../models/Note', () => {
  const actual = jest.requireActual('../models/Note');
  return {
    schema: actual.schema,
    TYPES: actual.TYPES,
    async create(data) {
      const now = new Date();
      const doc = { _id: mockNextId('note'), ...data, createdAt: now, updatedAt: now };
      mockNotes.push(doc);
      return mockWrap(mockNotes, doc);
    },
    findById(id) {
      return mockOneQuery(mockNotes, (n) => String(n._id) === String(id));
    },
    find(filter = {}) {
      return mockListQuery(mockNotes, filter);
    },
    async deleteMany(filter) {
      for (let i = mockNotes.length - 1; i >= 0; i -= 1) {
        if (mockMatches(mockNotes[i], filter)) mockNotes.splice(i, 1);
      }
    },
    async findByIdAndDelete(id) {
      const idx = mockNotes.findIndex((n) => String(n._id) === String(id));
      return idx === -1 ? null : mockNotes.splice(idx, 1)[0];
    },
  };
});

jest.mock('../models/Task', () => {
  const actual = jest.requireActual('../models/Task');
  return {
    schema: actual.schema,
    STATUSES: actual.STATUSES,
    async create(data) {
      const now = new Date();
      const doc = {
        _id: mockNextId('task'),
        company: null,
        lead: null,
        status: 'pending',
        dueSoonNotified: false,
        ...data,
        dueDate: new Date(data.dueDate),
        createdAt: now,
        updatedAt: now,
      };
      mockTasks.push(doc);
      return mockWrap(mockTasks, doc);
    },
    findById(id) {
      return mockOneQuery(mockTasks, (t) => String(t._id) === String(id));
    },
    find(filter = {}) {
      return mockListQuery(mockTasks, filter);
    },
    async findByIdAndDelete(id) {
      const idx = mockTasks.findIndex((t) => String(t._id) === String(id));
      return idx === -1 ? null : mockTasks.splice(idx, 1)[0];
    },
  };
});

jest.mock('../models/Notification', () => {
  const actual = jest.requireActual('../models/Notification');
  return {
    schema: actual.schema,
    TYPES: actual.TYPES,
    ENTITY_TYPES: actual.ENTITY_TYPES,
    async create(data) {
      const now = new Date();
      const doc = {
        _id: mockNextId('notf'),
        isRead: false,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      mockNotifications.push(doc);
      return mockWrap(mockNotifications, doc);
    },
    findById(id) {
      return mockOneQuery(mockNotifications, (n) => String(n._id) === String(id));
    },
    find(filter = {}) {
      return mockListQuery(mockNotifications, filter);
    },
    async countDocuments(filter = {}) {
      return mockNotifications.filter((n) => mockMatches(n, filter)).length;
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      let modifiedCount = 0;
      mockNotifications.forEach((n, idx) => {
        if (mockMatches(n, filter)) {
          mockNotifications[idx] = { ...n, ...setData, updatedAt: new Date() };
          modifiedCount += 1;
        }
      });
      return { modifiedCount };
    },
  };
});

const app = require('../app');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const { initSocket, emitCacheInvalidation } = require('../config/socket');
const notificationService = require('../services/notification.service');

const seedUser = (role, name, email, status = 'active', team = null) => {
  const user = { _id: mockNextId('user'), name, email, role, status, team };
  mockUsers.push(user);
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  return { user, token };
};

const connectClient = (url, token) =>
  new Promise((resolve, reject) => {
    const client = ioClient(url, { auth: { token }, reconnection: false });
    client.on('connect', () => resolve(client));
    client.on('connect_error', reject);
  });

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('AD-27: Real-time Socket.IO cache invalidation', () => {
  let server;
  let io;
  let url;
  let adminAuth;
  let managerAuth;
  let repAuth;
  let pendingUser;
  let company;
  let contact;

  beforeEach(async () => {
    mockUsers.length = 0;
    mockTeams.length = 0;
    mockCompanies.length = 0;
    mockContacts.length = 0;
    mockActivities.length = 0;
    mockCampaigns.length = 0;
    mockCampaignAccounts.length = 0;
    mockLeads.length = 0;
    mockNotes.length = 0;
    mockTasks.length = 0;
    mockNotifications.length = 0;
    mockSeq = 1;

    adminAuth = seedUser('Admin', 'Admin User', 'admin@mp.in');
    managerAuth = seedUser('Sales Manager', 'Vikram Manager', 'vikram@mp.in');
    repAuth = seedUser('Sales Representative', 'Asha Rep', 'asha@mp.in');
    pendingUser = seedUser(null, 'Pending User', 'pending@mp.in', 'pending').user;

    company = await Company.create({
      name: 'Acme India',
      industry: 'SaaS',
      employeeCount: 120,
      size: 'Medium',
    });
    contact = await Contact.create({
      company: company._id,
      name: 'Priya Nair',
      email: 'priya@acme.in',
    });

    server = http.createServer(app);
    io = initSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    url = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(async () => {
    if (io) io.close();
    if (server) await new Promise((resolve) => server.close(resolve));
  });

  it('rejects unauthenticated socket connections', async () => {
    await new Promise((resolve, reject) => {
      const badSocket = ioClient(url, { auth: {}, reconnection: false });
      badSocket.on('connect_error', (err) => {
        badSocket.close();
        expect(err.message).toMatch(/auth|token/i);
        resolve();
      });
      badSocket.on('connect', () => {
        badSocket.close();
        reject(new Error('Unauthenticated socket should not connect'));
      });
    });
  });

  it('joins authenticated room and emits minimal cache:invalidate payload with zero PII', async () => {
    const c1 = await connectClient(url, repAuth.token);
    const c2 = await connectClient(url, managerAuth.token);
    const events1 = [];
    const events2 = [];
    c1.on('cache:invalidate', (payload) => events1.push(payload));
    c2.on('cache:invalidate', (payload) => events2.push(payload));

    try {
      emitCacheInvalidation(['leads', 'leads', '', 'companies'], { entityId: 'lead-123' });
      await wait(80);

      expect(events1).toHaveLength(1);
      expect(events2).toHaveLength(1);
      expect(Object.keys(events1[0]).sort()).toEqual(['entityId', 'resources', 'timestamp']);
      expect(events1[0].resources).toEqual(['leads', 'companies']);
      expect(events1[0].entityId).toBe('lead-123');
      expect(Number.isNaN(Date.parse(events1[0].timestamp))).toBe(false);
    } finally {
      c1.close();
      c2.close();
    }
  });

  it('ignores empty/invalid resources and respects userIds room targeting', async () => {
    const repClient = await connectClient(url, repAuth.token);
    const mgrClient = await connectClient(url, managerAuth.token);
    const repEvents = [];
    const mgrEvents = [];
    repClient.on('cache:invalidate', (p) => repEvents.push(p));
    mgrClient.on('cache:invalidate', (p) => mgrEvents.push(p));

    try {
      emitCacheInvalidation([]);
      emitCacheInvalidation(['', null, 'unknown_resource']);
      await wait(60);
      expect(repEvents).toHaveLength(0);
      expect(mgrEvents).toHaveLength(0);

      emitCacheInvalidation(['tasks', 'overview', 'tasks'], {
        userIds: [repAuth.user._id, repAuth.user._id],
      });
      await wait(80);
      expect(repEvents).toHaveLength(1);
      expect(repEvents[0].resources).toEqual(['tasks', 'overview']);
      expect(repEvents[0]).not.toHaveProperty('entityId');
      expect(mgrEvents).toHaveLength(0);
    } finally {
      repClient.close();
      mgrClient.close();
    }
  });

  it('emits cache:invalidate after REST mutations and omits PII', async () => {
    const client = await connectClient(url, adminAuth.token);
    const events = [];
    client.on('cache:invalidate', (payload) => events.push(payload));

    try {
      // Companies create / update / archive
      const compCreate = await request(app)
        .post('/api/companies')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ name: 'Beta Corp', industry: 'FinTech', employeeCount: 60 });
      expect(compCreate.status).toBe(201);
      const compId = compCreate.body.data.company.id;

      await request(app)
        .patch(`/api/companies/${compId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ city: 'Pune' });

      await request(app)
        .delete(`/api/companies/${compId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      // Leads create / update / delete
      const leadCreate = await request(app)
        .post('/api/leads')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          company: company._id,
          title: 'Secret Deal Title',
          assignedTo: repAuth.user._id,
          estimatedValue: 999999,
        });
      expect(leadCreate.status).toBe(201);
      const leadId = leadCreate.body.data.lead.id;

      await request(app)
        .patch(`/api/leads/${leadId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ stage: 'Qualified' });

      // Notes create / delete
      const noteCreate = await request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ lead: leadId, type: 'call', text: 'Confidential call note' });
      expect(noteCreate.status).toBe(201);
      await request(app)
        .delete(`/api/notes/${noteCreate.body.data.note.id}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      await request(app)
        .delete(`/api/leads/${leadId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      // Tasks create / update / delete
      const taskCreate = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          title: 'Follow up',
          assignedTo: repAuth.user._id,
          dueDate: new Date(Date.now() + 86400000).toISOString(),
        });
      expect(taskCreate.status).toBe(201);
      const taskId = taskCreate.body.data.task.id;

      await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ status: 'completed' });

      await request(app)
        .delete(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      // Contacts create / update / delete
      const contCreate = await request(app)
        .post('/api/contacts')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ company: company._id, name: 'Rina Shah', email: 'rina@acme.in' });
      expect(contCreate.status).toBe(201);
      const contId = contCreate.body.data.contact.id;

      await request(app)
        .patch(`/api/contacts/${contId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ jobTitle: 'CTO' });

      await request(app)
        .delete(`/api/contacts/${contId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      // Campaigns create / update / addTargets / removeTarget / archive
      const campCreate = await request(app)
        .post('/api/campaigns')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          name: 'Q1 Push',
          campaignTag: 'q1-push',
          goalEnquiries: 5,
          targetCompanySize: 'Medium',
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 7 * 86400000).toISOString(),
        });
      expect(campCreate.status).toBe(201);
      const campId = campCreate.body.data.campaign.id;

      await request(app)
        .patch(`/api/campaigns/${campId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ goalEnquiries: 6 });

      await request(app)
        .post(`/api/campaigns/${campId}/accounts`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ companyIds: [company._id] });

      await request(app)
        .delete(`/api/campaigns/${campId}/accounts/${company._id}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      await request(app)
        .delete(`/api/campaigns/${campId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      // Teams create / update / delete
      const teamCreate = await request(app)
        .post('/api/teams')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({
          name: 'North Team',
          managerId: managerAuth.user._id,
          memberIds: [repAuth.user._id],
        });
      expect(teamCreate.status).toBe(201);
      const teamId = teamCreate.body.data.team.id;

      await request(app)
        .patch(`/api/teams/${teamId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ name: 'North West Team' });

      await request(app)
        .delete(`/api/teams/${teamId}`)
        .set('Authorization', `Bearer ${adminAuth.token}`);

      // Users approve + auth register + auth me
      const regRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'New Guy', email: 'newguy@mp.in', password: 'Password123!' });
      expect(regRes.status).toBe(201);

      const approveRes = await request(app)
        .patch(`/api/users/${pendingUser._id}/approve`)
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ role: 'Sales Representative', status: 'active' });
      expect(approveRes.status).toBe(200);

      const meRes = await request(app)
        .patch('/api/auth/me')
        .set('Authorization', `Bearer ${adminAuth.token}`)
        .send({ name: 'Admin Updated' });
      expect(meRes.status).toBe(200);

      await wait(120);

      // Verify zero PII / extra fields in every event
      for (const evt of events) {
        const keys = Object.keys(evt);
        expect(keys.every((k) => ['resources', 'entityId', 'timestamp'].includes(k))).toBe(true);
        const serialized = JSON.stringify(evt);
        expect(serialized).not.toMatch(/Secret Deal Title|999999|rina@acme\.in|Confidential/);
      }

      // Check key resource invalidations emitted
      expect(events.some((e) => e.entityId === compId && e.resources.includes('companies'))).toBe(
        true
      );
      expect(
        events.some(
          (e) =>
            e.entityId === leadId &&
            e.resources.includes('leads') &&
            e.resources.includes('companies') &&
            e.resources.includes('overview')
        )
      ).toBe(true);
      expect(
        events.some(
          (e) =>
            e.resources.includes('notes') &&
            e.resources.includes('leads') &&
            e.resources.includes('companies')
        )
      ).toBe(true);
      expect(
        events.some(
          (e) =>
            e.entityId === taskId &&
            e.resources.includes('tasks') &&
            e.resources.includes('overview')
        )
      ).toBe(true);
      expect(
        events.some(
          (e) =>
            e.entityId === contId &&
            e.resources.includes('contacts') &&
            e.resources.includes('companies')
        )
      ).toBe(true);
      expect(
        events.some(
          (e) =>
            e.entityId === campId &&
            e.resources.includes('campaigns') &&
            e.resources.includes('overview')
        )
      ).toBe(true);
      expect(
        events.some((e) => e.resources.includes('teams') && e.resources.includes('users'))
      ).toBe(true);
      expect(
        events.some((e) => e.resources.includes('users') && e.resources.includes('teams'))
      ).toBe(true);
      expect(events.some((e) => e.resources.length === 1 && e.resources[0] === 'users')).toBe(true);
    } finally {
      client.close();
    }
  });

  it('emits for activity track/identify & score recalc, skips dedup/unmatched & notifications', async () => {
    const client = await connectClient(url, adminAuth.token);
    const events = [];
    client.on('cache:invalidate', (payload) => events.push(payload));

    try {
      // 1. Track non-deduplicated activity
      const track1 = await request(app).post('/api/activities/track').send({
        activityId: 'evt-unique-1',
        type: 'pricing_visit',
        sessionId: 'sess-1',
        anonymousVisitorId: 'anon-1',
      });
      expect(track1.status).toBe(201);
      await wait(60);
      const afterTrack1 = events.length;
      expect(afterTrack1).toBe(1);
      expect(events[0].resources).toEqual(['activities', 'companies', 'campaigns', 'overview']);

      // 2. Duplicate activityId must NOT emit
      const trackDup = await request(app).post('/api/activities/track').send({
        activityId: 'evt-unique-1',
        type: 'pricing_visit',
        sessionId: 'sess-1',
        anonymousVisitorId: 'anon-1',
      });
      expect(trackDup.status).toBe(200);
      await wait(60);
      expect(events.length).toBe(afterTrack1);

      // 3. Unmatched identify must NOT emit
      const identifyMiss = await request(app).post('/api/activities/identify').send({
        email: 'nobody@unknown.test',
        sessionId: 'sess-1',
        anonymousVisitorId: 'anon-1',
      });
      expect(identifyMiss.status).toBe(200);
      expect(identifyMiss.body.data.identified).toBe(false);
      await wait(60);
      expect(events.length).toBe(afterTrack1);

      // 4. Matched identify emits scoring + activity invalidation
      const identifyHit = await request(app).post('/api/activities/identify').send({
        email: contact.email,
        sessionId: 'sess-1',
        anonymousVisitorId: 'anon-1',
      });
      expect(identifyHit.status).toBe(200);
      expect(identifyHit.body.data.identified).toBe(true);
      await wait(60);
      expect(events.length).toBeGreaterThan(afterTrack1);
      expect(
        events.some(
          (e) =>
            e.resources.includes('activities') &&
            e.resources.includes('companies') &&
            e.resources.includes('campaigns') &&
            e.resources.includes('overview')
        )
      ).toBe(true);

      // 5. Explicit recalculate-score emits companies + overview with entityId
      const countBeforeRecalc = events.length;
      const recalc = await request(app)
        .post(`/api/companies/${company._id}/recalculate-score`)
        .set('Authorization', `Bearer ${adminAuth.token}`);
      expect(recalc.status).toBe(200);
      await wait(60);
      expect(events.length).toBeGreaterThan(countBeforeRecalc);
      expect(
        events
          .slice(countBeforeRecalc)
          .some((e) => e.entityId === String(company._id) && e.resources.includes('companies'))
      ).toBe(true);

      // 6. Notification dispatch and read-all must NOT emit cache:invalidate
      const countBeforeNotif = events.length;
      const n = await notificationService.createAndDispatch({
        recipient: adminAuth.user._id,
        type: 'lead_assigned',
        message: 'Check lead',
        entityType: 'lead',
        entityId: mockNextId('lead'),
      });
      await request(app)
        .patch(`/api/notifications/${n.id}/read`)
        .set('Authorization', `Bearer ${adminAuth.token}`);
      await request(app)
        .patch('/api/notifications/read-all')
        .set('Authorization', `Bearer ${adminAuth.token}`);
      await wait(60);
      expect(events.length).toBe(countBeforeNotif);
    } finally {
      client.close();
    }
  });
});
