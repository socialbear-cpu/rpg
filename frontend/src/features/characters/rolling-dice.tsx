import { useEffect, useRef, useState } from 'react';
import type { CharacterActionRollResult } from '@rpg/contracts/http/sheets';

type Point = [number, number, number];
type Solid = { vertices: Point[]; faces: number[][] };
const turn = 2 * Math.PI;
const rollDuration = 1050;

export function useDiceAnimation() {
  const [spinning, setSpinning] = useState<string>();
  useEffect(() => {
    if (!spinning) return;
    const timer = window.setTimeout(() => setSpinning(undefined), rollDuration);
    return () => window.clearTimeout(timer);
  }, [spinning]);
  return {
    spinning,
    start(key: string) {
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) setSpinning(key);
    },
    stop() { setSpinning(undefined); },
  };
}

function ring(count: number, z: number, offset = 0): Point[] {
  const radius = Math.sqrt(1 - z * z);
  return Array.from({ length: count }, (_, i) => {
    const angle = (i + offset) * turn / count;
    return [radius * Math.cos(angle), radius * Math.sin(angle), z];
  });
}

function solid(size: number): Solid {
  const top: Point = [0, 0, 1];
  const bottom: Point = [0, 0, -1];
  if (size === 4) return { vertices: [top, ...ring(3, -1 / 3)],
    faces: [[0,1,2], [0,2,3], [0,3,1], [1,2,3]] };
  if (size === 6) return { vertices: [...ring(4, 1 / Math.sqrt(3), .5), ...ring(4, -1 / Math.sqrt(3), .5)],
    faces: [[0,1,2,3], [4,5,6,7], [0,1,5,4], [1,2,6,5], [2,3,7,6], [3,0,4,7]] };
  if (size === 8) return { vertices: [top, bottom, ...ring(4, 0)],
    faces: [2,3,4,5].flatMap(i => [[0,i,i === 5 ? 2 : i+1], [1,i,i === 5 ? 2 : i+1]]) };

  // The percentile die uses the same kite faces as a d10.
  const kite = size === 10 || size === 100;
  const height = kite ? Math.tan(Math.PI / 10) ** 2 : 1 / Math.sqrt(5);
  const vertices = [top, bottom, ...ring(5, height), ...ring(5, -height, .5)];
  const faces = [0,1,2,3,4].flatMap(i => {
    const a = i + 2, b = i + 7, c = (i + 1) % 5 + 2, d = c + 5;
    return kite ? [[0,a,b,c], [1,b,c,d]] : [[0,a,c], [1,b,d], [a,c,b], [b,c,d]];
  });
  if (size !== 12) return { vertices, faces };
  // An icosahedron's face centers form its dual, the dodecahedron.
  const centers = faces.map(face => {
    const sum: Point = [0,0,0];
    for (const index of face) {
      const [x,y,z] = vertices[index]!;
      sum[0] += x; sum[1] += y; sum[2] += z;
    }
    return sum.map(n => n / Math.hypot(...sum)) as Point;
  });
  const pentagons = vertices.map((_, i) => {
    const adjacent = faces.flatMap((face, index) => face.includes(i) ? [index] : []);
    const ordered = [adjacent.pop()!];
    while (adjacent.length) {
      const last = faces[ordered.at(-1)!]!;
      const next = adjacent.findIndex(index => faces[index]!.filter(v => last.includes(v)).length === 2);
      ordered.push(adjacent.splice(next, 1)[0]!);
    }
    return ordered;
  });
  return { vertices: centers, faces: pentagons };
}

function draw(canvas: HTMLCanvasElement, shape: Solid, index: number, progress: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const t = Math.min(1, progress * (1 + (index % 4) * .045));
  const spin = (1 - t) ** 2 * turn * (index % 2 ? -1 : 1);
  const bounce = Math.abs(Math.sin(t * Math.PI * 3)) * (1 - t) ** 2;
  const tilt = shape.faces.length === 12 ? .06 : .28;
  const pitch = tilt + spin * 1.7, yaw = -tilt + spin * 1.15;
  const points = shape.vertices.map(([x,y,z]) => {
    const h = y * Math.sin(pitch) + z * Math.cos(pitch);
    return [x * Math.cos(yaw) + h * Math.sin(yaw), y * Math.cos(pitch) - z * Math.sin(pitch),
      h * Math.cos(yaw) - x * Math.sin(yaw)] as Point;
  });
  const scale = canvas.width / 200;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, 200, 220);
  ctx.save();
  ctx.translate(100, 120 - bounce * 36);
  ctx.rotate(spin * .45);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#dcc1ff';
  const polygons = shape.faces.map(face => {
    const corners = face.map(i => points[i]!);
    const depth = corners.reduce((sum, p) => sum + p[2], 0) / corners.length;
    return { corners, depth };
  });
  for (const { corners, depth } of polygons.sort((a,b) => a.depth - b.depth)) {
    const light = corners.reduce((sum, [x,y]) => sum - x - y, 0) / corners.length;
    ctx.fillStyle = 'hsl(265 49% ' + (34 + 15 * light + depth * 10) + '%)';
    ctx.beginPath();
    for (const [x,y] of corners) ctx.lineTo(x * 92, y * 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function RollingDice({ size, count, spinning, result, focused = false }: {
  focused?: boolean;
  size: number; count: number; spinning: boolean;
  result?: Pick<CharacterActionRollResult, 'rolls' | 'kept' | 'replacements'> | undefined;
}) {
  const tray = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const canvases = tray.current!.querySelectorAll('canvas');
    const shape = solid(size);
    const start = performance.now();
    let frame = 0;
    function paint(now: number) {
      const progress = spinning ? Math.min(1, Math.max(0, now - start) / rollDuration) : 1;
      canvases.forEach((canvas, i) => draw(canvas, shape, i, progress));
      if (progress < 1) frame = requestAnimationFrame(paint);
    }
    paint(start);
    return () => cancelAnimationFrame(frame);
  }, [size, count, spinning]);
  const kept = result?.kept?.slice() ?? [];
  const width = focused && count === 1 ? 220 : focused && count <= 4 ? 112
    : count === 1 ? 118 : count <= 3 ? 86 : count <= 8 ? 68 : 54;
  return <ul ref={tray} aria-label={result ? 'Dados rolados' : 'Dados da rolagem'}
    style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '8px 4px',
      padding: '8px 0 16px', listStyle: 'none', margin: 'auto', maxWidth: focused && count === 4 ? 250 : undefined }}>
    {Array.from({ length: count }, (_, index) => {
      const value = result?.replacements?.[index] ?? result?.rolls[index];
      const position = value === undefined ? -1 : kept.indexOf(value);
      if (position >= 0) kept.splice(position, 1);
      const discarded = value !== undefined && !!result?.kept && position < 0;
      return <li key={index} style={{ width, maxWidth: '100%', textAlign: 'center' }}>
        <div style={{ position: 'relative' }}>
        <canvas aria-hidden="true" width={width > 100 ? 400 : 200} height={width > 100 ? 440 : 220}
          style={{ display: 'block', width: '100%', height: 'auto', opacity: discarded ? .4 : 1 }} />
        {!spinning && <strong style={{ position: 'absolute', top: size === 6 ? '48%' : '54%',
          left: size === 6 ? '42%' : '50%', transform: 'translate(-50%,-50%)',
          color: 'white', fontSize: Math.round(width * (value === undefined || value >= 100 ? .21 : .31)),
          textShadow: '0 1px 3px #16092b, 0 0 6px #16092b' }}>
          {discarded ? <s>{value}</s> : value ?? 'd' + size}
        </strong>}
        </div>
        {discarded && <small style={{ display: 'block', fontSize: 10 }}>descartado</small>}
      </li>;
    })}
  </ul>;
}
