'use client';

import { useRef, useState } from 'react';
import { isSheetRepeaterValue, normalizeSheetRepeater } from '@rpg/contracts/sheet-field-controls';
import type { CharacterSheetComponent, CharacterSheetStep } from '@rpg/contracts/http/sheets';
import type { SystemCharacter } from '@rpg/contracts/http/characters';
import { ApiError } from '../../api/client';
import { setCharacterSheetField } from '../../api/sheets';
import { CharacterSheetStepRenderer } from '../character-sheet/character-sheet-step-renderer';

export function CharacterSheetFieldEditor({ character, component, step, refreshing, onRefresh }: {
  character: SystemCharacter;
  component: Exclude<CharacterSheetComponent, { type: 'visual_composition' }>;
  step: CharacterSheetStep;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<{ value: unknown; revision: number } | null>(null);
  const revision = character.sheet_revision;
  const original = character.attributes[component.key];
  if (revision === undefined) return null;

  function open() {
    if (revision === undefined) return;
    setError('');
    setDraft({ value: original, revision });
  }

  async function save() {
    if (!draft || saving.current || refreshing || draft.revision !== revision) return;
    const input = component.control?.kind === 'repeater' && typeof draft.value === 'string'
      ? normalizeSheetRepeater(draft.value) : draft.value;
    if (component.control?.kind === 'repeater' && input !== undefined && !isSheetRepeaterValue(input)) {
      setError('Confira os itens da lista.');
      return;
    }
    const value = input === undefined || input === '' ? null : component.type === 'number' ? Number(input) : input;
    if (value !== null && !(typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))
      || (Array.isArray(value) && value.every((item) => typeof item === 'string')))) {
      setError('Confira o valor do campo.');
      return;
    }
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await setCharacterSheetField(character.game_system_id, character.id, component.key, { value, expected_revision: draft.revision });
      setDraft(null);
      onRefresh();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Não foi possível salvar o campo.');
      if (cause instanceof ApiError && cause.status === 409) onRefresh();
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  if (!draft) return <button type="button" disabled={refreshing} onClick={open}>Editar {component.label}</button>;
  const inputComponent = component.type === 'single_select' ? { ...component, presentation: 'select' as const } : component;
  const stale = draft.revision !== revision;
  return <form onSubmit={(event) => { event.preventDefault(); void save(); }}>
    <CharacterSheetStepRenderer step={{ ...step, elements: [], components: [inputComponent] }}
      values={{ ...character.attributes, [component.key]: draft.value }} mode={busy || refreshing ? 'preview' : 'entry'}
      onValueChange={(_key, value) => setDraft({ ...draft, value })} />
    {error && <p role="alert">{error}</p>}
    {stale && <button type="button" onClick={open}>Usar valor atualizado</button>}
    <button type="submit" disabled={busy || refreshing || stale || original === draft.value}>Salvar {component.label}</button>
    <button type="button" disabled={busy} onClick={() => setDraft(null)}>Cancelar</button>
  </form>;
}
