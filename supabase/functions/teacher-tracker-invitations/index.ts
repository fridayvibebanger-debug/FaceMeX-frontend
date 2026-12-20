import { createClient } from 'npm:@supabase/supabase-js@2';
import { createInvitationHandler } from './handler.js';

const deno = (globalThis as typeof globalThis & {
  Deno: {
    env: { get(name: string): string | undefined };
    serve(handler: (request: Request) => Response | Promise<Response>): void;
  };
}).Deno;

function requiredSecret(name: string) {
  const value = deno.env.get(name);
  if (!value) {
    const error = new Error(`Missing Edge Function secret: ${name}`);
    Object.assign(error, { code: 'edge_function_not_configured' });
    throw error;
  }
  return value;
}

const handler = createInvitationHandler({
  readConfig: () => ({
    supabaseUrl: requiredSecret('SUPABASE_URL'),
    supabaseAnonKey: requiredSecret('SUPABASE_ANON_KEY'),
    serviceRoleKey: requiredSecret('SUPABASE_SERVICE_ROLE_KEY'),
    resendApiKey: deno.env.get('RESEND_API_KEY'),
    invitationFrom: deno.env.get('TEACHER_TRACKER_INVITE_FROM'),
    appUrl: deno.env.get('TEACHER_TRACKER_APP_URL'),
  }),
  createClients: (settings) => ({
    verifier: createClient(settings.supabaseUrl, settings.supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
    admin: createClient(settings.supabaseUrl, settings.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    }),
  }),
});

deno.serve(handler);
