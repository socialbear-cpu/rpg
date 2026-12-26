import { useEffect, useState } from 'react';
import type { EntityItemStack, EntityTemplateProfile } from '@rpg/contracts/http/entity-library';
import { getCharacterSheet } from '../../api/sheets';
import { getCatalogItem } from '../../api/store-administration';
import { RewardItemPicker } from '../system-events/event-rewards';
import { NamedChoices, replaceAt } from '../system-creation/sheet-rule-fields';
import './entity-profile.css';

function ItemStack({ systemId, stack, onChange }: {
  systemId: string; stack: EntityItemStack; onChange: (next?: EntityItemStack) => void;
}) {
  const [name, setName] = useState('Carregando item…');
  useEffect(() => {
    let active = true;
    getCatalogItem(systemId, stack.item_id).then(item => { if (active) setName(item.name); },
      () => { if (active) setName('Item indisponível'); });
    return () => { active = false; };
  }, [systemId, stack.item_id]);
  return <div className="entity-profile-row">
    <label>{name}<input aria-label={'Quantidade de ' + name} type="number" min={1} max={9999} required
      value={Number.isFinite(stack.quantity) ? stack.quantity : ''}
      onChange={event => onChange({ ...stack, quantity: event.target.valueAsNumber })} /></label>
    <button type="button" onClick={() => onChange()}>Remover item</button>
  </div>;
}

function Items({ systemId, items = [], action, onChange }: {
  systemId: string; items: EntityItemStack[] | undefined; action: string; onChange: (next: EntityItemStack[]) => void;
}) {
  const [picking, setPicking] = useState(false);
  return <>
    {items.map((stack, index) => <ItemStack key={stack.item_id} systemId={systemId} stack={stack}
      onChange={next => onChange(replaceAt(items, index, next))} />)}
    <button type="button" disabled={items.length >= 30} onClick={() => setPicking(true)}>{action}</button>
    {picking && <RewardItemPicker systemId={systemId} onClose={() => setPicking(false)} onSelect={id => {
      const found = items.findIndex(stack => stack.item_id === id);
      onChange(found < 0 ? [...items, {item_id: id, quantity: 1}] : replaceAt(items, found, {
        item_id: id, quantity: Math.min(9999, items[found]!.quantity + 1),
      }));
      setPicking(false);
    }} />}
  </>;
}

function assign<T>(values: Record<string, T> = {}, key: string, value: T | undefined) {
  const next = { ...values };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return next;
}

export function EntityProfileEditor({ systemId, publication, profile, onChange }: {
  systemId: string; publication?: string | undefined; profile: EntityTemplateProfile;
  onChange: (next: EntityTemplateProfile) => void;
}) {
  const [sheet, setSheet] = useState<Awaited<ReturnType<typeof getCharacterSheet>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    getCharacterSheet(systemId).then(result => { if (active) setSheet(result); }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [systemId, attempt]);
  const outdated = publication && sheet?.publication_id && publication !== sheet.publication_id;
  const definition = outdated ? undefined : sheet?.definition;
  const fields = definition?.steps.flatMap(step => step.components).filter(field =>
    field.type !== 'visual_composition' && !(field.type === 'number' && field.formula)) ?? [];
  const resources = definition?.resources ?? [];
  const resourceKeys = new Set([...resources.map(r => r.key), ...Object.keys(profile.resources ?? {})]);
  const missing = Object.keys(profile.attributes ?? {}).filter(key => !fields.some(f => f.key === key));
  const reward = profile.rewards ?? {};
  return <div className="entity-profile">
    {failed ? <p role="alert">Não foi possível carregar a ficha. Os dados salvos foram preservados.
      <button type="button" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button></p>
      : !sheet ? <p role="status">Carregando ficha…</p>
      : outdated ? <p>Esta ficha usa uma versão anterior. Os vínculos originais serão mantidos.</p>
      : <p>Deixe os campos em branco para usar os padrões da ficha publicada.</p>}
    {!!fields.length && <fieldset><legend>Atributos</legend>
      {fields.map(field => {
        const value = profile.attributes?.[field.key];
        const update = (next: string | string[] | number | undefined) =>
          onChange({ ...profile, attributes: assign(profile.attributes, field.key, next) });
        if (field.type === 'single_select') {
          const options = field.options.map(o => ({ key: o.value ?? o.label, label: o.label }));
          if (field.selection_mode === 'multiple') return <fieldset key={field.key}><legend>{field.label}</legend>
            <NamedChoices options={options} selected={Array.isArray(value) ? value : []} onChange={update} /></fieldset>;
          return <label key={field.key}>{field.label}<select value={value ?? ''} onChange={e => update(e.target.value || undefined)}>
            <option value="">Padrão da ficha</option>
            {options.map(o => <option key={o.key} value={o.key}>{o.label}</option>)}
          </select></label>;
        }
        return <label key={field.key}>{field.label}
          {field.type === 'number' ? <input type="number" step="any" min={Number.MIN_SAFE_INTEGER} max={Number.MAX_SAFE_INTEGER}
            value={value ?? ''} onChange={e => update(e.target.value ? e.target.valueAsNumber : undefined)} />
            : <textarea rows={field.type === 'long_text' ? 3 : 1} maxLength={10000}
              value={value ?? ''} onChange={e => update(e.target.value || undefined)} />}
        </label>;
      })}
    </fieldset>}
    {!!missing.length && (sheet || failed) && <small>Atributos preservados fora da ficha atual — {missing.join(', ')}</small>}
    {!!resourceKeys.size && <fieldset><legend>Recursos</legend>
      {[...resourceKeys].map(key => {
        const resource = resources.find(r => r.key === key);
        return <label key={key}>{resource?.label ?? key}
          <input type="number" min={resource?.minimum ?? -1000000} max={resource?.maximum ?? 1000000}
            placeholder={resource ? String(resource.initial) : undefined} value={profile.resources?.[key] ?? ''}
            onChange={e => onChange({ ...profile, resources: assign(profile.resources, key, e.target.value ? e.target.valueAsNumber : undefined) })} />
        </label>;
      })}
    </fieldset>}
    {(['abilities','effects'] as const).map(kind => {
      const options = definition?.[kind] ?? [];
      const current = profile[kind] ?? [];
      if (!options.length && !current.length) return null;
      const retained = current.filter(key => !options.some(o => o.key === key));
      return <fieldset key={kind}><legend>{kind === 'abilities' ? 'Habilidades' : 'Condições'}</legend>
        <NamedChoices options={options} selected={current.filter(key => !retained.includes(key))}
          onChange={keys => onChange({ ...profile, [kind]: [...retained, ...keys ?? []] })} />
        {!!retained.length && <small>Vínculos preservados — {retained.join(', ')}</small>}
      </fieldset>;
    })}
    <fieldset><legend>Inventário</legend>
      <Items systemId={systemId} items={profile.inventory} action="Adicionar ao inventário"
        onChange={inventory => onChange({ ...profile, inventory })} />
    </fieldset>
    <fieldset><legend>Recompensas</legend>
      <div className="entity-profile-row">
        {(['xp','currency'] as const).map(key => <label key={key}>{key === 'xp' ? 'Experiência (XP)' : 'Moedas'}
          <input type="number" min={0} max={1000000} value={reward[key] ?? ''}
            onChange={e => onChange({ ...profile, rewards: { ...reward, [key]: e.target.value ? e.target.valueAsNumber : undefined } })} /></label>)}
      </div>
      <Items systemId={systemId} items={reward.items} action="Adicionar item de recompensa"
        onChange={items => onChange({ ...profile, rewards: { ...reward, items } })} />
    </fieldset>
  </div>;
}
