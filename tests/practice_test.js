// 💾 풀던 곳 이어 하기 · 한글 발음 · 보기마다 소리 · 📒 오답노트 · 💪 더 풀기 · ✏️ 연습장 · 분수 테스트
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
      kids: [{ id: 1, name: "김두리", grade: 4, sort: 0, created_at: new Date().toISOString() }],
      kid_settings: [{ kid_id: 1, en_book: "builtin:4", en_per_day: 10, math_kinds: ["mul32", "fracadd", "story:0"], math_count: 5, read_on: true, rest_days: "", show_hangul: true }],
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
  // 수학 답 넣기 (wrong=true면 틀린 답)
  const fillMath = wrong => page.evaluate(w => {
    const p = S.mode === "px" ? PX.q.p : curProb();
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = String(v); };
    if (p.fmt === "divr") { set("mq", p.ans.q + (w ? 1 : 0)); set("mr", p.ans.r); }
    else if (p.fmt === "pick") set("mv", w ? p.opts.find(o => o !== p.ans) : p.ans);
    else if (p.form === "mixed") { set("mw", Math.floor(p.ans.n / p.ans.d)); set("mn", p.ans.n % p.ans.d + (w ? 1 : 0)); set("md", p.ans.d); }
    else if (p.form === "improper") { set("mn", p.ans.n + (w ? 1 : 0)); set("md", p.ans.d); }
    else if (p.fmt === "frac") { if (p.ans.d === 1) set("mw", p.ans.n + (w ? 1 : 0)); else { set("mn", p.ans.n + (w ? 1 : 0)); set("md", p.ans.d); } }
    else set("mv", w ? String(Number(p.ans) + 1) : String(p.ans));
  }, !!wrong);

  await page.goto("http://sn.test/index.html"); await W(1000);
  ok(await page.$("#moreBtn") !== null && /더 풀기 · 오답노트/.test(await text()), "홈: 💪 더 풀기 · 오답노트 버튼");
  await shot("30_home_more");

  // 🧩 철자 문제 풀기: 글자 블록을 실제로 눌러서 (wrong 이면 틀린 글자 n번 먼저)
  const solveSpell = async (ref, tap, wrong = 0) => {
    for (let m = 0; m < wrong; m++) await page.evaluate(([r, f]) => { const Q = (0, eval)(r), need = Q.w.en.toLowerCase()[Q.pos], k = Q.tiles.findIndex(x => !x.used && x.ch !== need); if (k >= 0) window[f](k); }, [ref, tap]);
    for (let s = 0; s < 20; s++) {
      const k = await page.evaluate(r => { const Q = (0, eval)(r); if (Q.done) return -1; const need = Q.w.en.toLowerCase()[Q.pos]; return Q.tiles.findIndex(x => !x.used && x.ch === need); }, ref);
      if (k < 0) break; await page.click(`#spTiles button[data-k="${k}"]`);
    }
  };
  // ---------- 🔤 영어: 한글 발음 + 보기마다 소리 + 시험 이어 하기 ----------
  await page.click("#todayList button:nth-child(1)"); await W(900);
  const w0 = await page.evaluate(() => ({ en: E.list[0].en, hg: SN_HANGUL[E.list[0].en.toLowerCase()] }));
  ok(w0.hg && (await text()).includes(`[${w0.hg}]`), `단어 카드에 한글 발음 (${w0.en} [${w0.hg}])`);
  await shot("31_card_hangul");
  await page.evaluate(() => { E.seen = new Set(E.list.map((_, i) => i)); enStartTest(); }); await W(300);
  // 🧩 철자 맞추기 2~3문제 섞임 · 틀린 글자 1번까지는 정답
  const nSp = await page.evaluate(() => E.qs.filter(q => q.dir === "spell").length);
  ok(nSp >= 2 && nSp <= 3, `영어 시험 10문제 중 철자 맞추기 ${nSp}문제`);
  await page.evaluate(() => { const i = E.qs.findIndex(q => q.dir === "spell"); [E.qs[0], E.qs[i]] = [E.qs[i], E.qs[0]]; E.qi = 0; renderEn(); }); await W(300);
  ok(await page.$$eval("#spTiles button", b => b.length) === await page.evaluate(() => E.qs[0].w.en.length) && /글자를 차례대로/.test(await text()), "철자 문제: 뜻 보고 글자 블록 누르기");
  await page.evaluate(() => { const Q = E.qs[0], need = Q.w.en.toLowerCase()[0]; enSpellTap(Q.tiles.findIndex(x => x.ch !== need)); }); await W(100);
  await shot("32a_spell");
  await solveSpell("E.qs[E.qi]", "enSpellTap"); await W(200);
  ok(await page.evaluate(() => E.qs[0].done && E.qs[0].ok && E.qs[0].miss === 1) && /정답!/.test(await text()), "철자: 글자 1번 틀려도 끝까지 만들면 정답");
  await W(1000);
  // 모든 문제를 '영어 고르기'로 바꿔서 보기마다 🔊 확인
  await page.evaluate(() => { E.qs = E.list.map(w => { const pool = E.all; const others = shuffle(pool.filter(x => x.en !== w.en)).slice(0, 3).map(x => x.en); const choices = shuffle([w.en, ...others]); return { w, dir: "ko2en", prompt: w.ko, choices, ans: choices.indexOf(w.en) }; }); E.qi = 0; E.right = 0; E.wrong = []; renderEn(); }); await W(300);
  const nSpk = await page.evaluate(() => [...document.querySelectorAll("#choices button")].filter(b => b.textContent.includes("🔊")).length);
  ok(nSpk === 4, "영어 고르기 문제: 보기 4개마다 🔊 버튼 (" + nSpk + ")");
  await shot("32_test_speakers");
  for (let i = 0; i < 2; i++) { await page.evaluate(() => enAnswer(E.qs[E.qi].ans)); await W(700); }
  await reopen();
  await page.click("#todayList button:nth-child(1)"); await W(900);
  let st = await page.evaluate(() => ({ phase: E.phase, qi: E.qi, right: E.right }));
  ok(st.phase === "test" && st.qi === 2 && st.right === 2 && /시험 3번부터 이어서/.test(await text()), "앱을 껐다 켜도 영어 시험 3번부터 이어서 (" + JSON.stringify(st) + ")");
  await page.evaluate(() => enAnswer((E.qs[E.qi].ans + 1) % 4)); await W(1300);   // 1개 틀림
  for (let i = 0; i < 7; i++) { await page.evaluate(() => enAnswer(E.qs[E.qi].ans)); await W(600); }
  await W(500);
  let D = await db();
  ok(D.tasks.find(t => t.subject === "en").status === "done", "영어 9/10 통과");
  ok(D.wrong_notes.filter(n => n.subject === "en").length === 1, "틀린 영어 단어 → 오답노트");
  ok(await page.evaluate(() => !localStorage.getItem("sn_prog_" + E.t.id)), "끝나면 이어 하기 저장 지움");

  // ---------- 🔢 수학: 이어 하기 + 연습장 + 오답노트 ----------
  await page.evaluate(() => backHome()); await W(700);
  await page.click("#todayList button:nth-child(2)"); await W(500);
  for (let i = 0; i < 2; i++) { await fillMath(); await page.evaluate(() => mathSubmit()); await W(800); }
  // 연습장에 쓰기
  await page.evaluate(() => { if (!padIsOpen()) padToggle(); }); await W(200);
  const box = await page.locator("#pad").boundingBox();
  await page.mouse.move(box.x + 30, box.y + 40); await page.mouse.down(); await page.mouse.move(box.x + 120, box.y + 90, { steps: 6 }); await page.mouse.up(); await W(200);
  const padKey = await page.evaluate(() => "sn_pad:t" + MA.t.id + "_" + MA.cur);
  ok(await page.evaluate(k => { const v = JSON.parse(localStorage.getItem(k) || "null"); return v && v.s.length === 1 && v.s[0].p.length > 3; }, padKey), "✏️ 연습장에 쓴 것 자동 저장");
  await shot("33_math_pad");
  await reopen();
  await page.click("#todayList button:nth-child(2)"); await W(600);
  st = await page.evaluate(() => ({ left: MA.queue.length + 1, done: Object.keys(MA.first).length }));
  ok(st.done === 2 && st.left === 3 && /3번 문제부터 이어서/.test(await text()), "앱을 껐다 켜도 수학 3번 문제부터 이어서 (" + JSON.stringify(st) + ")");
  ok(await page.evaluate(() => PAD.strokes.length === 1), "다시 열어도 그 문제 연습장 그대로");
  await fillMath(true); await page.evaluate(() => mathSubmit()); await W(200); await page.evaluate(() => mathSubmit()); await W(300);   // 1개 틀림 → 다음
  for (let i = 0; i < 2; i++) { await fillMath(); await page.evaluate(() => mathSubmit()); await W(800); }
  if (/다시 풀기/.test(await text())) { await page.evaluate(() => nextMath()); await W(300); await fillMath(); await page.evaluate(() => mathSubmit()); await W(900); }
  D = await db();
  ok(D.tasks.find(t => t.subject === "math").status === "done", "수학 끝 (틀린 문제 다시 풀기까지)");
  ok(D.wrong_notes.filter(n => n.subject === "math").length === 1, "처음 틀린 수학 문제 → 오답노트");
  ok(await page.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith("sn_pad:t") || k.startsWith("sn_prog_" + MA.t.id))), "수학 끝나면 이어 하기·연습장 저장 지움");

  // ---------- 📖 국어: 고른 답 이어 하기 ----------
  await page.evaluate(() => backHome()); await W(700);
  await page.click("#todayList button:nth-child(3)"); await W(400);
  await page.evaluate(() => { readPick(0, 2); readPick(1, 1); }); await W(200);
  await reopen();
  await page.click("#todayList button:nth-child(3)"); await W(400);
  ok(await page.evaluate(() => RD.pick[0] === 2 && RD.pick[1] === 1), "국어: 앱을 껐다 켜도 고른 답 그대로");
  // 2개만 맞히면 안 끝나고, 틀린 문제는 정답을 안 보여 주고 다시 찾게
  const rAns = await page.evaluate(() => RD.P.questions.map(q => q.answer));
  await page.evaluate(a => { [0, 1, 2, 3].forEach(i => readPick(i, i < 2 ? a[i] : (a[i] + 1) % 4)); RD.t0 -= 61000; readSubmit(); }, rAns); await W(300);
  t = await text();
  ok(await page.evaluate(() => !RD.graded && RD.miss.join() === "2,3" && !(2 in RD.pick)) && /3개 이상 맞혀야 끝나요/.test(t) && /다시 생각해 봐요/.test(t) && !/정답은/.test(t), "국어 2/4: 안 끝남 · 틀린 문제만 다시 (정답은 안 보여 줌)");
  await shot("38a_read_retry");
  await page.evaluate(a => { readPick(2, a[2]); readPick(3, a[3]); readSubmit(); }, rAns); await W(200);
  ok(/초 뒤에 채점/.test(await text()), "국어 다시 채점도 잠깐 기다려야 해요");
  await page.evaluate(a => { readPick(2, a[2]); readPick(3, a[3]); RD.tTry -= 16000; readSubmit(); }, rAns); await W(500);
  D = await db();
  ok(D.tasks.find(t => t.subject === "read").status === "done" && D.tasks.find(t => t.subject === "read").score === 2, "국어: 고쳐서 통과 · 점수는 처음 채점(2/4)으로 기록");
  await page.evaluate(() => backHome()); await W(600);

  // ---------- 💪 더 풀기: 영어 10개 맞히면 1P ----------
  await page.click("#moreBtn"); await W(600);
  t = await text();
  ok(/영어 문제 풀기/.test(t) && /수학 문제 풀기/.test(t) && /오답노트/.test(t) && /틀린 영어 1개/.test(t) && /틀린 수학 1개/.test(t), "더 풀기 메뉴: 영어·수학·오답노트(영어 1·수학 1)");
  await shot("34_more_menu");
  await page.click("#pxEnBtn"); await W(500);
  await shot("35_px_en");
  const dirs = new Set();
  for (let i = 0; i < 10; i++) {
    const d = await page.evaluate(() => PX.q.dir); dirs.add(d);
    if (d === "spell") await solveSpell("PX.q", "pxSpellTap"); else await page.evaluate(() => pxAnswer(PX.q.ans));
    await W(1000);
  }
  D = await db();
  ok(D.points.some(p => p.reason === "더 풀기 보상 (1)" && p.amount === 1), "영어 10개 맞힘 → +1P");
  ok(D.practice_log.some(r => r.subject === "en" && r.right_n === 10 && r.total_n === 10), "아빠가 볼 수 있게 푼 문제 수 저장 (영어 10/10)");
  ok(dirs.size >= 2, "문제 종류 섞임 (" + [...dirs].join(",") + ")");
  await page.evaluate(() => history.back()); await W(600);
  ok(await page.evaluate(() => S.mode) === "more", "휴대폰 뒤로가기 → 더 풀기 메뉴");

  // ---------- 🍕 수학 분수만 모아서 ----------
  await page.selectOption("#pxKind", "frac"); await page.click("#pxMaBtn"); await W(500);
  const kinds = await page.evaluate(() => PX.kinds), allFrac = await page.evaluate(() => PX.kinds.every(k => /분수|약분/.test(SN_MATH.KINDS[k].label)));
  ok(kinds.length && allFrac && kinds.includes("frac3") && kinds.includes("fracadd") && !kinds.includes("fracaddd"), "분수만 모아서: 초3·초4 분수 (" + kinds.join(",") + ")");
  await shot("36_px_frac");
  await fillMath(true); await page.evaluate(() => pxMathSubmit()); await W(200);
  ok(/정답은/.test(await text()), "틀리면 정답 보여 줌");
  await page.evaluate(() => pxMathSubmit()); await W(300);
  for (let i = 0; i < 3; i++) { await fillMath(); await page.evaluate(() => pxMathSubmit()); await W(800); }
  ok(await page.evaluate(() => PX.right === 3 && PX.total === 4), "수학 더 풀기 4문제 (3개 맞힘)");
  // 10문제 중 7개만 맞히면 포인트 없음 (막 눌러서 모으기 막기)
  const nN0 = await page.evaluate(() => FAKE_DB.wrong_notes.length);
  for (let i = 0; i < 6; i++) {
    const w = i < 2;
    await fillMath(w); await page.evaluate(() => pxMathSubmit()); await W(w ? 200 : 800);
    if (w) { await page.evaluate(() => pxMathSubmit()); await W(300); }
  }
  ok(await page.evaluate(() => PX.total === 10 && PX.right === 7 && PX.bT === 0) && !(await db()).points.some(p => p.reason === "더 풀기 보상 (2)"), "더 풀기 10문제 중 7개: 포인트 없음 (8개 이상이어야)");
  await page.evaluate(n => { FAKE_DB.wrong_notes.splice(n); }, nN0);   // 아래 오답노트 개수 맞추려고 방금 틀린 2개는 빼요
  await page.evaluate(() => pxLeave()); await W(600);

  // ---------- 🍕 진분수·가분수·대분수 / 가분수↔대분수 ----------
  ok(await page.evaluate(() => ["fracname", "tomixed", "toimproper"].every(k => FRAC_KINDS().includes(k) && SN_MATH.KINDS[k].grade === 3)), "새 분수 문제 3종류 (초3, 분수만 모아서에도 들어감)");
  const nN1 = await page.evaluate(() => FAKE_DB.wrong_notes.length);
  await page.selectOption("#pxKind", "fracname"); await page.click("#pxMaBtn"); await W(500);
  t = await text();
  ok(/어떤 분수일까요\?/.test(t) && (await page.$$(".mPick")).length === 3 && !/어떤 분수일까요\? =/.test(t), "진분수·가분수·대분수 고르기 버튼 3개");
  await shot("36b_frac_name");
  const pAns = await page.evaluate(() => PX.q.p.ans);
  await page.click(`.mPick >> text=${pAns}`); await W(150);
  ok(/정답!/.test(await text()) && await page.evaluate(() => [...document.querySelectorAll(".mPick")].every(b => b.disabled)), "맞는 버튼 누르면 바로 정답 (" + pAns + ")");
  await W(700);
  const pBad = await page.evaluate(() => PX.q.p.opts.find(o => o !== PX.q.p.ans));
  await page.click(`.mPick >> text=${pBad}`); await W(200);
  ok(new RegExp("정답은 " + await page.evaluate(() => PX.q.p.ans)).test(await text()), "틀린 버튼 누르면 정답 보여 줌");
  await page.evaluate(() => pxMathSubmit()); await W(300);
  await page.evaluate(() => { PX.kinds = ["tomixed"]; pxNext(); }); await W(200);
  ok(/대분수로 나타내면\?/.test(await text()) && /자연수 칸과 분자·분모 칸을 모두/.test(await text()), "가분수 → 대분수 문제와 안내");
  await page.evaluate(() => { const p = PX.q.p; $("mn").value = p.ans.n; $("md").value = p.ans.d; pxMathSubmit(); }); await W(200);
  ok(/정답은 \d+ \d+\/\d+/.test(await text()), "가분수 그대로 쓰면 오답, 정답은 대분수로 보여 줌");
  await page.evaluate(() => pxMathSubmit()); await W(300);
  await fillMath(); await page.evaluate(() => pxMathSubmit()); await W(200);
  ok(/정답!/.test(await text()), "대분수로 쓰면 정답");
  await W(600);
  await page.evaluate(() => { PX.kinds = ["toimproper"]; pxNext(); }); await W(200);
  ok(/가분수로 나타내면\?/.test(await text()) && /자연수 칸은 비우고/.test(await text()), "대분수 → 가분수 문제와 안내");
  await shot("36c_to_improper");
  await fillMath(); await page.evaluate(() => pxMathSubmit()); await W(200);
  ok(/정답!/.test(await text()), "가분수로 쓰면 정답");
  await W(600);
  ok(await page.evaluate(() => PX.total === 5 && PX.right === 3), "새 분수 문제 5개 중 3개 맞힘");
  ok(await page.evaluate(n => (ns => ns.length >= 1 && ns.every(n => n.data.kind === "fracname" ? n.data.opts.length === 3 : n.data.form === "mixed"))(FAKE_DB.wrong_notes.slice(n)), nN1), "오답노트에 고르기 보기·대분수 조건도 저장");
  await page.evaluate(n => { FAKE_DB.wrong_notes.splice(n); }, nN1);
  await page.evaluate(() => pxLeave()); await W(600);

  // ---------- 📒 오답노트 시험 ----------
  await page.evaluate(async () => { const ws = (await getBookWords("builtin:4")).slice(30, 33); ws.forEach(w => noteWrong("en", w)); }); await W(300);
  const yday = await page.evaluate(() => addDays(today(), -1));
  await page.evaluate(y => FAKE_DB.wrong_notes.forEach(n => { n.last_wrong = y; }), yday);
  await page.click("#noteBtn"); await W(600);
  t = await text();
  const nNotes = (await db()).wrong_notes.filter(n => !n.cleared).length;
  ok(/🔒 오답노트 시험/.test(t) && /10개 모이면 시험이 열려요 \(지금 6개\)/.test(t) && nNotes === 6 && !(await page.$("button#noteTestBtn")), "오답 6개: 시험 잠김 (정규 시험 10개만큼 모여야 열림)");
  await shot("37_notes_locked");
  await page.evaluate(async () => { const ws = (await getBookWords("builtin:4")).slice(40, 44); ws.forEach(w => noteWrong("en", w)); }); await W(300);
  await page.evaluate(() => openNotes()); await W(600);
  t = await text();
  ok(!(await page.$("button#noteTestBtn")) && /오늘 틀린 4개는 내일부터/.test(t), "오늘 틀린 것은 내일부터 셈 (일부러 틀리고 바로 시험 보기 막기)");
  await page.evaluate(y => { FAKE_DB.wrong_notes.forEach(n => { n.last_wrong = y; }); }, yday);
  await page.evaluate(() => openNotes()); await W(600);
  ok(await page.$("button#noteTestBtn") !== null && /오답노트 시험 보기 \(10문제\)/.test(await text()), "어제까지 틀린 것 10개 모이면 시험 열림");
  await shot("37b_notes_open");
  await page.click("#noteTestBtn"); await W(600);
  const nq = await page.evaluate(() => PX.qs.length);
  let nNsp = 0;
  for (let i = 0; i < nq; i++) {
    const ty = await page.evaluate(() => PX.q.type);
    if (ty === "spell") { nNsp++; await solveSpell("PX.q", "pxSpellTap"); await W(1000); }
    else if (ty === "en") { await page.evaluate(() => pxAnswer(PX.q.ans)); await W(700); }
    else { await fillMath(); await page.evaluate(() => pxMathSubmit()); await W(800); }
  }
  ok(nq === 10 && nNsp >= 2 && nNsp <= 3, `오답노트 시험 10문제 · 철자 맞추기 ${nNsp}문제 섞임`);
  await W(500);
  D = await db();
  t = await text();
  ok(/오답노트 시험 통과/.test(t) && D.wrong_notes.every(n => n.cleared), "오답노트 시험 다 맞힘 → 모두 졸업 🎓");
  ok(D.points.some(p => p.reason === "오답노트 통과 (2)" && p.amount === 1) && /\+1P 받았어요/.test(t), "오답노트 시험 통과 → +1P (하루 추가 포인트 한도 안에서)");
  await page.evaluate(() => openNotes()); await W(500);
  ok(/🔒 오답노트 시험/.test(await text()), "다 졸업하면 다시 잠김 (또 모여야 열림)");
  await page.evaluate(() => openMore()); await W(500);
  await shot("38_note_result");

  // ---------- 하루 추가 포인트 한도 (3P) ----------
  const g1 = await page.evaluate(() => extraReward("더 풀기 보상")), g2 = await page.evaluate(() => extraReward("더 풀기 보상"));
  ok(g1 === 1 && g2 === 0 && await page.evaluate(() => extraToday()) === 3, "더 풀기·오답노트 추가 포인트 합쳐 하루 3P까지");

  // ---------- 🎁 선물 바: 목표를 넘으면 다음 선물 바가 다시 차요 ----------
  const bar = await page.evaluate(async () => {
    const keep = S.points, g = S.fam.goal, w = () => document.querySelector(".from-amber-400").style.width;
    S.fam.goal = 50; S.points = [{ kid_id: S.kid.id, day: today(), reason: "t", amount: 56 }]; await renderKidHome();
    const r = [w(), !!document.getElementById("giftReady"), /다음 선물까지/.test(document.body.innerText) && /44P 남음/.test(document.body.innerText)];
    S.points = [{ kid_id: S.kid.id, day: today(), reason: "t", amount: 30 }]; await renderKidHome();
    r.push(w(), !document.getElementById("giftReady") && /20P 남음/.test(document.body.innerText));
    S.points = [{ kid_id: S.kid.id, day: today(), reason: "t", amount: 100 }]; await renderKidHome();
    r.push(w(), /선물 2개 받을 수 있어요/.test(document.body.innerText));
    // 선물 금액: 56P 모았고 선물로 50P 뺐어도 "지금까지 2천원 획득"
    S.points = [{ kid_id: S.kid.id, day: today(), reason: "t", amount: 56 }, { kid_id: S.kid.id, day: today(), reason: "선물 지급 −50P", amount: -50 }]; await renderKidHome();
    const gw = document.getElementById("giftWon"); r.push(gw ? gw.innerText.replace(/\s+/g, " ") : "없음");
    S.points = [{ kid_id: S.kid.id, day: today(), reason: "t", amount: 125 }]; await renderKidHome();
    r.push(/지금까지 4천원 획득/.test(document.getElementById("giftWon").innerText), [wonTxt(2000), wonTxt(12000), wonTxt(10000), wonTxt(2500)].join("/"));
    S.points = keep; S.fam.goal = g; await renderKidHome(); return r.join();
  });
  ok(bar === "12%,true,true,60%,true,0%,true,50P마다 2천원 상당 선물! 💰 지금까지 2천원 획득,true,2천원/1만 2천원/1만원/2,500원", "선물 바: 56P면 선물 알림 + 다음 선물까지 44P(12%) · 30P면 60% · 100P면 선물 2개 " + bar);

  // ---------- 한글 발음 끄기 · 로켓 분수 ----------
  ok(await page.evaluate(() => { S.settings[1].show_hangul = false; const a = HG("apple"); S.settings[1].show_hangul = true; return a === "" && HG("apple") !== ""; }), "아빠가 한글 발음을 끄면 안 보임");
  ok(await page.evaluate(() => rocketKinds().includes("fracsub")), "수학 로켓에 분수 문제도 섞임");

  // ---------- 👨 아빠 화면 ----------
  await page.evaluate(async () => { localStorage.setItem("fake_sess", "dad@x"); await afterLogin(); }); await W(700);
  t = await text();
  ok(/더 풀기/.test(t) && /영어 10\/10/.test(t) && /수학 10\/15/.test(t) && /오답 0개/.test(t), "아빠 오늘: 더 풀기 푼 문제·오답 수 " + ((t.match(/💪 더 풀기.{0,80}/) || [""])[0]));
  await shot("39_parent_today");
  await page.evaluate(() => { S.ptab = "set"; renderParent(); }); await W(200);
  ok(await page.$("#sHg") !== null, "과제 설정: 한글 발음 켜기/끄기");
  await page.evaluate(() => { document.getElementById("sHg").checked = false; saveSettings(1); }); await W(300);
  ok((await db()).kid_settings[0].show_hangul === false, "한글 발음 끄기 저장");
  await page.evaluate(() => { S.ptab = "gift"; renderParent(); }); await W(200);
  ok(/지금까지 2천원 획득|지금까지 0원 획득/.test(await text()), "아빠 화면: 아이별 지금까지 획득 금액");
  await page.fill("#fWon", "3000"); await page.evaluate(() => saveFam()); await W(300);
  ok((await db()).family_settings[0].gift_won === 3000 && await page.evaluate(() => wonTxt(giftWon())) === "3천원", "선물 금액 3천원으로 바꾸기 저장");
  await page.fill("#fExtra", "5"); await page.evaluate(() => saveFam()); await W(300);
  ok((await db()).family_settings[0].extra_cap === 5, "추가 포인트 한도 바꾸기 저장");
  ok(await page.evaluate(() => [needRight(20), needRight(10), needRight(5), passOf(18, 20), passOf(17, 20)].join()) === "18,9,5,true,false", "기본 통과 기준: 10%까지 틀려도 통과");
  ok(/20문제 중 18개/.test(await text()), "아빠 화면: 통과 기준 안내");
  await page.fill("#fMiss", "30"); await page.evaluate(() => saveFam()); await W(300);
  ok((await db()).family_settings[0].miss_ok_pct === 30 && await page.evaluate(() => [needRight(10), passOf(7, 10), passOf(6, 10)].join()) === "7,true,false", "통과 기준 30%로 바꾸기 → 10문제 중 7개면 통과");
  await page.evaluate(() => { S.ptab = "weak"; renderParent(); }); await W(200);
  ok(/오답노트 \(아직 못 고친 것 0개\)/.test(await text()), "약한 곳: 오답노트");

  ok(errs.length === 0, "오류 없음 " + errs.join(" | "));
  await browser.close(); console.log("실패: " + fails); process.exit(fails ? 1 : 0);
})().catch(e => { console.error("❌ 테스트 중단: " + (e && e.stack || e)); process.exit(1); });
