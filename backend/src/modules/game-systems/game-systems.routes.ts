import { errorSchema, authOptions, systemIdFromParams } from '../../http/route-options.js';
import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import {
  characterAttributesSchemaFor,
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
} from './game-systems.repository.js';
import { characterSheetDefinitionSchema } from './game-systems.schema.js';
import { rejectSystemAccess } from './system-access.js';

const systemAccessInputSchema = z.strictObject({ system_password: z.string().max(72).optional() });
const systemLifecycleInputSchema = z.strictObject({ action: z.enum(['archive', 'activate']) });
const systemListQuerySchema = z.strictObject({ include_archived: z.enum(['true', 'false']).optional() });
const playModeJsonSchema = { type: 'array', minItems: 1, maxItems: 2, uniqueItems: true, items: { type: 'string', enum: ['text', 'voice'] } } as const;
const systemJsonSchema = {
  type: 'object', required: ['id', 'slug', 'name', 'description', 'is_public', 'cover_image_path', 'cover_focus_x', 'cover_focus_y', 'tags', 'play_mode'], additionalProperties: false,
  properties: {
    id: { type: 'string', format: 'uuid' }, slug: { type: 'string' }, name: { type: 'string' },
    description: { type: ['string', 'null'] },
    is_active: { type: 'boolean' },
    is_public: { type: 'boolean' },
    cover_image_path: { type: ['string', 'null'] },
    cover_focus_x: { type: 'integer', minimum: 0, maximum: 100 },
    cover_focus_y: { type: 'integer', minimum: 0, maximum: 100 },
    tags: { type: 'array', items: { type: 'object', required: ['slug', 'label'], additionalProperties: false, properties: { slug: { type: 'string' }, label: { type: 'string' } } } },
    play_mode: playModeJsonSchema,
  },
} as const;
const conditionJsonSchema = {
  type: 'object', required: ['logic', 'rules'], additionalProperties: false,
  properties: {
    logic: { type: 'string', enum: ['all', 'any'] },
    rules: { type: 'array', minItems: 1, maxItems: 20, items: {
      type: 'object', required: ['component_key', 'operator'], additionalProperties: false,
      properties: {
        component_key: { type: 'string' },
        operator: { type: 'string', enum: ['equals', 'not_equals', 'contains', 'not_contains', 'is_filled', 'is_empty'] },
        value: { type: 'string' },
      },
    } },
  },
} as const;
const fieldJsonSchema = {
  type: 'object', required: ['key', 'label', 'type', 'required', 'position', 'show_on_card'], additionalProperties: false,
  properties: {
    key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, label: { type: 'string', minLength: 1, maxLength: 80 },
    type: { type: 'string', enum: ['short_text', 'long_text', 'number', 'single_select'] },
    required: { type: 'boolean' }, position: { type: 'integer', minimum: 0, maximum: 49 },
    show_on_card: { type: 'boolean' }, options: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'string', minLength: 1, maxLength: 80 } },
  },
} as const;
const optionJsonSchema = {
  type: 'object', required: ['label'], additionalProperties: false,
  properties: {
    label: { type: 'string', minLength: 1, maxLength: 80 }, value: { type: 'string', minLength: 1, maxLength: 80 },
    condition: conditionJsonSchema,
    image_url: { type: 'string', maxLength: 2048 }, description: { type: 'string', maxLength: 500 },
    x: { type: 'number', minimum: 0, maximum: 100 }, y: { type: 'number', minimum: 0, maximum: 100 },
    width: { type: 'number', minimum: 1, maximum: 100 }, height: { type: 'number', minimum: 1, maximum: 100 },
    rotation: { type: 'number', minimum: -360, maximum: 360 },
  },
} as const;
const componentJsonSchema = {
  type: 'object', required: ['key', 'label', 'required', 'position', 'width', 'show_on_card', 'type'], additionalProperties: false,
  properties: {
    key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, label: { type: 'string', minLength: 1, maxLength: 80 },
    required: { type: 'boolean' }, position: { type: 'integer', minimum: 0, maximum: 49 }, width: { type: 'string', enum: ['full', 'half', 'third'] },
    show_on_card: { type: 'boolean' }, type: { type: 'string', enum: ['short_text', 'long_text', 'number', 'single_select', 'visual_composition'] },
    presentation: { type: 'string', enum: ['select', 'cards', 'canvas'] }, selection_mode: { type: 'string', enum: ['single', 'multiple'] }, composition_key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' }, condition: conditionJsonSchema,
    options: { type: 'array', minItems: 1, maxItems: 50, items: optionJsonSchema },
  },
} as const;
const visualElementJsonSchema = {
  type: 'object', required: ['key', 'type', 'x', 'y', 'width', 'height', 'rotation'], additionalProperties: false,
  properties: {
    key: { type: 'string', pattern: '^[a-z][a-z0-9_]{0,39}$' },
    type: { type: 'string', enum: ['text', 'image'] },
    x: { type: 'number', minimum: 0, maximum: 100 }, y: { type: 'number', minimum: 0, maximum: 100 },
    width: { type: 'number', minimum: 1, maximum: 100 }, height: { type: 'number', minimum: 1, maximum: 100 },
    rotation: { type: 'number', minimum: -360, maximum: 360 },
    text: { type: 'string', minLength: 1, maxLength: 500 },
    image_url: { type: 'string', maxLength: 2048 }, description: { type: 'string', maxLength: 500 },
  },
} as const;
const definitionJsonSchema = {
  type: 'object', required: ['version', 'steps'], additionalProperties: false,
  properties: { version: { const: 1 }, layout_mode: { type: 'string', enum: ['single_page', 'step_by_step'] }, steps: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'object', required: ['key', 'label', 'position', 'components'], additionalProperties: false, properties: { key: { type: 'string' }, label: { type: 'string' }, position: { type: 'integer' }, components: { type: 'array', maxItems: 50, items: componentJsonSchema }, elements: { type: 'array', maxItems: 50, items: visualElementJsonSchema } } } } },
} as const;
const characterJsonSchema = {
  type: 'object', required: ['id', 'game_system_id', 'character_name', 'attributes', 'status'], additionalProperties: false,
  properties: {
    id: { type: 'string', format: 'uuid' }, game_system_id: { type: 'string', format: 'uuid' },
    character_name: { type: 'string' }, attributes: { type: 'object', additionalProperties: true }, status: { const: 'active' },
  },
} as const;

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
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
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
        200: { type: 'object', required: ['game_system_id', 'definition'], additionalProperties: false, properties: { game_system_id: { type: 'string', format: 'uuid' }, definition: definitionJsonSchema } },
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
      400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 500: errorSchema,
    } },
    config: { swaggerTransform: ({ schema, url }) => ({ url, schema: { ...schema, body: { type: 'object', required: ['definition'], additionalProperties: false, properties: { definition: definitionJsonSchema } } } }) },
  }, async (request, reply) => {
    const systemId = systemIdFromParams(request.params);
    if (!systemId) return reply.code(400).send({ error: 'Invalid game system ID' });
    const body = z.strictObject({ definition: characterSheetDefinitionSchema }).safeParse(request.body);
    if (!body.success) return reply.code(400).send({ error: 'Invalid character sheet definition' });
    try {
      const databaseDefinition = { version: body.data.definition.version, steps: body.data.definition.steps };
      const { data, error } = await request.supabase!.rpc('update_game_system_character_sheet', { p_system_id: systemId, p_definition: databaseDefinition });
      if (error) {
        if (error.code === '42501') return reply.code(403).send({ error: 'Only the system owner can update its character sheet' });
        if (error.code === 'P0002') return reply.code(404).send({ error: 'Game system character sheet not found' });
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
      return reply.send(await listSystemCharacters(request.supabase!, request.userId!, systemId));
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
        400: errorSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema, 429: errorSchema, 500: errorSchema,
      },
    },
    config: {
      swaggerTransform: ({ schema, url }) => ({ url, schema: {
        ...schema,
        body: {
          type: 'object', required: ['character_name', 'attributes'], additionalProperties: false,
          properties: { character_name: { type: 'string', minLength: 1, maxLength: 80 }, attributes: { type: 'object', additionalProperties: true }, system_password: { type: 'string', maxLength: 72 } },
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
      const sheet = await readGameSystemCharacterSheet(request.supabase!, systemId);
      if (!sheet) return reply.code(404).send({ error: 'Game system character sheet not found' });
      const attributes = characterAttributesSchemaFor(sheet.definition).safeParse(input.data.attributes);
      if (!attributes.success) return reply.code(400).send({ error: 'Invalid character attributes' });
      const result = await createSystemCharacter(request.supabase!, request.userId!, systemId, {
        ...input.data,
        attributes: attributes.data,
      });
      return reply.code(201).send(result);
    } catch (error) {
      request.log.error(error);
      return databaseError(reply);
    }
  });
}
