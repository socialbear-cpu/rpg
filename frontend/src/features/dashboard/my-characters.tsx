'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getCharacterExperience, getSystemCharacters, type GameSystem, type SystemCharacter } from '../../api';
import { CharacterSelection } from '../characters/character-gallery';
import { BifrostLoading } from '../loading/bifrost-loading';
import { Modal } from '../shell/modal';
import './my-characters.css';

type Collection = {
  characters: SystemCharacter[];
  failed: GameSystem[];
};

// Limit parallel requests when a player belongs to many campaigns.
async function forEachLimited<T>(items: T[], visit: (item: T) => Promise<void>, cancelled: () => boolean) {
  const queue = items.values();
  async function worker() {
    while (!cancelled()) {
      const next = queue.next();
      if (next.done) return;
      await visit(next.value);
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker));
}

export function MyCharacters({ systems }: { systems: GameSystem[] }) {
  const [collection, setCollection] = useState<Collection>();
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [choosing, setChoosing] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const results = new Map<string, SystemCharacter[]>();
    const enabled = new Set(systems.filter(s => s.modules?.experience !== false).map(s => s.id));

    async function load() {
      await forEachLimited(systems, async system => {
        try {
          const { characters } = await getSystemCharacters(system.id);
          results.set(system.id, characters.filter(c => c.game_system_id === system.id && c.status === 'active'));
        } catch {
          // Missing entries are reported by system, independently of empty results.
        }
      }, () => cancelled);
      if (cancelled) return;
      const characters = systems.flatMap(system => results.get(system.id) ?? []);
      setCollection({ characters, failed: systems.filter(system => !results.has(system.id)) });
      await forEachLimited(characters.filter(c => enabled.has(c.game_system_id)), async character => {
        const experience = await getCharacterExperience(character.id).catch(() => null);
        if (!cancelled && experience) setLevels(current => ({ ...current, [character.id]: experience.level }));
      }, () => cancelled);
    }

    void load();
    return () => { cancelled = true; };
  }, [systems, attempt]);

  if (!collection) return <div className="worlds-load-actions"><BifrostLoading variant="inline" label="Buscando personagens…" /></div>;
  const { characters, failed } = collection;
  const names = new Map(systems.map(system => [system.id, system.name]));
  return <section className="character-gallery-page worlds-characters" aria-labelledby="systems-title">
    {failed.length > 0 && <div className="worlds-role-notice" role="alert">
      <p>Não foi possível carregar os personagens de {failed.map(s => s.name).join(', ')}.</p>
      <button type="button" onClick={() => { setCollection(undefined); setAttempt(n => n + 1); }}>Tentar novamente</button>
    </div>}
    {(characters.length > 0 || !failed.length) && <CharacterSelection
      library={{ names }} fields={[]} characters={characters} experienceByCharacterId={levels}
      onCreate={() => setChoosing(true)} />}
    {choosing && <Modal open title="Escolha o RPG" onClose={() => setChoosing(false)}>
      <div className="worlds-character-destinations">
        {systems.map(system => <Link key={system.id} href={'/systems/' + encodeURIComponent(system.id) + '/characters'}>
          {system.name}
        </Link>)}
      </div>
    </Modal>}
  </section>;
}
