'use client';

import { useEffect, useState } from 'react';
import { jsonRequest } from '../../api/client';
import { Modal } from '../shell/modal';

type Command = { name: string; response: string; effect: 'message' | 'duel'; spectators: boolean };

export function ChatCommands({ chatId, title, onClose }: { chatId: string; title: string; onClose: () => void }) {
  const path = '/api/v1/owner/chats/' + encodeURIComponent(chatId) + '/commands';
  const [commands, setCommands] = useState<Command[]>([]);
  const [name, setName] = useState('');
  const [response, setResponse] = useState('');
  const [effect, setEffect] = useState<Command['effect']>('message');
  const [spectators, setSpectators] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    jsonRequest<{ commands: Command[] }>(path, 'POST', { action: 'list' })
      .then(result => { if (active) setCommands(result.commands); })
      .catch(() => { if (active) setError('Não foi possível carregar os comandos. Feche e tente novamente.'); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [path]);

  async function change(action: 'save' | 'remove', command: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await jsonRequest<{ commands: Command[] }>(path, 'POST', {
        action, name: command, ...(action === 'save' ? { response, effect, spectators: effect === 'duel' && spectators } : {}),
      });
      setCommands(result.commands);
      setNotice(action === 'save' ? 'Comando salvo.' : 'Comando removido.');
      if (command === name) { setName(''); setResponse(''); setEffect('message'); setSpectators(false); }
    } catch {
      setError('Não foi possível alterar o comando. Confira o acesso e tente novamente.');
    } finally { setBusy(false); }
  }

  return <Modal open busy={busy} title={'Comandos de ' + title} onClose={onClose}>
    <form className="admin-panel" onSubmit={event => { event.preventDefault(); void change('save', name); }}>
      <p>Quem pode escrever neste chat pode usar os comandos. Use <code>{'{alvo}'}</code> para inserir o texto depois do comando.</p>
      <fieldset disabled={busy}>
        <label>Comando<input required pattern="/[a-z0-9_\-]{1,32}" title="Use / seguido de letras minúsculas, números, hífen ou sublinhado" maxLength={33} placeholder="/x1" value={name} onChange={event => setName(event.target.value.toLowerCase())} /></label>
        <label>Ação do comando
          <select value={effect} onChange={event => setEffect(event.target.value === 'duel' ? 'duel' : 'message')}>
            <option value="message">Enviar mensagem</option>
            <option value="duel">Criar arena 1×1</option>
          </select>
        </label>
        {effect === 'duel' && <>
          <p>Use o nome completo de outro personagem deste chat. Só os dois personagens podem entrar e escrever. A mesma dupla reutiliza a arena ativa neste chat.</p>
          <label><input type="checkbox" checked={spectators} onChange={event => setSpectators(event.target.checked)} />Permitir que os demais membros do sistema assistam</label>
        </>}
        <label>Mensagem no chat<textarea required maxLength={1000} placeholder="Desafio {alvo} para um duelo!" value={response} onChange={event => setResponse(event.target.value)} /></label>
        <small>Exemplo de uso no chat — {name || '/x1'} Luna Azul</small>
        <button type="submit" className="button primary" disabled={!response.trim()}>{commands.some(c => c.name === name) ? 'Atualizar comando' : 'Criar comando'}</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy ? 'Aguarde…' : notice}</p>
      {commands.map(item => <div className="admin-actions" key={item.name}>
        <button type="button" disabled={busy} onClick={() => { setName(item.name); setResponse(item.response); setEffect(item.effect); setSpectators(item.spectators); }}>Editar {item.name}</button>
        <button type="button" disabled={busy} onClick={() => void change('remove', item.name)}>Remover {item.name}</button>
      </div>)}
    </form>
  </Modal>;
}
