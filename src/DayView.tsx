import { useEffect, useRef, useState } from 'react';
import {
  addDays, diffDays, fromKey, GROUPS, isDone, lastDone, toggle, WEEK, who, whoLabel,
  type Chore, type Days, type House, type Role,
} from './domain';
import { Icon } from './icons';
import type { Store } from './store';

export type ViewProps = { store: Store; house: House; chores: Chore[]; days: Days; date: string; today: string };

export const agoLabel = (n: number) => (n === 1 ? '前日' : `${n}日前`);
const relative = (date: string, today: string) => {
  const n = diffDays(date, today);
  return n === 0 ? '今日' : n === -1 ? '昨日' : n === 1 ? '明日' : n < 0 ? `${-n}日前` : `${n}日後`;
};

const jump = (id: string) => {
  const row = document.getElementById(`chore-${id}`);
  row?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  row?.querySelector('button')?.focus({ preventScroll: true });
};

/** 家の断面図。家事ひとつが窓ひとつで、終わると担当者の色で灯る。 */
export function Hero({ chores, days, date, today, house, onDate }: ViewProps & { onDate: (d: string) => void }) {
  const entries = days[date]?.entries ?? {};
  const done = chores.filter((c) => isDone(who(entries[c.id]))).length;
  const target = chores.filter((c) => who(entries[c.id]) !== 'off').length;
  const d = fromKey(date);
  const full = target > 0 && done === target;
  return (
    <section className="hero" aria-label="この日のようす">
      <div className="datebar">
        <button className="round" aria-label="前の日" onClick={() => onDate(addDays(date, -1))}><Icon name="prev" /></button>
        <label className="date">
          <span className="date-main">{d.getMonth() + 1}月{d.getDate()}日<small>{WEEK[d.getDay()]}曜</small></span>
          <span className="date-sub">{relative(date, today)}</span>
          <input type="date" aria-label="日付を選ぶ" value={date}
            onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* 非対応なら通常の入力 */ } }}
            onChange={(e) => e.target.value && onDate(e.target.value)} />
        </label>
        <button className="round" aria-label="次の日" onClick={() => onDate(addDays(date, 1))}><Icon name="next" /></button>
      </div>
      <div className={`home ${full ? 'full' : ''}`}>
        <div className="roof"><i className="chimney" /><i className="smoke" /></div>
        <div className="floors">
          {GROUPS.map((g) => {
            const list = chores.filter((c) => c.group === g.id);
            return list.length > 0 && (
              <div className={`room room-${g.id}`} key={g.id}>
                {list.map((c) => {
                  const w = who(entries[c.id]);
                  return (
                    <button key={c.id} className="window" data-who={w ?? 'none'}
                      aria-label={`${c.name}：${whoLabel(w, house.names)}`} onClick={() => jump(c.id)}>
                      <span>{c.emoji}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      <p className="count">
        <strong>{done}</strong> / {target}
        <span>{full ? '全部の灯りがつきました' : done ? '灯りがつきました' : 'まだ灯りはついていません'}</span>
      </p>
      {date !== today && <button className="back-today" onClick={() => onDate(today)}>今日に戻る</button>}
    </section>
  );
}

export function DayPanel({ store, house, chores, days, date }: ViewProps) {
  const entries = days[date]?.entries ?? {};
  const last = lastDone(days, chores, date);
  return (
    <div className="groups">
      {GROUPS.map((g) => {
        const list = chores.filter((c) => c.group === g.id);
        return list.length > 0 && (
          <section className="card" key={g.id} aria-labelledby={`g-${g.id}`}>
            <h2 id={`g-${g.id}`}>{g.name}</h2>
            <ul className={g.id === 'laundry' ? 'chores flow' : 'chores'}>
              {list.map((c) => {
                const mark = entries[c.id];
                const w = who(mark);
                const prev = last[c.id];
                const put = (key: Role | 'off') => store.setMark(date, c.id, toggle(mark, key));
                return (
                  <li key={c.id} id={`chore-${c.id}`} data-who={w ?? 'none'}>
                    <span className="emoji" aria-hidden="true">{c.emoji}</span>
                    <span className="chore-text">
                      <span className="chore-name">{c.name}</span>
                      <span className="chore-sub">
                        {prev ? `前回 ${agoLabel(diffDays(date, prev.date))}・${whoLabel(prev.who, house.names)}` : '前回の記録なし'}
                      </span>
                      {c.hasOff && (
                        <button className="off" aria-pressed={w === 'off'} onClick={() => put('off')}>収集日外</button>
                      )}
                    </span>
                    <span className="pair" role="group" aria-label={`${c.name}をした人`}>
                      {(['h', 'w'] as const).map((r) => (
                        <button key={r} data-role={r} aria-pressed={!!mark?.[r] && !mark.off} onClick={() => put(r)}>
                          {house.names[r]}
                        </button>
                      ))}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <section className="card memo">
        <h2><label htmlFor="memo">メモ</label></h2>
        <Memo value={days[date]?.memo ?? ''} onSave={(m) => store.setMemo(date, m)} />
      </section>
    </div>
  );
}

function Memo({ value, onSave }: { value: string; onSave: (m: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const pending = useRef<string | null>(null);
  const save = useRef(onSave);
  save.current = onSave;
  const flush = () => {
    if (pending.current === null) return;
    save.current(pending.current);
    pending.current = null;
  };
  useEffect(() => {
    if (draft === null || pending.current === null) return;
    const t = setTimeout(flush, 700);
    return () => clearTimeout(t);
  }, [draft]);
  // 入力直後に日付や画面を切り替えたり、アプリを閉じたりしても失わない
  useEffect(() => {
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, []);
  return (
    <textarea id="memo" rows={3} maxLength={2000} placeholder="この日のできごと、伝えておきたいこと"
      value={draft ?? value}
      onChange={(e) => { pending.current = e.target.value; setDraft(e.target.value); }}
      onBlur={() => { flush(); setDraft(null); }} />
  );
}
