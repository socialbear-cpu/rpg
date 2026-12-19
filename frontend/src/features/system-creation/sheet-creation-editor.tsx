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
      <p><a href={`/ajuda/regras-da-ficha.html#${field}`} target="_blank" rel="noopener noreferrer">Consultar formato e exemplos</a></p>
      {children}
    </details>
  </details>;
}

export function SheetCreationEditor(props: EditorProps<'creation'>) {
  const fields = props.definition.steps.flatMap(({ components }) => components).filter(isCreationField);
  return <RulesEditor {...props} field="creation" title="Regras de criação" label="Configuração de criação (JSON)" submit="Validar e aplicar regras">
      <ul>{fields.map((field) => <li key={field.key}>{field.label} <code>{field.key}</code>
        {field.type === 'single_select' && <span> ({field.options.map((option) => option.value ?? option.label).join(', ')})</span>}
      </li>)}</ul>
  </RulesEditor>;
}

export function SheetMilestoneEditor(props: EditorProps<'milestones'>) {
  const {definition}=props;
  const fields=definition.steps.flatMap(({components})=>components).filter((field)=>field.type==='number'&&!field.formula&&field.access?.write==='evolution');
  return <RulesEditor {...props} field="milestones" title="Marcos de evolução" label="Configuração de marcos (JSON)" submit="Validar e aplicar marcos">
      <ul>{[...fields,...definition.resources??[],...definition.abilities??[]].map(({ key,label },index)=><li key={index}>{label} <code>{key}</code></li>)}</ul>
  </RulesEditor>;
}
