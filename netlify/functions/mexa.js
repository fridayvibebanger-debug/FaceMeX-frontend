import { buildGlobalAIResponseInstruction } from '../../src/lib/aiResponseQuality.js';

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-user-id, x-user-name',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
    },
    body: JSON.stringify(body),
  };
}

function parseBody(event) {
  try {
    return event.body ? JSON.parse(event.body) : {};
  } catch {
    return {};
  }
}

function normalizeMessage(message) {
  return String(message || '').trim();
}

function resolveRoute(message) {
  const text = normalizeMessage(message).toLowerCase();

  if (/(open|go to|show|take me to|launch)\s+(career|jobs|marketplace|business|messages|notifications|profile|settings|connect|study|feed|safety)/i.test(text)) {
    if (text.includes('career')) return { route: '/career-ai', tool: { type: 'navigate', route: '/career-ai' } };
    if (text.includes('jobs')) return { route: '/jobs', tool: { type: 'navigate', route: '/jobs' } };
    if (text.includes('marketplace')) return { route: '/marketplace', tool: { type: 'navigate', route: '/marketplace' } };
    if (text.includes('messages')) return { route: '/messages', tool: { type: 'navigate', route: '/messages' } };
    if (text.includes('notifications')) return { route: '/notifications', tool: { type: 'navigate', route: '/notifications' } };
    if (text.includes('profile')) return { route: '/profile', tool: { type: 'navigate', route: '/profile' } };
    if (text.includes('settings')) return { route: '/settings', tool: { type: 'navigate', route: '/settings' } };
    if (text.includes('connect')) return { route: '/connect', tool: { type: 'navigate', route: '/connect' } };
    if (text.includes('study')) return { route: '/career-ai', tool: { type: 'navigate', route: '/career-ai' } };
    if (text.includes('feed')) return { route: '/feed', tool: { type: 'navigate', route: '/feed' } };
    if (text.includes('safety')) return { route: '/safety', tool: { type: 'navigate', route: '/safety' } };
    if (text.includes('business')) return { route: '/groups/pro', tool: { type: 'navigate', route: '/groups/pro' } };
  }

  if (/(build|create).*(cv|resume)/i.test(text)) {
    return { route: '/ai/resume', tool: { type: 'navigate', route: '/ai/resume' } };
  }

  if (/(cover letter|draft a cover letter|create cover letter)/i.test(text)) {
    return { route: '/ai/cover-letter', tool: { type: 'navigate', route: '/ai/cover-letter' } };
  }

  if (/(find jobs|job search|search jobs|open jobs)/i.test(text)) {
    return { route: '/jobs', tool: { type: 'navigate', route: '/jobs' } };
  }

  if (/(marketplace|buy|sell)/i.test(text)) {
    return { route: '/marketplace', tool: { type: 'navigate', route: '/marketplace' } };
  }

  if (/(messages|chat|dm)/i.test(text)) {
    return { route: '/messages', tool: { type: 'navigate', route: '/messages' } };
  }

  return null;
}

async function getModelReply(message, history, { env, fetchImpl }) {
  const providers = [
    env.OPENAI_API_KEY && {
      name: 'openai',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      key: env.OPENAI_API_KEY,
      model: env.OPENAI_MODEL || 'gpt-4o-mini',
    },
    env.DEEPSEEK_API_KEY && {
      name: 'deepseek',
      endpoint: 'https://api.deepseek.com/v1/chat/completions',
      key: env.DEEPSEEK_API_KEY,
      model: env.DEEPSEEK_MODEL || 'deepseek-chat',
    },
  ].filter(Boolean);

  if (!providers.length) throw new Error('ai_provider_not_configured');

  const messages = [
    {
      role: 'system',
      content: `${buildGlobalAIResponseInstruction(message)}\n\nYou are MEXA, the FaceMeX AI operating system. Help users navigate the platform and answer clearly. Keep replies concise, practical, and action oriented.`,
    },
    ...history
      .filter((entry) =>
        entry &&
        (entry.role === 'user' || entry.role === 'assistant') &&
        typeof entry.content === 'string' &&
        entry.content.trim()
      )
      .slice(-6)
      .map((entry) => ({ role: entry.role, content: entry.content.trim() })),
    { role: 'user', content: message },
  ];

  for (const provider of providers) {
    try {
      const response = await fetchImpl(provider.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.key}`,
        },
        body: JSON.stringify({
          model: provider.model,
          messages,
          temperature: 0.7,
        }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`provider_http_${response.status}`);
      const data = await response.json();
      const reply = data?.choices?.[0]?.message?.content?.trim();
      if (!reply) throw new Error('provider_empty_response');
      return { reply, provider: provider.name };
    } catch (error) {
      console.error('MEXA AI provider request failed', {
        provider: provider.name,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
    }
  }

  throw new Error('ai_provider_unavailable');
}

export function createMexaHandler({ env = process.env, fetchImpl = fetch } = {}) {
  return async (event) => {
    if (event.httpMethod === 'OPTIONS') {
      return {
        statusCode: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-user-id, x-user-name',
          'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS',
        },
        body: '',
      };
    }

    if (event.httpMethod !== 'POST') {
      return json(405, { error: 'method_not_allowed' });
    }

    const body = parseBody(event);
    const message = normalizeMessage(body.message);

    if (!message) {
      return json(400, { error: 'message_required' });
    }

    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    const routeAction = resolveRoute(message);

    if (routeAction) {
      return json(200, {
        ok: true,
        reply: `Opening ${routeAction.route.replace('/', '') || 'the requested workspace'}.`,
        tool: routeAction.tool,
        route: routeAction.route,
        provider: 'router',
      });
    }

    try {
      const aiResult = await getModelReply(message, history, { env, fetchImpl });
      return json(200, {
        ok: true,
        reply: aiResult.reply,
        provider: aiResult.provider,
      });
    } catch (error) {
      const notConfigured = error instanceof Error && error.message === 'ai_provider_not_configured';
      return json(notConfigured ? 503 : 502, {
        ok: false,
        error: notConfigured ? 'ai_provider_not_configured' : 'ai_provider_unavailable',
        message: notConfigured
          ? 'MEXA AI is not configured right now.'
          : 'MEXA could not reach an AI provider. Please try again later.',
      });
    }
  };
}

export const handler = createMexaHandler();
