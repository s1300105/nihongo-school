"""Turns the raw captures ($CANVAS_DIR/raw, from capture.mjs) into the design canvas boards (root/project). Run it in $CANVAS_DIR."""
import datetime, html, json, os, re
from urllib.parse import urlparse, parse_qs
RAW = "raw"; OUT = "root/project"
CSS = "./app.css"
U = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "users.json")))
meta = json.load(open(f"{RAW}/meta.json"))

# key -> (file stem, title, page, lang)
PC = {
 "home": ("Main", "ホーム（Emma・N4・Live予約済み、次のコマへ）", "student", "en"),
 "roadmapReady": ("Roadmap-Ready", "ホーム（Mia・N5・Liveが2つ残り、次のコマが待つ）", "student", "en"),
 "homeLives": ("Main-Lives", "ホーム（Livesボタンを開いたところ）", "student", "en"),
 "miaLives": ("Roadmap-Ready-Lives", "ホーム（Mia・Livesを開いたところ・2/2）", "student", "en"),
 "liveBook": ("Live-Book", "Liveの予約（時間と先生を選ぶ）", "student", "en"),
 "liveBooked": ("Live-Booked", "Liveの予約済み", "student", "en"),
 "reviewLive": ("Review-Live", "Liveの復習（先生の指摘とおすすめ）", "student", "en"),
 "liveLesson": ("Staff-Live", "Liveの授業（先生）", "staff", "ja"),
 "rankIntro": ("Rank-Test-Intro", "最終テスト（はじめる前）", "student", "en"),
 "rankTest": ("Rank-Test", "最終テスト（解答中）", "student", "en"),
 "rankPassed": ("Rank-Test-Passed", "最終テスト（合格・昇格）", "student", "en"),
 "welcome": ("Welcome", "ホーム（初回・レベル未設定）", "student", "en"),
 "placement": ("Placement", "レベルチェック", "student", "en"),
 "prep1": ("Prep-1-Scene", "予習 1 場面", "student", "en"),
 "prep2": ("Prep-2-Expressions", "予習 2 表現", "student", "en"),
 "prep3": ("Prep-3-Grammar", "予習 3 文法", "student", "en"),
 "prep4": ("Prep-4-Read", "予習 4 読む・聞く", "student", "en"),
 "prep4t": ("Prep-4-Translation", "予習 4 英訳を表示", "student", "en"),
 "prep5": ("Prep-5-Check", "予習 5 確認問題", "student", "en"),
 "prep5c": ("Prep-5-Checked", "予習 5 答え合わせ後", "student", "en"),
 "prep6": ("Prep-6-Done", "予習 6 完了", "student", "en"),
 "practice": ("Practice", "AI練習", "student", "en"),
 "practiceSent": ("Practice-Sent", "AI練習（送信後）", "student", "en"),
 "summary": ("Practice-Summary", "AI練習のまとめ", "student", "en"),
 "reviewFront": ("Review", "復習 1 フレーズ（例文・関連語）", "student", "en"),
 "reviewGrammar": ("Review-Grammar", "復習 2 文法", "student", "en"),
 "reviewMistakes": ("Review-Mistakes", "復習 3 授業の間違い（先生の直し）", "student", "en"),
 "reviewQuiz": ("Review-Quiz", "復習 4 クイズ（選ぶ）", "student", "en"),
 "reviewQuizOrder": ("Review-Quiz-Order", "復習 4 クイズ（並べ替え）", "student", "en"),
 "reviewDone": ("Review-Done", "復習 5 結果", "student", "en"),
 "progress": ("Progress", "進み具合", "student", "en"),
 "account": ("Account", "アカウント", "student", "en"),
 "landing": ("Landing", "トップページ", "public", "en"),
 "login": ("Login", "ログイン", "public", "en"),
 "loginSent": ("Login-Sent", "ログイン（リンク送信後・番号）", "public", "en"),
 "teach": ("Staff-Teach", "授業", "staff", "ja"),
 "lesson": ("Staff-Lesson", "授業の詳細", "staff", "ja"),
 "studio": ("Staff-Studio", "教材", "staff", "ja"),
 "set": ("Staff-Set", "セット", "staff", "ja"),
 "setLevels": ("Staff-Set-Levels", "セット（レベル調査後）", "staff", "ja"),
 "newSet": ("Staff-New-Set", "新しいセット", "staff", "ja"),
 "levels": ("Staff-Levels", "レベル調査", "staff", "ja"),
 "levelsResult": ("Staff-Levels-Result", "レベル調査（結果）", "staff", "ja"),
 "levelsSearch": ("Staff-Levels-Search", "レベル調査（検索）", "staff", "ja"),
 "levelsList": ("Staff-Levels-List", "レベル調査（レベル別一覧）", "staff", "ja"),
 "curriculum": ("Staff-Curriculum", "カリキュラム（ユニットとコマ・N4）", "staff", "ja"),
 "reviewN5": ("Review-N5", "復習（ランクN5を選んだ）", "student", "en"),
 "reviewLesson": ("Review-Lesson", "復習（前のレッスン・AIパックなし）", "student", "en"),
 "ranks": ("Staff-Ranks", "ランク（教材の数・条件）", "staff", "ja"),
 "rankEditor": ("Staff-Rank-Test", "最終テストの編集（N5）", "staff", "ja"),
 "lead": ("Staff-Lead", "品質", "staff", "ja"),
 "support": ("Staff-Support", "生徒・クラス", "staff", "ja"),
 "admin": ("Staff-Admin", "管理", "staff", "ja"),
}
PHONE = {
 "home": ("Phone-Home", "スマホ ホーム", "phone", "en"),
 "prep1": ("Phone-Prep", "スマホ 予習", "phone", "en"),
 "practice": ("Phone-Practice", "スマホ AI練習", "phone", "en"),
 "reviewFront": ("Phone-Review", "スマホ 復習（フレーズ）", "phone", "en"),
 "reviewQuiz": ("Phone-Review-Quiz", "スマホ 復習（クイズ）", "phone", "en"),
 "login": ("Phone-Login", "スマホ ログイン", "phone", "en"),
 "loginSent": ("Phone-Login-Sent", "スマホ ログイン（送信後）", "phone", "en"),
 "approve": ("Phone-Approve", "スマホ 別の端末のログインを許可", "phone", "en"),
 "approved": ("Phone-Approved", "スマホ 許可した後", "phone", "en"),
}

def key_for(href):
    u = urlparse(html.unescape(href))
    if u.scheme in ("http", "https", "mailto"): return None
    p, q = u.path, parse_qs(u.query)
    simple = {"/": "landing", "/login": "login", "/home": "home", "/roadmap": "home", "/review": "reviewFront", "/progress": "progress",
              "/account": "account", "/placement": "placement", "/teach": "teach", "/studio": "studio",
              "/studio/new": "newSet", "/lead": "lead", "/support": "support", "/admin": "admin"}
    if p == "/review" and q.get("live"): return "reviewLive"
    if p.startswith("/live/"): return "live"
    if p == "/teach/lessons/11111111-0000-4000-8000-0000000000e1": return "liveLesson"
    if p == "/review" and q.get("rank", [""])[0] == "n5" and q.get("lesson", [""])[0] in ("", "S001"): return "reviewN5"
    if p == "/review" and q.get("lesson", [""])[0] not in ("", "S001"): return "reviewLesson"
    if p in simple: return simple[p]
    if re.fullmatch(r"/sets/[^/]+/prep", p): return "prep1"
    if p == "/rank-test": return "rankIntro"
    if p == "/rank-test/result": return "rankPassed"
    if p == "/studio/curriculum": return "curriculum"
    if p == "/studio/ranks": return "ranks"
    if p.startswith("/studio/ranks/"): return "rankEditor"
    if p == f"/practice/{U['finished']}": return "summary"
    if p.startswith("/practice/"): return "practice"
    if p.startswith("/teach/lessons/"): return "lesson"
    if p.startswith("/studio/sets/"): return "set"
    if p == "/studio/levels":
        tab = q.get("tab", ["text"])[0]
        return {"search": "levelsSearch", "list": "levelsList"}.get(tab, "levels")
    return "#"

def file_for(key, dev):
    if dev == "phone" and key in PHONE: return PHONE[key][0] + ".dc.html"
    if key in PC: return PC[key][0] + ".dc.html"
    return None

MIA = {"roadmapReady", "miaLives", "rankIntro", "rankTest", "rankPassed", "liveBook", "reviewLive"}

def convert(markup, dev, board=None):
    def link(m):
        href = m.group(1)
        if href.startswith("@@"):
            f = file_for(href.strip("@"), dev)
            return f'href="{f}"' if f else 'href="#"'
        if href.startswith("#"): return m.group(0)
        k = key_for(href)
        if k is None: return m.group(0)  # external
        if board in MIA and k == "home": k = "roadmapReady"
        if k == "live": k = "liveBook" if board in MIA else "liveBooked"
        f = file_for(k, dev) if k != "#" else None
        return f'href="{f}"' if f else 'href="#"'
    markup = re.sub(r'href="([^"]*)"', link, markup)
    assert "{{" not in markup, "hole-like text"
    return markup

def page_doc(title, lang, markup, w, h):
    props = json.dumps({"$preview": {"width": w, "height": h}})
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<title>{html.escape(title)}</title>
<script src="./support.js"></script>
<link rel="stylesheet" href="{CSS}">
</head>
<body>
<x-dc>
<helmet>
<style>
body{{margin:0}}
</style>
</helmet>
{markup}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{props}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
"""

boards, order = {}, []
rows = {"student": [], "public": [], "staff": [], "phone": []}
for name, m in meta.items():
    dev, key = m["dev"], m["key"]
    table = PHONE if dev == "phone" else PC
    stem, title, page, lang = table[key]
    w = 390 if dev == "phone" else 1440
    h = max(m["height"], 844 if dev == "phone" else 900)
    h = min(h, 8000)
    markup = convert(open(f"{RAW}/{name}.html").read(), dev, key)
    open(f"{OUT}/{stem}.dc.html", "w").write(page_doc(title, lang, markup, w, h))
    rows[page].append((stem + ".dc.html", w, h, title, dev))

# Lay out: PC pages in rows of 3, phones in rows of 5.
for page, items in rows.items():
    per = 5 if page == "phone" else 3
    y = 0
    for i in range(0, len(items), per):
        row = items[i:i + per]
        x = 0
        for f, w, h, title, dev in row:
            e = {"x": x, "y": y, "w": w, "h": h, "title": title, "page": page, "is_interactive": True}
            if dev == "pc": e["expand"] = "fill"
            boards[f] = e
            order.append(f)
            x += w + 80
        y += max(h for _, _, h, _, _ in row) + 120 + 120
order.sort(key=lambda f: 0 if f == "Main.dc.html" else 1)
canvas = {
    "v": 3,
    "createdOnFiles": {"v": 1, "at": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
    "title": "Nihongo School 画面プロトタイプ",
    "launch": {"view": "canvas", "page": "student"},
    "pages": [{"id": "student", "name": "生徒（PC）"}, {"id": "phone", "name": "生徒（スマホ）"},
              {"id": "staff", "name": "スタッフ"}, {"id": "public", "name": "トップ・ログイン"}],
    "boards": boards, "order": order,
    "notes": {
        "howto": {"x": -560, "y": 0, "w": 440, "page": "student", "fill": "orange", "size": "m",
                  "text": "操作のしかた\n各画面の ▶（Play）を押すと、実際のアプリのように操作できます。\n・左のメニューやリンクで画面が移ります\n・予習の「Next」、復習の「答えを見る」、AI練習の「Send」なども動きます\n・入力欄は見た目だけで、保存はされません\n・中身はデモ用の架空のデータです"},
        "howto-staff": {"x": -560, "y": 0, "w": 440, "page": "staff", "fill": "orange", "size": "m",
                  "text": "スタッフ画面\n▶（Play）で操作できます。メニュー、授業の日時、教材のセット、レベル調査の「語彙・漢字を調べる」などで画面が移ります。"},
    },
    "designSystems": [],
}
json.dump(canvas, open(f"{OUT}/canvas.json", "w"), ensure_ascii=False, indent=1)
print(len(boards), "boards;", sum(len(open(f"{OUT}/{f}").read()) for f in boards) // 1024, "KB")
