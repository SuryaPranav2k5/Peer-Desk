const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const Resource = require('../src/models/Resource');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await Resource.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('PeerDesk API', () => {
  let aliceToken;
  let bobToken;
  let podId;
  let resourceId;

  test('POST /api/auth/register creates a user and rejects duplicate email', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('alice@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
    aliceToken = res.body.token;

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alice 2',
      email: 'alice@example.com',
      password: 'password123',
    });
    expect(dupRes.status).toBe(409);
  });

  test('POST /api/auth/login succeeds with valid credentials and fails with wrong password', async () => {
    const okRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'password123',
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.token).toBeTruthy();

    const badRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'wrong-password',
    });
    expect(badRes.status).toBe(401);
  });

  test('GET /api/auth/me requires JWT and returns current user', async () => {
    const unauthRes = await request(app).get('/api/auth/me');
    expect(unauthRes.status).toBe(401);

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('alice@example.com');
  });

  test('Pods CRUD and join flow', async () => {
    const bobReg = await request(app).post('/api/auth/register').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'password123',
    });
    bobToken = bobReg.body.token;

    const createRes = await request(app)
      .post('/api/pods')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'SIH Study Pod', description: 'Notes and architecture links' });

    expect(createRes.status).toBe(201);
    podId = createRes.body.pod._id;

    // Non-member Bob cannot read resources in Alice's pod yet
    const forbiddenRes = await request(app)
      .get(`/api/resources?podId=${podId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(forbiddenRes.status).toBe(403);

    // Bob joins the pod
    const joinRes = await request(app)
      .post(`/api/pods/${podId}/join`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(joinRes.status).toBe(200);
    expect(joinRes.body.pod.members.length).toBe(2);
  });

  test('Private pods are hidden from public discovery and require an invite code', async () => {
    const privRes = await request(app)
      .post('/api/pods')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Secret Sprint Pod', visibility: 'private' });

    expect(privRes.status).toBe(201);
    expect(privRes.body.pod.visibility).toBe('private');
    expect(privRes.body.pod.inviteCode).toBeTruthy();

    const privatePodId = privRes.body.pod._id;
    const inviteCode = privRes.body.pod.inviteCode;

    // Bob should not see Alice's private pod in scope=all
    const discoverRes = await request(app)
      .get('/api/pods?scope=all')
      .set('Authorization', `Bearer ${bobToken}`);
    expect(discoverRes.status).toBe(200);
    expect(discoverRes.body.pods.some((p) => p._id === privatePodId)).toBe(false);

    // Bob cannot join without invite code
    const badJoin = await request(app)
      .post(`/api/pods/${privatePodId}/join`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({});
    expect(badJoin.status).toBe(403);

    // Bob submits join request with invite code -> 202 pending
    const codeJoin = await request(app)
      .post('/api/pods/join-by-code')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ inviteCode });
    expect(codeJoin.status).toBe(202);
    expect(codeJoin.body.status).toBe('pending');

    // Duplicate pending request returns 409
    const dupPending = await request(app)
      .post('/api/pods/join-by-code')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ inviteCode });
    expect(dupPending.status).toBe(409);

    // Bob still cannot access private pod before owner accepts
    const stillForbidden = await request(app)
      .get(`/api/pods/${privatePodId}`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(stillForbidden.status).toBe(403);

    // Owner (Alice) sees pending request and accepts Bob
    const alicePodRes = await request(app)
      .get(`/api/pods/${privatePodId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(alicePodRes.body.pod.pendingMembers).toHaveLength(1);
    const bobId = alicePodRes.body.pod.pendingMembers[0]._id;

    // Non-owner cannot accept
    const nonOwnerAccept = await request(app)
      .post(`/api/pods/${privatePodId}/requests/${bobId}/accept`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(nonOwnerAccept.status).toBe(403);

    const acceptRes = await request(app)
      .post(`/api/pods/${privatePodId}/requests/${bobId}/accept`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.pod.pendingMembers).toHaveLength(0);

    // Joining again after acceptance returns 409
    const dupJoin = await request(app)
      .post('/api/pods/join-by-code')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ inviteCode });
    expect(dupJoin.status).toBe(409);

    // Non-existent invite code returns 404
    const missingJoin = await request(app)
      .post('/api/pods/join-by-code')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ inviteCode: 'DOESNOTEXIST' });
    expect(missingJoin.status).toBe(404);

    // Creator can rotate invite code; Bob can leave pod; creator cannot leave
    const rotateRes = await request(app)
      .post(`/api/pods/${privatePodId}/rotate-invite`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(rotateRes.status).toBe(200);
    expect(rotateRes.body.pod.inviteCode).not.toBe(inviteCode);

    const leaveRes = await request(app)
      .post(`/api/pods/${privatePodId}/leave`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(leaveRes.status).toBe(200);

    const creatorLeaveRes = await request(app)
      .post(`/api/pods/${privatePodId}/leave`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(creatorLeaveRes.status).toBe(400);
  });

  test('Resources CRUD, validation failure, text search, and tag filtering', async () => {
    // Validation failure: note without content
    const invalidRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Empty Note',
        type: 'note',
        content: '',
        podId,
      });
    expect(invalidRes.status).toBe(400);

    // Validation failure: link with non-http(s) URL
    const badUrlRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'Bad Link',
        type: 'link',
        url: 'javascript:alert(1)',
        podId,
      });
    expect(badUrlRes.status).toBe(400);

    // Happy path: create note
    const noteRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({
        title: 'MongoDB Indexing Guide',
        type: 'note',
        content: 'Use compound indexes and text indexes for fast pod search.',
        tags: ['MongoDB', 'Backend'],
        podId,
      });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.resource.tags).toEqual(['mongodb', 'backend']);
    resourceId = noteRes.body.resource._id;

    // Create link
    const linkRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${bobToken}`)
      .send({
        title: 'React Router Docs',
        type: 'link',
        url: 'https://reactrouter.com',
        tags: ['frontend'],
        podId,
      });
    expect(linkRes.status).toBe(201);

    // Text search for q=compound
    const searchRes = await request(app)
      .get(`/api/resources?podId=${podId}&q=compound`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.resources).toHaveLength(1);
    expect(searchRes.body.resources[0].title).toBe('MongoDB Indexing Guide');

    // Partial-word regex fallback for q=compo
    const partialRes = await request(app)
      .get(`/api/resources?podId=${podId}&q=compo`)
      .set('Authorization', `Bearer ${bobToken}`);
    expect(partialRes.status).toBe(200);
    expect(partialRes.body.resources).toHaveLength(1);

    // Tag filter
    const tagRes = await request(app)
      .get(`/api/resources?podId=${podId}&tag=frontend`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(tagRes.status).toBe(200);
    expect(tagRes.body.resources).toHaveLength(1);
    expect(tagRes.body.resources[0].title).toBe('React Router Docs');
  });

  test('Comments and Analytics aggregation endpoint', async () => {
    const commentRes = await request(app)
      .post(`/api/resources/${resourceId}/comments`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ text: 'Great breakdown of text indexes!' });
    expect(commentRes.status).toBe(201);
    const commentId = commentRes.body.comment._id;

    // Register a 3rd user (Carol) who joins the pod; she cannot delete Alice's resource or Bob's comment
    const carolReg = await request(app).post('/api/auth/register').send({
      name: 'Carol',
      email: 'carol@example.com',
      password: 'password123',
    });
    const carolToken = carolReg.body.token;
    await request(app)
      .post(`/api/pods/${podId}/join`)
      .set('Authorization', `Bearer ${carolToken}`);

    const unauthDelResource = await request(app)
      .delete(`/api/resources/${resourceId}`)
      .set('Authorization', `Bearer ${carolToken}`);
    expect(unauthDelResource.status).toBe(403);

    const unauthDelComment = await request(app)
      .delete(`/api/resources/${resourceId}/comments/${commentId}`)
      .set('Authorization', `Bearer ${carolToken}`);
    expect(unauthDelComment.status).toBe(403);

    const listCommentsRes = await request(app)
      .get(`/api/resources/${resourceId}/comments`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(listCommentsRes.status).toBe(200);
    expect(listCommentsRes.body.comments).toHaveLength(1);

    const analyticsRes = await request(app)
      .get(`/api/analytics/pod/${podId}`)
      .set('Authorization', `Bearer ${aliceToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.summary.totalResources).toBe(2);
    expect(analyticsRes.body.summary.totalComments).toBe(1);
    expect(analyticsRes.body.summary.memberCount).toBe(3);
    expect(analyticsRes.body.resourcesByTag.length).toBeGreaterThanOrEqual(3);
    expect(analyticsRes.body.activityByDay.length).toBeGreaterThanOrEqual(1);
  });
});
