'use client';
import{useSystemModule}from'../system-management/system-modules-context';

import { UiIcon } from '../shell/ui-icon';
import { Modal } from '../shell/modal';

import { BifrostLoading } from '../loading/bifrost-loading';

import { useRef, useState, type KeyboardEvent } from 'react';
import type { CharacterInventory, CharacterSheetDefinition, SystemCharacter, VoiceTable } from '../../api';
import type { CharacterSheetView as SheetView } from '@rpg/contracts/http/sheets';
import { CharacterWallet } from '../store/character-wallet';
import { CharacterMissions } from '../missions/character-missions';
import { resolveSheetModifiers, sheetModifierTotals } from '@rpg/contracts/sheet-expressions';
import { sheetFieldAppearsIn } from '@rpg/contracts/sheet-views';
import { sheetViewSteps } from '../character-sheet/sheet-views';
import { CharacterSheetSections, displayValue, safeImageUrl } from './character-sheet-sections';
import { CharacterResourcePanel } from './character-resource-panel';
import { CharacterEffectPanel, useCharacterEffects } from './character-effect-panel';
import { CharacterBaseAttributeEditor } from './character-base-attribute-editor';
import { CharacterSheetFieldEditor } from './character-sheet-field-editor';
import { CharacterRestAction } from './character-rest-action';
import { CharacterSheetActions } from './character-sheet-actions';
import { CharacterEquipmentPanel, useCharacterEquipment } from './character-equipment-panel';
import { consumeCharacterItem } from '../../api/inventory';
import { ApiError } from '../../api/client';
import { CharacterMilestonePanel } from '../experience/character-milestones';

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
  const [selectedView, setSelectedView] = useState<Extract<SheetView, 'overview' | 'session' | 'evolution'>>('session');
  const [compact, setCompact] = useState(false);
  const attributesPanel = useRef<HTMLDivElement>(null);
  const effectsEnabled = useSystemModule('effects');
  const resourcesEnabled = useSystemModule('resources');
  const abilitiesEnabled = useSystemModule('abilities');
  const experienceEnabled = useSystemModule('experience');
  const hasEffects = effectsEnabled && !!definition?.effects?.length;
  const hasEffectPanel = hasEffects || !!definition?.rule_events?.length;
  const effects = useCharacterEffects(character.game_system_id, character.id, hasEffectPanel && !error, refreshing, onResourceChange);
  const inventoryEnabled = useSystemModule('inventory');
  const { equipment } = useCharacterEquipment(character.game_system_id, character.id, refreshing,
    inventoryEnabled && !!definition?.equipment_slots?.length && !error);
  if (error) return <p role="alert" className="character-record-notice">{error}</p>;
  if (!definition) return <BifrostLoading variant="panel" label="Carregando ficha..." />;

  const canRest = definition.effects?.some(({ activate_on }) => activate_on === 'rest')
    || definition.resources?.some(({ rest_recovery }) => !!rest_recovery)
    || definition.actions?.some(({ uses_per_rest, recharge_minutes }) => uses_per_rest !== undefined && recharge_minutes === undefined);
  const temporaryModifiers = effects.state?.effects.flatMap(({ active, modifier }) => active && modifier ? [modifier] : []) ?? [];
  const unavailable = new Set<string>();
  const permanent = resolveSheetModifiers(definition.modifiers ?? [], definition.steps.flatMap(step => step.components),
    character.attributes, key => unavailable.add(key));
  const modifierTotals = sheetModifierTotals([...permanent, ...temporaryModifiers, ...(equipment?.modifiers ?? [])]);
  for (const key of unavailable) modifierTotals.delete(key);
  const watchedAttributes = new Set((definition.effects ?? []).flatMap(({ activate_on }) =>
    typeof activate_on === 'object' && activate_on.event === 'attribute_threshold' ? [activate_on.attribute_key] : []));
  const pendingModifiers = hasEffects && (!effects.state || effects.loadError);
  const milestones = (definition.milestones ?? []).filter(milestone => experienceEnabled || milestone.level === undefined);
  const hasMilestones = milestones.length > 0;
  const hasEvolution = hasMilestones || definition.steps.some((step) => step.components.some((field) => sheetFieldAppearsIn(field, 'evolution')));
  const view = selectedView === 'evolution' && !hasEvolution ? 'session' : selectedView;
  const visibleSteps = sheetViewSteps(definition, view, character.attributes);

  const sessionFields = visibleSteps.flatMap(step => step.components).filter(field => field.access?.read !== 'master');
  const numbers = sessionFields.filter(field => field.type === 'number' && typeof character.attributes[field.key] === 'number');
  const summary = compact && view === 'session' && numbers.length > 0;
  const hasSessionTools = view === 'session' && (!!definition.actions?.length || canRest || hasEffectPanel
    || (resourcesEnabled && !!definition.resources?.length));

  return <>
    {unavailable.size > 0 && <p role="alert">Não foi possível calcular um ajuste. Confira os valores dos atributos.</p>}
    <div className="character-record-subbar">
      <div className="character-record-tabs character-record-views bifrost-tab-list--segment" role="group" aria-label="Apresentação da ficha">
        <button className="bifrost-tab" type="button" aria-pressed={view === 'overview'} onClick={() => setSelectedView('overview')}><UiIcon name="sheet" />Visualização</button>
        <button className="bifrost-tab" type="button" aria-pressed={view === 'session'} onClick={() => setSelectedView('session')}><UiIcon name="swords" />Em jogo</button>
        {hasEvolution && <button className="bifrost-tab" type="button" aria-pressed={view === 'evolution'}
          onClick={() => setSelectedView('evolution')}><UiIcon name="bridge" />Evolução</button>}
      </div>
      <div className="character-record-subbar-actions">
        {view === 'session' && numbers.length > 0 && <button type="button" className="character-record-refresh"
          aria-pressed={summary} onClick={() => setCompact(value => !value)}>Ficha compacta</button>}
        {!summary && hasSessionTools && visibleSteps.length > 0 && <button type="button" className="character-record-refresh character-record-jump"
          onClick={() => {
            attributesPanel.current?.focus({ preventScroll: true });
            attributesPanel.current?.scrollIntoView({ block: 'start' });
          }}><UiIcon name="sheet" />Ir para campos da ficha</button>}
      </div>
    </div>
    {summary && <div className="character-record-accessories" role="group" aria-label="Atributos em jogo">
      {numbers.map(({ key, label }) => {
        const value = character.attributes[key] as number;
        const bonus = pendingModifiers ? undefined : modifierTotals.get(key);
        return <span className="character-record-field" key={key}>{label} <strong>{value}</strong>
          {bonus !== undefined && bonus !== 0 && <> · efetivo <strong>{value + bonus}</strong></>}
        </span>;
      })}
    </div>}
    {!summary && experience && <section className="character-record-experience" aria-label="Experiência do personagem">
      <div><span>Nível</span><strong>{experience.level}</strong></div>
      <div><span>Experiência total</span><strong>{experience.total_xp} XP</strong></div>
      {experience.xp_to_next_level === 0 ? <div><strong>Nível máximo</strong></div> : <>
        <div><span>Próximo nível</span><strong>{experience.xp_in_level} / {experience.xp_in_level + experience.xp_to_next_level} XP</strong></div>
        <progress aria-label="Progresso para o próximo nível" max={100} value={Math.min(100, Math.max(0, experience.xp_in_level / (experience.xp_in_level + experience.xp_to_next_level) * 100))} />
      </>}
    </section>}
    <div className="character-record-workspace" data-session-tools={hasSessionTools && !summary || undefined}>
      {hasSessionTools && <aside className="character-record-session" aria-label="Controles de sessão">
        {canRest && <CharacterRestAction systemId={character.game_system_id} characterId={character.id}
          refreshing={effects.busy} onRefresh={onResourceChange} />}
        {resourcesEnabled && !!definition.resources?.length && <CharacterResourcePanel key={character.id}
          systemId={character.game_system_id} characterId={character.id} refreshing={refreshing} onResourceChange={onResourceChange} />}
        {!!definition.actions?.length && <CharacterSheetActions actions={definition.actions} abilities={abilitiesEnabled ? definition.abilities : undefined} resources={definition.resources ?? []}
          effects={definition.effects ?? []}
          fields={sessionFields}
          shareTableId={shareTableId}
          targetTable={targetTable}
          systemId={character.game_system_id} characterId={character.id} refreshing={refreshing || effects.busy} onRefresh={onResourceChange} />}
        {hasEffectPanel && <CharacterEffectPanel {...effects} />}
      </aside>}
      <div hidden={summary} className="character-record-attributes" ref={attributesPanel} tabIndex={-1} role="region" aria-label="Campos do personagem">
        {view === 'evolution' && experience && experience.level < 2
          && <p className="character-record-notice">Os campos de evolução podem ser alterados a partir do nível 2.</p>}
        {view === 'evolution' && hasMilestones && <CharacterMilestonePanel key={character.id} systemId={character.game_system_id}
          characterId={character.id} milestones={milestones} refreshing={refreshing} onChange={onResourceChange} />}
        {!visibleSteps.length && <p className="character-record-notice">Nenhum campo visível nesta apresentação.</p>}
        <CharacterSheetSections key={view} steps={visibleSteps} values={character.attributes}
          modifiers={pendingModifiers ? undefined : modifierTotals} renderEditor={(component, step) => {
            if (view === 'session' && !component.access && component.type === 'number' && !component.formula
              && watchedAttributes.has(component.key) && character.sheet_revision !== undefined) {
              return <CharacterBaseAttributeEditor systemId={character.game_system_id} characterId={character.id} fieldKey={component.key}
                label={component.label} value={character.attributes[component.key]} revision={character.sheet_revision}
                refreshing={refreshing} onRefresh={onResourceChange} />;
            }
            if ((view === 'session' && component.access?.write === 'player')
              || (view === 'evolution' && component.access?.write === 'evolution' && (experience?.level ?? 0) >= 2)) {
              return <CharacterSheetFieldEditor character={character} component={component} step={step}
                refreshing={refreshing} onRefresh={onResourceChange} />;
            }
            return null;
          }} />
      </div>
    </div>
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
  const { weight, capacity, durability, uses, custom } = item.item_rules?.properties ?? {};
  return [
    ...Object.entries(item.rules_data).filter(([key]) => key !== 'image_url'),
    ...Object.entries({ Peso: weight, Capacidade: capacity, Durabilidade: item.metadata.remaining_durability ?? durability, Usos: uses, ...custom })
      .filter(([, value]) => value !== undefined),
  ];
}

export function CharacterInventoryView({ inventory, selectedStackId, onSelect, onConsume, consuming }: {
  inventory: CharacterInventory | null;
  selectedStackId: string | null;
  onSelect: (stackId: string) => void;
  onConsume?: (stackId: string) => void;
  consuming?: boolean;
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
        {itemAttributes(selectedStack).map(([key, value]) => <div key={key}><dt>{key.replaceAll('_', ' ')}</dt>
          <dd>{typeof value === 'boolean' ? (value ? 'Sim' : 'Não') : displayValue(value)}</dd></div>)}
        {Object.keys(selectedStack.metadata).length > 0 && <div className="character-record-item-metadata"><dt>Características da pilha</dt><dd>{Object.entries(selectedStack.metadata).map(([key, value]) => <span key={key}><strong>{key}:</strong> {displayValue(value)}</span>)}</dd></div>}
      </dl>
      {onConsume && selectedStack.can_consume && <button type="button" disabled={consuming}
        onClick={() => onConsume(selectedStack.stack_id)}>Usar consumível</button>}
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
  const [accessory, setAccessory] = useState<'wallet' | 'missions' | null>(null);
  const missionsEnabled = useSystemModule('missions');
  const economyEnabled = useSystemModule('economy');
  const inventoryEnabled=useSystemModule('inventory'),experienceEnabled=useSystemModule('experience'),activeTab=requestedTab==='inventory'&&!inventoryEnabled?'sheet':requestedTab;
  const [selectedStackId, setSelectedStackId] = useState<string | null>(null);
  const [consuming, setConsuming] = useState(false);
  const [consumptionNotice, setConsumptionNotice] = useState<{ message: string; error: boolean } | null>(null);
  const consumptionRequests = useRef(new Map<string, string>());
  const consumingItem = useRef(false);
  const tabButtons = useRef<Partial<Record<'sheet' | 'inventory', HTMLButtonElement>>>({});
  const tabPanelNeedsTabStop = activeTab === 'sheet' || inventoryError !== null || (inventory?.stacks.length ?? 0) === 0;

  async function consume(stack_id: string) {
    if (consumingItem.current || loading) return;
    consumingItem.current = true;
    setConsuming(true);
    setConsumptionNotice(null);
    const request_id = consumptionRequests.current.get(stack_id) ?? crypto.randomUUID();
    consumptionRequests.current.set(stack_id, request_id);
    try {
      await consumeCharacterItem(character.game_system_id, character.id, { stack_id, request_id });
      consumptionRequests.current.delete(stack_id);
      setConsumptionNotice({ message: 'Item consumido.', error: false });
      onRefresh();
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) consumptionRequests.current.delete(stack_id);
      setConsumptionNotice({ message: cause instanceof ApiError ? cause.message : 'Não foi possível confirmar o consumo. Tente novamente.', error: true });
    } finally {
      consumingItem.current = false;
      setConsuming(false);
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!inventoryEnabled || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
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
    {!embedded && <button type="button" className="character-record-back" onClick={onClose}><UiIcon name="back" />Voltar à aventura</button>}
    <header className="character-record-heading">
      <span className="character-record-emblem" aria-hidden="true"><UiIcon name="sheet" /></span>
      <h1 id="character-record-title">{character.character_name}</h1>
      <button type="button" className="character-record-refresh" onClick={onRefresh} disabled={loading}
        title={loading ? 'Atualizando...' : 'Atualizar dados'} aria-label={loading ? 'Atualizando...' : 'Atualizar dados'}>
        <UiIcon name="refresh" /><span>{loading ? 'Atualizando...' : 'Atualizar dados'}</span>
      </button>
    </header>
    <div className="character-record-toolbar">
    <div className="character-record-tabs bifrost-tab-list--segment" role="tablist" aria-label="Dados do personagem">
      <button ref={(element) => { tabButtons.current.sheet = element ?? undefined; }} id="character-record-tab-sheet" type="button" role="tab" aria-selected={activeTab === 'sheet'} aria-controls="character-record-panel" tabIndex={activeTab === 'sheet' ? 0 : -1} className="bifrost-tab" onKeyDown={handleTabKeyDown} onClick={() => onTabChange('sheet')}><UiIcon name="sheet" />Ficha</button>
      {inventoryEnabled&&<button ref={(element) => { tabButtons.current.inventory = element ?? undefined; }} id="character-record-tab-inventory" type="button" role="tab" aria-selected={activeTab === 'inventory'} aria-controls="character-record-panel" tabIndex={activeTab === 'inventory' ? 0 : -1} className="bifrost-tab" onKeyDown={handleTabKeyDown} onClick={() => onTabChange('inventory')}><UiIcon name="inventory" />Inventário <span>{inventory?.stacks.length ?? 0}</span></button>}
    </div>
      {(economyEnabled || missionsEnabled) && <div className="character-record-accessories" role="group" aria-label="Recursos do personagem">
        {economyEnabled && <button type="button" className="character-record-refresh" aria-haspopup="dialog"
          onClick={() => setAccessory('wallet')}><UiIcon name="gift" />Carteira</button>}
        {missionsEnabled && <button type="button" className="character-record-refresh" aria-haspopup="dialog"
          onClick={() => setAccessory('missions')}><UiIcon name="tag" />Missões</button>}
      </div>}
    </div>
    {accessory === 'wallet' && economyEnabled && <Modal open title="Carteira" onClose={() => setAccessory(null)}>
      <CharacterWallet key={character.id} systemId={character.game_system_id} characterId={character.id} />
    </Modal>}
    {accessory === 'missions' && missionsEnabled && <Modal open title="Missões" onClose={() => setAccessory(null)}>
      <CharacterMissions key={character.id} systemId={character.game_system_id} characterId={character.id} />
    </Modal>}
    <div id="character-record-panel" role="tabpanel" aria-labelledby={activeTab === 'sheet' ? 'character-record-tab-sheet' : 'character-record-tab-inventory'} className="character-record-panel" tabIndex={tabPanelNeedsTabStop ? 0 : undefined}>
      {activeTab === 'sheet'
        ? <CharacterSheetView key={character.id} character={character} definition={definition} experience={experienceEnabled?experience:null} error={sheetError} refreshing={loading} onResourceChange={onRefresh} shareTableId={shareTableId} targetTable={targetTable} />
        : inventoryError
          ? <p role="alert" className="character-record-notice">{inventoryError}</p>
          : <>
            {!!definition?.equipment_slots?.length && <CharacterEquipmentPanel key={'equipment:' + character.id}
              systemId={character.game_system_id} characterId={character.id} refreshing={loading} onRefresh={onRefresh} />}
            {consumptionNotice && <p role={consumptionNotice.error ? 'alert' : 'status'}>{consumptionNotice.message}</p>}
            <CharacterInventoryView key={character.id} inventory={inventory} selectedStackId={selectedStackId} onSelect={setSelectedStackId}
              onConsume={(stack) => void consume(stack)} consuming={consuming || loading} />
          </>}
      {(activeTab === 'sheet' ? sheetError : inventoryError) &&
        <button type="button" className="button secondary" disabled={loading} onClick={() => {
          tabButtons.current[activeTab]?.focus();
          onRefresh();
        }}>Tentar novamente</button>}
    </div>
  </section>;
}

type CharacterSheetViewExperience = { level: number; total_xp: number; xp_in_level: number; xp_to_next_level: number } | null;
