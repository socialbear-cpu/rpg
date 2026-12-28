'use client';

import { useEffect, useState } from 'react';
import { jsonRequest } from '../../api/client';
import { Modal } from '../shell/modal';

import { ChatTools } from './owner-chat-tools';
import { CommandRules, type Rules } from './command-rules';

type Command = { rules?: Rules; name: string; response: string; effect: 'message' | 'duel'; spectators: boolean };

export function ChatCommands({ chatId, title, onClose }: { chatId: string; title: string; onClose: () => void }) {
  const path = '/api/v1/owner/chats/' + encodeURIComponent(chatId) + '/commands';
  const [commands, setCommands] = useState<Command[]>([]);
  const [name, setName] = useState('');
  const [response, setResponse] = useState('');
  const [effect, setEffect] = useState<Command['effect']>('message');
  const [spectators, setSpectators] = useState(false);
  const [rules,setRules] = useState<Rules>({});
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
        action, name: command, ...(action === 'save' ? { response, effect, ...(Object.keys(rules).length ? {rules} : {}), spectators: effect === 'duel' && spectators } : {}),
      });
      setCommands(result.commands);
      setNotice(action === 'save' ? 'Comando salvo.' : 'Comando removido.');
      if (command === name) { setName(''); setResponse(''); setEffect('message'); setSpectators(false); setRules({}); }
    } catch {
      setError('Não foi possível alterar o comando. Confira o acesso e tente novamente.');
    } finally { setBusy(false); }
  }

  return <Modal open busy={busy} title={'Comandos de ' + title} onClose={onClose}>
    <form className="admin-panel" onSubmit={event => { event.preventDefault(); void change('save', name); }}>
      <p>Quem pode escrever neste chat pode usar os comandos. Use <code>{'{alvo}'}</code> para inserir o texto depois do comando.</p>
      <small>ID deste chat · <code>{chatId}</code></small>
      <fieldset disabled={busy}>
        <label>Comando<input required pattern="/[a-z0-9_\-]{1,32}" title="Use / seguido de letras minúsculas, números, hífen ou sublinhado" maxLength={33} placeholder="/x1" value={name} onChange={event => setName(event.target.value.toLowerCase())} /></label>
        <label>Ação do comando
          <select value={effect} onChange={event => setEffect(event.target.value === 'duel' ? 'duel' : 'message')}>
            <option value="message">Enviar mensagem</option>
            <option value="duel">Criar arena</option>
          </select>
        </label>
        {effect === 'duel' && <>
          <label>Jogadores por equipe<select value={rules.team ?? 1} onChange={e=>setRules({...rules,team:Number(e.target.value)})}>
            {[1,2,3,4].map(n=><option key={n} value={n}>{n}×{n}</option>)}
          </select></label>
          {Number(rules.team ?? 1)>1 ? <p>Separe os nomes com |, começando pelos aliados. Exemplo para 2×2 — /grupo @Luna Azul | @Sol | @Thor. A arena abre imediatamente com PV compartilhados, /atacar e /placar.</p> : <>
          <label><input type="checkbox" checked={!!rules.consent} onChange={e=>setRules({...rules,consent:Number(e.target.checked)})}/>Exigir aceite em até cinco minutos</label>
          {!!rules.consent && <>
            <label><input type="checkbox" checked={!!rules.turns} onChange={e=>setRules({...rules,turns:Number(e.target.checked)})}/>Alternar turnos, começando por quem desafia</label>
            <label><input type="checkbox" checked={!!rules.ranked} onChange={e=>setRules({...rules,ranked:Number(e.target.checked)})}/>Contar vitórias e derrotas no /ranking deste chat</label>
            <p>Cada duelista começa com 30 PV e 10 PM. Use /atacar, /magia (5 PM), /defender (metade do dano no próximo golpe), /placar ou /desistir. Antes do primeiro golpe, os dois podem usar /apostar com o mesmo valor de 1 a 100 pontos virtuais. A arena fecha quando alguém desiste ou perde todos os PV.</p>
          </>}
          <p>Use o nome completo de outro personagem deste chat. Só os dois personagens podem entrar e escrever. A mesma dupla reutiliza a arena ativa neste chat.</p>
          </>}
          <label><input type="checkbox" checked={spectators} onChange={event => setSpectators(event.target.checked)} />Permitir que os demais membros do sistema assistam</label>
        </>}
        <label>Mensagem no chat<textarea required maxLength={1000} placeholder="Desafio {alvo} para um duelo!" value={response} onChange={event => setResponse(event.target.value)} /></label>
        <CommandRules value={rules} onChange={setRules}/>
        <small>Exemplo de uso no chat — {name || '/x1'} Luna Azul</small>
        <button type="submit" className="button primary" disabled={!response.trim()}>{commands.some(c => c.name === name) ? 'Atualizar comando' : 'Criar comando'}</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      <p role="status">{busy ? 'Aguarde…' : notice}</p>
      {commands.map(item => <div className="admin-actions" key={item.name}>
        <button type="button" disabled={busy} onClick={() => { setName(item.name); setResponse(item.response); setEffect(item.effect); setSpectators(item.spectators); setRules(item.rules ?? {}); }}>Editar {item.name}</button>
        <button type="button" disabled={busy} onClick={() => void change('remove', item.name)}>Remover {item.name}</button>
      </div>)}
    </form>
    <ChatTools key={chatId} chatId={chatId}/>
  </Modal>;
}
