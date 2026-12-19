import type { RoomEncounterCommand, RoomEncounterState } from '@rpg/contracts/http/encounters';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { authOptions } from '../../http/route-options.js';

const path = '/api/v1/game-systems/:systemId/rooms/:roomId/encounter';
const paramsSchema = z.strictObject({ systemId: z.uuid(), roomId: z.uuid() });
const revision = z.int().min(1).max(2147483647);
const encounterRef = { encounter_id: z.uuid(), expected_revision: revision };
const character = { character_id: z.uuid(), character_name: z.string() };
const commandSchema: z.ZodType<RoomEncounterCommand> = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('start'), title: z.string().trim().min(1).max(80) }),
  z.strictObject({ action: z.enum(['pause', 'resume', 'end']), ...encounterRef }),
  z.strictObject({ action: z.enum(['add_participant', 'remove_participant']), ...encounterRef, character_id: z.uuid() }),
]);
const stateSchema: z.ZodType<RoomEncounterState> = z.object({
  can_manage: z.boolean(),
  room_open: z.boolean(),
  candidates: z.array(z.object(character)),
  encounter: z.object({
    id: z.uuid(),
    title: z.string(),
    status: z.enum(['active', 'paused', 'ended']),
    revision,
    started_at: z.iso.datetime({ offset: true }),
    ended_at: z.iso.datetime({ offset: true }).nullable(),
    participants: z.array(z.object({
      ...character,
      joined_at: z.iso.datetime({ offset: true }),
    })),
    history: z.array(z.object({
      revision,
      action: z.enum(['start', 'pause', 'resume', 'end', 'add_participant', 'remove_participant']),
      recorded_at: z.iso.datetime({ offset: true }),
      character_name: z.string().nullable(),
    })),
  }).nullable(),
});
const rpcStatus = z.object({
  status: z.enum(['ok', 'forbidden', 'not_found', 'invalid_input', 'conflict', 'participant_unavailable']),
  data: z.unknown().optional(),
});
const errors = {
  forbidden: [403, 'Você não tem permissão para acessar ou alterar este encontro.'],
  not_found: [404, 'Sala, mesa ou encontro indisponível.'],
  invalid_input: [400, 'Dados do encontro inválidos.'],
  conflict: [409, 'O estado do encontro mudou ou impede esta ação. Atualize e tente novamente.'],
  participant_unavailable: [422, 'Personagem indisponível para esta ação no encontro.'],
} as const;

export async function encounterRoutes(app: FastifyInstance) {
  for (const method of ['GET', 'POST'] as const) {
    app.route({
      method,
      url: path,
      ...authOptions,
      handler: async (request, reply) => {
        const params = paramsSchema.safeParse(request.params);
        const input = method === 'POST' ? commandSchema.safeParse(request.body) : null;
        if (!params.success || (input && !input.success)) {
          return reply.code(400).send({ error: errors.invalid_input[1] });
        }
        const { action, ...payload } = input?.data ?? { action: 'read' as const };
        try {
          const { data, error } = await request.supabase!.rpc('manage_room_encounter', {
            p_system: params.data.systemId,
            p_room: params.data.roomId,
            p_action: action,
            p_payload: payload,
          });
          if (error) throw error;
          const result = rpcStatus.parse(data);
          if (result.status !== 'ok') {
            const [code, errorMessage] = errors[result.status];
            return reply.code(code).send({ error: errorMessage });
          }
          return reply.code(action === 'start' ? 201 : 200).send(stateSchema.parse(result.data));
        } catch {
          return reply.code(500).send({ error: 'Não foi possível acessar o encontro.' });
        }
      },
    });
  }
}
