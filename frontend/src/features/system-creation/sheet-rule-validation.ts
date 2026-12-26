import type { CharacterSheetDefinition } from '@rpg/contracts/http/sheets';
import { creationReferencesAreValid } from '@rpg/contracts/sheet-creation';

function integer(value: number, min = 0, max = 1_000_000) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function creationIssue(definition: CharacterSheetDefinition): string | undefined {
  const rules = definition.creation;
  if (!rules) return;
  for (const budget of rules.budgets ?? []) {
    if (!budget.label.trim() || !integer(budget.points)) return 'Preencha o nome e o total de pontos de cada orçamento.';
    for (const { minimum, maximum, costs } of budget.fields) {
      if (!integer(minimum, -1_000_000) || !integer(maximum, minimum))
        return 'Confira os limites de “' + budget.label + '”. O máximo deve ser igual ou maior que o mínimo.';
      if (costs && (costs.length !== maximum - minimum || costs.some((cost, i) => !integer(cost, costs[i - 1] ?? 0))))
        return 'Confira os custos de “' + budget.label + '”. Defina um custo por incremento, sem reduzir o custo anterior.';
    }
  }
  if (rules.templates?.some(template => !template.label.trim())) return 'Dê um nome a cada modelo de personagem.';
  if (rules.groups?.some(group => !integer(group.minimum, 0, 50) || !integer(group.maximum, Math.max(1, group.minimum), 50)))
    return 'Informe limites de escolha válidos. O máximo deve ser positivo e pelo menos igual ao mínimo.';
  const grants = [...(rules.templates ?? []), ...(rules.groups ?? []).flatMap(group => group.options ?? [])];
  if (grants.some(entry => entry.grants?.items?.some(item => !integer(item.quantity, 1, 1000))))
    return 'Informe uma quantidade entre 1 e 1000 para cada item inicial.';
  if (!creationReferencesAreValid(definition))
    return 'Confira as listas, recompensas e atributos da criação. Um atributo rolado não pode receber pontos ou um valor de modelo.';
}

export function milestoneIssue(definition: CharacterSheetDefinition): string | undefined {
  const fields = definition.steps.flatMap(step => step.components);
  for (const milestone of definition.milestones ?? []) {
    if (!milestone.label.trim() || milestone.choices.some(choice => !choice.label.trim()))
      return 'Dê um nome a cada marco e a cada escolha.';
    if (milestone.level !== undefined && !integer(milestone.level, 2))
      return 'O nível de “' + milestone.label + '” deve ser um inteiro a partir de 2.';
    for (const choice of milestone.choices) {
      if (Object.entries(choice.attributes ?? {}).some(([key, value]) => !integer(value, -1_000_000) || value === 0 ||
        !fields.some(f => f.key === key && f.type === 'number' && !f.formula && f.access?.read === 'player' && f.access.write === 'evolution')))
        return 'Em “' + choice.label + '”, use um atributo alterável ao evoluir e um ajuste inteiro diferente de zero.';
      if (Object.entries(choice.resources ?? {}).some(([key, value]) => !integer(value, 1) || !definition.resources?.some(r => r.key === key)))
        return 'Em “' + choice.label + '”, escolha um recurso existente e um aumento inteiro positivo.';
      if (choice.ability_keys?.some(key => !definition.abilities?.some(a => a.key === key)))
        return 'Desmarque as habilidades removidas em “' + choice.label + '”.';
    }
  }
}
