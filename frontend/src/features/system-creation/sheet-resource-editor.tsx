'use client';

import { useState } from 'react';
import type { CharacterSheetDefinition, CharacterSheetComponent, SheetResourceDefinition } from '@rpg/contracts/http/sheets';
import { resourceUses } from './sheet-field-tools';
import { ResourceDice } from './resource-dice';
import { SheetFormulaInput } from './sheet-formula-input';

const limits = [['minimum', 'Mínimo'], ['initial', 'Valor inicial'], ['maximum', 'Máximo']] as const;
const recoveryFields = [
  ['recovery', 'Recuperação', 'Quantidade recuperada'],
  ['rest_recovery', 'Recuperação ao descansar', 'Quantidade recuperada ao descansar'],
] as const;

export function SheetResourceEditor({ resources, onChange, onFormulaValidity, fields = [], sources, onDefinitionChange }: {
  onDefinitionChange?: (next: CharacterSheetDefinition) => void;
  sources?: CharacterSheetDefinition;
  fields?: CharacterSheetComponent[];
  resources: SheetResourceDefinition[];
  onChange: (resources: SheetResourceDefinition[]) => void;
  onFormulaValidity: (key: string, valid: boolean) => void;
}) {
  const [initiallyCollapsed] = useState(() => new Set(resources.slice(1).map(resource => resource.key)));
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  function patch(key: string, changes: Partial<SheetResourceDefinition>) {
    onChange(resources.map((resource) => resource.key === key ? { ...resource, ...changes } : resource));
  }

  return <div className="card sheet-topic-editor sheet-rules resource-editor">
    {!resources.length && <p>Adicione um recurso, como Vida ou Mana, para definir seus limites.</p>}
    {resources.map((resource, index) => {
      const { costs, references } = resourceUses(sources ?? {version: 1, steps: [], resources}, resource.key);
      const name = resource.label.trim() || `Recurso ${index + 1}`;
      const status = invalid[resource.key] ? 'Corrija a fórmula' : resource.maximum_formula ? 'Por fórmula' : 'Fixo';
      return <fieldset key={resource.key} aria-label={name}>
        <details open={!initiallyCollapsed.has(resource.key)}>
          <summary><strong>{name}</strong> <small>Inicial {Number.isFinite(resource.initial) ? resource.initial : '—'} · {status}</small></summary>
          <div className="resource-body">
            <label>Nome do recurso<input maxLength={80} value={resource.label}
              onChange={(event) => patch(resource.key, { label: event.target.value })} /></label>
            <div className="resource-grid">
              {limits.map(([key, label]) => <label key={key}>{label}
                <input type="number" min={0} max={1_000_000} step={1}
                  value={Number.isFinite(resource[key]) ? resource[key] : ''}
                  onChange={(event) => patch(resource.key, { [key]: event.target.valueAsNumber })} />
              </label>)}
            </div>
            <details>
              <summary>Fórmula do máximo <small>{invalid[resource.key] ? 'Corrija a fórmula' : resource.maximum_formula ? 'Configurada' : 'Opcional'}</small></summary>
              <p>O resultado é arredondado para baixo e fica entre o mínimo e o máximo fixos.</p>
              <SheetFormulaInput label="Fórmula do máximo" value={resource.maximum_formula} fields={fields} sources={sources} excludeResource={resource.key}
                onChange={(maximum_formula) => patch(resource.key, { maximum_formula })}
                onValidityChange={(valid) => {
                  setInvalid(previous => ({ ...previous, [resource.key]: !valid }));
                  onFormulaValidity(resource.key, valid);
                }}>
                <small>Use chaves da ficha, <code>resource_current(chave)</code> ou <code>resource_max(chave)</code>.</small>
                <small>Use <code>progression_level()</code> ou <code>progression_xp()</code> para progressão e <code>effective(campo)</code> para um atributo com modificadores.</small>
              </SheetFormulaInput>
            </details>
            {sources && onDefinitionChange && <ResourceDice definition={sources} resource={resource} onChange={onDefinitionChange} />}
            <details>
              <summary>Uso e recuperação <small>{[
                resource.spend_amount && `Custo ${resource.spend_amount}`,
                (resource.recovery || resource.rest_recovery) && 'Recuperação ativa',
              ].filter(Boolean).join(' · ')}</small></summary>
              <div className="resource-grid">
                <label>Custo por uso
                  <input type="number" min={1} max={1_000_000} step={1} placeholder="Sem consumo configurado"
                    value={Number.isFinite(resource.spend_amount) ? resource.spend_amount : ''}
                    onChange={(event) => patch(resource.key, {
                      spend_amount: event.target.value === '' ? undefined : event.target.valueAsNumber,
                    })} />
                </label>
                {recoveryFields.map(([key, label, amountLabel]) => {
                  const policy = resource[key];
                  return <div key={key}>
                    <label>{label}
                      <select value={policy?.mode ?? ''} onChange={(event) => {
                        const mode = event.target.value;
                        patch(resource.key, { [key]: mode === 'fixed' ? { mode, amount: 1 } : mode === 'full' ? { mode } : undefined });
                      }}>
                        <option value="">Sem recuperação configurada</option>
                        <option value="fixed">Quantidade fixa</option>
                        <option value="full">Até o máximo</option>
                      </select>
                    </label>
                    {policy?.mode === 'fixed' && <label>{amountLabel}
                      <input type="number" min={1} max={1_000_000} step={1}
                        value={Number.isFinite(policy.amount) ? policy.amount : ''}
                        onChange={(event) => patch(resource.key, { [key]: { mode: 'fixed', amount: event.target.valueAsNumber } })} />
                    </label>}
                  </div>;
                })}
              </div>
            </details>
            <label>Quem pode alterar
              <select value={resource.edit_mode} onChange={(event) => patch(resource.key, {
                edit_mode: event.target.value === 'system_owner' ? 'system_owner' : 'player',
              })}>
                <option value="player">Jogador e criador do sistema</option>
                <option disabled={costs.length > 0} value="system_owner">Criador do sistema</option>
              </select>
            </label>
            {references.length > 0 && <p>Antes de remover, revise os usos em {references.map(item => item.label).join(', ')}.</p>}
            <button type="button" disabled={references.length > 0} onClick={() => onChange(resources.filter(({ key }) => key !== resource.key))}>Remover recurso</button>
          </div>
        </details>
      </fieldset>;
    })}
    <button type="button" disabled={resources.length >= 20} onClick={() => onChange([...resources, {
      key: `res_${crypto.randomUUID().replaceAll('-', '')}`, label: 'Novo recurso',
      minimum: 0, initial: 10, maximum: 10, edit_mode: 'player',
    }])}>Adicionar recurso</button>
  </div>;
}
