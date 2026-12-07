const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test-jwt-secret-key';
process.env.JWT_EXPIRES_IN = '1h';

const mockStore = [];
let mockIdCounter = 1;

const mockMakeQuery = (resolver) => {
  let includePassword = false;
  let useLean = false;

  const exec = async () => {
    const result = await resolver({ includePassword, useLean });
    return result;
  };

  const query = {
    select(fields) {
      if (typeof fields === 'string' && fields.includes('+passwordHash')) {
        includePassword = true;
      }
      return query;
    },
    sort() {
      return query;
    },
    skip(n) {
      query._skip = n;
      return query;
    },
    limit(n) {
      query._limit = n;
      return query;
    },
    lean() {
      useLean = true;
      return query;
    },
    then(resolve, reject) {
      return exec().then(resolve, reject);
    },
    catch(reject) {
      return exec().catch(reject);
    },
  };

  return query;
};

const mockWrapDoc = (record, { includePassword = false } = {}) => {
  if (!record) return null;
  const clone = { ...record };
  if (!includePassword) {
    delete clone.passwordHash;
  }
  clone.save = async () => {
    const idx = mockStore.findIndex((u) => String(u._id) === String(clone._id));
    if (idx !== -1) {
      mockStore[idx] = {
        ...mockStore[idx],
        ...clone,
        passwordHash: clone.passwordHash ?? mockStore[idx].passwordHash,
        updatedAt: new Date(),
      };
    }
    return clone;
  };
  clone.toObject = () => {
    const obj = { ...clone };
    delete obj.save;
    delete obj.toObject;
    return obj;
  };
  return clone;
};

const mockMatchesFilter = (user, filter = {}) => {
  if (filter.status && user.status !== filter.status) return false;
  if (filter.role && user.role !== filter.role) return false;
  if (filter.$or) {
    const ok = filter.$or.some((cond) => {
      if (cond.name instanceof RegExp) return cond.name.test(user.name);
      if (cond.email instanceof RegExp) return cond.email.test(user.email);
      return false;
    });
    if (!ok) return false;
  }
  return true;
};

jest.mock('../models/Team', () => ({
  exists: async () => null,
}));

jest.mock('../models/User', () => {
  const actualUser = jest.requireActual('../models/User');
  return {
    schema: actualUser.schema,
    ROLES: actualUser.ROLES,
    STATUSES: actualUser.STATUSES,
    async create(data) {
      const normalizedEmail = String(data.email).trim().toLowerCase();
      if (mockStore.some((u) => u.email === normalizedEmail)) {
        const dupErr = new Error('Duplicate key');
        dupErr.code = 11000;
        dupErr.keyValue = { email: normalizedEmail };
        throw dupErr;
      }
      const now = new Date();
      const doc = {
        _id: `507f1f77bcf86cd7994390${String(mockIdCounter++).padStart(2, '0')}`,
        name: String(data.name).trim(),
        email: normalizedEmail,
        passwordHash: data.passwordHash,
        role: data.role ?? null,
        status: data.status ?? 'pending',
        team: data.team ?? null,
        createdAt: now,
        updatedAt: now,
      };
      mockStore.push(doc);
      return mockWrapDoc(doc, { includePassword: true });
    },
    findOne(filter) {
      return mockMakeQuery(async ({ includePassword }) => {
        const found = mockStore.find((u) =>
          Object.entries(filter).every(([k, v]) => String(u[k]) === String(v))
        );
        return mockWrapDoc(found, { includePassword });
      });
    },
    findById(id) {
      return mockMakeQuery(async ({ includePassword }) => {
        const found = mockStore.find((u) => String(u._id) === String(id));
        return mockWrapDoc(found, { includePassword });
      });
    },
    find(filter = {}) {
      const query = mockMakeQuery(async ({ includePassword, useLean }) => {
        let items = mockStore.filter((u) => mockMatchesFilter(u, filter));
        if (query._skip) items = items.slice(query._skip);
        if (query._limit) items = items.slice(0, query._limit);
        return items.map((u) => {
          const wrapped = mockWrapDoc(u, { includePassword });
          return useLean ? wrapped.toObject() : wrapped;
        });
      });
      return query;
    },
    async countDocuments(filter = {}) {
      return mockStore.filter((u) => mockMatchesFilter(u, filter)).length;
    },
  };
});

const app = require('../app');
const User = require('../models/User');

describe('User model schema & indexes', () => {
  it('enforces passwordHash select:false and required indexes', () => {
    const pwdPath = User.schema.path('passwordHash');
    expect(pwdPath.options.select).toBe(false);

    const indexes = User.schema.indexes();
    const hasEmailUnique = indexes.some(([fields, opts]) => fields.email === 1 && opts.unique);
    const hasStatusRole = indexes.some(([fields]) => fields.status === 1 && fields.role === 1);
    expect(hasEmailUnique).toBe(true);
    expect(hasStatusRole).toBe(true);
  });
});

describe('Step 2: Auth & User RBAC', () => {
  beforeEach(() => {
    mockStore.length = 0;
    mockIdCounter = 1;
  });

  const registerUser = (overrides = {}) =>
    request(app)
      .post('/api/auth/register')
      .send({
        name: 'Asha Rao',
        email: 'asha@acme.in',
        password: 'Password123!',
        ...overrides,
      });

  const seedAdmin = async (email = 'admin@marketpulse.in') => {
    const bcrypt = require('bcryptjs');
    const passwordHash = await bcrypt.hash('AdminPass123!', 10);
    return User.create({
      name: 'Root Admin',
      email,
      passwordHash,
      role: 'Admin',
      status: 'active',
    });
  };

  it('registers user as pending with null role, hashed password, and rejects duplicate email', async () => {
    const res = await registerUser();

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeUndefined();
    expect(res.body.data.user).toMatchObject({
      name: 'Asha Rao',
      email: 'asha@acme.in',
      role: null,
      status: 'pending',
    });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(mockStore[0].passwordHash).not.toBe('Password123!');
    expect(mockStore[0].passwordHash.startsWith('$2')).toBe(true);

    const dupRes = await registerUser();
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);
  });

  it('blocks login for pending and inactive accounts and rejects bad credentials', async () => {
    await registerUser();

    const pendingRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'Password123!' });
    expect(pendingRes.status).toBe(403);
    expect(pendingRes.body.message).toMatch(/approval/i);

    mockStore[0].status = 'inactive';
    const inactiveRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'Password123!' });
    expect(inactiveRes.status).toBe(403);
    expect(inactiveRes.body.message).toMatch(/disabled/i);

    mockStore[0].status = 'active';
    mockStore[0].role = 'Sales Representative';
    const badPwdRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'WrongPassword!' });
    expect(badPwdRes.status).toBe(401);
  });

  it('allows Admin approval, blocks non-Admin callers, and protects sole active Admin', async () => {
    const admin = await seedAdmin();
    const reg = await registerUser();
    const targetId = reg.body.data.user.id;

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@marketpulse.in', password: 'AdminPass123!' });
    expect(adminLogin.status).toBe(200);
    const adminToken = adminLogin.body.data.token;

    const approveRes = await request(app)
      .patch(`/api/users/${targetId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'Sales Representative', status: 'active' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.user).toMatchObject({
      id: targetId,
      role: 'Sales Representative',
      status: 'active',
    });

    const repLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'Password123!' });
    const repToken = repLogin.body.data.token;

    const forbiddenApprove = await request(app)
      .patch(`/api/users/${targetId}/approve`)
      .set('Authorization', `Bearer ${repToken}`)
      .send({ role: 'Admin', status: 'active' });
    expect(forbiddenApprove.status).toBe(403);

    const soleAdminDeactivate = await request(app)
      .patch(`/api/users/${admin._id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'Sales Manager', status: 'inactive' });
    expect(soleAdminDeactivate.status).toBe(400);
  });

  it('authenticates active users, enforces JWT on /me and /logout, and blocks invalid tokens', async () => {
    await registerUser();
    mockStore[0].status = 'active';
    mockStore[0].role = 'Marketing Manager';

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'Password123!' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.token).toEqual(expect.any(String));
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();

    const token = loginRes.body.data.token;

    const noTokenRes = await request(app).get('/api/auth/me');
    expect(noTokenRes.status).toBe(401);

    const expiredToken = jwt.sign({ id: mockStore[0]._id }, process.env.JWT_SECRET, {
      expiresIn: -10,
    });
    const expiredRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);
    expect(expiredRes.status).toBe(401);

    const meRes = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('asha@acme.in');

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);
  });

  it('updates own name via PATCH /api/auth/me and blocks role or status self-escalation', async () => {
    await registerUser();
    mockStore[0].status = 'active';
    mockStore[0].role = 'Sales Representative';

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'Password123!' });
    const token = loginRes.body.data.token;

    const updateRes = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Asha K. Rao' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.user.name).toBe('Asha K. Rao');

    const escalateRes = await request(app)
      .patch('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Asha K. Rao', role: 'Admin' });
    expect(escalateRes.status).toBe(403);
    expect(mockStore[0].role).toBe('Sales Representative');
  });

  it('changes password only when currentPassword matches', async () => {
    await registerUser();
    mockStore[0].status = 'active';
    mockStore[0].role = 'Sales Representative';

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'Password123!' });
    const token = loginRes.body.data.token;

    const wrongRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'WrongPassword!', newPassword: 'NewPassword456!' });
    expect(wrongRes.status).toBe(401);

    const okRes = await request(app)
      .patch('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' });
    expect(okRes.status).toBe(200);

    const newLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'asha@acme.in', password: 'NewPassword456!' });
    expect(newLoginRes.status).toBe(200);
  });

  it('lists and filters users for Admin only without exposing passwordHash', async () => {
    await seedAdmin();
    await registerUser({ name: 'Pending Rep', email: 'pending@acme.in' });

    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@marketpulse.in', password: 'AdminPass123!' });
    const adminToken = adminLogin.body.data.token;

    const listRes = await request(app)
      .get('/api/users?status=pending&search=Pending')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.users).toHaveLength(1);
    expect(listRes.body.data.users[0].email).toBe('pending@acme.in');
    expect(listRes.body.data.users[0].passwordHash).toBeUndefined();
  });
});
