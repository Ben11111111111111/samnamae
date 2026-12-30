// 우리집 공부방 브라우저 테스트 (가짜 Supabase, 휴대폰 화면 크기)
//  아빠 계정 만들기 → 아이 3명 등록 → 아이 로그인 → 오늘 과제 3개 → 영어·수학·국어 풀기 → 포인트 4P
//  → 다른 아이는 남의 기록 못 봄 → 아빠 화면(오늘·달력·약한 곳) → 선물 주기 → 밀린 과제는 포인트 없음
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const TW = fs.readFileSync(path.join(__dirname, "..", "..", "pqrs-admin", "tests", "browser", "vendor", "tailwind.global.js"), "utf8");
const FAKE = fs.readFileSync(path.join(__dirname, "fake_supabase.js"), "utf8");
const SHOTS = path.join(__dirname, "shots"); fs.mkdirSync(SHOTS, { recursive: true });
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const has = f => fs.existsSync(path.join(ROOT, f));
// 단어·지문 파일이 아직 없으면 작은 예시로 대신
const STUB_WORDS = `window.SN_WORDS={"3":${JSON.stringify(Array.from({ length: 40 }, (_, i) => ({ en: "word" + i, ko: "뜻" + i })))},"4":${JSON.stringify(Array.from({ length: 40 }, (_, i) => ({ en: "four" + i, ko: "넷" + i })))},"6":${JSON.stringify(Array.from({ length: 40 }, (_, i) => ({ en: "six" + i, ko: "여섯" + i })))}};`;
const P = (g, i) => ({ id: `r${g}-0${i}`, title: `예시 지문 ${g}-${i}`, topic: "과학", text: "첫 문단입니다. 「관찰」은 자세히 보는 일이에요.\n\n둘째 문단입니다.",
  questions: ["main", "detail", "vocab", "infer"].map((type, k) => ({ type, q: `질문 ${k + 1}`, choices: ["가", "나", "다", "라"], answer: k % 4, why: "이유" })) });
const STUB_READ = `window.SN_READING={"3":${JSON.stringify([1, 2, 3].map(i => P(3, i)))},"4":${JSON.stringify([1, 2].map(i => P(4, i)))},"6":${JSON.stringify([1, 2].map(i => P(6, i)))}};`;

const KST = () => new Date(Date.now() + 9 * 3600e3);
const T0 = KST().toISOString().slice(0, 10);
const addDays = (d, n) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };

(async () => {
  const browser = await chromium.launch({ args: ["--mute-audio"] });
  let fails = 0;
  const ok = (c, m) => { console.log((c ? "✅ " : "❌ ") + m); if (!c) fails++; };
  const dictCalls = [];
  let state = { db: {}, users: {}, parents: [], store: {}, sess: "" };
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.route("**/*", route => {
    const u = route.request().url();
    if (u.startsWith("https://cdn.tailwindcss.com")) return route.fulfill({ contentType: "application/javascript", body: TW });
    if (u.includes("supabase-js")) return route.fulfill({ contentType: "application/javascript", body: FAKE });
    // 위키미디어 발음 찾기 (아빠가 올린 단어용): apple 만 녹음이 있는 것처럼
    if (u.startsWith("https://commons.wikimedia.org/w/api.php")) {
      const titles = new URL(u).searchParams.get("titles").split("|");
      dictCalls.push(...titles);
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ query: { pages: titles.map(t => /aardvark/i.test(t)
        ? { title: t, videoinfo: [{ derivatives: [{ type: "audio/mpeg", src: "https://upload.wikimedia.org/wikipedia/commons/transcoded/a/ab/En-us-aardvark.ogg/En-us-aardvark.ogg.mp3" }] }] }
        : { title: t, missing: true }) } }) });
    }
    if (u.startsWith("http://sn.test/")) {
      const f = decodeURIComponent(u.slice("http://sn.test/".length).split("?")[0]) || "index.html";
      if (f === "config.js") return route.fulfill({ contentType: "application/javascript", body: 'window.SN_CONFIG={url:"https://fake.supabase.co",key:"anon"};window.SN_NO_SW=true;' });
      if (f === "content/words.js" && !has(f)) return route.fulfill({ contentType: "application/javascript", body: STUB_WORDS });
      if (f === "content/reading.js" && !has(f)) return route.fulfill({ contentType: "application/javascript", body: STUB_READ });
      if (has(f)) return route.fulfill({ contentType: f.endsWith(".html") ? "text/html" : f.endsWith(".png") ? "image/png" : "application/javascript", body: fs.readFileSync(path.join(ROOT, f)) });
    }
    return route.fulfill({ status: 204, body: "" });
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  const cerrs = [];
  page.on("console", m => { if (m.type() === "error") cerrs.push(m.text()); });
  page.on("dialog", d => d.accept());
  await page.addInitScript(() => {
    const s = JSON.parse(sessionStorage.getItem("__state") || "null");
    if (s) { window.FAKE_DB = s.db; window.FAKE_USERS = s.users; window.FAKE_PARENTS = s.parents; window.FAKE_STORE = s.store; window.FAKE_FAMILY = s.family; if (s.sess) localStorage.setItem("fake_sess", s.sess); else localStorage.removeItem("fake_sess"); }
  });
  const save = async () => { state = await page.evaluate(() => ({ db: window.FAKE_DB, users: window.FAKE_USERS, parents: window.FAKE_PARENTS, store: window.FAKE_STORE, family: window.FAKE_FAMILY, sess: localStorage.getItem("fake_sess") || "" })); };
  // 같은 가짜 DB로 새로 열기 (앱을 껐다 켜는 것과 같음)
  const reopen = async (mutate) => {
    await save(); if (mutate) mutate(state);
    await page.goto("http://sn.test/index.html");
    await page.evaluate(s => sessionStorage.setItem("__state", JSON.stringify(s)), state);
    await page.goto("http://sn.test/index.html");
    await page.waitForTimeout(600);
  };
  const text = () => page.evaluate(() => document.body.innerText);
  const click = async (sel) => { await page.click(sel); await page.waitForTimeout(250); };
  const shot = n => page.screenshot({ path: path.join(SHOTS, n + ".png"), fullPage: false });

  // ===== 1) 처음 열기 → 아빠 계정 만들기
  await page.goto("http://sn.test/index.html"); await page.waitForTimeout(600);
  ok(/우리집 공부방/.test(await text()) && /가족 비밀번호/.test(await text()), "처음 화면: 가족 비밀번호 칸");
  await shot("01_login");
  await click("text=👨 아빠");
  await page.fill("#lgEmail", "dad@test.com"); await page.fill("#lgPw", "secret123");
  await click("text=처음이에요");
  await page.waitForTimeout(400);
  ok(/아빠 화면/.test(await text()), "아빠 계정 만들기 → 아빠 화면");

  // ===== 2) 아이 3명 등록
  await click("text=👧 아이 관리");
  ok(/아직 없어요/.test(await text()), "가족 비밀번호 아직 없음 안내");
  await page.fill("#famCode", "우리집2026"); await click('button[onclick="saveFamilyCode()"]'); await page.waitForTimeout(400);
  await click("text=👧 아이 관리");
  ok(/지금 설정돼 있어요/.test(await text()), "가족 비밀번호 정하기");
  for (const [name, g] of [["김하나", 6], ["김두리", 4], ["김세찬", 3]]) {
    await page.fill("#nName", name); await page.selectOption("#nGrade", String(g));
    await click("text=등록하기"); await page.waitForTimeout(400);
    if (!/아이 등록/.test(await text())) await click("text=👧 아이 관리");
  }
  await save();
  ok(state.db.kids.length === 3 && state.db.kid_settings.length === 3, "아이 3명 + 기본 과제 설정 생김");
  const yw = state.db.kids.find(k => k.name === "김하나");
  const ywSet = state.db.kid_settings.find(s => s.kid_id === yw.id);
  ok(ywSet.en_book === "builtin:6" && ywSet.math_kinds.includes("fracdiv") && ywSet.read_on, "하나(초6) 기본: 초6 단어 + 초6 연산 + 독해");
  const mg = state.db.kids.find(k => k.name === "김세찬");
  ok(state.db.kid_settings.find(s => s.kid_id === mg.id).math_kinds.includes("times"), "세찬(초3) 기본: 곱셈구구 포함");
  // 초5 아이: 초5 단어·초5 연산·초5 지문
  await page.fill("#nName", "김다섯"); await page.selectOption("#nGrade", "5"); await click("text=등록하기"); await page.waitForTimeout(400);
  await save();
  const k5 = state.db.kids.find(k => k.name === "김다섯"), s5 = state.db.kid_settings.find(s => s.kid_id === k5.id);
  ok(s5.en_book === "builtin:5" && s5.math_kinds.includes("gcd") && s5.math_kinds.includes("fracaddd"), "초5 아이 기본: 초5 단어 + 초5 연산 (" + s5.en_book + ")");

  // 사진 바꾸기 (사진첩에서 고른 것처럼)
  await click("text=👧 아이 관리");
  const png = fs.readFileSync(path.join(ROOT, "icons", "icon-192.png"));
  await page.setInputFiles(`input[type=file][onchange*="changePhoto(${yw.id}"]`, { name: "me.png", mimeType: "image/png", buffer: png });
  await page.waitForTimeout(1500);
  await save();
  ok(/^kid-\d+-\d+\.jpg$/.test(state.db.kids.find(k => k.id === yw.id).photo || ""), "사진 바꾸기 → 비공개 저장소에 저장 " + cerrs.join(" | "));
  await shot("08_parent_kids");

  // ===== 3) 아이(하나) 로그인 → 오늘 과제 3개
  await click("text=로그아웃");
  // 로그인 안 하면 아무것도 못 봄
  const anon = await page.evaluate(async () => (await db.from("kids").select("*")).data.length + (await db.from("tasks").select("*")).data.length);
  ok(anon === 0, "로그인 안 한 사람은 아이 이름·기록을 못 봄");
  await page.fill("#lgFam", "틀린비번"); await click("text=이 폰 등록하기");
  ok(/가족 비밀번호가 달라요/.test(await text()), "틀린 가족 비밀번호는 못 들어감");
  await page.fill("#lgFam", "우리집2026"); await click("text=이 폰 등록하기"); await page.waitForTimeout(500);
  ok(/누가 공부할까요/.test(await text()) && /김하나/.test(await text()) && /김두리/.test(await text()) && /김세찬/.test(await text()), "가족 폰 등록 → 이름 고르기 화면 (3명)");
  await shot("01b_picker");
  await click("text=김하나"); await page.waitForTimeout(500);
  let t = await text();
  ok(/김하나, 안녕/.test(t) && /오늘 할 일/.test(t), "이름 누르기만 해서 하나 홈으로");
  await reopen();
  ok(/김하나, 안녕/.test(await text()), "앱을 다시 열면 고른 아이(하나)로 바로 들어감");
  await save();
  const myTasks = () => state.db.tasks.filter(x => x.kid_id === yw.id && x.day === T0);
  ok(myTasks().length === 3 && ["en", "math", "read"].every(s => myTasks().some(x => x.subject === s)), "오늘 과제 3개 자동 생성 (영어·수학·국어)");
  ok(myTasks().find(x => x.subject === "en").spec.start === 1 && myTasks().find(x => x.subject === "en").spec.end === 10, "영어는 1~10번부터");
  await shot("02_kid_home");

  // ===== 4) 영어: 카드 → 시험 (모두 정답)
  await page.click("#todayList button:nth-child(1)"); await page.waitForTimeout(300);
  ok(/영어 단어 외우기/.test(await text()) && /1 \/ 10/.test(await text()), "영어 카드 화면");
  const au = await page.evaluate(() => ({ w: E.list[0].en, url: audioUrlOf(E.list[0].en), n: E.list.filter(x => audioUrlOf(x.en)).length }));
  ok(dictCalls.length === 0, "기본 단어는 발음을 인터넷으로 따로 찾지 않음 (미리 넣어 둔 주소)");
  ok(au.n >= 7, `오늘 단어 10개 중 원어민 녹음 ${au.n}개`);
  if (au.url) {
    await click("text=🔊 듣기");
    ok(/upload\.wikimedia\.org\/wikipedia\/commons\/transcoded\/.+\.mp3$/.test(await page.evaluate(() => AUD.src)), "🔊 누르면 원어민 녹음(mp3) 재생: " + au.w);
    ok(/원어민 녹음/.test(await text()), "카드에 '원어민 녹음' 표시");
  }
  await page.click("#enCard"); await page.waitForTimeout(500);
  await shot("03_en_card");
  for (let i = 0; i < 9; i++) await click("text=다음 ▶");
  await click("text=✏️ 단어 시험 보기");
  ok(/영어 단어 시험/.test(await text()), "단어 시험 시작");
  await shot("04_en_test");
  // 🧩 철자 문제 풀기: 글자 블록을 실제로 눌러서 (wrong 이면 틀린 글자 n번 먼저)
  const solveSpell = async (ref, tap, wrong = 0) => {
    for (let m = 0; m < wrong; m++) await page.evaluate(([r, f]) => { const Q = (0, eval)(r), need = Q.w.en.toLowerCase()[Q.pos], k = Q.tiles.findIndex(x => !x.used && x.ch !== need); if (k >= 0) window[f](k); }, [ref, tap]);
    for (let s = 0; s < 20; s++) {
      const k = await page.evaluate(r => { const Q = (0, eval)(r); if (Q.done) return -1; const need = Q.w.en.toLowerCase()[Q.pos]; return Q.tiles.findIndex(x => !x.used && x.ch === need); }, ref);
      if (k < 0) break; await page.click(`#spTiles button[data-k="${k}"]`);
    }
  };
  const answerEn = async right => {
    if (await page.evaluate(() => E.qs[E.qi].dir) === "spell") return solveSpell("E.qs[E.qi]", "enSpellTap", right ? 0 : 2);
    const a = await page.evaluate(() => E.qs[E.qi].ans);
    await page.click(`#choices button[data-i="${right ? a : (a + 1) % 4}"]`);
  };
  const nSpell = await page.evaluate(() => E.qs.filter(q => q.dir === "spell").length);
  ok(nSpell >= 1 && nSpell <= 3, `영어 시험 10문제 중 ${nSpell}문제는 🧩 철자 맞추기`);
  // 첫 시험은 2개 틀림 → 불통과 → 다시
  for (let i = 0; i < 10; i++) { await answerEn(i >= 2); await page.waitForTimeout(i < 2 ? 1950 : 1000); }
  t = await text();
  ok(/8 \/ 10/.test(t) && /다시 해 봐요/.test(t), "8/10은 불통과 → 다시 하기");
  await save();
  ok(state.db.tasks.find(x => x.kid_id === yw.id && x.day === T0 && x.subject === "en").status === "todo", "불통과면 아직 완료 아님");
  await click("text=다시 외우고 시험 보기");
  await click("text=✏️ 단어 시험 보기");
  for (let i = 0; i < 10; i++) { await answerEn(true); await page.waitForTimeout(1000); }
  await page.waitForTimeout(500);
  ok(/10 \/ 10/.test(await text()) && /통과/.test(await text()), "두 번째 시험 통과");
  await save();
  const enT = state.db.tasks.find(x => x.kid_id === yw.id && x.day === T0 && x.subject === "en");
  ok(enT.status === "done" && enT.score === 10 && enT.detail.tries === 2, "영어 과제 완료 기록 (2번째 시도)");
  ok(state.db.points.some(p => p.kid_id === yw.id && p.reason === "영어 완료" && p.amount === 1), "영어 완료 +1P");
  await click("text=홈으로");

  // ===== 5) 수학: 처음 2문제 틀리고 → 다시 풀어서 끝
  ok(await page.evaluate(() => S.tasks.find(x => x.subject === "math").spec.story === 30) && /식 세우기 6문제 \+ 연산 14문제/.test(await text()), "새 과제: 20문제 중 30%(6문제)는 식 세우기");
  await page.evaluate(() => S.tasks.forEach(x => { if (x.subject === "math") x.spec.story = 0; }));   // 여기서는 연산만 (식 세우기는 story_test.js)
  await page.click("#todayList button:nth-child(2)"); await page.waitForTimeout(300);
  ok(/수학 연산/.test(await text()), "수학 화면");
  await shot("05_math");
  const answerMath = async (wrong) => {
    await page.evaluate(w => {
      const p = curProb(), set = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      const bad = x => String(Number(x) + 1);
      if (p.fmt === "divr") { set("mq", p.ans.q); set("mr", w ? bad(p.ans.r) : p.ans.r); }
      else if (p.fmt === "frac") { if (p.ans.d === 1) set("mw", w ? bad(p.ans.n) : p.ans.n); else { set("mn", w ? bad(p.ans.n) : p.ans.n); set("md", p.ans.d); } }
      else set("mv", w ? bad(p.ans) : p.ans);
    }, wrong);
    await page.click("#mBtn"); await page.waitForTimeout(wrong ? 200 : 700);
    if (wrong) { await page.click("#mBtn"); await page.waitForTimeout(250); }
  };
  for (let i = 0; i < 20; i++) await answerMath(i < 2);
  ok(/틀린 문제 2개를 다시 풀어요/.test(await text()), "틀린 2문제 다시 풀기 안내");
  await click("text=다시 풀기");
  ok(await page.evaluate(() => Object.keys(MA.redo).length === 2 && Object.entries(MA.redo).every(([i, p]) => p.q !== MA.probs[i].q && p.kind === MA.probs[i].kind)), "다시 풀기는 같은 종류의 새 숫자 문제 (정답 베끼기 막기)");
  for (let i = 0; i < 2; i++) await answerMath(false);
  await page.waitForTimeout(500);
  ok(/처음에 18 \/ 20 맞힘/.test(await text()), "수학 결과: 처음 18/20");
  await shot("06_math_done");
  await save();
  const mT = state.db.tasks.find(x => x.kid_id === yw.id && x.day === T0 && x.subject === "math");
  ok(mT.status === "done" && mT.score === 18 && mT.total === 20 && Object.keys(mT.detail.kinds).length >= 4, "수학 완료 기록 + 종류별 정답");
  await click("text=홈으로");

  // ===== 6) 국어: 지문 읽고 4문제 (1개 틀림)
  await page.click("#todayList button:nth-child(3)"); await page.waitForTimeout(300);
  ok(/국어 독해/.test(await text()), "국어 독해 화면");
  await shot("07_read");
  const ans = await page.evaluate(() => RD.P.questions.map(q => q.answer));
  for (let i = 0; i < 4; i++) { await page.evaluate(([qi, ci]) => readPick(qi, ci), [i, i === 3 ? (ans[i] + 1) % 4 : ans[i]]); }
  await click("text=채점하기"); await page.waitForTimeout(300);
  ok(/초 뒤에 채점할 수 있어요/.test(await text()) && !(await page.evaluate(() => RD.graded)), "국어: 너무 빨리 채점하면 막힘 (지문 먼저 읽기)");
  await page.evaluate(() => { RD.t0 -= 61000; });
  await click("text=채점하기"); await page.waitForTimeout(500);
  ok(/3 \/ 4 맞혔어요/.test(await text()) && /💡/.test(await text()), "국어 채점 3/4 + 정답 이유");
  await page.waitForTimeout(400);
  await save();
  const myPts = () => state.db.points.filter(p => p.kid_id === yw.id).reduce((a, p) => a + Number(p.amount), 0);
  ok(myPts() === 4, "세 과목 다 끝 → 3P + 보너스 1P = 4P (지금 " + myPts() + ")");
  await click("text=홈으로");
  t = await text();
  ok(/오늘 공부 끝/.test(t) && /4P/.test(t), "홈: 오늘 공부 끝 + 4P");
  await shot("09_kid_done");

  // 이미 끝낸 과제를 다시 해도 포인트 또 안 줌
  await page.click("#todayList button:nth-child(3)"); await page.waitForTimeout(300);
  for (let i = 0; i < 4; i++) await page.evaluate(([qi, ci]) => readPick(qi, ci), [i, ans[i]]);
  await page.evaluate(() => { RD.t0 -= 61000; });
  await click("text=채점하기"); await page.waitForTimeout(500);
  await save();
  ok(myPts() === 4, "끝낸 과제 다시 해도 포인트 그대로");
  await click("text=홈으로");

  // ===== 7) 다른 아이(세찬)는 하나 기록을 못 봄 + 초3 과제
  await click("text=👥 다른 아이");
  ok(/누가 공부할까요/.test(await text()), "다른 아이 버튼 → 이름 고르기");
  await click("text=김세찬"); await page.waitForTimeout(500);
  ok(/김세찬, 안녕/.test(await text()) && /0P/.test(await text()), "세찬 홈: 하나 포인트와 섞이지 않음 (0P)");
  ok(/기본 단어 초3/.test(await text()), "세찬: 초3 단어장");
  // 가족 폰은 아빠 일을 못 함
  const famBad = await page.evaluate(async () => [
    (await db.from("points").insert({ kid_id: S.kid.id, day: "2026-01-01", reason: "선물 몰래", amount: -50 })).error ? 1 : 0,
    (await db.from("points").insert({ kid_id: S.kid.id, day: "2026-01-01", reason: "많이", amount: 100 })).error ? 1 : 0,
    (await db.from("kid_settings").update({ en_per_day: 1 }).eq("kid_id", S.kid.id)).error ? 1 : 0,
    (await db.from("kids").delete().eq("id", S.kid.id)).error ? 1 : 0,
  ]);
  ok(famBad.every(x => x === 1), "가족 폰: 포인트 크게 넣기·설정 바꾸기·아이 지우기 막힘 " + famBad.join(","));

  // ===== 8) 밀린 과제: 이틀 전에 가입한 것으로 → 어제·그제 과제 생김, 늦게 하면 포인트 없음
  await reopen(s => { const k = s.db.kids.find(k => k.name === "김세찬"); k.created_at = new Date(Date.now() - 3 * 86400e3).toISOString(); });
  t = await text();
  ok(/밀린 과제/.test(t), "앱 다시 열기: 밀린 과제 보임");
  await save();
  const mgT = state.db.tasks.filter(x => x.kid_id === mg.id);
  ok(mgT.length === 9, "어제·그제 과제도 생김 (3일 × 3과목 = " + mgT.length + ")");
  const enDays = mgT.filter(x => x.subject === "en").sort((a, b) => a.day.localeCompare(b.day));
  ok(enDays.map(x => x.spec.start).join(",") === "1,11,21" || enDays.map(x => x.spec.start).join(",") === "11,21,1", "영어 범위가 날마다 이어짐 (" + enDays.map(x => x.day.slice(5) + ":" + x.spec.start).join(" ") + ")");
  // 그제 국어를 늦게 하기
  const lateRead = mgT.find(x => x.subject === "read" && x.day === addDays(T0, -2));
  await page.evaluate(id => startTask(id), lateRead.id); await page.waitForTimeout(300);
  const ans2 = await page.evaluate(() => RD.P.questions.map(q => q.answer));
  for (let i = 0; i < 4; i++) await page.evaluate(([qi, ci]) => readPick(qi, ci), [i, ans2[i]]);
  await page.evaluate(() => { RD.t0 -= 61000; });
  await click("text=채점하기"); await page.waitForTimeout(500);
  await save();
  ok(state.db.tasks.find(x => x.id === lateRead.id).status === "late" && !state.db.points.some(p => p.kid_id === mg.id), "밀린 과제 완료 = 늦게(🐢), 포인트 없음");
  await click("text=홈으로");

  // ===== 9) 아빠 화면: 오늘·달력·약한 곳
  await click("text=👥 다른 아이");
  await page.evaluate(() => logout()); await page.waitForTimeout(300);
  await click("text=👨 아빠"); await page.fill("#lgEmail", "dad@test.com"); await page.fill("#lgPw", "secret123"); await click("text=아빠 로그인"); await page.waitForTimeout(500);
  t = await text();
  ok(/김하나/.test(t) && /✅ 10\/10/.test(t) && /✅ 18\/20/.test(t) && /✅ 3\/4/.test(t), "아빠 오늘: 하나 세 과목 ✅ 점수");
  ok(/누적 4P/.test(t), "아빠 오늘: 하나 누적 4P");
  ok(/밀린 2/.test(t) || /밀린 \d/.test(t), "아빠 오늘: 세찬 밀린 과제 수");
  await shot("10_parent_today");
  await click("text=📅 달력");
  ok(/최근 5주/.test(await text()), "달력 화면");
  await shot("11_parent_cal");
  await click("text=🔍 약한 곳");
  t = await text();
  ok(/자주 틀린 영단어/.test(t) && /연산 종류별/.test(t) && /독해 유형별/.test(t), "약한 곳: 영단어·연산·독해");
  ok(/추론/.test(t), "약한 곳: 틀린 독해 유형(추론) 보임");
  await shot("12_parent_weak");

  // ===== 10) 과제 설정 바꾸기 + 포인트 규칙 + 선물
  await click("text=⚙️ 과제 설정");
  await page.fill("#sPer", "15"); await page.uncheck(`.sKind[value="percent"]`); await page.check(`.sRest[value="일"]`);
  await click("text=💾 저장"); await page.waitForTimeout(300);
  await save();
  const ns = state.db.kid_settings.find(s => s.kid_id === yw.id);
  ok(ns.en_per_day === 15 && !ns.math_kinds.includes("percent") && ns.rest_days === "일" && ns.math_kinds.includes("story:30"), "과제 설정 저장 (단어 15개, 백분율 빼기, 일요일 쉼)");
  await click("text=🎁 포인트·선물");
  await page.fill("#fGoal", "4"); await page.fill("#fNote", "보드게임"); await click("text=💾 저장");
  await page.waitForTimeout(300);
  await page.click(`button[onclick="giveGift(${yw.id})"]`); await page.waitForTimeout(500);
  await save();
  ok(myPts() === 0 && state.db.points.some(p => p.kid_id === yw.id && /^선물 지급/.test(p.reason) && p.amount === -4), "선물 주기 → 4P 빠짐 (0P)");
  await page.fill(`#gAmt${yw.id}`, "2"); await page.fill(`#gWhy${yw.id}`, "심부름"); await page.click(`button[onclick="givePoint(${yw.id})"]`); await page.waitForTimeout(500);
  await save();
  ok(myPts() === 2 && state.db.points.some(p => p.kid_id === yw.id && /^⭐ 아빠 보너스: 심부름/.test(p.reason)), "아빠가 포인트 직접 주기 +2P");
  await page.click(`#gAmt${yw.id} >> xpath=../../div[1]/button[4]`); await page.waitForTimeout(100);
  ok(await page.inputValue(`#gAmt${yw.id}`) === "5", "보너스 빠른 버튼 +5 → 칸에 5");
  await page.click(`button[onclick="givePoint(${yw.id})"]`); await page.waitForTimeout(500);
  await save();
  ok(myPts() === 7 && state.db.points.some(p => p.kid_id === yw.id && p.amount === 5 && /^⭐ 아빠 보너스: 칭찬/.test(p.reason)), "이유 없이 +5P → '칭찬'으로 들어감 (7P)");
  await page.fill(`#gAmt${yw.id}`, "-5"); await page.fill(`#gWhy${yw.id}`, "약속 안 지킴"); await page.click(`button[onclick="givePoint(${yw.id})"]`); await page.waitForTimeout(500);
  await save();
  ok(myPts() === 2, "−5P 빼기 → 2P");
  await shot("13_parent_gift");

  // ===== 11) 단어장 CSV 올리기 (보카 형식 칸 이름)
  await click("text=📚 단어장");
  await page.fill("#wName", "겨울방학 단어");
  await page.setInputFiles("#wFile", { name: "voca.csv", mimeType: "text/csv", buffer: Buffer.from("﻿분류,단어번호,영어단어,발음기호,뜻\nA,1,apple,[ˈæpl],사과\nA,2,\"bridge\",,\"다리, 교량\"\n", "utf8") });
  await click('button[onclick="uploadBook()"]'); await page.waitForTimeout(800);
  await save();
  const wb = (state.db.wordbooks || []).find(b => b.name === "겨울방학 단어");
  const ws = (state.db.words || []).filter(w => wb && w.book_id === wb.id);
  ok(wb && ws.length === 2 && ws[1].en === "bridge" && ws[1].ko === "다리, 교량", "CSV 단어장 올리기 (영어단어·뜻 칸 찾기, 따옴표 처리)");
  const lk = await page.evaluate(async () => { await lookupCommons(["aardvark", "zebrafish"]); return [audioUrlOf("aardvark"), audioUrlOf("zebrafish")]; });
  ok(/En-us-aardvark\.ogg\.mp3$/.test(lk[0] || "") && lk[1] === "", "올린 단어장 단어: 위키미디어에서 녹음 찾기 (없으면 폰 음성)");

  // ===== 12) 가족 비밀번호 바꾸기 → 새 비밀번호로만 등록됨
  await click("text=👧 아이 관리");
  await page.fill("#famCode", "새비번99"); await click('button[onclick="saveFamilyCode()"]'); await page.waitForTimeout(400);
  await click("text=로그아웃");
  await page.fill("#lgFam", "우리집2026"); await click("text=이 폰 등록하기");
  ok(/가족 비밀번호가 달라요/.test(await text()), "바꾼 뒤 예전 가족 비밀번호는 안 됨");
  await page.fill("#lgFam", "새비번99"); await click("text=이 폰 등록하기"); await page.waitForTimeout(500);
  ok(/누가 공부할까요/.test(await text()), "새 가족 비밀번호로 등록됨");

  ok(errs.length === 0, "화면 오류 없음 " + errs.join(" | "));
  await browser.close();
  console.log("실패: " + fails);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error("❌ 테스트 중단: " + (e && e.stack || e)); process.exit(1); });
