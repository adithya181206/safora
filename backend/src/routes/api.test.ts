import request from 'supertest';

// In-memory Firestore & Firebase Auth mock
const store: Record<string, Record<string, Record<string, unknown>>> = {
  users: {},
  analyses: {},
  trustedContacts: {},
  scamReports: {},
  scamPatterns: {},
  feedback: {},
  adminLogs: {},
};

function resetStore() {
  for (const key of Object.keys(store)) {
    store[key] = {};
  }
}

function makeDocRef(colName: string, id: string) {
  return {
    id,
    _colName: colName,
    async get() {
      const data = store[colName]?.[id];
      return {
        id,
        exists: Boolean(data),
        data: () => (data ? { ...data } : undefined),
        ref: makeDocRef(colName, id),
      };
    },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      if (!store[colName]) store[colName] = {};
      if (opts?.merge && store[colName][id]) {
        store[colName][id] = { ...store[colName][id], ...data };
      } else {
        store[colName][id] = { ...data };
      }
    },
    async update(data: Record<string, unknown>) {
      if (!store[colName]?.[id]) throw new Error(`Doc ${colName}/${id} not found`);
      store[colName][id] = { ...store[colName][id], ...data };
    },
    async delete() {
      if (store[colName]) delete store[colName][id];
    },
  };
}

function makeQuery(
  colName: string,
  filters: Array<{ field: string; op: string; value: unknown }> = [],
  limitCount?: number
) {
  const query = {
    where(field: string, op: string, value: unknown) {
      return makeQuery(colName, [...filters, { field, op, value }], limitCount);
    },
    limit(n: number) {
      return makeQuery(colName, filters, n);
    },
    doc(id: string) {
      return makeDocRef(colName, id);
    },
    async get() {
      const col = store[colName] || {};
      let entries = Object.entries(col).filter(([, data]) =>
        filters.every((f) => f.op === '==' && data[f.field] === f.value)
      );
      if (typeof limitCount === 'number') {
        entries = entries.slice(0, limitCount);
      }
      const docs = entries.map(([id, data]) => ({
        id,
        exists: true,
        data: () => ({ ...data }),
        ref: makeDocRef(colName, id),
      }));
      return {
        empty: docs.length === 0,
        size: docs.length,
        docs,
      };
    },
  };
  return query;
}

const mockDb = {
  collection: (name: string) => makeQuery(name),
  batch: () => {
    const ops: Array<() => Promise<void>> = [];
    return {
      set(ref: ReturnType<typeof makeDocRef>, data: Record<string, unknown>) {
        ops.push(() => ref.set(data));
      },
      delete(ref: ReturnType<typeof makeDocRef>) {
        ops.push(() => ref.delete());
      },
      async commit() {
        for (const op of ops) await op();
      },
    };
  },
};

const mockAuth = {
  verifyIdToken: jest.fn(async (token: string) => {
    if (token === 'valid-user-token') {
      return { uid: 'user-1', email: 'elder@example.com', name: 'Elder User' };
    }
    if (token === 'valid-other-token') {
      return { uid: 'user-2', email: 'other@example.com', name: 'Other User' };
    }
    if (token === 'valid-admin-token') {
      return { uid: 'admin-1', email: 'admin@scamsathi.in', name: 'Admin', role: 'ADMIN' };
    }
    throw new Error('Invalid token');
  }),
};

jest.mock('../lib/firebase', () => ({
  getDb: () => mockDb,
  getFirebaseAuth: () => mockAuth,
}));

import app from '../app';

describe('ScamSathi API Integration Tests', () => {
  beforeEach(() => {
    resetStore();
    jest.clearAllMocks();
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('rejects unauthenticated requests to protected routes', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('provisions user profile on GET /api/auth/me and updates settings', async () => {
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer valid-user-token');

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('elder@example.com');
    expect(meRes.body.user.role).toBe('USER');

    const patchRes = await request(app)
      .patch('/api/auth/settings')
      .set('Authorization', 'Bearer valid-user-token')
      .send({ preferredLanguage: 'te', retentionDays: 30 });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.user.preferredLanguage).toBe('te');
    expect(patchRes.body.user.retentionDays).toBe(30);

    const badPatch = await request(app)
      .patch('/api/auth/settings')
      .set('Authorization', 'Bearer valid-user-token')
      .send({ retentionDays: 2 });

    expect(badPatch.status).toBe(400);
  });

  it('enforces ADMIN role on /api/admin/stats', async () => {
    const userRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', 'Bearer valid-user-token');
    expect(userRes.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', 'Bearer valid-admin-token');
    expect(adminRes.status).toBe(200);
    expect(adminRes.body).toHaveProperty('totalUsers');
    expect(adminRes.body).toHaveProperty('totalAnalyses');
  });

  it('analyzes a scam message, lists history, and enforces owner-only delete', async () => {
    const analyzeRes = await request(app)
      .post('/api/analyze/message')
      .set('Authorization', 'Bearer valid-user-token')
      .send({
        text: 'URGENT: Your SBI bank account will be blocked! Complete KYC at http://bit.ly/verify-kyc and share OTP 482910 immediately!',
        language: 'en',
        storeHistory: true,
      });

    expect(analyzeRes.status).toBe(200);
    expect(analyzeRes.body.riskLevel).toBe('HIGH');
    expect(analyzeRes.body.analysisId).toBeTruthy();

    const analysisId = analyzeRes.body.analysisId as string;

    const listRes = await request(app)
      .get('/api/analyses')
      .set('Authorization', 'Bearer valid-user-token');
    expect(listRes.status).toBe(200);
    expect(listRes.body.total).toBe(1);
    expect(listRes.body.analyses[0].id).toBe(analysisId);

    // Other user cannot delete
    const forbiddenDel = await request(app)
      .delete(`/api/analyses/${analysisId}`)
      .set('Authorization', 'Bearer valid-other-token');
    expect(forbiddenDel.status).toBe(403);

    // Owner can delete
    const okDel = await request(app)
      .delete(`/api/analyses/${analysisId}`)
      .set('Authorization', 'Bearer valid-user-token');
    expect(okDel.status).toBe(200);
  });

  it('manages trusted contacts and enforces max 5 limit', async () => {
    for (let i = 1; i <= 5; i++) {
      const res = await request(app)
        .post('/api/trusted-contacts')
        .set('Authorization', 'Bearer valid-user-token')
        .send({ name: `Contact ${i}`, phone: `+91987654321${i}`, relationship: 'Family' });
      expect(res.status).toBe(201);
    }

    const sixth = await request(app)
      .post('/api/trusted-contacts')
      .set('Authorization', 'Bearer valid-user-token')
      .send({ name: 'Contact 6', phone: '+919876543216', relationship: 'Friend' });
    expect(sixth.status).toBe(400);

    const list = await request(app)
      .get('/api/trusted-contacts')
      .set('Authorization', 'Bearer valid-user-token');
    expect(list.status).toBe(200);
    expect(list.body.contacts).toHaveLength(5);
  });

  it('creates redacted scam reports and submits feedback', async () => {
    const reportRes = await request(app)
      .post('/api/reports')
      .set('Authorization', 'Bearer valid-user-token')
      .send({
        category: 'OTP_SCAM',
        callerNumber: '+919999988888',
        description: 'Asked for OTP 123456 to unblock account',
      });

    expect(reportRes.status).toBe(201);
    expect(reportRes.body.complaintRef).toMatch(/^CYBER-\d{4}-CALL-/);

    const analyzeRes = await request(app)
      .post('/api/analyze/url')
      .set('Authorization', 'Bearer valid-user-token')
      .send({ url: 'http://192.168.1.10/login-kyc', storeHistory: true });
    expect(analyzeRes.status).toBe(200);

    const fbRes = await request(app)
      .post('/api/feedback')
      .set('Authorization', 'Bearer valid-user-token')
      .send({
        analysisId: analyzeRes.body.analysisId,
        correctPrediction: true,
        comment: 'Accurate warning',
      });
    expect(fbRes.status).toBe(201);
  });
});
