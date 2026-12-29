'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getSystemCharacters, type GameSystem, type SystemCharacter } from '../../api';
import { BifrostLoading } from '../loading/bifrost-loading';

// Load only the selected system. Closing it also discards its character data.
function Characters({ systemId }: { systemId: string }) {
  const [rows, setRows] = useState<SystemCharacter[]>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setError(false);
    getSystemCharacters(systemId).then(({ characters }) => {
      if (current) setRows(characters.filter(c => c.game_system_id === systemId && c.status === 'active'));
    }).catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [systemId, attempt]);

  const base = '/systems/' + encodeURIComponent(systemId);
  if (error) return <p role="alert">Não foi possível consultar seus personagens. <button className="worlds-primary" onClick={() => setAttempt(n => n + 1)}>Tentar novamente</button></p>;
  if (!rows) return <BifrostLoading variant="inline" label="Buscando personagens…" />;
  return <>
    {!rows.length && <p>Você ainda não tem personagens ativos neste sistema.</p>}
    <div className="worlds-filter-options" style={{ justifyContent: 'center' }}>
      {rows.map(c => <Link className="worlds-primary" key={c.id} href={base + '/home/' + encodeURIComponent(c.id)}>Entrar com {c.character_name}</Link>)}
      <Link className="worlds-primary" href={base + '/characters'}>Escolher ou criar personagem</Link>
    </div>
  </>;
}

export function MyCharacters({ systems }: { systems: GameSystem[] }) {
  const [open, setOpen] = useState('');
  return <section className="worlds-section" aria-labelledby="systems-title">
    <div className="worlds-section-heading">
      <h1 id="systems-title">Meus personagens</h1>
      <p>Escolha um sistema para ver seus personagens ativos.</p>
    </div>
    {systems.map(system => <div key={system.id} className="worlds-load-actions">
      <button type="button" className="worlds-primary" aria-expanded={open === system.id}
        onClick={() => setOpen(id => id === system.id ? '' : system.id)}>{system.name} {open === system.id ? '−' : '+'}</button>
      {open === system.id && <Characters systemId={system.id} />}
    </div>)}
  </section>;
}
