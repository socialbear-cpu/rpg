'use client';

import { characterSheetViews, sheetFieldAppearsIn } from '@rpg/contracts/sheet-views';
import type { CharacterSheetComponent, CharacterSheetView } from '@rpg/contracts/http/sheets';

const labels: Record<CharacterSheetView, string> = {
  creation: 'Criação',
  overview: 'Visualização',
  session: 'Em jogo',
  evolution: 'Evolução',
  master: 'Mestre',
};

export function SheetViewEditor({ field, onChange }: {
  field: CharacterSheetComponent;
  onChange: (views: CharacterSheetView[] | undefined) => void;
}) {
  const available = characterSheetViews.filter((view) => view === 'master' || field.access?.read !== 'master');
  const active = available.filter((view) => sheetFieldAppearsIn(field, view));
  return <details className="card">
    <summary>Apresentações de {field.label}</summary>
    <fieldset>
      <legend>Mostrar o campo em</legend>
      {available.map((view) => <label key={view}>
        <input type="checkbox" checked={active.includes(view)} disabled={active.length === 1 && active[0] === view}
          onChange={(event) => onChange(event.currentTarget.checked ? [...active, view] : active.filter((item) => item !== view))} />
        {labels[view]}
      </label>)}
      {field.views && <button type="button" onClick={() => onChange(undefined)}>Usar apresentações padrão</button>}
    </fieldset>
  </details>;
}
