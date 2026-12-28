import { errorSchema, authOptions, systemIdFromParams } from '../../http/route-options.js';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import {
  characterAttributesSchemaFor,
  characterSheetRecordSchema,
  createCharacterInputSchema,
  createSystemInputSchema,
  updateGameSystemInputSchema,
} from './game-systems.schema.js';
import {
  createGameSystem,
  authorizeSystemAccess,
  createSystemCharacter,
  listAccessibleGameSystems,
  listSystemTagOptions,
  listSystemCharacters,
  manageGameSystemLifecycle,
  readGameSystemCharacterSheet,
  updateGameSystem,
  readSystemManagementContext,
} from './game-systems.repository.js';
import { characterSheetDefinitionSchema, characterSheetDefinitionWriteSchema } from './game-systems.schema.js';
import { rejectSystemAccess } from './system-access.js';
import { playModeJsonSchema, systemJsonSchema, definitionJsonSchema, characterJsonSchema } from './game-systems.http-schema.js';
import { creationAnswerError } from '@rpg/contracts/sheet-creation';
import { creationRollSubmissionSchema } from '@rpg/contracts/creation-schema';

const systemAccessInputSchema = z.strictObject({ system_password: z.string().max(72).optional() });
const systemLifecycleInputSchema = z.strictObject({ action: z.enum(['archive', 'activate']) });
const systemListQuerySchema = z.strictObject({ include_archived: z.enum(['true', 'false']).optional() });

function databaseError(reply: FastifyReply) {
  return reply.code(500).send({ error: 'Unable to access game systems or characters' });
}

function gameSystemLifecycleDatabaseError(reply: FastifyReply, action: 'update' | 'delete') {
  return reply.code(500).send({
    error: action === 'delete'
      ? 'Não foi possível excluir o sistema.'
      : 'Não foi possível alterar a disponibilidade do sistema.',
  });
}

export async function gameSystemsRoutes(app: FastifyInstance) {
  app.get('/api/v1/game-systems/:systemId/management', {
    ...authOptions,
    schema: { ...authOptions.schema, summary: 'Read the selected system management context', response: {
      200: { type: 'object', required: ['system', 'access', 'capabilities'], properties: {
        system: systemJsonSchema,
        access: { type: 'object', additionalProperties: true },
        capabilities: { type: 'object', additionalProperties: { type: 'boolean' } },
      } }, 400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
    } },
  }, async (request, reply) => {
    const id = systemIdFromParams(request.params);
    if (!id) return reply.code(400).send({ error: 'Invalid system ID' });
    try {
      const result = await readSystemManagementContext(request.supabase!, id);
      if (result.status !== 'ok') return reply.code(result.status === 'forbidden' ? 403 : 404).send({ error: 'Gerenciamento indisponível para esta conta.' });
      return reply.send(result.context);
    } catch { return databaseError(reply); }
  });
  app.get('/api/v1/game-system-tags', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'List available game system tags',
      response: {
        200: { type: 'object', required: ['tags'], additionalProperties: false, properties: { tags: { type: 'array', items: { type: 'object', required: ['slug', 'label'], additionalProperties: false, properties: { slug: { type: 'string' }, label: { type: 'string' } } } } } },
        401: errorSchema, 500: errorSchema,
      },
    },
  }, async (request, reply) => {
    try {
      return reply.send(await listSystemTagOptions(request.supabase!));
    } catch {
      return databaseError(reply);
    }
  });

  app.get('/api/v1/game-systems', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'List active game systems, optionally including inactive systems the caller can manage',
      querystring: {
        type: 'object',
        properties: { include_archived: { type: 'string', enum: ['true', 'false'] } },
        additionalProperties: false,
      },
      response: {
        200: { type: 'object', required: ['systems'], additionalProperties: false, properties: { systems: { type: 'array', items: systemJsonSchema } } },
        400: errorSchema, 401: errorSchema, 500: errorSchema,
      },
    },
  }, async (request, reply) => {
    const query = systemListQuerySchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send({ error: 'Invalid system list options' });
    try {
      return reply.send(await listAccessibleGameSystems(request.supabase!, query.data.include_archived === 'true'));
    } catch (error) {
      throw error;
    }
  });

  app.patch('/api/v1/game-systems/:systemId/lifecycle', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'Deactivate or reactivate an owned game system',
      response: {
        200: { type: 'object', required: ['status', 'is_active'], additionalProperties: false, properties: { status: { type: 'string', enum: ['archived', 'activated'] }, is_active: { type: 'boolean' } } },
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
      },
    },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    const input = systemLifecycleInputSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: 'Invalid game system lifecycle action' });
    try {
      const result = await manageGameSystemLifecycle(request.supabase!, systemId, input.data.action);
      if (result.status === 'not_found') return reply.code(404).send({ error: 'Sistema de RPG não encontrado.' });
      if (result.status === 'not_owner') return reply.code(403).send({ error: 'Somente o Owner ou um Admin global pode alterar a disponibilidade.' });
      if (result.status === 'unauthorized') return reply.code(401).send({ error: 'Unauthorized' });
      if (result.status !== 'archived' && result.status !== 'activated') return gameSystemLifecycleDatabaseError(reply, 'update');
      if (result.is_active === undefined) return gameSystemLifecycleDatabaseError(reply, 'update');
      return reply.send({ status: result.status, is_active: result.is_active });
    } catch (error) {
      request.log.error(error);
      return gameSystemLifecycleDatabaseError(reply, 'update');
    }
  });

  app.delete('/api/v1/game-systems/:systemId', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'Permanently delete an owned game system and its data',
      response: {
        200: { type: 'object', required: ['status'], additionalProperties: false, properties: { status: { const: 'deleted' } } },
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
      },
    },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    try {
      const result = await manageGameSystemLifecycle(request.supabase!, systemId, 'delete');
      if (result.status === 'not_found') return reply.code(404).send({ error: 'Sistema de RPG não encontrado.' });
      if (result.status === 'not_owner') return reply.code(403).send({ error: 'Somente o Owner ou um Admin global pode excluir este sistema.' });
      if (result.status === 'email_confirmation_required') return reply.code(403).send({ error: 'Confirme seu e-mail antes de excluir um sistema.' });
      if (result.status === 'unauthorized') return reply.code(401).send({ error: 'Unauthorized' });
      if (result.status !== 'deleted') return gameSystemLifecycleDatabaseError(reply, 'delete');
      return reply.send({ status: 'deleted' });
    } catch (error) {
      request.log.error(error);
      return gameSystemLifecycleDatabaseError(reply, 'delete');
    }
  });

  app.post('/api/v1/game-systems', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'Create a game system and its character sheet',
      response: {
        201: { type: 'object', required: ['system', 'definition'], additionalProperties: false, properties: { system: systemJsonSchema, definition: definitionJsonSchema } },
        400: errorSchema, 401: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({ url, schema: {
        ...schema,
        body: {
          type: 'object', required: ['name', 'definition', 'play_mode', 'tags'], additionalProperties: false,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 80 },
            description: { type: ['string', 'null'], maxLength: 10000 },
            definition: definitionJsonSchema,
            access_mode: { type: 'string', enum: ['public', 'approval', 'invite_only', 'password'] },
            password: { type: 'string', minLength: 8, maxLength: 72, writeOnly: true },
            play_mode: playModeJsonSchema,
            tags: { type: 'array', maxItems: 5, items: { type: 'string' } },
          },
        },
      } }),
    },
  }, async (request, reply) => {
    const input = createSystemInputSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: 'Invalid game system or character sheet' });
    try {
      return reply.code(201).send(await createGameSystem(request.supabase!, input.data));
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '22023') {
        return reply.code(400).send({ error: 'Invalid game system or character sheet' });
      }
      request.log.error({
        code: error && typeof error === 'object' && 'code' in error ? error.code : undefined,
        message: error instanceof Error ? error.message : 'Unknown database error',
      }, 'Failed to create game system');
      return databaseError(reply);
    }
  });

  app.put('/api/v1/game-systems/:systemId', {
    ...authOptions,
    schema: { ...authOptions.schema, summary: 'Update an owned game system settings', response: {
      200: { type: 'object', required: ['system'], additionalProperties: false, properties: { system: systemJsonSchema } },
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409: errorSchema, 500: errorSchema,
    } },
    config: { swaggerTransform: ({ schema, url }) => ({ url, schema: { ...schema, body: {
      type: 'object', required: ['name', 'description', 'is_public', 'play_mode', 'tags', 'cover_image_path', 'cover_focus_x', 'cover_focus_y'], additionalProperties: false,
      properties: {
        name: { type: 'string', minLength: 1, maxLength: 80 },
        description: { type: ['string', 'null'], maxLength: 10000 },
        is_public: { type: 'boolean' },
        password: { type: 'string', minLength: 8, maxLength: 72 },
        play_mode: playModeJsonSchema,
        tags: { type: 'array', maxItems: 5, items: { type: 'string' } },
        cover_image_path: { type: ['string', 'null'] },
        cover_focus_x: { type: 'integer', minimum: 0, maximum: 100 },
        cover_focus_y: { type: 'integer', minimum: 0, maximum: 100 },
      },
    } } }) },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    const input = updateGameSystemInputSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: 'Invalid game system details' });
    try {
      const result = await updateGameSystem(request.supabase!, systemId, input.data);
      if (result.status === 'not_found') return reply.code(404).send({ error: 'Game system not found' });
      if (result.status === 'not_owner') return reply.code(403).send({ error: 'Only the system owner can update its details' });
      if (result.status === 'password_required') return reply.code(400).send({ error: 'A password is required to make this system private' });
      if (result.status === 'password_too_short') return reply.code(400).send({ error: 'The password must contain at least eight characters' });
      if (result.status === 'password_too_long') return reply.code(400).send({ error: 'The password cannot exceed 72 characters' });
      if (result.status === 'conflict') return reply.code(409).send({error:'Atualize o modo de acesso na seção Configurações.'});
      if (result.status === 'invalid_details') return reply.code(400).send({ error: 'Invalid system tags, modality, or image settings' });
      if (!result.system) return databaseError(reply);
      return reply.send({ system: result.system });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '42501') return reply.code(403).send({ error: 'Only the system owner can update its details' });
      return databaseError(reply);
    }
  });

  app.post('/api/v1/game-systems/:systemId/access', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'Join or verify access to a game system',
      response: {
        200: { type: 'object', required: ['status'], additionalProperties: false, properties: { status: { const: 'authorized' } } },
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 429: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({ url, schema: {
        ...schema,
        body: { type: 'object', additionalProperties: false, properties: { system_password: { type: 'string', maxLength: 72 } } },
      } }),
    },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    const input = systemAccessInputSchema.safeParse(request.body ?? {});
    if (!input.success) return reply.code(400).send({ error: 'Invalid system password' });
    try {
      const status = await authorizeSystemAccess(request.supabase!, systemId, input.data.system_password);
      const accessError = rejectSystemAccess(reply, status);
      if (accessError) return accessError;
      return reply.send({ status: 'authorized' });
    } catch {
      return databaseError(reply);
    }
  });

  app.get('/api/v1/game-systems/:systemId/character-sheet', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'Read the character sheet definition for an active game system',
      response: {
        200: { type: 'object', required: ['game_system_id', 'definition'], additionalProperties: false, properties: { game_system_id: { type: 'string', format: 'uuid' }, publication_id: { type: 'string', format: 'uuid' }, definition: definitionJsonSchema } },
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 429: errorSchema, 500: errorSchema,
      },
    },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    try {
      const accessStatus = await authorizeSystemAccess(request.supabase!, systemId);
      const accessError = rejectSystemAccess(reply, accessStatus);
      if (accessError) return accessError;
      const query=z.strictObject({character_id:z.uuid().optional()}).safeParse(request.query);
      if(!query.success)return reply.code(400).send({error:'Invalid character ID'});
      if(query.data.character_id){const {data,error}=await request.supabase!.rpc('get_character_sheet_version',{p_system:systemId,p_character:query.data.character_id});if(error){if(error.code==='42501')return reply.code(403).send({error:'Forbidden'});if(error.code==='P0002')return reply.code(404).send({error:'Character not found'});throw error;}const result=z.strictObject({game_system_id:z.uuid(),definition:characterSheetDefinitionSchema}).parse(data);return reply.send(result);}
      const sheet = await readGameSystemCharacterSheet(request.supabase!, systemId);
      if (!sheet) return reply.code(404).send({ error: 'Game system character sheet not found' });
      return reply.send(sheet);
    } catch {
      return databaseError(reply);
    }
  });

  app.put('/api/v1/game-systems/:systemId/character-sheet', {
    ...authOptions,
    schema: { ...authOptions.schema, summary: 'Update the character sheet definition for an owned game system', response: {
      200: { type: 'object', required: ['definition'], additionalProperties: false, properties: { definition: definitionJsonSchema } },
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 409:errorSchema, 500: errorSchema,
    } },
    config: { swaggerTransform: ({ schema, url }) => ({ url, schema: { ...schema, body: { type: 'object', required: ['definition'], additionalProperties: false, properties: { definition: definitionJsonSchema } } } }) },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    const body = z.strictObject({ definition: characterSheetDefinitionWriteSchema }).safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'Invalid character sheet definition' });
    try {
      const databaseDefinition = body.data.definition;
      const { data, error } = await request.supabase!.rpc('update_game_system_character_sheet', { p_system_id: systemId, p_definition: databaseDefinition });
      if (error) {
        if (error.code === '42501') return reply.code(403).send({ error: 'Only the system owner can update its character sheet' });
        if (error.code === 'P0002') return reply.code(404).send({ error: 'Game system character sheet not found' });
        if (error.code === '40001') return reply.code(409).send({error:'Use o editor de rascunho e publicação com revisão.'});
        if (error.code === '22023') return reply.code(400).send({ error: 'Invalid character sheet definition' });
        return databaseError(reply);
      }
      const result = z.strictObject({ game_system_id: z.uuid(), definition: characterSheetDefinitionSchema }).safeParse(data);
      if (!result.success) return databaseError(reply);
      return reply.send({ definition: body.data.definition });
    } catch { return databaseError(reply); }
  });

  app.get('/api/v1/game-systems/:systemId/characters', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'List your active characters in an active game system',
      response: {
        200: { type: 'object', required: ['characters'], additionalProperties: false, properties: { characters: { type: 'array', items: characterJsonSchema } } },
        400: errorSchema, 401: errorSchema, 404: errorSchema, 500: errorSchema,
      },
    },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    try {
      const accessStatus = await authorizeSystemAccess(request.supabase!, systemId);
      const accessError = rejectSystemAccess(reply, accessStatus);
      if (accessError) return accessError;
      return reply.send(await listSystemCharacters(request.supabase!, systemId));
    } catch {
      return databaseError(reply);
    }
  });

  app.get('/api/v1/game-systems/:systemId/characters/:characterId/sheet', {
    ...authOptions,
    schema: { ...authOptions.schema, response: {
      200: { type: 'object', required: ['game_system_id', 'definition', 'character', 'can_manage'], additionalProperties: false,
        properties: { game_system_id: { type: 'string', format: 'uuid' }, definition: definitionJsonSchema,
          character: characterJsonSchema, can_manage: { type: 'boolean' } } },
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
    } },
  }, async (request, reply) => {
    const params = z.strictObject({ systemId: z.uuid(), characterId: z.uuid() }).safeParse(request.params);
    if (!params.success) return reply.code(400).send({ error: 'Invalid character ID' });
    try {
      const { data, error } = await request.supabase!.rpc('get_character_sheet_record', {
        p_system: params.data.systemId, p_character: params.data.characterId,
      });
      if (error?.code === '42501') return reply.code(403).send({ error: 'Forbidden' });
      if (error?.code === 'P0002') return reply.code(404).send({ error: 'Character not found' });
      if (error) throw error;
      return reply.send(characterSheetRecordSchema.parse(data));
    } catch {
      return databaseError(reply);
    }
  });

  app.post('/api/v1/game-systems/:systemId/characters', {
    ...authOptions,
    schema: {
      ...authOptions.schema,
      summary: 'Create your character from the selected system sheet',
      response: {
        201: { type: 'object', required: ['character'], additionalProperties: false, properties: { character: characterJsonSchema } },
        202: { type: 'object', required: ['request_id', 'status'], additionalProperties: false,
          properties: { request_id: { type: 'string', format: 'uuid' }, status: { const: 'pending' } } },
        409: errorSchema,
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 429: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({ url, schema: {
        ...schema,
        body: {
          type: 'object', required: ['character_name', 'attributes'], additionalProperties: false,
          properties: { character_name: { type: 'string', minLength: 1, maxLength: 80 }, attributes: { type: 'object', additionalProperties: true }, system_password: { type: 'string', maxLength: 72 }, creation_template: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, creation_rolls: z.toJSONSchema(creationRollSubmissionSchema, { target: 'draft-7' }) },
        },
      } }),
    },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    const input = createCharacterInputSchema.safeParse(request.body);
    if (!input.success) return reply.code(400).send({ error: 'Invalid character' });

    try {
      const accessStatus = await authorizeSystemAccess(request.supabase!, systemId, input.data.system_password);
      const accessError = rejectSystemAccess(reply, accessStatus);
      if (accessError) return accessError;
      if (input.data.creation_rolls) {
        const result = await createSystemCharacter(request.supabase!, systemId, input.data);
        return 'request_id' in result ? reply.code(202).send(result) : reply.code(201).send(result);
      }
      const sheet = await readGameSystemCharacterSheet(request.supabase!, systemId);
      if (!sheet) return reply.code(404).send({ error: 'Game system character sheet not found' });
      if (sheet.definition.creation?.rolls?.length) return reply.code(409).send({ error: 'Abra a criação e confira as rolagens dos atributos.' });
      if (sheet.definition.steps.some(({ components }) => components.some((field) => field.access
        && !['creation', 'player'].includes(field.access.write) && Object.hasOwn(input.data.attributes, field.key)))) {
        return reply.code(403).send({ error: 'Field cannot be set during creation' });
      }
      const template = sheet.definition.creation?.templates?.find(({ key }) => key === input.data.creation_template);
      if (input.data.creation_template && !template) return reply.code(400).send({ error: 'Modelo de criação indisponível.' });
      const attributes = characterAttributesSchemaFor(sheet.definition).safeParse({ ...template?.values, ...input.data.attributes });
      if (!attributes.success) return reply.code(400).send({ error: 'Invalid character attributes' });
      const creationError = creationAnswerError(sheet.definition.creation, attributes.data);
      if (creationError) return reply.code(400).send({ error: creationError });
      const submitted = Object.fromEntries(Object.entries(attributes.data).filter(([key]) => Object.hasOwn(input.data.attributes, key)));
      for (const key of Object.keys(template?.values ?? {})) {
        if (input.data.attributes[key] === null) submitted[key] = null;
      }
      const result = await createSystemCharacter(request.supabase!, systemId, {
        ...input.data,
        attributes: submitted,
      });
      return 'request_id' in result ? reply.code(202).send(result) : reply.code(201).send(result);
    } catch (error) {
      const sqlCode = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
      if (sqlCode === '42501') return reply.code(403).send({ error: 'Forbidden' });
      if (sqlCode === 'P0002') return reply.code(404).send({ error: 'Game system character sheet not found' });
      if (sqlCode === 'P1390') return reply.code(409).send({ error: 'A ficha publicada ou as rolagens mudaram.' });
      if (sqlCode === '22023' || sqlCode === '22003') return reply.code(400).send({ error: 'Invalid character attributes' });
      request.log.error(error);
      return databaseError(reply);
    }
  });
}
