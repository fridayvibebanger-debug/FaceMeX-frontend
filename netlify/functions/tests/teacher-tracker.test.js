import test from 'node:test';
import assert from 'node:assert/strict';
import { answerSimilarity, createHandler, makeLearnerSummary, readTeacherTrackerConfig } from '../teacher-tracker.js';

const userId = 'c3a78a1c-c9e7-4c86-a4ee-33e4f605f155';
const now = Date.parse('2026-12-11T12:00:00.000Z');

function makeHandler({ profile, user = { id: userId, email: 'teacher@example.test' } }) {
  const admin = {
    from(table) {
      assert.equal(table, 'profiles');
      return {
        select(columns) {
          assert.equal(columns, 'subscription_plan,subscription_status,subscription_expires_at,is_active');
          return this;
        },
        eq(column, value) {
          assert.equal(column, 'id');
          assert.equal(value, user.id);
          return this;
        },
        async maybeSingle() {
          return { data: profile, error: null };
        },
      };
    },
  };
  return createHandler({
    readConfig: () => ({}),
    createClients: () => ({
      verifier: { auth: { getUser: async () => ({ data: { user }, error: null }) } },
      admin,
    }),
  });
}

function event(body, headers = { authorization: 'Bearer trusted-session' }) {
  return { httpMethod: 'POST', headers, body: JSON.stringify(body) };
}

test('requires a bearer session before creating Supabase clients', async () => {
  const handler = createHandler({
    createClients() {
      throw new Error('must not be called');
    },
  });
  const response = await handler(event({ action: 'dashboard' }, {}));
  assert.equal(response.statusCode, 401);
});

test('rejects users without a Teachers Plan using server-side subscription fields', async () => {
  const response = await makeHandler({ profile: { subscription_plan: 'pro', subscription_status: 'active', is_active: true } })(event({ action: 'dashboard' }));
  assert.equal(response.statusCode, 403);
  assert.equal(JSON.parse(response.body).error, 'teachers_plan_required');
});

test('rejects malformed request bodies', async () => {
  const handler = makeHandler({
    profile: {
      subscription_plan: 'teacher_15_learners',
      subscription_status: 'active',
      subscription_expires_at: null,
      is_active: true,
    },
  });
  const response = await handler({ httpMethod: 'POST', headers: { authorization: 'Bearer trusted-session' }, body: '{' });
  assert.equal(response.statusCode, 400);
});

test('shows insufficient data until topic evidence exists', () => {
  const summary = makeLearnerSummary(
    { learner_user_id: userId, learner_email: 'learner@example.test', last_learning_activity_at: null },
    null,
    [],
    [],
    now
  );
  assert.equal(summary.status, 'insufficient_data');
  assert.equal(summary.inactive, true);
  assert.deepEqual(summary.strugglingTopics, []);
});

test('requires repeated incorrect practice or assessment evidence before flagging a topic', () => {
  const summary = makeLearnerSummary(
    { learner_user_id: userId, learner_email: 'learner@example.test', last_learning_activity_at: null },
    null,
    [
      { learner_user_id: userId, subject: 'Maths', topic: 'Fractions', evidence_type: 'practice', outcome: 'incorrect', created_at: '2026-12-01T00:00:00Z' },
      { learner_user_id: userId, subject: 'Maths', topic: 'Fractions', evidence_type: 'practice', outcome: 'incorrect', created_at: '2026-12-02T00:00:00Z' },
    ],
    [],
    now
  );
  assert.deepEqual(summary.strugglingTopics.map((topic) => topic.topic), ['Fractions']);
  assert.equal(summary.status, 'needs_support');
});

test('recognizes score improvement without using time spent as evidence', () => {
  const summary = makeLearnerSummary(
    { learner_user_id: userId, learner_email: 'learner@example.test', last_learning_activity_at: null },
    null,
    [
      { learner_user_id: userId, subject: 'Maths', topic: 'Algebra', evidence_type: 'assessment', outcome: 'incorrect', score_percent: 55, created_at: '2026-11-01T00:00:00Z' },
      { learner_user_id: userId, subject: 'Maths', topic: 'Algebra', evidence_type: 'assessment', outcome: 'mastered', score_percent: 70, created_at: '2026-12-01T00:00:00Z' },
    ],
    [],
    now
  );
  assert.deepEqual(summary.improvingTopics, ['Algebra']);
  assert.equal(summary.status, 'good_progress');
});

test('does not raise similarity flags for short or common short answers', () => {
  assert.equal(answerSimilarity('The answer is 24.', 'The answer is 24.'), 0);
});

test('detects only long-form overlap suitable for human review', () => {
  const words = Array.from({ length: 45 }, (_, index) => `distinctiveword${index}`).join(' ');
  assert.ok(answerSimilarity(`${words} additional educational explanation`, `${words} another written explanation`) >= 0.88);
});

test('requires a server service-role key and never falls back to user-supplied tier headers', () => {
  assert.throws(
    () => readTeacherTrackerConfig({
      SUPABASE_URL: 'supabase-url',
      SUPABASE_ANON_KEY: 'public-anon-key',
    }),
    (error) => {
      assert.equal(error.statusCode, 503);
      assert.match(error.message, /SUPABASE_SERVICE_ROLE_KEY/);
      assert.doesNotMatch(error.message, /supabase-url|public-anon-key/);
      return true;
    }
  );
});
