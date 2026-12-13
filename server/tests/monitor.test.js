const request = require('supertest');
const app = require('../src/app');

const validMonitor = {
  name: 'Example',
  url: 'https://example.com',
  intervalMinutes: 5,
};

const register = async (email) => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'secret123' });
  return res.body.token;
};

describe('Monitor API', () => {
  it('create valid monitor', async () => {
    const token = await register('owner@example.com');

    const res = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send(validMonitor);

    expect(res.status).toBe(201);
    expect(res.body.name).toBe(validMonitor.name);
    expect(res.body.url).toBe(validMonitor.url);
  });

  it('invalid URL returns 400', async () => {
    const token = await register('owner@example.com');

    const res = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validMonitor, url: 'not-a-url' });

    expect(res.status).toBe(400);
  });

  it('localhost rejected 400', async () => {
    const token = await register('owner@example.com');

    const res = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validMonitor, url: 'http://localhost:3000' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Private or local URLs are not allowed');
  });

  it("cannot access another user's monitor", async () => {
    const ownerToken = await register('owner@example.com');
    const otherToken = await register('other@example.com');

    const created = await request(app)
      .post('/api/monitors')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send(validMonitor);

    expect(created.status).toBe(201);

    const res = await request(app)
      .get(`/api/monitors/${created.body._id}/checks`)
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(404);
  });
});
