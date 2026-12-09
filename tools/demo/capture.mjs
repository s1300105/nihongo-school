// Captures app screens (and in-page states) as sanitized HTML for the design canvas.
import { chromium, devices } from "playwright";
import fs from "node:fs";
import { jwt } from "./keys.mjs";
const U = JSON.parse(fs.readFileSync(new URL("./users.json", import.meta.url), "utf8"));
const STAFF = ["student", "teacher", "lead_teacher", "content_creator", "support", "admin"];
// Raw captures go to $CANVAS_DIR/raw (default: .tmp/canvas in the repository, which git ignores).
const OUT = `${process.env.CANVAS_DIR ?? new URL("../../.tmp/canvas", import.meta.url).pathname}/raw`;
fs.mkdirSync(OUT, { recursive: true });
const PC = { viewport: { width: 1440, height: 900 }, locale: "en-US", timezoneId: "Asia/Tokyo" };
const PHONE = { ...devices["iPhone 13"], deviceScaleFactor: 1, locale: "en-US", timezoneId: "Asia/Tokyo" };
const TEXT = `田中：すみません、今晩泊まりたいんですが、部屋は空いていますか。
フロント：はい、ございます。和室と洋室、どちらになさいますか。
田中：和室でお願いします。大浴場は何時まで利用できますか。
フロント：夜十一時までです。朝食は七時から、二階のレストランで召し上がれます。`;

const PREP_STEPS = { Scene: "prep1", Expressions: "prep2", Grammar: "prep3", "Read & listen": "prep4", Check: "prep5", Done: "prep6" };
const clickNext = (n) => async (p) => { for (let i = 0; i < n; i++) { await p.getByRole("button", { name: "Next", exact: true }).click(); await p.waitForTimeout(150); } };
// Lesson review: jump to a page with the step buttons; answers are not saved.
const STEPS = { grammar: "Grammar", mistakes: "Your mistakes", quiz: "Quiz" };
async function reviewTo(p, step) {
  await p.route("**/api/review/lesson", (r) => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await p.waitForTimeout(500);
  if (step === "done") {
    await reviewTo(p, "quiz");
    for (let i = 0; i < 12; i++) {
      await answerQuiz(p, i, ![1, 4, 8].includes(i));
      const go = p.locator('main section button:has-text("Continue")');
      if (!(await go.count())) break;
      await go.click();
      if (await p.getByLabel(/ of \d+ right/).count()) break;
    }
    return;
  }
  await p.locator("main section ol button").filter({ hasText: STEPS[step] }).first().click();
  await p.waitForTimeout(200);
}
// Answers quiz question i of the sample pack (S001), right or wrong.
const PACK = JSON.parse(fs.readFileSync(new URL("./pack-s001.json", import.meta.url), "utf8"));
async function answerQuiz(p, i, right = true) {
  const sec = p.locator("main section").first();
  const q = PACK.quiz[i];
  if (q.kind === "order") {
    const order = right ? q.chunks : [...q.chunks].reverse();
    for (const c of order) await sec.locator("div.jp.flex.flex-wrap.justify-center.gap-2.text-xl:not(.min-h-16) > button:not([disabled])").filter({ hasText: c }).first().click();
    return;
  }
  const k = right ? q.answer : (q.answer + 1) % q.choices.length;
  await sec.locator("div.grid.gap-2 > button").nth(k).click();
}
const S = [
  // student (PC)
  { key: "home", who: "emma", url: "/home", trans: { "Start practice": "practice", Start: "practice", Lives: "homeLives" } },
  { key: "homeLives", who: "emma", url: "/home", act: async (p) => { await p.getByRole("button", { name: /^Lives to do/ }).click(); await p.waitForTimeout(200); }, trans: { "Start practice": "practice", Start: "practice", Lives: "home" } },
  { key: "welcome", who: "noah", url: "/home" },
  { key: "liveBook", who: "mia", url: "/live/020a8062-94cf-4216-ab93-2501d7a588bd" },
  { key: "liveBooked", who: "emma", url: "/live/5a561d44-bc97-445d-8989-494e5cc472ed" },
  { key: "reviewLive", who: "mia", url: "/review?live=11111111-0000-4000-8000-000000000053" },
  { key: "liveLesson", who: "sensei", url: "/teach/lessons/11111111-0000-4000-8000-0000000000e1" },
  { key: "placement", who: "noah", url: "/placement" },
  { key: "prep1", who: "emma", url: "/sets/S001/prep", trans: { ...PREP_STEPS, Next: "prep2" } },
  { key: "prep2", who: "emma", url: "/sets/S001/prep", act: clickNext(1), trans: { ...PREP_STEPS, Next: "prep3" } },
  { key: "prep3", who: "emma", url: "/sets/S001/prep", act: clickNext(2), trans: { ...PREP_STEPS, Next: "prep4" } },
  { key: "prep4", who: "emma", url: "/sets/S001/prep", act: clickNext(3), trans: { ...PREP_STEPS, Next: "prep5", "Show translation": "prep4t" } },
  { key: "prep4t", who: "emma", url: "/sets/S001/prep", act: async (p) => { await clickNext(3)(p); await p.getByRole("button", { name: "Show translation" }).click(); }, trans: { ...PREP_STEPS, Next: "prep5", "Hide translation": "prep4" } },
  { key: "prep5", who: "emma", url: "/sets/S001/prep", act: clickNext(4), trans: { ...PREP_STEPS, "Check answers": "prep5c" } },
  { key: "prep5c", who: "emma", url: "/sets/S001/prep", act: async (p) => {
      await clickNext(4)(p);
      const groups = p.locator("main fieldset, main [role=radiogroup]");
      const n = await groups.count();
      for (let i = 0; i < n; i++) await groups.nth(i).locator("button, input").first().click().catch(() => {});
      await p.getByRole("button", { name: "Check answers" }).click();
    }, trans: { ...PREP_STEPS, Next: "prep6" } },
  { key: "prep6", who: "emma", url: "/sets/S001/prep", act: async (p) => { await p.getByRole("button", { name: "Done", exact: true }).first().click(); }, trans: { ...PREP_STEPS } },
  { key: "practice", who: "emma", url: `/practice/${U.practice}`, trans: { Send: "practiceSent", Finish: "summary" } },
  { key: "practiceSent", who: "emma", url: `/practice/${U.practice}`, act: async (p) => {
      await p.getByPlaceholder(/日本語/).fill("和室でお願いします。");
      await p.getByRole("button", { name: "Send" }).click();
      await p.getByText("Tip:").last().waitFor({ timeout: 15000 }).catch(() => {});
      await p.waitForTimeout(600);
    }, trans: { Send: "practiceSent", Finish: "summary" } },
  { key: "summary", who: "emma", url: `/practice/${U.finished}` },
  { key: "reviewFront", who: "emma", url: "/review", trans: { Next: "reviewGrammar", Grammar: "reviewGrammar", "Your mistakes": "reviewMistakes", Quiz: "reviewQuiz" } },
  { key: "reviewGrammar", who: "emma", url: "/review", act: (p) => reviewTo(p, "grammar"), trans: { Next: "reviewMistakes", Phrases: "reviewFront", "Your mistakes": "reviewMistakes", Quiz: "reviewQuiz" } },
  { key: "reviewMistakes", who: "emma", url: "/review", act: async (p) => { await reviewTo(p, "mistakes"); await p.getByLabel("Your answer").fill("大浴場はどこですか"); await p.locator('main section button:has-text("Check")').click(); }, trans: { Next: "reviewQuiz", Phrases: "reviewFront", Grammar: "reviewGrammar", Quiz: "reviewQuiz" } },
  { key: "reviewQuiz", who: "emma", url: "/review", act: async (p) => { await reviewTo(p, "quiz"); await answerQuiz(p, 0, false); }, trans: { Continue: "reviewQuizOrder", Phrases: "reviewFront", Grammar: "reviewGrammar", "Your mistakes": "reviewMistakes" } },
  { key: "reviewQuizOrder", who: "emma", url: "/review", act: async (p) => { await reviewTo(p, "quiz"); for (let i = 0; i < 3; i++) { await answerQuiz(p, i); await p.locator('main section button:has-text("Continue")').click(); } await answerQuiz(p, 3); }, trans: { Continue: "reviewDone", Phrases: "reviewFront", Grammar: "reviewGrammar", "Your mistakes": "reviewMistakes", Quiz: "reviewQuiz" } },
  { key: "reviewDone", who: "emma", url: "/review", act: (p) => reviewTo(p, "done"), trans: { Again: "reviewFront", Phrases: "reviewFront", Grammar: "reviewGrammar", "Your mistakes": "reviewMistakes", Quiz: "reviewQuiz" } },
  { key: "reviewLesson", who: "emma", url: "/review?lesson=S092", trans: { Next: "reviewGrammar" } },
  { key: "reviewN5", who: "emma", url: "/review?lesson=S001&rank=n5", trans: { Next: "reviewGrammar" } },
  { key: "progress", who: "emma", url: "/progress" },
  { key: "account", who: "emma", url: "/account" },
  // public
  { key: "landing", who: "anon", url: "/" },
  { key: "login", who: "anon", url: "/login", trans: { "Email me a link": "loginSent" } },
  { key: "loginSent", who: "anon", url: "/login", act: async (p) => { await p.fill("input[type=email]", "emma@demo.test"); await p.getByRole("button", { name: "Email me a link" }).click(); await p.getByTestId("link-code").waitFor(); } },
  // staff
  { key: "teach", who: "sensei", url: "/teach" },
  { key: "lesson", who: "sensei", url: `/teach/lessons/${U.lesson}` },
  { key: "studio", who: "sensei", url: "/studio" },
  { key: "set", who: "sensei", url: `/studio/sets/${U.set}`, trans: { "語彙・漢字を調べる": "setLevels" } },
  { key: "setLevels", who: "sensei", url: `/studio/sets/${U.set}`, act: async (p) => { await p.getByRole("button", { name: "語彙・漢字を調べる" }).click(); await p.locator("[data-testid=level-text]").waitFor(); } },
  { key: "newSet", who: "sensei", url: "/studio/new", trans: { "作成してAIで生成": "set" } },
  { key: "levels", who: "sensei", url: "/studio/levels", trans: { "語彙・漢字を調べる": "levelsResult", "文法をAIで調べる": "levelsResult" } },
  { key: "levelsResult", who: "sensei", url: "/studio/levels", act: async (p) => {
      await p.route("**/api/levels/grammar", (r) => r.fulfill({ json: { items: [
        { pattern: "〜たい", in_list: true, jlpt: 5, example_from_text: "泊まりたい", above_level: false, meaning_en: "want to do" },
        { pattern: "〜んですが", in_list: true, jlpt: 4, example_from_text: "泊まりたいんですが", above_level: false, meaning_en: "softening a request" },
        { pattern: "お〜になる（尊敬語）", in_list: true, jlpt: 3, example_from_text: "なさいますか", above_level: true, meaning_en: "honorific" } ], notes: "（デモ用の結果）" } }));
      await p.getByLabel("調べる文章").fill(TEXT);
      await p.getByRole("button", { name: "語彙・漢字を調べる" }).click();
      await p.locator("[data-testid=level-text]").waitFor();
      await p.getByRole("button", { name: "文法をAIで調べる" }).click();
      await p.getByText("文法（AI）").waitFor();
    }, trans: { "語彙・漢字を調べる": "levelsResult", "文法をAIで調べる": "levelsResult" } },
  { key: "levelsSearch", who: "sensei", url: "/studio/levels?tab=search&q=" + encodeURIComponent("わかる"), trans: { "検索": "levelsSearch" } },
  { key: "levelsList", who: "sensei", url: "/studio/levels?tab=list&n=4&unused=1&common=1" },
  { key: "curriculum", who: "sensei", url: "/studio/curriculum?rank=n4" },
  { key: "ranks", who: "sensei", url: "/studio/ranks" },
  { key: "rankEditor", who: "sensei", url: "/studio/ranks/n5" },
  { key: "lead", who: "sensei", url: "/lead" },
  { key: "support", who: "sensei", url: "/support" },
  { key: "admin", who: "sensei", url: "/admin" },
];
const PHONE_KEYS = ["home", "prep1", "practice", "reviewFront", "reviewQuiz", "login", "loginSent"];

const b = await chromium.launch();
async function ctxFor(who, dev) {
  const ctx = await b.newContext(dev);
  if (who !== "anon") {
    const id = U[who];
    const token = jwt({ sub: id, role: "authenticated", aud: "authenticated", email: `${who}@demo.test`, app_roles: who === "sensei" ? STAFF : ["student"] });
    const session = { access_token: token, token_type: "bearer", expires_in: 31536000, expires_at: 1900000000, refresh_token: "demo", user: { id, aud: "authenticated", role: "authenticated", email: `${who}@demo.test`, app_metadata: {}, user_metadata: {}, created_at: "2026-11-01T00:00:00Z" } };
    await ctx.addCookies([{ name: "sb-localhost-auth-token", value: "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url"), domain: "localhost", path: "/" }]);
  }
  return ctx;
}

async function grab(p, trans) {
  return p.evaluate((trans) => {
    // Copy live form values into attributes so the snapshot shows them.
    for (const el of document.querySelectorAll("input, textarea, select")) {
      if (el.tagName === "TEXTAREA") el.textContent = el.value;
      else if (el.tagName === "SELECT") for (const o of el.options) o.toggleAttribute("selected", o.selected);
      else if (el.type === "checkbox" || el.type === "radio") el.toggleAttribute("checked", el.checked);
      else if (el.type !== "hidden" && el.type !== "file") el.setAttribute("value", el.value);
    }
    const root = document.body.cloneNode(true);
    root.querySelectorAll("script, noscript, template, next-route-announcer, link, style, iframe, [hidden], input[type=hidden]").forEach((e) => e.remove());
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_COMMENT);
    const comments = [];
    while (walker.nextNode()) comments.push(walker.currentNode);
    comments.forEach((c) => c.remove());
    root.querySelectorAll("audio").forEach((a) => { a.removeAttribute("src"); a.querySelectorAll("source").forEach((s) => s.remove()); });
    const clean = (t) => (t || "").trim().replace(/\s+/g, " ");
    // Buttons that move to another screen become links (the canvas follows links in Play).
    root.querySelectorAll("button").forEach((btn) => {
      const target = trans[clean(btn.innerText || btn.textContent)];
      if (!target) return;
      const a = document.createElement("a");
      for (const at of btn.attributes) if (!["type", "disabled", "onclick", "name", "value", "form"].includes(at.name)) a.setAttribute(at.name, at.value);
      a.setAttribute("href", `@@${target}@@`);
      while (btn.firstChild) a.appendChild(btn.firstChild);
      btn.replaceWith(a);
    });
    // Forms would submit and leave the canvas: keep them as plain boxes.
    root.querySelectorAll("form").forEach((f) => {
      const d = document.createElement("div");
      for (const at of f.attributes) if (["class", "style"].includes(at.name)) d.setAttribute(at.name, at.value);
      while (f.firstChild) d.appendChild(f.firstChild);
      f.replaceWith(d);
    });
    root.querySelectorAll("button").forEach((btn) => btn.setAttribute("type", "button"));
    return { html: root.innerHTML, height: Math.ceil(document.documentElement.scrollHeight), title: document.title };
  }, trans);
}

const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const metaPath = `${OUT}/meta.json`;
const meta = ONLY && fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : {};
for (const dev of ["pc", "phone"]) {
  for (const s of S) {
    if (dev === "phone" && !PHONE_KEYS.includes(s.key)) continue;
    if (ONLY && !ONLY.includes(`${dev}-${s.key}`)) continue;
    const ctx = await ctxFor(s.who, dev === "pc" ? PC : PHONE);
    const p = await ctx.newPage();
    await p.goto(`http://localhost:3000${s.url}`, { waitUntil: "networkidle" });
    if (s.act) await s.act(p);
    await p.waitForTimeout(300);
    const r = await grab(p, s.trans ?? {});
    const name = `${dev}-${s.key}`;
    fs.writeFileSync(`${OUT}/${name}.html`, r.html);
    meta[name] = { key: s.key, dev, height: r.height, who: s.who, url: s.url };
    console.log(name, r.height, r.html.length);
    await ctx.close();
  }
}
// The phone sign-in approval screen (after a computer asked for a link).
if (!ONLY || ONLY.includes("phone-approve")) {
  const pc = await ctxFor("anon", PC);
  const pp = await pc.newPage();
  await pp.goto("http://localhost:3000/login");
  await pp.fill("input[type=email]", "emma@demo.test");
  await pp.getByRole("button", { name: "Email me a link" }).click();
  await pp.getByTestId("link-code").waitFor();
  const ph = await ctxFor("emma", PHONE);
  const p = await ph.newPage();
  const res = await p.goto("http://localhost:3000/api/auth/link/pending");
  const { pending } = await res.json();
  await p.goto(`http://localhost:3000/auth/approve?id=${pending.id}&next=%2Fhome`, { waitUntil: "networkidle" });
  const r = await grab(p, { "Sign in the other browser": "approved", "It wasn't me": "home", Skip: "home" });
  fs.writeFileSync(`${OUT}/phone-approve.html`, r.html);
  meta["phone-approve"] = { key: "approve", dev: "phone", height: r.height };
  console.log("phone-approve", r.height);
  await p.getByLabel("Number shown on the other screen").fill(await pp.getByTestId("link-code").textContent());
  await p.getByRole("button", { name: "Sign in the other browser" }).click();
  await p.getByText("Done.").waitFor();
  const r2 = await grab(p, {});
  fs.writeFileSync(`${OUT}/phone-approved.html`, r2.html);
  meta["phone-approved"] = { key: "approved", dev: "phone", height: r2.height };
  console.log("phone-approved", r2.height);
}
// The final test, as Mia (who meets every requirement for N5): home → intro → test → passed.
if (!ONLY || ONLY.includes("pc-rankIntro")) {
  const KEY = [1, 2, 0, 3, 1, 2, 0, 3, 1, 0];
  const ctx = await ctxFor("mia", PC);
  const p = await ctx.newPage();
  const save = async (key, trans = {}) => {
    const r = await grab(p, trans);
    fs.writeFileSync(`${OUT}/pc-${key}.html`, r.html);
    meta[`pc-${key}`] = { key, dev: "pc", height: r.height, who: "mia" };
    console.log(`pc-${key}`, r.height);
  };
  await p.goto("http://localhost:3000/home", { waitUntil: "networkidle" });
  await save("roadmapReady", { Lives: "miaLives" });
  await p.getByRole("button", { name: /^Lives to do/ }).click();
  await p.waitForTimeout(200);
  await save("miaLives", { Lives: "roadmapReady" });
  await p.goto("http://localhost:3000/rank-test", { waitUntil: "networkidle" });
  await save("rankIntro", { "Start the test": "rankTest" });
  await p.getByRole("button", { name: "Start the test" }).click();
  await p.waitForSelector("main ol > li label");
  const qs = p.locator("main ol > li");
  for (let i = 0; i < KEY.length; i++) await qs.nth(i).locator("label").nth(KEY[i]).click();
  await p.waitForTimeout(300);
  await save("rankTest", { Submit: "rankPassed" });
  await p.getByRole("button", { name: /^Submit/ }).click();
  await p.waitForURL(/rank-test\/result/);
  await p.waitForLoadState("networkidle");
  await save("rankPassed");
  await ctx.close();
}
fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify(meta, null, 1));
await b.close();
