/**
 * Firebase のウェブアプリ設定。null の間は「お試しモード」（端末内保存）で動く。
 * これらは公開前提の識別子で、秘密情報ではない。データは firestore.rules が守る。
 */
export type FirebaseConfig = { apiKey: string; authDomain: string; projectId: string; appId: string };
export const firebaseConfig: FirebaseConfig | null = null;
