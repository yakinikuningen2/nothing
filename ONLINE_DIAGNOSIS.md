# オンライン機能の公開確認と修正

2026年12月10日、公開サイトhttps://nothing-black-gamma.vercel.appを認証せず、GETによる読み取りだけで調査しました。匿名ユーザーの作成・実績送信・表示名変更は本番では行っていません。

## 調査結果

| 確認事項 | 調査開始時点の結果 | 今回の対応 |
| --- | --- | --- |
| ランキング | ポイント順位・実績数順位、上位と自分の順位が実装済み | 結果画面から「ランキング」で直接開けるように変更 |
| 実績比較 | 全体の解除率はあったが自分との比較表示がなかった | 解除率・人数にこのブラウザの解除済み／未解除を併記 |
| プロフィール | 「自分の記録」として実装済み。任意の表示名変更が可能 | タブと画面見出しを「プロフィール」に統一し、結果から直接遷移 |
| 入口 | 下部の地球アイコンだけ。アイコンの意味が分かりにくい | 実績一覧に「オンライン記録」、結果に「ランキング・実績比較・プロフィール」を追加 |
| /api/config | HTTP 200、enabled=true、今回のプロジェクトURL・公開キーと一致 | 読み取り専用の再確認コマンドを追加 |
| 環境変数 | コードと設定例の変数名が一致。公開設定は正常に受理 | 変更不要。秘密値は読み取り・出力していない |
| 最新コード | HTML・core.js・online.js・online-ui.js・app.js・style.css・config.jsが変更前のローカル実装とバイト単位で一致 | 修正版のapp/online-ui/styleの参照をv=online-2へ更新 |
| 画面サイズ変更 | 新しいテストで、縮小直後の1フレームだけ古い高さが残る問題を検出 | CSSの上限を現在の100dvhでも制約 |

公開が古いコードだった、SQLが原因だった、環境変数名が違っていたという証拠は見つかりませんでした。確認できた問題は入口・名称の分かりにくさと、自分の解除状態を比較表示していなかった点です。個々のユーザーのブラウザ内キャッシュやログイン済みセッションは調べていません。

## 公開APIの確認内容

- GET /api/config：200。返却キーはenabled・url・publishableKeyのみ。enabled=true、url=https://pqjskvflelcmbphgmgnx.supabase.co、publishableKeyは所有者から指定された値と一致。
- Supabase GET /auth/v1/settings：200、external.anonymous_users=true。公開キーを使った読み取りで匿名ログインの有効化を確認。実際のユーザー作成・ログインは実行していません。
- GET /api/player（認証なし）：401 authentication_required。未ログイン時の正常な拒否です。
- 同じGETに正しい公開Originを指定：401 authentication_required。APP_ORIGINの検証を通過。
- 異なるOriginを指定：403 origin_denied。別Originのリクエストを拒否。
- handlerは認証拒否の前に共有DBのconsume_api_limitを呼ぶため、401まで進んだことはそのサーバー用RPCの疎通が成功したことも示します。ただし、匿名認証後の全機能を本番で検証したことにはなりません。

参照名はSUPABASE_URL、SUPABASE_PUBLISHABLE_KEY、SUPABASE_SECRET_KEY、APP_ORIGIN、RATE_LIMIT_SALT、RANK_INCLUDE_LEGACYです。最初の5つは有効設定の必須条件、最後は任意の集計方針です。今回、秘密鍵やソルトの値を取得する操作は行っていません。

## 修正後の使い方

1. 暗闇を一度クリック・タップしてプレイを開始します。
2. 下部の実績アイコン →「オンライン記録」、または結果アイコン →「ランキング・実績比較・プロフィール」を開きます。従来の地球アイコンも残ります。
3. オンライン内のタブでも、実績比較・ポイント順位・実績数順位・プロフィールを切り替えられます。選択中のタブは控えめに強調します。
4. プロフィールでは自分のオンライン履歴・順位・表示名を確認／変更できます。

実績比較は全プレイヤーの解除率と、このブラウザのローカル進捗の比較です。特定の他人の非公開履歴を取得する機能ではありません。名前は未解除でも公開し、隠し条件や個別の累計・目標値は追加表示しません。やり直し後のローカル進捗と過去のクラウド履歴は別のままです。

初回のプレイ操作前は案内だけを表示し、オンライン画面を見ただけでは匿名ユーザーや集計対象を作りません。過去に移行した実績はプロフィールに残りますが、標準ではベータランキングから除外されます。

## 本番へ反映する手順

今回のフロントエンド修正はまだ公開していません。接続先Gitリポジトリyakinikuningen2/nothingへ変更を反映し、そのコミットから既存VercelのProductionをデプロイしてください。元のコミットのRedeployだけでは今回のソース変更は入りません。SQLや環境変数の変更は今回ありません。

反映後はページを再読み込みし、上の文字付きボタンがあることを確認します。ブラウザの保存データを消す必要はありません。ローカルのリポジトリで次も実行できます。

~~~sh
npm run online:check
~~~

このコマンドは公開HTML・参照JS/CSSをローカルと比較し、/api/config・認証なし/api/player・Supabaseの公開Auth設定の応答を検査します。環境変数の秘密値は読み込まず、認証セッションの作成や実績送信も行いません。CIの自動テストには組み込んでいません。

全matchesLocal=true、/api/configのok=true、/api/playerのstatus=401かつok=true、/auth/v1/settingsのanonymousEnabled=trueなら、ローカル修正版と公開先の読み取り確認は成功です。今回の修正後・デプロイ前の実行では、/api/configと/api/playerはok=true、変更したHTML・app.js・online-ui.js・style.cssだけがmatchesLocal=falseでした。未公開の修正がある状態を正しく検出しています。終了コード1はその差分検出によるもので、API設定不良ではありません。

## 変更ファイルと検証

- dist/app.js：一覧・結果からの文字付き導線。
- dist/online-ui.js：直接遷移、見出し・選択状態、自分の解除状況比較、未解除名の公開。
- dist/index.html：タブの名称とキャッシュ識別子。
- dist/style.css：比較・選択表示と画面縮小時の高さ制限。
- scripts/diagnose-online.cjs、package.json：公開先の読み取り診断。
- tests/e2e/online-navigation.spec.cjs、tests/e2e/online.spec.cjs：PC・タッチの導線、ランキング・比較・プロフィール、名前変更、障害・再試行、回転、保存とゲーム操作除外。
- tsconfig.json：新しい診断境界のJSDoc型チェック。
- tests/unit/deployment.test.mjs：診断の設定不一致・不明なフィールド・秘密値非出力。
- README.md、ONLINE_SETUP.md、QUALITY.md、QA.md、ONLINE_DIAGNOSIS.md：確認結果・導線・反映手順。

最新のテスト件数と実行結果はQA.mdに記載します。ブラウザ操作テストはローカルAPIのモックで、PC Chromium・Android相当Chromium・iPhone相当WebKit・インストール済みEdgeを対象にします。実機スマホ、既存ユーザーのセッションでの本番書き込み、リモートCI、今回修正版の本番反映後の確認は未実施です。
