'use client';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useState, type FormEvent } from 'react';
import type { CharacterSheetComponent, CharacterSheetDefinition, CharacterSheetStep } from '../../api';
import { CharacterSheetStepRenderer } from '../character-sheet/character-sheet-step-renderer';
import { availableOptions, characterSheetComponentIsVisible, pruneCharacterSheetValues } from '../character-sheet/conditions';
import './characters.css';

interface CharacterFormProps {
  definition: CharacterSheetDefinition;
  initialName?: string;
  initialAttributes?: Record<string, unknown>;
  submitLabel?: string;
  error?: string | null;
  saving?: boolean;
  onSubmit: (characterName: string, attributes: Record<string, unknown>) => void;
  onCancel: () => void;
}

type CreationPage =
  | { key: 'character_name'; kind: 'name' }
  | { key: string; kind: 'component'; step: CharacterSheetStep; component: CharacterSheetComponent }
  | { key: 'summary'; kind: 'summary' };

function isFilled(value: unknown): boolean {
  if (Array.isArray(value)) return value.length > 0;
  return value !== undefined && value !== null && String(value).trim().length > 0;
}

function summaryValue(component: CharacterSheetComponent, value: unknown): string {
  if (value === undefined || value === null || value === '') return '—';
  if (component.type === 'single_select') {
    const selected = Array.isArray(value) ? value : [value];
    return selected.map((selectedValue) => component.options.find((option) => (option.value ?? option.label) === selectedValue)?.label ?? String(selectedValue)).join(', ');
  }
  return String(value);
}

function validComponentValue(component: CharacterSheetComponent, value: unknown, values: Record<string, unknown>): boolean {
  if (!isFilled(value)) return !component.required || (component.type === 'single_select' && availableOptions(component, values).length === 0);
  if (component.type === 'number') return Number.isFinite(Number(value));
  if (component.type !== 'single_select') return typeof value === 'string' && value.trim().length > 0;
  const allowed = new Set(availableOptions(component, values).map((option) => option.value ?? option.label));
  if (component.selection_mode === 'multiple') {
    return Array.isArray(value) && value.length > 0 && value.every((item) => typeof item === 'string' && allowed.has(item)) && new Set(value).size === value.length;
  }
  return typeof value === 'string' && allowed.has(value);
}

export function CharacterForm({ definition, initialName = '', initialAttributes = {}, submitLabel = 'Criar personagem', error = null, saving = false, onSubmit, onCancel }: CharacterFormProps) {
  const [name, setName] = useState(initialName);
  const [values, setValues] = useState<Record<string, unknown>>(() => pruneCharacterSheetValues(definition, { ...initialAttributes }));
  const [activePageKey, setActivePageKey] = useState<CreationPage['key']>('character_name');
  const [pageError, setPageError] = useState('');
  const layoutMode = 'single_page';
  const visibleComponents = [...definition.steps].sort((a, b) => a.position - b.position)
    .flatMap((step) => [...step.components].sort((a, b) => a.position - b.position).filter((component) => component.type !== 'visual_composition').map((component) => ({ step, component })));
  const visibleSteps = [...definition.steps].sort((a, b) => a.position - b.position)
    .map((step) => ({
      ...step,
      components: [...step.components].sort((a, b) => a.position - b.position),
    }))
    .filter((step) => step.components.length > 0);
  const pages: CreationPage[] = [
    { key: 'character_name', kind: 'name' },
    ...visibleComponents.map(({ step, component }) => ({ key: `component:${component.key}`, kind: 'component' as const, step, component })),
    { key: 'summary', kind: 'summary' },
  ];
  const foundIndex = pages.findIndex((page) => page.key === activePageKey);
  const activePageIndex = foundIndex >= 0 ? foundIndex : 0;
  const page = pages[activePageIndex]!;

  function attributesForSubmit(): Record<string, unknown> {
    const attributes: Record<string, unknown> = {};
    for (const { step, component } of visibleComponents) {
      if (!characterSheetComponentIsVisible(step, component, values)) continue;
      const value = values[component.key];
      if (!isFilled(value)) continue;
      if (component.type === 'number') {
        attributes[component.key] = Number(value);
      } else if (component.type === 'single_select' && component.selection_mode === 'multiple' && Array.isArray(value)) {
        const available = new Set(availableOptions(component, values).map((option) => option.value ?? option.label));
        attributes[component.key] = value.filter((selected): selected is string => typeof selected === 'string' && available.has(selected));
      } else if (component.type === 'single_select') {
        const available = new Set(availableOptions(component, values).map((option) => option.value ?? option.label));
        if (typeof value === 'string' && available.has(value)) attributes[component.key] = value;
      } else {
        attributes[component.key] = typeof value === 'string' ? value.trim() : value;
      }
    }
    return attributes;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (layoutMode === 'single_page') {
      if (!name.trim()) {
        setPageError('Informe o nome do personagem.');
        return;
      }
      const missing = visibleComponents.find(({ step, component }) => characterSheetComponentIsVisible(step, component, values)
        && !validComponentValue(component, values[component.key], values));
      if (missing) {
        setPageError(`Preencha a informação obrigatória: ${missing.component.label}.`);
        return;
      }
      setPageError('');
      onSubmit(name.trim(), attributesForSubmit());
      return;
    }

    if (page.kind !== 'summary') {
      const missing = page.kind === 'name'
        ? !name.trim()
        : !validComponentValue(page.component, values[page.component.key], values);
      if (missing) {
        setPageError(page.kind === 'name' ? 'Informe o nome do personagem.' : `Preencha a informação obrigatória: ${page.component.label}.`);
        return;
      }
      setPageError('');
      setActivePageKey(pages[activePageIndex + 1]!.key);
      return;
    }

    const missing = visibleComponents.find(({ step, component }) => characterSheetComponentIsVisible(step, component, values)
      && !validComponentValue(component, values[component.key], values));
    if (missing) {
      const missingKey = `component:${missing.component.key}`;
      setActivePageKey(missingKey);
      setPageError(`Preencha a informação obrigatória: ${missing.component.label}.`);
      return;
    }
    setPageError('');
    onSubmit(name.trim(), attributesForSubmit());
  }

  function updateValue(key: string, value: unknown) {
    setValues((current) => pruneCharacterSheetValues(definition, { ...current, [key]: value }));
    setPageError('');
  }

  if (layoutMode === 'single_page') {
    return <form className="character-form character-wizard-form" onSubmit={submit}>
      <section className="character-creation-section" aria-labelledby="character-identity-title">
        <div className="character-creation-section-heading"><span aria-hidden="true">ᛗ</span><h2 id="character-identity-title">Quem é você?</h2></div>
        <label className="character-form-field"><span>Nome do personagem <span className="character-creation-required">*</span></span><input required aria-required="true" maxLength={80} placeholder="Como seu personagem se chama?" value={name} onChange={(event) => { setName(event.target.value); setPageError(''); }} /><small>O nome pelo qual sua história será lembrada.</small></label>
      </section>

      {visibleSteps.map((step, index) => <section className="character-creation-section" key={step.key} aria-labelledby={`character-step-${step.key}`}>
        <div className="character-creation-section-heading"><span aria-hidden="true">{['ᚱ', 'ᛟ', 'ᛉ'][index % 3]}</span><h2 id={`character-step-${step.key}`}>{step.label}</h2></div>
        <CharacterSheetStepRenderer step={step} values={values} onValueChange={updateValue} mode="entry" />
      </section>)}

      {pageError && <p role="alert" className="character-form-error">{pageError}</p>}
      {error && <p role="alert" className="character-form-error">{error}</p>}
      <div className="character-form-actions">
        <button type="submit" className="character-primary-button" disabled={saving}>{saving ? <BifrostLoading variant="inline" label="Salvando..." /> : submitLabel}</button>
        <button type="button" className="character-secondary-button" onClick={onCancel}>Cancelar</button>
      </div>
    </form>;
  }

  return <form className="character-form character-wizard-form" onSubmit={submit}>
    <div className="character-step-progress" aria-live="polite">
      <span>Página {activePageIndex + 1} de {pages.length}</span>
      <strong>{page.kind === 'name' ? 'Nome do personagem' : page.kind === 'summary' ? 'Resumo do personagem' : page.component.label}</strong>
      <progress value={activePageIndex + 1} max={pages.length} />
    </div>

    {page.kind === 'name' && <label className="character-form-field character-wizard-question"><span>Como seu personagem se chama?</span><input required aria-required="true" maxLength={80} autoFocus value={name} onChange={(event) => { setName(event.target.value); setPageError(''); }} /></label>}
    {page.kind === 'component' && <section className="character-wizard-question" aria-label={page.component.label}>
      <h2>{page.component.label}{page.component.required ? ' *' : ''}</h2>
      <CharacterSheetStepRenderer step={{ ...page.step, components: [page.component] }} values={values} onValueChange={updateValue} mode="entry" />
    </section>}
    {page.kind === 'summary' && <section className="character-wizard-summary" aria-labelledby="character-summary-title">
      <h2 id="character-summary-title">Confira as informações antes de criar</h2>
      <dl>
        <div><dt>Nome do personagem</dt><dd>{name || '—'}</dd></div>
        {visibleComponents.filter(({ step, component }) => characterSheetComponentIsVisible(step, component, values)).map(({ component }) => <div key={component.key}><dt>{component.label}</dt><dd>{summaryValue(component, values[component.key])}</dd></div>)}
      </dl>
    </section>}

    {pageError && <p role="alert" className="character-form-error">{pageError}</p>}
    {error && <p role="alert" className="character-form-error">{error}</p>}
    <div className="character-form-actions">
      <button type="button" className="character-secondary-button" onClick={() => {
        if (activePageIndex === 0) onCancel();
        else {
          setPageError('');
          setActivePageKey(pages[activePageIndex - 1]!.key);
        }
      }}>{activePageIndex === 0 ? 'Cancelar' : 'Voltar'}</button>
      {page.kind === 'summary'
        ? <button type="submit" className="character-primary-button" disabled={saving}>{saving ? <BifrostLoading variant="inline" label="Salvando..." /> : submitLabel}</button>
        : <button type="submit" className="character-primary-button">{page.kind === 'component' && activePageIndex === pages.length - 2 ? 'Revisar ficha' : 'Próxima etapa'}</button>}
    </div>
  </form>;
}
