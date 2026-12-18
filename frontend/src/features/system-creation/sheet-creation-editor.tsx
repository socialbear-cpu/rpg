'use client';

import { useState } from 'react';
import type { SheetCreation } from '@rpg/contracts/http/creation';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { isCreationField } from '@rpg/contracts/sheet-creation';
import { getSheetImpact } from '../../api/sheets';

export function SheetCreationEditor({ systemId, definition, onChange }: {
  systemId: string;
  definition: CharacterSheetDefinition;
  onChange: (creation: SheetCreation | undefined) => void;
}) {
  const [text, setText] = useState(() => definition.creation ? JSON.stringify(definition.creation, null, 2) : '');
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState('');
  const fields = definition.steps.flatMap(({ components }) => components).filter(isCreationField);

  async function apply() {
    if (!text.trim()) {
      onChange(undefined);
      return;
    }
    setError('');
    let creation: SheetCreation;
    try {
      creation = JSON.parse(text);
    } catch {
      setError('Informe um objeto JSON válido.');
      return;
    }
    setValidating(true);
    try {
      await getSheetImpact(systemId, { ...definition, creation });
      onChange(creation);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível validar as regras de criação.');
    } finally {
      setValidating(false);
    }
  }

  return <details className="card">
    <summary>Regras de criação</summary>
    <label>Configuração de criação (JSON)<textarea value={text} disabled={validating} maxLength={64000}
      onChange={(event) => setText(event.target.value)} /></label>
    <button type="button" disabled={validating} onClick={() => void apply()}>{validating ? 'Validando…' : 'Validar e aplicar regras'}</button>
    {definition.creation && <button type="button" disabled={validating} onClick={() => onChange(undefined)}>Remover regras de criação</button>}
    {error && <p role="alert">{error}</p>}
    <details>
      <summary>Formato e chaves disponíveis</summary>
      <p><code>budgets</code> define orçamentos de atributos, <code>groups</code> limita listas de múltipla seleção,
        <code>templates</code> preenche valores iniciais e <code>requires_approval</code> ativa a fila do mestre.</p>
      <pre>{JSON.stringify({
        budgets: [{ key: 'atributos', label: 'Atributos', points: 6, fields: [{ field_key: 'forca', minimum: 0, maximum: 3, costs: [1, 2, 3] }] }],
        groups: [{ field_key: 'talentos', minimum: 1, maximum: 2, options: [{ value: 'escalada',
          prerequisites: [{ kind: 'attribute', field_key: 'forca', minimum: 2 }] }] }],
        templates: [{ key: 'batedor', label: 'Batedor', values: { forca: 2 }, grants: { ability_keys: ['rastrear'] } }],
        requires_approval: true,
      }, null, 2)}</pre>
      <p>As concessões aceitam <code>ability_keys</code>, <code>effect_keys</code> e <code>items</code> com <code>item_id</code> e <code>quantity</code>.
        Para exigir uma escolha, use <code>kind</code> igual a <code>choice</code>, <code>field_key</code> e <code>value</code>.</p>
      <ul>{fields.map((field) => <li key={field.key}>{field.label} <code>{field.key}</code>
        {field.type === 'single_select' && <span> ({field.options.map((option) => option.value ?? option.label).join(', ')})</span>}
      </li>)}</ul>
    </details>
  </details>;
}
