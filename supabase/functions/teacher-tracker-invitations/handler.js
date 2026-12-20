const INVITATIONS = 'facemex_teacher_classroom_invitations';
const CLASSROOMS = 'facemex_teacher_classrooms';
const MEMBERS = 'facemex_teacher_classroom_members';
const TEACHER_PLANS = new Set(['teacher', 'teacher_30_learners', 'teacher_50_learners']);
const INVITATION_ACTIONS = new Set(['invite', 'resend_invitation', 'cancel_invitation', 'accept_invitation']);
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
};

class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function response(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function getBearerToken(request) {
  return request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] || '';
}

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'invalid_email', 'Enter a valid learner email address.');
  }
  return email;
}

function getInvitationUrl(appUrl, token) {
  if (!appUrl) {
    throw new HttpError(503, 'invitation_email_not_configured', 'Set TEACHER_TRACKER_APP_URL in the Edge Function secrets.');
  }
  let url;
  try {
    url = new URL('/tracker', appUrl);
  } catch {
    throw new HttpError(503, 'invitation_email_not_configured', 'TEACHER_TRACKER_APP_URL must be a valid absolute URL.');
  }
  if (!['https:', 'http:'].includes(url.protocol)) {
    throw new HttpError(503, 'invitation_email_not_configured', 'TEACHER_TRACKER_APP_URL must use HTTP or HTTPS.');
  }
  url.searchParams.set('invite', token);
  return url.toString();
}

function requireEmailConfig(settings) {
  if (!settings.resendApiKey || !settings.invitationFrom) {
    throw new HttpError(
      503,
      'invitation_email_not_configured',
      'Set RESEND_API_KEY and TEACHER_TRACKER_INVITE_FROM in the Edge Function secrets.'
    );
  }
}

async function sendInvitationEmail(settings, email, invitationUrl, teacherName, fetcher) {
  requireEmailConfig(settings);
  const safeName = String(teacherName || 'Your teacher').replace(/[<>&"]/g, '');
  let result;
  try {
    result = await fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: settings.invitationFrom,
        to: [email],
        subject: 'FaceMeX classroom invitation',
        text: `${safeName} invited you to join a FaceMeX classroom. Sign in or create an account with this email address to accept: ${invitationUrl}\n\nThis invitation expires in 7 days.`,
        html: `<p>${safeName} invited you to join a FaceMeX classroom.</p><p>Sign in or create an account with this email address to accept the invitation:</p><p><a href="${invitationUrl}">Accept classroom invitation</a></p><p>This invitation expires in 7 days.</p>`,
      }),
    });
  } catch {
    throw new HttpError(502, 'invitation_email_failed', 'The invitation could not be emailed. Please retry after checking the mail service.');
  }
  if (!result.ok) {
    console.error('Teacher Tracker invitation email delivery failed', { status: result.status });
    throw new HttpError(502, 'invitation_email_failed', 'The invitation could not be emailed. Please retry after checking the mail service.');
  }
}

async function generateToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function hashToken(token) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function requireUser(verifier, token) {
  const { data, error } = await verifier.auth.getUser(token);
  if (error || !data?.user || data.user.is_anonymous) {
    throw new HttpError(401, 'unauthorized', 'Sign in to FaceMeX before using Teacher Tracker.');
  }
  return data.user;
}

async function requireTeacher(admin, userId, now) {
  const { data: profile, error } = await admin
    .from('profiles')
    .select('subscription_plan,subscription_status,subscription_expires_at,is_active')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;

  const plan = String(profile?.subscription_plan || '').toLowerCase();
  const status = String(profile?.subscription_status || '').toLowerCase();
  const expiryValue = profile?.subscription_expires_at;
  const expiry = expiryValue == null || expiryValue === '' ? null : Date.parse(String(expiryValue));
  const expiryValid = expiry !== null && Number.isFinite(expiry) && expiry > now;
  const lifetime = status === 'lifetime' && expiry === null;
  const activeStatus = ['active', 'trialing'].includes(status);
  const graceStatus = ['canceled', 'cancelled', 'past_due'].includes(status) && expiryValid;

  if (!profile || profile.is_active === false || !TEACHER_PLANS.has(plan) || (!activeStatus && !lifetime && !graceStatus)) {
    throw new HttpError(403, 'teachers_plan_required', 'An active Teachers Plan is required to manage classroom invitations.');
  }
  return { learnerLimit: plan === 'teacher_50_learners' ? 50 : 30 };
}

async function ensureClassroom(admin, teacherId, learnerLimit) {
  const { data: existing, error: loadError } = await admin
    .from(CLASSROOMS)
    .select('id,name,learner_limit')
    .eq('teacher_id', teacherId)
    .maybeSingle();
  if (loadError) throw loadError;
  if (existing?.learner_limit === learnerLimit) return existing;

  if (existing) {
    const { data: updated, error: updateError } = await admin
      .from(CLASSROOMS)
      .update({ learner_limit: learnerLimit })
      .eq('id', existing.id)
      .select('id,name,learner_limit')
      .single();
    if (updateError) throw updateError;
    return updated;
  }

  const { data: created, error: createError } = await admin
    .from(CLASSROOMS)
    .insert({ teacher_id: teacherId, learner_limit: learnerLimit })
    .select('id,name,learner_limit')
    .single();
  if (!createError) return created;
  if (createError.code !== '23505') throw createError;

  const { data: raced, error: reloadError } = await admin
    .from(CLASSROOMS)
    .select('id,name,learner_limit')
    .eq('teacher_id', teacherId)
    .single();
  if (reloadError) throw reloadError;
  return raced;
}

async function inviteLearner(body, user, admin, settings, classroom, dependencies) {
  requireEmailConfig(settings);
  const email = normalizeEmail(body.email);
  if (email === String(user.email || '').trim().toLowerCase()) {
    throw new HttpError(400, 'cannot_invite_self', 'You cannot invite your own email address to your classroom.');
  }

  const now = dependencies.now();
  const nowIso = new Date(now).toISOString();
  const [{ count: memberCount, error: memberCountError }, { count: pendingCount, error: pendingCountError }] = await Promise.all([
    admin.from(MEMBERS).select('id', { count: 'exact', head: true }).eq('classroom_id', classroom.id).eq('status', 'active'),
    admin.from(INVITATIONS).select('id', { count: 'exact', head: true }).eq('classroom_id', classroom.id).eq('status', 'pending').gt('expires_at', nowIso),
  ]);
  if (memberCountError) throw memberCountError;
  if (pendingCountError) throw pendingCountError;
  if ((memberCount || 0) + (pendingCount || 0) >= classroom.learner_limit) {
    throw new HttpError(409, 'classroom_full', 'There is no room for another learner invitation in this classroom.');
  }

  const { data: existingMember, error: memberError } = await admin
    .from(MEMBERS)
    .select('id')
    .eq('classroom_id', classroom.id)
    .eq('status', 'active')
    .eq('learner_email', email)
    .maybeSingle();
  if (memberError) throw memberError;
  if (existingMember) throw new HttpError(409, 'already_a_member', 'This learner is already in your classroom.');

  const token = await dependencies.createToken();
  const tokenHash = await dependencies.hashToken(token);
  const expiresAt = new Date(now + SEVEN_DAYS_MS).toISOString();
  const invitationUrl = getInvitationUrl(settings.appUrl, token);

  const { error: expireError } = await admin
    .from(INVITATIONS)
    .update({ status: 'expired' })
    .eq('classroom_id', classroom.id)
    .eq('email', email)
    .eq('status', 'pending')
    .lte('expires_at', nowIso);
  if (expireError) throw expireError;

  const { data: invitation, error: insertError } = await admin
    .from(INVITATIONS)
    .insert({
      classroom_id: classroom.id,
      email,
      token_hash: tokenHash,
      status: 'pending',
      expires_at: expiresAt,
    })
    .select('id,email,status,expires_at,created_at')
    .single();
  if (insertError?.code === '23505') {
    throw new HttpError(409, 'invitation_exists', 'There is already a pending invitation for this email.');
  }
  if (insertError) throw insertError;

  try {
    await dependencies.sendEmail(
      settings,
      email,
      invitationUrl,
      user.user_metadata?.full_name || user.email
    );
  } catch (error) {
    const { error: deleteError } = await admin
      .from(INVITATIONS)
      .delete()
      .eq('id', invitation.id)
      .eq('status', 'pending');
    if (deleteError) console.error('Could not roll back an undelivered classroom invitation', { code: deleteError.code || 'database_error' });
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, 'invitation_email_failed', 'The invitation could not be emailed. Please retry after checking the mail service.');
  }

  return { invitation };
}

async function updateInvitation(action, body, user, admin, settings, classroom, dependencies) {
  const invitationId = String(body.invitationId || '');
  const { data: current, error: currentError } = await admin
    .from(INVITATIONS)
    .select('id,email,status,token_hash,expires_at')
    .eq('id', invitationId)
    .eq('classroom_id', classroom.id)
    .maybeSingle();
  if (currentError) throw currentError;
  if (!current || current.status !== 'pending') {
    throw new HttpError(404, 'invitation_not_pending', 'That invitation is no longer pending.');
  }

  if (action === 'cancel_invitation') {
    const { error } = await admin
      .from(INVITATIONS)
      .update({ status: 'cancelled' })
      .eq('id', invitationId)
      .eq('classroom_id', classroom.id)
      .eq('status', 'pending');
    if (error) throw error;
    return { cancelled: true };
  }

  requireEmailConfig(settings);
  const token = await dependencies.createToken();
  const tokenHash = await dependencies.hashToken(token);
  const expiresAt = new Date(dependencies.now() + SEVEN_DAYS_MS).toISOString();
  const invitationUrl = getInvitationUrl(settings.appUrl, token);
  const { error: updateError } = await admin
    .from(INVITATIONS)
    .update({ token_hash: tokenHash, expires_at: expiresAt })
    .eq('id', invitationId)
    .eq('classroom_id', classroom.id)
    .eq('status', 'pending');
  if (updateError) throw updateError;

  try {
    await dependencies.sendEmail(
      settings,
      current.email,
      invitationUrl,
      user.user_metadata?.full_name || user.email
    );
  } catch (error) {
    const { error: restoreError } = await admin
      .from(INVITATIONS)
      .update({ token_hash: current.token_hash, expires_at: current.expires_at })
      .eq('id', invitationId)
      .eq('status', 'pending');
    if (restoreError) console.error('Could not restore a resent classroom invitation', { code: restoreError.code || 'database_error' });
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, 'invitation_email_failed', 'The invitation could not be emailed. Please retry after checking the mail service.');
  }
  return { resent: true };
}

async function acceptInvitation(body, user, admin, now, hash) {
  const token = String(body.token || '');
  if (token.length < 32 || token.length > 128) {
    throw new HttpError(400, 'invalid_invitation', 'This classroom invitation link is invalid.');
  }
  if (!user.email || !user.email_confirmed_at) {
    throw new HttpError(403, 'verified_email_required', 'Verify your FaceMeX email address before accepting this invitation.');
  }

  const tokenHash = await hash(token);
  const { data: invitation, error: invitationError } = await admin
    .from(INVITATIONS)
    .select('classroom_id')
    .eq('token_hash', tokenHash)
    .eq('status', 'pending')
    .gt('expires_at', new Date(now).toISOString())
    .maybeSingle();
  if (invitationError) throw invitationError;
  if (!invitation) throw new HttpError(410, 'invitation_expired', 'This invitation is invalid, cancelled, or expired.');

  const { data: classroomOwner, error: ownerError } = await admin
    .from(CLASSROOMS)
    .select('teacher_id')
    .eq('id', invitation.classroom_id)
    .maybeSingle();
  if (ownerError) throw ownerError;
  if (!classroomOwner) throw new HttpError(410, 'classroom_not_found', 'The invited classroom is no longer available.');
  await requireTeacher(admin, classroomOwner.teacher_id, now);

  const { data, error } = await admin.rpc('facemex_accept_teacher_invitation', {
    invitation_token_hash: tokenHash,
    accepted_learner_id: user.id,
    accepted_learner_email: user.email,
  });
  if (error) {
    const errorText = String(error.message || '');
    if (errorText.includes('invitation_email_mismatch')) {
      throw new HttpError(403, 'invitation_email_mismatch', 'Sign in with the email address that received this invitation.');
    }
    if (errorText.includes('classroom_full')) throw new HttpError(409, 'classroom_full', 'This classroom has reached its learner limit.');
    if (errorText.includes('invitation_invalid_or_expired')) throw new HttpError(410, 'invitation_expired', 'This invitation is invalid, cancelled, or expired.');
    throw error;
  }
  return { classroomId: data };
}

export function createInvitationHandler({
  readConfig,
  createClients,
  sendEmail = (settings, email, url, teacherName) => sendInvitationEmail(settings, email, url, teacherName, fetch),
  now = () => Date.now(),
  createToken = generateToken,
  hash = hashToken,
} = {}) {
  const dependencies = { sendEmail, now, createToken, hashToken: hash };

  return async (request) => {
    if (request.method === 'OPTIONS') return new Response('ok', { status: 200, headers: CORS_HEADERS });
    if (request.method !== 'POST') {
      return response(405, { error: 'method_not_allowed', message: 'Use POST for classroom invitation requests.' });
    }

    const token = getBearerToken(request);
    if (!token) return response(401, { error: 'unauthorized', message: 'Sign in to FaceMeX before using Teacher Tracker.' });

    let body;
    try {
      const contentLength = Number(request.headers.get('content-length') || 0);
      if (contentLength > 100_000) throw new HttpError(413, 'request_too_large', 'This invitation request is too large.');
      const text = await request.text();
      if (text.length > 100_000) throw new HttpError(413, 'request_too_large', 'This invitation request is too large.');
      body = text ? JSON.parse(text) : {};
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        throw new HttpError(400, 'invalid_json', 'The invitation request must be a JSON object.');
      }
    } catch (error) {
      const known = error instanceof HttpError
        ? error
        : new HttpError(400, 'invalid_json', 'The invitation request was not valid JSON.');
      return response(known.status, { error: known.code, message: known.message });
    }

    if (!INVITATION_ACTIONS.has(body.action)) {
      return response(400, { error: 'unsupported_action', message: 'This invitation action is not supported.' });
    }

    try {
      const settings = readConfig();
      const { verifier, admin } = createClients(settings);
      const user = await requireUser(verifier, token);
      if (body.action === 'accept_invitation') {
        return response(200, await acceptInvitation(body, user, admin, now(), hash));
      }

      const teacher = await requireTeacher(admin, user.id, now());
      const classroom = await ensureClassroom(admin, user.id, teacher.learnerLimit);
      if (body.action === 'invite') {
        return response(200, await inviteLearner(body, user, admin, settings, classroom, dependencies));
      }
      return response(200, await updateInvitation(body.action, body, user, admin, settings, classroom, dependencies));
    } catch (error) {
      if (error instanceof HttpError) {
        return response(error.status, { error: error.code, message: error.message });
      }
      if (error?.code === 'edge_function_not_configured') {
        console.error('Teacher Tracker invitation service is missing required configuration.');
        return response(503, {
          error: 'edge_function_not_configured',
          message: 'The classroom invitation service is not configured. Contact support.',
        });
      }
      console.error('Teacher Tracker invitation request failed', {
        action: body.action,
        errorCode: typeof error?.code === 'string' ? error.code : 'teacher_invitation_request_failed',
      });
      return response(500, { error: 'teacher_invitation_request_failed', message: 'The classroom invitation could not be processed. Please try again.' });
    }
  };
}
