import { newHouse, type Day, type Days, type House, type Mark } from './domain';
import { Emitter, type Store } from './store';

const KEY = 'kaji-tracker-demo-v1';

/** Firebase 未設定のときの保存先。この端末のブラウザだけに残る。 */
export class DemoStore extends Emitter implements Store {
  mode = 'demo' as const;
  constructor() {
    super();
    let saved: { house: House; days: Days } | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    } catch { /* 壊れていれば初期状態から */ }
    this.set({ phase: 'ready', me: 'h', house: saved?.house ?? newHouse({ demo: 'h' }), days: saved?.days ?? {} });
  }
  private save(patch: { house?: House; days?: Days }) {
    this.set(patch);
    try {
      localStorage.setItem(KEY, JSON.stringify({ house: this.state.house, days: this.state.days }));
    } catch {
      this.set({ error: 'この端末に保存できませんでした。空き容量を確認してください。' });
    }
  }
  private patchDay(date: string, fn: (d: Day) => Day) {
    this.save({ days: { ...this.state.days, [date]: fn(this.state.days[date] ?? { entries: {} }) } });
  }
  setMark(date: string, id: string, patch: Mark) {
    this.patchDay(date, (d) => ({ ...d, entries: { ...d.entries, [id]: { ...d.entries[id], ...patch } } }));
  }
  setMemo(date: string, memo: string) {
    this.patchDay(date, (d) => ({ ...d, memo }));
  }
  saveHouse(patch: Partial<House>) {
    this.save({ house: { ...this.state.house!, ...patch } });
  }
  ensureSince() {}
  async allDays() {
    return this.state.days;
  }
  async importDays(days: Days) {
    const fresh = Object.entries(days).filter(([k]) => !this.state.days[k]);
    this.save({ days: { ...this.state.days, ...Object.fromEntries(fresh) } });
    return fresh.length;
  }
}
