const crypto = require('crypto');
const request = require('supertest');
const app = require('../src/app');
const sequelize = require('../src/config/database');
const Client = require('../src/dal/models/client.model');
const {hashApiKey} = require('../src/middlewares/auth.middleware');
const {headersFor} = require('./helpers');

const testClient = {id: crypto.randomUUID(), apiKey: 'workflow-test-key'};
const headers = headersFor(testClient, 'ahmed', 'admin');
let client;

beforeAll(async () => {
  client = await Client.create({
    id: testClient.id,
    name: 'Test client',
    api_key_hash: hashApiKey('workflow-test-key'),
  });
});

afterAll(async () => {
  await sequelize.close();
});

describe('POST /v1/workflows', () => {
  it('creates a workflow', async () => {
    const res = await request(app)
      .post('/v1/workflows')
      .set(headers)
      .send({
        name: 'Review only',
        statuses: ['in_review', 'done'],
        transitions: [{from: 'in_review', to: 'done', by: ['reviewer']}],
      });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Review only');
  });

  it('refuses a manager', async () => {
    const res = await request(app)
      .post('/v1/workflows')
      .set(headersFor(testClient, 'ahmed', 'manager'))
      .send({
        name: 'Not allowed',
        statuses: ['in_review', 'done'],
        transitions: [{from: 'in_review', to: 'done', by: ['reviewer']}],
      });

    expect(res.status).toBe(403);
  });

  it('refuses a move to a status that does not exist', async () => {
    const res = await request(app)
      .post('/v1/workflows')
      .set(headers)
      .send({
        name: 'Broken',
        statuses: ['new', 'closed'],
        transitions: [{from: 'new', to: 'done', by: ['assignee']}],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Unknown status in move new -> done');
  });
});

describe('a task in a chosen workflow', () => {
  it('starts in the first status and follows its moves', async () => {
    const workflow = await request(app)
      .post('/v1/workflows')
      .set(headers)
      .send({
        name: 'Quick review',
        statuses: ['new', 'closed'],
        transitions: [{from: 'new', to: 'closed', by: ['assignee']}],
      });

    const task = await request(app)
      .post('/v1/tasks')
      .set(headers)
      .send({
        task_type: 'quick_check',
        title: 'Check once',
        assignee_id: 'ahmed',
        workflow_id: workflow.body.id,
        target: {kind: 'item', items: [{type: 'place', id: '1'}]},
      });
    expect(task.body.status).toBe('new');

    const moved = await request(app)
      .post(`/v1/tasks/${task.body.id}/transition`)
      .set(headers)
      .send({to: 'closed'});
    expect(moved.body.status).toBe('closed');
  });
  it('refuses a workflow the client does not have', async () => {
    const res = await request(app)
      .post('/v1/tasks')
      .set(headers)
      .send({
        task_type: 'quick_check',
        title: 'No such workflow',
        workflow_id: '00000000-0000-0000-0000-000000000000',
        target: {kind: 'item', items: [{type: 'place', id: '2'}]},
      });
    expect(res.status).toBe(400);
  });
});

describe('GET /v1/workflows', () => {
  it('lists only the workflows of the client, also for a worker', async () => {
    await request(app)
      .post('/v1/workflows')
      .set(headers)
      .send({
        name: 'Listed',
        statuses: ['new', 'closed'],
        transitions: [{from: 'new', to: 'closed', by: ['assignee']}],
      });

    const res = await request(app)
      .get('/v1/workflows')
      .set(headersFor(testClient, 'ahmed', 'worker'));

    expect(res.status).toBe(200);
    expect(res.body.map((workflow) => workflow.name)).toContain('Listed');
    expect(res.body.every((workflow) => workflow.client_id === client.id)).toBe(true);
  });
});
