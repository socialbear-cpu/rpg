'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { formatSheetExpression, parseSheetExpression, type SheetExpression } from '@rpg/contracts/sheet-expressions';

export function SheetFormulaInput({ value, label, placeholder, onChange, onValidityChange, children }: {
  value: SheetExpression | undefined;
  label: string;
  placeholder?: string;
  onChange: (formula: SheetExpression | undefined) => void;
  onValidityChange: (valid: boolean) => void;
  children?: ReactNode;
}) {
  const [source, setSource] = useState(value ? formatSheetExpression(value) : '');
  const [error, setError] = useState('');
  const committed = useRef(value);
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
    {children}
    {error && <p role="alert">{error}</p>}
  </div>;
}
