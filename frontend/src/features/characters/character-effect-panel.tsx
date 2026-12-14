'use client';

import { useEffect, useRef, useState } from 'react';
import type { CharacterEffect, CharacterEffects } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { getCharacterEffects, restCharacter, setCharacterEffect } from '../../api/sheets';
import { BifrostLoading } from '../loading/bifrost-loading';

export function useCharacterEffects(systemId: string, characterId: string, enabled: boolean, refreshing: boolean, onChange?: () => void) {
  const [state, setState] = useState<CharacterEffects | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState('');
  const [restMessage, setRestMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(false);
  const restRequest = useRef<string | null>(null);
  const resting = useRef(false);
  const refreshRecord = useRef(onChange);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => { refreshRecord.current = onChange; }, [onChange]);

  useEffect(() => {
    if (!enabled || refreshing || busy) return;
    let current = true;
    void getCharacterEffects(systemId, characterId).then((result) => {
      if (current) {
        setState(result);
        setLoadError(false);
      }
    }).catch(() => {
      if (current) setLoadError(true);
    });
    return () => { current = false; };
  }, [systemId, characterId, enabled, refreshing, busy, attempt]);

  useEffect(() => {
    if (!enabled || refreshing || busy || loadError || state?.refresh_after_ms == null) return;
    const timer = window.setTimeout(() => {
      setAttempt((previous) => previous + 1);
      refreshRecord.current?.();
    }, state.refresh_after_ms);
    return () => window.clearTimeout(timer);
  }, [state, enabled, refreshing, busy, loadError]);

  async function toggle(effect: CharacterEffect) {
    if (!state?.can_edit || busy || refreshing || loadError) return;
    setBusy(true);
    setActionError('');
    setRestMessage('');
    try {
      const updated = await setCharacterEffect(systemId, characterId, effect.key, {
        active: !effect.active, expected_revision: effect.revision,
      });
      if (!mounted.current) return;
      setState(updated);
      onChange?.();
    } catch (cause) {
      if (!mounted.current) return;
      setActionError(cause instanceof ApiError ? cause.message : 'Não foi possível alterar a condição.');
      if (cause instanceof ApiError && cause.status === 409) {
        setState(null);
        onChange?.();
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  async function rest() {
    if (busy || refreshing || resting.current || !state || loadError) return;
    resting.current = true;
    setBusy(true);
    setActionError('');
    setRestMessage('');
    try {
      restRequest.current ??= crypto.randomUUID();
      const result = await restCharacter(systemId, characterId, { request_id: restRequest.current });
      restRequest.current = null;
      if (!mounted.current) return;
      setRestMessage(result.applied
        ? 'Descanso registrado. As condições de descanso foram aplicadas.'
        : 'Descanso registrado. Nenhuma condição mudou.');
      onChange?.();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) restRequest.current = null;
      if (mounted.current) setActionError(cause instanceof ApiError ? cause.message : 'Não foi possível registrar o descanso.');
    } finally {
      resting.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return {
    state, loadError, actionError, restMessage, busy: busy || refreshing, toggle, rest,
    retry: () => { setLoadError(false); setAttempt((previous) => previous + 1); },
  };
}

export function CharacterEffectPanel({ state, loadError, actionError, restMessage, busy, toggle, rest, retry, allowRest = false }:
  ReturnType<typeof useCharacterEffects> & { allowRest?: boolean }) {
  return <section className="character-record-sheet-section" aria-label="Condições do personagem" aria-busy={busy}>
    <h2>Efeitos e condições</h2>
    {allowRest && state?.effects.some(({ activate_on }) => activate_on === 'rest')
      && <button type="button" className="character-record-refresh" disabled={busy || loadError}
        onClick={() => { void rest(); }}>Descansar</button>}
    {restMessage && <p role="status">{restMessage}</p>}
    {actionError && <p role="alert" className="character-record-notice">{actionError}</p>}
    {state?.expiry_blocked && <p role="alert" className="character-record-notice">
      Uma condição chegou ao fim, mas a remoção deixaria um cálculo da ficha inválido.
    </p>}
    {loadError && <div>
      <p role="alert" className="character-record-notice">Não foi possível carregar as condições.</p>
      <button type="button" onClick={retry}>Atualizar condições</button>
    </div>}
    {!state && !loadError && <BifrostLoading variant="panel" label="Carregando condições..." />}
    {state?.effects.length === 0 && <p>Esta ficha não possui condições configuradas.</p>}
    {state && <div className="character-record-fields">
      {state.effects.map((effect) => <article className="character-record-field width-half" key={effect.key}>
        <h3>{effect.label}</h3>
        {effect.description && <p>{effect.description}</p>}
        {effect.activate_on === 'level_up' && <p>Ativação ao subir de nível</p>}
        {effect.activate_on === 'rest' && <p>Ativação ao descansar</p>}
        {typeof effect.activate_on === 'object' && <p>
          {effect.activate_on.event === 'resource_threshold' ? 'Ativação ao cruzar um limite de recurso' : 'Ativação ao cruzar um limite de atributo base'}
        </p>}
        <p>{effect.active ? 'Ativa' : 'Inativa'}</p>
        {effect.expires_at && <p>Termina em <time dateTime={effect.expires_at}>
          {new Date(effect.expires_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
        </time></p>}
        {state.can_edit && <button type="button" disabled={busy || loadError}
          onClick={() => { void toggle(effect); }}>{effect.active ? 'Remover' : 'Aplicar'} {effect.label}</button>}
      </article>)}
    </div>}
  </section>;
}
