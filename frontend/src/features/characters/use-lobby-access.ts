import { useEffect, useState } from 'react';
import { resolveManagementCapabilities } from '@rpg/contracts/http/systems';
import { getMySystemMemberships, type SystemMemberships } from '../../api';
import { watchSystemAccess } from '../shell/watch-system-access';

export function useLobbyAccess(systemId: string, ready: boolean) {
  const [access, setAccess] = useState<SystemMemberships | null>(null);

  useEffect(() => {
    if (!ready) return;
    let generation = 0;
    const stop = watchSystemAccess(async () => {
      const request = ++generation;
      const next = await getMySystemMemberships().catch(() => null);
      if (request === generation) setAccess(next);
    });
    return () => { generation++; stop(); };
  }, [systemId, ready]);

  const capabilities = access && resolveManagementCapabilities(access, systemId);
  return {
    setAccess,
    isCreator: Boolean(capabilities?.manageSettings),
    canConfigureRooms: Boolean(capabilities?.configureRooms),
    canCreateRooms: Boolean(capabilities?.createRooms),
  };
}
