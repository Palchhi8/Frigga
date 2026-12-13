const request = require('supertest');
const app = require('../src/app');

const user = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'secret123',
};

describe('Auth API', () => {
  it('register success', async () => {
    const res = await request(app).post('/api/auth/register').send(user);

    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe(user.email);
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('duplicate email returns 409', async () => {
    await request(app).post('/api/auth/register').send(user);

    const res = await request(app).post('/api/auth/register').send(user);

    expect(res.status).toBe(409);
  });

  it('login success', async () => {
    await request(app).post('/api/auth/register').send(user);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: user.password });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.email).toBe(user.email);
  });

  it('wrong password returns 401', async () => {
    await request(app).post('/api/auth/register').send(user);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'wrong-password' });

    expect(res.status).toBe(401);
  });

  it('protected route without a token returns 401', async () => {
    const res = await request(app).get('/api/monitors');

    expect(res.status).toBe(401);
  });
});
