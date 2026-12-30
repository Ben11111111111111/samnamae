// 🎮 게임 놀이터 + ⏱️ 공부시간 테스트 (가족 폰으로 아이 한 명 골라 들어간 상태에서 시작)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const TW = fs.readFileSync(path.join(__dirname, "..", "..", "pqrs-admin", "tests", "browser", "vendor", "tailwind.global.js"), "utf8");
const FAKE = fs.readFileSync(path.join(__dirname, "fake_supabase.js"), "utf8");
const SHOTS = path.join(__dirname, "shots"); fs.mkdirSync(SHOTS, { recursive: true });
const KST = () => new Date(Date.now() + 9 * 3600e3);
const T0 = KST().toISOString().slice(0, 10);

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
  // 가족 계정으로 로그인, 초4 아이 한 명, 기본 설정
  await ctx.addInitScript(T => {
    if (window.FAKE_DB) return;
    window.FAKE_USERS = { "family@samnamae.example.com": { id: "fam", password: "x" } };
    window.FAKE_FAMILY = ["fam"]; window.FAKE_PARENTS = ["dad"];
    window.FAKE_DB = {
      kids: [{ id: 1, name: "김두리", grade: 4, sort: 0, created_at: new Date().toISOString() }],
      kid_settings: [{ kid_id: 1, en_book: "builtin:4", en_per_day: 10, math_kinds: ["mul32", "div32r", "fracadd", "decaddsub", "story:0"], math_count: 20, read_on: true, rest_days: "" }],
      family_settings: [{ id: 1, pt_subject: 1, pt_bonus: 1, goal: 50, gift_note: "" }],
      tasks: [], points: [], study_log: [], game_scores: [],
    };
    localStorage.setItem("fake_sess", "family@samnamae.example.com"); localStorage.setItem("sn_kid", "1");
  }, T0);
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  page.on("dialog", d => d.accept());
  const text = () => page.evaluate(() => document.body.innerText);
  const shot = n => page.screenshot({ path: path.join(SHOTS, n + ".png") });
  const db = () => page.evaluate(() => window.FAKE_DB);
  await page.goto("http://sn.test/index.html"); await page.waitForTimeout(900);
  let t = await text();
  ok(/김두리, 안녕/.test(t) && /게임 놀이터/.test(t) && /공부 레벨 1/.test(t) && /새싹/.test(t), "아이 홈: 공부 레벨(새싹) + 게임 놀이터 버튼");
  await shot("20_home_play");

  // ⏱️ 공부시간: 과제 화면에서 누르고 있으면 쌓이고, 홈에서는 안 쌓임
  await page.waitForTimeout(2500);
  ok(await page.evaluate(() => ST.pend) === 0, "홈 화면에서는 공부시간 안 셈");
  await page.click("#todayList button:nth-child(2)"); await page.waitForTimeout(300);   // 수학 과제
  for (let i = 0; i < 4; i++) { await page.mouse.click(5, 300); await page.waitForTimeout(1000); }
  const pend = await page.evaluate(() => ST.pend);
  ok(pend >= 3, "과제 화면에서 누르고 있으면 공부시간 셈 (" + pend + "초)");
  await page.evaluate(() => { ST.lastAct = Date.now() - 100000; }); const p1 = await page.evaluate(() => ST.pend); await page.waitForTimeout(2200);
  ok(await page.evaluate(() => ST.pend) === p1, "90초 넘게 아무것도 안 누르면 멈춤");
  await page.evaluate(() => backHome()); await page.waitForTimeout(600);
  let sl = (await db()).study_log.find(r => r.kid_id === 1 && r.day === T0);
  ok(sl && sl.secs >= 3 && sl.game_secs === 0, "홈으로 나오면 저장 (공부 " + (sl && sl.secs) + "초)");

  // 🎮 놀이터
  await page.click("#playBtn"); await page.waitForTimeout(400);
  t = await text();
  ok(/단어 풍선 터뜨리기/.test(t) && /수학 로켓/.test(t) && /짝 맞추기/.test(t) && /철자 블록/.test(t) && /오늘 보상 0\/4/.test(t), "놀이터: 게임 4개 + 오늘 보상 0/4");
  await shot("21_playground");

  // 🎈 풍선: 맞는 풍선 9번 (1번 틀림)
  await page.evaluate(() => startGame("pop")); await page.waitForTimeout(700);
  await shot("22_pop");
  for (let i = 0; i < 10; i++) {
    const idx = await page.evaluate(w => { const i = G.choices.indexOf(G.cur); return w ? (i + 1) % G.choices.length : i; }, i === 3);
    await page.locator("#popSky .balloon").nth(idx).click({ force: true });
    await page.waitForTimeout(i === 3 ? 100 : 550);
  }
  const popState = await page.evaluate(() => ({ right: G.right, wrong: G.wrong, score: G.score }));
  ok(popState.right === 9 && popState.wrong === 1, "풍선: 9개 맞히고 1개 틀림 (" + JSON.stringify(popState) + ")");
  await page.evaluate(() => endGame()); await page.waitForTimeout(700);
  t = await text();
  ok(/성공!/.test(t) && /새 최고 점수/.test(t) && /\+0\.25P 받았어요/.test(t), "풍선 성공 → 최고 점수 + 0.25P");
  await shot("23_result");
  let D = await db();
  ok(D.game_scores.length === 1 && D.game_scores[0].game === "pop" && D.game_scores[0].cleared, "게임 점수 저장");

  // 🚀 로켓: 8개 맞히기
  await page.evaluate(() => startGame("rocket")); await page.waitForTimeout(500);
  await shot("24_rocket");
  for (let i = 0; i < 8; i++) {
    const ch = await page.evaluate(() => [...document.querySelectorAll(".rkBtn")].findIndex(b => b.textContent === G.cur));
    const nb = await page.evaluate(() => new Set([...document.querySelectorAll(".rkBtn")].map(b => b.textContent)).size);
    if (i === 0 || ch < 0 || nb !== 4) ok(ch >= 0 && nb === 4, "로켓: 보기 4개 (정답 포함, 겹치지 않음)");
    await page.locator(".rkBtn").nth(ch).click(); await page.waitForTimeout(450);
  }
  ok(await page.evaluate(() => G.right) === 8, "로켓: 8개 맞힘");
  await page.evaluate(() => endGame()); await page.waitForTimeout(600);
  ok(/성공!/.test(await text()), "로켓 성공");

  // 🃏 짝 맞추기: 다 맞추기
  await page.evaluate(() => startGame("match")); await page.waitForTimeout(500);
  await shot("25_match");
  for (let id = 0; id < 6; id++) {
    const [a, b] = await page.evaluate(i => G.cards.map((c, k) => c.id === i ? k : -1).filter(k => k >= 0), id);
    await page.evaluate(k => matchTap(k), a); await page.evaluate(k => matchTap(k), b); await page.waitForTimeout(250);
  }
  await page.waitForTimeout(900);
  ok(/성공!/.test(await text()), "짝 맞추기: 6쌍 다 맞추면 성공");

  // 🧩 철자: 5단어 (힌트 1번)
  await page.evaluate(() => startGame("spell")); await page.waitForTimeout(500);
  await shot("26_spell");
  for (let w = 0; w < 5; w++) {
    if (w === 0) await page.evaluate(() => spellHint());
    for (;;) {
      const k = await page.evaluate(() => { if (!G || G.locked) return -2; const need = G.w.en.toLowerCase()[G.pos]; return G.tiles.findIndex(t => !t.used && t.ch === need); });
      if (k < 0) break;
      await page.evaluate(k => spellTap(k), k);
    }
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(500);
  ok(/성공!/.test(await text()), "철자 블록: 5단어 완성하면 성공");

  // 보상은 하루 4번까지
  D = await db();
  const rw = D.points.filter(p => /^게임 성공 보상/.test(p.reason));
  ok(rw.length === 4 && rw.reduce((a, p) => a + p.amount, 0) === 1, "게임 보상 4번 = 1P");
  await page.evaluate(() => startGame("match")); await page.waitForTimeout(300);
  for (let id = 0; id < 6; id++) { const [a, b] = await page.evaluate(i => G.cards.map((c, k) => c.id === i ? k : -1).filter(k => k >= 0), id); await page.evaluate(k => matchTap(k), a); await page.evaluate(k => matchTap(k), b); await page.waitForTimeout(200); }
  await page.waitForTimeout(1000);
  D = await db();
  ok(D.points.filter(p => /^게임 성공 보상/.test(p.reason)).length === 4 && /오늘 게임 보상은 다 받았어요/.test(await text()), "5번째 성공은 보상 없음 (하루 1P까지)");

  // 게임 시간도 공부시간 (게임 시간 따로)
  await page.evaluate(() => openPlayground()); await page.waitForTimeout(300);
  D = await db(); sl = D.study_log.find(r => r.kid_id === 1 && r.day === T0);
  ok(sl.game_secs > 0 && sl.secs > sl.game_secs, `게임 시간도 공부시간에 들어감 (공부 ${sl.secs}초 중 게임 ${sl.game_secs}초)`);

  // 레벨: 누적 4시간이면 🌳 나무
  await page.evaluate(() => { FAKE_DB.study_log.push({ kid_id: 1, day: "2026-01-01", secs: 4 * 3600, game_secs: 0 }); });
  await page.evaluate(async () => { await loadStudy(1); await leavePlayground(); }); await page.waitForTimeout(500);
  ok(/나무/.test(await text()) && /누적 4시간/.test(await text()), "누적 4시간 → 레벨 3 🌳 나무");
  await shot("27_home_level");

  // 아빠 화면에 공부시간
  await page.evaluate(async () => { localStorage.setItem("fake_sess", "dad@x"); FAKE_USERS["dad@x"] = { id: "dad", password: "x" }; await afterLogin(); }); await page.waitForTimeout(600);
  ok(/⏱️ 오늘 공부/.test(await text()) && /누적 4시간/.test(await text()), "아빠 오늘 화면: 오늘·누적 공부시간");
  await shot("28_parent_study");

  ok(errs.length === 0, "오류 없음 " + errs.join(" | "));
  await browser.close(); console.log("실패: " + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error("❌ 테스트 중단: " + (e && e.stack || e)); process.exit(1); });
