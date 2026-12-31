'use client';

import type { CharacterSheetComponent, SheetFieldAccess } from '@rpg/contracts/http/sheets';

const writers: Array<{ value: SheetFieldAccess['write']; label: string }> = [
  { value: 'creation', label: 'Só na criação' },
  { value: 'player', label: 'Jogador' },
  { value: 'master', label: 'Mestre' },
  { value: 'evolution', label: 'Jogador ao evoluir' },
  { value: 'read_only', label: 'Somente leitura' },
  { value: 'action', label: 'Só por ação autorizada' },
];

export function SheetFieldAccessEditor({ field, onChange }: {
  field: CharacterSheetComponent;
  onChange: (changes: { access: SheetFieldAccess | undefined; show_on_card?: boolean }) => void;
}) {
  if (field.type === 'visual_composition') return null;
  const calculated = field.type === 'number' && !!field.formula;
  const read = field.access?.read ?? 'player';
  const write = field.access?.write ?? 'player';
  const allowed = writers.filter(({ value }) => {
    if (calculated) return value === 'read_only';
    if (read === 'master') return value === 'master' || value === 'read_only';
    return value !== 'action' || field.type === 'number';
  });

  return <details className="card">
    <summary>Permissões de {field.label}</summary>
    <label>Quem pode ver o campo<select value={read} onChange={(event) => {
      const visibility = event.target.value === 'master' ? 'master' : 'player';
      onChange({
        access: { read: visibility, write: calculated ? 'read_only' : visibility === 'master' && write !== 'read_only' ? 'master' : write },
        ...(visibility === 'master' && { show_on_card: false }),
      });
    }}>
      <option value="player">Jogador e mestre</option>
      <option value="master">Só o mestre</option>
    </select></label>
    <label>Quem pode alterar o campo<select value={field.access?.write ?? 'default'}
      onChange={(event) => {
        const option = allowed.find(({ value }) => value === event.target.value);
        onChange({ access: option ? { read, write: option.value } : undefined });
      }}>
      {read !== 'master' && <option value="default">Comportamento padrão</option>}
      {field.access && !allowed.some(({ value }) => value === write) && <option value={write}>Permissão atual incompatível</option>}
      {allowed.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    {field.required && !calculated && field.access && !['creation', 'player'].includes(write)
      && field.default_value === undefined && <p role="alert">Defina um valor inicial para este campo obrigatório.</p>}
  </details>;
}
