import { createClient } from '@supabase/supabase-js';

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

function getBearerToken(headers = {}) {
  const authorization = headers.authorization || headers.Authorization || '';
  return String(authorization).match(/^Bearer\s+(\S+)$/i)?.[1] || '';
}

function getSourceDate(item) {
  const metatags = item?.pagemap?.metatags;
  const metadata = Array.isArray(metatags) && metatags[0] && typeof metatags[0] === 'object'
    ? metatags[0]
    : {};
  const dateValue = [
    metadata['article:published_time'],
    metadata['article:modified_time'],
    metadata['og:updated_time'],
    metadata.datePublished,
    metadata.date,
    metadata.datecreated,
    metadata.publishdate,
  ].find((value) => typeof value === 'string' && value.trim());
  if (!dateValue) return '';
  const date = new Date(dateValue);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

export function createCareerSearchHandler({
  env = process.env,
  fetchImpl = fetch,
  createClientFn = createClient,
} = {}) {
  return async (event) => {
    if (event.httpMethod !== 'GET') {
      return json(405, { error: 'method_not_allowed', message: 'Use GET to search career information.' });
    }

    const query = String(event.queryStringParameters?.query || '').trim();
    if (!query || query.length > 240) {
      return json(400, { error: 'invalid_query', message: 'Enter a career question of up to 240 characters.' });
    }

    const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const supabaseAnonKey = env.SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
    const accessToken = getBearerToken(event.headers);
    if (!supabaseUrl || !supabaseAnonKey) {
      return json(503, { error: 'service_not_configured', message: 'Career search is temporarily unavailable.' });
    }
    if (!accessToken) {
      return json(401, { error: 'unauthorized', message: 'Sign in to search career information.' });
    }

    try {
      const verifier = createClientFn(supabaseUrl, supabaseAnonKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const { data, error } = await verifier.auth.getUser(accessToken);
      if (error || !data?.user) {
        return json(401, { error: 'unauthorized', message: 'Your sign-in has expired. Sign in again.' });
      }
    } catch (error) {
      console.error('Career search authentication check failed', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
      return json(503, { error: 'authentication_unavailable', message: 'Sign-in could not be verified. Please try again.' });
    }

    const apiKey = env.GOOGLE_CUSTOM_SEARCH_API_KEY;
    const engineId = env.GOOGLE_CUSTOM_SEARCH_ENGINE_ID;
    if (!apiKey || !engineId) {
      return json(503, {
        error: 'service_not_configured',
        message: 'Google career search is not configured yet.',
      });
    }

    const endpoint = new URL('https://www.googleapis.com/customsearch/v1');
    endpoint.searchParams.set('key', apiKey);
    endpoint.searchParams.set('cx', engineId);
    endpoint.searchParams.set('q', `${query} South Africa careers courses`);
    endpoint.searchParams.set('num', '5');
    endpoint.searchParams.set('gl', 'za');
    endpoint.searchParams.set('hl', 'en');
    endpoint.searchParams.set('safe', 'active');

    try {
      const response = await fetchImpl(endpoint, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) {
        console.error('Google career search returned an error', { status: response.status });
        return json(502, {
          error: 'google_search_failed',
          message: 'Google Search could not find career information right now.',
        });
      }

      const payload = await response.json();
      const results = (Array.isArray(payload?.items) ? payload.items : [])
        .flatMap((item) => {
          if (typeof item?.title !== 'string' || typeof item?.link !== 'string') return [];
          try {
            const link = new URL(item.link);
            if (!['http:', 'https:'].includes(link.protocol)) return [];
            const sourceDate = getSourceDate(item);
            return [{
              title: item.title.trim().slice(0, 300),
              link: link.toString(),
              snippet: String(item.snippet || '').trim().slice(0, 1200),
              displayLink: String(item.displayLink || link.hostname).trim().slice(0, 200),
              ...(sourceDate ? { sourceDate } : {}),
            }];
          } catch {
            return [];
          }
        })
        .slice(0, 5);

      return json(200, {
        provider: 'Google Custom Search',
        query,
        searchedAt: new Date().toISOString(),
        results,
      });
    } catch (error) {
      console.error('Google career search request failed', {
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
      return json(502, {
        error: 'google_search_unavailable',
        message: 'Google Search is temporarily unavailable. Please try again.',
      });
    }
  };
}

export const handler = createCareerSearchHandler();
