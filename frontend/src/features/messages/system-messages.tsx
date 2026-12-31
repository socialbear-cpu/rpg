'use client';

import { useEffect, useState } from 'react';
import { getSystemCharacters, type ChatMessage, type SystemCharacter } from '../../api';
import { Chats } from '../chats/chats';
import { BifrostLoading } from '../loading/bifrost-loading';

export function SystemMessagesConversation({ systemId, chatId, initialCharacterId, onCharacterChange, onMessagesRead, onMessageSent, active = true, reloadToken = 0 }: { systemId: string; chatId: string; initialCharacterId?: string; onCharacterChange?: (id: string) => void; onMessagesRead?: (at: string) => void; onMessageSent?: (message: ChatMessage) => void; active?: boolean; reloadToken?: number }) {
  const [characters, setCharacters] = useState<SystemCharacter[]>([]), [characterId, setCharacterId] = useState(initialCharacterId ?? '');
  const [loading, setLoading] = useState(true), [error, setError] = useState(''), [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    getSystemCharacters(systemId).then(value => {
      if (active) setCharacters(value.characters.filter(character => character.status === 'active' && character.game_system_id === systemId));
    }).catch(reason => { if (active) setError(reason instanceof Error ? reason.message : 'Não foi possível carregar os personagens.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [systemId, reload]);

  return <section className="messages-system-conversation" aria-label="Conversa da sala">
    {loading ? <BifrostLoading variant="panel" label="Carregando personagens…" /> : error ? <p role="alert">{error}<button type="button" onClick={() => setReload(value => value + 1)}>Tentar novamente</button></p> : <>
      {characters.length === 0 ? <p>Crie um personagem neste sistema para acessar as salas de RPG.</p> : <label htmlFor="messages-character">Conversar como
        <select id="messages-character" value={characterId} onChange={event => { setCharacterId(event.target.value); onCharacterChange?.(event.target.value); }}>
          <option value="" disabled>Selecione seu personagem</option>
          {characters.map(character => <option key={character.id} value={character.id}>{character.character_name}</option>)}
        </select>
      </label>}
      {characters.some(character => character.id === characterId) && <Chats characterId={characterId} preferredChatId={chatId} view="compact" onMessagesRead={onMessagesRead} onMessageSent={onMessageSent} readingActive={active} reloadToken={reloadToken} />}
    </>}
  </section>;
}
