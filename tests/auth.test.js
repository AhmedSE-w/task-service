const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const sequelize = require('../src/config/database');
const Client = require('../src/dal/models/client.model');
const User = require('../src/dal/models/user.model');
const {hashApiKey} = require('../src/middlewares/auth.middleware');
const {hashPassword} = require('../src/services/password');
const {headersFor} = require('./helpers');

const testClient = {id: crypto.randomUUID(), apiKey: 'auth-test-key'};
const otherClient = {id: crypto.randomUUID(), apiKey: 'other-auth-test-key'};
const apiKey = {'x-api-key': testClient.apiKey};
const password = 'correct-password';

const login = (body) => request(app).post('/v1/login').set(apiKey).send(body);
const createProject = (headers) =>
  request(app)
    .post('/v1/projects')
    .set({...apiKey, ...headers})
    .send({name: 'Test'});

beforeAll(async () => {
  for (const client of [testClient, otherClient]) {
    await Client.create({
      id: client.id,
      name: 'Test client',
      api_key_hash: hashApiKey(client.apiKey),
    });
  }
  const password_hash = await hashPassword(password);
  await User.create({
    client_id: testClient.id,
    username: 'hisham',
    name: 'Hisham',
    role: 'worker',
    password_hash,
  });
  await User.create({
    client_id: testClient.id,
    username: 'ali',
    name: 'Ali',
    role: 'manager',
    password_hash,
  });
});

afterAll(async () => {
  await sequelize.close();
});

describe('POST /v1/login', () => {
  it('returns a token and the user, without the password hash', async () => {
    const res = await login({username: 'hisham', password});

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user).toEqual({username: 'hisham', name: 'Hisham', role: 'worker'});
  });

  it('lets a manager use the token to create a project', async () => {
    const {body} = await login({username: 'ali', password});
    const res = await createProject({authorization: `Bearer ${body.token}`});

    expect(res.status).toBe(201);
    expect(res.body.owner_id).toBe('ali');
  });

  it('gives the same answer for a wrong password and an unknown user', async () => {
    const wrongPassword = await login({username: 'hisham', password: 'wrong'});
    const unknownUser = await login({username: 'nobody', password});

    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(unknownUser.body).toEqual(wrongPassword.body);
  });

  it('refuses a user of another app', async () => {
    const res = await request(app)
      .post('/v1/login')
      .set('x-api-key', otherClient.apiKey)
      .send({username: 'hisham', password});

    expect(res.status).toBe(401);
  });

  it('returns 401 without an api key', async () => {
    const res = await request(app).post('/v1/login').send({username: 'hisham', password});

    expect(res.status).toBe(401);
  });

  it('returns 400 without a password', async () => {
    const res = await login({username: 'hisham'});

    expect(res.status).toBe(400);
  });
});

describe('too many wrong tries', () => {
  const tryWrong = (username) => login({username, password: 'wrong'});

  beforeAll(async () => {
    const password_hash = await hashPassword(password);
    for (const username of ['maha', 'nasser', 'dana', 'omar']) {
      await User.create({
        client_id: testClient.id,
        username,
        name: username,
        role: 'worker',
        password_hash,
      });
    }
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('blocks the username after 5 wrong tries, even with the right password', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await tryWrong('maha')).status).toBe(401);
    }

    const res = await login({username: 'maha', password});

    expect(res.status).toBe(429);
    expect(res.body.error).toBe('Too many wrong tries. Please wait 15 min and try again');
  });

  it('still lets the other users log in', async () => {
    expect((await login({username: 'ali', password})).status).toBe(200);
  });

  it('lets the username in again after 15 minutes', async () => {
    const later = Date.now() + 15 * 60000;
    jest.spyOn(Date, 'now').mockReturnValue(later);

    expect((await login({username: 'maha', password})).status).toBe(200);
  });

  it('starts counting again after a right password', async () => {
    for (let i = 0; i < 4; i++) await tryWrong('nasser');
    expect((await login({username: 'nasser', password})).status).toBe(200);
    for (let i = 0; i < 4; i++) await tryWrong('nasser');

    expect((await login({username: 'nasser', password})).status).toBe(200);
  });

  it('counts the tries that are sent at the same moment', async () => {
    const answers = await Promise.all(Array.from({length: 20}, () => tryWrong('dana')));

    expect(answers.filter((res) => res.status === 401)).toHaveLength(5);
    expect(answers.filter((res) => res.status === 429)).toHaveLength(15);
  });

  it('blocks a username that does not exist in the same way', async () => {
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await tryWrong('not-a-user')).status);

    expect(statuses).toEqual([401, 401, 401, 401, 401, 429]);
  });

  it('does not block the same username in another app', async () => {
    for (let i = 0; i < 6; i++) await tryWrong('omar');

    const res = await request(app)
      .post('/v1/login')
      .set('x-api-key', otherClient.apiKey)
      .send({username: 'omar', password: 'wrong'});

    expect(res.status).toBe(401);
  });
});

describe('a worker who tries to become a manager', () => {
  const worker = {client_id: testClient.id, role: 'worker'};
  const manager = {client_id: testClient.id, role: 'manager'};

  it('is refused with the token of a worker', async () => {
    const res = await createProject(headersFor(testClient, 'hisham', 'worker'));

    expect(res.status).toBe(403);
  });

  it('is refused when sending the role in the old header', async () => {
    const res = await createProject({
      ...headersFor(testClient, 'hisham', 'worker'),
      'x-user-id': 'ali',
      'x-user-role': 'manager',
    });

    expect(res.status).toBe(403);
  });

  it('is refused with the old headers and no token', async () => {
    const res = await createProject({'x-user-id': 'ali', 'x-user-role': 'manager'});

    expect(res.status).toBe(401);
  });

  it('is refused after changing the role inside the token', async () => {
    const [header, body, signature] = jwt.sign(worker, process.env.JWT_SECRET).split('.');
    const data = JSON.parse(Buffer.from(body, 'base64url').toString());
    const changed = Buffer.from(JSON.stringify({...data, role: 'manager'})).toString('base64url');

    const res = await createProject({authorization: `Bearer ${header}.${changed}.${signature}`});

    expect(res.status).toBe(401);
  });

  it('is refused with a token signed with another secret', async () => {
    const res = await createProject({
      authorization: `Bearer ${jwt.sign(manager, 'a-secret-the-attacker-made-up-himself')}`,
    });

    expect(res.status).toBe(401);
  });

  it('is refused with a token that has no signature', async () => {
    const token = jwt.sign(manager, null, {algorithm: 'none'});
    const res = await createProject({authorization: `Bearer ${token}`});

    expect(res.status).toBe(401);
  });
});

describe('a token', () => {
  it('stops working after it expires', async () => {
    const token = jwt.sign({client_id: testClient.id, role: 'manager'}, process.env.JWT_SECRET, {
      subject: 'ali',
      expiresIn: -1,
    });
    const res = await createProject({authorization: `Bearer ${token}`});

    expect(res.status).toBe(401);
  });

  it('does not work in another app', async () => {
    const res = await createProject({
      ...headersFor(testClient, 'ali', 'manager'),
      'x-api-key': otherClient.apiKey,
    });

    expect(res.status).toBe(401);
  });
});
