import { describe, expect, it } from 'vitest';
import { Lessons, lessonText, type Moment } from './lessons';

const start: Moment = { first: true, fighting: false, bow: true, skill: null, spell: null, away: null };

describe('Learning by playing', () => {
  it('teaches one thing at a time, and goes on when it has been done', () => {
    let kept: string[] = [];
    const l = new Lessons([], (k) => (kept = k));
    expect(l.update(0.1, start)).toBe('walk');
    expect(l.busy).toBe(true);
    l.walk(10);
    expect(l.update(0.1, start)).toBeNull(); // (nothing to shoot at yet)
    const fight = { ...start, fighting: true };
    expect(l.update(0.1, fight)).toBe('shoot');
    for (let i = 0; i < 3; i++) l.shot();
    expect(l.update(0.1, fight)).toBeNull();
    expect(l.update(0.1, { ...fight, skill: { name: 'Dash', key: '1' }, away: { name: 'Dash', key: '1' } })).toBe('skill');
    l.did('skill');
    expect(l.update(0.1, { ...fight, away: { name: 'Dash', key: '1' } })).toBe('rush');
    expect(kept).toEqual(['walk', 'shoot', 'skill']);
  });

  it('says nothing to someone who knows, and nags nobody', () => {
    expect(new Lessons(['walk', 'shoot'], () => {}).update(0.1, { ...start, fighting: true })).toBeNull();
    const l = new Lessons([], () => {});
    l.update(0.1, start);
    expect(l.update(100, start)).toBeNull();
    expect(l.update(1, start)).toBeNull();
    l.again();
    expect(l.update(1, start)).toBe('walk');
  });

  it('speaks of the buttons there are', () => {
    expect(lessonText('shoot', 'pad', start)).toContain('RT');
    for (const way of ['keys', 'touch', 'pad'] as const) expect(lessonText('shoot', way, { ...start, bow: false })).not.toMatch(/bow|shoot/);
    expect(lessonText('walk', 'keys', start)).toContain('<kbd>W</kbd>');
    expect(lessonText('spell', 'touch', { ...start, spell: 'fireball' })).toContain('Cast');
  });
});
