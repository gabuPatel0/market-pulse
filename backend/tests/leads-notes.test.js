const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const mockUsers = [];
const mockTeams = [];
const mockCompanies = [];
const mockContacts = [];
const mockLeads = [];
const mockNotes = [];
let mockSeq = 1;

const mockNextId = (prefix) => `${prefix}${String(mockSeq++).padStart(20, '0')}`.slice(0, 24);

const mockMatches = (item, filter = {}) =>
  Object.entries(filter).every(([key, val]) => {
    if (key === '$or') return val.some((branch) => mockMatches(item, branch));
    if (val && typeof val === 'object' && !(val instanceof RegExp) && !Array.isArray(val)) {
      if ('$in' in val) return val.$in.map(String).includes(String(item[key]));
      if ('$nin' in val) return !val.$nin.map(String).includes(String(item[key]));
      if ('$ne' in val) return String(item[key]) !== String(val.$ne);
      if ('$gte' in val && !(item[key] >= val.$gte)) return false;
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
    if (a[field] < b[field]) return dir === 1 ? -1 : 1;
    if (a[field] > b[field]) return dir === 1 ? 1 : -1;
    return 0;
  });
};

const mockPopulateDoc = (item, popList = []) => {
  if (!item) return null;
  const out = { ...item };
  for (const pop of popList) {
    const p = typeof pop === 'string' ? pop : pop.path;
    if (p === 'company' && out.company) {
      const c = mockCompanies.find((x) => String(x._id) === String(out.company));
      out.company = c ? { _id: c._id, name: c.name, size: c.size, archived: c.archived } : null;
    }
    if (p === 'contact' && out.contact) {
      const ct = mockContacts.find((x) => String(x._id) === String(out.contact));
      out.contact = ct
        ? { _id: ct._id, name: ct.name, email: ct.email, jobTitle: ct.jobTitle }
        : null;
    }
    if (p === 'assignedTo' && out.assignedTo) {
      const u = mockUsers.find((x) => String(x._id) === String(out.assignedTo));
      out.assignedTo = u ? { _id: u._id, name: u.name, email: u.email, role: u.role } : null;
    }
    if (p === 'author' && out.author) {
      const u = mockUsers.find((x) => String(x._id) === String(out.author));
      out.author = u ? { _id: u._id, name: u.name, email: u.email, role: u.role } : null;
    }
    if (p === 'lead' && out.lead) {
      const l = mockLeads.find((x) => String(x._id) === String(out.lead));
      out.lead = l ? { _id: l._id, title: l.title, stage: l.stage } : null;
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

const mockListQuery = (collection, filter) => {
  const state = { sortSpec: null, skipN: 0, limitN: 0, pops: [] };
  const exec = async () => {
    let items = collection.filter((x) => mockMatches(x, filter));
    if (state.sortSpec) items = mockApplySort(items, state.sortSpec);
    if (state.skipN) items = items.slice(state.skipN);
    if (state.limitN) items = items.slice(0, state.limitN);
    return items.map((item) => mockPopulateDoc(item, state.pops));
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
    catch(rej) {
      return exec().catch(rej);
    },
  };
  return q;
};

const mockFindOneQuery = (collection, matcher) => {
  const pops = [];
  let isLean = false;
  const exec = async () => {
    const rec = matcher();
    if (!rec) return null;
    if (pops.length || isLean) {
      const popCopy = mockPopulateDoc(rec, pops);
      return isLean ? popCopy : mockWrap(collection, popCopy);
    }
    return mockWrap(collection, rec);
  };
  const q = {
    populate(p) {
      pops.push(p);
      return q;
    },
    lean() {
      isLean = true;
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

jest.mock('../models/User', () => {
  const actual = jest.requireActual('../models/User');
  return {
    schema: actual.schema,
    ROLES: actual.ROLES,
    STATUSES: actual.STATUSES,
    findById(id) {
      return mockFindOneQuery(mockUsers, () => mockUsers.find((u) => String(u._id) === String(id)));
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
      return mockFindOneQuery(mockTeams, () => mockTeams.find((t) => String(t._id) === String(id)));
    },
    findOne(filter = {}) {
      return mockFindOneQuery(mockTeams, () => mockTeams.find((t) => mockMatches(t, filter)));
    },
    find(filter = {}) {
      return mockListQuery(mockTeams, filter);
    },
  };
});

jest.mock('../models/Notification', () => {
  const actual = jest.requireActual('../models/Notification');
  return {
    schema: actual.schema,
    TYPES: actual.TYPES,
    ENTITY_TYPES: actual.ENTITY_TYPES,
    create: async (d) => ({ _id: mockNextId('notf'), isRead: false, ...d }),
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
        ...data,
        archived: Boolean(data.archived),
        intentScore: data.intentScore ?? 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockCompanies.push(doc);
      return mockWrap(mockCompanies, doc);
    },
    findById(id) {
      return mockFindOneQuery(mockCompanies, () =>
        mockCompanies.find((c) => String(c._id) === String(id))
      );
    },
    find(filter = {}) {
      return mockListQuery(mockCompanies, filter);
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
      return mockWrap(mockContacts, doc);
    },
    findById(id) {
      return mockFindOneQuery(mockContacts, () =>
        mockContacts.find((c) => String(c._id) === String(id))
      );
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
      return mockFindOneQuery(mockLeads, () => mockLeads.find((l) => String(l._id) === String(id)));
    },
    find(filter = {}) {
      return mockListQuery(mockLeads, filter);
    },
    async countDocuments(filter = {}) {
      return mockLeads.filter((l) => mockMatches(l, filter)).length;
    },
    async aggregate(pipeline = []) {
      let items = [...mockLeads];
      for (const stage of pipeline) {
        if (stage.$match) {
          items = items.filter((item) => mockMatches(item, stage.$match));
        } else if (stage.$group) {
          const groups = new Map();
          const idExpr = stage.$group._id;
          for (const item of items) {
            const key =
              typeof idExpr === 'string' && idExpr.startsWith('$') ? item[idExpr.slice(1)] : idExpr;
            if (!groups.has(key)) {
              const init = { _id: key };
              for (const field of Object.keys(stage.$group)) {
                if (field !== '_id') init[field] = 0;
              }
              groups.set(key, init);
            }
            const acc = groups.get(key);
            for (const [field, op] of Object.entries(stage.$group)) {
              if (field === '_id') continue;
              if (op.$sum === 1) {
                acc[field] += 1;
              } else if (op.$sum && Array.isArray(op.$sum.$ifNull)) {
                const [ref, fallback] = op.$sum.$ifNull;
                const raw =
                  typeof ref === 'string' && ref.startsWith('$') ? item[ref.slice(1)] : ref;
                acc[field] += Number(raw ?? fallback) || 0;
              }
            }
          }
          items = Array.from(groups.values());
        }
      }
      return items;
    },
    async exists(filter = {}) {
      const match = mockLeads.find((l) => mockMatches(l, filter));
      return match ? { _id: match._id } : null;
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      mockLeads.forEach((l, idx) => {
        if (mockMatches(l, filter)) {
          mockLeads[idx] = { ...l, ...setData, updatedAt: new Date() };
        }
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
      const doc = {
        _id: mockNextId('note'),
        company: null,
        lead: null,
        contact: null,
        type: 'note',
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      mockNotes.push(doc);
      return mockWrap(mockNotes, doc);
    },
    findById(id) {
      return mockFindOneQuery(mockNotes, () => mockNotes.find((n) => String(n._id) === String(id)));
    },
    find(filter = {}) {
      return mockListQuery(mockNotes, filter);
    },
    async countDocuments(filter = {}) {
      return mockNotes.filter((n) => mockMatches(n, filter)).length;
    },
    async deleteMany(filter = {}) {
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

const app = require('../app');
const Lead = require('../models/Lead');
const Note = require('../models/Note');
const Company = require('../models/Company');
const Contact = require('../models/Contact');

const seedUser = (role, name, email, team = null) => {
  const user = { _id: mockNextId('user'), name, email, role, status: 'active', team };
  mockUsers.push(user);
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
  return { user, token };
};

describe('Step 4 Model Schemas & Indexes', () => {
  it('defines Lead and Note indexes accurately', () => {
    const leadIndexes = Lead.schema.indexes();
    expect(leadIndexes.some(([f]) => f.assignedTo === 1 && f.stage === 1)).toBe(true);
    expect(leadIndexes.some(([f]) => f.company === 1 && f.stage === 1)).toBe(true);
    expect(leadIndexes.some(([f]) => f.stage === 1 && f.createdAt === -1)).toBe(true);

    const noteIndexes = Note.schema.indexes();
    expect(noteIndexes.some(([f]) => f.company === 1 && f.createdAt === -1)).toBe(true);
    expect(noteIndexes.some(([f]) => f.lead === 1 && f.createdAt === -1)).toBe(true);
    expect(noteIndexes.some(([f]) => f.contact === 1 && f.createdAt === -1)).toBe(true);
  });
});

describe('Step 4: Leads Pipeline & Notes Timeline', () => {
  let adminAuth;
  let managerAuth;
  let rep1Auth;
  let rep2Auth;
  let marketingAuth;
  let smallCo;
  let mediumCo;
  let largeCo;

  beforeEach(async () => {
    mockUsers.length = 0;
    mockTeams.length = 0;
    mockCompanies.length = 0;
    mockContacts.length = 0;
    mockLeads.length = 0;
    mockNotes.length = 0;
    mockSeq = 1;

    const teamId = mockNextId('team');
    adminAuth = seedUser('Admin', 'Admin One', 'admin@mp.in');
    managerAuth = seedUser('Sales Manager', 'Vikram Manager', 'vikram@mp.in', teamId);
    rep1Auth = seedUser('Sales Representative', 'Asha Rep', 'asha@mp.in', teamId);
    rep2Auth = seedUser('Sales Representative', 'Rohan Outside', 'rohan@mp.in', null);
    marketingAuth = seedUser('Marketing Manager', 'Neha Mkt', 'neha@mp.in', null);
    mockTeams.push({ _id: teamId, name: 'West Team', manager: managerAuth.user._id });

    smallCo = await Company.create({
      name: 'SmallCo',
      industry: 'SaaS',
      employeeCount: 20,
      size: 'Small',
    });
    mediumCo = await Company.create({
      name: 'MediumCo',
      industry: 'FinTech',
      employeeCount: 120,
      size: 'Medium',
    });
    largeCo = await Company.create({
      name: 'LargeCo',
      industry: 'Retail',
      employeeCount: 500,
      size: 'Large',
    });
  });

  it('auto-suggests INR estimatedValue from company size and respects manual overrides + resize sync', async () => {
    const rSmall = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: smallCo._id, title: 'Small ERP' });
    expect(rSmall.status).toBe(201);
    expect(rSmall.body.data.lead.estimatedValue).toBe(50000);
    expect(rSmall.body.data.lead.valueManuallyAdjusted).toBe(false);

    const rMed = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: mediumCo._id, title: 'Medium ERP' });
    expect(rMed.status).toBe(201);
    expect(rMed.body.data.lead.estimatedValue).toBe(150000);

    const rLarge = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: largeCo._id, title: 'Large ERP' });
    expect(rLarge.status).toBe(201);
    expect(rLarge.body.data.lead.estimatedValue).toBe(400000);

    const rCustom = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: smallCo._id, title: 'Custom Deal', estimatedValue: 225000 });
    expect(rCustom.status).toBe(201);
    expect(rCustom.body.data.lead.estimatedValue).toBe(225000);
    expect(rCustom.body.data.lead.valueManuallyAdjusted).toBe(true);

    // Resizing smallCo to Large updates auto-valued lead but keeps manually adjusted lead untouched
    const resizeRes = await request(app)
      .patch(`/api/companies/${smallCo._id}`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ employeeCount: 300 });
    expect(resizeRes.status).toBe(200);
    expect(mockLeads.find((l) => l._id === rSmall.body.data.lead.id).estimatedValue).toBe(400000);
    expect(mockLeads.find((l) => l._id === rCustom.body.data.lead.id).estimatedValue).toBe(225000);
  });

  it('tracks stageHistory and blocks non-Admin changes after terminal stages', async () => {
    const createRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: mediumCo._id, title: 'Stage Flow' });
    const leadId = createRes.body.data.lead.id;
    expect(createRes.body.data.lead.stageHistory).toHaveLength(1);

    await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ stage: 'Contacted' });

    const propRes = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ stage: 'Proposal' });
    expect(propRes.status).toBe(200);
    expect(propRes.body.data.lead.stageHistory.map((h) => h.stage)).toEqual([
      'New',
      'Contacted',
      'Proposal',
    ]);

    await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ stage: 'Converted' });

    const blockedMove = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ stage: 'Negotiation' });
    expect(blockedMove.status).toBe(400);

    const adminReopen = await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ stage: 'Negotiation' });
    expect(adminReopen.status).toBe(200);
    expect(adminReopen.body.data.lead.stage).toBe('Negotiation');
  });

  it('enforces role visibility across Sales Rep, Sales Manager team, and Admin', async () => {
    await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: smallCo._id, title: 'Rep1 Lead' });

    await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep2Auth.token}`)
      .send({ company: mediumCo._id, title: 'Rep2 Lead' });

    const rep1List = await request(app)
      .get('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(rep1List.status).toBe(200);
    expect(rep1List.body.data.leads).toHaveLength(1);
    expect(rep1List.body.data.leads[0].title).toBe('Rep1 Lead');

    const mgrList = await request(app)
      .get('/api/leads')
      .set('Authorization', `Bearer ${managerAuth.token}`);
    expect(mgrList.status).toBe(200);
    expect(mgrList.body.data.leads).toHaveLength(1);
    expect(mgrList.body.data.leads[0].title).toBe('Rep1 Lead');

    const adminList = await request(app)
      .get('/api/leads?limit=1')
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.leads).toHaveLength(1);
    expect(adminList.body.data.pagination.total).toBe(2);
    const newStageSummary = adminList.body.data.stageSummary.find((row) => row.stage === 'New');
    expect(newStageSummary).toEqual({ stage: 'New', count: 2, value: 200000 });
    expect(rep1List.body.data.stageSummary.find((row) => row.stage === 'New')).toEqual({
      stage: 'New',
      count: 1,
      value: 50000,
    });
  });

  it('blocks deleting a contact with open leads and allows after lead closes', async () => {
    const contact = await Contact.create({
      company: smallCo._id,
      name: 'Priya Nair',
      email: 'priya@small.in',
    });

    const leadRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({
        company: smallCo._id,
        contact: contact._id,
        title: 'Linked Lead',
        stage: 'Qualified',
      });
    const leadId = leadRes.body.data.lead.id;

    const blockedDel = await request(app)
      .delete(`/api/contacts/${contact._id}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(blockedDel.status).toBe(400);

    await request(app)
      .patch(`/api/leads/${leadId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ stage: 'Converted' });

    const okDel = await request(app)
      .delete(`/api/contacts/${contact._id}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(okDel.status).toBe(200);
  });

  it('creates notes on Lead auto-linked to Company and restricts deletion to author or Admin', async () => {
    const leadRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: mediumCo._id, title: 'Note Target Lead' });
    const leadId = leadRes.body.data.lead.id;

    const noteRes = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ lead: leadId, type: 'call', text: 'Spoke with CFO about Q1 rollout.' });
    expect(noteRes.status).toBe(201);
    const noteId = noteRes.body.data.note.id;
    expect(noteRes.body.data.note.company.id).toBe(String(mediumCo._id));

    const byCompany = await request(app)
      .get(`/api/notes?companyId=${mediumCo._id}`)
      .set('Authorization', `Bearer ${managerAuth.token}`);
    expect(byCompany.status).toBe(200);
    expect(byCompany.body.data.notes).toHaveLength(1);

    const byLead = await request(app)
      .get(`/api/notes?leadId=${leadId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(byLead.status).toBe(200);
    expect(byLead.body.data.notes).toHaveLength(1);

    const forbiddenDel = await request(app)
      .delete(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${rep2Auth.token}`);
    expect(forbiddenDel.status).toBe(403);

    const authorDel = await request(app)
      .delete(`/api/notes/${noteId}`)
      .set('Authorization', `Bearer ${rep1Auth.token}`);
    expect(authorDel.status).toBe(200);
  });

  it('enforces team/role bounds on Lead assignment and lead visibility on Notes', async () => {
    const outOfTeamAssign = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${managerAuth.token}`)
      .send({
        company: mediumCo._id,
        title: 'Out of Team',
        assignedTo: rep2Auth.user._id,
      });
    expect(outOfTeamAssign.status).toBe(403);

    const marketingAssign = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        company: mediumCo._id,
        title: 'Invalid Owner Role',
        assignedTo: marketingAuth.user._id,
      });
    expect(marketingAssign.status).toBe(400);

    const rep1Lead = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${rep1Auth.token}`)
      .send({ company: mediumCo._id, title: 'Private Rep1 Lead' });
    const rep1LeadId = rep1Lead.body.data.lead.id;

    const noteCreateForbidden = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${rep2Auth.token}`)
      .send({ lead: rep1LeadId, type: 'note', text: 'Unauthorized note' });
    expect(noteCreateForbidden.status).toBe(403);

    const noteListForbidden = await request(app)
      .get(`/api/notes?leadId=${rep1LeadId}`)
      .set('Authorization', `Bearer ${rep2Auth.token}`);
    expect(noteListForbidden.status).toBe(403);
  });
});
