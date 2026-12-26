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

- 起動すると、和紙の真ん中に大きな 2D の河童の顔（`LaunchScreen.storyboard`）が出て、そのあと町の地図が出る。前の絵が残って見えるときは、アプリを消して iPhone を再起動してから入れ直す（iOS が起動画面を覚えているため）。電波を切って起動すると「Kappa can't reach the town」が出る。
- **ログイン**：Google（Safari のシートが開き、終わるとアプリに戻る）、メールのリンク（Mail で開くと Safari になるので、ログイン画面に出る数字を Safari 側に打つか、Safari 側でログインが済むのを待つと、アプリもログインする）。
- **声**：レッスンの「Say」と電話・出会いで、最初にマイクと音声認識の許可を聞かれ、日本語が聞き取られる（アプリの中では iOS の音声認識を使う）。
- **音と動画**：録音・効果音が鳴る、キャラクターの動画が透明に重なる、町の移動の動画が流れる。
- 下のタブやボタンが、iPhone の下の線（ホームバー）に重ならない。

## App Store の審査に向けて（守っていること）

殻は `appendUserAgent` で User-Agent に `NihongoSchoolApp/1` を足す。Web の側は `lib/native-ua.ts`・`lib/server/native.ts` でそれを見て、アプリの中だけ次のようにする。

| 審査の決まり | アプリの中でしていること |
|---|---|
| 4.2 最低限の機能（Web を包んだだけは不可） | iOS の音声認識で日本語を話して答える、毎日の練習のお知らせ（端末の通知。`/account` の「Daily reminder」）、正解・不正解の振動、電波がないときの画面 |
| 3.1.1 アプリ内課金 | Paddle の支払い・プランの一覧・「Choose a plan」・Paddle への案内を出さない。アプリ内課金を入れるまで、アプリは無料で全部使える（今もプランで機能を閉じていない） |
| 4.8 Apple でのログイン | Apple でのログインを設定する（`NEXT_PUBLIC_APPLE_SIGN_IN=1`）までは、アプリでは Google のログインも出さず、メールのリンクだけにする |
| 5.1.1(v) アカウントの削除 | `/account` の「Delete my account」でその場で消える |
| 2.1 完成度（審査の人が試せる） | 開発用の切り替え（`DEV_SWITCH`）をアプリでは出さない（`/login` が `/dev` に飛ばない）。審査の人はメールのリンクで自分のアカウントを作れる |
| 5.1.1 権限の説明 | `Info.plist` にマイク・音声認識の説明（英語）。通知は「Daily reminder」を押したときだけ聞く |
| iPad | iPhone だけ（`TARGETED_DEVICE_FAMILY = 1`）。iPad では iPhone の大きさで動く |

審査に出すときに足すこと（お金・申請が要る）：
- App Store の名前は「Kappily」、サブタイトルは「Learn Japanese」（2026-12-26 にユーザーが決めた）。Bundle ID もこのとき決める（今の `app.nihongoschool.ios` は仮。一度出すと変えられない）。
- App Store Connect の「App のプライバシー」：集めるのはメールアドレス・利用者 ID・学びの記録（アプリの機能のため。追跡なし）。声は端末の音声認識に渡すだけで、こちらには送らない。
- 審査メモ：「メールアドレスを入れると届くリンクでログインする。リンクを別の端末で開いたら、ログイン画面に出る数字を打つ」。急ぐときは、審査用のアカウントでログインできるリンクを出す方法を決める。
- プライバシーポリシーの URL（`/legal`）とサポートの URL。

## まだのこと

- アプリ内課金（ローンチ前に入れる。RevenueCat の webhook と `subscriptions` に `provider` を足す下書きは、nihongo-app が保管している）。
- Apple Developer Program の登録、TestFlight、審査（お金と申請が要るので、あと）。そのとき Universal Links（メールのリンクから直接アプリを開く）と Apple でのログインも設定する。
- サーバーから送る通知（APNs）。今は端末の中だけのお知らせ。
