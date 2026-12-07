'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BifrostLoading } from '../loading/bifrost-loading';

export function SystemRoomsPage({ systemId }: { systemId: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(`/dashboard/systems/${encodeURIComponent(systemId)}/manage#localities`);
  }, [router, systemId]);
  return <BifrostLoading variant="screen" label="Abrindo configurações de localidades…" />;
}
