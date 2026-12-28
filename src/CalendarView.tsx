import { useState } from 'react';
import { DayPanel, type ViewProps } from './DayView';
import { addMonths, fromKey, isDone, monthGrid, monthOf, WEEK, who } from './domain';
import { Icon } from './icons';

export function MonthBar({ month, onMonth }: { month: string; onMonth: (m: string) => void }) {
  const [y, m] = month.split('-').map(Number);
  return (
    <div className="monthbar">
      <button className="round" aria-label="前の月" onClick={() => onMonth(addMonths(month, -1))}><Icon name="prev" /></button>
      <h1 aria-live="polite"><small>{y}年</small>{m}月</h1>
      <button className="round" aria-label="次の月" onClick={() => onMonth(addMonths(month, 1))}><Icon name="next" /></button>
    </div>
  );
}

export const Legend = ({ names }: { names: { h: string; w: string } }) => (
  <ul className="legend">
    <li><i data-who="h" />{names.h}</li>
    <li><i data-who="w" />{names.w}</li>
    <li><i data-who="b" />両方</li>
  </ul>
);

export function CalendarView(props: ViewProps & { onDate: (d: string) => void; onOpen: (d: string) => void }) {
  const { store, chores, days, date, today, house, onDate, onOpen } = props;
  const [month, setMonth] = useState(monthOf(date));
  const change = (m: string) => {
    store.ensureSince(`${m}-01`);
    setMonth(m);
  };
  const d = fromKey(date);
  return (
    <div className="cal-layout">
      <section className="card calendar">
        <MonthBar month={month} onMonth={change} />
        <div className="week" aria-hidden="true">{WEEK.map((w) => <span key={w}>{w}</span>)}</div>
        <div className="grid">
          {monthGrid(month).map((k, i) => {
            if (!k) return <span key={`e${i}`} />;
            const day = days[k];
            const marks = chores.map((c) => who(day?.entries[c.id]));
            const done = marks.filter(isDone).length;
            return (
              <button key={k} className="cell" data-dow={i % 7} aria-pressed={k === date}
                aria-current={k === today ? 'date' : undefined}
                aria-label={`${fromKey(k).getMonth() + 1}月${fromKey(k).getDate()}日、${done}件${day?.memo ? '、メモあり' : ''}`}
                onClick={() => (matchMedia('(min-width: 1000px)').matches ? onDate(k) : onOpen(k))}>
                <span className="num">{fromKey(k).getDate()}{day?.memo && <i className="has-memo" />}</span>
                <span className="lamps">
                  {marks.map((w, j) => <i key={chores[j].id} data-who={w ?? 'none'} />)}
                </span>
              </button>
            );
          })}
        </div>
        <Legend names={house.names} />
      </section>
      <div className="cal-detail">
        <h2 className="detail-title">{d.getMonth() + 1}月{d.getDate()}日（{WEEK[d.getDay()]}）</h2>
        <DayPanel {...props} key={date} />
      </div>
    </div>
  );
}
