'use client';

import { useState } from 'react';
import type { CharacterSheetComponent, CharacterSheetDefinition, SheetFieldControl, SheetReferenceSource } from '@rpg/contracts/http/sheets';
import { sheetReferenceOptions, sheetReferenceSources } from '@rpg/contracts/sheet-field-controls';
import { controlLabels } from './sheet-field-tools';

const sourceLabels = { actions: 'Ações', effects: 'Efeitos', resources: 'Recursos' };

export function SheetControlPalette({ definition, disabled, onAdd }: {
  definition: CharacterSheetDefinition;
  disabled: boolean;
  onAdd: (control: SheetFieldControl) => void;
}) {
  const [selected, setSelected] = useState<SheetReferenceSource>('resources');
  const sources = sheetReferenceSources.filter((source) => sheetReferenceOptions(definition, source).length > 0);
  const source = sources.includes(selected) ? selected : sources[0];
  return <>
    <button type="button" disabled={disabled} onClick={() => onAdd({ kind: 'checkbox' })}>{controlLabels.checkbox}</button>
    <button type="button" disabled={disabled} onClick={() => onAdd({ kind: 'repeater' })}>{controlLabels.repeater}</button>
    <label>Fonte das referências
      <select disabled={!source || disabled} value={source ?? ''} onChange={(event) => setSelected(event.target.value as SheetReferenceSource)}>
        {!source && <option value="">Cadastre uma ação, efeito ou recurso</option>}
        {sources.map((item) => <option key={item} value={item}>{sourceLabels[item]}</option>)}
      </select>
    </label>
    {(['reference', 'collection'] as const).map((kind) =>
      <button type="button" key={kind} disabled={!source || disabled} onClick={() => source && onAdd({ kind, source })}>
        {controlLabels[kind]}
      </button>)}
  </>;
}

export function SheetReferenceProperty({ definition, field, onChange }: {
  definition: CharacterSheetDefinition;
  field: CharacterSheetComponent;
  onChange: (patch: Partial<CharacterSheetComponent>) => void;
}) {
  const control = field.control;
  if (field.type !== 'single_select' || (control?.kind !== 'reference' && control?.kind !== 'collection')) return null;
  const sources = sheetReferenceSources.filter((source) => sheetReferenceOptions(definition, source).length > 0);
  function sync(source: SheetReferenceSource) {
    if (!control || !('source' in control) || !sources.includes(source)) return;
    const options = sheetReferenceOptions(definition, source);
    const allowed = new Set(options.map(({ value }) => value));
    const initial = field.default_value;
    const default_value = source !== control.source ? undefined
      : Array.isArray(initial) ? initial.filter((value) => allowed.has(value))
      : typeof initial === 'string' && allowed.has(initial) ? initial : undefined;
    onChange({ control: { kind: control.kind, source }, options, default_value });
  }
  return <>
    <label>Fonte deste campo
      <select disabled={!sources.length} value={control.source} onChange={(event) => sync(event.target.value as SheetReferenceSource)}>
        {!sources.includes(control.source) && <option value={control.source}>{sourceLabels[control.source]} (vazia)</option>}
        {sources.map((source) => <option key={source} value={source}>{sourceLabels[source]}</option>)}
      </select>
    </label>
    <button type="button" disabled={!sources.includes(control.source)} onClick={() => sync(control.source)}>Atualizar referências</button>
  </>;
}
