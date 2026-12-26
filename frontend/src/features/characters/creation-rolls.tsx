'use client';

import { useEffect, useRef, useState } from 'react';
import { selectKeptDice } from '@rpg/contracts/sheet-expressions';
import { DieIcon } from '../shell/die-icon';
import { RollingDice, useDiceAnimation } from './rolling-dice';
import type { CreationRoll, CreationRollDraft, CreationRollResult, CreationRollSubmission } from '@rpg/contracts/http/creation';
import { getCreationRollDraft, rollCreationAttribute } from '../../api/characters';
import { ApiError } from '../../api/client';

export interface CreationRollScope {
  systemId: string;
  publicationId: string;
}

function previewRoll(rule: CreationRoll, attempt: number): CreationRollResult {
  const rolls = Array.from({ length: rule.quantity }, () => 1 + Math.floor(Math.random() * rule.faces));
  const kept = rule.keep ? selectKeptDice(rolls, rule.keep) : rolls;
  return { attempt, rolls, kept, total: kept.reduce((sum, die) => sum + die, rule.modifier) };
}

export function useCreationRolls(scope?: CreationRollScope) {
  const systemId = scope?.systemId;
  const publicationId = scope?.publicationId;
  const [draft, setDraft] = useState<CreationRollDraft | null>(null);
  const [busy, setBusy] = useState(false);
  const { spinning, start, stop } = useDiceAnimation();
  const [error, setError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const pending = useRef<(CreationRollSubmission & { field_key: string }) | null>(null);
  const rolling = useRef(false);

  useEffect(() => {
    if (!systemId || !publicationId) return;
    const controller = new AbortController();
    getCreationRollDraft(systemId, publicationId, controller.signal).then(setDraft, (reason: unknown) => {
      if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Não foi possível recuperar as rolagens.');
    });
    return () => controller.abort();
  }, [systemId, publicationId, loadAttempt]);

  async function roll(rule: CreationRoll) {
    if (spinning || rolling.current || (scope && !draft)) return;
    const attempt = (draft?.results[rule.field_key]?.attempt ?? 0) + 1;
    if (attempt > rule.attempts) return;
    if (pending.current && pending.current.field_key !== rule.field_key) return;
    start(rule.field_key);
    setError('');
    if (!scope) {
      const result = previewRoll(rule, attempt);
      setDraft({ draft_id: '', revision: 0, results: { ...draft?.results, [rule.field_key]: result } });
      return;
    }
    if (!draft) return;
    const input = pending.current ?? {
      draft_id: draft.draft_id, revision: draft.revision, request_id: crypto.randomUUID(), field_key: rule.field_key,
    };
    pending.current = input;
    rolling.current = true;
    setBusy(true);
    try {
      const rolled = await rollCreationAttribute(scope.systemId, input);
      pending.current = null;
      setDraft({ ...draft, revision: rolled.revision, results: { ...draft.results, [rule.field_key]: rolled.result } });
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

  return { draft, spinning, busy: busy || !!spinning, error, pendingField: pending.current?.field_key, roll, reload: () => {
    setError('');
    setLoadAttempt((value) => value + 1);
  } };
}

function signed(value: number) {
  return `${value >= 0 ? '+' : ''}${value}`;
}

export function CreationRollControl({ rule, result, final, disabled, onRoll, focused, spinning }: {
  rule: CreationRoll;
  spinning: boolean;
  focused?: boolean;
  result?: CreationRollResult | undefined;
  final: unknown;
  disabled: boolean;
  onRoll: () => void;
}) {
  const remaining = rule.attempts - (result?.attempt ?? 0);
  const adjustment = result && typeof final === 'number' ? final - result.total : undefined;
  const outsideLimits = typeof final === 'number' && ((rule.minimum !== undefined && final < rule.minimum)
    || (rule.maximum !== undefined && final > rule.maximum));
  if (focused) {
    const showTotal = result && (rule.quantity > 1 || rule.modifier !== 0 || final !== result.total);
    return <div style={{ width: '100%', minWidth: 0, textAlign: 'center' }}>
      <div style={{ display: 'grid', alignItems: 'center', minHeight: 'clamp(230px,38svh,340px)',
        background: 'radial-gradient(ellipse closest-side, #8058b844, transparent)' }}>
        <RollingDice size={rule.faces} count={spinning || result ? rule.quantity : 1}
          spinning={spinning} result={result} focused />
      </div>
      <div className="character-form-actions" aria-live="polite">
        {showTotal && <strong style={{ fontSize: 36 }}>
          <small style={{ color: '#b8b1c9', fontSize: 15, verticalAlign: 'middle' }}>Total </small>
          {typeof final === 'number' ? final : result.total}
        </strong>}
        {result && typeof final !== 'number' && <small>O valor final depende dos próximos campos.</small>}
        {result && outsideLimits && <p role="alert">Resultado fora dos limites do atributo.</p>}
        {!result && <button type="button" className="character-primary-button" onClick={onRoll}
          aria-label={spinning ? 'Rolando…' : 'Rolar dados'} disabled={disabled}>
          {spinning ? 'Rolando…' : 'Rolar ' + rule.quantity + 'd' + rule.faces}
        </button>}
        {result && remaining > 0 && <button type="button" className="character-secondary-button"
          onClick={onRoll} disabled={disabled}>Rolar novamente · {remaining} {remaining === 1 ? 'vez' : 'vezes'}</button>}
      </div>
    </div>;
  }
  return <div className="character-creation-roll">
    <p>{rule.quantity}d{rule.faces}{rule.modifier !== 0 && ` ${signed(rule.modifier)}`}
      {rule.keep && ` · ${rule.keep.count} ${rule.keep.mode === 'highest' ? 'maiores' : 'menores'}`}</p>
    {(rule.minimum !== undefined || rule.maximum !== undefined) && <p>
      {rule.minimum !== undefined && `Mínimo ${rule.minimum}`}
      {rule.minimum !== undefined && rule.maximum !== undefined && ' · '}
      {rule.maximum !== undefined && `Máximo ${rule.maximum}`}</p>}
    <RollingDice size={rule.faces} count={rule.quantity} spinning={spinning} result={result} />
    <button type="button" className="character-secondary-button" disabled={disabled || remaining <= 0}
      onClick={onRoll}>
      <DieIcon faces={rule.faces} />
      {spinning ? 'Rolando…' : result ? 'Rolar novamente' : 'Rolar dados'}
    </button>
    <div aria-live="polite">
      {spinning ? <p>Rolando os dados…</p> : <p>{remaining} de {rule.attempts} tentativas disponíveis</p>}
      {result && <>
        <dl>
          <div><dt>Resultado base</dt><dd>{result.total}</dd></div>
          {adjustment !== undefined && <div><dt>Ajuste da ficha</dt><dd>{signed(adjustment)}</dd></div>}
          <div><dt>Resultado final</dt><dd>{typeof final === 'number' ? final : 'Aguardando os campos da fórmula'}</dd></div>
        </dl>
        {outsideLimits && <p role="alert">O resultado final ficou fora dos limites.</p>}
      </>}
    </div>
  </div>;
}
