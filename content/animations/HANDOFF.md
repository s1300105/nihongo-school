# キャラクターアニメーション：アプリへの組み込みガイド（システム開発チャット向け）

この文書は、河童と妖怪の仲間 12 体（提灯おばけ・天狗・狸・狐・鬼・猫又・唐傘おばけ・座敷わらし・獏・鎌鼬・雪ん子・人魚）のキャラクターアニメーション（Rive）を、アプリ `s1300105/nihongo-school` の `apps/web`（Next.js）に組み込む人のためのものです。
アニメーションは別のチャット（アニメーション担当）が作っています。アニメーションの中身を変えたいときは、`.riv` を直接いじらずに、アニメーション担当に頼んでください。

## 1. 受け渡すもの

| もの | 場所 | 中身 |
|---|---|---|
| `kappa.riv` | `kappa/build/kappa.riv`（書き出したあと） | アニメーション本体。13 体ぶんすべてがこの 1 ファイルに入っています。アプリに入れるのはこれだけです |
| `HANDOFF.md` | `kappa/HANDOFF.md` | この文書 |
| プレビュー GIF | `kappa/preview/*.gif` | 動きの見本（アプリには入れない）。妖怪 12 体の喜怒哀楽は `yokai_emotions.gif` と `yokai_emotions_2.gif`、10 種類の動きは `<名前>_moves.gif` |

`kappa.riv` は、アニメーション担当が `rive . --publish` で書き出します。

**書き出し済み（2026-12-12、座敷わらし・獏・鎌鼬・雪ん子・人魚を追加）:** `kappa/build/kappa.riv`、984,130 バイト。エラー 0 件。

> **透かしについて:** 今の Rive のプランでは、`.riv` に Rive のスプラッシュ画面（透かし）が入ります。今回の書き出しにも入っています。
> Rive の説明から考えると、アニメーションの再生を始めたときに Rive のスプラッシュが出ると思われます。実際の見え方は、アプリで表示したときに確かめてください。
> 透かしを消すには、Rive のプランを変えてから書き出し直します。ファイル名と中の名前は同じままなので、アプリのコードは変えなくて大丈夫です。

> **動作確認について:** アニメーション担当の道具（Rive CLI）では、書き出した `.riv` そのものは再生できません。
> 中身はすべて元のプロジェクトで確かめてあります（ループの継ぎ目、動きの切り替え）。`.riv` ファイルについては、正しい形式であることと、決まりの名前が入っていることだけを確かめました。
> アプリで初めて表示したとき、`action` を変えても動きが変わらないなど、おかしな点があれば、アニメーション担当に知らせてください。

## 2. 決まりごと（変わらない名前）

アプリのコードが頼るのは、次の名前だけです。アニメーション担当は、これらを**変えず、消さず、増やすだけ**にします。

| キャラクター | アートボード | ステートマシン | ビューモデル | プロパティ |
|---|---|---|---|---|
| 河童 | `KappaFront` | `KappaFront Machine` | `Kappa` | `action`（列挙型 `KappaAction`） |
| 提灯おばけ | `Chochin` | `Chochin Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 天狗 | `Tengu` | `Tengu Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 狸 | `Tanuki` | `Tanuki Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 狐 | `Kitsune` | `Kitsune Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 鬼 | `Oni` | `Oni Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 猫又 | `Nekomata` | `Nekomata Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 唐傘おばけ | `Karakasa` | `Karakasa Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 座敷わらし | `Zashiki` | `Zashiki Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 獏 | `Baku` | `Baku Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 鎌鼬 | `Kamaitachi` | `Kamaitachi Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 雪ん子 | `Yukinko` | `Yukinko Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |
| 人魚 | `Ningyo` | `Ningyo Machine` | `Yokai` | `action`（列挙型 `YokaiAction`） |

- 13 体とも 480 × 390 で、足元の地面は (240, 352) です。同じ大きさの枠に入れれば、並べたときに地面と大きさがそろいます。
- 提灯おばけは浮いているおばけなので、足はありません。元の絵にあった後ろの濃い紫の丸は消してあり、背景は透明です。
- 人魚は海の中の岩に座っていて、岩と水面（幅 約 330）もキャラクターの一部です。水面が地面の高さ (240, 352) にあります。雪ん子は雪の小山の上に立っていて、小山もキャラクターの一部です。
- 雪ん子のまわりには、どの動きのときも雪が降っています。獏の `idle` は、元の絵のとおり目を閉じたうとうと顔です（ときどき目を開けます）。
- ファイルには、河童の横向き（アートボード `Kappa` / ステートマシン `Kappa Machine`）や見本用のボード（`YokaiEmotions`、`MovesFront` など）も入っています。アプリで使うのは上の表のアートボードだけです。

どのキャラクターの絵の中にも文字はありません。「生徒の画面の文言は英語」という決まりには影響しません。

## 3. `action` の値

`action` に、次の英字の文字列を入れると動きが変わります。

```ts
/** 河童（KappaFront）が使える値 */
export type KappaAction =
  | 'idle' | 'walk'
  | 'joy' | 'anger' | 'sad' | 'fun'
  | 'spinpose' | 'twirl' | 'bow' | 'mie'
  | 'wave' | 'nod' | 'shake' | 'think' | 'surprise' | 'sleep';

/** 妖怪 12 体（Chochin / Tengu / Tanuki / Kitsune / Oni / Nekomata / Karakasa / Zashiki / Baku / Kamaitachi / Yukinko / Ningyo）が使える値。河童と同じ英字で、`walk` だけがありません */
export type YokaiAction = Exclude<KappaAction, 'walk'>;
```

| 値 | 河童 | 妖怪 12 体 | 1 ループの長さ |
|---|---|---|---|
| `idle` | 立ち姿（呼吸と瞬きだけ） | ふだんの姿（呼吸・瞬き・しっぽや羽の小さな揺れ） | — |
| `walk` | 正面では立ち姿（横向きでは歩く） | なし | — |
| `joy` | 喜：2 回ジャンプしてバンザイ | 喜：2 回跳ねて大喜び | 1.6 秒 |
| `anger` | 怒：足踏みして拳を上げる | 怒：震えて足踏み、赤くなって 💢 と湯気 | 1.6 秒 |
| `sad` | 哀：肩を落として涙 | 哀：しょんぼり沈んで、ほんのり青みがかり、涙 | 4 秒 |
| `fun` | 楽：リズムに乗って鼻歌 | 楽：リズムに乗って揺れる（狸は腹つづみ） | 2 秒 |
| `spinpose` | その場で 1 回転して、片手を高く広げる決めポーズ | 1 回転して決めポーズ（天狗はうちわ、狐は巻物を掲げる） | 2.5 秒 |
| `twirl` | 両手を広げて 2 回くるくる回る | 2 回くるくる回る（天狗は少し宙に浮く） | 2 秒 |
| `bow` | 1 回転して、舞台のようにおじぎ | 1 回転して、ていねいにおじぎ | 2.83 秒 |
| `mie` | 1 回転して、歌舞伎の見得 | 1 回転して、隈取りのにらみで見得 | 2.83 秒 |
| `wave` | 手をふる | 手（天狗はうちわ、提灯と唐傘おばけは舌）をふる | 2 秒 |
| `nod` | 2 回うなずく | 2 回うなずく | 1.5 秒 |
| `shake` | 「いやいや」と首をふる | 「いやいや」と首をふる | 1.2 秒 |
| `think` | 手をほっぺに当てて考える | 首をかしげて考える（狐は巻物を読む） | 3 秒 |
| `surprise` | 飛び上がってびっくり | 飛び上がってびっくり | 2 秒 |
| `sleep` | 立ったまま居眠り | 立ったまま居眠り（鼻ちょうちん） | 4 秒 |

キャラクターごとの細かい動き（喜怒哀楽と 10 種類の動き）は、`kappa/README.md` の「妖怪の仲間たち」の表にあります。

- どの動きも、止めるまで繰り返します（ループ）。
- 値を変えると、次の動きに自然に切り替わります（河童は 0.25 秒、妖怪 12 体は 0.3 秒）。
- 「1 回だけ喜んで戻る」ようにしたいときは、上の長さが過ぎたらアプリ側で `idle` に戻してください。
- 妖怪 12 体には `walk` がありません。妖怪には `YokaiAction` の値だけを入れてください。

```ts
/** 1 ループの長さ。13 体とも同じです */
export const KAPPA_LOOP_MS: Partial<Record<KappaAction, number>> = {
  joy: 1600, anger: 1600, sad: 4000, fun: 2000,
  spinpose: 2500, twirl: 2000, bow: 2833, mie: 2833,
  wave: 2000, nod: 1500, shake: 1200, think: 3000, surprise: 2000, sleep: 4000,
};
```

## 4. 組み込み方（Next.js / React）

Rive の公式 React ランタイムを使います。

```bash
pnpm --filter web add @rive-app/react-webgl2
```

`kappa.riv` を `apps/web/public/animations/kappa.riv` に置く場合の例です。
13 体とも、プロパティ名が同じ `action` なので、1 つのコンポーネントでアートボード名とステートマシン名を切り替えるだけで使えます。
これは Rive の公式ドキュメントの書き方に合わせた例で、**このアプリの中ではまだ動かして確かめていません**。

```tsx
'use client';

import { useEffect } from 'react';
import { useRive, useViewModelInstanceEnum } from '@rive-app/react-webgl2';
import type { KappaAction, YokaiAction } from './character-actions';

const CHARACTERS = {
  kappa:      { artboard: 'KappaFront', stateMachine: 'KappaFront Machine' },
  chochin:    { artboard: 'Chochin',    stateMachine: 'Chochin Machine' },
  tengu:      { artboard: 'Tengu',      stateMachine: 'Tengu Machine' },
  tanuki:     { artboard: 'Tanuki',     stateMachine: 'Tanuki Machine' },
  kitsune:    { artboard: 'Kitsune',    stateMachine: 'Kitsune Machine' },
  oni:        { artboard: 'Oni',        stateMachine: 'Oni Machine' },
  nekomata:   { artboard: 'Nekomata',   stateMachine: 'Nekomata Machine' },
  karakasa:   { artboard: 'Karakasa',   stateMachine: 'Karakasa Machine' },
  zashiki:    { artboard: 'Zashiki',    stateMachine: 'Zashiki Machine' },
  baku:       { artboard: 'Baku',       stateMachine: 'Baku Machine' },
  kamaitachi: { artboard: 'Kamaitachi', stateMachine: 'Kamaitachi Machine' },
  yukinko:    { artboard: 'Yukinko',    stateMachine: 'Yukinko Machine' },
  ningyo:     { artboard: 'Ningyo',     stateMachine: 'Ningyo Machine' },
} as const;

type CharacterProps =
  | { character: 'kappa'; action?: KappaAction; className?: string }
  | {
      character:
        | 'chochin' | 'tengu' | 'tanuki' | 'kitsune' | 'oni' | 'nekomata' | 'karakasa'
        | 'zashiki' | 'baku' | 'kamaitachi' | 'yukinko' | 'ningyo';
      action?: YokaiAction;
      className?: string;
    };

/** One mascot character. Purely decorative, so it is hidden from screen readers. */
export function Character({ character, action = 'idle', className }: CharacterProps) {
  const { artboard, stateMachine } = CHARACTERS[character];
  const { rive, RiveComponent } = useRive({
    src: '/animations/kappa.riv',
    artboard,
    stateMachine,
    autoplay: true,
    autoBind: true, // binds the artboard's default view model instance (Kappa or Yokai)
  });

  const { setValue } = useViewModelInstanceEnum('action', rive?.viewModelInstance);

  useEffect(() => {
    setValue(action);
  }, [action, setValue]);

  return (
    <div className={className} style={{ aspectRatio: '480 / 390' }} aria-hidden="true">
      <RiveComponent />
    </div>
  );
}
```

注意点:

- **描画はブラウザだけ:** canvas と WebAssembly で描くので、クライアントコンポーネント（`'use client'`）にします。サーバー側の描画で問題が出るときは、`next/dynamic` の `ssr: false` で読み込んでください。
- **キャラクターを変えるとき:** `useRive` はアートボードを最初に読み込んだものに固定します。`character` を途中で変える場合は、`<Character key={character} … />` のように `key` を付けて作り直してください。
- **ファイルの大きさ:** `.riv` は約 984 KB です（13 体ぶん）。これとは別に、Rive のランタイム（WebAssembly）がブラウザで読み込まれます。同じページに何体出しても、ファイルは 1 回読めば済みます。
- **入れる文字列:** `useViewModelInstanceEnum` が返す `values` に、使える値の一覧が入っています。期待どおりに動かないときは、まずこれを確かめてください。
- **最初の 0.3 秒:** 表示した直後は `idle` から始まり、`action` を入れると 0.3 秒かけてその動きになります。
- **動きを減らす設定:** 端末で「視差効果を減らす」などがオンのとき（`prefers-reduced-motion`）は、`autoplay: false` にするか表示しないなど、アプリ側で決めてください。

## 5. どこで使うか（提案。決めるのはシステム開発側）

13 体とも同じ `action` の値が使えるので、どの場面にどのキャラクターを出してもかまいません。

| 画面 | 場面 | 例 |
|---|---|---|
| `/home` | あいさつ | `wave` のあと `idle` |
| `/practice/[id]` | AI の返事を待っている間 | `think` |
| 〃 | うまく言えた・正解 | `joy`、大きな節目なら `spinpose` |
| 〃 | 間違えた | `sad` か `shake`（責める感じにならないよう短く） |
| `/review` | 復習を終えた | `bow` |
| `/progress` | 週の目標を達成した | `mie` か `twirl`、みんなの `fun` を並べてお祝い |
| どこでも | しばらく操作がない | `sleep` |

妖怪 12 体は、たとえば課題セットごとの案内役、会話練習の相手役、達成バッジの絵として使えます。

## 6. 新しい動きがほしいとき

アニメーション担当に、次のことを伝えてください。

- どのキャラクターか
- どの画面のどの場面で使うか
- 繰り返すのか、1 回だけか
- 長さの希望

新しい値は `KappaAction` や `YokaiAction` に**追加**されるので、今使っている値はそのまま動き続けます。

## 7. 3D の河童（Home の箱庭用・試作）

システム開発チャットからの依頼「3D の河童：アニメーション担当への依頼」の 1 回目（`idle` と `walk` だけ）です。
世界に置いて、大きさと歩き方を確かめてください。問題なければ、残りの動き（`wave` / `joy` / `think` / `sad`）と、ほかの 4 体を同じ決まりで作ります。

### 受け渡すもの

| もの | 場所 | 中身 |
|---|---|---|
| `kappa.glb` | `kappa/3d/kappa.glb` | glTF バイナリ（326 KB）。メッシュ・骨・動きが 1 つに入っている。アプリでは `apps/web/public/world/kappa.glb` に置く |
| `kappa-preview.png` | `kappa/3d/kappa-preview.png` | 斜め前から見た静止画（1024 × 1024、背景は透明で足元に影） |
| `kappa.blend` | `kappa/3d/kappa.blend` | Blender で開いて手直しするための元ファイル（アプリには入れない） |
| `build_kappa.py` | `kappa/3d/build_kappa.py` | 上の 3 つを作るスクリプト（Blender 4.5 LTS で実行。アニメーション担当が使う） |

### 決まりごと（書き出したファイルで確かめた値）

| 項目 | 値 |
|---|---|
| 単位・高さ | メートル。皿のふちのてっぺんまでで **1.0** |
| 原点 | 両足の中心、地面の高さ 0（足の裏が y = 0） |
| 向き | 正面は **+Z**、上は **+Y**（glTF の決まりどおり）。くちばしの先は z = +0.45、甲羅の後ろは z = −0.54、横幅は x = −0.53〜+0.53 |
| 三角形 | 9,590（上限 1 万） |
| テクスチャ | なし（色はマテリアルの色だけ。影の焼き込みもなし） |
| 圧縮 | なし（Draco などは使っていない） |
| マテリアル | Principled BSDF のベースカラーと粗さだけ。19 個（`Skin`, `Hair`, `Shell`, `Beak` など。部品ごとの色） |
| メッシュと骨 | メッシュは 1 つ。骨は 10 本（`root`, `body`, `head`, `eye.L`, `eye.R`, `jaw`, `arm.L`, `arm.R`, `foot.L`, `foot.R`）。部品はそれぞれ 1 本の骨に 100% で付いている |
| 変形 | 位置・回転・拡大はすべて適用済み（ノードの変形は単位行列） |

見た目: 2D をそのまま立体にせず、丸くやわらかいミニチュアのおもちゃのような形に作り直しました。
大きな頭に、2 段に重なった丸い葉の冠（額の上と横に垂れる）、皿（水入り）、黄色いくちばし、ほっぺ、白いお腹、背中に六角の模様の甲羅です。

### 動き（glTF のアニメーション）

| 名前 | 長さ | ループ | 中身 |
|---|---|---|---|
| `idle` | 4.0 秒 | する | 立ち姿。2 回の呼吸、首を少しかしげる、手が少し揺れる、瞬き（約 2 秒と 3.3 秒） |
| `walk` | 1.0 秒 | する | その場で足踏み（前には進まない）。左右 1 歩ずつ、体が左右に揺れて弾み、手を前後にふる |

**`walk` の進む速さ: 1 ループ 1.0 秒で 0.48 メートル（秒速 0.48 m）。**
地面に着いている足は、一定の速さ（0.48 m/秒）で後ろへ動きます。アプリが河童をこの速さで正面（+Z）方向へ動かすと、足が地面に止まって見えます。
歩く速さを変えたいときは、アニメーションの再生速度（three.js の `action.timeScale`）と進む速さを同じ割合で変えてください（例：`timeScale = 1.25` なら秒速 0.6 m）。

- どちらも最初と最後のコマが同じなので、そのまま繰り返せます。
- 名前は Rive と同じく、**変えず、消さず、増やすだけ**にします。次の回に `wave` / `joy` / `think` / `sad` を足します。

### three.js での使い方（例。アプリの中ではまだ動かして確かめていません）

```tsx
import { useEffect, useRef } from 'react';
import { useGLTF, useAnimations } from '@react-three/drei';
import type { Group } from 'three';

export function Kappa3D({ walking }: { walking: boolean }) {
  const group = useRef<Group>(null);
  const { scene, animations } = useGLTF('/world/kappa.glb');
  const { actions } = useAnimations(animations, group);

  useEffect(() => {
    const next = actions[walking ? 'walk' : 'idle'];
    next?.reset().fadeIn(0.2).play();
    return () => { next?.fadeOut(0.2); };
  }, [walking, actions]);

  useEffect(() => {
    scene.traverse((o) => { o.castShadow = true; }); // 光と影はアプリ側で付ける
  }, [scene]);

  // 歩いている間は、毎秒 0.48 m の速さで group を正面（+Z、向きに合わせて回したあとの前）へ動かす
  return <primitive ref={group} object={scene} />;
}
```

## 変更履歴

| 日付 | 内容 |
|---|---|
| 2026-12-11 | 初版。正面向き 16 種類の `action`（喜怒哀楽と、回転を含む 10 種類の動き） |
| 2026-12-11 | `kappa.riv` を書き出し（147,199 バイト、Rive のスプラッシュ入り） |
| 2026-12-11 | 妖怪の仲間 4 体（`Chochin` / `Tengu` / `Tanuki` / `Kitsune`）を追加。共通のビューモデル `Yokai`、`action` は `idle` / `joy` / `anger` / `sad` / `fun`。`kappa.riv` を書き出し直し（223,596 バイト、Rive のスプラッシュ入り） |
| 2026-12-11 | 提灯おばけの後ろの濃い紫の丸を削除（背景は透明に）。灯りと怒りの光は提灯と一緒に動くように変更。`kappa.riv` を書き出し直し（223,395 バイト） |
| 2026-12-11 | 妖怪 4 体に河童と同じ 10 種類の動き（`spinpose` / `twirl` / `bow` / `mie` / `wave` / `nod` / `shake` / `think` / `surprise` / `sleep`）を追加。`YokaiAction` に値を追加（今までの値はそのまま）。`kappa.riv` を書き出し直し（367,715 バイト） |
| 2026-12-11 | 3D の河童（試作）を追加：`kappa/3d/kappa.glb`（330 KB、三角形 9,686、`idle` と `walk`。`walk` は 1 ループ 1.0 秒で 0.48 m）と `kappa-preview.png` |
| 2026-12-11 | 3D の河童の髪（葉の冠）を作り直し：とがった葉と玉のふちをやめ、丸い葉を 2 段に重ねて額の上と横に垂らした。`kappa.glb` は 326 KB、三角形 9,590。名前・大きさ・動きは変わらない |
| 2026-12-12 | 妖怪の仲間 3 体（鬼 `Oni` / 猫又 `Nekomata` / 唐傘おばけ `Karakasa`）を追加。ステートマシンは `Oni Machine` / `Nekomata Machine` / `Karakasa Machine`。ほかの妖怪と同じビューモデル `Yokai` と同じ 15 個の `action` で動く（`YokaiAction` は変更なし）。`kappa.riv` を書き出し直し（584,824 バイト、Rive のスプラッシュ入り） |
| 2026-12-12 | 妖怪の仲間 5 体（座敷わらし `Zashiki` / 獏 `Baku` / 鎌鼬 `Kamaitachi` / 雪ん子 `Yukinko` / 人魚 `Ningyo`）を追加。ステートマシンは `<名前> Machine`。ほかの妖怪と同じビューモデル `Yokai` と同じ 15 個の `action` で動く（`YokaiAction` は変更なし）。`kappa.riv` を書き出し直し（983,662 バイト、Rive のスプラッシュ入り） |
| 2026-12-12 | `sad` のときの色の変わり方を控えめにした（妖怪 12 体すべて。とくに鎌鼬・雪ん子・人魚）。座敷わらし・雪ん子・人魚の顔は肌の色のまま。名前・動きの長さは変わらない。`kappa.riv` を書き出し直し（983,662 バイト） |
| 2026-12-12 | 鎌鼬の爪を描き直した（手の先の指から生える、根元が太く先が曲がった 3 本の爪に）。名前・動きは変わらない。`kappa.riv` を書き出し直し（984,130 バイト） |
