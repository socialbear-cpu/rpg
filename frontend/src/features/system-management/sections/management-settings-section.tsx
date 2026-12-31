'use client';
import{SystemOwnerTransfer}from'../system-owner-transfer';
import{SystemAuditLog}from'../system-audit-log';
import{SystemModulesSettings}from'../system-modules-settings';
import {useRef,useState,type FormEvent} from 'react';
import {updateGameSystemLifecycle,type GameSystem} from '../../../api';
import {sendDeletionEmailLink} from '../../../supabase-auth';
import{SystemAccessSettings}from'../system-access-settings';
import{SystemInvitations}from'../system-invitations';
import {Modal} from '../../shell/modal';
import {SystemTemplateSettings} from '../system-template-settings';
import { managementAnchor } from '../management-sections';
export function ManagementSettingsSection({system,onSaved}:{system:GameSystem;onSaved:(system:GameSystem)=>void}) {
 const systemId=system.id;
 const latestSystem=useRef(system);latestSystem.current=system;
  const [busy, setBusy] = useState<'availability' | 'email' | null>(null);
  const [emailError, setEmailError] = useState('');
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [lifecycleMessage, setLifecycleMessage] = useState<string | null>(null);
  const [lifecycleMessageIsError, setLifecycleMessageIsError] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  const [deleteEmailLinkSent, setDeleteEmailLinkSent] = useState(false);

  async function changeSystemAvailability(confirmed = false) {
    if (busy) return;
    const action = system.is_active ? 'archive' : 'activate';
    if (action === 'archive' && !confirmed) { setLifecycleMessage(null); setArchiveConfirmOpen(true); return; }
    setBusy('availability');
    setLifecycleMessage(null);
    try {
      const result = await updateGameSystemLifecycle(systemId, action);
      onSaved({...latestSystem.current,is_active:result.is_active});
      setLifecycleMessage(result.is_active ? 'Sistema reativado e disponível para os jogadores.' : 'Sistema desativado. Os dados foram preservados.');
      setLifecycleMessageIsError(false);
      setArchiveConfirmOpen(false);
    } catch (error) {
      setLifecycleMessage(error instanceof Error ? error.message : 'Não foi possível alterar a disponibilidade do sistema.');
      setLifecycleMessageIsError(true);
    } finally {
      setBusy(null);
    }
  }

  function closeArchive() {
    setArchiveConfirmOpen(false);
    setLifecycleMessage(null);
  }

  async function requestDeletionLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (deleteConfirmation.trim() !== system.name) return;
    setBusy('email');
    setEmailError('');
    try {
      await sendDeletionEmailLink(systemId, system.name);
      setDeleteEmailLinkSent(true);
      setDeleteConfirmation('');
    } catch (error) {
      setEmailError(error instanceof Error ? error.message : 'Não foi possível enviar o link de confirmação.');
    } finally {
      setBusy(null);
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
                  {!archiveConfirmOpen && lifecycleMessage && <p className={lifecycleMessageIsError ? "system-management-lifecycle-error" : "system-management-lifecycle-success"} role={lifecycleMessageIsError ? "alert" : "status"}>{lifecycleMessage}</p>}
                </div>
                <button className="button secondary" type="button" disabled={!!busy} onClick={() => void changeSystemAvailability()}>
                  {busy === 'availability' ? 'Salvando…' : system.is_active ? 'Desativar sistema' : 'Reativar sistema'}
                </button>
              </section>
              <section id={managementAnchor('settings', 'deletion')} className="system-management-danger-zone" aria-label="Excluir sistema permanentemente">
                <div>
                  <h3>Excluir sistema e dados</h3>
                  <p>A exclusão é permanente. Para interromper o acesso sem perder dados, desative o sistema.</p>
                </div>
                {deleteEmailLinkSent
                    ? <p role="status">Link enviado. Abra o e-mail no mesmo navegador para concluir a exclusão.</p>
                    : <form onSubmit={(event) => void requestDeletionLink(event)}>
                      <label htmlFor="delete-system-confirmation">Digite <strong>{system.name}</strong> para enviar um link de confirmação por e-mail</label>
                      <input id="delete-system-confirmation" value={deleteConfirmation} onChange={(event) => { setDeleteConfirmation(event.target.value); setEmailError(''); }} autoComplete="off" required disabled={!!busy} />
                      {emailError && <p role="alert" className="system-management-lifecycle-error">{emailError}</p>}
                      <button className="system-management-delete-button" type="submit" disabled={!!busy || deleteConfirmation.trim() !== system.name}>
                        {busy === 'email' ? 'Enviando…' : 'Enviar link de confirmação'}
                      </button>
                    </form>}
              </section>
    <Modal open={archiveConfirmOpen} onClose={closeArchive} busy={!!busy} title="Desativar sistema?" actions={<>
      <button className="button secondary" type="button" data-modal-autofocus disabled={!!busy} onClick={closeArchive}>Cancelar</button>
      <button className="button danger" type="button" disabled={!!busy} onClick={() => void changeSystemAvailability(true)}>{busy ? 'Desativando…' : 'Desativar sistema'}</button>
    </>}>
      <p>Ao desativar <strong>{system.name}</strong>, ele deixará de ficar disponível para os jogadores. Os dados serão preservados e você poderá reativá-lo depois.</p>
      {lifecycleMessageIsError && lifecycleMessage && <p role="alert">{lifecycleMessage}</p>}
    </Modal>
</>;
}
