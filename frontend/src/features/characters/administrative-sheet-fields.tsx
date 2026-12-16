'use client';

import { useEffect, useState } from 'react';
import type { CharacterSheetRecord } from '@rpg/contracts/http/characters';
import { getCharacterSheetRecord } from '../../api/sheets';
import { CharacterSheetFieldEditor } from './character-sheet-field-editor';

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
  const fields = definition.steps.flatMap((step) => step.components.flatMap((component) =>
    component.type !== 'visual_composition' && (component.access?.write === 'master' || component.access?.read === 'master')
      ? [{ component, step }] : []));
  if (!fields.length) return null;
  return <section aria-label="Campos da ficha">
    <h3>Campos da ficha</h3>
    {fields.map(({ component, step }) => <div key={component.key}>
      <p>{component.label} · {String(character.attributes[component.key] ?? 'Não preenchido')}</p>
      {component.access?.write === 'master' && <CharacterSheetFieldEditor component={component} step={step}
        character={character} refreshing={loading} onRefresh={refresh} />}
    </div>)}
  </section>;
}
