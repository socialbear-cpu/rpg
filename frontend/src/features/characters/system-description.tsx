'use client';
import { useId, useState } from 'react';
import './system-description.css';

export function SystemDescription({ description }: { description: string }) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const text = description.trim();
  const long = text.length > 280;
  return <div className="system-description">
    <p id={id}>{long && !expanded ? `${text.slice(0, 280).trimEnd()}…` : text}</p>
    {long && <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>{expanded ? 'Mostrar menos' : 'Ler descrição completa'}</button>}
  </div>;
}
