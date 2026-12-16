import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabaseClient';
import { resolveAIEndpointPath } from './aiProxyPath.js';
import { prepareAIRequestBody } from './aiResponseQuality.js';

export const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'https://facemex-backend-4akg.onrender.com';

type AnyRecord = Record<string, any>;

function clean(value: any) {
  return String(value || '').trim();
}

function buildUrl(path: string, baseUrl = API_URL) {
  const base = baseUrl.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${cleanPath}` : cleanPath;
}

function normalizeBearerToken(token: string) {
  const cleaned = clean(token);

  if (!cleaned) return '';

  if (cleaned.toLowerCase().startsWith('bearer ')) {
    return cleaned.slice(7).trim();
  }

  return cleaned;
}

function readLocalStorage(keys: string[]) {
  if (typeof window === 'undefined') return '';

  for (const key of keys) {
    try {
      const value = window.localStorage.getItem(key);

      if (value && value.trim()) {
        return value.trim();
      }
    } catch {}
  }

  return '';
}

function parseJwtPayload(token: string): AnyRecord | null {
  try {
    const cleanToken = normalizeBearerToken(token);
    const payloadB64 = cleanToken.split('.')[1];

    if (!payloadB64) return null;

    const normalized = payloadB64.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);

    return JSON.parse(atob(padded));
  } catch {
    return null;
  }
}

async function getSupabaseSessionData() {
  if (!isSupabaseConfigured) {
    return {
      accessToken: '',
      userId: '',
      userName: '',
      userEmail: '',
    };
  }

  try {
    const { data } = await getSupabaseClient().auth.getSession();
    const session = data.session;
    const user = session?.user;

    if (!session || !user) {
      return {
        accessToken: '',
        userId: '',
        userName: '',
        userEmail: '',
      };
    }

    const meta = (user.user_metadata || {}) as AnyRecord;

    return {
      accessToken: session.access_token || '',
      userId: user.id || '',
      userName: clean(meta.full_name || meta.name || user.email),
      userEmail: user.email || '',
    };
  } catch {
    return {
      accessToken: '',
      userId: '',
      userName: '',
      userEmail: '',
    };
  }
}

async function buildAuthHeaders() {
  const headers: Record<string, string> = {};

  if (typeof window === 'undefined') {
    return headers;
  }

  const supabaseSession = await getSupabaseSessionData();

  const storedToken = readLocalStorage([
    'faceme_token',
    'facemex_token',
    'token',
    'authToken',
    'accessToken',
    'jwt',
  ]);

  const token = normalizeBearerToken(supabaseSession.accessToken || storedToken);

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const jwtPayload = parseJwtPayload(token) || {};

  let userId =
    supabaseSession.userId ||
    readLocalStorage([
      'facemex_user_id',
      'faceme_user_id',
      'userId',
      'user_id',
    ]) ||
    clean(jwtPayload.sub || jwtPayload.user_id || jwtPayload.id);

  let userName =
    readLocalStorage([
      'faceme_user_name',
      'facemex_user_name',
      'userName',
      'name',
    ]) ||
    supabaseSession.userName ||
    clean(
      jwtPayload?.user_metadata?.full_name ||
        jwtPayload?.user_metadata?.name ||
        jwtPayload?.name ||
        jwtPayload?.email
    );

  let userEmail =
    readLocalStorage([
      'faceme_user_email',
      'facemex_user_email',
      'userEmail',
      'email',
    ]) ||
    supabaseSession.userEmail ||
    clean(jwtPayload.email);

  if (userId) {
    headers['x-user-id'] = userId;

    try {
      window.localStorage.setItem('faceme_user_id', userId);
      window.localStorage.setItem('facemex_user_id', userId);
    } catch {}
  }

  if (userName) {
    headers['x-user-name'] = userName;

    try {
      window.localStorage.setItem('faceme_user_name', userName);
      window.localStorage.setItem('facemex_user_name', userName);
    } catch {}
  }

  if (userEmail) {
    headers['x-user-email'] = userEmail;

    try {
      window.localStorage.setItem('faceme_user_email', userEmail);
      window.localStorage.setItem('facemex_user_email', userEmail);
    } catch {}
  }

  return headers;
}

async function parseResponse(res: Response, path: string) {
  const text = await res.text();
  const isAIEndpoint =
    path.startsWith('/api/ai/') ||
    path.startsWith('/.netlify/functions/ai-proxy/');
  const contentType = res.headers.get('content-type') || '';
  const looksLikeHtml =
    /text\/html/i.test(contentType) ||
    /^\s*(?:<!doctype\s+html|<html\b)/i.test(text);

  const rejectUnexpectedResponse = () => {
    console.error('FaceMeX API returned an unexpected non-JSON response', {
      path: path.split('?')[0],
      status: res.status,
      contentType: contentType || 'unknown',
    });

    throw new Error(
      isAIEndpoint
        ? `The AI service returned an unexpected response (HTTP ${res.status}). Please try again later.`
        : `The service returned an unexpected response (HTTP ${res.status}). Please try again.`
    );
  };

  if (!text) {
    if (isAIEndpoint && res.ok) rejectUnexpectedResponse();
    return null;
  }

  try {
    return JSON.parse(text);
  } catch {
    if (looksLikeHtml || (isAIEndpoint && res.ok)) {
      rejectUnexpectedResponse();
    }
    return text;
  }
}

async function request(path: string, options: RequestInit = {}, baseUrl = API_URL) {
  const authHeaders = await buildAuthHeaders();

  const isFormData =
    typeof FormData !== 'undefined' && options.body instanceof FormData;
  const isBlob =
    typeof Blob !== 'undefined' && options.body instanceof Blob;

  const baseHeaders: Record<string, string> = isFormData || isBlob
    ? {}
    : {
        'Content-Type': 'application/json',
      };

  const mergedHeaders = {
    ...baseHeaders,
    ...authHeaders,
    ...((options.headers as Record<string, string>) || {}),
  };
  const preparedBody = prepareAIRequestBody(path, options.body);

  const res = await fetch(buildUrl(path, baseUrl), {
    ...options,
    body: preparedBody,
    credentials: 'include',
    headers: mergedHeaders,
  });

  const data = await parseResponse(res, path);

  if (!res.ok) {
    const message =
      typeof data === 'object' && data
        ? data.message ||
          data.error ||
          data.details ||
          `HTTP ${res.status}`
        : clean(data) || `HTTP ${res.status}`;

    throw new Error(message);
  }

  return data;
}

export const api = {
  get: (path: string) =>
    request(path, {
      method: 'GET',
    }),

  getFromSameOrigin: (path: string) =>
    request(
      path.startsWith('/') ? path : `/${path}`,
      {
        method: 'GET',
      },
      ''
    ),

  post: (path: string, body?: any, signal?: AbortSignal) =>
    request(path, {
      method: 'POST',
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
      signal,
    }),

  postAudio: (path: string, audio: Blob, signal?: AbortSignal) =>
    request(path, {
      method: 'POST',
      body: audio,
      signal,
      headers: {
        'Content-Type': audio.type || 'audio/webm',
      },
    }),

  postViaSameOriginProxy: (path: string, body?: any, signal?: AbortSignal) =>
    request(
      resolveAIEndpointPath(path),
      {
        method: 'POST',
        body:
          body instanceof FormData
            ? body
            : body !== undefined
              ? JSON.stringify(body)
              : undefined,
        signal,
      },
      ''
    ),

  postToSameOrigin: (path: string, body?: any) =>
    request(
      path.startsWith('/') ? path : `/${path}`,
      {
        method: 'POST',
        body:
          body instanceof FormData
            ? body
            : body !== undefined
              ? JSON.stringify(body)
              : undefined,
      },
      ''
    ),

  put: (path: string, body?: any) =>
    request(path, {
      method: 'PUT',
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
    }),

  patch: (path: string, body?: any) =>
    request(path, {
      method: 'PATCH',
      body:
        body instanceof FormData
          ? body
          : body !== undefined
            ? JSON.stringify(body)
            : undefined,
    }),

  delete: (path: string) =>
    request(path, {
      method: 'DELETE',
    }),
};