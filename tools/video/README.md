# Marketing videos

Short vertical videos (1080 × 1920, for TikTok and YouTube Shorts) made from the app's own characters.
An episode is a small JSON file; `make.mjs` turns it into an MP4. Nothing here is part of the app.

```bash
cd tools/video && npm install
```

```bash
node make.mjs kyuuri
```

The video lands at `.tmp/video/<id>.mp4` (not committed). A 20-second episode takes about five minutes.

| File | What it is |
|---|---|
| `episodes/<id>.json` | The script: scenes in order |
| `page.html` | The stage: background, cards, speech bubbles and the characters (Rive) |
| `make.mjs` | Fetches the speech, times the scenes, captures every frame and joins frames and sound with ffmpeg |

Needs Node, ffmpeg, curl, Playwright with Chromium, and the app's dependencies installed (`pnpm install` at the
root: the Rive runtime is the one the app pins). Speech comes from Azure AI Speech: set `AZURE_SPEECH_KEY` and
`AZURE_SPEECH_REGION`, as in `.env.example` (a cloud session's proxy supplies the key). What was said once is
kept in `.tmp/video/speech`, so making an episode again does not fetch it again.

## An episode

Each scene lasts as long as what is said in it, plus `hold` seconds.

| Key | Meaning |
|---|---|
| `title`, `sub` | Large words at the top |
| `card` | The word card: `emoji`, `ja`, `romaji`, `en` |
| `cast` | Who is on and what they do: `{ "kappa": "joy", "tanuki": "idle" }`. The moves are those in `apps/web/src/lib/mascot.ts`; a move plays once, then the character stands. A character stays on from its first scene |
| `bubble` | A speech bubble over `who`: `ja`, `romaji`, `en` |
| `say` | What is spoken, in order: `voice` (`narrator`, `kappa`, `tanuki`: set in `make.mjs`), `text`, and `rate` to slow it down |
| `sfx` | A sound from `apps/web/public/sounds` at the start of the scene: `tap`, `right`, `done` |

On-screen words are in English with the Japanese being taught; write `text` with kanji where the voice
would otherwise read it wrongly.

`node make.mjs <id> --riv ../../content/animations/kappa.riv` uses the file with all twelve yokai.

## Before publishing a video

- The characters are not final for public use until the `.riv` is exported on a Rive plan without the
  watermark (`docs/河童アニメーション_受け渡し.md`). Check each video for it.
- There is no music. Add only music you have the right to use.
- The characters have no talking move yet, so they do not move their mouths with the speech.
