'use client';
import {resolveSheetPreview} from '../character-sheet/expressions';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useCreationExit } from '../shell/use-editor-navigation';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { isSheetRepeaterValue, normalizeSheetRepeater } from '@rpg/contracts/sheet-field-controls';
import type { CharacterSheetComponent, CharacterSheetDefinition } from '../../api';
import { CharacterSheetStepRenderer } from '../character-sheet/character-sheet-step-renderer';
import { availableOptions, pruneCharacterSheetValues } from '../character-sheet/conditions';
import { sheetViewSteps } from '../character-sheet/sheet-views';
import { classDieAdjustment, creationAnswerError, creationBudgetCost, creationRollBonus } from '@rpg/contracts/sheet-creation';
import type { CreationRollResult, CreationRollSubmission } from '@rpg/contracts/http/creation';
import { creationRollKey, CreationRollControl, useCreationRolls, type CreationRollScope } from './creation-rolls';
import { creationStepPages, RollPage, type StepPage } from './roll-pages';
import './characters.css';

interface CharacterFormProps {
  definition: CharacterSheetDefinition;
  initialName?: string;
  initialAttributes?: Record<string, unknown>;
  submitLabel?: string;
  error?: string | null;
  saving?: boolean;
  rollScope?: CreationRollScope | undefined;
  preview?: boolean;
  onSubmit: (characterName: string, attributes: Record<string, unknown>, template?: string, rolls?: CreationRollSubmission) => void;
  onCancel: () => void;
}

type CreationPage =
  | { key: 'character_name'; kind: 'name' }
  | StepPage
  | { key: 'summary'; kind: 'summary' };

function isFilled(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && String(value).trim().length > 0;
}

export function summaryValue(component: CharacterSheetComponent, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (component.control?.kind === 'repeater') return normalizeSheetRepeater(String(value)).split('\n').join(', ');
  if (component.type === 'single_select') {
    const selected = Array.isArray(value) ? value : [value];
    return selected.map((selectedValue) => component.options.find((option) => (option.value ?? option.label) === selectedValue)?.label ?? String(selectedValue)).join(', ');
  }
  return String(value);
}

function validComponentValue(component: CharacterSheetComponent, value: unknown, values: Record<string, unknown>): boolean {
  if (!isFilled(value)) return !component.required || (component.type === 'single_select' && availableOptions(component, values).length === 0);
  if (component.control?.kind === 'repeater') return typeof value === 'string' && isSheetRepeaterValue(normalizeSheetRepeater(value));
  if (component.type === 'number') return Number.isFinite(Number(value));
  if (component.type !== 'single_select') return typeof value === 'string' && value.trim().length > 0;
  const allowed = new Set(availableOptions(component, values).map((option) => option.value ?? option.label));
  if (component.selection_mode === 'multiple') {
    return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && allowed.has(item)) && new Set(value).size === value.length;
  }
  return typeof value === 'string' && allowed.has(value);
}

export function CharacterForm({ definition, initialName = '', initialAttributes = {}, submitLabel = 'Criar personagem', error = null, saving = false, rollScope, preview = false, onSubmit, onCancel }: CharacterFormProps) {
  const [name, setName] = useState(initialName);
  const [templateKey, setTemplateKey] = useState('');
  const [creationError, setCreationError] = useState('');
  const [rawValues, setValues] = useState<Record<string, unknown>>(() => pruneCharacterSheetValues(definition, { ...initialAttributes }));
  const [initialValues] = useState(rawValues);
  const rules = definition.creation?.rolls ?? [];
  const rolls = useCreationRolls(rollScope);
  const submission = useRef<{ input: string; requestId: string } | null>(null);
  const answers = { ...rawValues };
  const choices = { ...answers };
  for (const step of definition.steps) for (const field of step.components) {
    if (field.type === 'single_select' && !Object.hasOwn(choices, field.key)) choices[field.key] = field.default_value;
  }
  const results: Record<string, CreationRollResult> = {};
  for (const rule of rules) {
    const { field_key } = rule;
    const choice = rule.dice_by_choice && choices[rule.dice_by_choice.field_key];
    const roll = rolls.draft?.results[creationRollKey(field_key, typeof choice === 'string' ? choice : undefined)];
    if (roll) {
      results[field_key] = roll;
      answers[field_key] = roll.total + creationRollBonus(rule, choices);
    } else delete answers[field_key];
  }
  // Resolve ordinary rolls and choice bonuses before modifiers that read those attributes.
  const adjustments = new Map<string, number>();
  for (const { field_key, dice_by_choice } of rules) {
    if (!dice_by_choice?.adjustment) continue;
    try {
      const amount = classDieAdjustment(dice_by_choice.adjustment, definition.steps.flatMap(s => s.components),
        definition.modifiers ?? [], answers);
      adjustments.set(field_key, amount);
      if (results[field_key]) answers[field_key] = Math.max(1, Number(answers[field_key]) + amount);
    } catch {
      delete results[field_key];
      delete answers[field_key];
    }
  }
  const { values, error: calculationError } = resolveSheetPreview(definition, answers);
  const [activePageKey, setActivePageKey] = useState<CreationPage['key']>('character_name');
  const [direction, setDirection] = useState(1);
  const [nameError, setNameError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const nameErrorId = useId();
  const layoutMode = definition.creation ? 'step_by_step' : definition.layout_mode ?? 'single_page';
  const creationSteps = sheetViewSteps(definition, 'creation', values);
  const submissionComponents = creationSteps.flatMap((step) => step.components.filter((component) =>
    component.type !== 'visual_composition').map((component) => ({ step, component })));
  const calculated = submissionComponents.filter(({ component }) => component.type === 'number' && component.formula);
  const calculatedKeys = new Set(calculated.map(({ component }) => component.key));
  const visibleComponents = submissionComponents.filter(({ component }) => !calculatedKeys.has(component.key));
  const visibleSteps = creationSteps.flatMap(step => {
    const components = step.components.filter(field => !calculatedKeys.has(field.key));
    return components.length || step.elements?.length ? [{ ...step, components }] : [];
  });
  const readOnlyFields = new Set(submissionComponents.flatMap(({ component }) =>
    component.access && !['creation', 'player'].includes(component.access.write) ? [component.key] : []));
  const pages: CreationPage[] = [
    { key: 'character_name', kind: 'name' },
    // A class may move to a later step after the resource has been configured.
    ...visibleSteps.flatMap(step => creationStepPages(step, rules))
      .sort((a, b) => Number(!!a.roll?.dice_by_choice) - Number(!!b.roll?.dice_by_choice)),
    { key: 'summary', kind: 'summary' },
  ];
  const foundIndex = pages.findIndex((page) => page.key === activePageKey);
  const activePageIndex = foundIndex >= 0 ? foundIndex : Math.max(0, pages.findIndex(item =>
    item.kind === 'step' && item.step.key === activePageKey.split(':')[1]));
  const page = pages[activePageIndex]!;
  const activeRoll = page.kind === 'step' ? page.roll : undefined;
  const ready = !saving && !rolls.busy && !rolls.pendingField;
  const canAdvance = ready && (!activeRoll || !!results[activeRoll.field_key]);
  const next = pages[activePageIndex + 1];
  const rollPages = pages.filter(item => item.kind === 'step' && item.roll);

  const form = useRef<HTMLFormElement>(null);
  const dirty = !preview && (name !== initialName || !!templateKey || JSON.stringify(rawValues) !== JSON.stringify(initialValues));
  const exit = useCreationExit(dirty, !preview && !ready, onCancel);
  const [validation, setValidation] = useState(0);
  useEffect(() => {
    if (preview || page.kind === 'name') return;
    form.current?.querySelector<HTMLElement>('[data-step-title]')?.focus();
  }, [page.key, page.kind, preview]);
  useEffect(() => {
    if (!validation) return;
    const invalid = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (invalid) invalid.focus();
    else form.current?.querySelector<HTMLElement>('[role="alert"]')?.focus();
  }, [validation]);
  useEffect(() => {
    if (error || rolls.error) form.current?.querySelector<HTMLElement>('[data-submit-error]')?.focus();
  }, [error, rolls.error]);

  function back() {
    if (saving || (activeRoll && !ready)) return;
    if (!activePageIndex) return exit.requestExit();
    setDirection(-1);
    setFieldErrors({});
    setActivePageKey(pages[activePageIndex - 1]!.key);
  }

  function renderRoll(component: CharacterSheetComponent) {
    const rule = rules.find(({ field_key }) => field_key === component.key);
    if (!rule) return null;
    const spinning = rolls.spinning === rule.field_key;
    const mapping = rule.dice_by_choice;
    const selected = mapping?.options.find(item => item.option === values[mapping.field_key]);
    const source = visibleComponents.find(({ component }) => component.key === mapping?.field_key)?.component;
    if (mapping && !selected) return <p role="alert">Volte e escolha uma opção em {source?.label ?? 'Classe'} para rolar.</p>;
    const adjustment = adjustments.get(rule.field_key);
    if (mapping?.adjustment && adjustment === undefined) return <p role="alert">Volte e preencha o atributo do modificador para rolar.</p>;
    const key = creationRollKey(rule.field_key, selected?.option);
    const resolved = selected ? { ...rule, faces: selected.faces } : rule;
    return <>
      {selected && source?.type === 'single_select' && <p>
        {source.options.find(o => (o.value ?? o.label) === selected.option)?.label} · d{selected.faces}.
        {adjustment !== undefined && <> Modificador {adjustment >= 0 ? '+' : ''}{adjustment}. Mínimo de 1. </>}
        Cada opção guarda sua própria rolagem.
      </p>}
      <CreationRollControl rule={resolved} spinning={spinning}
      onReveal={rolls.hasSavedRoll(key) ? () => rolls.reveal(key) : undefined}
      result={spinning ? undefined : results[rule.field_key]}
      final={values[rule.result_key ?? rule.field_key]}
      disabled={saving || rolls.busy || (rolls.pendingField !== undefined && rolls.pendingField !== rule.field_key)
        || (!preview && !rolls.draft)} onRoll={() => void rolls.roll(resolved, selected?.option)} />
    </>;
  }

  function attributesForSubmit(): Record<string, unknown> {
    const attributes: Record<string, unknown> = {};
    const preset = definition.creation?.templates?.find(({ key }) => key === templateKey)?.values;
    for (const { component } of submissionComponents) {
      if (readOnlyFields.has(component.key)) continue;
      if (rollScope && rules.some(({ field_key, result_key }) => field_key === component.key || result_key === component.key)) continue;
      const value = values[component.key];
      if (!isFilled(value)) {
        if (preset && Object.hasOwn(preset, component.key)) attributes[component.key] = null;
        continue;
      }
      if (component.type === 'number') {
        attributes[component.key] = Number(value);
      } else if (component.type === 'single_select' && component.selection_mode === 'multiple' && Array.isArray(value)) {
        const available = new Set(availableOptions(component, values).map((option) => option.value ?? option.label));
        attributes[component.key] = value.filter((selected): selected is string => typeof selected === 'string' && available.has(selected));
      } else if (component.type === 'single_select') {
        const available = new Set(availableOptions(component, values).map((option) => option.value ?? option.label));
        if (typeof value === 'string' && available.has(value)) attributes[component.key] = value;
      } else if (component.control?.kind === 'repeater' && typeof value === 'string') {
        attributes[component.key] = normalizeSheetRepeater(value);
      } else {
        attributes[component.key] = typeof value === 'string' ? value.trim() : value;
      }
    }
    return attributes;
  }

  function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!canAdvance) return;
    const validateAll = layoutMode === 'single_page' || page.kind === 'summary';
    const invalidName = (validateAll || page.kind === 'name')
      ? !name.trim() ? 'Informe o nome do personagem.' : name.trim().length > 80 ? 'Use até 80 caracteres no nome do personagem.' : ''
      : '';
    const candidates = validateAll ? visibleComponents : page.kind === 'step'
      ? visibleComponents.filter(({ component }) => page.step.components.includes(component)) : [];
    const errors: Record<string, string> = {};
    for (const { component } of candidates) {
      if (rules.some(({ field_key }) => field_key === component.key) && !results[component.key]) {
        errors[component.key] = `Role os dados de ${component.label}.`;
        continue;
      }
      if (validComponentValue(component, values[component.key], values)) continue;
      errors[component.key] = !isFilled(values[component.key]) && component.required
        ? `Preencha a informação obrigatória: ${component.label}.`
        : `Informe um valor válido para ${component.label}.`;
    }
    setValidation(count => count + 1);
    setNameError(invalidName);
    setFieldErrors(errors);
    if (invalidName || Object.keys(errors).length) {
      if (layoutMode === 'step_by_step' && page.kind === 'summary') {
        const invalid = visibleComponents.find(({ component }) => errors[component.key]);
        const target = pages.find(item => item.kind === 'step' && invalid &&
          (item.step.components.includes(invalid.component) || item.roll?.result_key === invalid.component.key));
        setActivePageKey(invalidName ? 'character_name' : target?.key ?? 'summary');
      }
      return;
    }
    if (validateAll && calculationError) return;
    if (validateAll) {
      const error = creationAnswerError(definition.creation, values);
      setCreationError(error ?? '');
      if (!error) {
        const attributes = attributesForSubmit();
        if (rollScope && rolls.draft) {
          const { draft_id, revision } = rolls.draft;
          const input = JSON.stringify([name.trim(), attributes, templateKey, draft_id, revision]);
          if (submission.current?.input !== input) submission.current = { input, requestId: crypto.randomUUID() };
          onSubmit(name.trim(), attributes, templateKey || undefined, { draft_id, revision, request_id: submission.current.requestId });
        } else if (templateKey) onSubmit(name.trim(), attributes, templateKey);
        else onSubmit(name.trim(), attributes);
      }
    }
    else if (next) {
      setDirection(1);
      setActivePageKey(next.key);
    }
  }

  function updateValue(key: string, value: unknown) {
    setCreationError('');
    setValues((current) => pruneCharacterSheetValues(definition, { ...current, [key]: value }));
    setFieldErrors((current) => { const next = { ...current }; delete next[key]; return next; });
  }

  function selectTemplate(key: string) {
    const model = definition.creation?.templates?.find((template) => template.key === key);
    setTemplateKey(key);
    setCreationError('');
    setValues(pruneCharacterSheetValues(definition, { ...initialAttributes, ...model?.values }));
  }

  const calculationPreview = preview && calculated.length > 0 && <details className="character-wizard-summary">
    <summary>Conferir cálculos</summary>
    <dl>{calculated.map(({ component }) => <div key={component.key}>
      <dt>{component.label}</dt>
      <dd><output aria-label={component.label}>{summaryValue(component, values[component.key])}</output></dd>
    </div>)}</dl>
  </details>;
  if (layoutMode === 'single_page') {
    return <form ref={form} className="character-form character-wizard-form" onSubmit={submit} noValidate>{exit.confirmation}{calculationError&&<p role="alert">{calculationError}</p>}
      <section className="character-creation-section" aria-labelledby="character-identity-title">
        <div className="character-creation-section-heading"><span aria-hidden="true">ᛗ</span><h2 id="character-identity-title">Quem é você?</h2></div>
        <label className="character-form-field"><span>Nome do personagem <span className="character-creation-required">*</span></span><input required aria-required="true" aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? nameErrorId : undefined} maxLength={80} placeholder="Como seu personagem se chama?" value={name} onChange={(event) => { setName(event.target.value); setNameError(''); }} /><small>O nome pelo qual sua história será lembrada.</small>{nameError && <span id={nameErrorId} role="alert" className="character-sheet-field-error">{nameError}</span>}</label>
      </section>

      {visibleSteps.map((step, index) => <section className="character-creation-section" key={step.key} aria-labelledby={`character-step-${step.key}`}>
        <div className="character-creation-section-heading"><span aria-hidden="true">{['ᚱ', 'ᛟ', 'ᛉ'][index % 3]}</span><h2 id={`character-step-${step.key}`}>{step.label}</h2></div>
        <CharacterSheetStepRenderer step={step} values={values} onValueChange={updateValue} mode="entry" errors={fieldErrors} readOnlyFields={readOnlyFields} />
      </section>)}
      {calculationPreview}

      {error && <p data-submit-error tabIndex={-1} role="alert" className="character-form-error">{error}</p>}
      <div className="character-form-actions">
        <button type="submit" className="character-primary-button" disabled={saving}>{saving ? <BifrostLoading variant="inline" label="Salvando..." /> : submitLabel}</button>
        <button type="button" className="character-secondary-button" onClick={exit.requestExit} disabled={saving}>Cancelar</button>
      </div>
    </form>;
  }

  return <form ref={form} className="character-form character-wizard-form" onSubmit={submit} noValidate>{exit.confirmation}
    {!activeRoll && <div className="character-step-progress" aria-live="polite">
      <span>Página {activePageIndex + 1} de {pages.length}</span>
      <strong data-step-title tabIndex={-1}>{page.kind === 'name' ? 'Nome do personagem' : page.kind === 'summary' ? 'Resumo do personagem' : page.step.label}</strong>
      <progress value={activePageIndex + 1} max={pages.length} />
    </div>}

    {page.kind === 'name' && <label className="character-form-field character-wizard-question"><span>Como seu personagem se chama?</span><input required aria-required="true" aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? nameErrorId : undefined} maxLength={80} autoFocus value={name} onChange={(event) => { setName(event.target.value); setNameError(''); }} />{nameError && <span id={nameErrorId} role="alert" className="character-sheet-field-error">{nameError}</span>}</label>}
    {page.kind === 'name' && !!definition.creation?.templates?.length && <label className="character-form-field">
      <span>Modelo de criação</span><select value={templateKey} onChange={(event) => selectTemplate(event.target.value)}>
        <option value="">Sem modelo</option>
        {definition.creation.templates.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>}
    {page.kind === 'step' && activeRoll && <RollPage key={page.key} label={page.step.label}
      index={rollPages.indexOf(page) + 1} count={rollPages.length} busy={!ready}
      nextLabel={next?.kind === 'summary' ? 'Revisar ficha' : next?.kind === 'step' && next.roll ? 'Próximo atributo' : 'Próxima etapa'}
      ready={canAdvance} back={back} forward={() => submit()} direction={direction}>
      {renderRoll(page.step.components[0]!)}
      {fieldErrors[activeRoll.field_key] && <p role="alert">{fieldErrors[activeRoll.field_key]}</p>}
    </RollPage>}
    {page.kind === 'step' && !activeRoll && <section className="character-wizard-question" aria-label={page.step.label}>
      <h2>{page.step.label}</h2>
      <CharacterSheetStepRenderer step={page.step} values={values} onValueChange={updateValue} mode="entry" errors={fieldErrors} readOnlyFields={readOnlyFields} />
    </section>}
    {page.kind !== 'name' && !activeRoll && definition.creation?.budgets?.map((budget) => {
      const cost = creationBudgetCost(budget, values);
      return <p key={budget.key} aria-live="polite">{budget.label} · {cost === undefined ? 'Confira os limites dos atributos' : `${cost} de ${budget.points} pontos`}</p>;
    })}
    {page.kind === 'step' && definition.creation?.groups?.map((group) => {
      const field = page.step.components.find(({ key }) => key === group.field_key);
      return field && <p key={group.field_key}>{field.label} · selecione de {group.minimum} a {group.maximum} opções.</p>;
    })}
    {page.kind === 'summary' && <section className="character-wizard-summary" aria-labelledby="character-summary-title">
      <h2 id="character-summary-title">Confira as informações antes de criar</h2>
      <dl>
        <div><dt>Nome do personagem</dt><dd>{name || '—'}</dd></div>
        {visibleComponents.map(({ component }) => <div key={component.key}><dt>{component.label}</dt><dd>{summaryValue(component, values[component.key])}</dd></div>)}
      </dl>
    </section>}

    {!activeRoll && calculationPreview}
    {page.kind === 'summary' && calculationError && <p tabIndex={-1} role="alert" className="character-form-error">{calculationError}</p>}
    {creationError && <p tabIndex={-1} role="alert" className="character-form-error">{creationError}</p>}
    {rules.length > 0 && !preview && !rollScope && <p role="alert">Atualize a página para carregar a versão publicada da ficha.</p>}
    {rolls.error && <p data-submit-error tabIndex={-1} role="alert" className="character-form-error">{rolls.error}</p>}
    {rolls.error && !rolls.draft && <button type="button" className="character-secondary-button" onClick={rolls.reload}>Consultar rolagens novamente</button>}
    {error && <p data-submit-error tabIndex={-1} role="alert" className="character-form-error">{error}</p>}
    {!activeRoll && <div className="character-form-actions">
      <button type="button" className="character-secondary-button" disabled={saving}
        onClick={back}>{activePageIndex === 0 ? 'Cancelar' : 'Voltar'}</button>
      {page.kind === 'summary'
        ? <button type="submit" className="character-primary-button" disabled={saving || rolls.busy || !!rolls.pendingField}>{saving ? <BifrostLoading variant="inline" label="Salvando..." /> : definition.creation?.requires_approval && submitLabel === 'Criar personagem' ? 'Enviar para aprovação' : submitLabel}</button>
        : <button type="submit" className="character-primary-button" disabled={!canAdvance}>
          {next?.kind === 'summary' ? 'Revisar ficha' : 'Próxima etapa'}
        </button>}
    </div>}
  </form>;
}
