import { describe, expect, it } from 'vitest';
import { MAX_ANSWER, countRiddle, makeRiddle, nextRiddle, riddleFor, sameRiddle } from './riddles';

describe('rune riddles', () => {
  it('uses single digits 1–9, answers 1–15, with the answer among 4 distinct choices', () => {
    for (let i = 0; i < 3000; i++) {
      const r = makeRiddle();
      for (const n of [r.a, r.b]) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(9);
      }
      for (const n of [r.answer, ...r.choices]) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(MAX_ANSWER);
      }
      expect(r.answer).toBe(r.op === '+' ? r.a + r.b : r.a - r.b);
      expect(r.choices).toHaveLength(4);
      expect(new Set(r.choices).size).toBe(4);
      expect(r.choices).toContain(r.answer);
    }
  });

  it('asks both sums and differences, and sums above 10', () => {
    const rs = Array.from({ length: 500 }, () => makeRiddle());
    expect(new Set(rs.map((r) => r.op))).toEqual(new Set(['+', '−']));
    expect(rs.some((r) => r.answer > 10)).toBe(true);
  });

  it('never repeats the question it must avoid', () => {
    for (let i = 0; i < 500; i++) {
      const old = makeRiddle();
      const r = makeRiddle(Math.random, old);
      expect(`${r.a}${r.op}${r.b}`).not.toBe(`${old.a}${old.op}${old.b}`);
    }
  });
});

describe('picture riddles', () => {
  it('little: the same picture once among three', () => {
    for (let i = 0; i < 300; i++) {
      const r = sameRiddle();
      expect(new Set(r.faces).size).toBe(3);
      expect(r.faces![r.answer]).toBe(r.look![0]);
    }
  });

  it('grown: the row goes on as it began', () => {
    for (let i = 0; i < 500; i++) {
      const r = nextRiddle();
      const row = [...r.look!.slice(0, -1), r.faces![r.answer]];
      expect(new Set(r.faces).size).toBe(3);
      expect([2, 3].some((n) => row.length > n * 2 && row.every((p, k) => p === row[k % n]))).toBe(true);
    }
  });

  it('grown: counts 3 to 9, the answer once among four', () => {
    for (let i = 0; i < 300; i++) {
      const r = countRiddle();
      expect(r.look).toHaveLength(r.answer);
      expect(r.choices.filter((c) => c === r.answer)).toHaveLength(1);
      expect(new Set(r.choices).size).toBe(4);
      expect(Math.max(...r.choices)).toBeLessThanOrEqual(MAX_ANSWER);
      expect(Math.min(...r.choices)).toBeGreaterThan(0);
    }
  });

  it('asks something else after a miss, and little ones never get numbers', () => {
    for (let i = 0; i < 300; i++) {
      const old = riddleFor(i % 2 === 0);
      const r = riddleFor(i % 2 === 0, Math.random, old);
      expect([r.look?.join(''), r.a, r.op, r.b]).not.toEqual([old.look?.join(''), old.a, old.op, old.b]);
      if (i % 2 === 0) expect(r.faces).toBeDefined();
    }
  });
});
