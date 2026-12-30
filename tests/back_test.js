// 📱 휴대폰 뒤로가기: 앱이 꺼지지 않고 이전 화면으로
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
  const back = async () => { await page.evaluate(() => history.back()); await page.waitForTimeout(700); };
  const stillApp = async () => page.evaluate(() => location.href.startsWith("http://sn.test/") && !!document.getElementById("app"));
  await page.goto("http://sn.test/index.html"); await page.waitForTimeout(900);
  await page.mouse.click(5, 300); await page.waitForTimeout(100);

  // 과제 → 뒤로 → 홈
  await page.click("#todayList button:nth-child(2)"); await page.waitForTimeout(400);
  ok(await page.evaluate(() => S.mode) === "task", "수학 과제 화면 열림");
  await back();
  ok(await stillApp() && /김두리, 안녕/.test(await text()), "과제에서 뒤로 → 홈 (앱 안 꺼짐)");

  // 놀이터 → 게임 → 뒤로 → 놀이터 → 뒤로 → 홈
  await page.click("#playBtn"); await page.waitForTimeout(400);
  await page.evaluate(() => startGame("rocket")); await page.waitForTimeout(400);
  ok(await page.evaluate(() => S.mode) === "game", "로켓 게임 열림");
  await back();
  ok(/게임 놀이터/.test(await text()) && await page.evaluate(() => S.mode) === "play", "게임에서 뒤로 → 놀이터");
  await page.mouse.click(5, 700); await back();
  ok(/김두리, 안녕/.test(await text()), "놀이터에서 뒤로 → 홈");

  // 게임 끝 결과 화면 → 뒤로 → 놀이터
  await page.click("#playBtn"); await page.waitForTimeout(400);
  await page.evaluate(() => startGame("rocket")); await page.waitForTimeout(400);
  const ch = await page.evaluate(() => [...document.querySelectorAll(".rkBtn")].findIndex(b => b.textContent === G.cur));
  await page.locator(".rkBtn").nth(ch).click(); await page.waitForTimeout(450);
  await page.evaluate(() => endGame()); await page.waitForTimeout(500);
  ok(await page.evaluate(() => S.mode) === "result", "게임 결과 화면");
  await back();
  ok(/게임 놀이터/.test(await text()), "결과에서 뒤로 → 놀이터");
  await page.mouse.click(5, 700); await back();

  // 홈에서 뒤로 → 앱은 그대로, "한 번 더 누르면 닫혀요" 안내
  await page.mouse.click(5, 300); await back();
  ok(await stillApp() && /김두리, 안녕/.test(await text()) && /한 번 더 누르면 앱이 닫혀요/.test(await text()), "홈에서 뒤로 → 닫힘 안내만 (홈 그대로)");
  await page.waitForTimeout(2300);
  ok(await page.evaluate(() => NAV.armed), "2초 지나면 다시 뒤로가기 막기 켜짐");

  // 아빠 화면: 다른 탭 → 뒤로 → 오늘 탭
  await page.evaluate(async () => { localStorage.setItem("fake_sess", "dad@x"); FAKE_USERS["dad@x"] = { id: "dad", password: "x" }; await afterLogin(); }); await page.waitForTimeout(600);
  await page.locator("button", { hasText: "달력" }).first().click(); await page.waitForTimeout(300);
  ok(await page.evaluate(() => S.ptab) === "cal", "아빠 달력 탭");
  await back();
  ok(await stillApp() && await page.evaluate(() => S.ptab) === "today", "아빠 화면 다른 탭에서 뒤로 → 오늘 탭");

  ok(errs.length === 0, "오류 없음 " + errs.join(" | "));
  await browser.close(); console.log("실패: " + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error("❌ 테스트 중단: " + (e && e.stack || e)); process.exit(1); });
