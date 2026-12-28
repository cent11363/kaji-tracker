import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut, type User,
} from 'firebase/auth';
import {
  collection, deleteDoc, doc, documentId, getDoc, getDocs, initializeFirestore, onSnapshot, persistentLocalCache,
  persistentMultipleTabManager, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { addMonths, monthOf, newHouse, toKey, type Day, type Days, type House, type Mark, type Role } from './domain';
import type { FirebaseConfig } from './firebaseConfig';
import { Emitter, type Cloud, type Store } from './store';

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'メールアドレスかパスワードが違います。',
  'auth/invalid-email': 'メールアドレスの形を確認してください。',
  'auth/email-already-in-use': 'このメールアドレスは登録済みです。「ログイン」を選んでください。',
  'auth/weak-password': 'パスワードが短すぎます。8文字以上にしてください。',
  'auth/password-does-not-meet-requirements': 'もう少し複雑なパスワードにしてください。',
  'auth/too-many-requests': '試行回数が多すぎます。数分おいてからやり直してください。',
  'auth/network-request-failed': '通信できませんでした。電波の状態を確認してください。',
  'permission-denied': 'この操作は許可されていません。招待リンクの期限切れの可能性があります。',
  unavailable: '通信できませんでした。電波の状態を確認してください。',
  'resource-exhausted': '今日の無料枠を使い切りました。明日また使えます。',
};
export const explain = (e: unknown) => {
  const code = (e as { code?: string })?.code;
  if (code) return MESSAGES[code] ?? `うまくいきませんでした（${code}）。`;
  return e instanceof Error ? e.message : 'うまくいきませんでした。';
};

const randomCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => (b % 32).toString(32)).join('');

export class CloudStore extends Emitter implements Store {
  mode = 'cloud' as const;
  private db: Firestore;
  private auth;
  private user: User | null = null;
  private hid: string | null = null;
  private since = `${addMonths(monthOf(toKey(new Date())), -12)}-01`;
  private stopUser = () => {};
  private stopHouse = () => {};
  private stopDays = () => {};
  private retry = 0;

  constructor(config: FirebaseConfig) {
    super();
    const app = initializeApp(config);
    this.auth = getAuth(app);
    this.auth.languageCode = 'ja';
    this.db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    onAuthStateChanged(this.auth, (u) => this.onUser(u));
    const net = () => this.set({ offline: !navigator.onLine });
    addEventListener('online', net);
    addEventListener('offline', net);
    net();
  }

  private onUser(user: User | null) {
    this.user = user;
    this.stopUser();
    this.closeHouse();
    if (!user) return this.set({ phase: 'signedOut', email: null });
    this.set({ phase: 'loading', email: user.email });
    this.stopUser = onSnapshot(
      doc(this.db, 'users', user.uid),
      (s) => {
        // オフライン起動直後の「キャッシュに無い」を「未所属」と取り違えない
        if (!s.exists() && s.metadata.fromCache) return;
        const hid = (s.data()?.hid as string | undefined) ?? null;
        if (!hid) {
          this.closeHouse();
          this.set({ phase: 'noHouse' });
        } else if (hid !== this.hid) this.openHouse(hid);
      },
      (e) => this.set({ error: explain(e) }),
    );
  }
  private closeHouse() {
    this.stopHouse();
    this.stopDays();
    this.hid = null;
    this.set({ house: null, days: {}, me: null });
  }
  private openHouse(hid: string) {
    this.closeHouse();
    this.hid = hid;
    this.stopHouse = onSnapshot(
      doc(this.db, 'households', hid),
      (s) => {
        const house = s.data() as House | undefined;
        if (!house) return;
        this.retry = 0;
        const first = this.state.phase !== 'ready';
        this.set({ house, me: house.members[this.user!.uid] ?? null, phase: 'ready' });
        if (first) this.openDays();
      },
      (e) => {
        if (e.code === 'permission-denied' && this.retry++ > 2) {
          this.closeHouse();
          this.set({ phase: 'noHouse' });
        } else setTimeout(() => this.hid === hid && this.openHouse(hid), 1500);
      },
    );
  }
  private openDays() {
    this.stopDays();
    this.stopDays = onSnapshot(
      query(this.daysCol(), where(documentId(), '>=', this.since)),
      (s) => this.set({ days: Object.fromEntries(s.docs.map((d) => [d.id, clean(d.data())])) }),
      (e) => this.set({ error: explain(e) }),
    );
  }
  private daysCol() {
    if (!this.hid) throw new Error('まだ家が読み込まれていません。');
    return collection(this.db, 'households', this.hid, 'days');
  }
  private fail = (e: unknown) => this.set({ error: `保存できませんでした。${explain(e)}` });
  private stamp = () => ({ updatedBy: this.user!.uid, updatedAt: serverTimestamp() });

  setMark(date: string, id: string, patch: Mark) {
    setDoc(doc(this.daysCol(), date), { entries: { [id]: patch }, ...this.stamp() }, { merge: true }).catch(this.fail);
  }
  setMemo(date: string, memo: string) {
    setDoc(doc(this.daysCol(), date), { memo, ...this.stamp() }, { merge: true }).catch(this.fail);
  }
  saveHouse(patch: Partial<Pick<House, 'names' | 'chores'>>) {
    updateDoc(doc(this.db, 'households', this.hid!), patch).catch(this.fail);
  }
  ensureSince(date: string) {
    if (date >= this.since || !this.hid) return;
    this.since = `${addMonths(monthOf(date), -6)}-01`;
    this.openDays();
  }
  async allDays() {
    const s = await getDocs(this.daysCol());
    return Object.fromEntries(s.docs.map((d) => [d.id, clean(d.data())]));
  }
  async importDays(days: Days) {
    try {
      const have = await this.allDays();
      const fresh = Object.entries(days).filter(([k]) => !have[k]);
      for (let i = 0; i < fresh.length; i += 400) {
        const batch = writeBatch(this.db);
        for (const [k, d] of fresh.slice(i, i + 400)) batch.set(doc(this.daysCol(), k), { ...d, ...this.stamp() });
        await batch.commit();
      }
      return fresh.length;
    } catch (e) {
      throw new Error(explain(e));
    }
  }

  cloud: Cloud = {
    signIn: async (email, pw) => void (await signInWithEmailAndPassword(this.auth, email, pw)),
    signUp: async (email, pw) => void (await createUserWithEmailAndPassword(this.auth, email, pw)),
    resetPassword: (email) => sendPasswordResetEmail(this.auth, email),
    signOut: () => signOut(this.auth),
    createHouse: async (role) => {
      const uid = this.user!.uid;
      const ref = doc(collection(this.db, 'households'));
      await setDoc(ref, { ...newHouse({ [uid]: role }), createdAt: serverTimestamp() });
      await setDoc(doc(this.db, 'users', uid), { hid: ref.id });
    },
    createInvite: async () => {
      const taken = Object.values(this.state.house!.members);
      if (taken.length > 1) throw new Error('すでに2人そろっています。');
      const code = randomCode();
      await setDoc(doc(this.db, 'invites', code), {
        hid: this.hid,
        role: taken[0] === 'h' ? 'w' : 'h',
        expiresAt: Timestamp.fromMillis(Date.now() + 7 * 86400000),
      });
      return code;
    },
    join: async (code) => {
      const uid = this.user!.uid;
      const inviteRef = doc(this.db, 'invites', code);
      const invite = (await getDoc(inviteRef)).data() as { hid: string; role: Role; expiresAt: Timestamp } | undefined;
      if (!invite || invite.expiresAt.toMillis() < Date.now())
        throw new Error('この招待リンクは使用済みか期限切れです。相手に新しいリンクを作ってもらってください。');
      if (invite.hid === this.hid) throw new Error('これは自分で作った招待リンクです。パートナーに送ってください。');
      await updateDoc(doc(this.db, 'households', invite.hid), { [`members.${uid}`]: invite.role, joinCode: code });
      await setDoc(doc(this.db, 'users', uid), { hid: invite.hid });
      deleteDoc(inviteRef).catch(() => {});
    },
  };
}

const clean = (d: Record<string, unknown>): Day => ({
  entries: (d.entries as Day['entries']) ?? {},
  ...(d.memo ? { memo: d.memo as string } : {}),
});
