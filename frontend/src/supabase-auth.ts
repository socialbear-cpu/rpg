'use client';

import { readAuthCallback, type AuthCallbackState } from './auth-state';
import { config } from './config';
import { clearInMemoryEditorDrafts } from './editor-draft-storage';

type RpgSessionRuntime = typeof globalThis & {
  __rpgAccessToken?: string | null; __rpgExpiresAt?: number; __rpgRecovery?: boolean;
  __rpgMfaEnrolled?: boolean;
  __rpgAccountConfirmation?: string; __rpgDeletionConfirmation?: string;
};
const sessionRuntime = globalThis as RpgSessionRuntime;
const pendingDeletionStorageKey = 'rpg.pending-system-deletion';
const pendingAccountActionStorageKey = 'rpg.pending-account-action';
let generation = 0;
// Keep the previous subject through token expiry, only to detect an account change on refresh.
let renewalOwner: string | undefined;
let sessionQueue: Promise<unknown> = Promise.resolve();
let restoring: Promise<string | null> | null = null;
let loggingOut: Promise<void> | null = null;
let pendingCallbackSession: AuthResponse | null = null;
let sessionChannel: BroadcastChannel | null = null;
const sessionSignalKey = 'bifrost:session-change';
let lastSignal: string | undefined;

class SessionRequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function sessionRequest(body: Record<string, unknown>, accessToken?: string | null): Promise<AuthResponse & { recovery?: boolean }> {
  const run = async () => {
    const response = await fetch('/api/auth/session', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new SessionRequestError(response.status, 'Não foi possível restaurar sua sessão. Tente novamente.');
    return data as AuthResponse & { recovery?: boolean };
  };
  // Serialize cookie writes, including logout, across this document and supported browser tabs.
  const task = sessionQueue.catch(() => undefined).then(async () => {
    if (typeof navigator !== 'undefined' && navigator.locks) return await navigator.locks.request('bifrost.auth.session', run);
    return await run();
  });
  sessionQueue = task;
  return task;
}

function announceSessionChange() {
  // Only a notification id crosses tabs, never tokens, drafts or account data.
  lastSignal = crypto.randomUUID();
  try { localStorage.setItem(sessionSignalKey, lastSignal); } catch { /* Storage may be disabled. */ }
  sessionChannel?.postMessage({ type: 'changed', id: lastSignal });
  notifyCurrentTab();
}

function notifyCurrentTab() {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') window.dispatchEvent(new Event('bifrost:session'));
}

function endExpiredSession() {
  const wasSignedIn = !!renewalOwner;
  pendingCallbackSession = null;
  clearSession(false);
  if (wasSignedIn) notifyCurrentTab();
}

function invalidateSessionRequests() {
  generation++;
  restoring = null;
  pendingCallbackSession = null;
}

export function revalidateRestoredSession() {
  invalidateSessionRequests();
  // Preserve renewalOwner until the cookie is checked against the previous account.
  sessionRuntime.__rpgAccessToken = null;
}

export function subscribeSessionChanges(listener: () => void) {
  function changed(id?: string) {
    if (id && id === lastSignal) return;
    lastSignal = id;
    invalidateSessionRequests();
    clearSession(false);
    listener();
  }
  function storage(event: StorageEvent) {
    if (event.key === sessionSignalKey && event.newValue) changed(event.newValue);
  }
  window.addEventListener('bifrost:session', listener);
  window.addEventListener('storage', storage);
  if (typeof BroadcastChannel !== 'undefined') {
    sessionChannel = new BroadcastChannel('bifrost.auth');
    sessionChannel.onmessage = event => {
      if (event.data === 'changed') changed();
      else if (event.data?.type === 'changed') changed(event.data.id);
    };
  }
  return () => {
    window.removeEventListener('bifrost:session', listener);
    window.removeEventListener('storage', storage);
    sessionChannel?.close();
    sessionChannel = null;
  };
}

async function persistSession(data: AuthResponse, expectedGeneration: number) {
  if (expectedGeneration !== generation) throw new Error('Esta tentativa de autenticação foi encerrada.');
  if (!data.refresh_token) { setSession(data); return; }
  const saved = await sessionRequest({ action: 'establish', refresh_token: data.refresh_token, recovery: sessionRuntime.__rpgRecovery === true });
  if (expectedGeneration !== generation) throw new Error('Esta tentativa de autenticação foi encerrada.');
  if (!saved.access_token) throw new Error('A autenticação não retornou uma sessão válida.');
  setSession(saved);
}

export async function getValidAccessToken(): Promise<string | null> {
  if (loggingOut) { await loggingOut.catch(() => {}); return null; }
  if (restoring) return restoring;
  const token = currentAccessToken();
  if (token && !pendingCallbackSession && (!sessionRuntime.__rpgExpiresAt || sessionRuntime.__rpgExpiresAt > Date.now() + 30_000)) return token;
  const expectedGeneration = generation;
  const pending = pendingCallbackSession;
  const task = (async () => {
    try {
      if (pending) {
        await persistSession(pending, expectedGeneration);
        if (pendingCallbackSession === pending) pendingCallbackSession = null;
      } else {
        const data = await sessionRequest({ action: 'refresh' });
        if (expectedGeneration !== generation) return null;
        if (!data.access_token) throw new Error('A autenticação não retornou uma sessão válida.');
        const previousOwner = renewalOwner;
        setSession(data);
        if (previousOwner && previousOwner !== renewalOwner) {
          // A pending save must never run with another account's credentials.
          endExpiredSession();
          return null;
        }
        sessionRuntime.__rpgRecovery = data.recovery === true;
      }
      return expectedGeneration === generation ? currentAccessToken() : null;
    } catch (error) {
      if (error instanceof SessionRequestError && error.status === 401) {
        if (expectedGeneration === generation) endExpiredSession();
        return null;
      }
      throw error;
    }
  })();
  restoring = task;
  try { return await task; }
  finally { if (restoring === task) restoring = null; }
}

function authRedirectUrl() {
  return config.appUrl || window.location.origin;
}

export interface PendingSystemDeletion {
  systemId: string;
  systemName: string;
  userId: string;
}

export type PendingAccountAction =
  | { kind: 'profile-update'; userId: string; patch: { display_name?: string; avatar_url?: string | null; banner_url?: string | null; bio?: string | null; status?: string | null; interests?: string[]; phone?: string | null } }
  | { kind: 'password-change' | 'deactivate' | 'reactivate' | 'delete'; userId: string }
  | { kind: 'request-transfer'; userId: string; systemId: string; targetUserId: string }
  | { kind: 'cancel-transfer'; userId: string; transferId: string }
  | { kind: 'accept-transfer'; userId: string; transferId: string };
export type PendingAccountActionInput = PendingAccountAction extends infer Action
  ? Action extends { userId: string } ? Omit<Action, 'userId'> : never
  : never;

type AuthResponse = {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  expires_at?: number;
  id?: string;
  email?: string | null;
  user?: AuthUser;
};
type AuthUser = { id: string; email?: string | null; factors?: AuthFactor[] };
export type AuthFactor = { id: string; factor_type: string; status: string; friendly_name?: string };
export type TotpEnrollment = { id: string; totp: { qr_code: string; secret: string; uri: string } };

function responseUser(response: AuthResponse): AuthUser | null {
  const user = response.user ?? response;
  return typeof user.id === 'string' ? user as AuthUser : null;
}

async function authRequest(path: string, body?: unknown, token?: string | null, method = 'POST'): Promise<AuthResponse> {
  const authUrl = `${config.supabaseUrl.replace(/\/$/, '')}/auth/v1`;
  const response = await fetch(`${authUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      apikey: config.supabasePublishableKey,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = data as Record<string, unknown>;
    throw new Error(String(error.msg || error.message || error.error_description || error.error || `Supabase Auth respondeu ${response.status}`));
  }
  return data as AuthResponse;
}

export async function sendDeletionEmailLink(systemId: string, systemName: string) {
  const accessToken = await getValidAccessToken();
  if (!accessToken) throw new Error('Sua sessão expirou. Entre novamente antes de excluir o sistema.');
  const user = responseUser(await authRequest('/user', undefined, accessToken, 'GET'));
  if (!user?.id || !user.email) throw new Error('Sua conta não tem um e-mail disponível para confirmação.');
  const pending: PendingSystemDeletion = { systemId, systemName, userId: user.id };
  localStorage.setItem(pendingDeletionStorageKey, JSON.stringify(pending));
  try {
    const redirectTo = encodeURIComponent(authRedirectUrl());
    await authRequest(`/otp?redirect_to=${redirectTo}`, { email: user.email, create_user: false });
  } catch (error) {
    clearPendingSystemDeletion();
    throw error;
  }
}

export function readPendingSystemDeletion(): PendingSystemDeletion | null {
  try {
    const pending = localStorage.getItem(pendingDeletionStorageKey);
    if (!pending) return null;
    const value = JSON.parse(pending) as Partial<PendingSystemDeletion>;
    if (typeof value.systemId !== 'string' || typeof value.systemName !== 'string' || typeof value.userId !== 'string') return null;
    return { systemId: value.systemId, systemName: value.systemName, userId: value.userId };
  } catch {
    return null;
  }
}

export function clearPendingSystemDeletion() {
  try { localStorage.removeItem(pendingDeletionStorageKey); } catch { /* Storage blocked. */ }
}

export async function sendAccountConfirmationEmail(
  action: PendingAccountActionInput,
) {
  const user = await getCurrentAuthUser();
  if (!user.email) throw new Error('Sua conta não tem um e-mail disponível para confirmação.');
  const pending = { ...action, userId: user.id } as PendingAccountAction;
  localStorage.setItem(pendingAccountActionStorageKey, JSON.stringify(pending));
  try {
    const redirectTo = encodeURIComponent(`${authRedirectUrl().replace(/\/$/, '')}/account-settings`);
    await authRequest(`/otp?redirect_to=${redirectTo}`, { email: user.email, create_user: false });
  } catch (error) {
    clearPendingAccountAction();
    throw error;
  }
}

export function readPendingAccountAction(): PendingAccountAction | null {
  try {
    const raw = localStorage.getItem(pendingAccountActionStorageKey);
    if (!raw) return null;
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (typeof value.userId !== 'string') return null;
    if (value.kind === 'profile-update' && typeof value.patch === 'object' && value.patch !== null) {
      const patch = value.patch as Record<string, unknown>;
      const keys = Object.keys(patch);
      if (keys.length === 0 || keys.some((key) => !['display_name', 'avatar_url', 'banner_url', 'bio', 'status', 'interests', 'phone'].includes(key))) return null;
      if (('display_name' in patch && typeof patch.display_name !== 'string')
        || ('avatar_url' in patch && patch.avatar_url !== null && typeof patch.avatar_url !== 'string')
        || ('banner_url' in patch && patch.banner_url !== null && typeof patch.banner_url !== 'string')
        || ('bio' in patch && patch.bio !== null && typeof patch.bio !== 'string')
        || ('status' in patch && patch.status !== null && typeof patch.status !== 'string')
        || ('interests' in patch && (!Array.isArray(patch.interests) || patch.interests.some((interest) => typeof interest !== 'string')))
        || ('phone' in patch && patch.phone !== null && typeof patch.phone !== 'string')) return null;
      return {
        kind: value.kind,
        userId: value.userId,
        patch: {
          ...('display_name' in patch ? { display_name: patch.display_name as string } : {}),
          ...('avatar_url' in patch ? { avatar_url: patch.avatar_url as string | null } : {}),
          ...('banner_url' in patch ? { banner_url: patch.banner_url as string | null } : {}),
          ...('bio' in patch ? { bio: patch.bio as string | null } : {}),
          ...('status' in patch ? { status: patch.status as string | null } : {}),
          ...('interests' in patch ? { interests: patch.interests as string[] } : {}),
          ...('phone' in patch ? { phone: patch.phone as string | null } : {}),
        },
      };
    }
    if (['password-change', 'deactivate', 'reactivate', 'delete'].includes(String(value.kind))) {
      return { kind: value.kind as 'password-change' | 'deactivate' | 'reactivate' | 'delete', userId: value.userId };
    }
    if (value.kind === 'request-transfer' && typeof value.systemId === 'string' && typeof value.targetUserId === 'string') {
      return { kind: value.kind, userId: value.userId, systemId: value.systemId, targetUserId: value.targetUserId };
    }
    if (value.kind === 'accept-transfer' && typeof value.transferId === 'string') {
      return { kind: value.kind, userId: value.userId, transferId: value.transferId };
    }
    if (value.kind === 'cancel-transfer' && typeof value.transferId === 'string') {
      return { kind: value.kind, userId: value.userId, transferId: value.transferId };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearPendingAccountAction() {
  try { localStorage.removeItem(pendingAccountActionStorageKey); } catch { /* Storage blocked. */ }
}

export async function getCurrentAuthUser() {
  const accessToken = await getValidAccessToken();
  if (!accessToken) throw new Error('Sua sessão expirou. Entre novamente.');
  const expectedGeneration = generation;
  const result = responseUser(await authRequest('/user', undefined, accessToken, 'GET'));
  if (expectedGeneration !== generation) throw new Error('Esta tentativa de autenticação foi encerrada.');
  if (!result?.id) throw new Error('Não foi possível verificar sua conta.');
  sessionRuntime.__rpgMfaEnrolled = (result.factors ?? []).some((factor) => factor.status === 'verified');
  return result;
}

export async function signUp({ email, password, displayName }: { email: string; password: string; displayName: string }) {
  if (loggingOut) await loggingOut.catch(() => {});
  const expectedGeneration = ++generation;
  pendingCallbackSession = null;
  const redirectTo = encodeURIComponent(authRedirectUrl());
  const data = await authRequest(`/signup?redirect_to=${redirectTo}`, { email, password, data: { display_name: displayName } });
  if (expectedGeneration !== generation) throw new Error('Esta tentativa de autenticação foi encerrada.');
  delete sessionRuntime.__rpgRecovery;
  clearConfirmationMarkers();
  await persistSession(data, expectedGeneration);
  if (data.access_token) announceSessionChange();
  return data;
}

export async function signIn({ email, password }: { email: string; password: string }) {
  if (loggingOut) await loggingOut.catch(() => {});
  const expectedGeneration = ++generation;
  pendingCallbackSession = null;
  const data = await authRequest('/token?grant_type=password', { email, password });
  if (expectedGeneration !== generation) throw new Error('Esta tentativa de autenticação foi encerrada.');
  delete sessionRuntime.__rpgRecovery;
  clearConfirmationMarkers();
  await persistSession(data, expectedGeneration);
  announceSessionChange();
  return data;
}

export async function signOut() {
  if (loggingOut) return loggingOut;
  const token = currentAccessToken();
  generation++;
  pendingCallbackSession = null;
  clearSession();
  loggingOut = sessionRequest({ action: 'logout' }, token).then(() => {}).finally(() => {
    clearSession(); loggingOut = null; announceSessionChange();
  });
  return loggingOut;
}

export async function requestPasswordReset(email: string) {
  const redirectTo = encodeURIComponent(authRedirectUrl());
  return authRequest(`/recover?redirect_to=${redirectTo}`, { email });
}

export async function updatePassword(password: string) {
  const token = await getValidAccessToken();
  if (!token) throw new Error('A sessão de recuperação expirou. Solicite um novo link.');
  await authRequest('/user', { password }, token, 'PUT');
  await signOut();
}

export function consumeAuthCallback(): AuthCallbackState {
  const callback = readAuthCallback(window.location.hash);
  const callbackSession = callback.recovery ?? callback.signup ?? callback.emailSignIn;
  if (callbackSession) { generation++; pendingCallbackSession = null; }
  if (callback.recovery) {
    clearConfirmationMarkers();
    setSession({ access_token: callback.recovery.accessToken }); sessionRuntime.__rpgRecovery = true;
  }
  if (callback.signup) {
    clearConfirmationMarkers(); delete sessionRuntime.__rpgRecovery;
    setSession({ access_token: callback.signup.accessToken });
    clearPendingAccountAction();
    clearPendingSystemDeletion();
  }
  if (callback.emailSignIn) {
    clearConfirmationMarkers(); delete sessionRuntime.__rpgRecovery;
    setSession({ access_token: callback.emailSignIn.accessToken });
    const account = window.location.pathname === '/account-settings' ? readPendingAccountAction() : null;
    const deletion = window.location.pathname === '/' ? readPendingSystemDeletion() : null;
    if (account && account.userId === sessionClaims().sub) sessionRuntime.__rpgAccountConfirmation = JSON.stringify(account);
    if (deletion && deletion.userId === sessionClaims().sub) sessionRuntime.__rpgDeletionConfirmation = JSON.stringify(deletion);
  }
  if (callback.shouldCleanUrl) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }
  if (callbackSession?.refreshToken) {
    pendingCallbackSession = { access_token: callbackSession.accessToken, refresh_token: callbackSession.refreshToken };
    // Existing synchronous callback consumers keep their one-shot markers; API callers await persistence.
    void getValidAccessToken().then(token => { if (token) announceSessionChange(); }).catch(() => {});
  }
  return callback;
}

export function currentAccessToken() {
  if (sessionRuntime.__rpgExpiresAt && Date.now() >= sessionRuntime.__rpgExpiresAt) sessionRuntime.__rpgAccessToken = null;
  return sessionRuntime.__rpgAccessToken ?? null;
}
export function hasSession() { return Boolean(currentAccessToken()); }
export function hasRecoverySession() { return hasSession() && sessionRuntime.__rpgRecovery === true; }

function sessionClaims(): Record<string, unknown> {
  try { return JSON.parse(atob(currentAccessToken()!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as Record<string, unknown>; }
  catch { return {}; }
}

// These client checks only choose the screen; database/API authorization is authoritative.
// Local preference namespace only. Access is always checked by the API.
export function sessionUserId() {
  const id = sessionClaims().sub;
  return typeof id === 'string' && id ? id : undefined;
}

export function sessionRequiresMfa() { return hasSession() && sessionClaims().aal !== 'aal2' && sessionRuntime.__rpgMfaEnrolled !== false; }
function clearConfirmationMarkers() {
  delete sessionRuntime.__rpgAccountConfirmation;
  delete sessionRuntime.__rpgDeletionConfirmation;
}

export function consumeAccountConfirmation(): PendingAccountAction | null {
  const validSession = hasSession();
  const marker = sessionRuntime.__rpgAccountConfirmation;
  delete sessionRuntime.__rpgAccountConfirmation;
  const pending = readPendingAccountAction();
  return validSession && pending && marker === JSON.stringify(pending) ? pending : null;
}

export function consumeSystemDeletionConfirmation(): PendingSystemDeletion | null {
  const validSession = hasSession();
  const marker = sessionRuntime.__rpgDeletionConfirmation;
  delete sessionRuntime.__rpgDeletionConfirmation;
  const pending = readPendingSystemDeletion();
  return validSession && pending && marker === JSON.stringify(pending) ? pending : null;
}

export async function listAuthFactors(): Promise<AuthFactor[]> {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
  const user = await getCurrentAuthUser();
  return user.factors ?? [];
}

export async function disableTotpFactor(factorId: string) {
  if (!hasSession() || sessionClaims().aal !== 'aal2') throw new Error('Verifique seu autenticador antes de desativar a proteção.');
  const factors = await listAuthFactors();
  if (!factors.some((factor) => factor.id === factorId && factor.factor_type === 'totp' && factor.status === 'verified')) throw new Error('Autenticador não encontrado.');
  await authRequest(`/factors/${encodeURIComponent(factorId)}`, undefined, currentAccessToken(), 'DELETE');
  // The deletion succeeded even if the following read is unavailable.
  return listAuthFactors().catch(() => null);
}

export async function enrollTotp(): Promise<TotpEnrollment> {
  const token = await getValidAccessToken();
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
  const result = await authRequest('/factors', { factor_type: 'totp', friendly_name: `Bifrost ${new Date().toISOString()}` }, token) as unknown as TotpEnrollment;
  if (!result.id || !result.totp?.secret || !result.totp.uri || !result.totp.qr_code) throw new Error('Não foi possível configurar o autenticador.');
  return result;
}

export async function verifyTotp(factorId: string, code: string) {
  if (!factorId || !/^\d{6}$/.test(code)) throw new Error('Informe os seis dígitos do aplicativo autenticador.');
  const token = await getValidAccessToken();
  if (!token) throw new Error('Sua sessão expirou. Entre novamente.');
  const expectedGeneration = generation;
  const path = `/factors/${encodeURIComponent(factorId)}`;
  const challenge = await authRequest(`${path}/challenge`, {}, token);
  if (!challenge.id) throw new Error('Não foi possível iniciar a verificação.');
  const result = await authRequest(`${path}/verify`, { challenge_id: challenge.id, code }, token);
  if (!result.access_token) throw new Error('A verificação não retornou uma sessão válida.');
  await persistSession(result, expectedGeneration);
  announceSessionChange();
}

export async function removeUnverifiedFactor(factorId: string) {
  const factors = await listAuthFactors();
  if (!factors.some((factor) => factor.id === factorId && factor.status === 'unverified')) throw new Error('Não é possível remover este fator por este fluxo.');
  await authRequest(`/factors/${encodeURIComponent(factorId)}`, undefined, currentAccessToken(), 'DELETE');
}

function setSession(data: { access_token?: string; expires_in?: number; expires_at?: number; user?: AuthUser }) {
  sessionRuntime.__rpgAccessToken = data.access_token ?? null;
  delete sessionRuntime.__rpgMfaEnrolled;
  if (data.user?.id && Array.isArray(data.user.factors)) sessionRuntime.__rpgMfaEnrolled = data.user.factors.some((factor) => factor.status === 'verified');
  delete sessionRuntime.__rpgExpiresAt;
  renewalOwner = sessionUserId();
  let expiresAt = data.expires_at;
  if (!expiresAt && typeof sessionClaims().exp === 'number') expiresAt = sessionClaims().exp as number;
  sessionRuntime.__rpgExpiresAt = expiresAt ? expiresAt * 1000 : Date.now() + (data.expires_in ?? 3600) * 1000;
}

function clearSession(discardPendingActions = true) {
  renewalOwner = undefined;
  clearInMemoryEditorDrafts();
  try {
    for (const id of Object.keys(window.sessionStorage)) {
      if (id.startsWith('bifrost:chat-draft:v1:') || id.startsWith('bifrost:editor-draft:v1:')) window.sessionStorage.removeItem(id);
    }
  } catch { /* Storage may be unavailable during sign-out. */ }
  sessionRuntime.__rpgAccessToken = null;
  delete sessionRuntime.__rpgMfaEnrolled;
  delete sessionRuntime.__rpgExpiresAt;
  delete sessionRuntime.__rpgRecovery;
  clearConfirmationMarkers();
  if (discardPendingActions) {
    clearPendingAccountAction();
    clearPendingSystemDeletion();
  }
}
