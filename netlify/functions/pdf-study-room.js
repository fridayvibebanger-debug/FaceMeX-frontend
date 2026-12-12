import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';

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
      'Content-Type': 'application/json',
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

export function readStudyRoomConfig(env = process.env) {
  const settings = {
    supabaseUrl: env.SUPABASE_URL || env.VITE_SUPABASE_URL,
    supabaseAnonKey: env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY,
    serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    livekitUrl: env.LIVEKIT_URL,
    livekitApiKey: env.LIVEKIT_API_KEY,
    livekitApiSecret: env.LIVEKIT_API_SECRET,
  };
  const variableNames = {
    supabaseUrl: 'SUPABASE_URL',
    supabaseAnonKey: 'SUPABASE_ANON_KEY',
    serviceRoleKey: 'SUPABASE_SERVICE_ROLE_KEY',
    livekitUrl: 'LIVEKIT_URL',
    livekitApiKey: 'LIVEKIT_API_KEY',
    livekitApiSecret: 'LIVEKIT_API_SECRET',
  };
  const missing = Object.entries(settings)
    .filter(([, value]) => !value)
    .map(([name]) => variableNames[name] || name);
  if (missing.length) {
    throw new HttpError(503, 'study_room_not_configured', `Study Room is not configured. Missing: ${missing.join(', ')}.`);
  }
  return settings;
}

function createClients(settings) {
  const verifier = createClient(settings.supabaseUrl, settings.supabaseAnonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const admin = createClient(settings.supabaseUrl, settings.serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const roomService = new RoomServiceClient(settings.livekitUrl, settings.livekitApiKey, settings.livekitApiSecret);
  return { verifier, admin, roomService };
}

async function requireUser(verifier, token) {
  const { data, error } = await verifier.auth.getUser(token);
  if (error || !data?.user || data.user.is_anonymous) {
    throw new HttpError(401, 'unauthorized', 'Sign in to FaceMeX before joining a Study Room.');
  }
  return data.user;
}

function requiredText(value, label, maxLength) {
  const text = String(value || '').trim();
  if (!text || text.length > maxLength) {
    throw new HttpError(400, 'invalid_text', `${label} must contain 1-${maxLength} characters.`);
  }
  return text;
}

function displayName(user) {
  return String(
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.email?.split('@')[0] ||
    'FaceMeX learner'
  ).trim().slice(0, 120);
}

async function loadRoom(admin, roomId) {
  const { data, error } = await admin
    .from('facemex_pdf_study_rooms')
    .select('id,room_name,title,host_id,document_name,status,expires_at,created_at')
    .eq('id', roomId)
    .maybeSingle();
  if (error) throw error;
  if (!data || data.status !== 'active' || new Date(data.expires_at).getTime() <= Date.now()) {
    throw new HttpError(410, 'study_room_closed', 'This Study Room is no longer active.');
  }
  return data;
}

async function ensureMember(admin, room, user, role = 'learner') {
  const name = displayName(user);
  const { error } = await admin
    .from('facemex_pdf_study_room_members')
    .upsert({
      room_id: room.id,
      user_id: user.id,
      display_name: name,
      role,
      joined_at: new Date().toISOString(),
      left_at: null,
    }, { onConflict: 'room_id,user_id' });
  if (error) throw error;
  return name;
}

async function getRoomDetails(admin, room, user) {
  const [{ data: members, error: membersError }, { data: messages, error: messagesError }] = await Promise.all([
    admin.from('facemex_pdf_study_room_members')
      .select('user_id,display_name,role,joined_at,left_at')
      .eq('room_id', room.id)
      .is('left_at', null)
      .order('joined_at', { ascending: true }),
    admin.from('facemex_pdf_study_room_messages')
      .select('id,sender_id,sender_name,content,kind,note_title,created_at')
      .eq('room_id', room.id)
      .order('created_at', { ascending: true })
      .limit(200),
  ]);
  if (membersError) throw membersError;
  if (messagesError) throw messagesError;
  return {
    room,
    role: members?.find((member) => member.user_id === user.id)?.role || 'learner',
    members: members || [],
    messages: messages || [],
  };
}

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { error: 'method_not_allowed' });
  const token = getBearerToken(event.headers);
  if (!token) return json(401, { error: 'unauthorized', message: 'Sign in to FaceMeX before using Study Room.' });

  let body;
  try {
    body = typeof event.body === 'string' ? JSON.parse(event.body) : event.body || {};
  } catch {
    return json(400, { error: 'invalid_json', message: 'The Study Room request was invalid.' });
  }

  try {
    const settings = readStudyRoomConfig();
    const { verifier, admin, roomService } = createClients(settings);
    const user = await requireUser(verifier, token);
    const action = String(body.action || '');

    if (action === 'create') {
      const title = requiredText(body.title, 'Room topic', 120);
      const documentName = body.documentName ? String(body.documentName).trim().slice(0, 180) : null;
      const roomName = `facemex-study-${crypto.randomUUID()}`;
      await roomService.createRoom({ name: roomName, emptyTimeout: 60, maxParticipants: 11 });
      const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
      const { data: room, error } = await admin
        .from('facemex_pdf_study_rooms')
        .insert({
          room_name: roomName,
          title,
          host_id: user.id,
          document_name: documentName,
          status: 'active',
          expires_at: expiresAt,
        })
        .select('id,room_name,title,host_id,document_name,status,expires_at,created_at')
        .single();
      if (error) throw error;
      await ensureMember(admin, room, user, 'host');
      return json(200, await getRoomDetails(admin, room, user));
    }

    if (action === 'join') {
      const roomId = String(body.roomId || '');
      if (!/^[0-9a-f-]{36}$/i.test(roomId)) throw new HttpError(400, 'invalid_room', 'The Study Room link is invalid.');
      const room = await loadRoom(admin, roomId);
      await ensureMember(admin, room, user, room.host_id === user.id ? 'host' : 'learner');
      return json(200, await getRoomDetails(admin, room, user));
    }

    if (action === 'token') {
      const roomId = String(body.roomId || '');
      const room = await loadRoom(admin, roomId);
      const { data: member, error } = await admin
        .from('facemex_pdf_study_room_members')
        .select('role')
        .eq('room_id', room.id)
        .eq('user_id', user.id)
        .is('left_at', null)
        .maybeSingle();
      if (error) throw error;
      if (!member) throw new HttpError(403, 'room_access_required', 'Join the Study Room before connecting your microphone.');
      const name = displayName(user);
      const accessToken = new AccessToken(settings.livekitApiKey, settings.livekitApiSecret, {
        identity: user.id,
        name,
        ttl: '1h',
        attributes: { facemex_role: member.role },
      });
      accessToken.addGrant({
        roomJoin: true,
        room: room.room_name,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
        canUpdateOwnMetadata: true,
      });
      return json(200, { url: settings.livekitUrl, token: await accessToken.toJwt(), room, name });
    }

    if (action === 'leave') {
      const roomId = String(body.roomId || '');
      const room = await loadRoom(admin, roomId);
      await admin
        .from('facemex_pdf_study_room_members')
        .update({ left_at: new Date().toISOString() })
        .eq('room_id', room.id)
        .eq('user_id', user.id);
      return json(200, { left: true });
    }

    if (action === 'share_note') {
      const roomId = String(body.roomId || '');
      const room = await loadRoom(admin, roomId);
      const title = requiredText(body.title, 'Note title', 180);
      const content = requiredText(body.content, 'Shared note', 4000);
      await ensureMember(admin, room, user, room.host_id === user.id ? 'host' : 'learner');
      const { data: message, error } = await admin
        .from('facemex_pdf_study_room_messages')
        .insert({
          room_id: room.id,
          sender_id: user.id,
          sender_name: displayName(user),
          content,
          kind: 'note',
          note_title: title,
        })
        .select('id,sender_id,sender_name,content,kind,note_title,created_at')
        .single();
      if (error) throw error;
      return json(200, { message });
    }

    if (action === 'send_message') {
      const roomId = String(body.roomId || '');
      const room = await loadRoom(admin, roomId);
      const content = requiredText(body.content, 'Study Room message', 4000);
      await ensureMember(admin, room, user, room.host_id === user.id ? 'host' : 'learner');
      const { data: message, error } = await admin
        .from('facemex_pdf_study_room_messages')
        .insert({
          room_id: room.id,
          sender_id: user.id,
          sender_name: displayName(user),
          content,
          kind: 'chat',
          note_title: null,
        })
        .select('id,sender_id,sender_name,content,kind,note_title,created_at')
        .single();
      if (error) throw error;
      return json(200, { message });
    }

    if (action === 'end') {
      const roomId = String(body.roomId || '');
      const room = await loadRoom(admin, roomId);
      if (room.host_id !== user.id) throw new HttpError(403, 'host_only', 'Only the Study Room host can end it.');
      await admin
        .from('facemex_pdf_study_rooms')
        .update({ status: 'ended', ended_at: new Date().toISOString() })
        .eq('id', room.id)
        .eq('host_id', user.id);
      try {
        await roomService.deleteRoom(room.room_name);
      } catch (error) {
        console.error('Study Room media cleanup failed', { code: error?.code || 'livekit_cleanup_failed' });
      }
      return json(200, { ended: true });
    }

    return json(400, { error: 'unsupported_action', message: 'This Study Room action is not supported.' });
  } catch (error) {
    if (error instanceof HttpError) return json(error.statusCode, { error: error.code, message: error.message });
    console.error('Study Room request failed', { code: error?.code || 'study_room_request_failed' });
    return json(500, { error: 'study_room_request_failed', message: 'Study Room could not complete the request.' });
  }
};
