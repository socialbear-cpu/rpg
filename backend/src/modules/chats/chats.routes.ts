import { z } from 'zod';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { authOptions as auth } from '../../http/route-options.js';
import { createSystemChat, listSystemChats, readOwnedActiveCharacter, roomOperation } from './chats.repository.js';
import { chatParamsSchema, chatSystemParamsSchema, characterIdParamsSchema, createChatInputSchema, sendMessageInputSchema, chatSchema, chatMessageSchema, chatMessagesResponseSchema, roomSettingsInputSchema, roomSettingsResponseSchema } from './chats.schema.js';

const roomIdParams = z.strictObject({ chatId: z.uuid() });
const presentation = z.strictObject({theme:z.enum(['night','forest','ember']),rules:z.string().max(1000),notice:z.string().max(500)});
const commandName = z.string().trim().toLowerCase().regex(/^\/[a-z0-9_-]{1,32}$/);
const amount = z.number().int().min(0).max(1000000).optional();
const ruleText = z.string().trim().max(80).optional();
const flag = z.union([z.literal(0),z.literal(1)]).optional();
const rules = z.strictObject({
  team:z.number().int().min(1).max(4).optional(), consent:flag, turns:flag, ranked:flag, mission:ruleText, npc:ruleText, item:ruleText, sequence:z.string().trim().max(800).optional(),
  role:z.enum(['owner','mod','user']).optional(), class:ruleText, level:amount,
  chance:z.number().int().min(0).max(100).optional(), cooldown:z.number().int().min(0).max(604800).optional(),
  sides:amount, difficulty:amount, cost:amount, coins:amount, resource:ruleText, spend:amount, restore:ruleText,
  recover:amount, xp:ruleText, failure:z.string().trim().max(500).optional(),
});
const commandInput = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('list') }),
  z.strictObject({ action: z.literal('save'), rules:rules.optional(), name: commandName, response: z.string().trim().min(1).max(1000), effect: z.enum(['message','duel']).optional(), spectators: z.boolean().optional() }),
  z.strictObject({ action: z.literal('remove'), name: commandName }),
]);

function failure(reply: FastifyReply, status: string) {
  if (status === 'match_closed') return reply.code(422).send({error:'Este duelo terminou.'});
  if (status === 'wait_turn') return reply.code(422).send({error:'Aguarde a sua vez de agir.'});
  if (status === 'command_cooldown') return reply.code(422).send({error:'Aguarde o intervalo do comando antes de repetir.'});
  if (status === 'command_unavailable') return reply.code(422).send({error:'Confira os requisitos, o saldo e os recursos do personagem.'});
  if (status === 'session_closed') return reply.code(422).send({ error: 'Aguarde o mestre retomar a sessão.' });
  if (status === 'invalid_opponent') return reply.code(422).send({ error: 'Informe o nome completo de um único personagem de outro jogador que possa escrever neste chat.' });
  const code = status === 'room_full' ? 409 : status === 'forbidden' ? 403 : status === 'invalid_input' ? 400 : 404;
  const error = status === 'room_full' ? 'Esta sala está cheia.' : status === 'forbidden' ? 'Você não tem permissão para esta ação.' : status === 'invalid_input' ? 'Configuração inválida.' : 'Sala ou personagem não encontrado.';
  return reply.code(code).send({ error });
}

export async function chatsRoutes(app: FastifyInstance) {
  app.post('/api/v1/me/characters/:characterId/auctions', auth, async (request, reply) => {
    const params=characterIdParamsSchema.safeParse(request.params);
    const input=z.discriminatedUnion('action',[
      z.strictObject({action:z.literal('read')}),
      z.strictObject({action:z.enum(['list','bid']),id:z.uuid(),price:z.number().int().min(1).max(1000000)}),
      z.strictObject({action:z.enum(['cancel','settle']),id:z.uuid()}),
    ]).safeParse(request.body);
    if (!params.success || !input.success) return failure(reply,'invalid_input');
    try {
      const {data,error}=await request.supabase!.rpc('campaign_auctions',{p_hero:params.data.characterId,p_input:input.data});
      if (error) throw error;
      if (data.status!=='ok') return failure(reply,data.status);
      const item=z.strictObject({id:z.uuid(),name:z.string()});
      return reply.send(z.object({currency:z.string(),result:z.enum(['ok','sold','void']),items:z.array(item),
        offers:z.array(item.extend({own:z.boolean(),leading:z.boolean(),amount:z.number(),has_bid:z.boolean(),deadline:z.string()})),
      }).parse(data));
    } catch { return reply.code(500).send({error:'Não foi possível acessar o leilão.'}); }
  });
  app.post('/api/v1/me/characters/:characterId/directory', auth, async (request, reply) => {
    const params=characterIdParamsSchema.safeParse(request.params);
    const card=z.strictObject({published:z.boolean(),bio:z.string().max(800),guild:z.string().max(40)});
    const gallery=z.array(z.url({protocol:/^https$/}).max(1024)).max(6);
    const input=z.discriminatedUnion('action',[
      z.strictObject({action:z.literal('read')}),card.extend({action:z.literal('save'),gallery}),
    ]).safeParse(request.body);
    if (!params.success || !input.success) return failure(reply,'invalid_input');
    try {
      const {data,error}=await request.supabase!.rpc('campaign_directory',{p_hero:params.data.characterId,p_input:input.data});
      if (error) throw error;
      if (data.status!=='ok') return failure(reply,data.status);
      return reply.send(z.object({
        profiles:z.array(card.extend({own:z.boolean(),name:z.string(),gallery,quests:z.number(),victories:z.number()})),
        history:z.array(card.extend({saved:z.string()})),
      }).parse(data));
    } catch { return reply.code(500).send({error:'Não foi possível acessar os perfis.'}); }
  });
  app.post('/api/v1/owner/game-systems/:systemId/master', auth, async (request, reply) => {
    const params = chatSystemParamsSchema.safeParse(request.params);
    const input = z.discriminatedUnion('action', [
      z.strictObject({action:z.literal('arbitrate'),chat:z.uuid(),arena:z.uuid(),decision:z.enum(['cancel','first','second'])}),
      presentation.extend({action:z.literal('presentation'),chat:z.uuid()}),
      z.strictObject({action:z.literal('read'),chat:z.uuid().nullable()}),
      z.strictObject({action:z.enum(['playing','paused','ended']),chat:z.uuid()}),
      sendMessageInputSchema.extend({action:z.literal('send'),chat:z.uuid()}),
    ]).safeParse(request.body);
    if (!params.success || !input.success) return failure(reply, 'invalid_input');
    try {
      const {data,error} = await request.supabase!.rpc('master_lobby',{p_system:params.data.systemId,p_input:input.data});
      if (error) throw error;
      if (data.status !== 'ok') return failure(reply,data.status);
      return reply.send(z.object({
        matches:z.array(z.strictObject({arena:z.uuid(),first:z.string(),second:z.string(),decision:z.enum(['active','cancel','first','second'])})).optional(),
        presentation:presentation.optional(),title:z.string(),rooms:z.array(z.strictObject({id:z.uuid(),name:z.string()})),
        chat:z.uuid().nullable(),members:z.array(z.string()),messages:z.array(chatMessageSchema),
        phase:z.enum(['idle','playing','paused','ended']),
      }).parse(data));
    } catch { return reply.code(500).send({error:'Não foi possível abrir o saguão.'}); }
  });
  app.post('/api/v1/owner/chats/:chatId/commands', auth, async (request, reply) => {
    const params = roomIdParams.safeParse(request.params);
    const input = commandInput.safeParse(request.body);
    if (!params.success || !input.success) return failure(reply, 'invalid_input');
    try {
      const { data, error } = await request.supabase!.rpc('manage_chat_commands', {
        p_chat: params.data.chatId, p_input: input.data,
      });
      if (error) throw error;
      if (data.status !== 'ok') return failure(reply, data.status);
      return reply.send({ commands: data.commands });
    } catch { return reply.code(500).send({ error: 'Não foi possível acessar os comandos.' }); }
  });
  app.post('/api/v1/owner/game-systems/:systemId/chats', auth, async (request, reply) => {
    const params = chatSystemParamsSchema.safeParse(request.params), input = createChatInputSchema.safeParse(request.body);
    if (!params.success || !input.success) return reply.code(400).send({ error: 'Sala inválida.' });
    try {
      const result = await createSystemChat(request.supabase!, request.userId!, params.data.systemId, input.data);
      return result.status === 'created' ? reply.code(201).send({ chat: result.chat }) : failure(reply, result.status);
    } catch { return reply.code(500).send({ error: 'Não foi possível criar a sala.' }); }
  });
  app.get('/api/v1/game-systems/:systemId/chats', auth, async (request, reply) => {
    const params = chatSystemParamsSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'Sistema inválido.' });
    try { return reply.send(await listSystemChats(request.supabase!, params.data.systemId)); }
    catch { return reply.code(500).send({ error: 'Não foi possível carregar as salas.' }); }
  });
  app.get('/api/v1/me/characters/:characterId/chats', auth, async (request, reply) => {
    const params = characterIdParamsSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'Personagem inválido.' });
    try {
      const character = await readOwnedActiveCharacter(request.supabase!, request.userId!, params.data.characterId);
      return character ? reply.send(await listSystemChats(request.supabase!, character.game_system_id, character.id)) : failure(reply, 'invalid_character');
    } catch { return reply.code(500).send({ error: 'Não foi possível carregar as salas.' }); }
  });
  for (const method of ['GET', 'PUT'] as const) {
    app.route({ method, url: '/api/v1/chats/:chatId/settings', ...auth, handler: async (request, reply) => {
      const params = roomIdParams.safeParse(request.params);
      const input = method === 'PUT' ? roomSettingsInputSchema.safeParse(request.body) : null;
      if (!params.success || (input && !input.success)) return reply.code(400).send({ error: 'Configuração inválida.' });
      try {
        const result = await roomOperation(request.supabase!, method === 'PUT' ? 'configure' : 'settings', params.data.chatId, null, input?.data ?? {});
        return result.status === 'ok' ? reply.send(roomSettingsResponseSchema.parse(result)) : failure(reply, result.status);
      } catch { return reply.code(500).send({ error: 'Não foi possível acessar a configuração da sala.' }); }
    } });
  }
  for (const [method, suffix, action] of [['GET', 'messages', 'messages'], ['POST', 'messages', 'send'], ['POST', 'membership', 'join'], ['DELETE', 'membership', 'leave']] as const) {
    app.route({ method, url: `/api/v1/me/characters/:characterId/chats/:chatId/${suffix}`, ...auth, handler: async (request, reply) => {
      const params = chatParamsSchema.safeParse(request.params);
      const input = action === 'send' ? sendMessageInputSchema.safeParse(request.body) : null;
      if (!params.success || (input && !input.success)) return reply.code(400).send({ error: 'Sala ou mensagem inválida.' });
      try {
        const character = await readOwnedActiveCharacter(request.supabase!, request.userId!, params.data.characterId);
        if (!character) return failure(reply, 'invalid_character');
        const result = await roomOperation(request.supabase!, action, params.data.chatId, character.id, input?.data ?? {});
        if (result.status !== 'ok') return failure(reply, result.status);
        if (action === 'messages') return reply.send(chatMessagesResponseSchema.parse({ messages: result.messages, presentation:result.presentation, participants: result.participants, commands: result.commands }));
        if (action === 'send') return reply.code(201).send({ message: chatMessageSchema.parse(result.message) });
        return reply.send(action === 'join' ? { chat: chatSchema.parse(result.chat) } : { status: 'ok' });
      } catch { return reply.code(500).send({ error: 'Não foi possível acessar a sala.' }); }
    } });
  }
}
