'use client';

import { useRef, useState, type PointerEvent } from 'react';
import type { VoiceParticipant, VoiceTable } from '../../api';

export function clampTokenPosition(value: number) { return Math.max(4, Math.min(96, value)); }
export function VoiceScene({ scene, imageUrl, participants, canManage, busy, onMove }: {
  scene: VoiceTable['scene']; imageUrl: string | null; participants: VoiceParticipant[]; canManage: boolean; busy: boolean;
  onMove: (characterId: string, x: number, y: number) => void;
}) {
  const map = useRef<HTMLDivElement>(null);
  const dragging = useRef<{ id: string; pointer: number; moved: boolean; x: number; y: number } | null>(null);
  const [preview, setPreview] = useState<{ id: string; x: number; y: number } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  function point(event: PointerEvent) {
    const rect = map.current!.getBoundingClientRect();
    return { x: clampTokenPosition((event.clientX - rect.left) / rect.width * 100), y: clampTokenPosition((event.clientY - rect.top) / rect.height * 100) };
  }
  const safeImage = imageUrl?.startsWith('https://') ? imageUrl : null;
  return <div className="voice-scene" data-scene={scene} ref={map} role="group" aria-label="Mapa da mesa" onClick={event => {
    if (!canManage || busy || !selected || event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect(); onMove(selected, clampTokenPosition((event.clientX - rect.left) / rect.width * 100), clampTokenPosition((event.clientY - rect.top) / rect.height * 100));
  }}>
    {safeImage ? <img className="voice-scene-image" src={safeImage} alt="Cenário da mesa" draggable={false} /> : <div className="voice-terrain" aria-hidden="true"><span className="voice-wall a" /><span className="voice-wall b" /><span className="voice-wall c" /><span className="voice-wall d" /><span className="voice-wall e" /><span className="voice-obstacle a" /><span className="voice-obstacle b" /></div>}
    {participants.map((participant, index) => {
      const position = preview?.id === participant.character_id ? preview : participant;
      return <button type="button" key={participant.character_id} className={`voice-token voice-token-${index % 3}`} style={{ left: `${position.x}%`, top: `${position.y}%` }} aria-label={`${participant.character_name}${canManage ? ' · arraste ou use as setas para mover' : ''}`} aria-pressed={selected === participant.character_id} title={participant.character_name} disabled={!canManage || busy}
        onClick={event => { event.stopPropagation(); setSelected(participant.character_id); }}
        onPointerDown={event => { if (!canManage || busy || event.button !== 0) return; event.stopPropagation(); setSelected(participant.character_id); dragging.current = { id: participant.character_id, pointer: event.pointerId, moved: false, x: participant.x, y: participant.y }; event.currentTarget.setPointerCapture(event.pointerId); }}
        onPointerMove={event => { const drag = dragging.current; if (!drag || drag.id !== participant.character_id || drag.pointer !== event.pointerId) return; const next = point(event); if (Math.abs(next.x - participant.x) + Math.abs(next.y - participant.y) > 1) drag.moved = true; drag.x = next.x; drag.y = next.y; if (drag.moved) setPreview({ id: drag.id, ...next }); }}
        onPointerUp={event => { const drag = dragging.current; if (!drag || drag.pointer !== event.pointerId) return; dragging.current = null; setPreview(null); if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); if (drag.moved) onMove(drag.id, drag.x, drag.y); }}
        onPointerCancel={() => { dragging.current = null; setPreview(null); }}
        onKeyDown={event => { const delta = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] }[event.key]; if (!delta) return; event.preventDefault(); onMove(participant.character_id, clampTokenPosition(participant.x + delta[0]!), clampTokenPosition(participant.y + delta[1]!)); }}>
        {participant.character_name.charAt(0).toLocaleUpperCase('pt-BR')}
      </button>;
    })}
    {participants.length === 0 && <p className="voice-map-empty">Os personagens aparecem aqui ao entrar na mesa.</p>}
  </div>;
}
