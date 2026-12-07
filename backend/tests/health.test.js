const request = require('supertest');
const { getAllowedOrigins } = require('../config/cors');

jest.mock('mongoose', () => {
  const actual = jest.requireActual('mongoose');
  return {
    Schema: actual.Schema,
    model: (...args) => actual.model(...args),
    models: actual.models,
    connection: { readyState: 1 },
    set: jest.fn(),
    connect: jest.fn(),
  };
});

const app = require('../app');

describe('Health and 404 endpoints', () => {
  it('GET /api/health returns 200 with standard success envelope', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        db: 'connected',
      },
      message: 'Service healthy',
    });
  });

  it('GET /api/nonexistent returns 404 with standard error envelope', async () => {
    const res = await request(app).get('/api/nonexistent');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: expect.any(String),
      errors: [],
    });
  });

  it('parses comma-separated CLIENT_URL and DEMO_SITE_URL CORS origins cleanly', () => {
    const prevClient = process.env.CLIENT_URL;
    const prevDemo = process.env.DEMO_SITE_URL;
    process.env.CLIENT_URL = 'https://app.pages.dev/, https://preview.pages.dev';
    process.env.DEMO_SITE_URL = 'https://demo.pages.dev/';

    try {
      expect(getAllowedOrigins({ includeDemoSite: true })).toEqual([
        'https://app.pages.dev',
        'https://preview.pages.dev',
        'https://demo.pages.dev',
      ]);
      expect(getAllowedOrigins({ includeDemoSite: false })).toEqual([
        'https://app.pages.dev',
        'https://preview.pages.dev',
      ]);
    } finally {
      process.env.CLIENT_URL = prevClient;
      process.env.DEMO_SITE_URL = prevDemo;
    }
  });
});
