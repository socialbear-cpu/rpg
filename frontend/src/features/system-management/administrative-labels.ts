const actions = new Map<string, string>([
  ['save_location', 'Salvou uma localidade'],
  ['reorder_locations', 'Alterou a ordem das localidades'],
  ['archive_location', 'Arquivou uma localidade'],
  ['restore_location', 'Restaurou uma localidade'],
  ['delete_location', 'Excluiu uma localidade'],
  ['remove_participant', 'Removeu um participante de uma localidade'],
  ['set_member_status:active', 'Reativou um membro'],
  ['set_member_status:suspended', 'Suspendeu um membro'],
  ['set_member_status:removed', 'Removeu um membro'],
  ['set_member_role:mod', 'Concedeu o cargo de moderador'],
  ['set_member_role:user', 'Atribuiu o cargo de jogador'],
]);

export function administrativeActionLabel(action: string) {
  return actions.get(action) ?? 'Alteração administrativa';
}
