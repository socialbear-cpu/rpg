import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { messageSummaries, messageContentSchema, directMessagesSchema, directConversationsSchema } from '@rpg/contracts/messages';
import { documentContract } from '../../http/contract-documentation.js';
import { authenticate } from '../../plugins/authenticate.js';

export async function directMessagesRoutes(app: FastifyInstance) {
  const options = { preHandler: authenticate, schema: { security: [{ bearerAuth: [] }] } };
  for (const origin of ['group', 'system'] as const) {
    const schema = messageSummaries[origin];
    app.get('/api/v1/me/message-summaries/' + origin, {
      ...options, config: documentContract('List ' + origin + ' conversation summaries', schema),
    }, async (request, reply) => {
      const { data, error } = await request.supabase!.rpc('message_inbox_summaries', { p_origin: origin });
      if (data?.status === 'forbidden') return reply.code(403).send({ error: 'Acesso indisponível.' });
      const result = schema.safeParse(data);
      if (error || data?.status !== 'ok' || !result.success) {
        return reply.code(500).send({ error: 'Não foi possível carregar os resumos.' });
      }
      return reply.send(result.data);
    });
  }
  app.get('/api/v1/direct-messages', { ...options, config: documentContract('List direct conversations', directConversationsSchema) }, async (request, reply) => {
    const { data, error } = await request.supabase!.rpc('list_direct_conversations');
    if (error || !Array.isArray(data?.conversations)) return reply.code(500).send({ error: 'Não foi possível carregar as conversas.' });
    return reply.send({ conversations: data.conversations });
  });
  app.get('/api/v1/direct-messages/:otherUserId', { ...options, config: documentContract('Read direct messages', directMessagesSchema) }, async (request, reply) => {
    const id = z.uuid().safeParse((request.params as { otherUserId?: string }).otherUserId);
    if (!id.success) return reply.code(400).send({ error: 'Jogador inválido.' });
    const { data, error } = await request.supabase!.rpc('get_direct_messages', { p_other_user_id: id.data });
    if (error) return reply.code(500).send({ error: 'Não foi possível carregar as mensagens.' });
    return reply.send({ messages: [...(data?.messages ?? [])].reverse() });
  });
  app.post('/api/v1/direct-messages/:recipientUserId', { ...options, config: documentContract('Send direct message', z.object({status:z.literal('sent'),id:z.uuid()}), 201, messageContentSchema) }, async (request, reply) => {
    const id = z.uuid().safeParse((request.params as { recipientUserId?: string }).recipientUserId);
    const body = messageContentSchema.safeParse(request.body);
    if (!id.success || !body.success) return reply.code(400).send({ error: 'Mensagem inválida.' });
    const { data, error } = await request.supabase!.rpc('send_direct_message', { p_recipient_user_id: id.data, p_content: body.data.content });
    if (error) return reply.code(500).send({ error: 'Não foi possível enviar a mensagem.' });
    if (data?.status === 'self_message') return reply.code(400).send({ error: 'Não é possível enviar mensagem para si mesmo.' });
    if (data?.status === 'not_found') return reply.code(404).send({ error: 'Jogador não encontrado.' });
    if (data?.status !== 'sent') return reply.code(400).send({ error: 'Mensagem inválida.' });
    return reply.code(201).send({ status: 'sent', id: data.id });
  });
}
