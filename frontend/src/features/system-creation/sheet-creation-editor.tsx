import type { CharacterSheetComponent } from '@rpg/contracts/http/sheets';
import type { CreationBudget, CreationChoiceGroup, CreationTemplate, SheetCreation } from '@rpg/contracts/http/creation';
import { isCreationField } from '@rpg/contracts/sheet-creation';
import { SheetPrerequisiteEditor } from './sheet-prerequisite-editor';
import { CreationGrants } from './sheet-creation-grants';
import { NamedChoices, NumberInput, replaceAt, ruleKey, type RuleProps } from './sheet-rule-fields';

type BudgetField = CreationBudget['fields'][number];
const budgetField = (field_key: string): BudgetField => ({ field_key, minimum: 0, maximum: 5 });

function BudgetAttribute({ entry, options, onChange, remove }: {
  entry: BudgetField; options: CharacterSheetComponent[];
  onChange: (entry: BudgetField) => void; remove?: (() => void) | undefined;
}) {
  const { minimum, maximum, costs } = entry;
  const count = maximum - minimum;
  const custom = Number.isInteger(count) && count > 0 && count <= 40;
  return <fieldset>
    <legend>Distribuição por atributo</legend>
    <label>Atributo do orçamento<select value={entry.field_key} onChange={e => onChange({ ...entry, field_key: e.target.value })}>
      {!options.some(field => field.key === entry.field_key) && <option value={entry.field_key}>Atributo indisponível</option>}
      {options.map(field => <option key={field.key} value={field.key}>{field.label}</option>)}
    </select></label>
    <div className="sheet-rule-options">
      <NumberInput label="Valor mínimo do atributo" min={-1_000_000} value={minimum} onChange={minimum => onChange({ ...entry, minimum })} />
      <NumberInput label="Valor máximo do atributo" min={-1_000_000} value={maximum} onChange={maximum => onChange({ ...entry, maximum })} />
    </div>
    <label><input type="checkbox" checked={!!costs} disabled={!costs && !custom}
      onChange={e => onChange({ ...entry, costs: e.target.checked ? Array<number>(count).fill(1) : undefined })} />Custos por incremento</label>
    {!costs && <small>Cada aumento custa um ponto. Personalize intervalos de 1 a 40 aumentos.</small>}
    {costs && custom && costs.length !== count && <button type="button" onClick={() =>
      onChange({ ...entry, costs: Array.from({length: count}, (_, i) => costs[i] ?? costs.at(-1) ?? 1) })}>
      Ajustar custos aos novos limites</button>}
    {costs && <div className="sheet-rule-options">{costs.map((cost, i) =>
      <NumberInput key={i} label={'Custo para atingir ' + (minimum + i + 1)} value={cost}
        onChange={n => onChange({ ...entry, costs: replaceAt(costs, i, n) })} />)}</div>}
    {remove && <button type="button" onClick={remove}>Retirar atributo</button>}
  </fieldset>;
}

function TemplateValue({ field, value, onChange }: {
  field: CharacterSheetComponent; value: CreationTemplate['values'][string] | undefined;
  onChange: (value: CreationTemplate['values'][string] | undefined) => void;
}) {
  const label = 'Valor para ' + field.label;
  if (field.type === 'single_select') {
    if (field.selection_mode === 'multiple') return <fieldset><legend>{label}</legend>
      <NamedChoices options={field.options.map(o => ({ key: o.value ?? o.label, label: o.label }))}
        selected={Array.isArray(value) ? value : []} onChange={onChange} /></fieldset>;
    return <label>{label}<select value={typeof value === 'string' ? value : ''} onChange={e => onChange(e.target.value || undefined)}>
      <option value="">Usar padrão da ficha</option>
      {field.options.map(o => <option key={o.value ?? o.label} value={o.value ?? o.label}>{o.label}</option>)}
    </select></label>;
  }
  return <label>{label}<input type={field.type === 'number' ? 'number' : 'text'} step="any" maxLength={10000}
    value={value ?? ''} placeholder="Usar padrão da ficha"
    onChange={e => onChange(!e.target.value ? undefined : field.type === 'number' ? e.target.valueAsNumber : e.target.value)} /></label>;
}

export function SheetCreationEditor({ systemId, definition, onChange, onStructure }: RuleProps<'creation'> & { systemId: string }) {
  const { budgets = [], templates = [], groups = [], rolls = [] } = definition.creation ?? {};
  const fields = definition.steps.flatMap(s => s.components).filter(isCreationField);
  const editable = fields.filter(field => !rolls.some(r => r.field_key === field.key));
  const numeric = editable.filter(field => field.type === 'number');
  const lists = fields.filter((field): field is Extract<CharacterSheetComponent, {type: 'single_select'}> =>
    field.type === 'single_select' && field.selection_mode === 'multiple' && field.presentation !== 'canvas');
  const unused = numeric.filter(field => !budgets.some(b => b.fields.some(f => f.field_key === field.key)));
  const freeLists = lists.filter(field => !groups.some(g => g.field_key === field.key));
  function patch(changes: Partial<SheetCreation>) {
    const next = { ...definition.creation, ...changes };
    onChange(next.requires_approval || next.budgets?.length || next.templates?.length || next.groups?.length || next.rolls?.length
      ? next : undefined);
  }

  return <div className="sheet-rules">
    <label><input type="checkbox" checked={!!definition.creation?.requires_approval}
      onChange={e => patch({ requires_approval: e.target.checked })} />Exigir aprovação do mestre</label>
    <details open><summary>Distribuição de pontos ({budgets.length})</summary>
    {!numeric.length && <p>Adicione um número visível na criação, sem fórmula ou rolagem. <button type="button" onClick={onStructure}>Abrir estrutura</button></p>}
    {budgets.map((budget, i) => {
      const edit = (changes: Partial<CreationBudget>) => patch({ budgets: replaceAt(budgets, i, { ...budget, ...changes }) });
      return <fieldset key={budget.key}>
        <legend>Orçamento {i + 1}</legend>
        <label>Nome do orçamento<input maxLength={80} value={budget.label} onChange={e => edit({ label: e.target.value })} /></label>
        <NumberInput label="Pontos disponíveis" value={budget.points} onChange={points => edit({ points })} />
        {budget.fields.map((entry, j) => <BudgetAttribute key={entry.field_key} entry={entry}
          options={numeric.filter(f => f.key === entry.field_key || unused.includes(f))}
          onChange={next => edit({ fields: replaceAt(budget.fields, j, next) })}
          remove={budget.fields.length > 1 ? () => edit({ fields: replaceAt(budget.fields, j, undefined) }) : undefined} />)}
        <div className="sheet-rule-options">
          {!!unused.length && budget.fields.length < 20 && <button type="button"
            onClick={() => edit({ fields: [...budget.fields, budgetField(unused[0]!.key)] })}>Incluir atributo</button>}
          <button type="button" onClick={() => patch({ budgets: replaceAt(budgets, i, undefined) })}>Remover orçamento</button>
        </div>
      </fieldset>;
    })}
    {!!unused.length && budgets.length < 10 && <button type="button" onClick={() => patch({ budgets: [...budgets,
      { key: ruleKey(), label: 'Atributos', points: 5, fields: [budgetField(unused[0]!.key)] },
    ] })}>Adicionar orçamento</button>}
    {!!numeric.length && !unused.length && <small>Todos os atributos disponíveis já estão em um orçamento.</small>}

    </details>
    <details open><summary>Limites de escolhas ({groups.length})</summary>
    {!lists.length && <p>Use uma lista com seleção múltipla na criação. <button type="button" onClick={onStructure}>Configurar lista</button></p>}
    {groups.map((group, i) => {
      const field = lists.find(f => f.key === group.field_key);
      const edit = (changes: Partial<CreationChoiceGroup>) => patch({ groups: replaceAt(groups, i, { ...group, ...changes }) });
      return <fieldset key={group.field_key}>
        <legend>{field?.label ?? 'Lista indisponível'}</legend>
        <div className="sheet-rule-options">
          <NumberInput label="Mínimo de escolhas" value={group.minimum} max={field?.options.length ?? 50} onChange={minimum => edit({ minimum })} />
          <NumberInput label="Máximo de escolhas" min={1} value={group.maximum} max={field?.options.length ?? 50} onChange={maximum => edit({ maximum })} />
        </div>
        {field?.options.map(option => {
          const value = option.value ?? option.label;
          const rule = group.options?.find(o => o.value === value);
          function update(changes: Partial<NonNullable<CreationChoiceGroup['options']>[number]>) {
            const next = { value, ...rule, ...changes };
            const options = group.options?.filter(o => o.value !== value) ?? [];
            if (next.grants || next.prerequisites?.length) options.push(next);
            edit({ options: options.length ? options : undefined });
          }
          return <fieldset key={value}><legend>{option.label}</legend>
            <SheetPrerequisiteEditor fields={fields.filter(f => f.key !== group.field_key)} allowLevel={false}
              rules={rule?.prerequisites} onChange={rules => update({ prerequisites: rules?.filter(r => r.kind !== 'level') })} />
            <CreationGrants systemId={systemId} definition={definition} grants={rule?.grants} onChange={grants => update({ grants })} />
          </fieldset>;
        })}
        {field && group.options?.map((rule, index) => !field.options.some(o => (o.value ?? o.label) === rule.value) &&
          <button key={rule.value} type="button" onClick={() => edit({ options: replaceAt(group.options!, index, undefined) })}>
            Retirar regra de opção removida
          </button>)}
        <button type="button" onClick={() => patch({ groups: replaceAt(groups, i, undefined) })}>Remover limites e regras da lista</button>
      </fieldset>;
    })}
    {groups.length < 20 && freeLists.map(field => <button type="button" key={field.key} onClick={() =>
      patch({ groups: [...groups, { field_key: field.key, minimum: 0, maximum: field.options.length }] })}>Configurar {field.label}</button>)}

    </details>
    <details open><summary>Modelos de personagem ({templates.length})</summary>
    {templates.map((template, i) => {
      const edit = (changes: Partial<CreationTemplate>) => patch({ templates: replaceAt(templates, i, { ...template, ...changes }) });
      const setValue = (key: string, value: CreationTemplate['values'][string] | undefined) => {
        const values = { ...template.values };
        if (value === undefined) delete values[key];
        else values[key] = value;
        edit({ values });
      };
      return <fieldset key={template.key}>
        <legend>Modelo {i + 1}</legend>
        <label>Nome do modelo<input maxLength={80} value={template.label} onChange={e => edit({ label: e.target.value })} /></label>
        {editable.map(field => <TemplateValue key={field.key} field={field} value={template.values[field.key]} onChange={v => setValue(field.key, v)} />)}
        {Object.keys(template.values).filter(key => !editable.some(f => f.key === key)).map(key =>
          <button key={key} type="button" onClick={() => setValue(key, undefined)}>Retirar valor de campo indisponível</button>)}
        <CreationGrants systemId={systemId} definition={definition} grants={template.grants} onChange={grants => edit({ grants })} />
        <button type="button" onClick={() => patch({ templates: replaceAt(templates, i, undefined) })}>Remover modelo</button>
      </fieldset>;
    })}
    {templates.length < 20 && <button type="button" onClick={() => patch({ templates: [...templates,
      { key: ruleKey(), label: 'Novo modelo', values: {} },
    ] })}>Adicionar modelo</button>}
    </details>
  </div>;
}
