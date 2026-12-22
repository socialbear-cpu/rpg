'use client';
import{SystemOwnerTransfer}from'../system-owner-transfer';
import{SystemAuditLog}from'../system-audit-log';
import{SystemModulesSettings}from'../system-modules-settings';
import {useRef,useState,type FormEvent} from 'react';
import {updateGameSystemLifecycle,type GameSystem} from '../../../api';
import {sendDeletionEmailLink} from '../../../supabase-auth';
import{SystemAccessSettings}from'../system-access-settings';
import{SystemInvitations}from'../system-invitations';
import {BifrostLoading} from '../../loading/bifrost-loading';
import {Modal} from '../../shell/modal';
import {SystemTemplateSettings} from '../system-template-settings';
import { managementAnchor } from '../management-sections';
export function ManagementSettingsSection({system,onSaved}:{system:GameSystem;onSaved:(system:GameSystem)=>void}) {
 const systemId=system.id;
 const latestSystem=useRef(system);latestSystem.current=system;
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [lifecycleMessage, setLifecycleMessage] = useState<string | null>(null);
  const [lifecycleMessageIsError, setLifecycleMessageIsError] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteEmailLinkSent, setDeleteEmailLinkSent] = useState(false);

  async function changeSystemAvailability(confirmed = false) {
    if (lifecycleBusy) return;
    const action = system.is_active ? 'archive' : 'activate';
    if (action === 'archive' && !confirmed) { setLifecycleMessage(null); setArchiveConfirmOpen(true); return; }
    setLifecycleBusy(true);
    setLifecycleMessage(null);
    try {
      const result = await updateGameSystemLifecycle(systemId, action);
      onSaved({...latestSystem.current,is_active:result.is_active});
      setLifecycleMessage(result.is_active ? 'Sistema reativado; ele voltou a ficar disponível para os jogadores.' : 'Sistema desativado. Os dados foram preservados.');
      setLifecycleMessageIsError(false);
      setArchiveConfirmOpen(false);
    } catch (error) {
      setLifecycleMessage(error instanceof Error ? error.message : 'Não foi possível alterar a disponibilidade do sistema.');
      setLifecycleMessageIsError(true);
    } finally {
      setLifecycleBusy(false);
    }
  }

  async function permanentlyDeleteSystem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lifecycleBusy) return;
    if (deleteConfirmation.trim() !== system.name) return;
    setLifecycleBusy(true);
    setLifecycleMessage(null);
    try {
      await sendDeletionEmailLink(systemId, system.name);
      setDeleteEmailLinkSent(true);
      setLifecycleMessage('Enviamos um link de confirmação para o e-mail da sua conta. Abra-o no mesmo navegador para concluir a exclusão.');
      setLifecycleMessageIsError(false);
    } catch (error) {
      setLifecycleMessage(error instanceof Error ? error.message : 'Não foi possível enviar o link de confirmação.');
      setLifecycleMessageIsError(true);
    } finally {
      setLifecycleBusy(false);
    }
  }


return <>
    <div id={managementAnchor('settings', 'access')}><SystemAccessSettings key={systemId} systemId={systemId} onSaved={settings=>onSaved({...latestSystem.current,access_mode:settings.access_mode,access_revision:settings.revision,is_public:settings.access_mode==='public'})}/></div>
    <div id={managementAnchor('settings', 'invites')}><SystemInvitations key={systemId+'invites'} systemId={systemId}/></div>
    <div id={managementAnchor('settings', 'modules')}><SystemModulesSettings key={systemId+'modules'} systemId={systemId} onSaved={settings=>onSaved({...latestSystem.current,modules:settings.modules,modules_revision:settings.revision})}/></div>
    <div id={managementAnchor('settings', 'templates')}><SystemTemplateSettings key={systemId} systemId={systemId}/></div>
    <div id={managementAnchor('settings', 'audit')}><SystemAuditLog key={systemId+'audit'} systemId={systemId}/></div>
    <div id={managementAnchor('settings', 'transfer')}><SystemOwnerTransfer key={systemId+'owner'} systemId={systemId}/></div>
    <section id={managementAnchor('settings', 'availability')} className="system-management-lifecycle" aria-label="Disponibilidade do sistema">
                <div>
                  <h3>{system.is_active ? 'Sistema ativo' : 'Sistema desativado'}</h3>
                </div>
                {<button className="button secondary" type="button" disabled={lifecycleBusy} onClick={() => void changeSystemAvailability()}>
                  {lifecycleBusy ? <BifrostLoading variant="inline" label="Salvando..." /> : system.is_active ? 'Desativar sistema' : 'Reativar sistema'}
                </button>}
              </section>
              <section id={managementAnchor('settings', 'deletion')} className="system-management-danger-zone" aria-label="Excluir sistema permanentemente">
                <div>
                  <h3>Excluir sistema e dados</h3>
                </div>
                {deleteEmailLinkSent
                    ? <p role="status">O link foi enviado. Conclua a confirmação pelo e-mail para excluir o sistema.</p>
                    : <form onSubmit={(event) => void permanentlyDeleteSystem(event)}>
                      <label htmlFor="delete-system-confirmation">Digite <strong>{system.name}</strong> para enviar um link de confirmação por e-mail</label>
                      <input id="delete-system-confirmation" value={deleteConfirmation} onChange={(event) => setDeleteConfirmation(event.target.value)} autoComplete="off" required disabled={lifecycleBusy} />
                      <button className="system-management-delete-button" type="submit" disabled={lifecycleBusy || deleteConfirmation.trim() !== system.name}>
                        {lifecycleBusy ? <BifrostLoading variant="inline" label="Enviando..." /> : 'Enviar link de confirmação'}
                      </button>
                    </form>}
              </section>
              {lifecycleMessage && <p className={lifecycleMessageIsError ? 'system-management-lifecycle-error' : 'system-management-lifecycle-success'} role={lifecycleMessageIsError ? 'alert' : 'status'}>{lifecycleMessage}</p>}
    <Modal open={archiveConfirmOpen} onClose={() => setArchiveConfirmOpen(false)} busy={lifecycleBusy} title="Desativar sistema?" actions={<>
      <button className="button secondary" type="button" data-modal-autofocus disabled={lifecycleBusy} onClick={() => setArchiveConfirmOpen(false)}>Cancelar</button>
      <button className="button danger" type="button" disabled={lifecycleBusy} onClick={() => void changeSystemAvailability(true)}>{lifecycleBusy ? 'Desativando…' : 'Desativar sistema'}</button>
    </>}>
      <p>Ao desativar <strong>{system.name}</strong>, ele deixará de ficar disponível para os jogadores. Os dados serão preservados e você poderá reativá-lo depois.</p>
      {lifecycleMessageIsError && lifecycleMessage && <p role="alert">{lifecycleMessage}</p>}
    </Modal>
</>;
}
