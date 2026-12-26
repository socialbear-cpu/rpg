import type { SheetMilestone, MilestoneChoice } from '@rpg/contracts/http/progression';
import { NamedChoices, NumberInput, replaceAt, ruleKey, type RuleProps } from './sheet-rule-fields';

const newChoice = (): MilestoneChoice => ({ key: ruleKey(), label: 'Nova escolha' });

function Changes({ title, options, values = {}, onChange, min }: {
  title: string; options: {key: string; label: string}[]; values: Record<string, number> | undefined;
  onChange: (next: Record<string, number> | undefined) => void; min: number;
}) {
  const keys = Object.keys(values);
  const available = options.filter(option => !keys.includes(option.key));
  return <>
    {keys.map(key => <div className="sheet-rule-options" key={key}>
      <NumberInput label={title + ' · ' + (options.find(o => o.key === key)?.label ?? 'Referência indisponível')}
        min={min} value={values[key]!} onChange={amount => onChange({ ...values, [key]: amount })} />
      <button type="button" onClick={() => {
        const next = { ...values };
        delete next[key];
        onChange(keys.length === 1 ? undefined : next);
      }}>Remover ajuste</button>
    </div>)}
    {available.length > 0 && keys.length < 10 && <label>{title}
      <select value="" onChange={event => onChange({ ...values, [event.target.value]: 1 })}>
        <option disabled value="">Adicionar ajuste…</option>
        {available.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
      </select>
    </label>}
  </>;
}

export function SheetMilestoneEditor({ definition, onChange, onStructure }: RuleProps<'milestones'>) {
  const milestones = definition.milestones ?? [];
  const attributes = definition.steps.flatMap(step => step.components)
    .filter(field => field.type === 'number' && !field.formula && field.access?.read === 'player' && field.access.write === 'evolution');
  const referenced = (key: string, choice?: string) => milestones.some(m =>
    m.after?.milestone_key === key && (!choice || m.after.choice_key === choice));
  return <div className="sheet-rules">
    {!attributes.length && <p>Para ajustar atributos, use um número sem fórmula e marque “Jogador ao evoluir” nas permissões. <button type="button" onClick={onStructure}>Abrir estrutura</button></p>}
    {milestones.map((milestone, i) => {
      const patch = (changes: Partial<SheetMilestone>) => onChange(replaceAt(milestones, i, { ...milestone, ...changes }));
      const previous = milestones.slice(0, i).flatMap(m => m.choices.map(c => ({
        value: m.key + '/' + c.key, label: m.label + ' — ' + c.label, after: { milestone_key: m.key, choice_key: c.key },
      })));
      return <fieldset key={milestone.key}>
        <legend>Marco {i + 1}</legend>
        <label>Nome do marco<input maxLength={80} value={milestone.label} onChange={e => patch({ label: e.target.value })} /></label>
        <label><input type="checkbox" checked={milestone.level === undefined}
          onChange={e => patch({ level: e.target.checked ? undefined : 2 })} />Marco narrativo</label>
        {milestone.level === undefined ? <p>O mestre aprova a escolha, sem exigir um nível.</p> : <>
          <NumberInput label="Nível necessário" value={milestone.level} min={2} onChange={level => patch({ level })} />
          <label><input type="checkbox" checked={!!milestone.requires_approval}
            onChange={e => patch({ requires_approval: e.target.checked })} />Pedir aprovação ao atingir o nível</label>
        </>}
        {!!previous.length && <label>Escolha anterior<select
          value={milestone.after ? milestone.after.milestone_key + '/' + milestone.after.choice_key : ''}
          onChange={e => patch({ after: previous.find(p => p.value === e.target.value)?.after })}>
          <option value="">Sem pré-requisito</option>
          {previous.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
        </select></label>}
        {milestone.choices.map((choice, j) => {
          const edit = (changes: Partial<MilestoneChoice>) => patch({ choices: replaceAt(milestone.choices, j, { ...choice, ...changes }) });
          return <fieldset key={choice.key}>
            <legend>Escolha {j + 1}</legend>
            <label>Nome da escolha<input maxLength={80} value={choice.label} onChange={e => edit({ label: e.target.value })} /></label>
            <Changes title="Alterar atributo" min={-1_000_000} options={attributes} values={choice.attributes} onChange={attributes => edit({ attributes })} />
            <Changes title="Aumentar recurso" min={1} options={definition.resources ?? []} values={choice.resources} onChange={resources => edit({ resources })} />
            {!!(definition.abilities?.length || choice.ability_keys?.length) && <>
              <strong>Conceder habilidades</strong>
              <NamedChoices options={definition.abilities ?? []} selected={choice.ability_keys} onChange={ability_keys => edit({ ability_keys })} />
            </>}
            {milestone.choices.length > 1 && <button type="button" disabled={referenced(milestone.key, choice.key)}
              onClick={() => patch({ choices: replaceAt(milestone.choices, j, undefined) })}>Remover escolha</button>}
          </fieldset>;
        })}
        <div className="sheet-rule-options">
          <button type="button" disabled={milestone.choices.length >= 10}
            onClick={() => patch({ choices: [...milestone.choices, newChoice()] })}>Adicionar escolha</button>
          <button type="button" disabled={referenced(milestone.key)}
            onClick={() => onChange(milestones.length === 1 ? undefined : replaceAt(milestones, i, undefined))}>Remover marco</button>
        </div>
        {referenced(milestone.key) && <p>Desvincule a escolha nos marcos seguintes antes de removê-la.</p>}
      </fieldset>;
    })}
    <button type="button" disabled={milestones.length >= 30} onClick={() => onChange([...milestones,
      { key: ruleKey(), label: 'Novo marco', level: 2, choices: [newChoice()] },
    ])}>Adicionar marco</button>
  </div>;
}
