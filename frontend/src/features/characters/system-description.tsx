'use client';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import './system-description.css';

export function SystemDescription({ description, maxLines }: { description: string; maxLines?: number }) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const paragraph = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const text = description.trim();
  const long = maxLines ? overflowing : text.length > 280;
  useEffect(() => {
    if (!maxLines || expanded || !paragraph.current) return;
    const element = paragraph.current;
    const measure = () => setOverflowing(element.scrollHeight > element.clientHeight + 1);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => { observer?.disconnect(); window.removeEventListener('resize', measure); };
  }, [text, maxLines, expanded]);
  return <div className={`system-description${maxLines ? ' system-description-lines' : ''}`} data-expanded={maxLines ? expanded : undefined} style={maxLines ? { '--system-description-lines': maxLines } as CSSProperties : undefined}>
    <p ref={paragraph} id={id}>{!maxLines && long && !expanded ? `${text.slice(0, 280).trimEnd()}…` : text}</p>
    {long && <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(value => !value)}>{expanded ? 'Mostrar menos' : maxLines ? 'Mostrar mais' : 'Ler descrição completa'}</button>}
  </div>;
}
