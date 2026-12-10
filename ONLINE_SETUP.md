# Vercel / Supabase の設定

フロントエンドは既存のHTML・CSS・JavaScriptです。現行228実績のID、保存キー、通知、共有文を使用します。ポイントはオンライン順位のためのサーバー専用配点で、従来のゲーム内ポイント制度は復活させていません。

対象プロジェクトは、作成済みの [pqjskvflelcmbphgmgnx](https://supabase.com/dashboard/project/pqjskvflelcmbphgmgnx) です。接続先と公開キーを.env.exampleへ記入しました。アプリはVercelの環境変数から読み込み、設定完了後だけ/api/configでURLと公開キーをブラウザへ返します。秘密鍵をソースへ記載する必要はありません。SQL・環境変数設定・デプロイは所有者が実施済みです。2026年12月10日の読み取り調査で公開設定の正常応答を確認しました。今回の文字付き導線の追加はローカル修正で、別途新しいコミットのデプロイが必要です。

## 1. Supabaseで行う操作

1. 上記プロジェクトを開きます。Data APIの設定は指定どおり、Enable Data API=ON、Grant API access to new tables automatically=OFF、Enable RLS on new tables automatically=ONのままにしてください。Exposed schemasにはpublicが含まれることを確認します。[Data API設定](https://supabase.com/dashboard/project/pqjskvflelcmbphgmgnx/integrations/data_api/settings)
2. [AuthenticationのSign In / Providers](https://supabase.com/dashboard/project/pqjskvflelcmbphgmgnx/auth/providers) を開き、Anonymous Sign-Insを有効にして保存します。匿名ログインのユーザーはDBではauthenticatedロールです。メール設定やOAuthプロバイダーは不要です。[公式の匿名認証ガイド](https://supabase.com/docs/guides/auth/auth-anonymous)
3. [SQL Editor](https://supabase.com/dashboard/project/pqjskvflelcmbphgmgnx/sql/new) → New queryを開きます。Roleはpostgresを使い、リポジトリの [supabase/setup.sql](supabase/setup.sql) の全文を貼ってRunを押します。初めてゲームのテーブルを作る、この空のプロジェクトではこの1ファイルだけで完了します。テーブル・インデックス・GRANT/REVOKE・RLS・3ポリシー・7関数・現在有効な228実績をすべて含みます。SQL内にキーはありません。
4. 続けて [supabase/verify.sql](supabase/verify.sql) を別クエリで実行します。4テーブルのrls_enabled=true、anon_read/client_write=false、server_read=true、7関数のserver_execute=true/client_execute=false、enabled_achievements=228を確認してください。authenticatedのSELECTはplayers・achievements・player_achievementsでtrue、api_rate_limitsだけfalseです。ポリシーはplayers_read_self・unlocks_read_self・achievements_read_enabledの3つです。api_rate_limitsはサーバー専用のためクライアント向けポリシーを作りません。
5. [Settings → API Keys](https://supabase.com/dashboard/project/pqjskvflelcmbphgmgnx/settings/api-keys) でサーバー用Secret key（sb_secret_で始まる値）をコピーします。なければSecret keyを作成します。この値は次のVercel設定欄へだけ入力し、SQL・ソース・チャットには貼りません。Publishable keyだけではサーバー専用RPCを呼べません。[公式のキーの区別](https://supabase.com/docs/guides/getting-started/api-keys)

setup.sqlは空のプロジェクトへ1回だけ実行する初期導入用です。すでにゲームのテーブルがある場合は、書き換えずに停止するガードを入れています。既存DBでは適用済みを確認し、supabase/migrations/の未適用ファイルだけを番号順に実行します。以前の第3弾までの6ファイルが適用済みなら、今回追加の [202612100001_access.sql](supabase/migrations/202612100001_access.sql) だけを実行してください。setup.sqlと個別マイグレーションを二重実行しません。SQL Editorの手動実行はCLIのマイグレーション管理履歴を自動更新しないため、実行したファイル名を記録してください。

setup.sqlは全マイグレーションを単一トランザクションへまとめた生成物です。初期導入途中の失敗や再実行によって既存プレイヤーを削除しません。今後はマイグレーション追加後にnpm run db:setupで再生成し、npm run db:setup:checkで一致を確認します。

## 2. Vercelで行う操作

既存プロジェクトnothing-black-gammaを開き、Settings → Environment Variables → Addで下の6項目をProductionへ登録し、Saveします。変数名にはNEXT_PUBLIC_やVITE_を付けません。秘密の2項目はSensitiveとして登録できます。

| 名前 | 入力する値 | 公開範囲 |
| --- | --- | --- |
| SUPABASE_URL | https://pqjskvflelcmbphgmgnx.supabase.co | 公開可能 |
| SUPABASE_PUBLISHABLE_KEY | sb_publishable_mnSAid6ErnrxNxTRSaJuSQ_66Diiu15 | 公開可能 |
| SUPABASE_SECRET_KEY | SupabaseのAPI Keysで取得したsb_secret_で始まる値 | サーバーのみ・Sensitive |
| APP_ORIGIN | https://nothing-black-gamma.vercel.app | サーバーのOrigin検証 |
| RATE_LIMIT_SALT | 下の方法などで生成したランダムな64文字 | サーバーのみ・Sensitive |
| RANK_INCLUDE_LEGACY | false | 旧データを順位へ含めない |

RATE_LIMIT_SALTは手元のPowerShellで次を実行して生成し、その結果をVercelへ貼り付けます。生成結果をソースやチャットへ保存する必要はありません。

~~~powershell
node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('hex'))"
~~~

SupabaseのSecret keyとRATE_LIMIT_SALTは別の値を使います。新形式のSecret keyに対応しており、JWTへ変換したりユーザーのBearerトークンへ流用したりしません。旧service_roleキーにも互換性はありますが、今回の新規設定はsb_secret_を使ってください。

Production以外のPreviewを設定する場合は、別Supabaseプロジェクトと、そのPreviewの正確なAPP_ORIGINを使います。ワイルドカードや末尾のスラッシュは付けません。今回は既存のProductionのURLを維持します。[Vercel公式の環境変数設定](https://vercel.com/docs/environment-variables/managing-environment-variables)

## 3. Vercelのビルド・配信

- Root Directory：この `package.json` があるディレクトリ。
- Node.js：24.x。
- Framework Preset：Other。`vercel.json` は既存の静的フロントと `api/` のNode Functionsを設定します。
- Build Command：`npm run build`。
- Output Directory：`dist`。
- Install Command：`npm ci`。

変更したソースを接続先リポジトリへ反映したうえで、新しいProduction Deploymentを作成します。既存のデプロイに設定だけを追加した場合は、Deployments → 対象デプロイの「…」→ Redeployを実行します。環境変数を保存しただけでは既存デプロイには反映されません。公開URLは既存のURLを維持してください。[Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js)

`dist/` だけをアップロードするとAPIは動きません。`api/`、`lib/`、`package.json`、`vercel.json`、`dist/` を含むプロジェクトとしてデプロイしてください。

## 4. ローカル起動

Node.js 24で次を実行します。

```sh
npm ci
node server.cjs
```

`http://127.0.0.1:4173/` を開きます。未設定時は `/api/config` が `{"enabled":false}` を返し、従来どおりローカルで遊べます。本物の接続はVercelのProductionで確認します。秘密鍵はVercelの環境変数だけへ登録し、ローカルのソースや.envファイルへ保存しません。.env.exampleの秘密値は空欄です。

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

オンライン配点は `lib/catalog.js` でレア度に応じ10 / 20 / 40 / 80点とし、SQLカタログを `npm run catalog` で生成します。`npm run catalog:check` でゲーム定義との一致を確認します。運用後の実績変更時は、適用済みマイグレーションを編集して再適用する代わりに、`npm run catalog -- --migration=YYYYMMDDNNNN` で新しいマイグレーションを作成し、npm run db:setupも実行してください。チェック対象は最新のカタログSQLです。

ポイント順位はポイント降順→実績数降順、実績数順位は実績数降順→ポイント降順です。両方同じなら同順位で、次の順位は飛びます（1・1・3位）。同順位の表示順だけ作成日時・IDで安定させ、他人のIDはレスポンスに含めません。

旧localStorageからの移行は `legacy` で記録し、標準では順位に含めません。接続後に解除した分も現在は `client_claim` の自己申告です。完全な不正防止ではないためベータ表示にしています。`lib/verification.js` のサーバー検証器で認めた条件だけ将来 `server_verified` にできます。クライアントはこの値を送れません。

## 7. オフライン・やり直し

- ゲームのセーブキーは変更していません。PC前提の6実績はローカルの `retiredUnlocked` に解除日時を退避し、現在の実績数と同期対象には含めません。
- 別キー `nothing-online.queue.v1` に未送信実績と移行済みIDを保存し、接続回復・定期処理・手動再試行で送信します。
- `nothing-online.auth.v1` は匿名ユーザーのセッションです。秘密の管理者キーは入りません。別タブのトークン更新はWeb Locks対応時に直列化します。
- やり直しはローカル進捗と未送信キューを初期化します。オンラインの過去履歴・匿名IDは残ります。クラウドの履歴を自動でローカルへ戻して再解除しません。
- ブラウザデータを消すと匿名IDも失われます。別端末との同一人物判定は行いません。
- localStorageはOrigin単位です。旧ChatGPT Sitesや`file:`のデータをVercelのブラウザコードから直接読むことはできません。この移行は同じVercel Originに保存されている既存データが対象です。

## 8. デプロイ後の確認と切り分け

画面への入口は下部の地球アイコンに加え、実績一覧の「オンライン記録」、結果の「ランキング・実績比較・プロフィール」です。実績比較は全体の解除率とこのブラウザの解除状況を並べます。調査結果と公開先のコード確認方法は [ONLINE_DIAGNOSIS.md](ONLINE_DIAGNOSIS.md) を参照してください。

1. https://nothing-black-gamma.vercel.app/api/config を開き、enabled=true、urlが今回のSupabase URL、publishableKeyが今回の公開キーになっていることを確認します。秘密鍵やソルトは返しません。
2. ゲーム画面で一度操作し、オンライン画面を開いて同期します。オンライン画面を見るだけではプレイヤー登録しません。SupabaseのAuthentication → Usersに匿名ユーザー、Table Editor → playersに1行ができることを確認します。
3. 実績を解除し、player_achievementsへ同じuser_id・achievement_idが1行だけ登録されること、解除率・自分の記録・順位が表示されることを確認します。既存ローカル実績はlegacyとして移行し、標準では順位に含めません。従来のセーブは残ります。
4. 一時的な通信断でもローカルで遊べること、復帰後に未送信分が同期することを確認します。セーブを初期化する必要はありません。

| 症状 | 確認する箇所 |
| --- | --- |
| /api/configが404 | dist/だけの公開になっていないか。api/を含むリポジトリのルートをVercelに指定する |
| enabled=false | Productionに6項目があるか。Secret keyが公開キー欄に入っていないか。ソルトが32文字以上か。登録後にRedeployしたか |
| 匿名ログインが拒否される | Anonymous Sign-Insの有効化、URLと公開キーのプロジェクト一致、Authのレート制限 |
| configは有効だが同期が失敗する | 初期SQL・verify.sqlの結果、Secret keyの値、Data API=ON、publicが公開スキーマか、VercelのFunctionsログ。キーの実値はログへ出さない |
| origin_denied | APP_ORIGINが実際に開いているホストと一致するか。PreviewとProductionを混ぜていないか |
| rate_limited | Retry-Afterの時間を待つ。共有DBによる制限が適用されている |

設定完了後、匿名ユーザーの作成・トークン更新、本人と別ユーザーの権限、解除率と両ランキング、オフライン復帰を本物のSupabaseで確認してください。ローカルのDB・HTTP・ブラウザテストは成功していますが、本番管理画面の設定や実サービスの疎通を代替しません。

レート制限テーブルの古い行は、運用時に管理者の定期処理で `delete from public.api_rate_limits where window_start < now() - interval '2 days';` を実行して整理できます。ユーザーの実績表は削除しません。

## 9. 今回の権限とローカル検証

| DBロール | テーブル権限 | RPC実行 |
| --- | --- | --- |
| anon（未ログイン） | なし | なし |
| authenticated（匿名Authを含む） | players/player_achievementsは本人だけSELECT、achievementsは有効分だけSELECT | なし |
| service_role（VercelのSecret key） | players/player_achievements/api_rate_limitsはSELECT・INSERT・UPDATE、achievementsはSELECT | 上記7関数だけ明示GRANT |

ブラウザの書き込みは拒否し、VercelがAuthへ検証した本人IDを使ってRPCを呼びます。RLSだけでは関数呼び出しを保護できず、PUBLICの既定EXECUTEも明示REVOKEしています。自動GRANT=OFFのまま必要なものだけをSQLでGRANTします。[Supabase公式のGRANTとRLS](https://supabase.com/docs/guides/api/securing-your-api)

2026年12月10日、SQLはPGliteのPostgreSQLで実行確認しました。自動テーブル権限なしからの新規構築、RLS・GRANT・PUBLIC経由の拒否、7つのRPC、重複解除、既存データを残す初期SQLの再実行ガード、確認SQL、新形式キーのヘッダーをテストしています。実SupabaseへのSQL適用・認証・本番再デプロイは未実施です。

## 10. 今回追加・変更したファイル

- .env.example：今回の公開プロジェクト情報。秘密値は空欄。
- supabase/setup.sql：新規導入用の全文SQL。
- supabase/verify.sql：管理画面で実行する読み取り専用の確認SQL。
- supabase/migrations/202612100001_access.sql：既存DB用の権限更新。履歴・既存ポリシーは維持。
- scripts/supabase-setup.cjs、package.json：初期SQL生成とcheckへの組み込み。
- tests/unit/setup.test.mjs、tests/unit/api.test.mjs：初期導入・権限・新形式キーのテスト。
- ONLINE_SETUP.md、AGENTS.md、README.md、QUALITY.md、QA.md：設定手順・保守手順・検証結果。
