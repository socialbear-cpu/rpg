'use client';

import type { CharacterSheetComponent, SheetPrerequisite } from '@rpg/contracts/http/sheets';
import {
  maxPrerequisiteMinimum, maxSheetPrerequisites, sheetPrerequisiteFieldIsUsable, sheetPrerequisitesAreValid,
} from '@rpg/contracts/sheet-prerequisites';

export function SheetPrerequisiteEditor({ fields, rules = [], onChange, allowLevel = true }: {
  allowLevel?: boolean;
  fields: CharacterSheetComponent[];
  rules?: SheetPrerequisite[] | undefined;
  onChange: (rules: SheetPrerequisite[] | undefined) => void;
}) {
  const attributes = fields.filter((field) => sheetPrerequisiteFieldIsUsable(field, 'attribute'));
  const choices = fields.filter((field): field is Extract<CharacterSheetComponent, { type: 'single_select' }> =>
    field.type === 'single_select' && sheetPrerequisiteFieldIsUsable(field, 'choice'));
  const availableAttribute = attributes.find(({ key }) => !rules.some((rule) => rule.kind === 'attribute' && rule.field_key === key));
  const availableChoice = choices.find(({ key, options }) => options.length
    && !rules.some((rule) => rule.kind === 'choice' && rule.field_key === key));
  const full = rules.length >= maxSheetPrerequisites;
  const update = (index: number, rule: SheetPrerequisite) => onChange(rules.map((item, position) => position === index ? rule : item));

  return <details>
    <summary>Pré-requisitos</summary>
    <p>Todos os pré-requisitos precisam ser atendidos.</p>
    {rules.map((rule, index) => {
      const fieldOptions = rule.kind === 'attribute' ? attributes : choices;
      const options = rule.kind === 'choice' ? choices.find(({ key }) => key === rule.field_key)?.options ?? [] : [];
      return <fieldset key={index}>
        <legend>{rule.kind === 'level' ? 'Nível' : rule.kind === 'attribute' ? 'Atributo base' : 'Escolha'}</legend>
        {rule.kind !== 'level' && <label>Campo exigido
          <select value={rule.field_key} onChange={(event) => {
            const field_key = event.target.value;
            if (rule.kind === 'attribute') update(index, { ...rule, field_key });
            else {
              const option = choices.find(({ key }) => key === field_key)?.options[0];
              update(index, { ...rule, field_key, value: option?.value ?? option?.label ?? '' });
            }
          }}>
            {!fieldOptions.some(({ key }) => key === rule.field_key) && <option value={rule.field_key}>Campo indisponível</option>}
            {fieldOptions.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>}
        {rule.kind === 'choice' ? <label>Opção exigida
          <select value={rule.value} onChange={(event) => update(index, { ...rule, value: event.target.value })}>
            {!options.some(({ label, value }) => (value ?? label) === rule.value) && <option value={rule.value}>Opção indisponível</option>}
            {options.map(({ label, value }) => <option key={value ?? label} value={value ?? label}>{label}</option>)}
          </select>
        </label> : <label>{rule.kind === 'level' ? 'Nível mínimo' : 'Valor mínimo'}
          <input type="number" step={rule.kind === 'level' ? 1 : 'any'}
            min={rule.kind === 'level' ? 1 : -maxPrerequisiteMinimum} max={maxPrerequisiteMinimum}
            value={Number.isFinite(rule.minimum) ? rule.minimum : ''}
            onChange={(event) => update(index, { ...rule, minimum: event.target.valueAsNumber })} />
        </label>}
        <button type="button" onClick={() => {
          const remaining = rules.filter((_, position) => position !== index);
          onChange(remaining.length ? remaining : undefined);
        }}>Remover pré-requisito</button>
      </fieldset>;
    })}
    {rules.length > 0 && !sheetPrerequisitesAreValid(rules, fields) && <p role="alert">Confira os campos, opções e valores exigidos.</p>}
    {allowLevel && <button type="button" disabled={full || rules.some(({ kind }) => kind === 'level')}
      onClick={() => onChange([...rules, { kind: 'level', minimum: 1 }])}>Exigir nível</button>}
    {!attributes.length && <p>Para exigir um atributo, adicione um número sem fórmula visível ao jogador.</p>}
    {!choices.length && <p>Para exigir uma escolha, adicione uma lista de opções visível ao jogador.</p>}
    <button type="button" disabled={full || !availableAttribute} onClick={() => {
      if (availableAttribute) onChange([...rules, { kind: 'attribute', field_key: availableAttribute.key, minimum: 0 }]);
    }}>Exigir atributo</button>
    <button type="button" disabled={full || !availableChoice} onClick={() => {
      if (!availableChoice) return;
      const option = availableChoice.options[0]!;
      onChange([...rules, { kind: 'choice', field_key: availableChoice.key, value: option.value ?? option.label }]);
    }}>Exigir escolha</button>
  </details>;
}
