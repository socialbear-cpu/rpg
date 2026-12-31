import { expect, it } from 'vitest';
import type { LocalityMapRoom } from '@rpg/contracts/http/locality-navigation';
import { reconcileNavigation, reviewDestinations } from '../src/features/system-management/locality-navigation-conflict';

const base: LocalityMapRoom = {
  id: 'room', name: 'Praça', parent_id: null, connections: ['a', 'b'], entry_mode: 'free',
  entry_status: null, secret: false, minimum_level: null, archived: false, revision: 1, map_x: 5, map_y: 10,
};

it('keeps the saved revision and treats reordered exits as the same set', () => {
  const current = { ...base, revision: 2, connections: ['b'], secret: true };
  const draft = { ...base, connections: ['b', 'a'], minimum_level: 3 };
  const result = reconcileNavigation(base, draft, current, {});
  expect(result).toEqual({ merged: { ...current, minimum_level: 3 }, conflicts: [], dirty: true });
});

it('requires a decision for the whole position and for divergent exits', () => {
  const current = { ...base, revision: 2, map_x: 80, connections: ['a'] };
  const draft = { ...base, map_y: 0, connections: [] };
  const result = reconcileNavigation(base, draft, current, { position: 'draft', connections: 'current' });
  expect(result.conflicts.map(([field]) => field)).toEqual(['connections', 'position']);
  expect(result.merged).toEqual({ ...current, map_x: 5, map_y: 0 });
  expect(reconcileNavigation(base, draft, current, { position: 'current', connections: 'current' }).dirty).toBe(false);
});

it('does not write again when both editors made the same change', () => {
  const draft = { ...base, secret: true, minimum_level: 1, map_x: null, map_y: null };
  const current = { ...draft, revision: 2 };
  expect(reconcileNavigation(base, draft, current, {})).toEqual({ merged: current, conflicts: [], dirty: false });
});

it('allows dropping a removed destination without losing other draft changes', () => {
  const draft = { ...base, connections: ['a', 'b', 'c', 'd'], secret: true };
  const current = { ...base, revision: 2 };
  const { cleaned, unavailable } = reviewDestinations(draft, current, [{ ...base, id: 'd' }]);
  expect(unavailable).toEqual(['c']);
  expect(reconcileNavigation(base, cleaned, current, {}).merged).toEqual({ ...current, connections: ['a', 'b', 'd'], secret: true });
  expect(draft.connections).toContain('c');
});

it('keeps existing archived links but rejects new links to the same room in a different role', () => {
  const rooms = ['a', 'b', 'c'].map(id => ({ ...base, id, archived: true }));
  const current = { ...base, parent_id: 'c' };
  const { cleaned, unavailable } = reviewDestinations({ ...base, parent_id: 'a', connections: ['a', 'c'] }, current, rooms);
  expect(unavailable).toEqual(['c', 'a']);
  expect(cleaned).toMatchObject({ parent_id: 'c', connections: ['a'] });
});

it('still requires a decision if another editor also changed the usable routes', () => {
  const current = { ...base, revision: 2, connections: ['a'] };
  const rooms = ['a', 'b', 'd'].map(id => ({ ...base, id }));
  const { cleaned } = reviewDestinations({ ...base, connections: ['a', 'c', 'd'] }, current, rooms);
  expect(reconcileNavigation(base, cleaned, current, {}).conflicts.map(([field]) => field)).toEqual(['connections']);
});
