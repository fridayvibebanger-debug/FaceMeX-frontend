import test from 'node:test';
import assert from 'node:assert/strict';
import { createInvitationHandler } from './handler.js';

const NOW = Date.parse('2026-12-11T12:00:00.000Z');
const TEACHER_ID = 'teacher-user-id';
const LEARNER_ID = 'learner-user-id';
const CLASSROOM_ID = 'classroom-id';
const TEACHER_PROFILE = {
  id: TEACHER_ID,
  subscription_plan: 'teacher_30_learners',
  subscription_status: 'active',
  subscription_expires_at: null,
  is_active: true,
};
const CLASSROOM = { id: CLASSROOM_ID, name: 'Room 1', learner_limit: 30, teacher_id: TEACHER_ID };

class FakeQuery {
  constructor(database, table) {
    this.database = database;
    this.table = table;
    this.filters = [];
    this.operation = 'read';
  }

  select(_columns, options) {
    this.countOnly = options?.head === true;
    this.withCount = options?.count === 'exact';
    return this;
  }

  eq(column, value) { this.filters.push((row) => row[column] === value); return this; }
  gt(column, value) { this.filters.push((row) => row[column] > value); return this; }
  lte(column, value) { this.filters.push((row) => row[column] <= value); return this; }
  update(values) { this.operation = 'update'; this.values = values; return this; }
  insert(values) { this.operation = 'insert'; this.values = values; return this; }
  delete() { this.operation = 'delete'; return this; }
  order() { return this; }

  matches(row) {
    return this.filters.every((filter) => filter(row));
  }

  async execute() {
    const rows = this.database[this.table] || [];
    if (this.operation === 'insert') {
      const newRows = (Array.isArray(this.values) ? this.values : [this.values]).map((row, index) => ({
        id: `invitation-${rows.length + index + 1}`,
        created_at: new Date(NOW).toISOString(),
        ...row,
      }));
      if (this.table === 'facemex_teacher_classroom_invitations' && newRows.some((candidate) =>
        rows.some((existing) => existing.classroom_id === candidate.classroom_id
          && existing.email.toLowerCase() === candidate.email.toLowerCase()
          && existing.status === 'pending')
      )) {
        return { data: null, error: { code: '23505', message: 'duplicate pending invitation' } };
      }
      rows.push(...newRows);
      return { data: newRows, error: null };
    }

    const matches = rows.filter((row) => this.matches(row));
    if (this.countOnly) return { data: null, count: matches.length, error: null };
    if (this.operation === 'update') {
      matches.forEach((row) => Object.assign(row, this.values));
      return { data: structuredClone(matches), error: null };
    }
    if (this.operation === 'delete') {
      this.database[this.table] = rows.filter((row) => !this.matches(row));
      return { data: structuredClone(matches), error: null };
    }
    return { data: structuredClone(matches), error: null };
  }

  async maybeSingle() {
    const result = await this.execute();
    return { data: result.data?.[0] || null, error: result.error };
  }

  async single() {
    const result = await this.execute();
    return { data: result.data?.[0] || null, error: result.error };
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }
}

function createTestHandler({
  user = { id: TEACHER_ID, email: 'teacher@example.test', user_metadata: { full_name: 'Teacher' } },
  profile = TEACHER_PROFILE,
  invitations = [],
  members = [],
  sendEmail = async () => {},
} = {}) {
  const database = {
    profiles: [profile, {
      id: TEACHER_ID,
      display_name: 'Teacher',
      avatar_url: null,
      ...profile,
    }],
    facemex_teacher_classrooms: [{ ...CLASSROOM }],
    facemex_teacher_classroom_members: members,
    facemex_teacher_classroom_invitations: invitations,
  };
  const calls = { emails: [], rpc: [] };
  const admin = {
    from(table) {
      return new FakeQuery(database, table);
    },
    async rpc(name, args) {
      calls.rpc.push({ name, args });
      if (name !== 'facemex_accept_teacher_invitation') {
        return { data: null, error: { message: 'unexpected rpc' } };
      }
      const invitation = database.facemex_teacher_classroom_invitations.find((row) =>
        row.token_hash === args.invitation_token_hash
          && row.status === 'pending'
          && Date.parse(row.expires_at) > NOW
      );
      if (!invitation) return { data: null, error: { message: 'invitation_invalid_or_expired' } };
      if (invitation.email.toLowerCase() !== args.accepted_learner_email.toLowerCase()) {
        return { data: null, error: { message: 'invitation_email_mismatch' } };
      }
      invitation.status = 'accepted';
      database.facemex_teacher_classroom_members.push({
        id: 'new-member',
        classroom_id: invitation.classroom_id,
        learner_user_id: args.accepted_learner_id,
        learner_email: args.accepted_learner_email,
        status: 'active',
      });
      return { data: invitation.classroom_id, error: null };
    },
  };
  const handler = createInvitationHandler({
    readConfig: () => ({
      supabaseUrl: 'https://example.test',
      supabaseAnonKey: 'anon',
      serviceRoleKey: 'server-only',
      resendApiKey: 'resend-key',
      invitationFrom: 'FaceMeX <invite@example.test>',
      appUrl: 'https://facemex.example.test',
    }),
    createClients: () => ({
      verifier: { auth: { getUser: async () => ({ data: { user }, error: null }) } },
      admin,
    }),
    sendEmail: async (...args) => {
      calls.emails.push(args);
      return sendEmail(...args);
    },
    now: () => NOW,
    createToken: async () => 'secure-token-value-that-is-long-enough',
    hash: async (value) => `hashed:${value}`,
  });
  return { handler, database, calls };
}

function request(body, token = 'session-token') {
  return new Request('https://functions.example.test/teacher-tracker-invitations', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } : {},
    body: JSON.stringify(body),
  });
}

async function responseJson(response) {
  return { status: response.status, body: await response.json() };
}

test('creates an invitation with a hashed token and seven-day expiry, then emails the learner', async () => {
  const { handler, database, calls } = createTestHandler();
  const result = await responseJson(await handler(request({ action: 'invite', email: 'Learner@Example.test' })));
  const invitation = database.facemex_teacher_classroom_invitations[0];

  assert.equal(result.status, 200);
  assert.equal(invitation.email, 'learner@example.test');
  assert.equal(invitation.status, 'pending');
  assert.equal(invitation.token_hash, 'hashed:secure-token-value-that-is-long-enough');
  assert.equal(invitation.expires_at, new Date(NOW + 7 * 24 * 60 * 60 * 1000).toISOString());
  assert.equal(calls.emails.length, 1);
  assert.match(calls.emails[0][2], /invite=secure-token-value-that-is-long-enough/);
});

test('rejects duplicate pending invitations', async () => {
  const existing = {
    id: 'existing',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW + 60_000).toISOString(),
    token_hash: 'existing-hash',
  };
  const { handler } = createTestHandler({ invitations: [existing] });
  const result = await responseJson(await handler(request({ action: 'invite', email: existing.email })));
  assert.equal(result.status, 409);
  assert.equal(result.body.error, 'invitation_exists');
});

test('expires a stale invitation before creating a replacement', async () => {
  const expired = {
    id: 'expired',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW - 1).toISOString(),
    token_hash: 'old-hash',
  };
  const { handler, database } = createTestHandler({ invitations: [expired] });
  const result = await responseJson(await handler(request({ action: 'invite', email: expired.email })));
  assert.equal(result.status, 200);
  assert.equal(database.facemex_teacher_classroom_invitations[0].status, 'expired');
  assert.equal(database.facemex_teacher_classroom_invitations[1].status, 'pending');
});

test('rolls back a newly created invitation if email delivery fails', async () => {
  const { handler, database } = createTestHandler({
    sendEmail: async () => { throw new Error('mail provider unavailable'); },
  });
  const result = await responseJson(await handler(request({ action: 'invite', email: 'learner@example.test' })));
  assert.equal(result.status, 502);
  assert.equal(result.body.error, 'invitation_email_failed');
  assert.equal(database.facemex_teacher_classroom_invitations.length, 0);
});

test('resends a pending invitation and rotates its token', async () => {
  const invitation = {
    id: 'pending',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW + 60_000).toISOString(),
    token_hash: 'old-hash',
  };
  const { handler, database, calls } = createTestHandler({ invitations: [invitation] });
  const result = await responseJson(await handler(request({ action: 'resend_invitation', invitationId: invitation.id })));
  assert.equal(result.status, 200);
  assert.equal(result.body.resent, true);
  assert.equal(invitation.token_hash, 'hashed:secure-token-value-that-is-long-enough');
  assert.equal(calls.emails.length, 1);
});

test('restores a pending invitation when resend email delivery fails', async () => {
  const invitation = {
    id: 'pending',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW + 60_000).toISOString(),
    token_hash: 'old-hash',
  };
  const oldExpiry = invitation.expires_at;
  const { handler } = createTestHandler({
    invitations: [invitation],
    sendEmail: async () => { throw new Error('mail provider unavailable'); },
  });
  const result = await responseJson(await handler(request({ action: 'resend_invitation', invitationId: invitation.id })));
  assert.equal(result.status, 502);
  assert.equal(invitation.token_hash, 'old-hash');
  assert.equal(invitation.expires_at, oldExpiry);
});

test('cancels a pending invitation', async () => {
  const invitation = {
    id: 'pending',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW + 60_000).toISOString(),
    token_hash: 'old-hash',
  };
  const { handler } = createTestHandler({ invitations: [invitation] });
  const result = await responseJson(await handler(request({ action: 'cancel_invitation', invitationId: invitation.id })));
  assert.equal(result.status, 200);
  assert.equal(invitation.status, 'cancelled');
});

test('requires a valid signed-in teacher subscription for teacher invitation actions', async () => {
  const unauthorized = createTestHandler({ user: null });
  const unauthorizedResult = await responseJson(await unauthorized.handler(request({ action: 'invite', email: 'learner@example.test' })));
  assert.equal(unauthorizedResult.status, 401);

  const notTeacher = createTestHandler({
    profile: { ...TEACHER_PROFILE, subscription_plan: 'pro' },
  });
  const forbiddenResult = await responseJson(await notTeacher.handler(request({ action: 'invite', email: 'learner@example.test' })));
  assert.equal(forbiddenResult.status, 403);
});

test('accepts a live invitation through the existing database RPC after authentication', async () => {
  const token = 'learner-session-token-with-sufficient-length';
  const invitation = {
    id: 'pending',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW + 60_000).toISOString(),
    token_hash: `hashed:${token}`,
  };
  const learner = {
    id: LEARNER_ID,
    email: 'learner@example.test',
    email_confirmed_at: new Date(NOW - 1000).toISOString(),
  };
  const { handler, database, calls } = createTestHandler({ user: learner, invitations: [invitation] });
  const result = await responseJson(await handler(request({ action: 'accept_invitation', token })));
  assert.equal(result.status, 200);
  assert.equal(result.body.classroomId, CLASSROOM_ID);
  assert.equal(calls.rpc[0].name, 'facemex_accept_teacher_invitation');
  assert.equal(invitation.status, 'accepted');
  assert.equal(database.facemex_teacher_classroom_members[0].learner_user_id, LEARNER_ID);
});

test('rejects expired invitation tokens without accepting them', async () => {
  const token = 'expired-invitation-token-with-sufficient-length';
  const invitation = {
    id: 'expired',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW - 1).toISOString(),
    token_hash: `hashed:${token}`,
  };
  const { handler, calls } = createTestHandler({
    user: { id: LEARNER_ID, email: 'learner@example.test', email_confirmed_at: new Date(NOW).toISOString() },
    invitations: [invitation],
  });
  const result = await responseJson(await handler(request({ action: 'accept_invitation', token })));
  assert.equal(result.status, 410);
  assert.equal(result.body.error, 'invitation_expired');
  assert.equal(calls.rpc.length, 0);
});

test('requires the invited email address when accepting an invitation', async () => {
  const token = 'invitation-token-with-email-match';
  const invitation = {
    id: 'pending',
    classroom_id: CLASSROOM_ID,
    email: 'learner@example.test',
    status: 'pending',
    expires_at: new Date(NOW + 60_000).toISOString(),
    token_hash: `hashed:${token}`,
  };
  const { handler } = createTestHandler({
    user: { id: LEARNER_ID, email: 'someone-else@example.test', email_confirmed_at: new Date(NOW).toISOString() },
    invitations: [invitation],
  });
  const result = await responseJson(await handler(request({ action: 'accept_invitation', token })));
  assert.equal(result.status, 403);
  assert.equal(result.body.error, 'invitation_email_mismatch');
});

test('returns a clear service-unavailable response for missing Edge Function configuration', async () => {
  const handler = createInvitationHandler({
    readConfig() {
      const error = new Error('missing configuration');
      error.code = 'edge_function_not_configured';
      throw error;
    },
    createClients() { throw new Error('should not create clients'); },
  });
  const result = await responseJson(await handler(request({ action: 'invite', email: 'learner@example.test' })));
  assert.equal(result.status, 503);
  assert.equal(result.body.error, 'edge_function_not_configured');
});
