# Vercel / Supabase の設定

フロントエンドは既存のHTML・CSS・JavaScriptです。現行228実績のID、保存キー、通知、共有文を使用します。ポイントはオンライン順位のためのサーバー専用配点で、従来のゲーム内ポイント制度は復活させていません。

この作業ではVercel / Supabaseの管理用接続・認証情報がないため、本番プロジェクトの作成、SQLの本番適用、環境変数登録、再デプロイは実施していません。以下を既存のVercelプロジェクトで行ってください。別のホスティングへ公開する必要はありません。

## 1. Supabase

1. Supabaseでプロジェクトを作成するか、利用する既存プロジェクトを選びます。
2. Authenticationの設定でAnonymous Sign-Insを有効にします。匿名ユーザーも認証済みユーザーとして扱われます。[公式の匿名認証ガイド](https://supabase.com/docs/guides/auth/auth-anonymous)
3. SQL Editorで次のファイルを順に実行します。新しいテーブルを作る初回用です。適用済みのマイグレーションを再実行しないでください。
   - `supabase/migrations/202611280001_online.sql`
   - `supabase/migrations/202611280002_catalog.sql`
   - `supabase/migrations/202612030001_catalog.sql`（PC前提の6実績を無効化。過去のクラウド解除履歴は削除しません）
   - `supabase/migrations/202612030002_catalog.sql`（追加・統合後の89実績。既存の解除履歴は削除しません）
   - `supabase/migrations/202612030003_catalog.sql`（第2弾後の161実績。「そこじゃない」を「Z」へ統合。IDと履歴を維持）
   - `supabase/migrations/202612030004_catalog.sql`（第3弾後の228実績。一覧・結果のIDと履歴を維持）

   最初の5つが適用済みなら、今回の `202612030004_catalog.sql` だけを適用してください。未適用のものがあれば、残りを番号順に実行してください。
4. API設定からProject URL、publishable key、サーバー用secret keyを確認します。secret keyをブラウザやソースへ貼らないでください。旧形式のanon / service_roleキーも対応しますが、publishable欄に秘密鍵を入れるとAPIは設定不備として停止します。[キーの区別](https://supabase.com/docs/guides/getting-started/api-keys)

`players` は最初のプレイ操作後にAPIが作成します。Authユーザーを作っただけでは集計母数に入りません。`player_achievements` の主キーは `(user_id, achievement_id)` です。`source` は `legacy` / `client_claim` / `server_verified` を区別します。

RLSは本人の行の読み取りだけを許可します。ブラウザのDB直接書き込みとサービス専用RPCの実行は許可しません。更新はVercelでトークンをAuthへ検証してから行います。[RLSの公式ガイド](https://supabase.com/docs/guides/database/postgres/row-level-security)

## 2. Vercel環境変数

Vercelの既存プロジェクト `nothing-black-gamma` のSettings → Environment Variablesに登録します。値は `.env.example` の項目名を参照し、実値をGitへコミットしません。

| 名前 | 設定値 | 公開範囲 |
| --- | --- | --- |
| `SUPABASE_URL` | Project URL | 公開可能 |
| `SUPABASE_PUBLISHABLE_KEY` | publishable key（またはanonキー） | 公開可能 |
| `SUPABASE_SECRET_KEY` | secret key（またはservice_roleキー） | サーバーのみ |
| `APP_ORIGIN` | `https://nothing-black-gamma.vercel.app` | サーバーでOrigin検証 |
| `RATE_LIMIT_SALT` | ランダムな32文字以上の秘密値 | サーバーのみ |
| `RANK_INCLUDE_LEGACY` | `false`（推奨初期値） | サーバーのみ |

`RATE_LIMIT_SALT` はパスワード生成器などで作成してください。APIではIPをこの鍵でHMAC化してレート制限キーにし、生のIPをDBに保存しません。

Preview環境を使う場合は別のSupabaseプロジェクトを推奨します。`APP_ORIGIN` をそのPreviewの正確なOriginに設定してください。ProductionのOriginのままでは別ドメインからのAPI操作は拒否されます。

## 3. Vercelのビルド・配信

- Root Directory：この `package.json` があるディレクトリ。
- Node.js：24.x。
- Framework Preset：Other。`vercel.json` は既存の静的フロントと `api/` のNode Functionsを設定します。
- Build Command：`npm run build`。
- Output Directory：`dist`。
- Install Command：`npm ci`。

設定後、接続しているGitリポジトリへこの変更をpushして再デプロイします。Vercel管理画面のRedeployでも構いません。公開URLは既存のURLを維持してください。[Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js)

`dist/` だけをアップロードするとAPIは動きません。`api/`、`lib/`、`package.json`、`vercel.json`、`dist/` を含むプロジェクトとしてデプロイしてください。

## 4. ローカル起動

Node.js 24で次を実行します。

```sh
npm ci
node server.cjs
```

`http://127.0.0.1:4173/` を開きます。未設定時は `/api/config` が `{"enabled":false}` を返し、従来どおりローカルで遊べます。本物の接続を確認する場合は `.env.example` を `.env.local` としてコピーし、ローカルだけで実値を設定します。`APP_ORIGIN=http://127.0.0.1:4173` に変更してください。

## 5. APIとデータの扱い

| エンドポイント | 動作 |
| --- | --- |
| GET `/api/config` | URL・公開キーだけを返す。未設定なら無効化 |
| POST `/api/player/start` | 実際にプレイした匿名ユーザーを登録 |
| GET `/api/achievements/stats` | 有効実績の解除人数・開始済み人数・解除率 |
| POST `/api/achievements/unlock` | 有効IDを重複なく登録 |
| GET `/api/rankings?metric=points` | ポイント順位、上位100人と自分の順位 |
| GET `/api/rankings?metric=count` | 実績数順位、上位100人と自分の順位 |
| GET `/api/player` | 自分の表示名・実績・順位 |
| PATCH `/api/player` | 自分の表示名だけを変更 |

config以外は `Authorization: Bearer <access_token>` が必要です。書き込みはJSONのみ。APIはボディ内のuser_id・ポイント・検証済みフラグなど余分なフィールドを拒否します。表示名は正規化後1〜20文字、制御文字・方向制御文字・HTML記号などを拒否し、表示時はtextContentを使います。

毎分のDB共有レート制限はIP単位240リクエスト、認証済みユーザー単位で読み取り120、書き込み30です。429はRetry-Afterを返します。Authへの直接の匿名登録にはSupabase側のAuthレート制限も適用してください。公開規模に応じてSupabaseの匿名登録対策を確認してください。CAPTCHAを必須化する場合は、トークン取得UIの追加実装が必要です。

## 6. 解除率とベータ順位

解除率は「その実績を持つ開始済みユーザー数 ÷ 開始済みユーザー数」です。過去の移行実績も解除率に含めます。母数ゼロは0%、少人数なら参考値として人数を併記します。20人以上かつ解除率5%以下に控えめなレア表示を付けます。

オンライン配点は `lib/catalog.js` でレア度に応じ10 / 20 / 40 / 80点とし、SQLカタログを `npm run catalog` で生成します。`npm run catalog:check` でゲーム定義との一致を確認します。運用後の実績変更時は、適用済みマイグレーションを編集して再適用する代わりに、`npm run catalog -- --migration=YYYYMMDDNNNN` で新しいマイグレーションを作成してください。チェック対象は最新のカタログSQLです。

ポイント順位はポイント降順→実績数降順、実績数順位は実績数降順→ポイント降順です。両方同じなら同順位で、次の順位は飛びます（1・1・3位）。同順位の表示順だけ作成日時・IDで安定させ、他人のIDはレスポンスに含めません。

旧localStorageからの移行は `legacy` で記録し、標準では順位に含めません。接続後に解除した分も現在は `client_claim` の自己申告です。完全な不正防止ではないためベータ表示にしています。`lib/verification.js` のサーバー検証器で認めた条件だけ将来 `server_verified` にできます。クライアントはこの値を送れません。

## 7. オフライン・やり直し

- ゲームのセーブキーは変更していません。PC前提の6実績はローカルの `retiredUnlocked` に解除日時を退避し、現在の実績数と同期対象には含めません。
- 別キー `nothing-online.queue.v1` に未送信実績と移行済みIDを保存し、接続回復・定期処理・手動再試行で送信します。
- `nothing-online.auth.v1` は匿名ユーザーのセッションです。秘密の管理者キーは入りません。別タブのトークン更新はWeb Locks対応時に直列化します。
- やり直しはローカル進捗と未送信キューを初期化します。オンラインの過去履歴・匿名IDは残ります。クラウドの履歴を自動でローカルへ戻して再解除しません。
- ブラウザデータを消すと匿名IDも失われます。別端末との同一人物判定は行いません。
- localStorageはOrigin単位です。旧ChatGPT Sitesや`file:`のデータをVercelのブラウザコードから直接読むことはできません。この移行は同じVercel Originに保存されている既存データが対象です。

## 8. 本番の残りの確認

設定完了後、匿名ユーザーの作成・トークン更新、本人と別ユーザーの権限、解除率と両ランキング、オフライン復帰を本物のSupabaseで確認してください。ローカルのDB・HTTP・ブラウザテストは成功していますが、本番管理画面の設定や実サービスの疎通を代替しません。

レート制限テーブルの古い行は、運用時に管理者の定期処理で `delete from public.api_rate_limits where window_start < now() - interval '2 days';` を実行して整理できます。ユーザーの実績表は削除しません。
