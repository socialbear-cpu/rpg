'use client';
import{useSystemModule}from'../system-management/system-modules-context';

import { UiIcon } from '../shell/ui-icon';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useRef, useState, type KeyboardEvent } from 'react';
import type { CharacterInventory, CharacterSheetDefinition, SystemCharacter, VoiceTable } from '../../api';
import type { CharacterSheetComponent, CharacterSheetStep } from '../../api';
import { sheetModifierTotals } from '@rpg/contracts/sheet-expressions';
import { characterSheetComponentIsVisible } from '../character-sheet/conditions';
import { CharacterResourcePanel } from './character-resource-panel';
import { CharacterEffectPanel, useCharacterEffects } from './character-effect-panel';
import { CharacterBaseAttributeEditor } from './character-base-attribute-editor';
import { CharacterSheetFieldEditor } from './character-sheet-field-editor';
import { CharacterRestAction } from './character-rest-action';
import { CharacterSheetActions } from './character-sheet-actions';

function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'Não preenchido';
  if (Array.isArray(value)) return value.map(displayValue).join(', ');
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function safeImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    return new URL(value).protocol === 'https:' ? value : null;
  } catch {
    return null;
  }
}

function selectedOptionLabels(component: Extract<CharacterSheetComponent, { type: 'single_select' }>, value: unknown) {
  const selectedValues = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : typeof value === 'string' ? [value] : [];
  const matches = selectedValues.map((selected) => component.options.find((option) => (option.value ?? option.label) === selected));
  const rendered = matches.flatMap((option, index) => option
    ? [{ label: option.label, description: option.description, imageUrl: safeImageUrl(option.image_url) }]
    : selectedValues[index] ? [{ label: selectedValues[index]!, description: undefined, imageUrl: null }] : []);
  return rendered.length > 0 ? rendered : [{ label: 'Não preenchido', description: undefined, imageUrl: null }];
}

function CharacterSheetValue({ component, value, modifier }: {
  component: Exclude<CharacterSheetComponent, { type: 'visual_composition' }>;
  value: unknown;
  modifier: number | undefined;
}) {
  if (component.control?.kind === 'repeater' && typeof value === 'string' && value !== '') {
    return <ul>{value.split('\n').map((item, index) => <li key={index}>{item}</li>)}</ul>;
  }
  if (component.type === 'single_select') {
    return <div className="character-record-selected-options">{selectedOptionLabels(component, value).map((option, index) =>
      <div className="character-record-selected-option" key={`${option.label}-${index}`}>
        {option.imageUrl && <img src={option.imageUrl} alt="" />}
        <div><strong>{option.label}</strong>{option.description && <p>{option.description}</p>}</div>
      </div>)}</div>;
  }
  return <>
    <p className={`character-record-value${component.type === 'long_text' ? ' is-long' : ''}`}>{displayValue(value)}</p>
    {component.type === 'number' && typeof value === 'number' && modifier !== undefined
      && <p>Valor efetivo <strong>{value + modifier}</strong></p>}
  </>;
}

function SheetArt({ step, compositionKey, excludeCompositions = [] }: { step: CharacterSheetStep; compositionKey?: string; excludeCompositions?: string[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const elements = step.elements ?? [];
  if (elements.length === 0) return null;
  const compositions = compositionKey ? [compositionKey] : [...new Set(elements.map((element) => element.composition_key ?? 'composition_1'))].filter((key) => !excludeCompositions.includes(key));
  if (compositions.length === 0) return null;
  return <>{compositions.map((compositionKey, index) => <div key={compositionKey} className={`character-record-sheet-art-frame${expanded === compositionKey ? ' is-expanded' : ''}`}>
    <button type="button" className="character-record-refresh" aria-expanded={expanded === compositionKey} onClick={() => setExpanded(value => value === compositionKey ? null : compositionKey)}>{expanded === compositionKey ? 'Reduzir composição' : 'Ampliar composição'}</button>
    <div className="character-record-sheet-art" aria-label={`Composição visual ${index + 1}: ${step.label}`}>
    {elements.filter((element) => (element.composition_key ?? 'composition_1') === compositionKey).map((element) => <div key={element.key} className="character-record-sheet-art-element" style={{
      left: `${element.x}%`, top: `${element.y}%`, width: `${element.width}%`, height: `${element.height}%`,
      transform: `rotate(${element.rotation}deg)`,
    }}>
      {element.type === 'text' ? element.text : <img src={element.image_url} alt={element.description || 'Imagem da ficha'} />}
    </div>)}
    </div>
  </div>)}</>;
}

function CharacterSheetView({ character, definition, experience, error, refreshing, onResourceChange, shareTableId, targetTable }: {
  character: SystemCharacter;
  definition: CharacterSheetDefinition | null;
  experience: { level: number; total_xp: number; xp_in_level: number; xp_to_next_level: number } | null;
  error: string | null;
  refreshing: boolean;
  onResourceChange: () => void;
  shareTableId: string | null;
  targetTable: VoiceTable | null;
}) {
  const hasEffects = !!definition?.effects?.length;
  const hasEffectPanel = hasEffects || !!definition?.rule_events?.length;
  const effects = useCharacterEffects(character.game_system_id, character.id, hasEffectPanel && !error, refreshing, onResourceChange);
  if (error) return <p role="alert" className="character-record-notice">{error}</p>;
  if (!definition) return <BifrostLoading variant="panel" label="Carregando ficha..." />;

  const canRest = definition.effects?.some(({ activate_on }) => activate_on === 'rest')
    || definition.resources?.some(({ rest_recovery }) => !!rest_recovery)
    || definition.actions?.some(({ uses_per_rest }) => uses_per_rest !== undefined);
  const temporaryModifiers = effects.state?.effects.flatMap(({ active, modifier }) => active && modifier ? [modifier] : []) ?? [];
  const modifierTotals = sheetModifierTotals([...(definition.modifiers ?? []), ...temporaryModifiers]);
  const watchedAttributes = new Set((definition.effects ?? []).flatMap(({ activate_on }) =>
    typeof activate_on === 'object' && activate_on.event === 'attribute_threshold' ? [activate_on.attribute_key] : []));
  const pendingModifiers = hasEffects && (!effects.state || effects.loadError);
  const componentsByStep = new Map(definition.steps.map((step) => [step.key, [...step.components]
    .filter((component) => characterSheetComponentIsVisible(step, component, character.attributes))
    .sort((a, b) => a.position - b.position).map((component) => ({ step, component }))]));
  const visibleSteps = [...definition.steps]
    .sort((a, b) => a.position - b.position)
      .filter((step) => (componentsByStep.get(step.key)?.length ?? 0) > 0 || (step.elements?.length ?? 0) > 0);

  return <>
    {!!definition.actions?.length && <CharacterSheetActions actions={definition.actions} resources={definition.resources ?? []}
      effects={definition.effects ?? []}
      fields={definition.steps.flatMap(({ components }) => components)}
      shareTableId={shareTableId}
      targetTable={targetTable}
      systemId={character.game_system_id} characterId={character.id} refreshing={effects.busy} onRefresh={onResourceChange} />}
    {canRest && <CharacterRestAction systemId={character.game_system_id} characterId={character.id}
      refreshing={effects.busy} onRefresh={onResourceChange} />}
    {hasEffectPanel && <CharacterEffectPanel {...effects} />}
    {!!definition.resources?.length && <CharacterResourcePanel key={character.id}
      systemId={character.game_system_id} characterId={character.id} refreshing={refreshing} onResourceChange={onResourceChange} />}
    {experience && <section className="character-record-experience" aria-label="Experiência do personagem">
      <div><span>Nível</span><strong>{experience.level}</strong></div>
      <div><span>Experiência total</span><strong>{experience.total_xp} XP</strong></div>
      <div><span>Próximo nível</span><strong>{experience.xp_in_level} / {experience.xp_in_level + experience.xp_to_next_level} XP</strong></div>
      <progress aria-label="Progresso para o próximo nível" max={100} value={experience.xp_in_level + experience.xp_to_next_level > 0 ? Math.min(100, Math.max(0, experience.xp_in_level / (experience.xp_in_level + experience.xp_to_next_level) * 100)) : 0} />
    </section>}
    {visibleSteps.length === 0
      ? <p className="character-record-notice">Esta ficha ainda não possui campos preenchidos ou visíveis.</p>
      : visibleSteps.map((step) => <section className="character-record-sheet-section" key={step.key}>
        <SheetArt step={step} excludeCompositions={step.components.filter((component) => component.type === 'visual_composition').map((component) => component.composition_key)} />
        <div className="character-record-fields">
          {(componentsByStep.get(step.key) ?? []).map(({ component }) => component.type === 'visual_composition'
            ? <article className={`character-record-field character-record-visual-field width-${component.width}`} key={component.key}><h3>{component.label}</h3><SheetArt step={step} compositionKey={component.composition_key} /></article>
            : <article className={`character-record-field width-${component.width}`} key={component.key}>
              <h3>{component.label}</h3>
              <CharacterSheetValue component={component} value={character.attributes[component.key]}
                modifier={pendingModifiers ? undefined : modifierTotals.get(component.key)} />
              {!component.access && component.type === 'number' && !component.formula && watchedAttributes.has(component.key) && character.sheet_revision !== undefined
                && <CharacterBaseAttributeEditor systemId={character.game_system_id} characterId={character.id} fieldKey={component.key}
                  label={component.label} value={character.attributes[component.key]} revision={character.sheet_revision}
                  refreshing={refreshing} onRefresh={onResourceChange} />}
              {(component.access?.write === 'player' || (component.access?.write === 'evolution' && (experience?.level ?? 0) > 1))
                && <CharacterSheetFieldEditor character={character} component={component} step={step}
                  refreshing={refreshing} onRefresh={onResourceChange} />}
            </article>)}
        </div>
      </section>)}
  </>;
}

function itemCategory(item: CharacterInventory['stacks'][number]): string {
  const configuredCategory = item.rules_data.category;
  if (typeof configuredCategory === 'string' && configuredCategory.trim()) return configuredCategory.trim();
  const knownCategories: Record<string, string> = {
    equipment: 'Equipamentos',
    consumable: 'Consumíveis',
    material: 'Materiais',
    misc: 'Outros itens',
  };
  return knownCategories[item.item_type] ?? (item.item_type || 'Outros itens');
}

function itemAttributes(item: CharacterInventory['stacks'][number]) {
  return Object.entries(item.rules_data).filter(([key]) => key !== 'image_url');
}

export function CharacterInventoryView({ inventory, selectedStackId, onSelect }: {
  inventory: CharacterInventory | null;
  selectedStackId: string | null;
  onSelect: (stackId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
  const categoryOptions = [...new Set((inventory?.stacks ?? []).map(itemCategory))];
  const filteredStacks = (inventory?.stacks ?? []).filter(stack => (!categoryFilter || itemCategory(stack) === categoryFilter)
    && normalize(`${stack.item_name} ${stack.description ?? ''} ${itemCategory(stack)}`).includes(normalize(query.trim())));
  const selectedStack = filteredStacks.find((stack) => stack.stack_id === selectedStackId) ?? null;
  const categories = new Map<string, NonNullable<typeof inventory>['stacks']>();
  for (const stack of filteredStacks) {
    const category = itemCategory(stack);
    const current = categories.get(category) ?? [];
    current.push(stack);
    categories.set(category, current);
  }

  if (!inventory) return <p className="character-record-notice">O inventário ainda não foi carregado.</p>;
  if (inventory.stacks.length === 0) return <p className="character-record-notice">Seu inventário está vazio.</p>;

  return <>
    <div className="character-inventory-filters">
      <label>Buscar no inventário<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label>Categoria do inventário<select value={categoryFilter} onChange={event => setCategoryFilter(event.target.value)}><option value="">Todas as categorias</option>{categoryOptions.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
    </div>
    {filteredStacks.length === 0 && <p className="character-record-notice" role="status">Nenhum item encontrado. <button type="button" className="character-record-refresh" onClick={() => { setQuery(''); setCategoryFilter(''); }}>Limpar filtros</button></p>}
    <div className="character-record-inventory-layout">
    <div className="character-record-inventory-categories">
      {[...categories.entries()].map(([category, stacks]) => <section className="character-record-inventory-category" key={category}>
        <header><span>{stacks.length} {stacks.length === 1 ? 'item' : 'itens'}</span><h2>{category}</h2></header>
        <div className="character-record-inventory-grid">
          {stacks.map((stack) => {
            const imageUrl = safeImageUrl(stack.rules_data.image_url);
            return <button type="button" className={`character-record-item${selectedStackId === stack.stack_id ? ' is-selected' : ''}`} key={stack.stack_id} aria-pressed={selectedStackId === stack.stack_id} onClick={() => onSelect(stack.stack_id)}>
              <span className="character-record-item-art">{imageUrl ? <img src={imageUrl} alt="" /> : <span aria-hidden="true"><UiIcon name="package" /></span>}</span>
              <span className="character-record-item-name">{stack.item_name}</span>
              <span className="character-record-item-quantity" aria-label={`Quantidade: ${stack.quantity}`}>×{stack.quantity}</span>
            </button>;
          })}
        </div>
      </section>)}
    </div>
    {selectedStack && <aside className="character-record-item-detail" aria-live="polite">
      <span className="character-entry-eyebrow">DETALHES DO ITEM</span>
      <h2>{selectedStack.item_name}</h2>
      <p className="character-record-item-category-label">{itemCategory(selectedStack)}</p>
      <p>{selectedStack.description || 'Sem descrição.'}</p>
      <dl>
        <div><dt>Quantidade</dt><dd>{selectedStack.quantity}</dd></div>
        <div><dt>Tipo</dt><dd>{selectedStack.item_type}</dd></div>
        {itemAttributes(selectedStack).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{displayValue(value)}</dd></div>)}
        {Object.keys(selectedStack.metadata).length > 0 && <div className="character-record-item-metadata"><dt>Características da pilha</dt><dd>{Object.entries(selectedStack.metadata).map(([key, value]) => <span key={key}><strong>{key}:</strong> {displayValue(value)}</span>)}</dd></div>}
      </dl>
    </aside>}
    </div>
  </>;
}

export function CharacterRecord({ character, definition, experience, inventory, activeTab:requestedTab, onTabChange, loading, sheetError, inventoryError, onRefresh, onClose, embedded = false, shareTableId = null, targetTable = null }: {
  character: SystemCharacter;
  definition: CharacterSheetDefinition | null;
  experience: CharacterSheetViewExperience;
  inventory: CharacterInventory | null;
  activeTab: 'sheet' | 'inventory';
  onTabChange: (tab: 'sheet' | 'inventory') => void;
  loading: boolean;
  sheetError: string | null;
  inventoryError: string | null;
  onRefresh: () => void;
  onClose: () => void;
  embedded?: boolean;
  shareTableId?: string | null;
  targetTable?: VoiceTable | null;
}) {
  const inventoryEnabled=useSystemModule('inventory'),experienceEnabled=useSystemModule('experience'),activeTab=requestedTab==='inventory'&&!inventoryEnabled?'sheet':requestedTab;
  const [selectedStackId, setSelectedStackId] = useState<string | null>(null);
  const tabButtons = useRef<Partial<Record<'sheet' | 'inventory', HTMLButtonElement>>>({});
  const tabPanelNeedsTabStop = activeTab === 'sheet' || inventoryError !== null || (inventory?.stacks.length ?? 0) === 0;
  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if(!inventoryEnabled)return;
    const nextTab = event.key === 'ArrowRight' ? (activeTab === 'sheet' ? 'inventory' : 'sheet')
      : event.key === 'ArrowLeft' ? (activeTab === 'sheet' ? 'inventory' : 'sheet')
        : event.key === 'Home' ? 'sheet'
          : event.key === 'End' ? 'inventory' : null;
    if (!nextTab) return;
    event.preventDefault();
    onTabChange(nextTab);
    tabButtons.current[nextTab]?.focus();
  }
  return <section className={`character-record-page${embedded ? ' is-embedded' : ''}`} aria-labelledby="character-record-title">
    <div className="character-record-topline">
      {!embedded && <button type="button" className="character-record-back" onClick={onClose}>← Voltar à aventura</button>}
      <button type="button" className="character-record-refresh" onClick={onRefresh} disabled={loading}>{loading ? <BifrostLoading variant="inline" label="Atualizando..." /> : 'Atualizar dados'}</button>
    </div>
    <header className="character-record-heading">
      <span className="character-entry-eyebrow">{activeTab === 'inventory' ? 'INVENTÁRIO DA AVENTURA' : 'FICHA DA AVENTURA'}</span>
      <h1 id="character-record-title">{character.character_name}</h1>
      <p>{activeTab === 'inventory' ? 'Itens e características deste personagem.' : 'Ficha e inventário deste personagem.'}</p>
    </header>
    <div className="character-record-tabs bifrost-tab-list--segment" role="tablist" aria-label="Dados do personagem">
      <button ref={(element) => { tabButtons.current.sheet = element ?? undefined; }} id="character-record-tab-sheet" type="button" role="tab" aria-selected={activeTab === 'sheet'} aria-controls="character-record-panel" tabIndex={activeTab === 'sheet' ? 0 : -1} className="bifrost-tab" onKeyDown={handleTabKeyDown} onClick={() => onTabChange('sheet')}>Ficha</button>
      {inventoryEnabled&&<button ref={(element) => { tabButtons.current.inventory = element ?? undefined; }} id="character-record-tab-inventory" type="button" role="tab" aria-selected={activeTab === 'inventory'} aria-controls="character-record-panel" tabIndex={activeTab === 'inventory' ? 0 : -1} className="bifrost-tab" onKeyDown={handleTabKeyDown} onClick={() => onTabChange('inventory')}>Inventário <span>{inventory?.stacks.length ?? 0}</span></button>}
    </div>
    <div id="character-record-panel" role="tabpanel" aria-labelledby={activeTab === 'sheet' ? 'character-record-tab-sheet' : 'character-record-tab-inventory'} className="character-record-panel" tabIndex={tabPanelNeedsTabStop ? 0 : undefined}>
      {activeTab === 'sheet'
        ? <CharacterSheetView key={character.id} character={character} definition={definition} experience={experienceEnabled?experience:null} error={sheetError} refreshing={loading} onResourceChange={onRefresh} shareTableId={shareTableId} targetTable={targetTable} />
        : inventoryError
          ? <p role="alert" className="character-record-notice">{inventoryError}</p>
          : <CharacterInventoryView key={character.id} inventory={inventory} selectedStackId={selectedStackId} onSelect={setSelectedStackId} />}
    </div>
  </section>;
}

type CharacterSheetViewExperience = { level: number; total_xp: number; xp_in_level: number; xp_to_next_level: number } | null;
