import type { SocialGroupMember } from '../../api/messages';
import type { SocialProfile } from '../../api/social';

interface GroupAdministrationProps {
  ownerId: string;
  userId: string;
  canManage: boolean;
  members: SocialGroupMember[];
  name: string;
  query: string;
  results: SocialProfile[];
  busy: boolean;
  onNameChange: (name: string) => void;
  onRename: () => void;
  onQueryChange: (query: string) => void;
  onMemberChange: (userId: string, add: boolean) => void;
  onTransfer: (userId: string) => void;
  onLeave: () => void;
}

export function GroupAdministration({ ownerId, userId, canManage, members, name, query, results, busy, onNameChange, onRename, onQueryChange, onMemberChange, onTransfer, onLeave }: GroupAdministrationProps) {
  return <details className="messages-group-settings"><summary>Detalhes do grupo · {members.length} participantes</summary>
    {canManage && <form onSubmit={event => { event.preventDefault(); onRename(); }}><label>Nome do grupo<input required maxLength={80} value={name} onChange={event => onNameChange(event.target.value)} /></label><button disabled={busy || !name.trim()}>Renomear grupo</button></form>}
    <ul>{members.map(member => <li key={member.user_id}><span>{member.display_name}{member.user_id === ownerId ? ' · Criador' : ''}</span>
      {canManage && member.user_id !== userId && <><button type="button" disabled={busy} onClick={() => onMemberChange(member.user_id, false)}>Remover {member.display_name}</button><button type="button" disabled={busy} onClick={() => onTransfer(member.user_id)}>Transferir administração para {member.display_name}</button></>}
    </li>)}</ul>
    {canManage && <div className="messages-group-invite"><label>Adicionar jogador<input type="search" value={query} onChange={event => onQueryChange(event.target.value)} placeholder="Nome do jogador" /></label><ul>{results.map(profile => <li key={profile.user_id}><button type="button" disabled={busy || members.some(member => member.user_id === profile.user_id)} onClick={() => onMemberChange(profile.user_id, true)}>Adicionar {profile.display_name}</button></li>)}</ul></div>}
    <button type="button" disabled={busy} onClick={onLeave}>Sair do grupo</button>
    {canManage && members.length > 1 && <p>Transfira a administração antes de sair.</p>}
  </details>;
}
