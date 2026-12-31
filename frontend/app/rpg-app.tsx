'use client';

import { BifrostLoading } from '../src/features/loading/bifrost-loading';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AccountCard, type AccountMode } from '../src/features/account/account-card';
import { missingSupabaseConfig } from '../src/config';
import { safeAuthReturnPath } from '../src/auth-navigation';
import { deleteGameSystem, deleteGameSystemCover, getGameSystems } from '../src/api';
import {
  clearPendingSystemDeletion,
  consumeAuthCallback,
  getCurrentAuthUser,
  consumeSystemDeletionConfirmation,
  hasRecoverySession,
  hasSession,
  sessionRequiresMfa,
  requestPasswordReset,
  signIn,
  signOut,
  signUp,
  updatePassword,
  type PendingSystemDeletion,
} from '../src/supabase-auth';
import './account-page.css';

type Notice = { message: string; error: boolean } | null;

function loginDestination() {
  const next = safeAuthReturnPath(new URLSearchParams(window.location.search).get('next'), window.location.origin);
  return sessionRequiresMfa() ? `/security?next=${encodeURIComponent(next)}` : next;
}

export function RpgApp({ children }: { children?: ReactNode }) {
  const router = useRouter();
  const authCallbackHandled = useRef(false);
  const [mode, setMode] = useState<AccountMode>('login');
  const [notice, setNotice] = useState<Notice>(null);
  const noticeRef = useRef<HTMLDivElement>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [pendingSystemDeletion, setPendingSystemDeletion] = useState<PendingSystemDeletion | null>(null);
  const [systemDeletionChecking, setSystemDeletionChecking] = useState(false);
  const [systemDeletionBusy, setSystemDeletionBusy] = useState(false);
  const [systemDeleted, setSystemDeleted] = useState(false);
  const [systemDeletionMessage, setSystemDeletionMessage] = useState<string | null>(null);

  useEffect(() => {
    const element = noticeRef.current;
    if (!element || !notice) return;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
  }, [notice]);

  useEffect(() => {
    if (authCallbackHandled.current) return;
    authCallbackHandled.current = true;
    const missing = missingSupabaseConfig();
    if (missing.length) setNotice({ message: `Configure as variáveis NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY para habilitar cadastro e login. (${missing.join(' e ')})`, error: true });

    const callback = consumeAuthCallback();
    if (hasRecoverySession()) setRecovery(true);
    else if (callback.error) setNotice({ message: `${callback.error} Para recuperar o acesso, informe seu e-mail e escolha “Esqueci minha senha”.`, error: true });
    if (sessionRequiresMfa()) {
      router.replace('/security?next=%2F');
      return;
    }
    const pendingDeletion = consumeSystemDeletionConfirmation();
    if (pendingDeletion) {
      setSystemDeletionChecking(true);
      void getCurrentAuthUser().then((user) => {
        if (user.id !== pendingDeletion.userId) {
          clearPendingSystemDeletion();
          setNotice({ message: 'Este link foi aberto em uma conta diferente da que iniciou a exclusão.', error: true });
          router.replace('/dashboard');
          return;
        }
        setPendingSystemDeletion(pendingDeletion);
      }).catch((error) => {
        clearPendingSystemDeletion();
        setNotice({ message: error instanceof Error ? error.message : 'Não foi possível confirmar a conta.', error: true });
        router.replace('/dashboard');
      }).finally(() => setSystemDeletionChecking(false));
    }
    const sessionExists = hasSession();
    setAuthenticated(sessionExists);
    if (sessionExists && !hasRecoverySession() && !pendingDeletion) router.replace(loginDestination());
  }, [router]);

  const showNotice = (message: string, error = false) => setNotice({ message, error });
  const selectMode = (nextMode: AccountMode) => {
    setMode(nextMode);
    setNotice(null);
  };

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (authBusy || recoveryBusy) return;
    setNotice(null);
    setAuthBusy(true);
    try {
      if (mode === 'signup') {
        const result = await signUp({ email: email.trim(), password, displayName: displayName.trim() });
        if (result.access_token) {
          router.push(loginDestination());
        } else {
          setPassword('');
          setMode('login');
          showNotice('Cadastro recebido. Confirme seu e-mail para poder entrar.');
        }
      } else {
        await signIn({ email: email.trim(), password });
        router.push(loginDestination());
      }
      setAuthenticated(hasSession());
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Não foi possível concluir a autenticação.', true);
    } finally {
      setAuthBusy(false);
    }
  }

  async function submitRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (recoveryBusy) return;
    setNotice(null);
    setRecoveryBusy(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setRecovery(false);
      setMode('login');
      showNotice('Senha atualizada. Entre com a nova senha.');
      setAuthenticated(hasSession());
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Não foi possível atualizar a senha.', true);
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function logout() {
    try {
      await signOut();
      showNotice('Sessão encerrada.');
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Não foi possível encerrar a sessão.', true);
    }
    setAuthenticated(hasSession());
  }

  async function resetPassword() {
    if (authBusy || recoveryBusy) return;
    if (!email.trim()) {
      showNotice('Informe seu e-mail antes de solicitar a recuperação.', true);
      return;
    }
    setRecoveryBusy(true);
    setNotice(null);
    try {
      await requestPasswordReset(email.trim());
      showNotice('Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.');
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Não foi possível solicitar a recuperação.', true);
    } finally {
      setRecoveryBusy(false);
    }
  }

  async function confirmSystemDeletion() {
    if (!pendingSystemDeletion || systemDeletionBusy || systemDeleted) return;
    setSystemDeletionBusy(true);
    setSystemDeletionMessage(null);
    let deleted = false;
    try {
      const { systems } = await getGameSystems({ includeArchived: true });
      const system = systems.find((entry) => entry.id === pendingSystemDeletion.systemId);
      if (!system) throw new Error('O sistema não foi encontrado ou você não tem permissão para excluí-lo.');
      if (system.name !== pendingSystemDeletion.systemName) {
        throw new Error('O nome do sistema mudou. Cancele a exclusão e solicite outro link com o nome atual.');
      }
      const result = await deleteGameSystem(system.id);
      if (result.status !== 'deleted') throw new Error('Exclusão não confirmada.');
      deleted = true;
      clearPendingSystemDeletion();
      if (system.cover_image_path) await deleteGameSystemCover(system.cover_image_path);
      router.replace('/dashboard');
    } catch (error) {
      if (deleted) setSystemDeleted(true);
      else setSystemDeletionMessage(error instanceof Error ? error.message : 'Não foi possível excluir o sistema.');
    } finally {
      setSystemDeletionBusy(false);
    }
  }

  const accountCard = <AccountCard
    mode={mode}
    recovery={recovery}
    authenticated={authenticated}
    email={email}
    password={password}
    displayName={displayName}
    newPassword={newPassword}
    authBusy={authBusy}
    recoveryBusy={recoveryBusy}
    onModeChange={selectMode}
    onEmailChange={setEmail}
    onPasswordChange={setPassword}
    onDisplayNameChange={setDisplayName}
    onNewPasswordChange={setNewPassword}
    onSubmitAuth={submitAuth}
    onSubmitRecovery={submitRecovery}
    onResetPassword={() => void resetPassword()}
    onLogout={() => void logout()}
  />;

  if (systemDeletionChecking) return <main className="shell"><BifrostLoading variant="screen" label="Verificando confirmação por e-mail…" /></main>;

  if (pendingSystemDeletion) return <main className="auth-landing">
    <section className="auth-form-panel">
      <div className="auth-form-wrap">
        <div className="auth-card">
          {systemDeleted ? <>
            <p role="alert">Sistema excluído. Não foi possível confirmar a remoção da capa.</p>
            <button className="text-button" type="button" onClick={() => router.replace('/dashboard')}>Voltar aos sistemas</button>
          </> : <>
          <div className="account-card-heading"><p className="eyebrow">CONFIRMAÇÃO POR E-MAIL</p><h2>Excluir sistema</h2></div>
          <p>Você confirmou seu e-mail. Confirme a exclusão permanente de <strong>{pendingSystemDeletion.systemName}</strong> e dos dados relacionados.</p>
          {systemDeletionMessage && <div className="notice error" role="alert">{systemDeletionMessage}</div>}
          <button className="system-deletion-confirm-button" type="button" disabled={systemDeletionBusy} onClick={() => void confirmSystemDeletion()}>
            {systemDeletionBusy ? <BifrostLoading variant="inline" label="Excluindo..." /> : 'Confirmar exclusão permanente'}
          </button>
          <button className="text-button" type="button" disabled={systemDeletionBusy} onClick={() => {
            clearPendingSystemDeletion();
            setPendingSystemDeletion(null);
            router.replace('/dashboard');
          }}>Cancelar exclusão</button>
          </>}
        </div>
      </div>
    </section>
  </main>;

  if (authenticated && !recovery) return <main className="shell"><BifrostLoading variant="screen" skeleton="systems" label="Carregando sistemas…" /></main>;

  return (
      <main className={`auth-landing auth-bifrost-landing ${mode === 'signup' ? 'auth-landing-signup' : ''}`}>
        {children}
        <section className="auth-form-panel" aria-label={recovery ? 'Recuperar acesso' : mode === 'signup' ? 'Criar conta' : 'Entrar'}>
          <div className="auth-form-wrap">
            {notice && <div ref={noticeRef} tabIndex={-1} className={`notice${notice.error ? ' error' : ''}`} role={notice.error ? 'alert' : 'status'}>{notice.message}</div>}
            {accountCard}
          </div>
        </section>
      </main>
  );
}
