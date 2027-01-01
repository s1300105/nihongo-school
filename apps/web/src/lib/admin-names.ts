/**
 * The names we made up to run and build the service (/admin/names): what each one means, what it was called before, and
 * its name in the code. For admins only, never for a student. What the code already lists (the kinds of question, the
 * towns, the characters, the numbers of the rules) is taken from there, so that this page cannot fall behind it; the
 * rest is written here. A new name is added here in the same pull request that brings it (AGENTS.md, 7 節).
 */
import { EXERCISE_KIND } from "@/lib/admin";
import { ISSUES, SCOPE_LABEL } from "@/lib/admin-review";
import { FRIENDS, N4_GUESTS } from "@/lib/friends";
import { BUILT_RANKS, TOWNS } from "@/lib/journey";
import { BOX, RECENT_PLACES } from "@/lib/lesson/boxes";
import type { Exercise } from "@/lib/lesson/build";
import { lessonCode, placeCode, townCode } from "@/lib/lesson/code";
import { GATE_PASS, GATE_TOTAL } from "@/lib/lesson/gate";
import type { Mood } from "@/lib/lesson/kappa-mood";
import { lessonOrder, MAX_PRACTICE, squaresOf } from "@/lib/lesson/order";
import { NEW_LESSONS, NEW_WORDS, PAST, SET_PRACTICE } from "@/lib/lesson/rules";
import { CHARACTERS } from "@/lib/mascot";
import { AUDIO_ISSUES, VOICE_LABEL } from "@/lib/town-audio";

export type Name = {
  name: string;
  what: string;
  /** What it was called before, or is still called in older documents. */
  was?: string;
  /** Its name in the code, the database or the URLs. */
  code?: string;
  /** How it is written when pointing at one. */
  example?: string;
};
export type NameGroup = { id: string; title: string; about: string; /** The document that decides these. */ source?: string; names: Name[] };

/** The towns' Japanese names, as in content/syllabus/<rank>/places.txt (the test holds them to it). */
export const TOWN_JA: Record<(typeof BUILT_RANKS)[number], readonly string[]> = {
  n5: ["かっぱ淵", "狸の市場町", "稲荷の門前町", "茶畑の里", "夜祭りの町", "梅雨の渡し場", "温泉町", "天狗の峠"],
  n4: ["港の倉庫街", "浜の茶屋", "古い屋敷町", "灯台の岬", "みかんの島", "夏祭りの城下町", "猫又の宿場町", "獏の峠"],
};

/** What each kind of question is, beside its name in the review of the content (EXERCISE_KIND). */
const KIND: Record<Exercise["kind"], { what: string; was?: string }> = {
  intro: { what: "新しい語を、例文と一緒に見せるカード。答えない", was: "単語カード、カード" },
  kana: { what: "新しいかなを 1 字見せるカード。答えない" },
  story: { what: "Chapter の最後の Lesson に出る短い会話を読む。答えない" },
  tip: { what: "文法の説明を見せる。8 Lesson の型の Chapter では出さず、答えたあとの「Grammar」ボタンで開く" },
  choice: { what: "読んで、意味・言い方・読み方などを選択肢から選ぶ", was: "意味を選ぶ、読み方を選ぶ" },
  listen: { what: "音声を聞き、聞こえた語や文を選ぶ" },
  match: { what: "日本語と英語（またはかなと音）の札を組にする", was: "組み合わせ" },
  build: { what: "語の札を並べて文を作る。英語を見て作る物と、音声を聞いて作る物がある", was: "並べ替え、札を並べる問題、聞いて並べ替え" },
  fill: { what: "文の空いた所に入る語や助詞を選ぶ" },
  type: { what: "日本語を文字で打つ", was: "打つ" },
  spot: { what: "文の中のまちがっている札を押す" },
  truefalse: { what: "絵や文に合っているかを ○✕ で答える", was: "○✕" },
  memory: { what: "伏せた札をめくって組を探す" },
  comprehend: { what: "文や会話を聞き、意味や質問の答えを選ぶ", was: "聞いて選ぶ（8 Lesson の型の表）" },
  say: { what: "日本語の文や語を見て、声に出して読む", was: "声に出して読む" },
  recall: { what: "英語だけを見て、日本語を思い出して声で答える" },
  picture: { what: "語に合う絵を選ぶ" },
  fix: { what: "河童が書いた文の、1 つのまちがいを直す" },
  mark: { what: "河童の訳や作文で、まちがいに赤丸を付けて直す" },
};

/** Kappa's moods as his notebook is corrected (lib/lesson/kappa-mood.ts). */
const MOOD: Record<Mood, string> = {
  sure: "自信満々：まだ 1 つも直されていない",
  rattled: "あせる：1〜2 か所直された",
  careful: "提出の前に見直す：2〜3 か所直されたあと",
  learning: "教わりたがる：ノートの後半",
};

const set = squaresOf(SET_PRACTICE).map((x) => x.length);
const nth = (lesson: number) => lessonOrder(SET_PRACTICE).indexOf(lesson) + 1;
const NEW_AT = NEW_LESSONS.map(nth).join("・");

export const NAME_GROUPS: NameGroup[] = [
  {
    id: "units",
    title: "教材の単位",
    about: "大きい順に 6 つ。日本語の文の中でも、英語のまま書きます。番号は「Town 2」の形です。",
    source: "docs/やり取りの決まり.md の 7 節",
    names: [
      { name: "Rank", what: "N5〜N1。1 つに Town が 8 つ", was: "級、ランク", code: "rank", example: "n5" },
      { name: "Town", what: "3D の地図 1 枚分。1 つに Chapter が 9 つ", was: "町", code: "town", example: townCode("n5", 2) },
      { name: "Chapter", what: "教材のファイル 1 つ分。1〜3 Square。生徒の画面には出さない", was: "章、場所、セット、マス", code: "place（/place/<id>・syllabus_places）", example: placeCode("n5", 2, 1) },
      { name: "Square", what: "地図の丸い印 1 つ。2〜5 Lesson", was: "マス", code: "square", example: `${placeCode("n5", 2, 1)} の 2 つ目の Square` },
      { name: "Lesson", what: "1 回に遊ぶ分（約 4 分）", was: "レッスン、回", code: "lesson", example: lessonCode(placeCode("n5", 2, 1), 2, MAX_PRACTICE) },
      { name: "Screen", what: "Lesson の中の 1 枚。そのうち答えるものを「問題」と呼ぶ", was: "画面", code: "exercise", example: `${lessonCode(placeCode("n5", 2, 1), 2, MAX_PRACTICE)} の 5 つ目の Screen` },
    ],
  },
  {
    id: "codes",
    title: "記号と番号",
    about: "場所や語を短く指すための記号です。Town・Chapter・Lesson の記号は管理者だけのもので、生徒には見せません。",
    source: "docs/やり取りの決まり.md の 7 節、docs/計画.md",
    names: [
      { name: "Town の記号", what: "Rank と Town の番号", example: `${townCode("n5", 2)}（N5 の Town 2）` },
      { name: "Chapter の記号", what: "Town の記号に、Town の中の何番目の Chapter かを足す", example: `${placeCode("n5", 2, 1)}（Town 2 の 1 つ目の Chapter）` },
      { name: "Lesson の記号", what: "Chapter の記号に、遊ぶ順の何回目かを足す。Square が変わっても 1 に戻らない。検索の欄に入れると、そこが開く", example: `${lessonCode(placeCode("n5", 2, 1), 2, MAX_PRACTICE)}（2 回目の Lesson）` },
      { name: "データの中の Lesson の番号", what: `記号の最後の数とは違う。Chapter の最後の Lesson がいつも 3 なので、8 回ある Chapter の 8 回目は 3 になる`, code: "place_runs.lesson・?lesson=3", example: lessonCode(placeCode("n5", 2, 1), 3, SET_PRACTICE) },
      { name: "語の番号", what: "語彙の一覧の番号", code: "vocab.csv の id", example: "V0001（N5）、V1001（N4）" },
      { name: "文法の番号", what: "文法の一覧の番号。G101 から N4", code: "grammar.csv の id", example: "G01（N は N です）" },
      { name: "かなの番号", what: "かなと、のばす音などの決まりの番号", code: "kana.csv の id", example: "K001（あ）" },
      { name: "仕事の番号", what: "計画の表に並ぶ仕事。担当の名前と通し番号", example: "app-155、content-28、assets-38、review-97" },
    ],
  },
  {
    id: "lessons",
    title: "Lesson の組み立て",
    about: "どの Lesson に何を出すかを決めるときに使う呼び名です。",
    source: "docs/教材の構成.md の 1〜3.7 節、docs/ゲームと学び方.md",
    names: [
      { name: "使う語", what: "自分で言えるまで練習する語", code: 'tier: "use"' },
      { name: "わかる語", what: "読んだり聞いたりしてわかればよい語。書かせない", was: "知っていればよい語", code: 'tier: "know"' },
      { name: "新しい語の Lesson", what: `新しい語を紹介する Lesson。1 回に ${NEW_WORDS} 語まで。8 Lesson の型では ${NEW_AT} 回目に、同じくらいの数に分ける`, code: "NEW_LESSONS" },
      { name: "練習の回", what: `新しい語のない、練習だけの Lesson。1 つの Chapter に ${MAX_PRACTICE} 回まで足せる。地図では「Read」「Listen」などの名前が出る（8 Lesson の型では、3・6・7 回目が「Practice」）`, code: "practice" },
      { name: "8 Lesson の型", what: `1 つの Chapter の 8 回を、${set.join("・")} 回の ${set.length} Square に分け、どの Chapter でも同じ種類の問題を同じ順番で出す形`, was: "10 Lesson の型、セットの型", code: "lib/lesson/set.ts の ROWS" },
      { name: "3〜5 Lesson の型", what: "例文の少ない Chapter（n5-4〜n5-8 と N4）の形。1 Square のまま、8 Lesson の型と同じ決まりで、新しい語の Lesson を 2〜4 回と、最後のまとめの Lesson を 1 回にする", code: "lib/lesson/rules.ts の shapeOf・set.ts の SHORT_LAST" },
      { name: "Learn（覚える）", what: "1 つ目の Square の役割。新しい語と文法を習う", code: 'aim: "learn"' },
      { name: "Practice（慣れる）", what: "2 つ目の Square の役割。同じ語を、聞く・穴埋め・組み立てで使う（8 Lesson の型では 1 つ目と同じ形で、残り半分の新しい語を習う）", code: 'aim: "practice"' },
      { name: "Use（使う）", what: "3 つ目の Square の役割。長い文と会話で使う", code: 'aim: "use"' },
      { name: "前の問題", what: `その Chapter の語も文法も入っていない、おさらいの問題。8 Lesson の型の、新しい語のない Lesson では、Square の順に ${PAST.join("・")}%`, code: "PAST" },
      { name: "メインの単語", what: "1 つの問題で教える・確かめる 1 語", example: "「そこの果物は全部百円です。」では「そこ」" },
      { name: "わき役の単語", what: "メインの単語のほかに文を作る、前の Chapter で習った語。過去の語からまんべんなく使う。「私」「行く」「この」のような、よく使う単語は数えない", code: "lib/syllabus/support.ts", example: "「そこの果物は全部百円です。」では「果物」と「全部」" },
      { name: "出番率", what: "わき役で出た回数を、習ってからの Chapter の数で割った数。低い語から使う", code: "supportRates" },
      { name: "例文の下書き", what: "最終点検を待つ例文。通った文だけを教材に入れる", code: "content/drafts/" },
      { name: "自分で作る問題", what: "選ぶだけでなく、並べる・打つ・声で言う問題", was: "アウトプット" },
      { name: "返事を作る問題", what: "場面・相手のせりふ・ヒントを見て、返事として文を作る問題。1 つの会話で続けて 2 回返事をする。8 Lesson の型の 3・6・7・8 回目（会話は 3・3・4・3 本）と、3〜5 Lesson の型の最後の 2 回（2・3 本）だけに出る", code: "talks・cue", example: "たぬき「牛乳は一杯百円です。」→「牛乳を一杯おねがいします。」" },
      { name: "相手のせりふ", what: "返事を作る問題で、相手が言う文。会話 1 本に 3 つ（返事の前に 1 つずつと、終わりに 1 つ）。最終点検を待つ物は content/drafts/talks/", code: "talks" },
      { name: "別解", what: "正解として認める、別の並べ方や言い方", code: "accepted" },
      { name: SCOPE_LABEL.shared, what: "どの生徒でも中身と順番が同じ Screen。1 度確認すればよい", code: "scope: shared" },
      { name: SCOPE_LABEL.review, what: "その生徒の記録から選ぶ、前に習った物の復習の Screen", code: "scope: review" },
      { name: SCOPE_LABEL.replay, what: "終えた Lesson をもう一度遊ぶときの Screen", code: "scope: replay" },
    ],
  },
  {
    id: "kinds",
    title: "Screen の種類",
    about: "「教材」の確認の画面に出る種類の名前です。文書では、別の言い方で書いてあることもあります。",
    source: "apps/web/src/lib/admin.ts",
    names: (Object.keys(EXERCISE_KIND) as Exercise["kind"][]).map((k) => ({ name: EXERCISE_KIND[k], code: k, ...KIND[k] })),
  },
  {
    id: "scenes",
    title: "場面",
    about: "Lesson のほかに、生徒が遊ぶ場面です。",
    source: "docs/ゲームと学び方.md",
    names: [
      { name: "電話", what: "3・6・9 番目の Chapter を終えるとかかってくる、台本のある会話", code: "call（/call/[id]・call_runs）", example: `${placeCode("n5", 2, 3)} の電話` },
      { name: "出会い", what: "地図の道を歩いているとき、妖怪が前に出てきて話す。電話のない Chapter にだけある", was: "道での出会い", code: "meet（/meet/[id]・meet_runs）", example: `${placeCode("n5", 2, 4)} の出会い` },
      { name: "関所", what: `Rank の最後の、天狗の試験。${GATE_TOTAL} 問のうち ${GATE_PASS} 問で合格。N5 は春の関所、N4 は夏の関所`, code: "gate（/gate/[rank]・gate_runs）" },
      { name: "記憶の復習", what: "Practice から始める復習。12 問", code: "review（/practice/review・memory_reviews）" },
      { name: "河童のノート", what: "記憶の復習の中身。河童が書いたものを、生徒が先生として添削する。宿題 → 翻訳 → 作文の順", code: "notebook" },
      { name: "宿題", what: "ノートのページ。1 文に 1 つのまちがい", code: "homework" },
      { name: "翻訳", what: "ノートのページ。英語と河童の訳の、意味のずれを探す", code: "translate" },
      { name: "作文", what: "ノートのページ。河童の日記や手紙。ほかの文と照らし合わせるとまちがいがわかる", code: "essay" },
      { name: "単語クイズ", what: "辞書の語の 4 択", code: "/quiz" },
      { name: "最初の確認", what: "Rank がまだない生徒の Rank を決める", was: "レベル確認、初回判定", code: "placement（/placement）" },
      { name: "仲間帳", what: "出会った妖怪の一覧と昔話", code: "friends（/profile/friends）" },
    ],
  },
  {
    id: "memory",
    title: "復習の仕組み",
    about: "何を復習に出すかを決めるときの呼び名です。",
    source: "docs/ゲームと学び方.md の「記憶の復習」",
    names: [
      { name: "記憶", what: "語・文法・かなの 1 つずつに、生徒ごとに持つ、次に出す日と覚え具合", code: "item_memory" },
      { name: "文の出題回数", what: "その生徒の Lesson に、その文が出た数。少ない文から出す", code: "sentence_exposures" },
      { name: "出会い（回数）", what: "生徒がその語や文法に会った数。道での「出会い」とは別の物", code: "item_exposures" },
      { name: "3 つの枠", what: `復習の 12 問の分け方。間違えた所 ${BOX.missed}・最近 ${BOX.recent}・昔 ${BOX.past}`, code: "boxes" },
      { name: "間違えた所", what: "間違えた印の付いた項目から出す枠", code: "BOX.missed" },
      { name: "最近", what: `直近に終えた ${RECENT_PLACES} Chapter と、いま途中の Chapter で習った項目の枠`, code: "BOX.recent" },
      { name: "昔", what: "それより前に習った項目の枠", code: "BOX.past" },
      { name: "間違えた印", what: "間違えた項目に付く。別の日に 2 回続けて正解すると消える", code: "missed_right・missed_on" },
      ...(Object.keys(MOOD) as Mood[]).map((m) => ({ name: `河童の段階：${MOOD[m].split("：")[0]}`, what: `ノートの添削が進むと変わる、河童の態度。${MOOD[m].split("：")[1]}`, code: `mood: ${m}` })),
    ],
  },
  {
    id: "looks",
    title: "画面と見た目",
    about: "生徒の画面の部品や、見た目の決まりに付けた名前です。",
    source: "docs/世界観.md の 5 節、docs/軽さと品質.md",
    names: [
      { name: "Kappily", what: "アプリの名前。サブタイトルは「Learn Japanese」" },
      { name: "河童の帳面", what: "問題を解く画面の見た目。和紙の 1 ページと、左の綴じ", code: ".notebook" },
      { name: "和紙", what: "生徒の画面の背景とカードの色", code: ".washi" },
      { name: "木札", what: "押して答える物の見た目。読む物は紙", code: "WOOD" },
      { name: "判子「よし」", what: "正解に付く朱の印" },
      { name: "筆の丸", what: "地図の Square の見た目。Lesson を終えるごとに輪が伸びる", code: "square-mark.tsx" },
      { name: "筆の輪", what: "進み具合と、先へ進むボタンだけに使う、筆で書いた輪", code: "brush-ring.tsx" },
      { name: "大きな丸", what: "地図の下の「Start」のボタン", code: "StartButton" },
      { name: "旅", what: "次の Square へ向かう、目の高さで道を歩く場面", was: "一人称の旅、旅の場面" },
      { name: "町の移動の動画", what: "Town から次の Town へ向かう短い動画。着く Town の番号で呼ぶ", code: "movies/town-N.mp4" },
      { name: "全体図", what: "1 つの地方の Town を並べた 2D の図。「N5 map」で開く", code: "overview.tsx" },
      { name: "旅の全体図", what: "5 つの地方と山頂の図。「Journey」で開く", code: "REGIONS" },
      { name: "おおい", what: "地図の準備ができるまでかけておく和紙の画面。河童が踊ったり歌ったりする", was: "ローディング", code: "cover.tsx" },
      { name: "起動画面", what: "アプリを開いた直後の、2D の河童の顔だけの画面", was: "スプラッシュ", code: "splash" },
      { name: "区画", what: "3D の地図を分けて読み込む 1 つ分", was: "タイル", code: "tile-x-y" },
      { name: "部品セット", what: "木・草・岩など、地図で使い回す 3D の部品", code: "kit.glb" },
    ],
  },
  ...BUILT_RANKS.map((rank) => ({
    id: `towns-${rank}`,
    title: `${rank.toUpperCase()} の Town`,
    about: "コードの名前は、3D の地図のファイルの名前です。",
    source: `content/syllabus/${rank}/places.txt、docs/世界観.md`,
    names: TOWNS[rank].map((t, i) => ({
      name: TOWN_JA[rank][i],
      what: `${t.name}。主は${[...FRIENDS, ...N4_GUESTS].find((f) => f.id === t.host)!.ja}`,
      code: t.map,
      example: townCode(rank, t.number),
    })),
  })),
  {
    id: "characters",
    title: "キャラクター",
    about: "レギュラーは 5 体で、旅の最初から最後まで出ます。ゲストは N4 の Town に 1 体ずつです。",
    source: "docs/世界観.md の 3 節",
    names: [
      ...FRIENDS.map((f) => ({ name: f.ja, what: `レギュラー。画面の名前は ${CHARACTERS[f.id].name}`, code: f.id })),
      ...N4_GUESTS.map((g) => ({ name: g.ja, what: `${townCode("n4", g.town)} のゲスト。会話での名前は ${CHARACTERS[g.id].name}、仲間帳では ${g.name}`, code: g.id })),
      { name: "主", what: "その Town の中心の妖怪。町に着いたときにあいさつする", code: "host" },
    ],
  },
  {
    id: "checks",
    title: "教材と録音の点検",
    about: "この管理の画面で記録するときの呼び名です。",
    source: "docs/ゲームと学び方.md の「管理者の画面」、tools/speech-check/README.md",
    names: [
      { name: "教材の確認", what: `Screen ごとに「問題なし／問題あり」を記録する。問題の種類：${ISSUES.map(([, l]) => l).join("、")}`, code: "content_reviews" },
      { name: "素材", what: "教材の確認で Screen の下に並ぶ、その Chapter の語・文法・例文" },
      { name: "例文の最終点検", what: "例文を単語ごとに並べ、おかしい文にチェックを入れる。新しい例文は、問題なしにした文だけが教材に入る", code: "/admin/sentences" },
      { name: "会話の最終点検", what: "返事を作る会話の下書きを、場面・せりふ・ヒントの順に 1 本ずつ読み、おかしい会話にチェックを入れる。問題なしにした会話だけが教材に入る", code: "/admin/sentences?set=talk" },
      { name: "録音の聞き取り点検", what: `録音を続けて聞き、変な物に「直す」を付ける。おかしい所：${AUDIO_ISSUES.map(([, l]) => l).join("、")}`, code: "audio_checks" },
      { name: "怪しい録音", what: "機械の点検で、読みや高低がおかしいかもしれないと出た録音", code: "doubt" },
      { name: "読みの問題の選択肢", what: "「この漢字の読みはどれ？」で選ぶ読みの録音。教材の文にはそのまま出ない", was: "Lesson が組み立てる文（語を入れ替えて作る文は、2026-12-28 にやめた）", code: "made-up" },
      { name: "録音の声", what: Object.entries(VOICE_LABEL).map(([id, l]) => `${l} = ${id}`).join("、"), code: "voice" },
      { name: "高低", what: "語のアクセント。どの音が高く、どこで下がるか", code: "pitch" },
      { name: "跳ね", what: "語の前で声が大きく落ち、語の中で急に上がる読み方", code: "jump.py" },
    ],
  },
  {
    id: "work",
    title: "担当と進め方",
    about: "4 つの担当と、その間のやり取りの呼び名です。",
    source: "AGENTS.md の 2・3 節",
    names: [
      { name: "nihongo-app", what: "開発・取りまとめ。main への取り込みと本番への反映は、ここだけがする", was: "システム開発", example: "ブランチは claude/app-…" },
      { name: "nihongo-content", what: "教材を書く", was: "教材（担当）", example: "ブランチは claude/content-…" },
      { name: "nihongo-assets", what: "3D の素材：地図、キャラクター、移動の動画", was: "アニメーション担当", example: "ブランチは codex/assets-…" },
      { name: "nihongo-review", what: "点検と、マーケティング用の Short", example: "ブランチは codex/review-…" },
      { name: "持ち場", what: "その担当が変えてよいファイルの範囲" },
      { name: "依頼", what: "担当の間の頼みごと。1 件 1 ファイル。状態は 出した → 受けた → 作業中 → 済み（または 取り下げ）", code: "docs/依頼/<受ける側>/" },
      { name: "計画", what: "依頼がないときに進める、担当ごとの仕事の表", code: "docs/計画.md" },
      { name: "依頼専用の PR・計画専用の PR", what: "依頼か計画の文書だけを変える PR。CI が通れば自動で main に入る" },
      { name: "世界観の番人", what: "見た目や話が世界観に合っているかを見る役。nihongo-app" },
      { name: "本番", what: "生徒が使っているサイトとデータベース", code: "main・Vercel・Supabase" },
      { name: "デモ", what: "手元で動かす、偽のデータのアプリ", code: "tools/demo/" },
    ],
  },
];
