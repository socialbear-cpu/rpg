import { useId, useState } from 'react';
import { UiIcon } from '../shell/ui-icon';
import { messageEntryKey, unreadMessageEntries, type MessageInboxEntry, type MessageReadMarkers } from './message-inbox';

const dateFormat = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });

export function MessageInboxList({ entries, markers, onSelect, selectedKey, draftKeys }: { draftKeys?: ReadonlySet<string>; selectedKey?: string; entries: MessageInboxEntry[]; markers: MessageReadMarkers; onSelect: (entry: MessageInboxEntry) => void }) {
  const [limit, setLimit] = useState(50);
  const listId = useId();
  const visible = entries.slice(0, limit);
  const unread = new Set(unreadMessageEntries(visible, markers).map(messageEntryKey));
  return <><ul id={listId} className="messages-inbox-list" aria-label="Conversas recentes">{visible.map(entry => {
    const key = messageEntryKey(entry);
    const isUnread = unread.has(key);
    const label = [entry.name, isUnread && 'Não lida', draftKeys?.has(key) && 'Rascunho', entry.source].filter(Boolean).join(', ');
    const previewId = listId + '-' + key;
    const updatedAt = Date.parse(entry.updatedAt);
    return <li key={messageEntryKey(entry)}>
    <button type="button" data-conversation={key} aria-label={label} aria-describedby={entry.preview ? previewId : undefined}
      aria-current={selectedKey === messageEntryKey(entry) || undefined} className={`messages-inbox-row${isUnread ? ' is-unread' : ''}`} onClick={() => onSelect(entry)}>
      <span className="messages-inbox-avatar" data-person={entry.type === 'direct'} aria-hidden="true">{entry.type === 'direct' ? entry.name.trim().slice(0, 2).toLocaleUpperCase('pt-BR') : <UiIcon name={entry.type === 'group' ? 'users' : 'bridge'} />}</span>
      <span className="messages-inbox-copy"><strong>{entry.name}</strong><span className="messages-inbox-source">{draftKeys?.has(messageEntryKey(entry)) ? 'Rascunho · ' : ''}{entry.source}</span>{entry.preview && <small id={previewId}>{entry.preview}</small>}</span>
      <span className="messages-inbox-meta">{Number.isFinite(updatedAt) && <time dateTime={entry.updatedAt}>{dateFormat.format(updatedAt)}</time>}{isUnread && <span className="messages-unread-label" aria-hidden="true"><span className="messages-unread-dot" aria-hidden="true" />Não lida</span>}</span>
    </button>
  </li>;
  })}</ul>
    {entries.length > limit && <button aria-controls={listId} type="button" onClick={event => {
      const list = event.currentTarget.previousElementSibling;
      setLimit(limit + 50);
      requestAnimationFrame(() => list?.querySelectorAll<HTMLButtonElement>('button')[limit]?.focus());
    }}>Mostrar mais conversas ({limit} de {entries.length})</button>}
  </>;
}
