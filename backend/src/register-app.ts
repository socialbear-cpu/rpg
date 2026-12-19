import{systemOwnerTransferRoutes}from'./modules/system-owner-transfer/system-owner-transfer.routes.js';
import{systemAuditRoutes}from'./modules/system-audit/system-audit.routes.js';
import{systemModulesRoutes}from'./modules/system-modules/system-modules.routes.js';
import{systemSettingsRoutes}from'./modules/system-settings/system-settings.routes.js';
import{eventParticipationRoutes}from'./modules/system-events/event-participation.routes.js';
import{eventRewardsRoutes}from'./modules/system-events/event-rewards.routes.js';
import{communityPublicationsRoutes}from'./modules/system-community/community-publications.routes.js';
import{communityParticipationRoutes}from'./modules/system-community/community-participation.routes.js';
import{systemAdmissionRoutes}from'./modules/system-community/system-admission.routes.js';
import {eventsAdministrationRoutes} from './modules/system-events/events-administration.routes.js';
import {sheetExpressionJsonSchema} from '@rpg/contracts/sheet-expression-json-schema';
import {characterSheetPublishingRoutes} from './modules/character-sheets/character-sheets.routes.js';
import { systemAdministrationRoutes } from './modules/system-administration/system-administration.routes.js';
import { storeRoutes } from './modules/store/store.routes.js';
import { currencyRoutes } from './modules/store/currency.routes.js';
import { storefrontRoutes } from './modules/store/storefront.routes.js';
import { missionRoutes } from './modules/missions/mission.routes.js';
import { localityNavigationRoutes } from './modules/system-administration/locality-navigation.routes.js';
import { systemTemplatesRoutes } from './modules/system-templates/system-templates.routes.js';
import { completeResponseDocumentation } from './http/response-documentation.js';
import type { FastifyInstance } from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { healthRoutes } from './modules/health/health.routes.js';
import { profileRoutes } from './modules/profile/profile.routes.js';
import { accountRoutes } from './modules/account/account.routes.js';
import { dailyLoginRoutes } from './modules/daily-login/daily-login.routes.js';
import { systemMembershipRoutes } from './modules/system-membership/system-membership.routes.js';
import { notificationsRoutes } from './modules/notifications/notifications.routes.js';
import { experienceRoutes } from './modules/experience/experience.routes.js';
import { tradingRoutes } from './modules/trading/trading.routes.js';
import { gameSystemsRoutes } from './modules/game-systems/game-systems.routes.js';
import { systemEventsRoutes } from './modules/system-events/system-events.routes.js';
import { chatsRoutes } from './modules/chats/chats.routes.js';
import { lobbyPresenceRoutes } from './modules/lobby-presence/lobby-presence.routes.js';
import { voiceLobbyRoutes } from './modules/voice-lobby/voice-lobby.routes.js';
import { systemLobbyRoutes } from './modules/system-lobby/system-lobby.routes.js';
import { encounterRoutes } from './modules/system-lobby/encounter.routes.js';
import { entityLibraryRoutes } from './modules/entity-library/entity-library.routes.js';
import { socialRoutes } from './modules/social/social.routes.js';
import { publicProfileRoutes } from './modules/social/public-profile.routes.js';
import { directMessagesRoutes } from './modules/direct-messages/direct-messages.routes.js';
import { socialGroupsRoutes } from './modules/social-groups/social-groups.routes.js';
import type { Config } from './config.js';
import { registerRequestLimits } from './plugins/request-limits.js';
import { databaseQuotaRetryAfter,databaseModuleDisabled } from './clients/supabase.js';

export function registerApp(app: FastifyInstance, nodeEnv: Config['nodeEnv']) {
  app.addSchema(sheetExpressionJsonSchema);
  registerRequestLimits(app);
  app.addHook('onSend', async (_request, reply) => { reply.header('Cache-Control', 'private, no-store'); });
  app.decorateRequest('userId', null);
  app.decorateRequest('supabase', null);
  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('Cache-Control', 'private, no-store');
    const retry = request.supabase ? databaseQuotaRetryAfter(request.supabase) : undefined;
    if (retry) {
      reply.code(429).header('Retry-After', retry).type('application/json');
      return JSON.stringify({ error: 'Too many operations. Try again shortly.' });
    }
    if(request.supabase&&databaseModuleDisabled(request.supabase)){reply.code(403).type('application/json');return JSON.stringify({error:'Esta funcionalidade está desativada neste sistema.'});}
    return payload;
  });
  app.addHook('onResponse', async (request, reply) => {
    if (request.userId && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
      request.log.info({ event: 'security.api_mutation', userId: request.userId,
        route: request.routeOptions.url, status: reply.statusCode }, 'Application mutation completed');
    }
  });

  app.register(swagger, {
    transformObject: (document) => 'openapiObject' in document ? completeResponseDocumentation(document.openapiObject) : document.swaggerObject,
    openapi: {
      info: { title: 'RPG API', version: '0.1.0' },
      components: {
        securitySchemes: {
          bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
      },
    },
  });

  if (nodeEnv === 'development') {
    app.register(swaggerUi, { routePrefix: '/docs' });
  }

  app.register(characterSheetPublishingRoutes);
  app.register(healthRoutes);
  app.register(storeRoutes);
  app.register(currencyRoutes);
  app.register(storefrontRoutes);
  app.register(missionRoutes);
  app.register(localityNavigationRoutes);
  app.register(systemTemplatesRoutes);
  app.register(storeAdministrationRoutes);
  app.register(profileRoutes);
  app.register(accountRoutes);
  app.register(socialRoutes);
  app.register(publicProfileRoutes);
  app.register(directMessagesRoutes);
  app.register(socialGroupsRoutes);
  app.register(dailyLoginRoutes);
  app.register(systemMembershipRoutes);
  app.register(notificationsRoutes);
  app.register(experienceRoutes);
  app.register(progressionRoutes);
  app.register(tradingRoutes);
  app.register(gameSystemsRoutes);
  app.register(eventsAdministrationRoutes);
  app.register(eventParticipationRoutes);
  app.register(eventRewardsRoutes);
  app.register(communityPublicationsRoutes);
  app.register(communityParticipationRoutes);
  app.register(systemAdmissionRoutes);
  app.register(systemEventsRoutes);
  app.register(chatsRoutes);
  app.register(lobbyPresenceRoutes);
  app.register(voiceLobbyRoutes);
  app.register(systemLobbyRoutes);
  app.register(encounterRoutes);
  app.register(entityLibraryRoutes);
  app.register(systemAdministrationRoutes);
  app.register(systemSettingsRoutes);
  app.register(systemModulesRoutes);
  app.register(systemAuditRoutes);
  app.register(systemOwnerTransferRoutes);
}
import {progressionRoutes} from './modules/experience/progression.routes.js';
import {storeAdministrationRoutes} from './modules/store/store-administration.routes.js';
