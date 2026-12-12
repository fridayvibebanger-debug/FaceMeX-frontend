import { supabase } from '@/lib/supabaseClient';

const TEACHER_TRACKER_FUNCTION_PATH = '/api/teacher-tracker';

export async function teacherTrackerRequest<T>(
  action: string,
  values: Record<string, unknown> = {}
): Promise<T> {
  const { data, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    throw new Error(`Could not verify your FaceMeX sign-in: ${sessionError.message}`);
  }
  const accessToken = data.session?.access_token;
  if (!accessToken) throw new Error('Sign in to FaceMeX before using Teacher Tracker.');

  const response = await fetch(TEACHER_TRACKER_FUNCTION_PATH, {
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
    console.error('Teacher Tracker function returned a non-JSON response', {
      route: TEACHER_TRACKER_FUNCTION_PATH,
      method: 'POST',
      status: response.status,
      contentType: contentType || 'missing',
      requestId: response.headers.get('x-nf-request-id') || undefined,
    });
    throw new Error(`Teacher Tracker endpoint returned an unexpected response (HTTP ${response.status}).`);
  }

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(payload?.message || payload?.error || `Teacher Tracker request failed (HTTP ${response.status}).`);
  }
  return payload as T;
}
