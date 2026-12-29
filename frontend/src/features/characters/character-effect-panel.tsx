'use client';

import { useEffect, useRef, useState } from 'react';
import type { CharacterEffect, CharacterEffects } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { emitCharacterRuleEvent, getCharacterEffects, setCharacterEffect } from '../../api/sheets';
import { BifrostLoading } from '../loading/bifrost-loading';

const activationLabels = {
  level_up: 'ao subir de nível',
  rest: 'ao descansar',
  action_used: 'ao usar a ação configurada',
  resource_threshold: 'ao cruzar um limite de recurso',
  attribute_threshold: 'ao cruzar um limite de atributo base',
  equip: 'ao equipar',
  unequip: 'ao desequipar',
};

export function useCharacterEffects(systemId: string, characterId: string, enabled: boolean, refreshing: boolean, onChange?: () => void) {
  const [state, setState] = useState<CharacterEffects | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState('');
  const [eventNotice, setEventNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(false);
  const refreshRecord = useRef(onChange);
  const eventRequests = useRef(new Map<string, string>());
  const writing = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => { refreshRecord.current = onChange; }, [onChange]);
  useEffect(() => { eventRequests.current.clear(); setEventNotice(''); }, [systemId, characterId]);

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
    if (!state?.can_edit || writing.current || busy || refreshing || loadError) return;
    writing.current = true;
    setBusy(true);
    setActionError('');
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
      writing.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function registerEvent(key: string) {
    if (!state?.can_edit || loadError || busy || refreshing || writing.current) return;
    const event = state.rule_events?.find((entry) => entry.key === key);
    if (!event) return;
    writing.current = true;
    setBusy(true);
    setActionError('');
    setEventNotice('');
    const requests = eventRequests.current;
    const requestId = requests.get(key) ?? crypto.randomUUID();
    requests.set(key, requestId);
    try {
      await emitCharacterRuleEvent(systemId, characterId, { event_key: key, request_id: requestId });
      requests.delete(key);
      if (!mounted.current) return;
      setEventNotice(`Evento ${event.label} registrado.`);
      onChange?.();
    } catch (cause) {
      if (cause instanceof ApiError && [400, 403, 404, 409, 422].includes(cause.status)) requests.delete(key);
      if (mounted.current) setActionError(cause instanceof ApiError ? cause.message : 'Não foi possível registrar o evento.');
    } finally {
      writing.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return {
    state, loadError, actionError, eventNotice, busy: busy || refreshing, toggle, registerEvent,
    retry: () => { setLoadError(false); setAttempt((previous) => previous + 1); },
  };
}

export function CharacterEffectPanel({ state, loadError, actionError, eventNotice, busy, toggle, registerEvent, retry }: ReturnType<typeof useCharacterEffects>) {
  const [selected, setSelected] = useState('');
  const events = state?.rule_events ?? [];
  const eventKey = events.some(({ key }) => key === selected) ? selected : '';
  const eventLabel = (key: string) => events.find((event) => event.key === key)?.label ?? key;
  return <section className="character-record-sheet-section" aria-label="Condições do personagem" aria-busy={busy}>
    <details open className="character-record-collapsible">
      <summary><h2>Efeitos e condições</h2>{state && state.effects.length > 0 && <span className="character-record-count">{state.effects.filter((e) => e.active).length}/{state.effects.length}</span>}</summary>
      {actionError && <p role="alert" className="character-record-notice">{actionError}</p>}
      {state?.expiry_blocked && <p role="alert" className="character-record-notice">
        Uma condição chegou ao fim, mas a remoção deixaria um cálculo da ficha inválido.
      </p>}
      {loadError && <div>
        <p role="alert" className="character-record-notice">Não foi possível carregar as condições.</p>
        <button type="button" className="character-record-refresh" onClick={retry}>Atualizar condições</button>
      </div>}
      {!state && !loadError && <BifrostLoading variant="panel" label="Carregando condições..." />}
      {state?.can_edit && events.length > 0 && <form className="character-record-event-form" onSubmit={(event) => {
        event.preventDefault();
        if (eventKey) void registerEvent(eventKey);
      }}>
        <label><span className="character-record-sr-only">Evento personalizado</span><select value={eventKey} disabled={busy || loadError}
          onChange={(event) => setSelected(event.target.value)}>
          <option value="">Evento personalizado...</option>
          {events.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <button type="submit" className="character-record-action-chip" disabled={!eventKey || busy || loadError}>Registrar evento</button>
      </form>}
      {eventNotice && <p role="status" className="character-record-meta">{eventNotice}</p>}
      {state?.effects.length === 0 && <p className="character-record-meta">Esta ficha não possui condições configuradas.</p>}
      {state && state.effects.length > 0 && <div className="character-record-fields">
        {state.effects.map((effect) => {
          const trigger = effect.activate_on;
          const activation = typeof trigger !== 'object' ? trigger && activationLabels[trigger]
            : trigger.event === 'custom_event' ? `no evento ${eventLabel(trigger.event_key)}`
            : activationLabels[trigger.event === 'equipment_changed' ? trigger.operation : trigger.event];
          return <article className={`character-record-field character-record-effect-card${effect.active ? ' is-active' : ''}`} key={effect.key}>
            <div className="character-record-card-header">
              <h3>{effect.label}</h3>
              <p className={`character-record-status-pill${effect.active ? ' is-active' : ''}`}>{effect.active ? 'Ativa' : 'Inativa'}</p>
            </div>
            {effect.description && <p className="character-record-meta">{effect.description}</p>}
            {activation && <p className="character-record-meta">Ativação {activation}</p>}
            {effect.expires_on_event && <p className="character-record-meta">Termina no evento {eventLabel(effect.expires_on_event)}</p>}
            {effect.remaining_steps != null && <p className="character-record-meta">
              {effect.combat_duration?.unit === 'turn' ? 'Turnos restantes' : 'Rodadas restantes'}: {effect.remaining_steps}
            </p>}
            {effect.expires_at && <p className="character-record-meta">Termina em <time dateTime={effect.expires_at}>
              {new Date(effect.expires_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
            </time></p>}
            {state.can_edit && <button type="button" className="character-record-action-chip" disabled={busy || loadError}
              onClick={() => { void toggle(effect); }}>{effect.active ? 'Remover' : 'Aplicar'} {effect.label}</button>}
          </article>;
        })}
      </div>}
    </details>
  </section>;
}
