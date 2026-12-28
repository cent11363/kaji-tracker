export type Role = 'h' | 'w';
/** 1つの家事の記録。両方が true なら「両方」、off は「収集日外」。 */
export type Mark = { h?: boolean; w?: boolean; off?: boolean };
export type Who = 'h' | 'w' | 'b' | 'off' | null;
export type Day = { entries: Record<string, Mark>; memo?: string };
export type Days = Record<string, Day>;
export type GroupId = 'kitchen' | 'laundry' | 'bath' | 'house';
export type Chore = {
  id: string;
  name: string;
  emoji: string;
  group: GroupId;
  hidden?: boolean;
  hasOff?: boolean;
  custom?: boolean;
};
export type House = {
  names: Record<Role, string>;
  chores: Chore[];
  members: Record<string, Role>;
};

export const GROUPS: { id: GroupId; name: string }[] = [
  { id: 'laundry', name: '洗濯' },
  { id: 'bath', name: '水まわり' },
  { id: 'kitchen', name: 'キッチン' },
  { id: 'house', name: '家全体' },
];

export const DEFAULT_CHORES: Chore[] = [
  { id: 'bento', name: '弁当', emoji: '🍱', group: 'kitchen' },
  { id: 'dishwasher', name: '食洗機', emoji: '🍽️', group: 'kitchen' },
  { id: 'dishwasherClean', name: '食洗機掃除', emoji: '🧼', group: 'kitchen' },
  { id: 'stove', name: 'ガスコンロ掃除', emoji: '🔥', group: 'kitchen' },
  { id: 'counter', name: '天板掃除', emoji: '✨', group: 'kitchen' },
  { id: 'sink', name: 'シンク掃除', emoji: '🚿', group: 'kitchen' },
  { id: 'wash', name: '洗濯', emoji: '👕', group: 'laundry' },
  { id: 'hang', name: '干す', emoji: '☀️', group: 'laundry' },
  { id: 'collect', name: '回収', emoji: '🧺', group: 'laundry' },
  { id: 'fold', name: 'たたみ・収納', emoji: '👔', group: 'laundry' },
  { id: 'bath', name: '風呂掃除', emoji: '🛁', group: 'bath' },
  { id: 'drain', name: '風呂排水溝他掃除', emoji: '🌀', group: 'bath' },
  { id: 'toilet', name: 'トイレ掃除', emoji: '🚽', group: 'bath' },
  { id: 'washstand', name: '洗面台掃除', emoji: '🪞', group: 'bath' },
  { id: 'floor', name: '床掃除', emoji: '🤖', group: 'house' },
  { id: 'trash', name: 'ゴミ出し', emoji: '🗑️', group: 'house', hasOff: true },
];

export const newHouse = (members: Record<string, Role> = {}): House => ({
  names: { h: '夫', w: '妻' },
  chores: DEFAULT_CHORES,
  members,
});

export const who = (m?: Mark): Who =>
  !m ? null : m.off ? 'off' : m.h && m.w ? 'b' : m.h ? 'h' : m.w ? 'w' : null;
export const isDone = (w: Who) => w === 'h' || w === 'w' || w === 'b';
export const whoLabel = (w: Who, names: House['names']) =>
  w === 'h' ? names.h : w === 'w' ? names.w : w === 'b' ? '両方' : w === 'off' ? '収集日外' : '未';

/** 押したボタンだけの差分を返す。2人が同時に押しても互いを消さない。 */
export function toggle(m: Mark | undefined, key: Role | 'off'): Mark {
  if (key === 'off') return m?.off ? { off: false } : { off: true, h: false, w: false };
  return m?.off ? { [key]: true, off: false } : { [key]: !m?.[key] };
}

export const fromWho = (w: Who): Mark =>
  w === 'b' ? { h: true, w: true } : w ? { [w]: true } : {};

/* 日付（端末のタイムゾーン基準） */
const pad = (n: number) => String(n).padStart(2, '0');
export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (k: string, n: number) => {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
};
export const diffDays = (a: string, b: string) =>
  Math.round((fromKey(a).getTime() - fromKey(b).getTime()) / 86400000);
export const monthOf = (k: string) => k.slice(0, 7);
export const addMonths = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number);
  return toKey(new Date(y, mo - 1 + n, 1)).slice(0, 7);
};
export const monthGrid = (m: string): (string | null)[] => {
  const [y, mo] = m.split('-').map(Number);
  const lead = new Date(y, mo - 1, 1).getDay();
  const count = new Date(y, mo, 0).getDate();
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= count; d++) cells.push(`${m}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  return cells;
};
export const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/** date より前で最後に行った日を家事ごとに返す */
export function lastDone(days: Days, chores: Chore[], before: string) {
  const out: Record<string, { date: string; who: Who }> = {};
  for (const date of Object.keys(days).filter((d) => d < before).sort().reverse())
    for (const c of chores) {
      if (out[c.id]) continue;
      const w = who(days[date].entries[c.id]);
      if (isDone(w)) out[c.id] = { date, who: w };
    }
  return out;
}

export type Tally = { h: number; w: number; b: number };
export const total = (t: Tally) => t.h + t.w + t.b;
export function monthStats(days: Days, chores: Chore[], month: string) {
  const all: Tally = { h: 0, w: 0, b: 0 };
  const per: Record<string, Tally> = {};
  let recorded = 0;
  for (const c of chores) per[c.id] = { h: 0, w: 0, b: 0 };
  for (const [date, day] of Object.entries(days)) {
    if (monthOf(date) !== month) continue;
    let any = !!day.memo;
    for (const c of chores) {
      const w = who(day.entries[c.id]);
      if (w) any = true;
      if (w === 'h' || w === 'w' || w === 'b') {
        all[w]++;
        per[c.id][w]++;
      }
    }
    if (any) recorded++;
  }
  return { all, per, recorded };
}

/* 書き出し・読み込み */
export type Backup = { version: 1; days: Record<string, { entries: Record<string, Who>; memo?: string }> };
export const toBackup = (days: Days): Backup => ({
  version: 1,
  days: Object.fromEntries(
    Object.entries(days).sort().map(([k, d]) => [
      k,
      {
        entries: Object.fromEntries(Object.entries(d.entries).map(([id, m]) => [id, who(m)]).filter(([, w]) => w)),
        ...(d.memo ? { memo: d.memo } : {}),
      },
    ]),
  ),
});
export function parseBackup(text: string): Days {
  const raw = JSON.parse(text) as Backup;
  if (raw?.version !== 1 || typeof raw.days !== 'object' || !raw.days) throw new Error('format');
  const out: Days = {};
  for (const [k, d] of Object.entries(raw.days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || toKey(fromKey(k)) !== k) throw new Error('format');
    const entries: Record<string, Mark> = {};
    for (const [id, w] of Object.entries(d.entries ?? {})) {
      if (!/^[A-Za-z0-9]{1,40}$/.test(id)) throw new Error('format');
      if (w === 'h' || w === 'w' || w === 'b' || w === 'off') entries[id] = fromWho(w);
    }
    const memo = typeof d.memo === 'string' ? d.memo.slice(0, 2000) : '';
    out[k] = { entries, ...(memo ? { memo } : {}) };
  }
  return out;
}
