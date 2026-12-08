import { authOptions as auth, systemParamsSchema, errorSchema } from '../../http/route-options.js';
import { z } from 'zod';
import type { FastifyInstance, FastifyReply, FastifyRequest, FastifySchema } from 'fastify';
import { authorizeSystemAccess } from '../game-systems/game-systems.repository.js';
import { rejectSystemAccess } from '../game-systems/system-access.js';
import {
  SystemEventError,
  canManageSystemEvents,
  createSystemEvent,
  deleteSystemEvent,
  listSystemEvents,
  startSystemEvent,
  updateSystemEvent,
} from './system-events.repository.js';
import { systemEventInputSchema } from './system-events.schema.js';

const revisionSchema=z.strictObject({expected_revision:z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)});
const eventParamsSchema = z.strictObject({ systemId: z.uuid(), eventId: z.uuid() });

async function checkEventAccess(client: NonNullable<FastifyRequest['supabase']>, reply: FastifyReply, systemId: string) {
  const canManage = await canManageSystemEvents(client, systemId);
  if (canManage) return { error: null, canManage };
  const error = rejectSystemAccess(reply, await authorizeSystemAccess(client, systemId));
  return { error, canManage };
}

const systemEventInputOpenApiSchema = {
  type: 'object', additionalProperties: false, required: ['title', 'starts_at', 'ends_at'],
  properties: {
    title: { type: 'string', minLength: 1, maxLength: 120 },
    description: { type: ['string', 'null'], maxLength: 2000 },
    starts_at: { type: 'string', format: 'date-time' },
    ends_at: { type: 'string', format: 'date-time' },
    expected_revision:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER},
  },
} as const;

function documentedBody() {
  return { swaggerTransform: ({ schema, url }: { schema: FastifySchema; url: string }) => ({
    url, schema: { ...schema, body: systemEventInputOpenApiSchema },
  }) };
}

export async function systemEventsRoutes(app: FastifyInstance) {
  app.post('/api/v1/owner/game-systems/:systemId/events/:eventId/start', {
    ...auth,
    schema: { ...auth.schema, summary: 'Start a scheduled system event', response: { 200: { type: 'object', additionalProperties: true }, 400: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 500: errorSchema } },
  }, async (request, reply) => {
    const params = eventParamsSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'Invalid system event ID' });
    try {
      const access = await checkEventAccess(request.supabase!, reply, params.data.systemId);
      if (access.error) return access.error;
      if (!access.canManage) return reply.code(403).send({ error: 'Only the system owner or Admin can start events.' });
      const revision=revisionSchema.safeParse(request.body??{});
      if(!revision.success)return reply.code(409).send({error:'Recarregue o evento antes de alterá-lo.'});
      const result = await startSystemEvent(request.supabase!, params.data.systemId, params.data.eventId,revision.data.expected_revision);
      return reply.send({ event: result.event });
    } catch (error) { if(error instanceof SystemEventError)return reply.code(error.status).send({error:error.message});return reply.code(500).send({ error: 'Unable to start system event' }); }
  });

  app.get('/api/v1/game-systems/:systemId/events', auth, async (request, reply) => {
    const params = systemParamsSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'Invalid game system ID' });
    try {
      const access = await checkEventAccess(request.supabase!, reply, params.data.systemId);
      if (access.error) return access.error;
      return reply.send({ events: await listSystemEvents(request.supabase!, params.data.systemId) });
    } catch (error) { if(error instanceof SystemEventError)return reply.code(error.status).send({error:error.message});return reply.code(500).send({ error: 'Unable to access system events' }); }
  });

  app.post('/api/v1/owner/game-systems/:systemId/events', {
    ...auth,
    schema: { ...auth.schema, summary: 'Create a system event', response: { 201: { type: 'object', additionalProperties: true }, 400: errorSchema, 403: errorSchema, 404:errorSchema,409:errorSchema,500: errorSchema } },
    config: documentedBody(),
  }, async (request, reply) => {
    const params = systemParamsSchema.safeParse(request.params);
    const input = systemEventInputSchema.safeParse(request.body);
    if (!params.success) return reply.code(400).send({ error: 'Invalid game system ID' });
    if (!input.success) return reply.code(400).send({ error: 'Invalid system event' });
    try {
      const access = await checkEventAccess(request.supabase!, reply, params.data.systemId);
      if (access.error) return access.error;
      if (!access.canManage) return reply.code(403).send({ error: 'Only the system owner or Admin can manage events.' });
      return reply.code(201).send({ event: await createSystemEvent(request.supabase!, params.data.systemId, input.data) });
    } catch (error) { if(error instanceof SystemEventError)return reply.code(error.status).send({error:error.message});return reply.code(500).send({ error: 'Unable to create system event' }); }
  });

  app.put('/api/v1/owner/game-systems/:systemId/events/:eventId', {
    ...auth,
    schema: { ...auth.schema, summary: 'Update a system event', response: { 200: { type: 'object', additionalProperties: true }, 400: errorSchema, 403: errorSchema, 404: errorSchema, 409:errorSchema, 500: errorSchema } },
    config: documentedBody(),
  }, async (request, reply) => {
    const params = eventParamsSchema.safeParse(request.params);
    const input = systemEventInputSchema.safeParse(request.body);
    if (!params.success) return reply.code(400).send({ error: 'Invalid system event ID' });
    if (!input.success) return reply.code(400).send({ error: 'Invalid system event' });
    try {
      const access = await checkEventAccess(request.supabase!, reply, params.data.systemId);
      if (access.error) return access.error;
      if (!access.canManage) return reply.code(403).send({ error: 'Only the system owner or Admin can manage events.' });
      if(input.data.expected_revision===undefined)return reply.code(409).send({error:'Recarregue o evento antes de alterá-lo.'});
      const event = await updateSystemEvent(request.supabase!, params.data.systemId, params.data.eventId, input.data);
      return event ? reply.send({ event }) : reply.code(404).send({ error: 'System event not found' });
    } catch (error) { if(error instanceof SystemEventError)return reply.code(error.status).send({error:error.message});return reply.code(500).send({ error: 'Unable to update system event' }); }
  });

  app.delete('/api/v1/owner/game-systems/:systemId/events/:eventId', auth, async (request, reply) => {
    const params = eventParamsSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'Invalid system event ID' });
    try {
      const access = await checkEventAccess(request.supabase!, reply, params.data.systemId);
      if (access.error) return access.error;
      if (!access.canManage) return reply.code(403).send({ error: 'Only the system owner or Admin can manage events.' });
      const revision=revisionSchema.safeParse(request.body??{});
      if(!revision.success)return reply.code(409).send({error:'Recarregue o evento antes de alterá-lo.'});
      const deleted = await deleteSystemEvent(request.supabase!, params.data.systemId, params.data.eventId,revision.data.expected_revision);
      return deleted ? reply.code(204).send() : reply.code(404).send({ error: 'System event not found' });
    } catch (error) { if(error instanceof SystemEventError)return reply.code(error.status).send({error:error.message});return reply.code(500).send({ error: 'Unable to delete system event' }); }
  });
}
