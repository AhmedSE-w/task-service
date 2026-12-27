const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const sequelize = require('../src/config/database');
const Client = require('../src/dal/models/client.model');
const {hashApiKey} = require('../src/middlewares/auth.middleware');
const {headersFor} = require('./helpers');

const testClient = {id: crypto.randomUUID(), apiKey: 'project-test-key'};
const headers = headersFor(testClient, 'ahmed', 'manager');

beforeAll(async () => {
  await Client.create({
    id: testClient.id,
    name: 'Test client',
    api_key_hash: hashApiKey('project-test-key'),
  });
});

afterAll(async () => {
  await sequelize.close();
});

describe('POST /v1/projects', () => {
  it('lets a manager create a project', async () => {
    const res = await request(app)
      .post('/v1/projects')
      .set(headers)
      .send({name: 'Riyadh pharmacies'});

    expect(res.status).toBe(201);
    expect(res.body.owner_id).toBe('ahmed');
  });

  it('refuses a worker', async () => {
    const res = await request(app)
      .post('/v1/projects')
      .set(headersFor(testClient, 'ahmed', 'worker'))
      .send({name: 'Not allowed'});

    expect(res.status).toBe(403);
  });
});

describe('GET /v1/projects', () => {
  it('lists the projects of the client', async () => {
    const res = await request(app).get('/v1/projects').set(headers);

    expect(res.status).toBe(200);
    expect(res.body.map((project) => project.name)).toContain('Riyadh pharmacies');
  });
});

describe('GET /v1/projects/:id', () => {
  it('returns the project with progress counts', async () => {
    const project = await request(app).post('/v1/projects').set(headers).send({
      name: 'Counted',
    });
    const task = {
      task_type: 'verify_poi',
      title: 'In project',
      project_id: project.body.id,
    };
    await request(app)
      .post('/v1/tasks')
      .set(headers)
      .send({...task, target: {kind: 'item', items: [{type: 'poi', id: '1'}]}});
    await request(app)
      .post('/v1/tasks')
      .set(headers)
      .send({...task, target: {kind: 'item', items: [{type: 'poi', id: '2'}]}});

    const res = await request(app).get(`/v1/projects/${project.body.id}`).set(headers);

    expect(res.status).toBe(200);
    expect(res.body.progress).toEqual({to_do: 2});
  });
});

describe('PATCH /v1/projects/:id', () => {
  it('lets a manager close a project', async () => {
    const project = await request(app).post('/v1/projects').set(headers).send({name: 'Close me'});

    const res = await request(app)
      .patch(`/v1/projects/${project.body.id}`)
      .set(headers)
      .send({status: 'closed'});

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('closed');
  });
});

describe('POST /v1/projects/:id/assign', () => {
  it('split unassigned tasks by percentage', async () => {
    const project = await request(app).post('/v1/projects').set(headers).send({name: 'Split me'});
    const task = {
      task_type: 'verify_poi',
      title: 'To split',
      project_id: project.body.id,
    };

    for (let i = 0; i < 7; i++) {
      await request(app)
        .post('/v1/tasks')
        .set(headers)
        .send({...task, target: {kind: 'item', items: [{type: 'poi', id: String(i)}]}});
    }

    const res = await request(app)
      .post(`/v1/projects/${project.body.id}/assign`)
      .set(headers)
      .send({
        splits: [
          {user_id: 'hisham', percent: 50},
          {user_id: 'faisal', percent: 30},
          {user_id: 'ahmed', percent: 20},
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.map((split) => split.count)).toEqual([4, 2, 1]);
  });

  it('refuses if percentages that do not add up to 100', async () => {
    const project = await request(app).post('/v1/projects').set(headers).send({name: 'Bad split'});

    const res = await request(app)
      .post(`/v1/projects/${project.body.id}/assign`)
      .set(headers)
      .send({
        splits: [
          {user_id: 'hisham', percent: 50},
          {user_id: 'faisal', percent: 40},
        ],
      });

    expect(res.status).toBe(400);
  });
});
