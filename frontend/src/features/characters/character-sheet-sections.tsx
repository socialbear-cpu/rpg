'use client';

import { useState, type ReactNode } from 'react';
import type { CharacterSheetComponent, CharacterSheetStep } from '@rpg/contracts/http/sheets';
import { sheetVisualElementCompositionKey } from '../character-sheet/composition';
import './characters.css';

type ValueField = Exclude<CharacterSheetComponent, { type: 'visual_composition' }>;

export function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'Não preenchido';
  if (Array.isArray(value)) return value.map(displayValue).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

function selectedOptionLabels(component: Extract<CharacterSheetComponent, { type: 'single_select' }>, value: unknown) {
  const selectedValues = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : typeof value === 'string' ? [value] : [];
  const matches = selectedValues.map((selected) => component.options.find((option) => (option.value ?? option.label) === selected));
  const rendered = matches.flatMap((option, index) => option
    ? [{ label: option.label, description: option.description, imageUrl: safeImageUrl(option.image_url) }]
    : selectedValues[index] ? [{ label: selectedValues[index]!, description: undefined, imageUrl: null }] : []);
  return rendered.length > 0 ? rendered : [{ label: 'Não preenchido', description: undefined, imageUrl: null }];
}

function CharacterSheetValue({ component, value, modifier }: {
  component: Exclude<CharacterSheetComponent, { type: 'visual_composition' }>;
  value: unknown;
  modifier: number | undefined;
}) {
  if (component.control?.kind === 'repeater' && typeof value === 'string' && value !== '') {
    return <ul>{value.split('\n').map((item, index) => <li key={index}>{item}</li>)}</ul>;
  }
  if (component.type === 'single_select') {
    return <div className="character-record-selected-options">{selectedOptionLabels(component, value).map((option, index) =>
      <div className="character-record-selected-option" key={`${option.label}-${index}`}>
        {option.imageUrl && <img src={option.imageUrl} alt="" />}
        <div><strong>{option.label}</strong>{option.description && <p>{option.description}</p>}</div>
      </div>)}</div>;
  }
  return <>
    <p className={`character-record-value${component.type === 'long_text' ? ' is-long' : ''}`}>{displayValue(value)}</p>
    {component.type === 'number' && typeof value === 'number' && modifier !== undefined
      && <p>Valor efetivo <strong>{value + modifier}</strong></p>}
  </>;
}

function SheetArt({ step, compositionKey, excludeCompositions = [] }: { step: CharacterSheetStep; compositionKey?: string; excludeCompositions?: string[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const elements = step.elements ?? [];
  if (elements.length === 0) return null;
  const compositions = compositionKey ? [compositionKey] : [...new Set(elements.map((element) => sheetVisualElementCompositionKey(step, element)))]
    .filter((key): key is string => key !== undefined && !excludeCompositions.includes(key));
  if (compositions.length === 0) return null;
  return <>{compositions.map((compositionKey, index) => <div key={compositionKey} className={`character-record-sheet-art-frame${expanded === compositionKey ? ' is-expanded' : ''}`}>
    <button type="button" className="character-record-refresh" aria-expanded={expanded === compositionKey} onClick={() => setExpanded(value => value === compositionKey ? null : compositionKey)}>{expanded === compositionKey ? 'Reduzir composição' : 'Ampliar composição'}</button>
    <div className="character-record-sheet-art" aria-label={`Composição visual ${index + 1}: ${step.label}`}>
    {elements.filter((element) => sheetVisualElementCompositionKey(step, element) === compositionKey).map((element) => <div key={element.key} className="character-record-sheet-art-element" style={{
      left: `${element.x}%`, top: `${element.y}%`, width: `${element.width}%`, height: `${element.height}%`,
      transform: `rotate(${element.rotation}deg)`,
    }}>
      {element.type === 'text' ? element.text : <img src={element.image_url} alt={element.description || 'Imagem da ficha'} />}
    </div>)}
    </div>
  </div>)}</>;
}

export function CharacterSheetSections({ steps, values, modifiers, renderEditor }: {
  steps: CharacterSheetStep[];
  values: Record<string, unknown>;
  modifiers?: ReadonlyMap<string, number> | undefined;
  renderEditor?: (component: ValueField, step: CharacterSheetStep) => ReactNode;
}) {
  return steps.map((step) => <section className="character-record-sheet-section" key={step.key} aria-label={step.label}>
    <header><h2>{step.label}</h2></header>
    <SheetArt step={step} excludeCompositions={step.components.flatMap((component) =>
      component.type === 'visual_composition' ? [component.composition_key] : [])} />
    <div className="character-record-fields">
      {step.components.map((component) => <article
        className={`character-record-field width-${component.width}${component.type === 'visual_composition' ? ' character-record-visual-field' : ''}`}
        key={component.key}>
        <h3>{component.label}</h3>
        {component.type === 'visual_composition'
          ? <SheetArt step={step} compositionKey={component.composition_key} />
          : <>
            <CharacterSheetValue component={component} value={values[component.key]} modifier={modifiers?.get(component.key)} />
            {renderEditor?.(component, step)}
          </>}
      </article>)}
    </div>
  </section>);
}
