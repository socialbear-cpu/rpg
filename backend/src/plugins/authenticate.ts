import type { SupabaseClient } from '@supabase/supabase-js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { authenticateAccessToken, parseBearerToken } from '../authenticate-user.js';

declare module 'fastify' {
  interface FastifyRequest {
    userId: string | null;
    supabase: SupabaseClient | null;
  }
}

async function authenticateRequest(request: FastifyRequest, reply: FastifyReply, allowInactive: boolean): Promise<void> {
  const accessToken = parseBearerToken(request.headers.authorization ?? null);
  if (!accessToken) {
    reply.code(401).send({ error: 'Unauthorized' });
    return;
  }

  const context = await authenticateAccessToken(accessToken);
  if (!context) {
    request.log.warn({ event: 'security.authentication_denied', reason: 'invalid_token' }, 'Authentication denied');
    reply.code(401).send({ error: 'Unauthorized' });
    return;
  }
  const { data: security, error } = await context.supabase.rpc('get_my_security_status');
  if (error || typeof security?.is_active !== 'boolean' || typeof security?.mfa_required !== 'boolean' || !['aal1', 'aal2'].includes(security?.aal)) {
    reply.code(500).send({ error: 'Unable to verify account status' });
    return;
  }
  if (!security.is_active && !allowInactive) {
    request.log.warn({ event: 'security.authentication_denied', reason: 'inactive_account', userId: context.userId }, 'Authentication denied');
    reply.code(403).send({ error: 'Account is deactivated' });
    return;
  }
  if (security.mfa_required && security.aal !== 'aal2') {
    request.log.warn({ event: 'security.authentication_denied', reason: 'mfa_required', userId: context.userId }, 'Authentication denied');
    reply.code(403).send({ error: 'Multi-factor authentication is required' });
    return;
  }
  request.userId = context.userId;
  request.supabase = context.supabase;
}

// Use as route preHandlers; public routes do not install either guard.
export async function authenticate(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  await authenticateRequest(request, reply, false);
}

export async function authenticateAllowInactive(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  await authenticateRequest(request, reply, true);
}
