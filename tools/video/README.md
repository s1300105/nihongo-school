# Marketing videos

Short vertical videos (1080 × 1920, for TikTok and YouTube Shorts) made from the app's own characters with
[Remotion](https://www.remotion.dev). An episode is a small JSON file; `make.mjs` turns it into an MP4.
Nothing here is part of the app, and this folder is its own npm project (not in the pnpm workspace).

```bash
cd tools/video && npm install
```

```bash
node make.mjs kyuuri
```

The video lands at `.tmp/video/<id>.mp4` (not committed). A 20-second episode takes about two and a half minutes.
`node make.mjs kyuuri --frames=0,300 --image-format=png` renders only those frames, as pictures in `.tmp/video/<id>-frames`,
to look at a layout quickly (with the current `.riv` the characters are covered by Rive's opening screen there: see below).

| File | What it is |
|---|---|
| `episodes/<id>.json` | The script: scenes in order |
| `make.mjs` | Fetches the speech, times the scenes, fills `public/` (the Rive engine and file, fonts, sounds, speech) and runs the render |
| `src/Episode.tsx` | The picture: background, camera, cards, speech bubbles, sound |
| `src/RiveCharacter.tsx` | One character from the app's Rive file, drawn for the current frame |

Needs Node, ffmpeg (ffprobe) and curl. Remotion fetches its own browser, except in a cloud session, where the one
already there is used. Speech comes from Azure AI Speech: set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`, as in
`.env.example` (a cloud session's proxy supplies the key). What was said once is kept in `public/speech`, so making
an episode again does not fetch it again.

To watch and scrub an episode in the browser, make it once (that fills `public/`), then
`npx remotion studio src/index.ts --props=../../.tmp/video/<id>.props.json`.

## Rive in Remotion

Remotion's own Rive component (`@remotion/rive`) plays plain animations only. The app's characters are moved by
a state machine and its `action` value, so `RiveCharacter` runs Rive's engine itself (the version the app pins)
and steps the state machine frame by frame. Two things follow:

- The render runs one frame at a time (`--concurrency=1`). With several at once the characters come out wrong.
- The same episode always gives the same frames.

## An episode

Each scene lasts as long as what is said in it, plus `hold` seconds.

| Key | Meaning |
|---|---|
| `title`, `sub` | Large words at the top |
| `card` | The card at the top: any of `emoji`, `ja`, `romaji`, `en` |
| `caption` | What the storyteller says, shown under the card; each word turns orange as it is spoken |
| `focus` | Where the camera goes: `head` (in on the first character's head) or `close` |
| `rain` | An emoji that falls from the sky behind the characters |
| `cast` | Who is on and what they do: `{ "kappa": "joy", "tanuki": "idle" }`. The moves are those in `apps/web/src/lib/mascot.ts`; a move plays once, then the character stands. A character stays on from its first scene |
| `bubble` | A speech bubble over `who`: `ja`, `romaji`, `en` |
| `say` | What is spoken, in order: `voice` (`en` for the English storyteller; `narrator`, `kappa`, `tanuki` in Japanese: set in `make.mjs`), `text`, and `rate` to slow it down |
| `timer` | With a title: a bar that runs down over the scene (time for the viewer to speak) |
| `sfx` | A sound from `apps/web/public/sounds` at the start of the scene: `tap`, `right`, `done` |

On-screen words are in English with the Japanese being taught; write `text` with kanji where the voice
would otherwise read it wrongly.

`node make.mjs <id> --riv ../../content/animations/kappa.riv` uses the file with all twelve yokai.

Episodes so far: `kyuuri` (a word and a phrase) and `yokai-kappa` (the first of a series that introduces each yokai
and ends on a Japanese word that comes from it). A story about a yokai is folklore: check each claim against a source
before publishing.

The camera moves in on whoever has the speech bubble, the Japanese in the bubble turns green as it is spoken,
and whoever speaks bobs a little.

## Before publishing a video

- **Rive's watermark.** The current `.riv` is exported on a plan that adds Rive's opening screen: for about the
  first two seconds each character is a black box with the Rive logo (it lasts for a number of drawn frames, so with
  `--frames` it covers the character in every picture). Do not work around it. Publish only videos
  made from a `.riv` exported without it (`docs/河童アニメーション_受け渡し.md`).
- **Remotion's licence.** Free for individuals and small teams; a company above that size needs a paid licence.
  Check the terms before the business starts.
- There is no music. Add only music you have the right to use.
- The characters have no talking move yet, so they do not move their mouths with the speech.
