import { useState } from 'react';
import { GROUPS, parseBackup, toBackup, toKey, type Chore, type GroupId, type House } from './domain';
import type { State, Store } from './store';
import type { Theme } from './theme';

type Props = { store: Store; house: House; state: State; theme: Theme; setTheme: (t: Theme) => void };
const message = (e: unknown) => (e instanceof Error ? e.message : 'うまくいきませんでした。');

export function SettingsView({ store, house, state, theme, setTheme }: Props) {
  return (
    <div className="settings">
      {store.cloud && <Partner store={store} house={house} />}
      <Names store={store} house={house} />
      <Chores store={store} house={house} />
      <Data store={store} />
      <section className="card">
        <h2>表示</h2>
        <div className="segmented" role="group" aria-label="画面の明るさ">
          {([['auto', '端末に合わせる'], ['light', '明るい'], ['dark', '暗い']] as const).map(([v, label]) => (
            <button key={v} aria-pressed={theme === v} onClick={() => setTheme(v)}>{label}</button>
          ))}
        </div>
      </section>
      {store.cloud && (
        <section className="card">
          <h2>アカウント</h2>
          <p className="hint">{state.email}（{state.me ? house.names[state.me] : ''}）</p>
          <button className="btn" onClick={() => store.cloud!.signOut()}>ログアウト</button>
        </section>
      )}
    </div>
  );
}

function Partner({ store, house }: { store: Store; house: House }) {
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  if (Object.keys(house.members).length > 1)
    return <section className="card"><h2>パートナー</h2><p className="hint">2人で共有しています。</p></section>;
  const make = async () => {
    try {
      const code = await store.cloud!.createInvite();
      setLink(`${location.origin}${location.pathname}#join=${code}`);
      setNote('');
    } catch (e) {
      setNote(message(e));
    }
  };
  const send = async () => {
    try {
      if (navigator.share) await navigator.share({ title: '家事トラッカー', url: link });
      else {
        await navigator.clipboard.writeText(link);
        setNote('コピーしました。');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setNote('下のリンクを長押ししてコピーしてください。');
    }
  };
  return (
    <section className="card">
      <h2>パートナーを招待</h2>
      <p className="hint">リンクを送ると、相手も同じ記録を見て書き込めます。使えるのは1人だけ、7日間です。</p>
      {link ? (
        <>
          <input readOnly value={link} aria-label="招待リンク" onFocus={(e) => e.target.select()} />
          <button className="btn primary" onClick={send}>リンクを送る</button>
        </>
      ) : <button className="btn primary" onClick={make}>招待リンクを作る</button>}
      {note && <p className="hint" role="status">{note}</p>}
    </section>
  );
}

function Names({ store, house }: { store: Store; house: House }) {
  const save = (role: 'h' | 'w', v: string) => {
    const name = v.trim();
    if (name && name !== house.names[role]) store.saveHouse({ names: { ...house.names, [role]: name } });
  };
  return (
    <section className="card">
      <h2>ボタンに出す名前</h2>
      <div className="names">
        {(['h', 'w'] as const).map((r) => (
          <label key={r}><i data-who={r} />
            <input key={house.names[r]} defaultValue={house.names[r]} maxLength={6} aria-label={r === 'h' ? '夫の表示名' : '妻の表示名'}
              onBlur={(e) => { save(r, e.target.value); if (!e.target.value.trim()) e.target.value = house.names[r]; }}
              onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && e.currentTarget.blur()} />
          </label>
        ))}
      </div>
      <p className="hint">6文字まで。過去の記録の名前も変わります。</p>
    </section>
  );
}

function Chores({ store, house }: { store: Store; house: House }) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [group, setGroup] = useState<GroupId>('house');
  const save = (chores: Chore[]) => store.saveHouse({ chores });
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const icon = [...new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(emoji.trim())][0]?.segment ?? '🏷️';
    save([...house.chores, { id: `c${Date.now().toString(36)}`, name: name.trim(), emoji: icon, group, custom: true }]);
    setName('');
    setEmoji('');
  };
  return (
    <section className="card wide">
      <h2>家事の項目</h2>
      <p className="hint">外した項目は画面から消えますが、記録は残ります。</p>
      <div className="chore-groups">
        {GROUPS.map((g) => (
          <fieldset key={g.id}>
            <legend>{g.name}</legend>
            {house.chores.filter((c) => c.group === g.id).map((c) => (
              <label className="check" key={c.id}>
                <input type="checkbox" checked={!c.hidden}
                  onChange={() => save(house.chores.map((x) => (x.id === c.id ? { ...x, hidden: !c.hidden } : x)))} />
                <span aria-hidden="true">{c.emoji}</span>{c.name}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <form className="add" onSubmit={add}>
        <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="🪴" aria-label="絵文字" className="add-emoji" />
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="新しい家事の名前" aria-label="家事の名前" maxLength={16} />
        <select value={group} onChange={(e) => setGroup(e.target.value as GroupId)} aria-label="場所">
          {GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </select>
        <button className="btn" disabled={!name.trim() || house.chores.length >= 60}>追加</button>
      </form>
    </section>
  );
}

function Data({ store }: { store: Store }) {
  const [note, setNote] = useState('');
  const exportFile = async () => {
    try {
      const blob = new Blob([JSON.stringify(toBackup(await store.allDays()), null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `kaji-${toKey(new Date())}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    } catch (e) {
      setNote(message(e));
    }
  };
  const importFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setNote('読み込んでいます…');
    let days;
    try {
      days = parseBackup(await file.text());
    } catch {
      return setNote('このファイルは読み込めません。書き出したJSONファイルを選んでください。');
    }
    try {
      const n = await store.importDays(days);
      const skipped = Object.keys(days).length - n;
      setNote(`${n}日分を読み込みました。${skipped ? `すでに記録がある${skipped}日分はそのままです。` : ''}`);
    } catch (err) {
      setNote(message(err));
    }
  };
  return (
    <section className="card">
      <h2>記録の書き出しと読み込み</h2>
      <p className="hint">読み込みは、まだ記録がない日だけに追加されます。</p>
      <div className="row">
        <button className="btn" onClick={exportFile}>書き出す</button>
        <label className="btn">読み込む<input type="file" accept="application/json,.json" onChange={importFile} /></label>
      </div>
      {note && <p className="hint" role="status">{note}</p>}
    </section>
  );
}
