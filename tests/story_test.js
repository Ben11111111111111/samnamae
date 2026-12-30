// ✏️ 식 세우기(서술형) 화면 테스트: 단계별 풀이 · 도움말 · 답안 카드 · 다시 풀기 · 단계 올리기 · 아빠 화면
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const TW = fs.readFileSync(path.join(__dirname, "..", "..", "pqrs-admin", "tests", "browser", "vendor", "tailwind.global.js"), "utf8");
const FAKE = fs.readFileSync(path.join(__dirname, "fake_supabase.js"), "utf8");
const SHOTS = path.join(__dirname, "shots"); fs.mkdirSync(SHOTS, { recursive: true });
const T0 = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

(async () => {
  const browser = await chromium.launch({ args: ["--mute-audio"] }); let fails = 0;
  const ok = (c, m) => { console.log((c ? "✅ " : "❌ ") + m); if (!c) fails++; };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith("https://cdn.tailwindcss.com")) return route.fulfill({ contentType: "application/javascript", body: TW });
    if (u.includes("supabase-js")) return route.fulfill({ contentType: "application/javascript", body: FAKE });
    if (u.startsWith("http://sn.test/")) {
      const f = decodeURIComponent(u.slice("http://sn.test/".length).split("?")[0]) || "index.html";
      if (f === "config.js") return route.fulfill({ contentType: "application/javascript", body: 'window.SN_CONFIG={url:"https://fake.supabase.co",key:"anon"};window.SN_NO_SW=true;' });
      if (fs.existsSync(path.join(ROOT, f))) return route.fulfill({ contentType: f.endsWith(".html") ? "text/html" : "application/javascript", body: fs.readFileSync(path.join(ROOT, f)) });
    }
    return route.fulfill({ status: 204, body: "" });
  });
  // 가족 폰, 초4 아이 한 명. 새로고침해도 가짜 DB가 남도록 sessionStorage 에 보관
  await ctx.addInitScript(() => {
    const s = sessionStorage.getItem("__db");
    if (s) { const v = JSON.parse(s); window.FAKE_DB = v.db; window.FAKE_USERS = v.users; window.FAKE_FAMILY = v.family; window.FAKE_PARENTS = v.parents; return; }
    window.FAKE_USERS = { "family@samnamae.example.com": { id: "fam", password: "x" }, "dad@x": { id: "dad", password: "x" } };
    window.FAKE_FAMILY = ["fam"]; window.FAKE_PARENTS = ["dad"];
    window.FAKE_DB = {
      kids: [{ id: 1, name: "김두리", grade: 3, sort: 0, created_at: new Date().toISOString() }],
      kid_settings: [{ kid_id: 1, en_book: "builtin:4", en_per_day: 10, math_kinds: ["times", "add3"], math_count: 10, read_on: true, rest_days: "", show_hangul: true }],
      family_settings: [{ id: 1, pt_subject: 1, pt_bonus: 1, goal: 50, gift_note: "", extra_cap: 3, miss_ok_pct: 10, gift_won: 2000 }],
      tasks: [], points: [], study_log: [], game_scores: [], wrong_notes: [], practice_log: [],
    };
    localStorage.setItem("fake_sess", "family@samnamae.example.com"); localStorage.setItem("sn_kid", "1");
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  page.on("dialog", d => d.accept());
  const text = () => page.evaluate(() => document.body.innerText);
  const shot = n => page.screenshot({ path: path.join(SHOTS, n + ".png") });
  const db = () => page.evaluate(() => window.FAKE_DB);
  const W = ms => page.waitForTimeout(ms); let t = "";
  // 앱을 껐다 켜기 (DB는 그대로)
  const reopen = async () => {
    await page.evaluate(() => sessionStorage.setItem("__db", JSON.stringify({ db: FAKE_DB, users: FAKE_USERS, family: FAKE_FAMILY, parents: FAKE_PARENTS })));
    await page.reload(); await W(900);
  };

  // 지금 단계에 바른 답 / 틀린 답 넣기 (진짜 버튼을 눌러요)
  const act = bad => page.evaluate(bad => {
    const p = SQ.p, step = SQ.steps[SQ.i], s = p.stages[step.s], X = SN_STORY, q = c => [...document.querySelectorAll(c)];
    const typeEq = e => { q(".stKey").find(b => b.textContent === "지움").click(); for (const c of e) q(".stKey").find(b => b.textContent === c).click(); document.getElementById("stOk").click(); };
    if (step.t === "op") { const i = OPS.findIndex((o, i) => (o[0] === s.op) !== bad && !SQ.off.includes(i)); q(".stOpt")[i].click(); }
    else if (["ask", "plan", "why"].includes(step.t)) { const r = step.t === "why" ? s.why : X.options(p, step)[0]; q(".stOpt")[SQ.opts.findIndex((o, i) => (o === r) !== bad && !SQ.off.includes(i))].click(); }
    else if (step.t === "fill") {
      const ord = bad ? [s.b, s.a] : [s.a, s.b];
      ord.forEach(n => { const b = q(".stChip").find(b => b.textContent === String(n) && !b.disabled); b.click(); });
      document.getElementById("stOk").click();
    } else if (step.t === "eq") typeEq(bad ? `${s.a}${s.op === "+" ? "−" : "+"}${s.b}` : `${s.a}${s.op}${s.b}`);
    else { document.getElementById("stA").value = s.ans + (bad ? 1 : 0); if (s.r) document.getElementById("stR").value = s.r; document.getElementById("stOk").click(); }
    return step.t;
  }, !!bad);
  const solve = async () => { for (let k = 0; k < 12 && !(await page.evaluate(() => SQ.end)); k++) await act(false); };
  const isStory = () => page.evaluate(() => curProb().fmt === "story");
  const opOk = async () => { await page.evaluate(() => { document.getElementById("mv").value = curProb().ans; mathSubmit(); }); await W(620); };
  const next = () => page.evaluate(() => document.getElementById("stNextBtn").click());
  // 원하는 식 세우기 문제를 바로 띄우기
  const put = (kind, lv, mode, extra) => page.evaluate(([k, l, m, e]) => { MA.probs[MA.cur] = SN_STORY.make(k, 3, l, m, e); renderMath(); }, [kind, lv, mode, extra]);
  const openMath = async () => { await page.click("#todayList button:nth-child(2)"); await W(300); };

  await page.goto("http://sn.test/index.html"); await W(1000);
  t = await text();
  ok(/식 세우기 3문제 \+ 연산 7문제/.test(t), "홈: 10문제 중 식 세우기 3문제");
  await openMath();
  ok(await page.evaluate(() => MA.probs.length === 10 && MA.probs.filter(p => p.fmt === "story").length === 3 && MA.probs.filter(p => p.fmt === "story").every(p => p.lv === 1 && p.mode === "guide")), "초3은 1단계(하나씩 따라 하기)부터");
  while (!(await isStory())) await opOk();

  // ---------- 1단계: 구하는 것 → 셈 → 식 → 답 ----------
  await put("st_sub", 1, "guide");
  t = await text();
  ok(/식 세우기 1단계 하나씩 따라 하기/.test(t) && /무엇을 구해야 할까요/.test(t), "1단계 첫 질문: 무엇을 구해야 할까요?");
  await shot("40_story_ask");
  await act(true); t = await text();
  ok(/💡/.test(t) && /마지막 문장을 다시 읽어/.test(t) && await page.evaluate(() => SQ.i === 0), "틀리면 도움말, 그 자리에서 다시");
  await act(false);
  ok(/구하는 것:/.test(await text()) && /어떤 셈을 할까요/.test(await text()), "맞히면 다음 단계 (어떤 셈)");
  await act(true); ok(/💡.*줄어들/.test(await text()), "셈이 틀리면 까닭을 떠올리는 도움말");
  await W(400); await shot("41_story_op");
  await act(true); ok(/👉/.test(await text()) && await page.evaluate(() => SQ.shown), "두 번 틀리면 답을 보여 주고 따라 하게");
  await act(false);
  ok(/알맞은 수를 눌러/.test(await text()), "식 채우기");
  await shot("42_story_fill");
  await act(true); ok(/큰 수\(전체\)를 앞에/.test(await text()), "빼기 순서가 바뀌면 도움말");
  await act(false); await shot("43_story_calc");
  await act(true); ok(/식은 맞았어요! 계산만/.test(await text()), "계산만 틀리면 식은 맞았다고 알려 줌");
  await act(false); t = await text();
  ok(/끝까지 해냈어요/.test(t) && /\[풀이\]/.test(t) && /\[답\]/.test(t) && /한 번 더 연습해요/.test(t), "끝나면 서술형 답안 카드");
  await W(400); await shot("44_story_card");
  ok(await page.evaluate(() => MA.first[MA.cur] === false && MA.wrongNow.includes(MA.cur) && MA.sl.op[0] === 0 && MA.sl.op[1] === 1), "답을 보고 한 문제는 끝에 한 번 더 + 막힌 단계 기록");
  await next(); await W(100);

  // 앱을 껐다 켜도 이어서
  const left = await page.evaluate(() => MA.queue.length);
  await reopen(); await openMath();
  ok(await page.evaluate(n => MA.queue.length === n && MA.wrongNow.length === 1 && !!MA.sl.op, left), "껐다 켜도 이어서 (막힌 단계 기록도 그대로)");

  // ---------- 3단계: 식 혼자 쓰기 / 5단계: 두 번 계산 ----------
  while (!(await isStory())) await opOk();
  await put("st_share", 3, "free"); await shot("45_story_eq");
  ok(/식을 써 보세요/.test(await text()) && (await page.$$(".stKey")).length === 16, "3단계: 숫자판으로 식을 혼자 씀");
  await page.evaluate(() => { const s = SQ.p.stages[0]; SQ.e = `${s.b}÷${s.a}`; stSubmit(); });
  ok(/나누기는 전체 수를 앞에/.test(await text()), "나누기 순서가 바뀌면 알려 줌");
  await act(false); await act(false);
  ok(/왜 이 식을 세웠나요/.test(await text()), "3단계: 까닭 고르기"); await shot("46_story_why");
  await act(false); ok(await page.evaluate(() => SQ.end && !SQ.shown && !MA.wrongNow.includes(MA.cur) && MA.first[MA.cur] === false), "도움말만 보고 해내면 다시 풀지는 않음");
  await put("st2_addsub", 4, "half");
  ok(/무엇을 먼저 구해야/.test(await text()), "4단계: 먼저 구할 것 정하기"); await shot("47_story_plan");
  await solve(); ok(/\[풀이 1\]/.test(await text()) && /\[풀이 2\]/.test(await text()), "두 번 계산: 풀이 두 줄"); await shot("48_story_two");
  for (const k of await page.evaluate(() => Object.keys(SN_STORY.KINDS))) for (const m of ["guide", "half", "free"]) { await put(k, 5, m, m === "free"); await solve(); if (!(await page.evaluate(() => SQ.end && !SQ.wrong))) ok(false, `끝까지 풀림 ${k} ${m}`); }
  ok(true, "모든 종류 × 도움 3가지를 화면에서 끝까지 풀어 봄");
  const wide = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  ok(wide, "휴대폰 화면에서 옆으로 넘치지 않음");
  await next(); await W(100);

  // 끝까지
  for (let k = 0; k < 30 && !/다시 풀어요/.test(await text()); k++) { if (await isStory()) { await solve(); await next(); await W(60); } else await opOk(); }
  ok(/틀린 문제 1개를 다시 풀어요/.test(await text()), "끝에 다시 풀 문제 1개");
  const q0 = await page.evaluate(() => MA.probs[MA.queue[0]].q);
  await page.evaluate(() => nextMath()); ok(await page.evaluate(q => curProb().q !== q && curProb().fmt === "story", q0), "다시 풀기는 새 이야기로");
  await act(true); await act(true); await solve(); await next(); await W(700);
  t = await text(); await shot("49_story_result");
  ok(/처음에 8 \/ 10 맞힘/.test(t) && /식 세우기 1단계|식 세우기 .단계 · 한 번에 1 \/ 3/.test(t), "결과: 처음에 8/10, 식 세우기 1/3 (다시 풀기는 한 번만)");
  let D = await db(); const done = D.tasks.find(x => x.subject === "math" && x.day === T0);
  ok(done.status === "done" && done.detail.story.r === 1 && done.detail.story.n === 3 && done.detail.story.st.ask[1] >= 1, "기록 저장 " + JSON.stringify(done.detail.story));

  // ---------- 단계 올리기: 2번 잘한 뒤 오늘도 잘하면 2단계 ----------
  await page.evaluate(() => { const x = FAKE_DB.tasks.find(x => x.subject === "math" && x.day === today()); Object.assign(x, { status: "todo", detail: null, done_at: null });
    FAKE_DB.tasks.push({ id: 9001, kid_id: 1, day: addDays(today(), -1), subject: "math", spec: { kinds: ["times"], count: 10, story: 30 }, status: "done", done_at: new Date(Date.now() - 86400e3).toISOString(), score: 10, total: 10, detail: { kinds: { st_add: [3, 3] }, story: { lv: 1, r: 3, n: 3, up: 2, dn: 0, next: 1, st: { op: [3, 3], calc: [1, 3] } } } }); });
  await reopen(); await openMath();
  for (let k = 0; k < 12 && await page.evaluate(() => !document.getElementById("stResult")); k++) { if (await isStory()) { await solve(); await next(); await W(60); } else await opOk(); }
  await W(500); t = await text();
  ok(/2단계 '셈 고르고 식 채우기'로 올라가요/.test(t), "3번 이어서 잘하면 다음 단계로"); await shot("50_story_up");
  ok((await db()).tasks.find(x => x.subject === "math" && x.day === T0).detail.story.next === 2, "다음 단계 저장");

  // ---------- 아빠 화면 ----------
  await page.evaluate(async () => { localStorage.setItem("fake_sess", "dad@x"); await afterLogin(); }); await W(700);
  await page.evaluate(() => { S.pkid = 1; S.ptab = "weak"; renderParent(); }); t = await text();
  ok(/지금 2단계 셈 고르고 식 채우기/.test(t) && /어디에서 막히나/.test(t) && /계산하기/.test(t) && /✏️ 모두 더하기/.test(t), "아빠 약한 곳: 단계·막히는 곳·이야기 종류"); 
  await page.evaluate(() => document.getElementById("stParent").scrollIntoView()); await shot("51_story_parent");
  await page.evaluate(() => { S.ptab = "set"; renderParent(); });
  ok(await page.$eval("#sStory", e => e.value) === "30", "과제 설정: 비율 기본 30%");
  await page.selectOption("#sStory", "20"); await page.evaluate(() => saveSettings(1)); await W(300);
  ok((await db()).kid_settings[0].math_kinds.includes("story:20"), "비율 바꾸기 저장");
  ok(errs.length === 0, "오류 없음 " + errs.join(" | "));
  await browser.close(); console.log("실패: " + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error("❌ 테스트 중단: " + (e && e.stack || e)); process.exit(1); });
