import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';

export type RuleProps<K extends 'creation' | 'milestones'> = {
  definition: CharacterSheetDefinition;
  onChange: (next: CharacterSheetDefinition[K]) => void;
  onStructure: () => void;
};

export const ruleKey = () => 'rule_' + crypto.randomUUID().replaceAll('-', '');

export function replaceAt<T>(list: T[], index: number, next: T | undefined): T[] {
  return next === undefined ? list.filter((_, i) => i !== index) : list.map((item, i) => i === index ? next : item);
}

export function NumberInput({ label, value, min = 0, max = 1_000_000, onChange }: {
  label: string; value: number; min?: number; max?: number; onChange: (n: number) => void;
}) {
  return <label>{label}<input type="number" min={min} max={max} step={1} required
    value={Number.isFinite(value) ? value : ''} onChange={event => onChange(event.target.valueAsNumber)} /></label>;
}

export function NamedChoices({ options, selected = [], onChange }: {
  options: readonly {key: string; label: string}[];
  selected?: string[] | undefined;
  onChange: (keys: string[] | undefined) => void;
}) {
  const missing = selected.filter(key => !options.some(item => item.key === key));
  return <div className="sheet-rule-options">
    {[...options, ...missing.map(key => ({ key, label: 'Referência removida — desmarque para corrigir' }))].map(item =>
      <label key={item.key}><input type="checkbox" checked={selected.includes(item.key)}
        onChange={event => {
          const keys = event.target.checked ? [...selected, item.key] : selected.filter(key => key !== item.key);
          onChange(keys.length ? keys : undefined);
        }} />{item.label}</label>)}
  </div>;
}
