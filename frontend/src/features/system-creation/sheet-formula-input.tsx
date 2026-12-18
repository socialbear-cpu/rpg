'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatSheetExpression, parseSheetExpression, type SheetExpression } from '@rpg/contracts/sheet-expressions';

const combiningOperators = [['+', 'Somar'], ['-', 'Subtrair'], ['*', 'Multiplicar por'], ['/', 'Dividir por']] as const;

export function SheetFormulaInput({ value, label, placeholder, onChange, onValidityChange, children, numericFields = [] }: {
  value: SheetExpression | undefined;
  label: string;
  placeholder?: string;
  onChange: (formula: SheetExpression | undefined) => void;
  onValidityChange: (valid: boolean) => void;
  children?: ReactNode;
  numericFields?: readonly { key: string; label: string }[];
}) {
  const [source, setSource] = useState(value ? formatSheetExpression(value) : '');
  const [error, setError] = useState('');
  const committed = useRef(value);
  const [operand, setOperand] = useState('');
  const [operator, setOperator] = useState<string>('+');
  const fieldKey = numericFields.some(({ key }) => key === operand) ? operand : '';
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
      committed.current = formula;
      onChange(formula);
      setError('');
      onValidityChange(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Expressão inválida.');
      onValidityChange(false);
    }
  }

  return <div>
    <label>{label}
      <input maxLength={1000} value={source} placeholder={placeholder} onChange={(event) => update(event.target.value)} />
    </label>
    {numericFields.length > 0 && <details>
      <summary>Montar fórmula com campos</summary>
      <label>Campo numérico
        <select value={fieldKey} onChange={(event) => setOperand(event.target.value)}>
          <option value="">Selecione um campo</option>
          {numericFields.map(({ key, label }) => <option key={key} value={key}>{label} ({key})</option>)}
        </select>
      </label>
      {source.trim() && <label>Operação
        <select value={operator} onChange={(event) => setOperator(event.target.value)}>
          {combiningOperators.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>}
      <button type="button" disabled={!fieldKey || !!error} onClick={() =>
        update(source.trim() ? `(${source}) ${operator} ${fieldKey}` : fieldKey)}>Inserir campo na fórmula</button>
    </details>}
    {children}
    {error && <p role="alert">{error}</p>}
  </div>;
}
