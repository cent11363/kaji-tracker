import { useEffect, useState, useSyncExternalStore } from 'react';
import { AuthScreen, HouseScreen, JoinScreen } from './Onboarding';
import { CalendarView } from './CalendarView';
import { DayPanel, Hero } from './DayView';
import { GROUPS, toKey } from './domain';
import { Icon } from './icons';
import { ReviewView } from './ReviewView';
import { SettingsView } from './SettingsView';
import type { Store } from './store';
import { useTheme } from './theme';

const TABS = [
  { id: 'day', name: '記録', icon: 'home' },
  { id: 'calendar', name: 'カレンダー', icon: 'calendar' },
  { id: 'review', name: 'ふりかえり', icon: 'review' },
  { id: 'settings', name: '設定', icon: 'settings' },
] as const;
type Tab = (typeof TABS)[number]['id'];

const readInvite = () => location.hash.match(/^#join=([0-9a-v]{20,64})$/)?.[1] ?? null;

export function App({ store }: { store: Store }) {
  const state = useSyncExternalStore(store.subscribe, store.get);
  const [theme, setTheme] = useTheme();
  const [tab, setTab] = useState<Tab>('day');
  const [today, setToday] = useState(() => toKey(new Date()));
  const [date, setDate] = useState(today);
  const [invite, setInvite] = useState(readInvite);

  // 日付が変わったあとにアプリへ戻ってきたら「今日」を進める
  useEffect(() => {
    const check = () => {
      const now = toKey(new Date());
      if (now === today) return;
      setToday(now);
      setDate((d) => (d === today ? now : d));
    };
    const timer = setInterval(check, 60_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [today]);

  useEffect(() => {
    const onHash = () => setInvite(readInvite());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!state.error) return;
    const t = setTimeout(store.clearError, 8000);
    return () => clearTimeout(t);
  }, [state.error, store]);

  const go = (t: Tab) => {
    setTab(t);
    scrollTo(0, 0);
  };
  const pickDate = (d: string) => {
    store.ensureSince(d);
    setDate(d);
  };
  const closeInvite = () => {
    history.replaceState(null, '', location.pathname);
    setInvite(null);
  };

  const { phase, house } = state;
  let body;
  if (phase === 'signedOut') body = <AuthScreen cloud={store.cloud!} invited={!!invite} />;
  else if (phase === 'loading') body = <div className="splash" role="status">読み込んでいます…</div>;
  else if (invite && store.cloud)
    body = <JoinScreen cloud={store.cloud} code={invite} hasHouse={phase === 'ready'} onClose={closeInvite} />;
  else if (phase === 'noHouse' || !house) body = <HouseScreen cloud={store.cloud!} email={state.email} />;
  else {
    const chores = GROUPS.flatMap((g) => house.chores.filter((c) => c.group === g.id && !c.hidden));
    const shared = { store, house, chores, days: state.days, date, today };
    body = (
      <div className="shell">
        <nav className="nav" aria-label="画面の切り替え">
          {TABS.map((t) => (
            <button key={t.id} aria-current={tab === t.id ? 'page' : undefined} onClick={() => {
              if (t.id === 'day' && tab === 'day') pickDate(today);
              go(t.id);
            }}>
              <Icon name={t.icon} />
              <span>{t.name}</span>
            </button>
          ))}
        </nav>
        <main>
          {store.mode === 'demo' && (
            <p className="notice">お試し中：記録はこの端末だけに残ります</p>
          )}
          {state.offline && <p className="notice">オフラインです。記録は電波が戻ったときに共有されます。</p>}
          {tab === 'day' && (
            <div className="day-layout">
              <Hero {...shared} onDate={pickDate} />
              <DayPanel {...shared} key={date} />
            </div>
          )}
          {tab === 'calendar' && (
            <CalendarView {...shared} onDate={pickDate} onOpen={(d) => { pickDate(d); go('day'); }} />
          )}
          {tab === 'review' && <ReviewView {...shared} />}
          {tab === 'settings' && (
            <SettingsView store={store} house={house} state={state} theme={theme} setTheme={setTheme} />
          )}
        </main>
      </div>
    );
  }
  return (
    <>
      {body}
      {state.error && (
        <div className="toast" role="alert">
          <span>{state.error}</span>
          <button onClick={store.clearError}>閉じる</button>
        </div>
      )}
    </>
  );
}
