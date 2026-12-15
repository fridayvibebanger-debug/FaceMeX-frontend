import { getSupabaseClient } from '@/lib/supabaseClient';

export type StudyRoomMember = {
  user_id: string;
  display_name: string;
  role: 'host' | 'learner';
  joined_at: string;
  left_at: string | null;
};

export type StudyRoomMessage = {
  id: string;
  sender_id: string;
  sender_name: string;
  content: string;
  kind: 'chat' | 'note';
  note_title: string | null;
  created_at: string;
};

export type StudyRoom = {
  id: string;
  room_name: string;
  title: string;
  host_id: string;
  document_name: string | null;
  status: 'active' | 'ended';
  expires_at: string;
  created_at: string;
};

export type StudyRoomDetails = {
  room: StudyRoom;
  role: 'host' | 'learner';
  members: StudyRoomMember[];
  messages: StudyRoomMessage[];
};

export type StudyRoomToken = {
  url: string;
  token: string;
  room: StudyRoom;
  name: string;
};

export async function studyRoomRequest<T>(
  action: string,
  values: Record<string, unknown> = {}
): Promise<T> {
  const { data, error } = await getSupabaseClient().auth.getSession();
  if (error) throw new Error(`Could not verify your FaceMeX sign-in: ${error.message}`);
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error('Sign in to FaceMeX before using Study Room.');

  const response = await fetch('/api/study-room', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, ...values }),
    cache: 'no-store',
  });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new Error(`Study Room endpoint returned an unexpected response (HTTP ${response.status}).`);
  }
  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.message || payload?.error || `Study Room request failed (HTTP ${response.status}).`);
  }
  return payload as T;
}
