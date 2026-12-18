'use client';

import { useEffect, useState } from 'react';
import type { CharacterSheetRecord } from '@rpg/contracts/http/characters';
import { getCharacterSheetRecord } from '../../api/sheets';
import { sheetViewSteps } from '../character-sheet/sheet-views';
import { CharacterSheetFieldEditor } from './character-sheet-field-editor';
import { CharacterSheetSections } from './character-sheet-sections';
import { AdministrativeAbilities } from './administrative-abilities';

export function AdministrativeSheetFields({ systemId, characterId }: { systemId: string; characterId: string }) {
  const [record, setRecord] = useState<CharacterSheetRecord | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const refresh = () => { setLoading(true); setAttempt((previous) => previous + 1); };

  useEffect(() => {
    const controller = new AbortController();
    void getCharacterSheetRecord(systemId, characterId, controller.signal).then((response) => {
      if (controller.signal.aborted) return;
      setRecord(response);
      setFailed(false);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [systemId, characterId, attempt]);

  if (loading && !record) return <p role="status">Carregando campos da ficha…</p>;
  if (failed) return <div><p role="alert">Não foi possível carregar os campos da ficha.</p>
    <button type="button" onClick={refresh}>Tentar novamente</button></div>;
  if (!record?.can_manage) return null;
  const { character, definition } = record;
  const steps = sheetViewSteps(definition, 'master', character.attributes);
  return <>
  {!!definition.abilities?.length && <AdministrativeAbilities systemId={systemId} characterId={characterId} catalog={definition.abilities} />}
  {!!steps.length && <section aria-label="Campos da ficha">
    <h3>Campos da ficha</h3>
    <CharacterSheetSections steps={steps} values={character.attributes} renderEditor={(component, step) =>
      component.access?.write === 'master' && <CharacterSheetFieldEditor component={component} step={step}
        character={character} refreshing={loading} onRefresh={refresh} />} />
  </section>}</>;
}
