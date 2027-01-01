import type { CreationRoll } from '@rpg/contracts/http/creation';
import type { CharacterSheetComponent, CharacterSheetDefinition, SheetResourceDefinition } from '@rpg/contracts/http/sheets';
import { diceFaces, modifierInputs } from '@rpg/contracts/sheet-expressions';
import { isCreationField } from '@rpg/contracts/sheet-creation';
import { expressionUsesField } from './sheet-field-tools';
import { addSheetComponent } from './sheet-model';

type Choice = Extract<CharacterSheetComponent, { type: 'single_select' }>;

export function ResourceDice({ definition, resource, onChange }: {
  definition: CharacterSheetDefinition;
  resource: SheetResourceDefinition;
  onChange: (next: CharacterSheetDefinition) => void;
}) {
  const fields = definition.steps.flatMap(step => step.components);
  const choices = fields.filter((field): field is Choice => field.type === 'single_select'
    && field.selection_mode !== 'multiple' && isCreationField(field) && !!field.options.length);
  const formula = resource.maximum_formula;
  const rolls = definition.creation?.rolls ?? [];
  const rule = rolls.find(r => r.dice_by_choice && expressionUsesField(formula, r.field_key));
  const mapping = rule?.dice_by_choice;
  const source = mapping && choices.find(field => field.key === mapping.field_key);
  if (formula && !mapping) return null;

  const inputs = fields.filter(f => f.type === 'number' && isCreationField(f)
    && !rolls.some(r => r.dice_by_choice && r.field_key === f.key));
  const adjustments = [
    ...inputs.map(f => ({ kind: 'ability' as const, key: f.key, label: f.label + ' · modificador de D&D' })),
    ...(definition.modifiers ?? []).filter(m => {
      try {
        return !m.formula || modifierInputs(m.formula, fields).every(key => inputs.some(f => f.key === key));
      } catch { return false; }
    }).map(m => ({ kind: 'modifier' as const, key: m.key, label: m.label + ' · modificador da ficha' })),
    ...inputs.map(f => ({ kind: 'value' as const, key: f.key, label: f.label + ' · valor direto' })),
  ];
  const selectedAdjustment = mapping?.adjustment;
  const selectedId = selectedAdjustment ? selectedAdjustment.kind + ':' + selectedAdjustment.key : '';
  const missing = selectedId && !adjustments.some(a => a.kind + ':' + a.key === selectedId);

  function configure(field: Choice, option?: string, faces?: CreationRoll['faces']) {
    const next = rule ? definition : addSheetComponent(definition, definition.steps.at(-1)!.key);
    const base = next.steps.at(-1)!.components.at(-1)!;
    const key = rule ? rule.field_key : base.key;
    const options = field.options.map(item => {
      const value = item.value ?? item.label;
      const previous = mapping?.field_key === field.key ? mapping.options.find(o => o.option === value) : undefined;
      return { option: value, faces: option === value && faces ? faces : previous?.faces ?? (6 as const) };
    });
    const roll: CreationRoll = {
      ...(rule || { field_key: key, faces: 6, quantity: 1, attempts: 1, modifier: 0 }),
      dice_by_choice: { ...mapping, field_key: field.key, options },
    };
    const ceiling = Math.max(...options.map(item => item.faces)) * (roll.keep?.count ?? roll.quantity) + roll.modifier;
    onChange({
      ...next,
      steps: rule ? next.steps : next.steps.map(step => ({ ...step, components: step.components.map(component =>
        component !== base ? component : { ...base, type: 'number', required: true,
          label: ('Dado de ' + resource.label).slice(0, 80), access: { read: 'player', write: 'creation' } }) })),
      resources: next.resources!.map(r => r.key !== resource.key ? r : {
        ...r, maximum_formula: formula ?? { kind: 'field', key }, maximum: Math.max(r.maximum, ceiling),
        initial: r.initial === r.maximum ? Math.max(r.initial, ceiling) : r.initial,
      }),
      creation: { ...next.creation, rolls: rule ? rolls.map(r => r === rule ? roll : r) : [...rolls, roll] },
    });
  }

  return <details>
    <summary>Dado por classe <small>{mapping ? 'Configurado' : 'Opcional'}</small></summary>
    <div className="sheet-rules">
    <small>Escolha uma lista para criar o atributo da rolagem e vinculá-lo ao máximo. Para começar com o recurso cheio, deixe o valor inicial igual ao máximo fixo.</small>
    {!choices.length ? <p>Adicione uma lista de escolha única, como Classe, nos campos da ficha.</p> :
      <label>Qual lista define o dado?
        <select value={source?.key ?? ''} disabled={!rule && fields.length >= 50} onChange={event => {
          const field = choices.find(item => item.key === event.target.value);
          if (field) configure(field);
        }}>
          <option value="" disabled>Escolha uma lista</option>
          {choices.map(field => <option key={field.key} value={field.key}>{field.label}</option>)}
        </select>
      </label>}
    {!rule && fields.length >= 50 && <p>Libere um campo para o atributo da rolagem.</p>}
    {source && mapping && <div className="sheet-rule-options">
      {source.options.map(item => {
        const value = item.value ?? item.label;
        const selected = mapping.options.find(o => o.option === value);
        return <label key={value}>{item.label}
          <select value={selected?.faces ?? ''} onChange={event =>
            configure(source, value, Number(event.target.value) as CreationRoll['faces'])}>
            {!selected && <option value="" disabled>Escolha o dado</option>}
            {diceFaces.map(size => <option key={size} value={size}>d{size}</option>)}
          </select>
        </label>;
      })}
    </div>}
    {source && mapping && (source.options.length !== mapping.options.length ||
      source.options.some(item => !mapping.options.some(o => o.option === (item.value ?? item.label)))) &&
      <button type="button" onClick={() => configure(source)}>Atualizar lista de dados</button>}
    {mapping && resource.maximum < Math.max(...mapping.options.map(item => item.faces)) &&
      <p role="alert">O máximo fixo limita o resultado do dado. Aumente o máximo para aproveitar todas as faces.</p>}
    {rule && mapping && <>
      <label>Modificador do dado
        <select value={selectedId} onChange={event => {
          const picked = adjustments.find(a => a.kind + ':' + a.key === event.target.value);
          const adjustment = picked ? { kind: picked.kind, key: picked.key } : undefined;
          onChange({
            ...definition,
            // Allow the adjusted creation roll to exceed the largest die.
            resources: definition.resources!.map(r => r !== resource || !adjustment ? r : {
              ...r, maximum: 1_000_000, initial: r.initial === r.maximum ? 1_000_000 : r.initial,
            }),
            creation: { ...definition.creation, rolls: rolls.map(r => r === rule
              ? { ...r, dice_by_choice: { ...mapping, adjustment } } : r) },
          });
        }}>
          <option value="">Sem modificador</option>
          {missing && <option value={selectedId}>Referência indisponível</option>}
          {adjustments.map(a => <option key={a.kind + ':' + a.key} value={a.kind + ':' + a.key}>{a.label}</option>)}
        </select>
      </label>
      {missing && <p role="alert">Escolha outro modificador ou retire o ajuste.</p>}
      {!adjustments.length && <small>Adicione um atributo numérico, como Constituição, para calcular o modificador.</small>}
      {selectedAdjustment?.kind === 'ability' && <small>Subtraia 10 do atributo, divida por 2 e arredonde para baixo. Com 14, some 2.</small>}
      {selectedAdjustment && <small>Some o ajuste na criação e em cada nível com rolagem. O ganho mínimo é 1. O teto inicial passa para 1.000.000 para caber o bônus.</small>}
    </>}
    {rule && mapping && formula?.kind === 'field' && <>
      <label><input type="checkbox" style={{ width: 'auto' }} checked={mapping.level_up !== false}
        onChange={event => onChange({ ...definition, creation: { ...definition.creation,
          rolls: rolls.map(r => r === rule ? { ...r, dice_by_choice: { ...mapping, level_up: event.target.checked } } : r),
        } })} /> Rolar o dado da classe a cada nível ganho</label>
      {mapping.level_up !== false && <small>O máximo fixo limita a base. Cada nível por XP soma um dado ao máximo, sem alterar o valor atual.</small>}
    </>}
    {rule && mapping && formula?.kind !== 'field' && <small>Para ganhar um dado por nível, use apenas o atributo da rolagem na fórmula do máximo.</small>}
    {rule && mapping && <small>Ajuste bônus e rerolagens no atributo {fields.find(f => f.key === rule.field_key)?.label}.</small>}
    </div>
  </details>;
}
