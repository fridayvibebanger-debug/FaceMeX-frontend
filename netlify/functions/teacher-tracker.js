import { createClient } from '@supabase/supabase-js';
import { createHash, randomBytes } from 'node:crypto';

const TABLES = {
  classrooms: 'facemex_teacher_classrooms',
  members: 'facemex_teacher_classroom_members',
  tasks: 'facemex_teacher_tasks',
  assignments: 'facemex_teacher_task_assignments',
  evidence: 'facemex_learner_learning_evidence',
  alerts: 'facemex_academic_integrity_alerts',
};
const TEACHER_TIERS = new Set(['teacher', 'teacher_30_learners', 'teacher_50_learners']);

class HttpError extends Error {
  constructor(statusCode, code, message) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(body),
  };
}

export function getBearerToken(headers = {}) {
  const raw = headers.authorization || headers.Authorization || '';
  return String(raw).match(/^Bearer\s+(\S+)$/i)?.[1] || '';
}

export function readTeacherTrackerConfig(env = process.env) {
  const settings = {
    supabaseUrl: env.SUPABASE_URL || env.VITE_SUPABASE_URL,
    supabaseAnonKey: env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    resendApiKey: env.RESEND_API_KEY,
    invitationFrom: env.TEACHER_TRACKER_INVITE_FROM,
    appUrl: env.TEACHER_TRACKER_APP_URL || env.URL || env.DEPLOY_PRIME_URL,
  };
  const missing = [
    ['SUPABASE_URL', settings.supabaseUrl],
    ['SUPABASE_ANON_KEY', settings.supabaseAnonKey],
    ['SUPABASE_SERVICE_ROLE_KEY', settings.serviceRoleKey],
  ].filter(([, value]) => !value).map(([name]) => name);
  if (missing.length) {
    throw new HttpError(503, 'teacher_tracker_not_configured', `Teacher Tracker is not configured. Missing: ${missing.join(', ')}.`);
  }
  return settings;
}

function makeClients(settings) {
  return {
    verifier: createClient(settings.supabaseUrl, settings.supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
    admin: createClient(settings.supabaseUrl, settings.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
  };
}

function parseBody(event) {
  if (!event.body) return {};
  if (String(event.body).length > 100_000) {
    throw new HttpError(413, 'request_too_large', 'This Tracker request is too large.');
  }
  try {
    const body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new HttpError(400, 'invalid_json', 'The Tracker request must be a JSON object.');
    }
    return body;
  } catch {
    throw new HttpError(400, 'invalid_json', 'The Tracker request was not valid JSON.');
  }
}

function hashInvitationToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'invalid_email', 'Enter a valid learner email address.');
  }
  return email;
}

async function sendInvitationEmail(settings, email, invitationUrl, teacherName) {
  if (!settings.resendApiKey || !settings.invitationFrom || !settings.appUrl) {
    throw new HttpError(503, 'invitation_email_not_configured', 'Invitation email is not configured. Set RESEND_API_KEY, TEACHER_TRACKER_INVITE_FROM, and TEACHER_TRACKER_APP_URL on the server.');
  }
  const safeName = String(teacherName || 'Your teacher').replace(/[<>&"]/g, '');
  const response = await fetch('https://api.resend.com/emails', {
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
  if (!response.ok) {
    console.error('Teacher Tracker invitation email delivery failed', {
      status: response.status,
    });
    throw new HttpError(502, 'invitation_email_failed', 'The invitation could not be emailed. Please retry after checking the mail service.');
  }
}

function getInvitationUrl(settings, token) {
  if (!settings.appUrl) {
    throw new HttpError(503, 'invitation_email_not_configured', 'Set TEACHER_TRACKER_APP_URL to enable classroom invitations.');
  }
  const url = new URL('/tracker', settings.appUrl);
  url.searchParams.set('invite', token);
  return url.toString();
}

async function requireUser(verifier, token) {
  const { data, error } = await verifier.auth.getUser(token);
  if (error || !data?.user || data.user.is_anonymous) {
    throw new HttpError(401, 'unauthorized', 'Sign in to FaceMeX before using Teacher Tracker.');
  }
  return data.user;
}

async function requireTeacher(admin, userId) {
  const { data: profile, error } = await admin
    .from('profiles')
    .select('subscription_plan,subscription_status,subscription_expires_at,is_active')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  const plan = String(profile?.subscription_plan || '').toLowerCase();
  const status = String(profile?.subscription_status || '').toLowerCase();
  const expiryRaw = profile?.subscription_expires_at;
  const expiry = expiryRaw == null || expiryRaw === '' ? null : Date.parse(String(expiryRaw));
  const expiryValid = expiry !== null && Number.isFinite(expiry) && expiry > Date.now();
  const lifetime = status === 'lifetime' && expiry === null;
  const activeStatus = ['active', 'trialing'].includes(status);
  const graceStatus = ['canceled', 'cancelled', 'past_due'].includes(status) && expiryValid;
  if (!profile || profile.is_active === false || !TEACHER_TIERS.has(plan) || (!activeStatus && !lifetime && !graceStatus)) {
    throw new HttpError(403, 'teachers_plan_required', 'An active Teachers Plan is required to access learner data.');
  }
  return {
    learnerLimit: plan === 'teacher_50_learners' ? 50 : 30,
  };
}

async function ensureClassroom(admin, teacherId, learnerLimit) {
  const { data: existing, error: loadError } = await admin
    .from(TABLES.classrooms)
    .select('id,name,learner_limit')
    .eq('teacher_id', teacherId)
    .maybeSingle();
  if (loadError) throw loadError;
  if (existing?.learner_limit === learnerLimit) return existing;
  if (existing) {
    const { data: updated, error: updateError } = await admin
      .from(TABLES.classrooms)
      .update({ learner_limit: learnerLimit })
      .eq('id', existing.id)
      .select('id,name,learner_limit')
      .single();
    if (updateError) throw updateError;
    return updated;
  }

  const { data: created, error: createError } = await admin
    .from(TABLES.classrooms)
    .insert({ teacher_id: teacherId, learner_limit: learnerLimit })
    .select('id,name,learner_limit')
    .single();
  if (!createError) return created;
  if (createError.code !== '23505') throw createError;

  const { data: raced, error: reloadError } = await admin
    .from(TABLES.classrooms)
    .select('id,name,learner_limit')
    .eq('teacher_id', teacherId)
    .single();
  if (reloadError) throw reloadError;
  return raced;
}

export function makeLearnerSummary(member, profile, evidence, assignments, now) {
  const learnerEvidence = evidence.filter((entry) => entry.learner_user_id === member.learner_user_id);
  const learnerAssignments = assignments.filter((entry) => entry.learner_user_id === member.learner_user_id);
  const topicEvidence = new Map();
  for (const entry of learnerEvidence) {
    const key = `${entry.subject}\u0000${entry.topic}`;
    const group = topicEvidence.get(key) || { subject: entry.subject, topic: entry.topic, entries: [] };
    group.entries.push(entry);
    topicEvidence.set(key, group);
  }

  const strugglingTopics = [];
  const improvingTopics = [];
  for (const group of topicEvidence.values()) {
    const incorrectPracticeCount = group.entries.filter(
      (entry) => ['quiz', 'practice'].includes(entry.evidence_type) && entry.outcome === 'incorrect'
    ).length;
    const hasLowAssessment = group.entries.some(
      (entry) => ['quiz', 'assessment'].includes(entry.evidence_type)
        && entry.score_percent !== null
        && entry.score_percent !== undefined
        && Number(entry.score_percent) < 50
    );
    const hasObservation = group.entries.some((entry) => entry.outcome === 'needs_support');
    if (incorrectPracticeCount >= 2 || hasLowAssessment || hasObservation) {
      strugglingTopics.push({ subject: group.subject, topic: group.topic, evidenceCount: group.entries.length });
    }

    const scores = group.entries
      .filter((entry) => entry.score_percent !== null && entry.score_percent !== undefined && Number.isFinite(Number(entry.score_percent)))
      .sort((left, right) => new Date(left.created_at).getTime() - new Date(right.created_at).getTime());
    if (scores.length >= 2 && Number(scores[scores.length - 1].score_percent) - Number(scores[0].score_percent) >= 5) {
      improvingTopics.push(group.topic);
    }
  }

  const lastActivity = [
    member.last_learning_activity_at,
    ...learnerAssignments.map((assignment) => assignment.last_activity_at),
  ].filter(Boolean).map((value) => new Date(value).getTime()).filter(Number.isFinite);
  const latestActivity = lastActivity.length ? Math.max(...lastActivity) : null;
  const inactive = latestActivity === null || now - latestActivity > 30 * 24 * 60 * 60 * 1000;
  const status = strugglingTopics.length
    ? 'needs_support'
    : improvingTopics.length
      ? 'good_progress'
      : learnerEvidence.length
        ? 'on_track'
        : 'insufficient_data';

  return {
    id: member.learner_user_id,
    name: profile?.display_name || member.learner_email.split('@')[0],
    email: member.learner_email,
    avatarUrl: profile?.avatar_url || null,
    subjects: [...new Set(learnerEvidence.map((entry) => entry.subject))],
    strugglingTopics,
    improvingTopics,
    evidenceCount: learnerEvidence.length,
    taskCount: learnerAssignments.length,
    submittedTaskCount: learnerAssignments.filter((entry) => ['submitted', 'reviewed'].includes(entry.status)).length,
    pendingTaskCount: learnerAssignments.filter((entry) => ['assigned', 'opened', 'in_progress', 'returned'].includes(entry.status)).length,
    lastActivityAt: latestActivity ? new Date(latestActivity).toISOString() : null,
    inactive,
    status,
  };
}

function emptyTeacherDashboard() {
  return {
    classroom: { id: '', name: 'My classroom', learner_limit: 0 },
    overview: {
      totalLearners: 0,
      activeLearners: 0,
      learnersNeedingSupport: 0,
      learnersMakingProgress: 0,
      pendingTasks: 0,
      completedTasks: 0,
      overdueTasks: 0,
      suspiciousActivitiesAwaitingReview: 0,
    },
    learners: [],
    tasks: [],
    topics: [],
    alerts: [],
    invitations: [],
    hasLearningEvidence: false,
  };
}

async function loadDashboard(admin, teacherId, learnerLimit) {
  const classroom = await ensureClassroom(admin, teacherId, learnerLimit);
  const { error: expireInvitationsError } = await admin
    .from('facemex_teacher_classroom_invitations')
    .update({ status: 'expired' })
    .eq('classroom_id', classroom.id)
    .eq('status', 'pending')
    .lt('expires_at', new Date().toISOString());
  if (expireInvitationsError) throw expireInvitationsError;
  const [
    { data: members, error: membersError },
    { data: tasks, error: tasksError },
    { data: assignments, error: assignmentsError },
    { data: evidence, error: evidenceError },
    { data: alerts, error: alertsError },
    { data: invitations, error: invitationsError },
  ] = await Promise.all([
    admin.from(TABLES.members).select('id,learner_user_id,learner_email,status,joined_at,last_learning_activity_at').eq('classroom_id', classroom.id).eq('status', 'active'),
    admin.from(TABLES.tasks).select('id,title,subject,topic,due_at,created_at').eq('classroom_id', classroom.id).order('created_at', { ascending: false }),
    admin.from(TABLES.assignments).select('id,task_id,learner_user_id,status,opened_at,last_activity_at,submission,submitted_at,marks_awarded,marks_possible,teacher_feedback,reviewed_at').eq('classroom_id', classroom.id),
    admin.from(TABLES.evidence).select('learner_user_id,subject,topic,evidence_type,outcome,score_percent,created_at').eq('classroom_id', classroom.id),
    admin.from(TABLES.alerts).select('id,task_id,learner_user_id,comparison_learner_user_id,pattern_type,evidence_summary,status,created_at').eq('classroom_id', classroom.id).in('status', ['flagged', 'under_review', 'reviewed', 'no_issue', 'confirmed_misconduct']).order('created_at', { ascending: false }),
    admin.from('facemex_teacher_classroom_invitations').select('id,email,status,expires_at,created_at').eq('classroom_id', classroom.id).order('created_at', { ascending: false }),
  ]);
  if (membersError) throw membersError;
  if (tasksError) throw tasksError;
  if (assignmentsError) throw assignmentsError;
  if (evidenceError) throw evidenceError;
  if (alertsError) throw alertsError;
  if (invitationsError) throw invitationsError;

  const learnerIds = [...new Set((members || []).map((member) => member.learner_user_id))];
  let profilesById = new Map();
  if (learnerIds.length) {
    const { data: profiles, error: profilesError } = await admin
      .from('profiles')
      .select('id,display_name,avatar_url')
      .in('id', learnerIds);
    if (profilesError) throw profilesError;
    profilesById = new Map((profiles || []).map((profile) => [profile.id, profile]));
  }

  const learners = (members || []).map((member) =>
    makeLearnerSummary(member, profilesById.get(member.learner_user_id), evidence || [], assignments || [], Date.now())
  );
  const taskById = new Map((tasks || []).map((task) => [task.id, task]));
  const taskRows = (assignments || []).map((assignment) => ({
    ...assignment,
    task: taskById.get(assignment.task_id) || null,
  }));
  const pendingAssignments = taskRows.filter((item) => ['assigned', 'opened', 'in_progress', 'returned'].includes(item.status));
  const now = Date.now();
  const overdueTasks = pendingAssignments.filter(
    (item) => item.task?.due_at && new Date(item.task.due_at).getTime() < now
  );
  const topicCounts = new Map();
  for (const learner of learners) {
    for (const item of learner.strugglingTopics) {
      const key = `${item.subject}\u0000${item.topic}`;
      const topic = topicCounts.get(key) || { subject: item.subject, topic: item.topic, learnerCount: 0 };
      topic.learnerCount += 1;
      topicCounts.set(key, topic);
    }
  }
  const learnerName = new Map(learners.map((learner) => [learner.id, learner.name]));

  return {
    classroom,
    overview: {
      totalLearners: learners.length,
      activeLearners: learners.filter((learner) => !learner.inactive).length,
      learnersNeedingSupport: learners.filter((learner) => learner.status === 'needs_support').length,
      learnersMakingProgress: learners.filter((learner) => learner.status === 'good_progress').length,
      pendingTasks: pendingAssignments.length,
      completedTasks: taskRows.filter((item) => ['submitted', 'reviewed'].includes(item.status)).length,
      overdueTasks: overdueTasks.length,
      suspiciousActivitiesAwaitingReview: (alerts || []).filter((alert) => ['flagged', 'under_review'].includes(alert.status)).length,
    },
    learners,
    tasks: taskRows.map((item) => ({
      ...item,
      learnerName: learnerName.get(item.learner_user_id) || 'Learner',
    })),
    topics: [...topicCounts.values()].sort((a, b) => b.learnerCount - a.learnerCount),
    alerts: (alerts || []).map((alert) => ({
      ...alert,
      learnerName: learnerName.get(alert.learner_user_id) || 'Learner',
      comparisonLearnerName: learnerName.get(alert.comparison_learner_user_id) || null,
      taskTitle: taskById.get(alert.task_id)?.title || 'Task',
    })),
    invitations: invitations || [],
    hasLearningEvidence: (evidence || []).length > 0,
  };
}

async function handleInvitationAction(action, body, user, admin, settings, teacher, classroom) {
  if (action === 'invite') {
    if (!settings.resendApiKey || !settings.invitationFrom || !settings.appUrl) {
      throw new HttpError(503, 'invitation_email_not_configured', 'Invitation email is not configured. Set RESEND_API_KEY, TEACHER_TRACKER_INVITE_FROM, and TEACHER_TRACKER_APP_URL on the server.');
    }
    const email = normalizeEmail(body.email);
    if (email === String(user.email || '').trim().toLowerCase()) {
      throw new HttpError(400, 'cannot_invite_self', 'You cannot invite your own email address to your classroom.');
    }
    const [{ count: memberCount, error: countError }, { count: pendingCount, error: pendingError }] = await Promise.all([
      admin.from(TABLES.members).select('id', { count: 'exact', head: true }).eq('classroom_id', classroom.id).eq('status', 'active'),
      admin.from('facemex_teacher_classroom_invitations').select('id', { count: 'exact', head: true }).eq('classroom_id', classroom.id).eq('status', 'pending').gt('expires_at', new Date().toISOString()),
    ]);
    if (countError) throw countError;
    if (pendingError) throw pendingError;
    if ((memberCount || 0) + (pendingCount || 0) >= classroom.learner_limit) {
      throw new HttpError(409, 'classroom_full', 'There is no room for another learner invitation in this classroom.');
    }

    const { data: existingMember, error: memberError } = await admin
      .from(TABLES.members)
      .select('id')
      .eq('classroom_id', classroom.id)
      .eq('status', 'active')
      .eq('learner_email', email)
      .maybeSingle();
    if (memberError) throw memberError;
    if (existingMember) throw new HttpError(409, 'already_a_member', 'This learner is already in your classroom.');

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data: invitation, error: insertError } = await admin
      .from('facemex_teacher_classroom_invitations')
      .insert({
        classroom_id: classroom.id,
        email,
        token_hash: hashInvitationToken(token),
        status: 'pending',
        expires_at: expiresAt,
      })
      .select('id,email,status,expires_at,created_at')
      .single();
    if (insertError?.code === '23505') {
      throw new HttpError(409, 'invitation_exists', 'There is already a pending invitation for this email.');
    }
    if (insertError) throw insertError;

    const invitationUrl = getInvitationUrl(settings, token);
    try {
      await sendInvitationEmail(settings, email, invitationUrl, user.user_metadata?.full_name || user.email);
    } catch (error) {
      const { error: deleteError } = await admin
        .from('facemex_teacher_classroom_invitations')
        .delete()
        .eq('id', invitation.id)
        .eq('status', 'pending');
      if (deleteError) console.error('Could not roll back an undelivered classroom invitation', { code: deleteError.code || 'database_error' });
      throw error;
    }
    return { invitation };
  }

  if (action === 'accept_invitation') {
    const token = String(body.token || '');
    if (token.length < 32 || token.length > 128) {
      throw new HttpError(400, 'invalid_invitation', 'This classroom invitation link is invalid.');
    }
    if (!user.email || !user.email_confirmed_at) {
      throw new HttpError(403, 'verified_email_required', 'Verify your FaceMeX email address before accepting this invitation.');
    }
    const tokenHash = hashInvitationToken(token);
    const { data: invitation, error: invitationError } = await admin
      .from('facemex_teacher_classroom_invitations')
      .select('classroom_id')
      .eq('token_hash', tokenHash)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    if (invitationError) throw invitationError;
    if (!invitation) throw new HttpError(410, 'invitation_expired', 'This invitation is invalid, cancelled, or expired.');
    const { data: classroomOwner, error: ownerError } = await admin
      .from(TABLES.classrooms)
      .select('teacher_id')
      .eq('id', invitation.classroom_id)
      .maybeSingle();
    if (ownerError) throw ownerError;
    if (!classroomOwner) throw new HttpError(410, 'classroom_not_found', 'The invited classroom is no longer available.');
    await requireTeacher(admin, classroomOwner.teacher_id);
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

  if (action === 'cancel_invitation' || action === 'resend_invitation') {
    const invitationId = String(body.invitationId || '');
    const { data: current, error: currentError } = await admin
      .from('facemex_teacher_classroom_invitations')
      .select('id,email,status,token_hash,expires_at')
      .eq('id', invitationId)
      .eq('classroom_id', classroom.id)
      .maybeSingle();
    if (currentError) throw currentError;
    if (!current || current.status !== 'pending') throw new HttpError(404, 'invitation_not_pending', 'That invitation is no longer pending.');

    if (action === 'cancel_invitation') {
      const { error } = await admin
        .from('facemex_teacher_classroom_invitations')
        .update({ status: 'cancelled' })
        .eq('id', invitationId)
        .eq('classroom_id', classroom.id)
        .eq('status', 'pending');
      if (error) throw error;
      return { cancelled: true };
    }

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { error: updateError } = await admin
      .from('facemex_teacher_classroom_invitations')
      .update({ token_hash: hashInvitationToken(token), expires_at: expiresAt })
      .eq('id', invitationId)
      .eq('classroom_id', classroom.id)
      .eq('status', 'pending');
    if (updateError) throw updateError;
    const invitationUrl = getInvitationUrl(settings, token);
    try {
      await sendInvitationEmail(settings, current.email, invitationUrl, user.user_metadata?.full_name || user.email);
    } catch (error) {
      const { error: restoreError } = await admin
        .from('facemex_teacher_classroom_invitations')
        .update({ token_hash: current.token_hash, expires_at: current.expires_at })
        .eq('id', invitationId)
        .eq('status', 'pending');
      if (restoreError) console.error('Could not restore a resent classroom invitation', { code: restoreError.code || 'database_error' });
      throw error;
    }
    return { resent: true };
  }

  if (action === 'remove_learner') {
    const learnerId = String(body.learnerId || '');
    const { data, error } = await admin
      .from(TABLES.members)
      .update({ status: 'removed' })
      .eq('classroom_id', classroom.id)
      .eq('learner_user_id', learnerId)
      .eq('status', 'active')
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'learner_not_found', 'That learner is not in this classroom.');
    return { removed: true };
  }

  return null;
}

function requiredText(value, label, maximum) {
  const text = String(value || '').trim();
  if (!text || text.length > maximum) {
    throw new HttpError(400, 'invalid_task', `${label} is required and must be ${maximum} characters or fewer.`);
  }
  return text;
}

async function loadActiveMembers(admin, classroomId, learnerIds) {
  let query = admin
    .from(TABLES.members)
    .select('learner_user_id,learner_email')
    .eq('classroom_id', classroomId)
    .eq('status', 'active');
  if (learnerIds) query = query.in('learner_user_id', learnerIds);
  const { data, error } = await query;
  if (error) throw error;
  if (learnerIds && (data || []).length !== learnerIds.length) {
    throw new HttpError(403, 'learner_not_in_classroom', 'One or more selected learners are not in your classroom.');
  }
  return data || [];
}

async function createTask(admin, teacherId, classroom, body) {
  const task = body.task || body;
  const title = requiredText(task.title, 'Task title', 200);
  const instructions = requiredText(task.instructions, 'Instructions', 20_000);
  const subject = requiredText(task.subject, 'Subject', 100);
  const topic = requiredText(task.topic, 'Topic', 160);
  const learnerIds = [...new Set((Array.isArray(body.learnerIds) ? body.learnerIds : []).map(String))];
  if (learnerIds.length > classroom.learner_limit) {
    throw new HttpError(400, 'too_many_learners', 'Too many learners were selected for this classroom.');
  }
  const members = await loadActiveMembers(admin, classroom.id, body.assignToAll ? null : learnerIds);
  if (!members.length) throw new HttpError(400, 'no_learners_selected', 'Invite and select at least one learner before assigning this task.');

  const learningObjectives = Array.isArray(task.learningObjectives)
    ? task.learningObjectives.map((value) => String(value).trim()).filter(Boolean).slice(0, 20)
    : [];
  const assessment = Array.isArray(task.assessment) ? task.assessment : [];
  if (assessment.length > 50 || JSON.stringify(assessment).length > 20_000) {
    throw new HttpError(400, 'assessment_too_large', 'Assessment content is too large.');
  }
  const gradingCriteria = task.gradingCriteria && typeof task.gradingCriteria === 'object' && !Array.isArray(task.gradingCriteria)
    ? task.gradingCriteria
    : {};
  const dueAt = task.dueAt ? new Date(task.dueAt) : null;
  if (task.dueAt && !Number.isFinite(dueAt.getTime())) {
    throw new HttpError(400, 'invalid_due_date', 'Enter a valid task due date.');
  }

  const { data: createdTask, error: taskError } = await admin
    .from(TABLES.tasks)
    .insert({
      classroom_id: classroom.id,
      teacher_id: teacherId,
      title,
      instructions,
      subject,
      topic,
      learning_objectives: learningObjectives,
      due_at: dueAt?.toISOString() || null,
      assessment,
      grading_criteria: gradingCriteria,
    })
    .select('id,title,subject,topic,due_at')
    .single();
  if (taskError) throw taskError;

  const { error: assignmentsError } = await admin.from(TABLES.assignments).insert(
    members.map((member) => ({
      task_id: createdTask.id,
      classroom_id: classroom.id,
      learner_user_id: member.learner_user_id,
      status: 'assigned',
    }))
  );
  if (assignmentsError) {
    const { error: rollbackError } = await admin.from(TABLES.tasks).delete().eq('id', createdTask.id).eq('teacher_id', teacherId);
    if (rollbackError) console.error('Could not roll back an unassigned teacher task', { code: rollbackError.code || 'database_error' });
    throw assignmentsError;
  }
  return { task: createdTask, assignedCount: members.length };
}

export function answerSimilarity(left, right) {
  const normalize = (value) => String(value || '')
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2);
  const leftWords = normalize(left);
  const rightWords = normalize(right);
  const leftSet = new Set(leftWords);
  const rightSet = new Set(rightWords);
  if (String(left || '').trim().length < 400 || String(right || '').trim().length < 400 || leftSet.size < 35 || rightSet.size < 35) {
    return 0;
  }
  const intersection = [...leftSet].filter((word) => rightSet.has(word)).length;
  const unionSize = new Set([...leftSet, ...rightSet]).size;
  return unionSize ? intersection / unionSize : 0;
}

async function flagSimilarSubmissions(admin, classroomId, taskId, assignment) {
  const { data: others, error } = await admin
    .from(TABLES.assignments)
    .select('learner_user_id,submission')
    .eq('task_id', taskId)
    .eq('classroom_id', classroomId)
    .eq('status', 'submitted')
    .neq('learner_user_id', assignment.learner_user_id);
  if (error) throw error;

  for (const other of others || []) {
    const similarity = answerSimilarity(assignment.submission, other.submission);
    if (similarity < 0.88) continue;
    const learnerA = [assignment.learner_user_id, other.learner_user_id].sort();
    const { data: existing, error: existingError } = await admin
      .from('facemex_academic_integrity_alerts')
      .select('id')
      .eq('task_id', taskId)
      .eq('learner_user_id', learnerA[0])
      .eq('comparison_learner_user_id', learnerA[1])
      .in('status', ['flagged', 'under_review', 'reviewed', 'no_issue', 'confirmed_misconduct'])
      .maybeSingle();
    if (existingError) throw existingError;
    if (existing) continue;

    const isExact = String(assignment.submission).trim().toLowerCase() === String(other.submission).trim().toLowerCase();
    const { error: insertError } = await admin.from('facemex_academic_integrity_alerts').insert({
      classroom_id: classroomId,
      task_id: taskId,
      learner_user_id: learnerA[0],
      comparison_learner_user_id: learnerA[1],
      pattern_type: isExact ? 'identical_answers' : 'similar_answers',
      evidence_summary: `Long-form responses have a ${Math.round(similarity * 100)}% word-overlap similarity. This automated flag is not proof of misconduct and requires teacher review.`,
      evidence_details: { similarity: Number(similarity.toFixed(3)), minimumTextLength: 400 },
      status: 'flagged',
    });
    if (insertError) throw insertError;
  }
}

async function getLearnerAssignment(admin, assignmentId, learnerId) {
  const { data, error } = await admin
    .from(TABLES.assignments)
    .select('id,task_id,classroom_id,learner_user_id,status,opened_at,submission,material_submission_paths')
    .eq('id', assignmentId)
    .eq('learner_user_id', learnerId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(404, 'assignment_not_found', 'That assigned task was not found.');

  const { data: member, error: memberError } = await admin
    .from(TABLES.members)
    .select('id')
    .eq('classroom_id', data.classroom_id)
    .eq('learner_user_id', learnerId)
    .eq('status', 'active')
    .maybeSingle();
  if (memberError) throw memberError;
  if (!member) throw new HttpError(403, 'classroom_membership_required', 'You are no longer a member of this classroom.');
  return data;
}

async function handleLearnerTaskAction(action, body, user, admin) {
  if (action === 'learner_tasks') {
    const { data: memberships, error: membershipsError } = await admin
      .from(TABLES.members)
      .select('classroom_id')
      .eq('learner_user_id', user.id)
      .eq('status', 'active');
    if (membershipsError) throw membershipsError;
    if (!memberships?.length) return { tasks: [] };
    const classroomIds = memberships.map((membership) => membership.classroom_id);
    const { data: assignments, error } = await admin
      .from(TABLES.assignments)
      .select('id,task_id,classroom_id,status,opened_at,last_activity_at,submission,submitted_at,marks_awarded,marks_possible,teacher_feedback,reviewed_at,created_at')
      .eq('learner_user_id', user.id)
      .in('classroom_id', classroomIds)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const taskIds = [...new Set((assignments || []).map((assignment) => assignment.task_id))];
    if (!taskIds.length) return { tasks: [] };
    const { data: tasks, error: taskError } = await admin
      .from(TABLES.tasks)
      .select('id,title,instructions,subject,topic,learning_objectives,due_at,material_paths,assessment')
      .in('id', taskIds);
    if (taskError) throw taskError;
    const tasksById = new Map((tasks || []).map((task) => [task.id, task]));
    return { tasks: (assignments || []).map((assignment) => ({ ...assignment, task: tasksById.get(assignment.task_id) || null })) };
  }

  const assignment = await getLearnerAssignment(admin, String(body.assignmentId || ''), user.id);
  if (['submitted', 'reviewed'].includes(assignment.status) && action !== 'learner_tasks') {
    throw new HttpError(409, 'assignment_already_submitted', 'This task has already been submitted and cannot be changed.');
  }
  const timestamp = new Date().toISOString();
  if (action === 'open_task') {
    const nextStatus = assignment.status === 'assigned' ? 'opened' : assignment.status;
    const { error } = await admin.from(TABLES.assignments).update({
      status: nextStatus,
      opened_at: assignment.opened_at || timestamp,
      last_activity_at: timestamp,
      updated_at: timestamp,
    }).eq('id', assignment.id);
    if (error) throw error;
    const { error: activityError } = await admin.from(TABLES.members).update({ last_learning_activity_at: timestamp }).eq('classroom_id', assignment.classroom_id).eq('learner_user_id', user.id);
    if (activityError) throw activityError;
    return { opened: true };
  }

  if (action === 'save_task_progress' || action === 'submit_task') {
    const submission = String(body.submission || '');
    const materialPaths = Array.isArray(body.materialSubmissionPaths)
      ? body.materialSubmissionPaths.map(String).slice(0, 5)
      : [];
    if (materialPaths.some((path) => path.length > 500 || !path.startsWith(`${user.id}/task-submissions/${assignment.task_id}/`) || path.includes('..'))) {
      throw new HttpError(400, 'invalid_submission_material', 'Submitted material must be uploaded to this task’s private submission folder.');
    }
    if (submission.length > 50_000) throw new HttpError(413, 'submission_too_large', 'The task submission is too large.');
    if (action === 'submit_task' && !submission.trim() && !materialPaths.length) {
      throw new HttpError(400, 'submission_empty', 'Add an answer or file before submitting this task.');
    }
    const status = action === 'submit_task' ? 'submitted' : 'in_progress';
    const { error } = await admin.from(TABLES.assignments).update({
      status,
      submission,
      material_submission_paths: materialPaths,
      submitted_at: action === 'submit_task' ? timestamp : null,
      last_activity_at: timestamp,
      updated_at: timestamp,
    }).eq('id', assignment.id);
    if (error) throw error;
    const { error: activityError } = await admin.from(TABLES.members).update({ last_learning_activity_at: timestamp }).eq('classroom_id', assignment.classroom_id).eq('learner_user_id', user.id);
    if (activityError) throw activityError;

    if (action === 'submit_task') {
      try {
        await flagSimilarSubmissions(admin, assignment.classroom_id, assignment.task_id, { ...assignment, submission });
      } catch (integrityError) {
        console.error('Teacher Tracker could not compare a submitted answer', {
          code: typeof integrityError?.code === 'string' ? integrityError.code : 'comparison_failed',
        });
        return { status, integrityCheck: 'unavailable' };
      }
    }
    return { status, integrityCheck: action === 'submit_task' ? 'complete' : undefined };
  }

  throw new HttpError(400, 'unsupported_action', 'This learner task action is not supported.');
}

async function handleTeacherTaskAction(action, body, user, admin, classroom) {
  if (action === 'create_task') return createTask(admin, user.id, classroom, body);

  if (action === 'learner_profile') {
    const learnerId = String(body.learnerId || '');
    const [member] = await loadActiveMembers(admin, classroom.id, [learnerId]);
    const [
      { data: profile, error: profileError },
      { data: evidence, error: evidenceError },
      { data: assignments, error: assignmentsError },
      { data: alerts, error: alertsError },
    ] = await Promise.all([
      admin.from('profiles').select('id,display_name,avatar_url').eq('id', learnerId).maybeSingle(),
      admin.from(TABLES.evidence).select('id,subject,topic,evidence_type,outcome,score_percent,evidence_details,created_at').eq('classroom_id', classroom.id).eq('learner_user_id', learnerId).order('created_at', { ascending: false }),
      admin.from(TABLES.assignments).select('id,task_id,status,submission,submitted_at,marks_awarded,marks_possible,teacher_feedback,reviewed_at').eq('classroom_id', classroom.id).eq('learner_user_id', learnerId).order('created_at', { ascending: false }),
      admin.from(TABLES.alerts).select('id,task_id,pattern_type,evidence_summary,status,teacher_note,created_at').eq('classroom_id', classroom.id).eq('learner_user_id', learnerId).order('created_at', { ascending: false }),
    ]);
    if (profileError) throw profileError;
    if (evidenceError) throw evidenceError;
    if (assignmentsError) throw assignmentsError;
    if (alertsError) throw alertsError;
    const taskIds = [...new Set((assignments || []).map((assignment) => assignment.task_id))];
    const { data: tasks, error: tasksError } = taskIds.length
      ? await admin.from(TABLES.tasks).select('id,title,subject,topic,due_at').in('id', taskIds)
      : { data: [], error: null };
    if (tasksError) throw tasksError;
    const taskById = new Map((tasks || []).map((task) => [task.id, task]));
    return {
      learner: {
        id: learnerId,
        name: profile?.display_name || member.learner_email.split('@')[0],
        email: member.learner_email,
        avatarUrl: profile?.avatar_url || null,
      },
      evidence: evidence || [],
      tasks: (assignments || []).map((assignment) => ({ ...assignment, task: taskById.get(assignment.task_id) || null })),
      alerts: alerts || [],
    };
  }

  if (action === 'record_observation') {
    const learnerId = String(body.learnerId || '');
    const [member] = await loadActiveMembers(admin, classroom.id, [learnerId]);
    const subject = requiredText(body.subject, 'Subject', 100);
    const topic = requiredText(body.topic, 'Topic', 160);
    const outcome = String(body.outcome || '');
    if (!['needs_support', 'mastered'].includes(outcome)) {
      throw new HttpError(400, 'invalid_observation', 'Choose either needs support or mastered for the observation.');
    }
    const { error } = await admin.from(TABLES.evidence).insert({
      classroom_id: classroom.id,
      learner_user_id: member.learner_user_id,
      subject,
      topic,
      evidence_type: 'teacher_observation',
      outcome,
      evidence_details: { note: String(body.note || '').trim().slice(0, 1000) },
      recorded_by: user.id,
    });
    if (error) throw error;
    return { recorded: true };
  }

  if (action === 'review_submission') {
    const assignmentId = String(body.assignmentId || '');
    const { data: assignment, error: assignmentError } = await admin
      .from(TABLES.assignments)
      .select('id,task_id,learner_user_id,status')
      .eq('id', assignmentId)
      .eq('classroom_id', classroom.id)
      .maybeSingle();
    if (assignmentError) throw assignmentError;
    if (!assignment || !['submitted', 'returned'].includes(assignment.status)) {
      throw new HttpError(404, 'submission_not_found', 'That submitted task is not available for review.');
    }
    const marksAwarded = body.marksAwarded === '' || body.marksAwarded === null || body.marksAwarded === undefined ? null : Number(body.marksAwarded);
    const marksPossible = body.marksPossible === '' || body.marksPossible === null || body.marksPossible === undefined ? null : Number(body.marksPossible);
    if ((marksAwarded !== null || marksPossible !== null)
      && (!Number.isFinite(marksAwarded) || !Number.isFinite(marksPossible) || marksPossible <= 0 || marksAwarded < 0 || marksAwarded > marksPossible)) {
      throw new HttpError(400, 'invalid_marks', 'Marks must be valid and cannot exceed the total available marks.');
    }
    const status = body.returnForRevision ? 'returned' : 'reviewed';
    const { data: task, error: taskError } = await admin
      .from(TABLES.tasks)
      .select('subject,topic')
      .eq('id', assignment.task_id)
      .eq('classroom_id', classroom.id)
      .single();
    if (taskError) throw taskError;
    const { error: updateError } = await admin.from(TABLES.assignments).update({
      status,
      marks_awarded: marksAwarded,
      marks_possible: marksPossible,
      teacher_feedback: String(body.feedback || '').trim().slice(0, 10_000),
      reviewed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('id', assignment.id);
    if (updateError) throw updateError;

    let evidenceRecorded = null;
    if (marksAwarded !== null && marksPossible !== null) {
      const score = Math.round((marksAwarded / marksPossible) * 100);
      const outcome = score < 50 ? 'needs_support' : score >= 80 ? 'mastered' : 'correct';
      const { error: evidenceError } = await admin.from(TABLES.evidence).insert({
        classroom_id: classroom.id,
        learner_user_id: assignment.learner_user_id,
        subject: task.subject,
        topic: task.topic,
        evidence_type: 'assessment',
        outcome,
        score_percent: score,
        evidence_details: { task_id: task.id },
        recorded_by: user.id,
      });
      if (evidenceError) {
        evidenceRecorded = false;
        console.error('Teacher Tracker could not save assessment evidence for a reviewed task', {
          code: typeof evidenceError.code === 'string' ? evidenceError.code : 'evidence_save_failed',
        });
      } else {
        evidenceRecorded = true;
      }
    }
    return { status, evidenceRecorded };
  }

  if (action === 'review_integrity_alert') {
    const alertId = String(body.alertId || '');
    const status = String(body.status || '');
    if (!['under_review', 'reviewed', 'no_issue', 'confirmed_misconduct'].includes(status)) {
      throw new HttpError(400, 'invalid_review_status', 'Choose a valid integrity review status.');
    }
    const { data, error } = await admin.from(TABLES.alerts).update({
      status,
      teacher_note: String(body.note || '').trim().slice(0, 4000) || null,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    }).eq('id', alertId).eq('classroom_id', classroom.id).select('id').maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'alert_not_found', 'That academic integrity alert is not in your classroom.');
    return { status };
  }

  return null;
}

export function createHandler({ readConfig = readTeacherTrackerConfig, createClients = makeClients } = {}) {
  return async (event) => {
    if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: { 'Cache-Control': 'no-store' }, body: '' };
    if (event.httpMethod !== 'POST') {
      return json(405, { error: 'method_not_allowed', message: 'Use POST for Teacher Tracker requests.' });
    }
    const token = getBearerToken(event.headers || {});
    if (!token) return json(401, { error: 'unauthorized', message: 'Sign in to FaceMeX before using Teacher Tracker.' });

    let body;
    try {
      body = parseBody(event);
    } catch (error) {
      if (error instanceof HttpError) return json(error.statusCode, { error: error.code, message: error.message });
      return json(400, { error: 'invalid_request', message: 'The Tracker request was invalid.' });
    }

    try {
      const settings = readConfig();
      const { verifier, admin } = createClients(settings, token);
      const user = await requireUser(verifier, token);
      if (['learner_tasks', 'open_task', 'save_task_progress', 'submit_task'].includes(body.action)) {
        return json(200, await handleLearnerTaskAction(body.action, body, user, admin));
      }
      if (body.action === 'accept_invitation') {
        const result = await handleInvitationAction(body.action, body, user, admin, settings, null, null);
        return json(200, result);
      }
      let teacher;
      try {
        teacher = await requireTeacher(admin, user.id);
      } catch (teacherError) {
        if (body.action === 'dashboard' && teacherError?.code === 'teachers_plan_required') {
          return json(200, emptyTeacherDashboard());
        }
        throw teacherError;
      }
      const classroom = await ensureClassroom(admin, user.id, teacher.learnerLimit);
      if (body.action === 'dashboard') return json(200, await loadDashboard(admin, user.id, teacher.learnerLimit));
      const invitationResult = await handleInvitationAction(body.action, body, user, admin, settings, teacher, classroom);
      if (invitationResult) return json(200, invitationResult);
      const taskResult = await handleTeacherTaskAction(body.action, body, user, admin, classroom);
      if (taskResult) return json(200, taskResult);
      throw new HttpError(400, 'unsupported_action', 'This Tracker action is not supported.');
    } catch (error) {
      if (error instanceof HttpError) return json(error.statusCode, { error: error.code, message: error.message });
      console.error('Teacher Tracker request failed', {
        route: event.path || '/.netlify/functions/teacher-tracker',
        action: typeof body.action === 'string' ? body.action : 'unknown',
        errorCode: typeof error?.code === 'string' ? error.code : 'teacher_tracker_request_failed',
      });
      return json(500, { error: 'teacher_tracker_request_failed', message: 'Teacher Tracker could not load. Please try again.' });
    }
  };
}

export const handler = createHandler();
