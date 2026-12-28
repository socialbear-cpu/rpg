import type { FastifyInstance, FastifyReply } from 'fastify';
import { httpSchemas } from '@rpg/contracts/http-schemas';
import { eventRewardPlanSchema } from '@rpg/contracts/event-rewards';
import { z } from 'zod';
import { authOptions, errorSchema, systemParamsSchema } from '../../http/route-options.js';

const player = systemParamsSchema.extend({ characterId: z.uuid() });
const playerMission = player.extend({ missionId: z.uuid() });
const ownerMission = systemParamsSchema.extend({ missionId: z.uuid() });
const revision = z.number().int().min(1).max(999999999);
const objective = z.strictObject({
  title: z.string().trim().min(1).max(120), source: z.enum(['action', 'rule_event', 'attendance']),
  key: z.string().min(1).max(40), required: z.number().int().min(1).max(999), targeted: z.boolean(),
});
const save = z.strictObject({
  id: z.uuid().nullable(), expected_revision: z.number().int().min(0).max(999999999),
  title: z.string().trim().min(1).max(80), description: z.string().trim().max(2000),
  kind: z.enum(['main', 'side', 'daily', 'weekly', 'recurring', 'narrative']),
  participation: z.enum(['individual', 'collective']), visibility: z.enum(['members', 'assigned']),
  active: z.boolean(), deadline: z.iso.datetime({ offset: true }).nullable(),
  image_url: z.string().regex(/^https:\/\/\S+$/).max(2048).nullable(),
  location_id: z.uuid().nullable(), npc_id: z.uuid().nullable(),
  require_locality: z.boolean().optional(), session_id: z.uuid().nullable().optional(),
  minimum_level: z.number().int().min(1).max(2147483647).nullable(), dependencies: z.array(z.uuid()).max(20), objectives: z.array(objective).min(1).max(20),
});
const transition = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('assign'), character_id: z.uuid() }),
  z.strictObject({ action: z.enum(['complete', 'fail', 'cancel']), run_id: z.uuid(), expected_revision: revision }),
]);

const reward = z.strictObject({
  completion_mode: z.enum(['approval', 'automatic']), expected_revision: revision,
  plan: eventRewardPlanSchema.safeExtend({ ability_key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/).nullable() }),
});

const failures = {
  invalid_input: [400, 'Confira a configuração da missão.'],
  forbidden: [403, 'Você não tem acesso a esta ação.'],
  not_found: [404, 'Missão, personagem ou referência indisponível neste sistema.'],
  unavailable: [409, 'A missão não permite esta ação no estado atual.'],
  conflict: [409, 'A missão mudou. Atualize a lista antes de prosseguir.'],
  prerequisite: [409, 'Confira o nível e as missões exigidas para aceitar.'],
  reward_blocked: [409, 'A recompensa não pôde ser entregue. Confira os participantes, os itens e as fontes de recompensa.'],
} as const;

function sendResult(reply: FastifyReply, data: unknown, error: unknown) {
  const result = z.object({ status: z.string() }).safeParse(data);
  if (!error && result.success) {
    if (result.data.status === 'ok') return reply.send(data);
    if (Object.hasOwn(failures, result.data.status)) {
      const [code, message] = failures[result.data.status as keyof typeof failures];
      return reply.code(code).send({ error: message });
    }
  }
  return reply.code(500).send({ error: 'Não foi possível acessar as missões do sistema.' });
}

function options(response: object) {
  return { ...authOptions, schema: { ...authOptions.schema, response: {
    200: response, 400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 500: errorSchema,
  } } };
}

const invalid = { status: 'invalid_input' };

export async function missionRoutes(app: FastifyInstance) {
  const ownerPath = '/api/v1/owner/game-systems/:systemId/missions';
  const playerPath = '/api/v1/game-systems/:systemId/characters/:characterId/missions';
  for (const [path, schema] of [[ownerPath, systemParamsSchema], [playerPath, player]] as const) {
    app.get(path, options(httpSchemas.MissionPage), async (request, reply) => {
      const p = schema.safeParse(request.params);
      if (!p.success) return sendResult(reply, invalid, null);
      const { data, error } = await request.supabase!.rpc('read_system_missions', {
        p_system: p.data.systemId, p_character: 'characterId' in p.data ? p.data.characterId : null,
      });
      return sendResult(reply, data, error);
    });
  }
  app.put(ownerPath, options(httpSchemas.MissionSaveResult), async (request, reply) => {
    const p = systemParamsSchema.safeParse(request.params);
    const input = save.safeParse(request.body);
    if (!p.success || !input.success) return sendResult(reply, invalid, null);
    const { data, error } = await request.supabase!.rpc('save_system_mission', { p_system: p.data.systemId, p_input: input.data });
    return sendResult(reply, data, error);
  });
  app.put(ownerPath + '/:missionId/rewards', options(httpSchemas.MissionSaveResult), async (request, reply) => {
    const p = ownerMission.safeParse(request.params);
    const input = reward.safeParse(request.body);
    if (!p.success || !input.success) return sendResult(reply, invalid, null);
    const { data, error } = await request.supabase!.rpc('configure_mission_rewards', {
      p_system: p.data.systemId, p_mission: p.data.missionId, p_input: input.data,
    });
    return sendResult(reply, data, error);
  });
  app.post(playerPath + '/:missionId/accept', options(httpSchemas.MissionTransition), async (request, reply) => {
    const p = playerMission.safeParse(request.params);
    if (!p.success || !z.strictObject({}).safeParse(request.body ?? {}).success) return sendResult(reply, invalid, null);
    const { data, error } = await request.supabase!.rpc('transition_system_mission', {
      p_system: p.data.systemId, p_action: 'accept', p_mission: p.data.missionId, p_character: p.data.characterId,
    });
    return sendResult(reply, data, error);
  });
  app.post(ownerPath + '/:missionId/transitions', options(httpSchemas.MissionTransition), async (request, reply) => {
    const p = ownerMission.safeParse(request.params);
    const input = transition.safeParse(request.body);
    if (!p.success || !input.success) return sendResult(reply, invalid, null);
    const body = input.data;
    const { data, error } = await request.supabase!.rpc('transition_system_mission', {
      p_system: p.data.systemId, p_action: body.action, p_mission: p.data.missionId,
      ...(body.action === 'assign' ? { p_character: body.character_id } : { p_run: body.run_id, p_revision: body.expected_revision }),
    });
    return sendResult(reply, data, error);
  });
}
