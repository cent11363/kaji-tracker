import { useState, type ReactNode } from 'react';
import type { Role } from './domain';
import type { Cloud } from './store';

/** 実行中の表示とエラー表示をまとめて面倒みる */
function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      const { explain } = await import('./cloudStore');
      setError(explain(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

const Gate = ({ title, children }: { title: string; children: ReactNode }) => (
  <main className="gate">
    <div className="gate-house" aria-hidden="true">
      <div className="roof"><i className="chimney" /></div>
      <div className="gate-body">{['h', 'w', 'b', 'w', 'none', 'h'].map((w, i) => <i key={i} data-who={w} />)}</div>
    </div>
    <div className="card">
      <h1>{title}</h1>
      {children}
    </div>
  </main>
);

export function AuthScreen({ cloud, invited }: { cloud: Cloud; invited: boolean }) {
  const [mode, setMode] = useState<'in' | 'up'>(invited ? 'up' : 'in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [note, setNote] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Gate title="家事トラッカー">
      {invited && <p className="hint">招待が届いています。登録かログインをすると、同じ家の記録に参加できます。</p>}
      <div className="segmented" role="group" aria-label="ログインか新規登録">
        <button aria-pressed={mode === 'in'} onClick={() => setMode('in')}>ログイン</button>
        <button aria-pressed={mode === 'up'} onClick={() => setMode('up')}>はじめて使う</button>
      </div>
      <form onSubmit={(e) => {
        e.preventDefault();
        setNote('');
        run(() => (mode === 'in' ? cloud.signIn(email, password) : cloud.signUp(email, password)));
      }}>
        <label>メールアドレス
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>パスワード{mode === 'up' && '（8文字以上）'}
          <input type="password" required minLength={mode === 'up' ? 8 : undefined}
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn primary" disabled={busy}>{mode === 'in' ? 'ログイン' : '登録する'}</button>
      </form>
      {mode === 'in' && (
        <button className="text" disabled={busy} onClick={() => {
          if (!email) return setNote('先にメールアドレスを入力してください。');
          run(async () => {
            await cloud.resetPassword(email);
            setNote('登録があれば、再設定のメールが届きます。');
          });
        }}>パスワードを忘れた</button>
      )}
      {error && <p className="err" role="alert">{error}</p>}
      {note && <p className="hint" role="status">{note}</p>}
    </Gate>
  );
}

export function HouseScreen({ cloud, email }: { cloud: Cloud; email: string | null }) {
  const { busy, error, run } = useAction();
  const start = (role: Role) => run(() => cloud.createHouse(role));
  return (
    <Gate title="あなたはどちら？">
      <p className="hint">2人のうち先に始める人だけが選びます。もう1人は、このあと設定から送る招待リンクで参加します。</p>
      <div className="roles">
        <button data-role="h" disabled={busy} onClick={() => start('h')}>夫</button>
        <button data-role="w" disabled={busy} onClick={() => start('w')}>妻</button>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="text" onClick={() => cloud.signOut()}>{email} からログアウト</button>
    </Gate>
  );
}

export function JoinScreen({ cloud, code, hasHouse, onClose }: { cloud: Cloud; code: string; hasHouse: boolean; onClose: () => void }) {
  const { busy, error, run } = useAction();
  return (
    <Gate title="招待に参加">
      <p className="hint">
        参加すると、パートナーと同じ記録を見て書き込めます。
        {hasHouse && '今このアカウントで見ている記録は、参加後は表示されなくなります。'}
      </p>
      <button className="btn primary" disabled={busy} onClick={() => run(async () => { await cloud.join(code); onClose(); })}>参加する</button>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="text" onClick={onClose}>今は参加しない</button>
    </Gate>
  );
}
