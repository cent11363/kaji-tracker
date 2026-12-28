import type { Days, House, Mark, Role } from './domain';

export type Phase = 'loading' | 'signedOut' | 'noHouse' | 'ready';
export type State = {
  phase: Phase;
  house: House | null;
  days: Days;
  me: Role | null;
  email: string | null;
  offline: boolean;
  error: string | null;
};

export interface Cloud {
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string): Promise<void>;
  resetPassword(email: string): Promise<void>;
  signOut(): Promise<void>;
  createHouse(role: Role): Promise<void>;
  createInvite(): Promise<string>;
  join(code: string): Promise<void>;
}

export interface Store {
  mode: 'demo' | 'cloud';
  cloud?: Cloud;
  get(): State;
  subscribe(fn: () => void): () => void;
  setMark(date: string, choreId: string, patch: Mark): void;
  setMemo(date: string, memo: string): void;
  saveHouse(patch: Partial<Pick<House, 'names' | 'chores'>>): void;
  /** これより前の日付も読めるようにする */
  ensureSince(date: string): void;
  allDays(): Promise<Days>;
  /** 記録のない日だけ取り込み、取り込んだ日数を返す */
  importDays(days: Days): Promise<number>;
  clearError(): void;
}

export class Emitter {
  protected state: State = {
    phase: 'loading', house: null, days: {}, me: null, email: null, offline: false, error: null,
  };
  private fns = new Set<() => void>();
  get = () => this.state;
  subscribe = (fn: () => void) => {
    this.fns.add(fn);
    return () => void this.fns.delete(fn);
  };
  protected set(patch: Partial<State>) {
    this.state = { ...this.state, ...patch };
    this.fns.forEach((f) => f());
  }
  clearError = () => this.set({ error: null });
}
