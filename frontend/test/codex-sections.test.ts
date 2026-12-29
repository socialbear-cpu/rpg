import { describe, expect, it } from 'vitest';
import { codexArea, codexSections, managementTopics } from '../src/features/system-management/management-sections';

describe('Codex destinations', () => {
  it('assigns each authorized topic to exactly one area while keeping its canonical address', () => {
    const areas = codexSections(managementTopics, false);
    expect(areas).toHaveLength(10);
    const routes = areas.flatMap(area => area.links.filter(link => link.topic).map(link => {
      expect(codexArea(link)).toBe(area.id);
      return link.section + '/' + link.topic;
    }));
    const expected = Object.entries(managementTopics).flatMap(([id, topics]) => topics.map(([topic]) => id + '/' + topic));
    expect(routes.sort()).toEqual(expected.sort());
    expect(areas.find(area => area.id === 'people')?.links.map(link => link.topic)).toEqual([undefined,'requests','invites']);
  });
  it('never brings back a filtered topic', () => {
    const areas = codexSections({ game: [['experience','Experiência','xp']] }, false);
    expect(areas.some(area => area.id === 'world')).toBe(false);
    expect(areas.flatMap(area => area.links).filter(link => link.topic).map(link => link.topic)).toEqual(['experience']);
  });
  it('shows room-only operators just the chat entry', () => {
    const areas = codexSections(managementTopics, true);
    expect(areas.map(area => area.label)).toEqual(['Chat']);
    expect(areas.flatMap(area => area.links).map(link => link.topic)).toEqual(['chat']);
  });
});
