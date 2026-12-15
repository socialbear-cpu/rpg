'use client';

import { useEffect, useRef, useState } from 'react';
import type { CharacterActionResult, CharacterSheetComponent, SheetActionCriticalResult, SheetActionRoll, SheetActionDefinition, SheetResourceDefinition } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { executeCharacterAction } from '../../api/sheets';

type ActionContext = {
  systemId: string;
  characterId: string;
  refreshing: boolean;
  onRefresh: () => void;
};

const criticalLabels: Record<SheetActionCriticalResult, string> = {
  none: 'Sem crítico',
  success: 'Sucesso crítico',
  failure: 'Falha crítica',
  both: 'Sucesso crítico e falha crítica',
};

function diceNotation({ quantity, faces, modifier }: SheetActionRoll): string {
  return `${quantity}d${faces}${modifier ? ` ${modifier < 0 ? '−' : '+'} ${Math.abs(modifier)}` : ''}`;
}

function rolledValues(rolls: readonly number[], replacements?: readonly (number | null)[]): string {
  return rolls.map((value, index) => {
    const replacement = replacements?.[index];
    return replacement == null ? String(value) : `${value} → ${replacement}`;
  }).join(', ');
}

function CharacterSheetAction({ action, resource, attributeLabel, systemId, characterId, refreshing, onRefresh }: ActionContext & {
  action: SheetActionDefinition;
  resource: SheetResourceDefinition | undefined;
  attributeLabel: string | undefined;
}) {
  const [result, setResult] = useState<CharacterActionResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function execute() {
    if (refreshing || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setResult(null);
    setError('');
    try {
      request.current ??= crypto.randomUUID();
      const result = await executeCharacterAction(systemId, characterId, action.key, { request_id: request.current });
      request.current = null;
      if (!mounted.current) return;
      setResult(result);
      if (result.cost > 0) onRefresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) request.current = null;
      if (mounted.current) setError(cause instanceof ApiError ? cause.message : 'Não foi possível executar a ação.');
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return <article className="character-record-field width-half">
    <h3>{action.label}</h3>
    {action.description && <p>{action.description}</p>}
    {resource && <p>Custo de {resource.spend_amount} de {resource.label}</p>}
    {action.roll && <p>
      Dados da ação <strong>{diceNotation(action.roll)}</strong>{attributeLabel && ` + ${attributeLabel}`}
      {action.roll.keep && ` · Manter ${action.roll.keep.count} (${action.roll.keep.mode === 'highest' ? 'maiores' : 'menores'})`}
      {action.roll.reroll && ` · Repetir ${action.roll.reroll.direction === 'at_or_below' ? 'até' : 'a partir de'} ${action.roll.reroll.threshold}`}
    </p>}
    <button type="button" className="character-record-refresh" disabled={busy || refreshing}
      onClick={() => { void execute(); }}>Executar {action.label}</button>
    {result && <div role="status">
      <p>{result.cost && resource ? `${action.label} executada. Consumo de ${result.cost} de ${resource.label}.`
        : `${action.label} executada.`}</p>
      {result.roll && <p>
        Rolagem {diceNotation(result.roll)} · Dados {rolledValues(result.roll.rolls, result.roll.replacements)}
        {result.roll.kept && ` · Mantidos ${result.roll.kept.join(', ')}`}
        {result.roll.attribute_modifier !== undefined && ` · ${attributeLabel ?? 'Atributo'} ${result.roll.attribute_modifier}`}
        {' · Total '}<strong>{result.roll.total}</strong>
        {result.roll.critical_result && ` · ${criticalLabels[result.roll.critical_result]}`}
      </p>}
    </div>}
    {error && <p role="alert" className="character-record-notice">{error}</p>}
  </article>;
}

export function CharacterSheetActions({ actions, resources, fields, ...context }: ActionContext & {
  actions: SheetActionDefinition[];
  resources: SheetResourceDefinition[];
  fields: CharacterSheetComponent[];
}) {
  return <section className="character-record-sheet-section" aria-label="Ações do personagem">
    <h2>Ações da ficha</h2>
    <div className="character-record-fields">
      {actions.map((action) => <CharacterSheetAction key={action.key} action={action} {...context}
        resource={resources.find(({ key }) => key === action.resource_key)}
        attributeLabel={fields.find(({ key }) => key === action.roll?.attribute_key)?.label} />)}
    </div>
  </section>;
}
