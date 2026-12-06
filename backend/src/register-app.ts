import { storeRoutes } from './modules/store/store.routes.js';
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
import { lobbySettingsRoutes } from './modules/lobby-settings/lobby-settings.routes.js';
import { lobbyPresenceRoutes } from './modules/lobby-presence/lobby-presence.routes.js';
import { voiceLobbyRoutes } from './modules/voice-lobby/voice-lobby.routes.js';
import { systemLobbyRoutes } from './modules/system-lobby/system-lobby.routes.js';
import { socialRoutes } from './modules/social/social.routes.js';
import { publicProfileRoutes } from './modules/social/public-profile.routes.js';
import { directMessagesRoutes } from './modules/direct-messages/direct-messages.routes.js';
import { socialGroupsRoutes } from './modules/social-groups/social-groups.routes.js';
import type { Config } from './config.js';
import { registerRequestLimits } from './plugins/request-limits.js';
import { databaseQuotaRetryAfter } from './clients/supabase.js';

export function registerApp(app: FastifyInstance, nodeEnv: Config['nodeEnv']) {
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

  app.register(healthRoutes);
  app.register(storeRoutes);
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
  app.register(tradingRoutes);
  app.register(gameSystemsRoutes);
  app.register(systemEventsRoutes);
  app.register(chatsRoutes);
  app.register(lobbySettingsRoutes);
  app.register(lobbyPresenceRoutes);
  app.register(voiceLobbyRoutes);
  app.register(systemLobbyRoutes);
}
