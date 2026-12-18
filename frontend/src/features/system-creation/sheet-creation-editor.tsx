'use client';

import { useState, type ReactNode } from 'react';
import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { isCreationField } from '@rpg/contracts/sheet-creation';
import { getSheetImpact } from '../../api/sheets';

type EditorProps<K extends 'creation' | 'milestones'> = {
  systemId: string;
  definition: CharacterSheetDefinition;
  onChange: (value: CharacterSheetDefinition[K]) => void;
};

function RulesEditor<K extends 'creation' | 'milestones'>({
  systemId, definition, onChange, field, title, label, submit, children,
}: EditorProps<K> & {field:K; title:string; label:string; submit:string; children:ReactNode}) {
  const [text, setText] = useState(() => definition[field] ? JSON.stringify(definition[field], null, 2) : '');
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState('');

  async function apply() {
    if (!text.trim()) {
      onChange(undefined);
      return;
    }
    setError('');
    let configuration: CharacterSheetDefinition[K];
    try {
      configuration = JSON.parse(text);
    } catch {
      setError('Informe uma configuração JSON válida.');
      return;
    }
    setValidating(true);
    try {
      await getSheetImpact(systemId, { ...definition, [field]: configuration });
      onChange(configuration);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível validar as regras.');
    } finally {
      setValidating(false);
    }
  }

  return <details className="card">
    <summary>{title}</summary>
    <label>{label}<textarea value={text} disabled={validating} maxLength={64000}
      onChange={(event) => setText(event.target.value)} /></label>
    <button type="button" disabled={validating} onClick={() => void apply()}>{validating ? 'Validando…' : submit}</button>
    {field==='creation'&&definition.creation&&<button type="button" disabled={validating}
      onClick={() => onChange(undefined)}>Remover regras de criação</button>}
    {error && <p role="alert">{error}</p>}
    <details>
      <summary>Formato e chaves disponíveis</summary>
      {children}
    </details>
  </details>;
}

export function SheetCreationEditor(props: EditorProps<'creation'>) {
  const fields = props.definition.steps.flatMap(({ components }) => components).filter(isCreationField);
  return <RulesEditor {...props} field="creation" title="Regras de criação" label="Configuração de criação (JSON)" submit="Validar e aplicar regras">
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
  </RulesEditor>;
}

export function SheetMilestoneEditor(props: EditorProps<'milestones'>) {
  const {definition}=props;
  const fields=definition.steps.flatMap(({components})=>components).filter((field)=>field.type==='number'&&!field.formula&&field.access?.write==='evolution');
  return <RulesEditor {...props} field="milestones" title="Marcos de evolução" label="Configuração de marcos (JSON)" submit="Validar e aplicar marcos">
      <pre>{'[{"key":"trilha","label":"Escolher trilha","level":2,"choices":[{"key":"batedor","label":"Batedor","attributes":{"agilidade":1}}]}]'}</pre>
      <p>Sem <code>level</code>, o marco narrativo precisa de aprovação. Use <code>requires_approval</code> para pedir revisão em um nível.</p>
      <p><code>after</code> referencia <code>milestone_key</code> e <code>choice_key</code> anteriores. As recompensas aceitam <code>attributes</code>, <code>resources</code> e <code>ability_keys</code>.</p>
      <ul>{[...fields,...definition.resources??[],...definition.abilities??[]].map(({ key,label },index)=><li key={index}>{label} <code>{key}</code></li>)}</ul>
  </RulesEditor>;
}
