'use client';

import { useEffect, useRef, useState } from 'react';
import type { CharacterActionHistory, CharacterActionRequest, CharacterActionResult, CharacterActionRollResult, CharacterActionUses, CharacterSheetComponent, SheetActionCriticalResult, SheetActionRoll, SheetActionDefinition, SheetEffectDefinition, SheetResourceDefinition } from '@rpg/contracts/http/sheets';
import type { SheetAbilityDefinition } from '@rpg/contracts/http/sheets';
import { ApiError } from '../../api/client';
import { animateDie, DieIcon } from '../shell/die-icon';
import { RollingDice, useDiceAnimation } from './rolling-dice';
import { executeCharacterAction, getCharacterAbilities, getCharacterActionHistory, getCharacterActionUses } from '../../api/sheets';
import { shareVoiceTableActionRoll, type VoiceTable } from '../../api/voice';
import { BifrostLoading } from '../loading/bifrost-loading';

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

function ActionRollSummary({ roll, attributeLabel, effects }: {
  roll: CharacterActionRollResult;
  attributeLabel?: string | undefined;
  effects: SheetEffectDefinition[];
}) {
  const applied = roll.applied_effect_key;
  return <>
    <p>
      Rolagem {diceNotation(roll)} · Dados {rolledValues(roll.rolls, roll.replacements)}
      {roll.kept && ` · Mantidos ${roll.kept.join(', ')}`}
      {roll.attribute_modifier !== undefined && ` · ${attributeLabel ?? 'Atributo'} ${roll.attribute_modifier}`}
      {' · Total '}<strong>{roll.total}</strong>
      {roll.outcome && ` · ${roll.outcome === 'success' ? 'Sucesso' : 'Falha'} (dificuldade ${roll.difficulty})`}
      {roll.critical_result && ` · ${criticalLabels[roll.critical_result]}`}
    </p>
    {applied && <p>Condição aplicada <strong>{effects.find(({ key }) => key === applied)?.label ?? applied}</strong></p>}
  </>;
}

type ActionUsage = CharacterActionUses['actions'][number];
const rechargeDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

function CharacterSheetAction({ action, hidden, changeLabel, resource, attributeLabel, effects, usage, targetTable, systemId, characterId, refreshing, onRefresh, onExecuted }: ActionContext & {
  action: SheetActionDefinition;
  hidden: boolean;
  changeLabel: string | undefined;
  resource: SheetResourceDefinition | undefined;
  attributeLabel: string | undefined;
  effects: SheetEffectDefinition[];
  usage: ActionUsage | undefined;
  targetTable: VoiceTable | null;
  onExecuted: () => void;
}) {
  const [result, setResult] = useState<CharacterActionResult | null>(null);
  const animation = useDiceAnimation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selection, setSelection] = useState<CharacterActionRequest['target']>();
  const [retry, setRetry] = useState<CharacterActionRequest | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);
  const recharging = !!usage?.recharges_at;
  const candidates = action.requires_target
    ? targetTable?.participants.filter((participant) => participant.character_id !== characterId) ?? []
    : [];
  const target = selection?.table_id === targetTable?.chat.id
    && candidates.some((candidate) => candidate.character_id === selection?.character_id) ? selection : undefined;

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function execute() {
    if (refreshing || inFlight.current || (!retry && (recharging || (action.requires_target && !target)))) return;
    inFlight.current = true;
    if (action.roll) animation.start(action.key);
    setBusy(true);
    setResult(null);
    setError('');
    try {
      const request = retry ?? { request_id: crypto.randomUUID(), target };
      setRetry(request);
      const result = await executeCharacterAction(systemId, characterId, action.key, request);
      if (!mounted.current) return;
      setRetry(null);
      setResult(result);
      onExecuted();
      const hasActionTrigger = effects.some(({ activate_on }) =>
        typeof activate_on === 'object' && activate_on.event === 'action_used' && activate_on.action_key === action.key);
      if (result.cost > 0 || result.roll?.applied_effect_key || hasActionTrigger || action.field_change) onRefresh();
    } catch (cause) {
      if (mounted.current) {
        animation.stop();
        if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) setRetry(null);
        if (cause instanceof ApiError && cause.status === 422 && action.recharge_minutes !== undefined) onExecuted();
        setError(cause instanceof ApiError ? cause.message : 'Não foi possível executar a ação.');
      }
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return <article hidden={hidden} className="character-record-field character-record-action-card">
    <div className="character-record-card-header">
      <h3>{action.label}</h3>
      <div className="character-record-card-badges">
        {resource && <span className="character-record-badge">Custo de {resource.spend_amount} de {resource.label}</span>}
        {action.uses_per_rest !== undefined && <span className="character-record-badge">
          {usage ? `${usage.remaining} / ${action.uses_per_rest}` : `Limite de ${action.uses_per_rest}`}
          {action.recharge_minutes === undefined ? ' usos por descanso' : ' usos por ciclo'}
        </span>}
      </div>
    </div>
    {action.description && <p className="character-record-meta">{action.description}</p>}
    {changeLabel && action.field_change && <p className="character-record-meta">{changeLabel} {action.field_change.delta > 0 ? '+' : ''}{action.field_change.delta}</p>}
    {usage?.recharges_at && <p role="status" className="character-record-meta">
      Recarga em andamento · <time dateTime={usage.recharges_at}>{rechargeDate.format(new Date(usage.recharges_at))}</time>
    </p>}
    {action.roll && <p className="character-record-meta">
      Dados da ação <strong>{diceNotation(action.roll)}</strong>{attributeLabel && ` + ${attributeLabel}`}
      {action.roll.keep && ` · Manter ${action.roll.keep.count} (${action.roll.keep.mode === 'highest' ? 'maiores' : 'menores'})`}
      {action.roll.reroll && ` · Repetir ${action.roll.reroll.direction === 'at_or_below' ? 'até' : 'a partir de'} ${action.roll.reroll.threshold}`}
      {action.roll.difficulty !== undefined && ` · Dificuldade ${action.roll.difficulty}`}
    </p>}
    {action.requires_target && (candidates.length > 0 && targetTable ? <label className="character-record-target-select">Alvo de {action.label}
      <select value={target?.character_id ?? ''} disabled={busy || !!retry}
        onChange={(event) => setSelection({ table_id: targetTable.chat.id, character_id: event.target.value })}>
        <option value="">Selecione um personagem</option>
        {candidates.map((candidate) => <option key={candidate.character_id} value={candidate.character_id}>{candidate.character_name}</option>)}
      </select>
    </label> : <p className="character-record-meta">Nenhum outro personagem disponível na mesa.</p>)}
    <button type="button" className="character-record-refresh character-record-action-cta" disabled={busy || !!animation.spinning || refreshing || (!retry && (recharging || (!!action.requires_target && !target)))}
      onClick={event => {
        if (action.roll) animateDie(event.currentTarget);
        void execute();
      }}>
      {action.roll && <DieIcon faces={action.roll.faces} />}Executar {action.label}
    </button>
    {action.roll && (animation.spinning || result?.roll) && <RollingDice size={action.roll.faces}
      count={action.roll.quantity} spinning={!!animation.spinning} result={animation.spinning ? undefined : result?.roll} />}
    {result && !animation.spinning && <div role="status">
      <p>{result.cost && resource ? `${action.label} executada. Consumo de ${result.cost} de ${resource.label}.`
        : `${action.label} executada.`}</p>
      {result.target && <p>Alvo <strong>{result.target.character_name}</strong></p>}
      {result.roll && <ActionRollSummary roll={result.roll} attributeLabel={attributeLabel} effects={effects} />}
    </div>}
    {error && <p role="alert" className="character-record-notice">{error}</p>}
  </article>;
}

type SheetActionCatalog = {
  actions: SheetActionDefinition[];
  resources: SheetResourceDefinition[];
  fields: CharacterSheetComponent[];
  effects: SheetEffectDefinition[];
};

function ShareActionRoll({ systemId, characterId, tableId, requestId }: {
  systemId: string;
  characterId: string;
  tableId: string;
  requestId: string;
}) {
  const [shared, setShared] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function share() {
    setBusy(true);
    setError('');
    try {
      await shareVoiceTableActionRoll(systemId, characterId, tableId, requestId);
      setShared(true);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível compartilhar a rolagem.');
    } finally {
      setBusy(false);
    }
  }
  return <div>
    {shared ? <p role="status">Rolagem compartilhada na mesa.</p>
      : <button type="button" className="character-record-refresh" disabled={busy}
        onClick={() => { void share(); }}>Compartilhar na mesa</button>}
    {error && <p role="alert" className="character-record-notice">{error}</p>}
  </div>;
}

function ActionHistory({ systemId, characterId, revision, actions, resources, fields, effects, shareTableId }: SheetActionCatalog & {
  systemId: string;
  characterId: string;
  revision: number;
  shareTableId: string | null;
}) {
  const [cursor, setCursor] = useState<string | null>(null);
  const [history, setHistory] = useState<CharacterActionHistory | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setHistory(null);
    setError('');
    void getCharacterActionHistory(systemId, characterId, cursor, controller.signal).then((page) => {
      if (!controller.signal.aborted) setHistory(page);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof ApiError ? cause.message : 'Não foi possível carregar o histórico.');
    });
    return () => controller.abort();
  }, [systemId, characterId, cursor, revision, attempt]);

  return <div role="region" aria-label="Histórico de ações">
    {!history && !error && <BifrostLoading variant="panel" label="Carregando histórico..." />}
    {error && <>
      <p role="alert" className="character-record-notice">{error}</p>
      <button type="button" onClick={() => setAttempt((value) => value + 1)}>Tentar novamente</button>
    </>}
    {history?.executions.length === 0 && <p>Nenhuma ação registrada.</p>}
    {!!history?.executions.length && <ol>
      {history.executions.map((execution) => {
        const action = actions.find(({ key }) => key === execution.action_key);
        const resource = resources.find(({ key }) => key === action?.resource_key);
        const attribute = fields.find(({ key }) => key === execution.roll?.attribute_key);
        return <li key={execution.request_id}>
          <strong>{action?.label ?? execution.action_key}</strong>{' · '}
          <time dateTime={execution.executed_at}>
            {new Date(execution.executed_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
          </time>
          {execution.cost > 0 && <p>Consumo de {execution.cost}{resource ? ` de ${resource.label}` : ''}.</p>}
          {execution.target && <p>Alvo <strong>{execution.target.character_name}</strong></p>}
          {execution.roll && <ActionRollSummary roll={execution.roll} attributeLabel={attribute?.label} effects={effects} />}
          {execution.roll && shareTableId && <ShareActionRoll key={shareTableId}
            systemId={systemId} characterId={characterId} tableId={shareTableId} requestId={execution.request_id} />}
        </li>;
      })}
    </ol>}
    {cursor && <button type="button" className="character-record-refresh" onClick={() => setCursor(null)}>Mais recentes</button>}
    {history?.next_cursor && <button type="button" className="character-record-refresh"
      onClick={() => setCursor(history.next_cursor)}>Ver anteriores</button>}
  </div>;
}

export function CharacterSheetActions({ actions, abilities, resources, fields, effects, shareTableId, targetTable, ...context }: ActionContext & SheetActionCatalog & {
  abilities?: SheetAbilityDefinition[] | undefined;
  shareTableId: string | null;
  targetTable: VoiceTable | null;
}) {
  const [attribute, setAttribute] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [usageByAction, setUsageByAction] = useState<Map<string, ActionUsage>>(new Map());
  const [usesError, setUsesError] = useState(false);
  const [abilityError, setAbilityError] = useState(false);
  const [unlocked,setUnlocked] = useState<Set<string>>(new Set());
  const [availableActions, setAvailableActions] = useState<Set<string> | null>(null);
  const restricted = new Set([
    ...(abilities?.flatMap(({ action_keys }) => action_keys) ?? []),
    ...actions.filter(({ prerequisites }) => prerequisites?.length).map(({ key }) => key),
  ]);
  const hasRestricted = restricted.size > 0;
  const hasLimitedActions = actions.some(({ uses_per_rest }) => uses_per_rest !== undefined);
  const { systemId, characterId, refreshing } = context;

  useEffect(() => {
    if (!hasRestricted || refreshing) return;
    const controller = new AbortController();
    void getCharacterAbilities(systemId, characterId, controller.signal).then(({ available_action_keys, abilities:grants }) => {
      if (controller.signal.aborted) return;
      setUnlocked(new Set(grants?.filter(g=>g.active).map(g=>g.key)));
      setAvailableActions(new Set(available_action_keys));
      setAbilityError(false);
    }).catch(() => {
      if (controller.signal.aborted) return;
      setAvailableActions(null);
      setAbilityError(true);
    });
    return () => controller.abort();
  }, [systemId, characterId, hasRestricted, refreshing]);

  useEffect(() => {
    if (!hasLimitedActions || refreshing) return;
    const controller = new AbortController();
    let wake: ReturnType<typeof setTimeout> | undefined;
    async function loadUsage() {
      try {
        const { actions: usage } = await getCharacterActionUses(systemId, characterId, controller.signal);
        if (controller.signal.aborted) return;
        setUsageByAction(new Map(usage.map((entry) => [entry.key, entry])));
        setUsesError(false);
        const next = Math.min(...usage.map(({ recharge_remaining_seconds }) => recharge_remaining_seconds ?? Infinity));
        if (Number.isFinite(next)) wake = setTimeout(() => void loadUsage(), 1000 * next);
      } catch {
        if (controller.signal.aborted) return;
        setUsesError(true);
      }
    }
    void loadUsage();
    return () => { controller.abort(); clearTimeout(wake); };
  }, [systemId, characterId, refreshing, hasLimitedActions, historyRevision]);

  const available = actions.filter(({ key }) => !restricted.has(key) || availableActions?.has(key));
  const attributes = fields.filter(field => field.type === 'number' && field.access?.read !== 'master'
    && available.some(action => action.roll?.attribute_key === field.key));
  const selected = attributes.find(field => field.key === attribute);

  return <section className="character-record-sheet-section" aria-label="Ações do personagem">
    <details open className="character-record-collapsible">
      <summary><h2>Ações da ficha</h2><span className="character-record-count">{available.length}</span></summary>
      {!!attributes.length && <div className="character-record-accessories" role="group" aria-label="Filtrar rolagens por atributo">
        <button type="button" className="bifrost-tab" aria-pressed={!selected} onClick={() => setAttribute('')}>Todas as ações</button>
        {attributes.map(field => <button key={field.key} type="button" className="bifrost-tab"
          aria-pressed={selected?.key === field.key} onClick={() => setAttribute(field.key)}>{field.label}</button>)}
      </div>}
      {availableActions && !!abilities?.length && <details className="character-record-subdetails">
        <summary>Árvore de habilidades</summary>
        <ul>{abilities.map(ability=><li key={ability.key}>
          <strong>{ability.label} · {unlocked.has(ability.key)?'Ativa':'Bloqueada'}</strong>
          {ability.description && <p>{ability.description}</p>}
          <ul>
            {ability.prerequisites?.map((rule,i)=><li key={i}>
              {rule.kind==='level'?'Nível '+rule.minimum:rule.field_key+' · '+(rule.kind==='choice'?rule.value:'mínimo '+rule.minimum)}
            </li>)}
            {actions.filter(a=>ability.action_keys.includes(a.key) && availableActions.has(a.key)).map(a=><li key={a.key}>{a.label}</li>)}
          </ul>
        </li>)}</ul>
      </details>}
      {hasRestricted && abilityError && <p role="alert" className="character-record-notice">Não foi possível consultar as habilidades da ficha.</p>}
      {usesError && <p role="alert" className="character-record-notice">Não foi possível consultar os usos das ações.</p>}
      <div className="character-record-fields">
        {available.map((action) => <CharacterSheetAction key={action.key} action={action} {...context}
          hidden={!!selected && action.roll?.attribute_key !== selected.key}
          changeLabel={fields.find(field => field.key === action.field_change?.key && field.access?.read !== 'master')?.label}
          effects={effects}
          targetTable={targetTable}
          usage={usageByAction.get(action.key)}
          onExecuted={() => setHistoryRevision((value) => value + 1)}
          resource={resources.find(({ key }) => key === action.resource_key)}
          attributeLabel={fields.find(({ key }) => key === action.roll?.attribute_key)?.label} />)}
      </div>
      <details className="character-record-subdetails" onToggle={(event) => setHistoryOpen(event.currentTarget.open)}>
        <summary>Histórico de ações</summary>
        {historyOpen && <ActionHistory systemId={context.systemId} characterId={context.characterId} revision={historyRevision}
          actions={actions} resources={resources} fields={fields} effects={effects} shareTableId={shareTableId} />}
      </details>
    </details>
  </section>;
}
