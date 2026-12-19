'use client';

import type { LocalityMapRoom } from '@rpg/contracts/http/locality-navigation';
import './locality-map.css';

type MapPoint = LocalityMapRoom & { map_x: number; map_y: number };

function hasPoint(room: LocalityMapRoom): room is MapPoint {
  return !room.archived && room.map_x !== null && room.map_y !== null;
}

const inset = (value: number) => 12 + value * 0.76;

export function LocalityMapDiagram({ rooms, currentId, selectedId, select }: {
  rooms: LocalityMapRoom[]; currentId?: string | null; selectedId: string; select: (id: string) => void;
}) {
  const points = rooms.filter(hasPoint);
  const byId = new Map(points.map(point => [point.id, point]));
  if (!points.length) return null;
  return <div className="locality-map-diagram" role="group" aria-label="Posições no mapa">
    {points.flatMap(from => from.connections.map(id => {
      const to = byId.get(id);
      if (!to) return null;
      const dx = inset(to.map_x) - inset(from.map_x);
      const dy = inset(to.map_y) - inset(from.map_y);
      return <span key={from.id + id} className="locality-map-edge" aria-hidden="true" style={{
        left: inset(from.map_x) + '%', top: inset(from.map_y) + '%', width: Math.hypot(dx,dy) + '%',
        transform: 'rotate(' + Math.atan2(dy,dx) + 'rad)',
      }} />;
    }))}
    {points.map(point => <button key={point.id} type="button" className="locality-map-point"
      aria-label={'Mostrar ' + point.name} aria-pressed={point.id === selectedId}
      style={{ left: inset(point.map_x) + '%', top: inset(point.map_y) + '%' }}
      onClick={() => select(point.id)}>{point.name}{point.id === currentId && <span aria-label="posição atual"> ●</span>}</button>)}
  </div>;
}
