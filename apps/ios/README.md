# iOS アプリ（Capacitor の殻）

iOS 版は、本番の Web アプリ（https://nihongoschool.vercel.app）を開く Capacitor の殻です。画面・3D・教材は Web と同じ物を使います。決めた理由と段階は [docs/システム構成.md](../../docs/システム構成.md) の 9 節と [docs/計画.md](../../docs/計画.md) の app-14〜18。

## 中身

| 場所 | 中身 |
|---|---|
| `capacitor.config.ts` | 開く URL（`/home`）、電波がないときの画面、色。**`appId` は仮**（Apple Developer で決める Bundle ID に合わせる） |
| `www/` | 電波がないときの画面（`offline.html`）だけ。画面の中身は本番から読む |
| `ios/App/` | Xcode のプロジェクト（`cap add ios` で作り、アイコンと `Info.plist` のマイク・音声認識の説明を足した） |

## 自分の iPhone で動かす（無料の Apple ID でよい）

お金のかかる Apple Developer Program に入らなくても、自分の iPhone には入れられます（7 日ごとに入れ直しが要る）。

1. Mac に Xcode と Node 24 以上、pnpm を入れる。
2. リポジトリで次を実行する。

   ```bash
   pnpm install
   cd apps/ios
   pnpm sync        # capacitor.config.ts・www/・プラグインを ios/ に写す
   pnpm open        # Xcode で開く
   ```
3. Xcode の左で `App` を選び、Signing & Capabilities で：
   - Team に自分の Apple ID（Personal Team）を選ぶ（なければ Add an Account）。
   - Bundle Identifier を、ほかと重ならない名前に変える（例：`com.<自分の名前>.nihongo`）。**この変更はコミットしない。**
4. iPhone をケーブルでつなぎ、iPhone の「設定 → プライバシーとセキュリティ → デベロッパモード」をオンにする。
5. Xcode の上で iPhone を選び、▶（Run）。初回は iPhone の「設定 → 一般 → VPN とデバイス管理」で自分の Apple ID を信頼する。

### 一度だけの設定（Supabase、無料）

Google のログインをアプリに戻すため、Supabase の Authentication → URL Configuration → Redirect URLs に `nihongoschool://auth/callback**` を足す。

### iPhone で確かめること

- 起動すると、紙の色の画面と河童のあと、町の地図が出る。電波を切って起動すると「Kappa can't reach the town」が出る。
- **ログイン**：Google（Safari のシートが開き、終わるとアプリに戻る）、メールのリンク（Mail で開くと Safari になるので、ログイン画面に出る数字を Safari 側に打つか、Safari 側でログインが済むのを待つと、アプリもログインする）。
- **声**：レッスンの「Say」と電話・出会いで、最初にマイクと音声認識の許可を聞かれ、日本語が聞き取られる（アプリの中では iOS の音声認識を使う）。
- **音と動画**：録音・効果音が鳴る、キャラクターの動画が透明に重なる、町の移動の動画が流れる。
- 下のタブやボタンが、iPhone の下の線（ホームバー）に重ならない。

## まだのこと

- アプリ内課金（ローンチ前に入れる。RevenueCat の webhook と `subscriptions` に `provider` を足す下書きは、nihongo-app が保管している）。
- Apple Developer Program の登録、TestFlight、審査（お金と申請が要るので、あと）。そのとき Universal Links（メールのリンクから直接アプリを開く）と Apple でのログインも設定する。
- 通知・振動。
