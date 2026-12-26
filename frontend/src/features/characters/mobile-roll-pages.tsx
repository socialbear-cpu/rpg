import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode, type Touch } from 'react';
import type { CharacterSheetStep } from '../../api';
import type { CreationRoll } from '@rpg/contracts/http/creation';

import { UiIcon } from '../shell/ui-icon';

const mobile = '(max-width: 760px)';

function subscribe(notify: () => void) {
  const query = window.matchMedia?.(mobile);
  query?.addEventListener('change', notify);
  return () => query?.removeEventListener('change', notify);
}

export function useMobileRolls() {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(mobile).matches ?? false, () => false);
}

export interface StepPage {
  key: string;
  kind: 'step';
  step: CharacterSheetStep;
  roll?: CreationRoll;
}

export function creationStepPages(step: CharacterSheetStep, rules: CreationRoll[]): StepPage[] {
  const key = 'step:' + step.key;
  const pages: StepPage[] = [];
  const isolated = new Set<string>();
  for (const field of step.components) {
    const roll = rules.find(rule => rule.field_key === field.key);
    if (!roll) continue;
    isolated.add(field.key);
    // The roll control already presents the calculated total and adjustment.
    if (roll.result_key) isolated.add(roll.result_key);
    pages.push({ key: key + ':' + field.key, kind: 'step', roll,
      step: { ...step, label: field.label, components: [field], elements: [] } });
  }
  if (!pages.length) return [{ key, kind: 'step', step }];
  const components = step.components.filter(field => !isolated.has(field.key));
  if (components.length || step.elements?.length) {
    pages.unshift({ key, kind: 'step', step: { ...step, components } });
  }
  return pages;
}

export function MobileRollPage({ label, index, count, busy, nextLabel, ready, back, forward, direction, children }: {
  label: string;
  index: number;
  count: number;
  busy: boolean;
  nextLabel: string;
  ready: boolean;
  back: () => void;
  forward: () => void;
  direction: number;
  children: ReactNode;
}) {
  const start = useRef<Touch | null>(null);
  const panel = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const node = panel.current;
    const page = node?.closest('.character-creation-page');
    if (!node || !page || node.offsetHeight + 120 > window.innerHeight) return;
    page.scrollIntoView?.({ block: 'start', behavior: 'instant' });
  }, [ready]);
  useEffect(() => {
    const node = panel.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    if (node.getBoundingClientRect().top < 0) node.scrollIntoView?.({ block: 'center', behavior: 'instant' });
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      node.animate?.([{ transform: 'translateX(' + direction * 24 + 'px)', opacity: .45 },
        { transform: 'translateX(0)', opacity: 1 }], { duration: 200, easing: 'ease-out' });
    }
  }, [direction]);
  return <section ref={panel} tabIndex={-1} className="character-wizard-question roll-page" role="group" aria-label={label}
    style={{ touchAction: 'pan-y pinch-zoom', border: 0, padding: 0, textAlign: 'center',
      alignContent: 'center', minHeight: 'calc(100svh - 142px)', gap: 12, overflowAnchor: 'none' }}
    onTouchStart={event => { start.current = event.touches.length === 1 ? event.touches[0]! : null; }}
    onTouchCancel={() => { start.current = null; }}
    onTouchEnd={event => {
      const origin = start.current;
      start.current = null;
      const end = event.changedTouches[0];
      if (!origin || !end || end.identifier !== origin.identifier || event.touches.length) return;
      const dx = end.clientX - origin.clientX;
      if (Math.abs(dx) < 50 || Math.abs(dx) < 1.5 * Math.abs(end.clientY - origin.clientY)) return;
      if (dx > 0) back();
      else if (ready) forward();
    }}>
    <div style={{ width: '100%', display: 'grid', gridTemplateColumns: '44px 1fr 44px', alignItems: 'center' }}>
      <button type="button" aria-label="Voltar" disabled={busy} onClick={back}
        style={{ background: 'transparent', color: 'inherit', border: 0, height: 44, cursor: 'pointer' }}>
        <UiIcon name="back" />
      </button>
      <small style={{ color: '#ceb4ff', letterSpacing: '.12em', textTransform: 'uppercase' }}>Atributo {index} de {count}</small>
    </div>
    <h2 style={{ width: '100%', textAlign: 'center', fontSize: 'clamp(26px,8vw,36px)', overflowWrap: 'anywhere' }}>{label}</h2>
    {children}
    {ready && <div className="character-form-actions">
      <button type="button" className="character-primary-button" onClick={forward}>
        {nextLabel} <UiIcon name="next" />
      </button>
      <small style={{ marginTop: 6, color: '#b8b1c9' }}>Ou deslize para a esquerda</small>
    </div>}
  </section>;
}
