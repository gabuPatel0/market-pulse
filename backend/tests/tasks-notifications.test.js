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
const mockLeads = [];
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
    if ((p === 'assignedTo' || p === 'createdBy') && out[p]) {
      const u = mockUsers.find((x) => String(x._id) === String(out[p]));
      out[p] = u ? { _id: u._id, name: u.name, email: u.email, role: u.role } : null;
    }
    if (p === 'company' && out.company) {
      const c = mockCompanies.find((x) => String(x._id) === String(out.company));
      out.company = c ? { _id: c._id, name: c.name, size: c.size } : null;
    }
    if (p === 'lead' && out.lead) {
      const l = mockLeads.find((x) => String(x._id) === String(out.lead));
      out.lead = l ? { _id: l._id, title: l.title, stage: l.stage } : null;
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
    find(filter = {}) {
      return mockListQuery(mockUsers, filter);
    },
  };
});

jest.mock('../models/Team', () => {
  const actual = jest.requireActual('../models/Team');
  return {
    schema: actual.schema,
    findById(id) {
      return mockOneQuery(mockTeams, (t) => String(t._id) === String(id));
    },
    findOne(filter = {}) {
      return mockOneQuery(mockTeams, (t) => mockMatches(t, filter));
    },
    find(filter = {}) {
      return mockListQuery(mockTeams, filter);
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
    findById(id) {
      return mockOneQuery(mockContacts, (c) => String(c._id) === String(id));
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
      const doc = {
        _id: mockNextId('camp'),
        status: 'active',
        targetReachedNotified: false,
        archived: false,
        ...data,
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
    async findOneAndUpdate(filter, update) {
      const idx = mockCampaigns.findIndex((c) => mockMatches(c, filter));
      if (idx === -1) return null;
      mockCampaigns[idx] = { ...mockCampaigns[idx], ...(update.$set || update) };
      return { ...mockCampaigns[idx] };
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
      const doc = {
        _id: mockNextId('lead'),
        contact: null,
        campaign: null,
        stage: 'New',
        valueManuallyAdjusted: false,
        source: 'Manual',
        stageHistory: [],
        ...data,
        createdAt: new Date(),
        updatedAt: new Date(),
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
    async countDocuments(filter = {}) {
      return mockTasks.filter((t) => mockMatches(t, filter)).length;
    },
    async findOneAndUpdate(filter, update) {
      const idx = mockTasks.findIndex((t) => mockMatches(t, filter));
      if (idx === -1) return null;
      mockTasks[idx] = { ...mockTasks[idx], ...(update.$set || update), updatedAt: new Date() };
      return { ...mockTasks[idx] };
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
const Task = require('../models/Task');
const Notification = require('../models/Notification');
const Company = require('../models/Company');
const Contact = require('../models/Contact');
const Campaign = require('../models/Campaign');
const { initSocket } = require('../config/socket');
const notificationService = require('../services/notification.service');
const { processDueSoonTasks } = require('../jobs/taskDueSoon.job');

const seedUser = (role, name, email, team = null) => {
  const user = { _id: mockNextId('user'), name, email, role, status: 'active', team };
  mockUsers.push(user);
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  return { user, token };
};

describe('Step 8 Model Schemas & Indexes', () => {
  it('defines Task and Notification indexes accurately', () => {
    const taskIndexes = Task.schema.indexes();
    expect(taskIndexes.some(([f]) => f.assignedTo === 1 && f.status === 1 && f.dueDate === 1)).toBe(
      true
    );
    expect(
      taskIndexes.some(([f]) => f.status === 1 && f.dueSoonNotified === 1 && f.dueDate === 1)
    ).toBe(true);
    expect(taskIndexes.some(([f]) => f.company === 1)).toBe(true);
    expect(taskIndexes.some(([f]) => f.lead === 1)).toBe(true);

    const notifIndexes = Notification.schema.indexes();
    expect(
      notifIndexes.some(([f]) => f.recipient === 1 && f.isRead === 1 && f.createdAt === -1)
    ).toBe(true);
  });
});

describe('Step 8: Tasks, Notifications & Socket.IO', () => {
  let adminAuth;
  let managerAuth;
  let rep1Auth;
  let rep2Auth;
  let marketingAuth;
  let company;
  let contact;

  beforeEach(async () => {
    mockUsers.length = 0;
    mockTeams.length = 0;
    mockCompanies.length = 0;
    mockContacts.length = 0;
    mockActivities.length = 0;
    mockCampaigns.length = 0;
    mockLeads.length = 0;
    mockTasks.length = 0;
    mockNotifications.length = 0;
    mockSeq = 1;

    const teamId = mockNextId('team');
    adminAuth = seedUser('Admin', 'Admin User', 'admin@mp.in');
    managerAuth = seedUser('Sales Manager', 'Vikram Manager', 'vikram@mp.in', teamId);
    rep1Auth = seedUser('Sales Representative', 'Asha Rep', 'asha@mp.in', teamId);
    rep2Auth = seedUser('Sales Representative', 'Rohan Outside', 'rohan@mp.in', null);
    marketingAuth = seedUser('Marketing Manager', 'Neha Mkt', 'neha@mp.in');
    mockTeams.push({ _id: teamId, name: 'West Team', manager: managerAuth.user._id });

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
    });
  });

  it('creates, scopes, filters overdue, updates, and deletes tasks', async () => {
    const pastDue = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const futureDue = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const t1 = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${managerAuth.token}`)
      .send({
        title: 'Call Priya now',
        assignedTo: rep1Auth.user._id,
        company: company._id,
        dueDate: pastDue,
      });
    expect(t1.status).toBe(201);
    expect(t1.body.data.task.createdBy.id).toBe(managerAuth.user._id);

    await request(app).post('/api/tasks').set('Authorization', `Bearer ${adminAuth.token}`).send({
      title: 'Outside task',
      assignedTo: rep2Auth.user._id,
      dueDate: futureDue,
    });

    const rep1List = await request(app)
      .get('/api/tasks?overdue=true')
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(rep1List.status).toBe(200);
    expect(rep1List.body.data.tasks).toHaveLength(1);
    expect(rep1List.body.data.tasks[0].title).toBe('Call Priya now');

    const mgrList = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${managerAuth.token}`);
    expect(mgrList.body.data.tasks).toHaveLength(1);

    const taskId = t1.body.data.task.id;
    const rep2Blocked = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${rep2Auth.token}`)
      .send({ status: 'completed' });
    expect(rep2Blocked.status).toBe(403);

    const completeRes = await request(app)
      .patch(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ status: 'completed' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.task.status).toBe('completed');

    const delRes = await request(app)
      .delete(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${managerAuth.token}`);
    expect(delRes.status).toBe(200);

    const repAssignOther = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({
        title: 'Push onto Rep2',
        assignedTo: rep2Auth.user._id,
        dueDate: futureDue,
      });
    expect(repAssignOther.status).toBe(403);

    const mgrAssignOutside = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${managerAuth.token}`)
      .send({
        title: 'Outside Manager Scope',
        assignedTo: rep2Auth.user._id,
        dueDate: futureDue,
      });
    expect(mgrAssignOutside.status).toBe(403);
  });

  it('persists notifications for all 5 domain triggers (AD-19)', async () => {
    // 1. lead_assigned (manager assigns lead to rep1)
    const leadRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${managerAuth.token}`)
      .send({
        company: company._id,
        title: 'Acme Deal',
        assignedTo: rep1Auth.user._id,
      });
    const leadId = leadRes.body.data.lead.id;
    expect(
      mockNotifications.some(
        (n) => n.type === 'lead_assigned' && String(n.recipient) === rep1Auth.user._id
      )
    ).toBe(true);

    // 2. lead_status_changed (rep1 updates stage -> notifies team Sales Manager)
    await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ stage: 'Qualified' });
    expect(
      mockNotifications.some(
        (n) => n.type === 'lead_status_changed' && String(n.recipient) === managerAuth.user._id
      )
    ).toBe(true);

    // 3. high_intent (company reaches 70+ -> notifies assigned rep + Sales Manager once)
    for (let i = 1; i <= 3; i += 1) {
      await request(app)
        .post('/api/activities/track')
        .send({
          activityId: `hi-${i}`,
          type: 'contact_form',
          sessionId: 'sess-hi',
          anonymousVisitorId: 'anon-hi',
          email: contact.email,
        });
    }
    const highIntentNotifs = mockNotifications.filter((n) => n.type === 'high_intent');
    expect(highIntentNotifs.some((n) => String(n.recipient) === rep1Auth.user._id)).toBe(true);
    expect(highIntentNotifs.some((n) => String(n.recipient) === managerAuth.user._id)).toBe(true);

    // 4. campaign_target_reached (campaign reaches goal -> notifies creator once)
    await Campaign.create({
      name: 'Q1 Launch',
      campaignTag: 'q1-launch',
      goalEnquiries: 1,
      targetCompanySize: 'Medium',
      startDate: new Date(),
      endDate: new Date(Date.now() + 86400000),
      createdBy: marketingAuth.user._id,
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'camp-enq-1',
      type: 'contact_form',
      sessionId: 'sess-camp',
      anonymousVisitorId: 'anon-camp',
      campaignTag: 'q1-launch',
    });
    await request(app).post('/api/activities/track').send({
      activityId: 'camp-enq-2',
      type: 'contact_form',
      sessionId: 'sess-camp-2',
      anonymousVisitorId: 'anon-camp-2',
      campaignTag: 'q1-launch',
    });
    const campNotifs = mockNotifications.filter((n) => n.type === 'campaign_target_reached');
    expect(campNotifs).toHaveLength(1);
    expect(String(campNotifs[0].recipient)).toBe(marketingAuth.user._id);

    // 5. task_due_soon (notifies 12h task once, ignores 48h and completed tasks)
    await Task.create({
      title: 'Due in 12h',
      assignedTo: rep1Auth.user._id,
      createdBy: managerAuth.user._id,
      dueDate: new Date(Date.now() + 12 * 60 * 60 * 1000),
      status: 'pending',
    });
    await Task.create({
      title: 'Due in 48h',
      assignedTo: rep1Auth.user._id,
      createdBy: managerAuth.user._id,
      dueDate: new Date(Date.now() + 48 * 60 * 60 * 1000),
      status: 'pending',
    });
    await Task.create({
      title: 'Already Done',
      assignedTo: rep1Auth.user._id,
      createdBy: managerAuth.user._id,
      dueDate: new Date(Date.now() + 6 * 60 * 60 * 1000),
      status: 'completed',
    });

    await processDueSoonTasks();
    await processDueSoonTasks();

    const dueNotifs = mockNotifications.filter((n) => n.type === 'task_due_soon');
    expect(dueNotifs).toHaveLength(1);
    expect(String(dueNotifs[0].recipient)).toBe(rep1Auth.user._id);
    expect(dueNotifs[0].message).toMatch(/Due in 12h/);
  });

  it('lists notifications, tracks unreadCount, marks read, and enforces recipient access', async () => {
    const n1 = await notificationService.createAndDispatch({
      recipient: rep1Auth.user._id,
      type: 'lead_assigned',
      message: 'Lead A assigned to you',
      entityType: 'lead',
      entityId: mockNextId('lead'),
    });
    await notificationService.createAndDispatch({
      recipient: rep1Auth.user._id,
      type: 'task_due_soon',
      message: 'Task due soon',
      entityType: 'task',
      entityId: mockNextId('task'),
    });

    const listRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.notifications).toHaveLength(2);
    expect(listRes.body.data.unreadCount).toBe(2);

    const wrongUser = await request(app)
      .patch(`/api/notifications/${n1.id}/read`)
      .set('Authorization', `Bearer ${rep2Auth.token}`);
    expect(wrongUser.status).toBe(403);

    const readOne = await request(app)
      .patch(`/api/notifications/${n1.id}/read`)
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(readOne.status).toBe(200);
    expect(readOne.body.data.notification.isRead).toBe(true);

    const readAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(readAll.status).toBe(200);
    expect(readAll.body.data.modifiedCount).toBe(1);
  });

  it('authenticates Socket.IO with JWT, rejects unauthenticated clients, and pushes notification:new', async () => {
    const server = http.createServer(app);
    const io = initSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const port = server.address().port;
    const url = `http://127.0.0.1:${port}`;

    try {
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

      const received = await new Promise((resolve, reject) => {
        const client = ioClient(url, { auth: { token: rep1Auth.token }, reconnection: false });
        client.on('connect_error', (err) => {
          client.close();
          reject(err);
        });
        client.on('notification:new', (payload) => {
          client.close();
          resolve(payload);
        });
        client.on('connect', async () => {
          await notificationService.createAndDispatch({
            recipient: rep1Auth.user._id,
            type: 'lead_assigned',
            message: 'Real-time alert test',
            entityType: 'lead',
            entityId: mockNextId('lead'),
          });
        });
      });

      expect(received.message).toBe('Real-time alert test');
      expect(received.type).toBe('lead_assigned');
    } finally {
      io.close();
      await new Promise((resolve) => server.close(resolve));
    }
  });
});
