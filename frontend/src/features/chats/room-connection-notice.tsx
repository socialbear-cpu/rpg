import type { RoomConnection } from './room-reconnect';

export function RoomConnectionNotice({ connection }: { connection: RoomConnection }) {
  return <p className="voice-muted" role="status" aria-live="polite">{{
    connecting: 'Atualizando dados da sala…', connected: 'Dados da sala atualizados.',
    reconnecting: 'Não foi possível atualizar. Tentando reconectar…', offline: 'Sem conexão. Aguardando o retorno da rede.',
  }[connection]}</p>;
}
