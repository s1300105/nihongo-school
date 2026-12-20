# iOS アプリ（Capacitor の殻）

iOS 版は、本番の Web アプリ（https://nihongoschool.vercel.app）を開く Capacitor の殻です。画面・3D・教材は Web と同じ物を使います。決めた理由と段階は [docs/システム構成.md](../../docs/システム構成.md) の 9 節と [docs/計画.md](../../docs/計画.md) の app-14〜18。

## 中身

| 場所 | 中身 |
|---|---|
| `capacitor.config.ts` | 開く URL（`/home`）、電波がないときの画面、色。**`appId` は仮**（Apple Developer で決める Bundle ID に合わせる） |
| `www/` | 電波がないときの画面（`offline.html`）だけ。画面の中身は本番から読む |
| `ios/App/` | Xcode のプロジェクト（`cap add ios` で作り、アイコンと `Info.plist` のマイク・音声認識の説明を足した） |

## 作り方（Mac が要る）

Capacitor 9 は Node 24 以上が要ります。

```bash
pnpm install
cd apps/ios
pnpm sync        # capacitor.config.ts と www/ を ios/ に写す
pnpm open        # Xcode で開く → 署名のチームを選び、iPhone で動かす / Archive して TestFlight に上げる
```

## まだのこと（計画の app-16）

- **Google のログイン**：Google は、アプリの中の Web 表示（WKWebView）でのログインを断る。Safari の画面（ASWebAuthenticationSession）でログインして、アプリに戻す仕組みが要る。
- **メールのリンク**：リンクは Safari で開くが、ログインの画面の「On your phone? Enter this there」の仕組み（`/api/auth/link/status` を待つ）で、アプリの側もログインできる。Universal Links でアプリを直接開くのは、Apple Developer の Team ID が決まってから。
- **声の聞き取り**：WKWebView では `webkitSpeechRecognition` が動かないことがある。iPhone で確かめ、動かなければ iOS の音声認識の部品に差し替える。
- **通知・振動**、TestFlight での配布。
