'use client';

import { useEffect, useRef, useState } from 'react';
import { selectKeptDice } from '@rpg/contracts/sheet-expressions';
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
    if (rolling.current || (scope && !draft)) return;
    const attempt = (draft?.results[rule.field_key]?.attempt ?? 0) + 1;
    if (attempt > rule.attempts) return;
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
    if (input.field_key !== rule.field_key) return;
    pending.current = input;
    rolling.current = true;
    setBusy(true);
    try {
      const rolled = await rollCreationAttribute(scope.systemId, input);
      pending.current = null;
      setDraft({ ...draft, revision: rolled.revision, results: { ...draft.results, [rule.field_key]: rolled.result } });
    } catch (reason) {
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

  return { draft, busy, error, pendingField: pending.current?.field_key, roll, reload: () => {
    setError('');
    setLoadAttempt((value) => value + 1);
  } };
}

function signed(value: number) {
  return `${value >= 0 ? '+' : ''}${value}`;
}

export function CreationRollControl({ rule, result, final, disabled, onRoll }: {
  rule: CreationRoll;
  result?: CreationRollResult | undefined;
  final: unknown;
  disabled: boolean;
  onRoll: () => void;
}) {
  const remaining = rule.attempts - (result?.attempt ?? 0);
  const kept = result?.kept.slice() ?? [];
  const adjustment = result && typeof final === 'number' ? final - result.total : undefined;
  const outsideLimits = typeof final === 'number' && ((rule.minimum !== undefined && final < rule.minimum)
    || (rule.maximum !== undefined && final > rule.maximum));
  return <div className="character-creation-roll">
    <p>{rule.quantity}d{rule.faces}{rule.modifier !== 0 && ` ${signed(rule.modifier)}`}
      {rule.keep && ` · ${rule.keep.count} ${rule.keep.mode === 'highest' ? 'maiores' : 'menores'}`}</p>
    {(rule.minimum !== undefined || rule.maximum !== undefined) && <p>
      {rule.minimum !== undefined && `Mínimo ${rule.minimum}`}
      {rule.minimum !== undefined && rule.maximum !== undefined && ' · '}
      {rule.maximum !== undefined && `Máximo ${rule.maximum}`}</p>}
    <button type="button" className="character-secondary-button" disabled={disabled || remaining <= 0} onClick={onRoll}>
      {result ? 'Rolar novamente' : 'Rolar dados'}
    </button>
    <div aria-live="polite">
      <p>{remaining} de {rule.attempts} tentativas disponíveis</p>
      {result && <>
        <ul aria-label="Dados rolados">{result.rolls.map((die, index) => {
          const position = kept.indexOf(die);
          if (position < 0) return <li key={index}><s>{die}</s> descartado</li>;
          kept.splice(position, 1);
          return <li key={index}>{die}</li>;
        })}</ul>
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
