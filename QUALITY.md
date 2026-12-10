# 品質管理ハーネス

開発ルールは [AGENTS.md](AGENTS.md) です。入力判定と図形認識をDOMから分離し、既存JavaScriptの全面移行はしていません。

## 実行

```sh
npm ci
npm run check
npm run build
npx playwright install chromium webkit
npm run test:e2e
```

PowerShellではnpm.cmd / npx.cmdを使えます。Edge追加は `$env:PW_EDGE='1'` を設定して実行します。Edge本体のインストールが必要です。

| 検査 | 対象 |
| --- | --- |
| Node 105件 | 保存・通知・設定・全画面・既存イベント配線 |
| Vitest 731件 | 全228定義・入力条件・境界値・図形・保存・API・同期・SQL |
| 型 | strictな契約・新規入力検証・累計保存DTO |
| カタログとビルド | 228実績と最新SQL・初期導入SQL・静的出力の整合性 |
| E2E 標準153件 | PC Chromium・Pixel 7相当Chromium・iPhone相当WebKit、各51件 |
| E2E Edge込み204件 | 上記とインストール済みEdge、各51件 |

## 型・保存

types/contracts.tsをstrictで検査し、lib/validation.jsはJSDocと@ts-checkでunknown入力を検証します。既存DOM処理全体を型検査するものではありません。保存互換・破損・小数の時間差分・旧解除からの補完・重複解除はテストで補います。

## DB・API

PGliteで全SQLマイグレーションを実行します。Supabase固有のauth部分だけをテスト用に用意し、一意制約・RLS・サービス専用RPC・共有レート制限・解除率・同順位・旧実績の除外・無効化履歴の保存を検査します。

新規導入用supabase/setup.sqlは全マイグレーションから自動生成し、checkで一致を検査します。自動GRANTなしの環境でSQL全文を実行し、PUBLIC経由の権限漏れ、RLS、サーバーRPC、既存データがある場合の再実行停止、verify.sqlもテストします。

HTTP境界ではAuthとDBをモック化し、認証なし・偽トークン・他人のID・未知実績・ポイントや検証フラグの偽装・表示名・Origin・429・秘密鍵漏えいを検査します。実サービスの秘密鍵は不要です。PythonバックエンドがないためpytestやダミーAPIは追加しません。

## ブラウザ

各テストは独立したコンテキストを使います。ChromiumモバイルはネイティブタップとCDPタッチ列で長押し・二本指・ドラッグ・図形を検査します。WebKitはネイティブタップと、共有Pointer Events経路のマウス長押し・軌跡を組み合わせます。iPhone実機で指の連続ドラッグを確認したとは扱いません。

長時間条件はPlaywright Clockを使用します。時計の差し替えでNavigation Timingが欠ける環境があるため、実際の5回再読み込みは時計を差し替えない独立テストで確認します。入力回数は保存内容から読み取り、実績を直接付与しません。保存破損・ネットワーク障害の再現以外で保存やAPIを都合よく書き換えません。

縦横画面・回転後の座標・9領域・60秒長押し・二重計上防止・図形・不可視の軌跡・一覧・通知・初期化・オフライン継続を検査します。全228条件を物理端末で達成した検証ではありません。

scripts/e2e.cjsは認証情報を読み込まない専用サーバーを起動・終了します。オンライン成功・失敗はルートモックで再現し、本番DBや本番セーブへ接続しません。成果物はplaywright-report/とtest-results/に保存し、Git対象外です。

npm run online:checkは公開先とローカルファイル・公開設定を照合する手動の読み取り診断です。匿名登録・実績送信を行いません。外部サービスへ接続するためCIのcheckやE2Eには含めません。

## CIと限界

.github/workflows/quality.ymlはpush・pull_requestでNode.js 24、npm ci、check、build、Chromium/WebKit導入、標準153件のE2Eを実行します。権限はcontents:readのみ、失敗成果物は7日保存します。

公開先の設定応答・配信ソース・匿名Authの公開設定は読み取り確認済みです。GitHub Actionsのリモート実行、本番のログイン後の書き込み、物理iPhone Safari・Android Chromeは未確認です。順位は自己申告実績を含むベータ版です。
