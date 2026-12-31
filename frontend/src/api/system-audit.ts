import { authenticatedRequest, queryString } from './client';
import type { SystemAudit, SystemAuditQuery } from '@rpg/contracts/http/system-audit';
export type { SystemAudit, SystemAuditQuery };

export function getSystemAudit(system: string, query: SystemAuditQuery = {}) {
  return authenticatedRequest<SystemAudit>('/api/v1/owner/game-systems/' + encodeURIComponent(system) + '/settings/audit' + queryString(query));
}
