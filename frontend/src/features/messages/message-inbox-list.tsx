import { UiIcon } from '../shell/ui-icon';
import { messageEntryKey, unreadMessageEntries, type MessageInboxEntry, type MessageReadMarkers } from './message-inbox';

export function MessageInboxList({ entries, markers, onSelect }: { entries: MessageInboxEntry[]; markers: MessageReadMarkers; onSelect: (entry: MessageInboxEntry) => void }) {
  const unread = new Set(unreadMessageEntries(entries, markers).map(messageEntryKey));
  return <ul className="messages-inbox-list" aria-label="Conversas recentes">{entries.map(entry => <li key={messageEntryKey(entry)}>
    <button type="button" className="messages-inbox-row" onClick={() => onSelect(entry)}>
      <span className="messages-inbox-avatar" data-person={entry.type === 'direct'} aria-hidden="true">{entry.type === 'direct' ? entry.name.trim().slice(0, 2).toLocaleUpperCase('pt-BR') : <UiIcon name={entry.type === 'group' ? 'users' : 'bridge'} />}</span>
      <span className="messages-inbox-copy"><strong>{entry.name}</strong><span className="messages-inbox-source">{entry.source}</span>{entry.preview && <small>{entry.preview}</small>}</span>
      <span className="messages-inbox-meta">{entry.updatedAt && <time dateTime={entry.updatedAt}>{new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(new Date(entry.updatedAt))}</time>}{unread.has(messageEntryKey(entry)) && <span className="messages-unread-dot" role="img" aria-label="Não lida" />}</span>
    </button>
  </li>)}</ul>;
}
