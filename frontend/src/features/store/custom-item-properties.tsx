import { useState } from 'react';
import type { ItemProperties } from '@rpg/contracts/http/item-rules';

type Property = { id: string; name: string; value: string | number | boolean };
const types = [['Texto', ''], ['Número', 0], ['Sim ou não', false]] as const;

function propertyKey(name: string) {
  return name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '_');
}

export function CustomItemProperties({ custom, onChange, onValidity }: {
  custom: ItemProperties['custom'];
  onChange: (value: ItemProperties['custom']) => void;
  onValidity: (valid: boolean) => void;
}) {
  const [rows, setRows] = useState<Property[]>(() => Object.entries(custom ?? {}).map(([key, value]) =>
    ({ id: key, name: key, value })));
  const [error, setError] = useState('');
  function update(next: Property[]) {
    setRows(next);
    const keys = next.map(row => propertyKey(row.name));
    const message = keys.some(key => !/^[a-z][a-z0-9_]{0,39}$/.test(key))
      ? 'Comece o nome com uma letra. Use até 40 letras, números, espaços ou sublinhados.'
      : new Set(keys).size !== keys.length ? 'Dê um nome diferente a cada propriedade.'
      : next.some(({value}) => typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > 1_000_000))
        ? 'Informe um número entre −1.000.000 e 1.000.000.' : '';
    setError(message);
    onValidity(!message);
    if (!message) onChange(next.length ? Object.fromEntries(next.map((row, i) => [keys[i], row.value])) : undefined);
  }
  return <section className="admin-form" aria-label="Propriedades personalizadas">
    <strong>Propriedades personalizadas</strong>
    {rows.map((row, index) => {
      const patch = (changes: Partial<Property>) => update(rows.map(item => item === row ? { ...row, ...changes } : item));
      return <div className="admin-form" role="group" aria-label={'Propriedade ' + (index + 1)} key={row.id}>
        <strong>Propriedade {index + 1}</strong>
        <label>Nome da propriedade<input maxLength={40} placeholder="Ex. Material" value={row.name}
          onChange={event => patch({ name: event.target.value })} /></label>
        <div role="group" aria-label="Tipo de valor" className="admin-toolbar">
          {types.map(([label, initial]) => <button type="button" key={label}
            className="button secondary"
            aria-pressed={typeof row.value === typeof initial}
            onClick={() => { if (typeof row.value !== typeof initial) patch({ value: initial }); }}>
            {typeof row.value === typeof initial && <span aria-hidden="true">✓ </span>}{label}</button>)}
        </div>
        {typeof row.value === 'boolean'
          ? <label><input type="checkbox" checked={row.value} onChange={event => patch({value: event.target.checked})} />{row.name || 'Ativo'} · {row.value ? 'Sim' : 'Não'}</label>
          : typeof row.value === 'number'
            ? <label>Valor numérico<input type="number" min={-1000000} max={1000000} step="any"
              value={Number.isFinite(row.value) ? row.value : ''} onChange={event => patch({value: event.target.valueAsNumber})} /></label>
            : <label>Valor de texto<textarea maxLength={500} rows={2} value={row.value} onChange={event => patch({value: event.target.value})} /></label>}
        <button type="button" onClick={() => update(rows.filter(item => item !== row))}>Remover propriedade</button>
      </div>;
    })}
    {error && rows.some(row => row.name.trim()) && <p role="alert">{error}</p>}
    <button type="button" disabled={rows.length >= 20} onClick={() =>
      update([...rows, {id: crypto.randomUUID(), name: '', value: ''}])}>Adicionar propriedade</button>
  </section>;
}
