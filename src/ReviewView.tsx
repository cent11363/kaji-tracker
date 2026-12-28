import { useState } from 'react';
import { Legend, MonthBar } from './CalendarView';
import type { ViewProps } from './DayView';
import { addDays, diffDays, lastDone, monthOf, monthStats, total, whoLabel, type Tally } from './domain';

const KEYS = ['h', 'w', 'b'] as const;

export function ReviewView({ store, house, chores, days, today }: ViewProps) {
  const [month, setMonth] = useState(monthOf(today));
  const change = (m: string) => {
    store.ensureSince(`${m}-01`);
    setMonth(m);
  };
  const { all, per, recorded } = monthStats(days, chores, month);
  const sum = total(all);
  const max = Math.max(1, ...chores.map((c) => total(per[c.id])));
  const ranked = [...chores].sort((a, b) => total(per[b.id]) - total(per[a.id]));
  const last = lastDone(days, chores, addDays(today, 1));
  const stale = chores
    .map((c) => ({ c, last: last[c.id], n: last[c.id] ? diffDays(today, last[c.id].date) : Infinity }))
    .filter((x) => x.n >= 7)
    .sort((a, b) => b.n - a.n);
  const pct = (n: number) => Math.round((n / sum) * 100);
  const describe = (t: Tally) => KEYS.map((k) => `${whoLabel(k, house.names)} ${t[k]}回`).join('、');

  return (
    <div className="review">
      <section className="card">
        <MonthBar month={month} onMonth={change} />
        {sum === 0 ? (
          <p className="empty">この月の記録はまだありません。「記録」で名前を押すと、ここに集計されます。</p>
        ) : (
          <>
            <p className="figure"><strong>{sum}</strong>回<span>{recorded}日分の記録</span></p>
            <div className="share" role="img" aria-label={describe(all)}>
              {KEYS.filter((k) => all[k]).map((k) => (
                <span key={k} data-who={k} tabIndex={0} style={{ flexGrow: all[k] }}
                  data-tip={`${whoLabel(k, house.names)} ${all[k]}回（${pct(all[k])}%）`}>
                  {pct(all[k]) >= 12 && `${pct(all[k])}%`}
                </span>
              ))}
            </div>
            <Legend names={house.names} />
          </>
        )}
      </section>
      <section className="card">
        <h2>しばらくしていない家事</h2>
        {stale.length === 0 ? <p className="empty">どの家事も7日以内にしています。</p> : (
          <ul className="stale">
            {stale.map(({ c, last: l, n }) => (
              <li key={c.id}>
                <span className="emoji" aria-hidden="true">{c.emoji}</span>
                <span className="chore-name">{c.name}</span>
                <span className="days">{l ? <><strong>{n}</strong>日前</> : '記録なし'}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {sum > 0 && (
        <section className="card wide">
          <h2>家事ごとの回数</h2>
          <ul className="bars">
            {ranked.map((c) => {
              const t = per[c.id];
              return (
                <li key={c.id}>
                  <span className="bar-name"><span aria-hidden="true">{c.emoji}</span> {c.name}</span>
                  <span className="bar-track" tabIndex={0} data-tip={describe(t)} aria-label={`${c.name}：${describe(t)}`} role="img">
                    <span className="bar" style={{ width: `${(total(t) / max) * 100}%` }}>
                      {KEYS.filter((k) => t[k]).map((k) => <i key={k} data-who={k} style={{ flexGrow: t[k] }} />)}
                    </span>
                    <span className="bar-value">{total(t)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <details>
            <summary>表で見る</summary>
            <table>
              <thead><tr><th>家事</th><th>{house.names.h}</th><th>{house.names.w}</th><th>両方</th><th>合計</th></tr></thead>
              <tbody>
                {ranked.map((c) => (
                  <tr key={c.id}><th>{c.name}</th>{KEYS.map((k) => <td key={k}>{per[c.id][k]}</td>)}<td>{total(per[c.id])}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
      )}
    </div>
  );
}
