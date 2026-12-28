import { expect, test } from 'vitest';
import {
  addDays, addMonths, DEFAULT_CHORES, diffDays, lastDone, monthGrid, monthStats, parseBackup, toBackup, toggle, who,
  type Days, type Mark,
} from '../src/domain';

const apply = (m: Mark, k: 'h' | 'w' | 'off') => ({ ...m, ...toggle(m, k) });

test('夫と妻を両方押すと「両方」、離すと戻る', () => {
  let m = apply({}, 'h');
  expect(who(m)).toBe('h');
  m = apply(m, 'w');
  expect(who(m)).toBe('b');
  m = apply(m, 'h');
  expect(who(m)).toBe('w');
  expect(who(apply(m, 'w'))).toBe(null);
});
test('収集日外は担当者と排他', () => {
  const m = apply(apply({}, 'h'), 'off');
  expect(who(m)).toBe('off');
  expect(who(apply(m, 'w'))).toBe('w');
  expect(who(apply(m, 'off'))).toBe(null);
});
test('2人が同時に押しても差分は互いを消さない', () => {
  expect(who({ ...toggle({}, 'h'), ...toggle({}, 'w') })).toBe('b');
});
test('月末・年末・うるう年の日付計算', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(diffDays('2027-01-01', '2026-12-28')).toBe(4);
  expect(addMonths('2026-01', -1)).toBe('2025-12');
  const g = monthGrid('2026-12');
  expect(g.indexOf('2026-12-01')).toBe(2);
  expect(g.filter(Boolean)).toHaveLength(31);
  expect(g.length % 7).toBe(0);
});
const days: Days = {
  '2026-12-01': { entries: { bento: { h: true }, bath: { h: true, w: true }, trash: { off: true } } },
  '2026-12-05': { entries: { bento: { w: true } }, memo: 'メモ' },
  '2026-11-30': { entries: { bento: { h: true } } },
};
test('月の集計は対象月だけ、収集日外は数えない', () => {
  const s = monthStats(days, DEFAULT_CHORES, '2026-12');
  expect(s.all).toEqual({ h: 1, w: 1, b: 1 });
  expect(s.per.bento).toEqual({ h: 1, w: 1, b: 0 });
  expect(s.recorded).toBe(2);
});
test('前回はその日より前だけを見る', () => {
  expect(lastDone(days, DEFAULT_CHORES, '2026-12-05').bento).toEqual({ date: '2026-12-01', who: 'h' });
  expect(lastDone(days, DEFAULT_CHORES, '2026-12-05').trash).toBeUndefined();
});
test('書き出して読み込むと同じ記録になり、壊れたファイルは拒否する', () => {
  expect(toBackup(parseBackup(JSON.stringify(toBackup(days))))).toEqual(toBackup(days));
  for (const bad of ['{}', '{"version":1,"days":{"2026-13-40":{"entries":{}}}}', 'x', '{"version":1,"days":{"2026-01-01":{"entries":{"__proto__x":"h"}}}}'])
    expect(() => parseBackup(bad)).toThrow();
});
