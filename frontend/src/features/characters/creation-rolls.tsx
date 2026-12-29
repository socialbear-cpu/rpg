'use client';

import { useEffect, useRef, useState } from 'react';
import { selectKeptDice } from '@rpg/contracts/sheet-expressions';
import { RollingDice, useDiceAnimation } from './rolling-dice';
import type { CreationRoll, CreationRollDraft, CreationRollResult, CreationRollSubmission } from '@rpg/contracts/http/creation';
import { getCreationRollDraft, rollCreationAttribute } from '../../api/characters';
import { ApiError } from '../../api/client';

export interface CreationRollScope {
  systemId: string;
  publicationId: string;
}

export function creationRollKey(field: string, choice?: string) {
  return choice === undefined ? field : field + ':' + choice;
}

function previewRoll(rule: CreationRoll, attempt: number): CreationRollResult {
  const rolls = Array.from({ length: rule.quantity }, () => 1 + Math.floor(Math.random() * rule.faces));
  const kept = rule.keep ? selectKeptDice(rolls, rule.keep) : rolls;
  return { attempt, rolls, kept, total: kept.reduce((sum, die) => sum + die, rule.modifier) };
}

export function useCreationRolls(scope?: CreationRollScope) {
  const systemId = scope?.systemId;
  const publicationId = scope?.publicationId;
  // Restored dice must not populate the form or its formulas before the player reveals them.
  const [draft, setDraft] = useState<(CreationRollDraft & { saved?: CreationRollDraft['results'] }) | null>(null);
  const [busy, setBusy] = useState(false);
  const { spinning, start, stop } = useDiceAnimation();
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const pending = useRef<(CreationRollSubmission & { field_key: string; choice?: string }) | null>(null);
  const rolling = useRef(false);

  useEffect(() => {
    if (!systemId || !publicationId) return;
    const controller = new AbortController();
    getCreationRollDraft(systemId, publicationId, controller.signal).then(loaded => {
      if (!controller.signal.aborted) setDraft({ ...loaded, saved: loaded.results, results: {} });
    }, (reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível recuperar as rolagens.');
    });
    return () => controller.abort();
  }, [systemId, publicationId, loadAttempt]);

  function hasSavedRoll(key: string) {
    return !!draft?.saved?.[key] && !draft.results[key];
  }

  function reveal(key: string) {
    const saved = draft?.saved?.[key];
    if (!draft || !saved || draft.results[key]) return;
    setDraft({ ...draft, results: { ...draft.results, [key]: saved } });
  }

  async function roll(rule: CreationRoll, choice?: string) {
    const key = creationRollKey(rule.field_key, choice);
    if (hasSavedRoll(key)) return;
    if (spinning || rolling.current || (scope && !draft)) return;
    const attempt = (draft?.results[key]?.attempt ?? 0) + 1;
    if (attempt > rule.attempts) return;
    if (pending.current && pending.current.field_key !== rule.field_key) return;
    start(rule.field_key);
    setError('');
    if (!scope) {
      const result = { ...previewRoll(rule, attempt), choice };
      setDraft({ draft_id: '', revision: 0, results: { ...draft?.results, [key]: result } });
      return;
    }
    if (!draft) return;
    const input = pending.current ?? {
      draft_id: draft.draft_id, revision: draft.revision, request_id: crypto.randomUUID(), field_key: rule.field_key, ...(choice && { choice }),
    };
    pending.current = input;
    rolling.current = true;
    setBusy(true);
    try {
      const rolled = await rollCreationAttribute(scope.systemId, input);
      pending.current = null;
      setDraft({ ...draft, revision: rolled.revision, results: { ...draft.results, [key]: rolled.result } });
    } catch (reason) {
      stop();
      if (reason instanceof ApiError && reason.status < 500) {
        pending.current = null;
        setDraft(null);
        setLoadAttempt((value) => value + 1);
      }
      setError(reason instanceof Error ? reason.message : 'Não foi possível rolar os dados.');
    } finally {
      rolling.current = false;
      setBusy(false);
    }
  }

  return { draft, spinning, busy: busy || !!spinning, error, pendingField: pending.current?.field_key, roll, hasSavedRoll, reveal, reload: () => {
    setError('');
    setLoadAttempt((value) => value + 1);
  } };
}

function signed(value: number) {
  return `${value >= 0 ? '+' : ''}${value}`;
}

export function CreationRollControl({ rule, result, final, disabled, onRoll, onReveal, spinning }: {
  rule: CreationRoll;
  spinning: boolean;
  result?: CreationRollResult | undefined;
  final: unknown;
  disabled: boolean;
  onRoll: () => void;
  onReveal?: (() => void) | undefined;
}) {
  const remaining = rule.attempts - (result?.attempt ?? 0);
  const adjustment = result && typeof final === 'number' ? final - result.total : undefined;
  const outsideLimits = typeof final === 'number' && ((rule.minimum !== undefined && final < rule.minimum)
    || (rule.maximum !== undefined && final > rule.maximum));
  const showTotal = result && (rule.quantity > 1 || rule.modifier !== 0 || final !== result.total);
  return <div style={{ width: '100%', minWidth: 0, textAlign: 'center' }}>
    <div style={{ display: 'grid', alignItems: 'center', minHeight: 'clamp(230px,38svh,340px)',
      background: 'radial-gradient(ellipse closest-side, #8058b822, transparent)' }}>
      <RollingDice size={rule.faces} count={spinning || result ? rule.quantity : 1}
        spinning={spinning} result={result} focused />
    </div>
    <div className="character-form-actions" aria-live="polite">
      {!!adjustment && <small>Ajuste da ficha <span>{signed(adjustment)}</span></small>}
      {showTotal && <strong style={{ fontSize: 36 }}>
        <small style={{ color: '#b8b1c9', fontSize: 15, verticalAlign: 'middle' }}>Total </small>
        {typeof final === 'number' ? final : result.total}
      </strong>}
      {result && typeof final !== 'number' && <small>O valor final depende dos próximos campos.</small>}
      {result && outsideLimits && <p role="alert">Resultado fora dos limites do atributo.</p>}
      {onReveal && <button type="button" className="character-primary-button" onClick={onReveal}
        disabled={disabled}>Ver rolagem salva</button>}
      {!result && !onReveal && <button type="button" className="character-primary-button" onClick={onRoll}
        aria-label={spinning ? 'Rolando…' : 'Rolar dados'} disabled={disabled}>
        {spinning ? 'Rolando…' : 'Rolar ' + rule.quantity + 'd' + rule.faces + (rule.modifier ? ' ' + signed(rule.modifier) : '')}
      </button>}
      {result && remaining > 0 && <button type="button" className="character-secondary-button"
        onClick={onRoll} disabled={disabled}>Rolar novamente · {remaining} {remaining === 1 ? 'vez' : 'vezes'}</button>}
    </div>
  </div>;
}
