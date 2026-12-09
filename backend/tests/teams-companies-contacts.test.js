const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const mockUsers = [];
const mockTeams = [];
const mockCompanies = [];
const mockContacts = [];
let mockSeq = 1;

const mockNextId = (prefix) => `${prefix}${String(mockSeq++).padStart(20, '0')}`.slice(0, 24);

const mockProjectUser = (u) => {
  if (!u) return null;
  return {
    _id: u._id,
    name: u.name,
    email: u.email,
    role: u.role,
    status: u.status,
    team: u.team,
  };
};

const mockApplySort = (items, sortSpec = {}) => {
  const entries = Object.entries(sortSpec);
  if (!entries.length) return items;
  const [field, dir] = entries[0];
  return [...items].sort((a, b) => {
    const va = a[field];
    const vb = b[field];
    if (va < vb) return dir === 1 ? -1 : 1;
    if (va > vb) return dir === 1 ? 1 : -1;
    return 0;
  });
};

const mockMatches = (item, filter = {}) =>
  Object.entries(filter).every(([key, val]) => {
    if (key === '$or') {
      return val.some((branch) => mockMatches(item, branch));
    }
    if (val && typeof val === 'object' && !(val instanceof RegExp) && !Array.isArray(val)) {
      if ('$in' in val) return val.$in.map(String).includes(String(item[key]));
      if ('$nin' in val) return !val.$nin.map(String).includes(String(item[key]));
      if ('$ne' in val) return String(item[key]) !== String(val.$ne);
      if ('$gte' in val && !(item[key] >= val.$gte)) return false;
      return true;
    }
    if (val instanceof RegExp) {
      return val.test(String(item[key] || ''));
    }
    return String(item[key]) === String(val);
  });

const mockWrap = (collection, rec, onSave) => {
  if (!rec) return null;
  const copy = { ...rec };
  copy.save = async () => {
    const idx = collection.findIndex((x) => String(x._id) === String(copy._id));
    if (idx !== -1) {
      if (onSave) onSave(copy, idx);
      collection[idx] = { ...collection[idx], ...copy, updatedAt: new Date() };
    }
    return copy;
  };
  return copy;
};

const mockMakeListQuery = (collection, filter, { populateFields = [] } = {}) => {
  const state = { sortSpec: null, skipN: 0, limitN: 0, selects: null };
  const exec = async () => {
    let items = collection.filter((x) => mockMatches(x, filter));
    if (state.sortSpec) items = mockApplySort(items, state.sortSpec);
    if (state.skipN) items = items.slice(state.skipN);
    if (state.limitN) items = items.slice(0, state.limitN);
    return items.map((item) => {
      const out = { ...item };
      for (const pop of populateFields) {
        if (pop.path === 'manager') {
          const mgr = mockUsers.find((u) => String(u._id) === String(out.manager));
          out.manager = mockProjectUser(mgr);
        }
        if (pop.path === 'company') {
          const comp = mockCompanies.find((c) => String(c._id) === String(out.company));
          out.company = comp ? { _id: comp._id, name: comp.name, archived: comp.archived } : null;
        }
      }
      return out;
    });
  };
  const q = {
    populate(path) {
      populateFields.push(typeof path === 'string' ? { path } : path);
      return q;
    },
    select(s) {
      state.selects = s;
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

jest.mock('../models/User', () => {
  const actual = jest.requireActual('../models/User');
  return {
    schema: actual.schema,
    ROLES: actual.ROLES,
    STATUSES: actual.STATUSES,
    findById(id) {
      return {
        lean: async () => mockUsers.find((u) => String(u._id) === String(id)) || null,
        then(res, rej) {
          return Promise.resolve(
            mockWrap(
              mockUsers,
              mockUsers.find((u) => String(u._id) === String(id))
            )
          ).then(res, rej);
        },
      };
    },
    find(filter = {}) {
      return mockMakeListQuery(mockUsers, filter);
    },
    async updateMany(filter, update) {
      const setData = update.$set || update;
      mockUsers.forEach((u, idx) => {
        if (mockMatches(u, filter)) {
          mockUsers[idx] = { ...u, ...setData, updatedAt: new Date() };
        }
      });
    },
  };
});

jest.mock('../models/Team', () => {
  const actual = jest.requireActual('../models/Team');
  return {
    schema: actual.schema,
    async create(data) {
      if (mockTeams.some((t) => t.name.toLowerCase() === String(data.name).trim().toLowerCase())) {
        const e = new Error('Duplicate');
        e.code = 11000;
        e.keyValue = { name: data.name };
        throw e;
      }
      if (mockTeams.some((t) => String(t.manager) === String(data.manager))) {
        const e = new Error('Duplicate');
        e.code = 11000;
        e.keyValue = { manager: data.manager };
        throw e;
      }
      const doc = {
        _id: mockNextId('team'),
        name: String(data.name).trim(),
        manager: data.manager,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockTeams.push(doc);
      return mockWrap(mockTeams, doc);
    },
    find(filter = {}) {
      return mockMakeListQuery(mockTeams, filter);
    },
    findById(id) {
      const found = mockTeams.find((t) => String(t._id) === String(id));
      const execOne = async (pop) => {
        if (!found) return null;
        const copy = mockWrap(mockTeams, found);
        if (pop) {
          const mgr = mockUsers.find((u) => String(u._id) === String(copy.manager));
          copy.manager = mockProjectUser(mgr);
        }
        return copy;
      };
      let pop = false;
      const q = {
        populate() {
          pop = true;
          return q;
        },
        lean() {
          return q;
        },
        then(res, rej) {
          return execOne(pop).then(res, rej);
        },
      };
      return q;
    },
    async findByIdAndDelete(id) {
      const idx = mockTeams.findIndex((t) => String(t._id) === String(id));
      if (idx === -1) return null;
      return mockTeams.splice(idx, 1)[0];
    },
    async exists(filter = {}) {
      const match = mockTeams.find((t) => mockMatches(t, filter));
      return match ? { _id: match._id } : null;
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
        name: String(data.name).trim(),
        industry: String(data.industry).trim(),
        website: data.website || '',
        city: data.city || '',
        country: data.country || '',
        employeeCount: data.employeeCount,
        size: data.size,
        intentScore: data.intentScore ?? 0,
        scoreBreakdown: data.scoreBreakdown || {},
        highIntentNotified: false,
        archived: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockCompanies.push(doc);
      return mockWrap(mockCompanies, doc);
    },
    find(filter = {}) {
      return mockMakeListQuery(mockCompanies, filter);
    },
    findById(id) {
      const found = mockCompanies.find((c) => String(c._id) === String(id));
      return {
        lean: async () => (found ? { ...found } : null),
        then(res, rej) {
          return Promise.resolve(mockWrap(mockCompanies, found)).then(res, rej);
        },
      };
    },
    async countDocuments(filter = {}) {
      return mockCompanies.filter((c) => mockMatches(c, filter)).length;
    },
    async aggregate(pipeline = []) {
      let items = [...mockCompanies];
      const evalExpr = (item, expr) => {
        if (typeof expr === 'string' && expr.startsWith('$')) {
          return item[expr.slice(1)];
        }
        if (expr && typeof expr === 'object' && Array.isArray(expr.$ifNull)) {
          const val = evalExpr(item, expr.$ifNull[0]);
          return val === undefined || val === null ? expr.$ifNull[1] : val;
        }
        return expr;
      };
      for (const stage of pipeline) {
        if (stage.$match) {
          items = items.filter((item) => mockMatches(item, stage.$match));
        } else if (stage.$sort) {
          items = mockApplySort(items, stage.$sort);
        } else if (stage.$group) {
          const groups = new Map();
          for (const item of items) {
            const key = evalExpr(item, stage.$group._id);
            if (!groups.has(key)) {
              const init = { _id: key };
              for (const [field, op] of Object.entries(stage.$group)) {
                if (field === '_id') continue;
                init[field] = op.$first ? evalExpr(item, op.$first) : 0;
              }
              groups.set(key, init);
            }
            const acc = groups.get(key);
            for (const [field, op] of Object.entries(stage.$group)) {
              if (field === '_id') continue;
              if (op.$sum === 1) acc[field] += 1;
            }
          }
          items = Array.from(groups.values());
        }
      }
      return items;
    },
  };
});

jest.mock('../models/Contact', () => {
  const actual = jest.requireActual('../models/Contact');
  return {
    schema: actual.schema,
    async create(data) {
      const email = String(data.email).trim().toLowerCase();
      if (mockContacts.some((c) => c.email === email)) {
        const e = new Error('Duplicate');
        e.code = 11000;
        e.keyValue = { email };
        throw e;
      }
      const doc = {
        _id: mockNextId('cont'),
        company: data.company,
        name: String(data.name).trim(),
        email,
        phone: data.phone || '',
        jobTitle: data.jobTitle || '',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      mockContacts.push(doc);
      return mockWrap(mockContacts, doc);
    },
    find(filter = {}) {
      return mockMakeListQuery(mockContacts, filter);
    },
    findOne(filter = {}) {
      const found = mockContacts.find((c) => mockMatches(c, filter));
      return {
        lean: async () => (found ? { ...found } : null),
        then(res, rej) {
          return Promise.resolve(mockWrap(mockContacts, found)).then(res, rej);
        },
      };
    },
    findById(id) {
      const found = mockContacts.find((c) => String(c._id) === String(id));
      return {
        lean: async () => (found ? { ...found } : null),
        then(res, rej) {
          return Promise.resolve(
            mockWrap(mockContacts, found, (copy) => {
              const dup = mockContacts.find(
                (c) => c.email === copy.email && String(c._id) !== String(copy._id)
              );
              if (dup) {
                const e = new Error('Duplicate');
                e.code = 11000;
                e.keyValue = { email: copy.email };
                throw e;
              }
            })
          ).then(res, rej);
        },
      };
    },
    async countDocuments(filter = {}) {
      return mockContacts.filter((c) => mockMatches(c, filter)).length;
    },
    async findByIdAndDelete(id) {
      const idx = mockContacts.findIndex((c) => String(c._id) === String(id));
      if (idx === -1) return null;
      return mockContacts.splice(idx, 1)[0];
    },
  };
});

jest.mock('../models/Lead', () => {
  const actual = jest.requireActual('../models/Lead');
  return {
    schema: actual.schema,
    STAGES: actual.STAGES,
    TERMINAL_STAGES: actual.TERMINAL_STAGES,
    exists: async () => null,
    updateMany: async () => {},
  };
});

const app = require('../app');
const Team = require('../models/Team');
const Company = require('../models/Company');
const Contact = require('../models/Contact');

const seedUser = (role, name, email) => {
  const user = {
    _id: mockNextId('user'),
    name,
    email,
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

describe('Step 3 Model Schemas & Indexes', () => {
  it('defines Team, Company, and Contact indexes accurately', () => {
    const teamIndexes = Team.schema.indexes();
    expect(teamIndexes.some(([f, o]) => f.name === 1 && o.unique)).toBe(true);
    expect(teamIndexes.some(([f, o]) => f.manager === 1 && o.unique)).toBe(true);

    const companyIndexes = Company.schema.indexes();
    expect(companyIndexes.some(([f]) => f.archived === 1 && f.intentScore === -1)).toBe(true);
    expect(companyIndexes.some(([f]) => f.archived === 1 && f.size === 1)).toBe(true);
    expect(companyIndexes.some(([f]) => f.archived === 1 && f.industry === 1)).toBe(true);
    expect(companyIndexes.some(([f]) => f.name === 1)).toBe(true);

    const contactIndexes = Contact.schema.indexes();
    expect(contactIndexes.some(([f, o]) => f.email === 1 && o.unique)).toBe(true);
    expect(contactIndexes.some(([f]) => f.company === 1 && f.name === 1)).toBe(true);
  });
});

describe('Step 3: Teams, Companies & Contacts API', () => {
  let adminAuth;
  let managerAuth;
  let repAuth;
  let marketingAuth;

  beforeEach(() => {
    mockUsers.length = 0;
    mockTeams.length = 0;
    mockCompanies.length = 0;
    mockContacts.length = 0;
    mockSeq = 1;

    adminAuth = seedUser('Admin', 'Admin One', 'admin@mp.in');
    managerAuth = seedUser('Sales Manager', 'Vikram Manager', 'vikram@mp.in');
    repAuth = seedUser('Sales Representative', 'Asha Rep', 'asha@mp.in');
    marketingAuth = seedUser('Marketing Manager', 'Neha Marketing', 'neha@mp.in');
  });

  it('allows Admin to create/update/delete team and syncs User.team; blocks non-Admin POST', async () => {
    const forbidden = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${managerAuth.token}`)
      .send({ name: 'West Team', managerId: managerAuth.user._id, memberIds: [repAuth.user._id] });
    expect(forbidden.status).toBe(403);

    const createRes = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ name: 'West Team', managerId: managerAuth.user._id, memberIds: [repAuth.user._id] });

    expect(createRes.status).toBe(201);
    const teamId = createRes.body.data.team.id;
    expect(createRes.body.data.team.memberCount).toBe(1);
    expect(String(mockUsers.find((u) => u._id === managerAuth.user._id).team)).toBe(teamId);
    expect(String(mockUsers.find((u) => u._id === repAuth.user._id).team)).toBe(teamId);

    const listRes = await request(app)
      .get('/api/teams')
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.teams).toHaveLength(1);

    const altManagerAuth = seedUser('Sales Manager', 'Alt Manager', 'altmgr@mp.in');
    const failedUpdateRes = await request(app)
      .patch(`/api/teams/${teamId}`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({
        managerId: altManagerAuth.user._id,
        memberIds: [marketingAuth.user._id],
      });
    expect(failedUpdateRes.status).toBe(400);
    expect(String(mockUsers.find((u) => u._id === managerAuth.user._id).team)).toBe(teamId);
    expect(mockUsers.find((u) => u._id === altManagerAuth.user._id).team).toBeNull();

    const updateRes = await request(app)
      .patch(`/api/teams/${teamId}`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ name: 'Enterprise West', memberIds: [] });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.team.name).toBe('Enterprise West');
    expect(mockUsers.find((u) => u._id === repAuth.user._id).team).toBeNull();

    const delRes = await request(app)
      .delete(`/api/teams/${teamId}`)
      .set('Authorization', `Bearer ${adminAuth.token}`);
    expect(delRes.status).toBe(200);
    expect(mockUsers.find((u) => u._id === managerAuth.user._id).team).toBeNull();
  });

  it('auto-derives company size from employeeCount on create & update, ignoring client overrides', async () => {
    const small = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({
        name: 'TinyCo',
        industry: 'SaaS',
        employeeCount: 25,
        size: 'Large',
        intentScore: 95,
      });
    expect(small.status).toBe(201);
    expect(small.body.data.company.size).toBe('Small');
    expect(small.body.data.company.intentScore).toBe(0);

    const medium = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ name: 'MidCo', industry: 'FinTech', employeeCount: 120, size: 'Small' });
    expect(medium.status).toBe(201);
    expect(medium.body.data.company.size).toBe('Medium');

    const large = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ name: 'MegaCo', industry: 'Retail', employeeCount: 500, size: 'Small' });
    expect(large.status).toBe(201);
    expect(large.body.data.company.size).toBe('Large');

    const compId = small.body.data.company.id;
    const directSizeRes = await request(app)
      .patch(`/api/companies/${compId}`)
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ size: 'Large' });
    expect(directSizeRes.status).toBe(400);

    const resizeRes = await request(app)
      .patch(`/api/companies/${compId}`)
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ employeeCount: 300 });
    expect(resizeRes.status).toBe(200);
    expect(resizeRes.body.data.company.size).toBe('Large');
  });

  it('supports company pagination, search, size filter, sort, and soft-archive', async () => {
    const c1 = await Company.create({
      name: 'Alpha Systems',
      industry: 'SaaS',
      city: 'Pune',
      employeeCount: 30,
      size: 'Small',
      intentScore: 20,
    });
    const c2 = await Company.create({
      name: 'Beta Logistics',
      industry: 'Logistics',
      city: 'Mumbai',
      employeeCount: 180,
      size: 'Medium',
      intentScore: 85,
    });
    await Company.create({
      name: 'Gamma Corp',
      industry: 'SaaS',
      city: 'Delhi',
      employeeCount: 400,
      size: 'Large',
      intentScore: 60,
    });

    const sortRes = await request(app)
      .get('/api/companies?sortBy=intentScore&order=desc&page=1&limit=2')
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(sortRes.status).toBe(200);
    expect(sortRes.body.data.companies.map((c) => c.name)).toEqual([
      'Beta Logistics',
      'Gamma Corp',
    ]);
    expect(sortRes.body.data.pagination.total).toBe(3);
    expect(sortRes.body.data.intentSummary).toEqual({
      total: 3,
      tiers: { High: 1, Medium: 1, Low: 1 },
      scoreBuckets: [
        { score: 20, count: 1, sampleName: 'Alpha Systems' },
        { score: 60, count: 1, sampleName: 'Gamma Corp' },
        { score: 85, count: 1, sampleName: 'Beta Logistics' },
      ],
    });

    const highIntentRes = await request(app)
      .get('/api/companies?minIntentScore=70&limit=5')
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(highIntentRes.status).toBe(200);
    expect(highIntentRes.body.data.companies.map((c) => c.name)).toEqual(['Beta Logistics']);
    expect(highIntentRes.body.data.intentSummary.total).toBe(3);

    const filterRes = await request(app)
      .get('/api/companies?size=Small&search=Alpha')
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(filterRes.status).toBe(200);
    expect(filterRes.body.data.companies).toHaveLength(1);
    expect(filterRes.body.data.companies[0].id).toBe(c1._id);

    const repDel = await request(app)
      .delete(`/api/companies/${c2._id}`)
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(repDel.status).toBe(403);

    const mgrDel = await request(app)
      .delete(`/api/companies/${c2._id}`)
      .set('Authorization', `Bearer ${managerAuth.token}`);
    expect(mgrDel.status).toBe(200);
    expect(mockCompanies.find((c) => c._id === c2._id).archived).toBe(true);

    const afterArchiveList = await request(app)
      .get('/api/companies')
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(afterArchiveList.body.data.companies.some((c) => c.id === c2._id)).toBe(false);
    expect(afterArchiveList.body.data.intentSummary.total).toBe(2);
  });

  it('creates, validates, lists, updates, and deletes contacts cleanly', async () => {
    const activeCo = await Company.create({
      name: 'Acme India',
      industry: 'Manufacturing',
      employeeCount: 80,
      size: 'Medium',
    });
    const archivedCo = await Company.create({
      name: 'Old Corp',
      industry: 'Retail',
      employeeCount: 20,
      size: 'Small',
    });
    archivedCo.archived = true;
    await archivedCo.save();

    const createRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({
        company: activeCo._id,
        name: 'Priya Nair',
        email: 'priya@acme.in',
        phone: '+91-9876543210',
        jobTitle: 'VP Ops',
      });
    expect(createRes.status).toBe(201);
    const contactId = createRes.body.data.contact.id;

    const dupRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ company: activeCo._id, name: 'Duplicate', email: 'priya@acme.in' });
    expect(dupRes.status).toBe(409);

    const archivedRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ company: archivedCo._id, name: 'Ghost', email: 'ghost@old.in' });
    expect(archivedRes.status).toBe(400);

    const missingCoRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ company: '507f1f77bcf86cd799439099', name: 'Missing', email: 'm@none.in' });
    expect(missingCoRes.status).toBe(404);

    const detailRes = await request(app)
      .get(`/api/companies/${activeCo._id}`)
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.contacts).toHaveLength(1);

    const updateRes = await request(app)
      .patch(`/api/contacts/${contactId}`)
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ jobTitle: 'COO' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.contact.jobTitle).toBe('COO');

    const mktDel = await request(app)
      .delete(`/api/contacts/${contactId}`)
      .set('Authorization', `Bearer ${marketingAuth.token}`);
    expect(mktDel.status).toBe(403);

    const repDel = await request(app)
      .delete(`/api/contacts/${contactId}`)
      .set('Authorization', `Bearer ${repAuth.token}`);
    expect(repDel.status).toBe(200);
    expect(mockContacts).toHaveLength(0);
  });

  it('uses Mongoose Document.toObject(), checks duplicate email on PATCH contact, blocks archived company PATCH, and protects team manager on approveUser', async () => {
    const co = await Company.create({
      name: 'Doc Test Co',
      industry: 'Tech',
      employeeCount: 40,
      size: 'Small',
    });

    const rawDoc = {
      _id: mockNextId('cont'),
      company: co._id,
      name: 'Doc Contact',
      email: 'doc@acme.in',
      phone: '',
      jobTitle: '',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const mongooseLikeDoc = {
      $__: {},
      _doc: rawDoc,
      toObject: () => ({ ...rawDoc }),
    };
    jest.spyOn(Contact, 'create').mockResolvedValueOnce(mongooseLikeDoc);

    const docRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ company: co._id, name: 'Doc Contact', email: 'doc@acme.in' });
    expect(docRes.status).toBe(201);
    expect(docRes.body.data.contact.id).toBe(rawDoc._id);
    expect(docRes.body.data.contact.email).toBe('doc@acme.in');

    const c1 = await Contact.create({ company: co._id, name: 'One', email: 'one@co.in' });
    const c2 = await Contact.create({ company: co._id, name: 'Two', email: 'two@co.in' });
    const dupPatch = await request(app)
      .patch(`/api/contacts/${c2._id}`)
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ email: c1.email });
    expect(dupPatch.status).toBe(409);

    co.archived = true;
    await co.save();
    const archPatch = await request(app)
      .patch(`/api/companies/${co._id}`)
      .set('Authorization', `Bearer ${repAuth.token}`)
      .send({ name: 'Should Fail' });
    expect(archPatch.status).toBe(400);

    const teamRes = await request(app)
      .post('/api/teams')
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ name: 'South Team', managerId: managerAuth.user._id, memberIds: [repAuth.user._id] });
    expect(teamRes.status).toBe(201);

    const demoteMgr = await request(app)
      .patch(`/api/users/${managerAuth.user._id}/approve`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ role: 'Sales Representative', status: 'active' });
    expect(demoteMgr.status).toBe(400);

    const demoteRep = await request(app)
      .patch(`/api/users/${repAuth.user._id}/approve`)
      .set('Authorization', `Bearer ${adminAuth.token}`)
      .send({ role: 'Marketing Manager', status: 'active' });
    expect(demoteRep.status).toBe(200);
    expect(demoteRep.body.data.user.team).toBeNull();
    expect(mockUsers.find((u) => u._id === repAuth.user._id).team).toBeNull();
  });
});
