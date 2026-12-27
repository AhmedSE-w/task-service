const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const sequelize = require('../src/config/database');
const Client = require('../src/dal/models/client.model');
const User = require('../src/dal/models/user.model');
const {hashApiKey} = require('../src/middlewares/auth.middleware');
const {headersFor} = require('./helpers');

const testClient = {id: crypto.randomUUID(), apiKey: 'users-test-key'};
const otherClient = {id: crypto.randomUUID(), apiKey: 'other-users-test-key'};

const addUser = (client, username, name, role) =>
  User.create({client_id: client.id, username, name, role, password_hash: 'secret-hash'});

const listUsers = (role) =>
  request(app)
    .get('/v1/users')
    .set(headersFor(testClient, 'someone', role));

beforeAll(async () => {
  for (const client of [testClient, otherClient]) {
    await Client.create({
      id: client.id,
      name: 'Test client',
      api_key_hash: hashApiKey(client.apiKey),
    });
  }
  await addUser(testClient, 'hisham', 'Hisham', 'worker');
  await addUser(testClient, 'ali', 'Ali', 'manager');
  await addUser(otherClient, 'stranger', 'Stranger', 'worker');
});

afterAll(async () => {
  await sequelize.close();
});

describe('GET /v1/users', () => {
  // toEqual on the whole answer also proves that the password hash
  // and the users of another client are not in it.
  it.each(['manager', 'admin'])('lists the users of the client for a %s', async (role) => {
    const res = await listUsers(role);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {username: 'ali', name: 'Ali', role: 'manager'},
      {username: 'hisham', name: 'Hisham', role: 'worker'},
    ]);
  });

  it('refuses a worker', async () => {
    const res = await listUsers('worker');

    expect(res.status).toBe(403);
  });
});
