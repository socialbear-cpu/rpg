export const locationKinds = { locality: 'Chat', arena: 'Arena', voice: 'Mesa' } as const;
const actions = new Map<string, string>([
  ['save_moderation', 'Alterou permissões dos moderadores'],
  ['save_location', 'Salvou um chat'],
  ['reorder_locations', 'Alterou a ordem dos chats'],
  ['archive_location', 'Arquivou um chat'],
  ['restore_location', 'Restaurou um chat'],
  ['delete_location', 'Excluiu um chat'],
  ['remove_participant', 'Removeu um participante de um chat'],
  ['set_member_status:active', 'Reativou um membro'],
  ['set_member_status:suspended', 'Suspendeu um membro'],
  ['set_member_status:removed', 'Removeu um membro'],
  ['set_member_role:mod', 'Concedeu o cargo de moderador'],
  ['set_member_role:user', 'Atribuiu o cargo de jogador'],
]);

export function administrativeActionLabel(action: string) {
  return actions.get(action) ?? 'Alteração administrativa';
}
