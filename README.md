# 家事トラッカー

夫婦2人の家事を記録するWebアプリ。家の断面図の窓が家事ひとつひとつに対応し、終わると担当者の色で灯ります。

公開先: https://cent11363.github.io/kaji-tracker/

- **記録**: 「夫」「妻」を押すだけ。両方押すと「両方」、もう一度押すと取り消し。ゴミ出しには「収集日外」
- **カレンダー**: 1か月分の灯りを一覧
- **ふりかえり**: 分担の割合、家事ごとの回数、しばらくしていない家事
- **設定**: 表示名、家事の追加・非表示、JSONの書き出しと読み込み、パートナーの招待

## 構成

Vite + React + TypeScript / GitHub Pages / Firebase（Authentication と Firestore、無料の Spark プラン）

`src/firebaseConfig.ts` が `null` の間は、端末内だけに保存する「お試しモード」で動きます。
Firebase のウェブ設定値は公開される前提の識別子です。記録は `firestore.rules` により、招待で参加した家のメンバー（最大2人）だけが読み書きできます。

## 開発

```bash
npm install
npm run dev
npm test
```

`test` に push して確認し、`main` にマージすると公開されます。
ルールの反映は `npx firebase-tools deploy --only firestore:rules,auth`。

`private/` は Git の対象外です。個人の記録はここに置き、コミットしないでください。
