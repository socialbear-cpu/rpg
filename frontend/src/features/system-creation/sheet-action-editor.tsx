'use client';

import type { SheetActionDefinition, SheetResourceDefinition } from '@rpg/contracts/http/sheets';

export function SheetActionEditor({ actions, resources, onChange }: {
  actions: SheetActionDefinition[];
  resources: SheetResourceDefinition[];
  onChange: (actions: SheetActionDefinition[]) => void;
}) {
  const costs = resources.filter(({ edit_mode, spend_amount }) => edit_mode === 'player' && spend_amount !== undefined);

  function patch(key: string, changes: Partial<SheetActionDefinition>) {
    onChange(actions.map((action) => action.key === key ? { ...action, ...changes } : action));
  }

  return <details className="card">
    <summary>Ações da ficha</summary>
    {actions.map((action) => {
      const invalidCost = action.resource_key && !costs.some(({ key }) => key === action.resource_key);
      return <fieldset key={action.key}>
        <legend>{action.label.trim() || 'Ação'}</legend>
        <label>Nome da ação<input maxLength={80} value={action.label}
          onChange={(event) => patch(action.key, { label: event.target.value })} /></label>
        <label>Descrição da ação<textarea maxLength={500} value={action.description ?? ''}
          onChange={(event) => patch(action.key, { description: event.target.value || undefined })} /></label>
        <label>Recurso consumido<select value={action.resource_key ?? ''} aria-invalid={!!invalidCost}
          onChange={(event) => patch(action.key, { resource_key: event.target.value || undefined })}>
          <option value="">Sem custo</option>
          {invalidCost && <option value={action.resource_key}>Custo indisponível</option>}
          {costs.map(({ key, label, spend_amount }) => <option key={key} value={key}>{label} ({spend_amount})</option>)}
        </select></label>
        {invalidCost && <p role="alert">Escolha um recurso com custo por uso ou selecione Sem custo.</p>}
        <button type="button" onClick={() => onChange(actions.filter(({ key }) => key !== action.key))}>Remover ação</button>
      </fieldset>;
    })}
    <button type="button" disabled={actions.length >= 20} onClick={() => onChange([...actions, {
      key: `act_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Nova ação',
    }])}>Adicionar ação</button>
  </details>;
}
