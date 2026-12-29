'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { safeAuthReturnPath } from '../../auth-navigation';
import { disableTotpFactor, enrollTotp, hasSession, listAuthFactors, removeUnverifiedFactor, sessionRequiresMfa, signOut, verifyTotp, type AuthFactor, type TotpEnrollment } from '../../supabase-auth';
import { BifrostLoading } from '../loading/bifrost-loading';
import { LegalLinks } from '../legal/legal-links';
import './security-page.css';

export function TotpForm({ code, busy, error, onCodeChange, onSubmit }: {
  code: string; busy: boolean; error: string | null; onCodeChange(value: string): void;
  onSubmit(event: FormEvent<HTMLFormElement>): void;
}) {
  return <form className="form" onSubmit={onSubmit} aria-busy={busy}>
    <label htmlFor="totp-code">Código do autenticador</label>
    <input id="totp-code" value={code} onChange={(event) => onCodeChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
      inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required aria-describedby="totp-help" />
    <p id="totp-help">Informe os seis dígitos que aparecem no aplicativo autenticador.</p>
    {error && <p role="alert" className="notice error">{error}</p>}
    <button type="submit" className="button primary" disabled={busy || code.length !== 6}>{busy ? 'Verificando…' : 'Verificar e continuar'}</button>
  </form>;
}

export function SecurityPage() {
  const router = useRouter();
  const [factors, setFactors] = useState<AuthFactor[]>([]);
  const [factorId, setFactorId] = useState('');
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const loadAlert = useRef<HTMLParagraphElement>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  useEffect(() => { if (loadFailed && !loading) loadAlert.current?.focus(); }, [loadFailed, loading]);
  const [error, setError] = useState<string | null>(null);
  const [next, setNext] = useState('/dashboard');
  const [manage, setManage] = useState(false);
  const [verified, setVerified] = useState(false);
  const [removalId, setRemovalId] = useState<string | null>(null);

  useEffect(() => {
    if (!hasSession()) { router.replace('/'); return; }
    const parameters = new URLSearchParams(window.location.search);
    const target = parameters.get('next');
    const returnPath = safeAuthReturnPath(target, window.location.origin);
    const managing = parameters.get('manage') === '1';
    setNext(returnPath); setManage(managing);
    if (!sessionRequiresMfa() && !managing) { router.replace(returnPath); return; }
    let active = true;
    void listAuthFactors().then((value) => {
      if (!active) return;
      setFactors(value);
      setVerified(!sessionRequiresMfa() && value.some((factor) => factor.status === 'verified'));
      if (!sessionRequiresMfa() && !managing) { router.replace(returnPath); return; }
      setFactorId(value.find((factor) => factor.factor_type === 'totp' && factor.status === 'verified')?.id ?? '');
    }).catch((cause) => {
      if (active) {
        setLoadFailed(true);
        setError(cause instanceof Error ? cause.message : 'Não foi possível carregar os autenticadores.');
      }
    })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router, attempt]);

  async function beginEnrollment() {
    setBusy(true); setError(null);
    try { const value = await enrollTotp(); setEnrollment(value); setFactorId(value.id); setCode(''); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível configurar o autenticador.'); }
    finally { setBusy(false); }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(null);
    try {
      await verifyTotp(factorId, code);
      if (sessionRequiresMfa()) throw new Error('Não foi possível confirmar o segundo fator. Entre novamente.');
      setEnrollment(null); setCode(''); setVerified(true);
      if (manage) { setFactors(await listAuthFactors()); setFactorId(''); }
      else router.replace(next);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível verificar o código.'); }
    finally { setBusy(false); }
  }
  async function discard(id: string) {
    setBusy(true); setError(null);
    try {
      await removeUnverifiedFactor(id); setFactors(await listAuthFactors());
      if (enrollment?.id === id) { setEnrollment(null); setCode(''); setFactorId(''); }
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível remover a configuração pendente.'); }
    finally { setBusy(false); }
  }
  async function removeFactor() {
    if (!removalId) return;
    setBusy(true); setError(null);
    try {
      await disableTotpFactor(removalId);
      const remaining = await listAuthFactors();
      setFactors(remaining); setRemovalId(null); setFactorId('');
      setVerified(remaining.some((factor) => factor.status === 'verified'));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Não foi possível remover o autenticador.'); }
    finally { setBusy(false); }
  }
  const totpFactors = factors.filter((factor) => factor.factor_type === 'totp' && factor.status === 'verified');
  const qr = enrollment?.totp.qr_code;
  return <main className="shell security-page"><article className="card security-card">
    <p className="eyebrow">SEGURANÇA DA CONTA</p><h1>Verificação em duas etapas</h1>
    <p>A verificação em duas etapas é opcional. Ative nas configurações para exigir um código do seu aplicativo autenticador ao entrar.</p>
    {loading ? <BifrostLoading variant="panel" skeleton="form" label="Carregando segurança…" /> : loadFailed ? <>
      <p className="notice error" role="alert" tabIndex={-1} ref={loadAlert}>{error}</p>
      <button type="button" className="button secondary" onClick={() => {
        setLoading(true);
        setLoadFailed(false);
        setError(null);
        setAttempt(value => value + 1);
      }}>Tentar novamente</button>
    </> : <>
      {verified && !enrollment && <p role="status">Segundo fator verificado nesta sessão.</p>}
      {manage && !enrollment && <p role="status">Proteção {totpFactors.length ? 'ativada' : 'desativada'}.</p>}
      {totpFactors.length > 1 && !enrollment && !verified && <label>Autenticador<select value={factorId} onChange={(event) => setFactorId(event.target.value)}>
        {totpFactors.map((factor, index) => <option key={factor.id} value={factor.id}>{factor.friendly_name || `Autenticador ${index + 1}`}</option>)}
      </select></label>}
      {enrollment && <section aria-label="Configurar autenticador"><h2>Conecte seu aplicativo</h2>
        <p>Leia o QR code com seu autenticador ou digite a chave abaixo. Guarde sua cópia em um local seguro.</p>
        {qr && <img className="security-qr" src={`data:image/svg+xml;utf-8,${encodeURIComponent(qr)}`} width={220} height={220} alt="QR code para configurar seu autenticador" />}
        <p>Chave de configuração: <code className="security-secret">{enrollment.totp.secret}</code></p>
        <button className="text-button" type="button" disabled={busy} onClick={() => void discard(enrollment.id)}>Cancelar configuração</button>
      </section>}
      {(enrollment || (factorId && !verified)) && <TotpForm code={code} busy={busy} error={error} onCodeChange={setCode} onSubmit={(event) => void submit(event)} />}
      {!enrollment && (!totpFactors.length || verified) && <button className="button primary" type="button" disabled={busy} onClick={() => void beginEnrollment()}>{totpFactors.length ? 'Adicionar autenticador de reserva' : 'Configurar autenticador'}</button>}
      {!enrollment && factors.filter((factor) => factor.status === 'unverified').map((factor) => <p key={factor.id}>Há uma configuração não concluída. <button className="text-button" type="button" disabled={busy} onClick={() => void discard(factor.id)}>Remover configuração pendente</button></p>)}
      {manage && verified && !enrollment && totpFactors.map((factor, index) => <p key={factor.id}>
        {factor.friendly_name || `Autenticador ${index + 1}`} <button className="button secondary" type="button" disabled={busy} onClick={() => setRemovalId(factor.id)}>{totpFactors.length === 1 ? 'Desativar verificação em duas etapas' : 'Remover autenticador'}</button>
      </p>)}
      {removalId && <section aria-label="Confirmar remoção do autenticador"><p>{totpFactors.length === 1 ? 'Ao confirmar, seus próximos acessos não exigirão o segundo fator.' : 'Este autenticador será removido. Os demais continuarão protegendo sua conta.'}</p>
        <button className="button secondary" type="button" disabled={busy} onClick={() => void removeFactor()}>Confirmar remoção</button>
        <button className="text-button" type="button" disabled={busy} onClick={() => setRemovalId(null)}>Cancelar</button>
      </section>}
      {error && !enrollment && !(factorId && !verified) && <p role="alert" className="notice error">{error}</p>}
      <details><summary>Perdi acesso ao autenticador</summary><p>Use seu autenticador de reserva. Se não tiver um, consulte o contato de suporte nas condições de uso para verificar sua identidade. Um link de redefinição de senha não remove o segundo fator. Nunca envie senhas, códigos ou a chave do autenticador por mensagem.</p></details>
      {!sessionRequiresMfa() && !enrollment && <button className="button secondary" type="button" onClick={() => router.replace(next)}>{manage ? 'Voltar às configurações' : 'Continuar'}</button>}
    </>}
    <button className="text-button" type="button" disabled={busy} onClick={() => void signOut().catch(() => undefined).finally(() => router.replace('/'))}>Sair desta sessão</button>
    <nav className="legal-links" aria-label="Informações legais"><LegalLinks /></nav>
  </article></main>;
}
