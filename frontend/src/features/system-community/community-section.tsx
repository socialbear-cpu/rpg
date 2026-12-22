'use client';

import { useState } from 'react';
import { handleTabListKeyDown } from '../shell/tab-navigation';
import { communityTopics, type CommunityTopic } from '../system-management/management-sections';
import { CommunityPolls } from './community-polls';
import { CommunitySuggestions } from './community-suggestions';
import { CommunityRequests } from './community-requests';
import { CommunityPosts } from './community-posts';
import '../system-management/system-administration.css';
import './community.css';

export function CommunitySection({ systemId, canManage = false, onOpenLocality, activeTopic }: {
  systemId: string;
  canManage?: boolean;
  onOpenLocality?: (id: string) => void;
  activeTopic?: CommunityTopic;
}) {
  const [localTopic, setLocalTopic] = useState<CommunityTopic>('mural');
  const requested = activeTopic ?? localTopic;
  const topic = requested === 'requests' && !canManage ? 'mural' : requested;

  return <div className="system-community">
    {activeTopic === undefined && <div role="tablist" aria-label="Ferramentas da comunidade" onKeyDown={handleTabListKeyDown}>
      {communityTopics.filter(([id]) => id !== 'requests' || canManage).map(([id, label]) => (
        <button key={id} role="tab" aria-selected={topic === id} tabIndex={topic === id ? 0 : -1} onClick={() => setLocalTopic(id)}>{label}</button>
      ))}
    </div>}
    {topic === 'polls' ? <CommunityPolls key={systemId + topic} systemId={systemId} canManage={canManage} />
      : topic === 'suggestions' ? <CommunitySuggestions key={systemId + topic} systemId={systemId} canManage={canManage} />
      : topic === 'requests' ? <CommunityRequests key={systemId + topic} systemId={systemId} canManage={canManage} />
      : <CommunityPosts key={systemId + topic} systemId={systemId} kind={topic} canManage={canManage} onOpenLocality={onOpenLocality} />}
  </div>;
}
