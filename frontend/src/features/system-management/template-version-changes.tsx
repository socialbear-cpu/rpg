import type { SystemTemplateComparison } from '@rpg/contracts/http/system-templates';

const sectionNames = {
  metadata: 'Metadados',
  sheet: 'Ficha e regras',
  progression: 'Progressão',
  catalog: 'Catálogo',
  settings: 'Configurações de jogo',
  dependencies: 'Dependências',
} satisfies Record<SystemTemplateComparison['changes'][number], string>;

export function TemplateVersionChanges({ comparison }: { comparison: SystemTemplateComparison }) {
  return <section aria-label="Diferenças entre versões">
    <p>Versão {comparison.from_version} → {comparison.to_version}</p>
    {comparison.changes.length ? <ul>{comparison.changes.map(section => <li key={section}>{sectionNames[section]}</li>)}</ul>
      : <p>As definições são iguais.</p>}
  </section>;
}
