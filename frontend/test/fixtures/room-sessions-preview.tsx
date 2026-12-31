import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { VoiceTableView } from '../../src/features/voice-lobby/voice-table-view';
import { VoiceLobby } from '../../src/features/voice-lobby/voice-lobby';
import { Chats } from '../../src/features/chats/chats';
import { SystemRoomsPage } from '../../src/features/chats/system-rooms-page';
import { calls, control } from './room-sessions-api';
import '../../src/features/voice-lobby/voice-lobby.css';

function Preview() {
  const [view, setView] = useState('table'), [log, setLog] = useState(''), [reset, setReset] = useState(0);
  useEffect(() => { const update = () => setLog(calls.join('\n')); window.addEventListener('fixture:read', update); return () => window.removeEventListener('fixture:read', update); }, []);
  return <>
    <header><h1>Salas · fixture sintética</h1>
      <label>Tela <select value={view} onChange={event => setView(event.target.value)}><option value="table">Mesa de voz</option><option value="lobby">Lobby de voz</option><option value="chat">Chat de texto</option><option value="rooms">Diretório de salas</option></select></label>
      <label>Resposta da API <select defaultValue="0" onChange={event => { control.failure = Number(event.target.value); }}><option value="0">Normal</option><option value="503">Falha temporária</option><option value="403">Acesso negado</option></select></label>
      <label><input type="checkbox" defaultChecked onChange={event => { control.manager = event.target.checked; }} />Gestor</label>
      <label><input type="checkbox" onChange={event => { control.closed = event.target.checked; }} />Mesa encerrada</label>
      <label><input type="checkbox" defaultChecked onChange={event => { control.authenticated = event.target.checked; }} />Autenticado</label>
      <button onClick={() => window.dispatchEvent(new Event('online'))}>Retomar conexão</button>
      <button onClick={() => window.dispatchEvent(new Event('offline'))}>Sinalizar desconexão</button>
      <button onClick={() => setReset(value => value + 1)}>Reabrir tela</button>
    </header>
    <section key={`${view}:${reset}`} id="fixture">{view === 'table' ? <VoiceTableView systemId="system" characterId="character" tableId="table" onBackToLobby={() => setView('lobby')} /> : view === 'lobby' ? <VoiceLobby canCreateRooms systemId="system" characterId="character" onOpenTable={() => setView('table')} /> : view === 'chat' ? <Chats characterId="character" /> : <SystemRoomsPage systemId="system" />}</section>
    <details><summary>Registro de leituras e mutações</summary><pre role="log">{log}</pre></details>
  </>;
}
createRoot(document.getElementById('root')!).render(<Preview />);
