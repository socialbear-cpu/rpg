import type { VoiceTable } from '../../api';

export function getVoiceTableControls(table: VoiceTable, connected: boolean) {
  return {
    canManage: connected && table.chat.can_manage,
    canWrite: connected && table.phase !== 'closed' && table.chat.permissions.view && table.chat.permissions.write && table.chat.is_member,
  };
}

export function getVoiceTableWriteNotice(table: VoiceTable, connected: boolean) {
  if (!connected) return 'Aguarde a reconexão para enviar mensagens.';
  if (table.phase === 'closed') return 'Esta sessão foi encerrada.';
  return !table.chat.is_member ? 'Você está consultando a mesa sem ocupar uma vaga.' : 'Você não tem permissão para escrever nesta mesa.';
}
