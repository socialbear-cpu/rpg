'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatSheetExpression, parseSheetExpression, type SheetExpression } from '@rpg/contracts/sheet-expressions';
import type { CharacterSheetComponent, CharacterSheetDefinition } from '@rpg/contracts/http/sheets';

import { expressionUsesField } from './sheet-field-tools';

function describe(node: SheetExpression, names: Map<string, string>): string {
  if (node.kind === 'binary') return '(' + describe(node.left, names) + ' ' + node.operator + ' ' + describe(node.right, names) + ')';
  if (node.kind === 'call' && node.name === 'if' && node.args.length === 3) {
    const [condition, yes, no] = node.args.map(arg => describe(arg, names));
    return '(se ' + condition + ', então ' + yes + ', senão ' + no + ')';
  }
  if (node.kind === 'call') return node.name + '(' + node.args.map(arg => describe(arg, names)).join(', ') + ')';
  if (node.kind === 'modifier' && node.reference === 'effective') return 'Valor ajustado de ' + (names.get(node.key) ?? 'atributo indisponível');
  const source = formatSheetExpression(node);
  return names.get(source) ?? (node.kind === 'number' ? source : 'Referência indisponível');
}

const combiningOperators = [['+', 'Somar'], ['-', 'Subtrair'], ['*', 'Multiplicar por'], ['/', 'Dividir por']] as const;

export function SheetFormulaInput({ value, label, placeholder, onChange, onValidityChange, children, fields = [], sources, excludeResource, baseOnly, privateField }: {
  privateField?: boolean;
  baseOnly?: boolean;
  sources?: CharacterSheetDefinition | undefined;
  excludeResource?: string;
  value: SheetExpression | undefined;
  label: string;
  placeholder?: string;
  onChange: (formula: SheetExpression | undefined) => void;
  onValidityChange: (valid: boolean) => void;
  children?: ReactNode;
  fields?: readonly CharacterSheetComponent[];
}) {
  const [source, setSource] = useState(value ? formatSheetExpression(value) : '');
  const [error, setError] = useState('');
  const committed = useRef(value);
  const [operand, setOperand] = useState('');
  const [operator, setOperator] = useState<string>('+');
  const [amount, setAmount] = useState('1');
  const hidden = (field: CharacterSheetComponent) => !privateField && field.access?.read === 'master';
  const options = fields.flatMap(field => {
    if (hidden(field)) return [];
    if (field.type === 'number') {
      const entries = [{ source: field.key, name: field.label, choice: false }];
      if (!field.formula && sources?.modifiers?.some(modifier => modifier.target_key === field.key)) {
        entries.push({ source: 'effective(' + field.key + ')', name: 'Valor ajustado de ' + field.label, choice: false });
      }
      return entries;
    }
    if (field.type !== 'single_select') return [];
    return field.options.map(option => ({
      source: formatSheetExpression({ kind: 'selection', key: field.key, option: option.value ?? option.label }),
      name: field.label + ' · ' + option.label, choice: true,
    }));
  });
  for (const { key, label } of sources?.resources ?? []) {
    if (key === excludeResource) continue;
    options.push({ source: 'resource_current(' + key + ')', name: 'Valor atual de ' + label, choice: false },
      { source: 'resource_max(' + key + ')', name: 'Máximo de ' + label, choice: false });
  }
  for (const { key, label } of sources?.effects ?? []) {
    options.push({ source: 'condition_active(' + key + ')', name: 'Condição ativa · ' + label, choice: true });
  }
  for (const { key, label } of sources?.modifiers ?? []) {
    options.push({ source: 'modifier(' + key + ')', name: 'Modificador · ' + label, choice: false });
  }
  if (!baseOnly) options.push({ source: 'progression_level()', name: 'Nível de progressão', choice: false },
    { source: 'progression_xp()', name: 'Experiência acumulada', choice: false });
  const selected = options.find(option => option.source === operand);
  const names = new Map(options.map(option => [option.source, option.name]));
  const number = amount.trim() && Number.isFinite(Number(amount)) ? String(Number(amount)) : '';
  const term = selected?.choice ? (number && 'if(' + selected.source + ', ' + number + ', 0)') : selected?.source ?? number;
  useEffect(() => {
    if (committed.current === value) return;
    committed.current = value;
    setSource(value ? formatSheetExpression(value) : '');
    setError('');
    onValidityChange(true);
  }, [value, onValidityChange]);

  function update(text: string) {
    setSource(text);
    try {
      const formula = text.trim() ? parseSheetExpression(text) : undefined;
      if (fields.some(field => hidden(field) && expressionUsesField(formula, field.key))) {
        throw Error('A fórmula visível ao jogador não pode usar campos exclusivos do mestre.');
      }
      committed.current = formula;
      onChange(formula);
      setError('');
      onValidityChange(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Expressão inválida.');
      onValidityChange(false);
    }
  }

  const guided = excludeResource !== undefined;
  const current = value && !error ? describe(value, names) : '';
  const nextTerm = selected?.choice ? `(se ${selected.name}, então ${number}, senão 0)` : selected?.name ?? number;
  const operations = source.trim() && <div className="sheet-field-tools" role="group" aria-label="Operação">
    {combiningOperators.map(([op, name]) => <button key={op} type="button" aria-pressed={operator === op}
      onClick={() => setOperator(op)}>{guided && <span aria-hidden="true">{op} </span>}{name}</button>)}
  </div>;
  return <div className={guided ? 'resource-formula' : undefined}>
    {guided ? <div className="resource-preview" aria-live="polite">
      <strong>{error ? 'Expressão inválida' : current || 'Escolha o primeiro valor'}</strong>
      {!error && <small>{current ? 'Escolha a operação e o próximo valor.' : 'Use um número ou escolha um campo da ficha.'}</small>}
    </div> : <><strong>{label}</strong>{current && <p>{current}</p>}</>}
    {guided && operations}
    <div className={guided ? 'resource-grid' : undefined}>
    <label>Usar na fórmula
      <select value={selected?.source ?? ''} onChange={event => setOperand(event.target.value)}>
        <option value="">Valor fixo</option>
        {options.map(option => <option key={option.source} value={option.source}>{option.name}</option>)}
      </select>
    </label>
    {(!selected || selected.choice) && <label>{selected ? 'Valor se a opção for escolhida' : 'Valor da fórmula'}
      <input type="number" step="any" value={amount} onChange={event => setAmount(event.target.value)} />
    </label>}
    </div>
    {!guided && operations}
    {guided && term && !error && <small>Ao inserir → {current && `${current} ${operator} `}{nextTerm}</small>}
    <div className={guided ? 'sheet-field-tools' : undefined}>
    <button type="button" disabled={!term || !!error} onClick={() =>
      update(source.trim() ? (baseOnly ? source : '(' + source + ')') + ' ' + operator + ' (' + term + ')' : term)}>Inserir na fórmula</button>
    {source && <button type="button" onClick={() => update('')}>Limpar fórmula</button>}
    </div>
    <details open={baseOnly}>
      <summary>Editar expressão avançada</summary>
      <label>{label}
        <input maxLength={1000} value={source} placeholder={placeholder} onChange={(event) => update(event.target.value)} />
      </label>
      {children}
    </details>
    {error && <p role="alert">{error}</p>}
  </div>;
}
