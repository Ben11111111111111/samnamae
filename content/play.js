// =====================================================================
// 우리집 공부방: ⏱️ 공부시간 재기 + 🎮 게임 놀이터 (index.html 의 S, db, q, view, toast 등을 씀)
// =====================================================================

// ---------------- ⏱️ 공부시간: 과제·게임 화면에서, 화면을 보며 누르고 있는 시간만 셈 ----------------
const ST = { active: false, game: false, lastAct: Date.now(), pend: 0, pendGame: 0, sending: false };
const IDLE_MS = 90 * 1000;   // 90초 동안 아무것도 안 누르면 멈춘 것으로 (지문 읽는 시간은 넉넉히)
["pointerdown", "keydown", "touchstart", "scroll"].forEach(ev => document.addEventListener(ev, () => { ST.lastAct = Date.now(); }, { capture: true, passive: true }));
function studyStart(isGame) { ST.active = true; ST.game = !!isGame; ST.lastAct = Date.now(); }
function studyStop() { ST.active = false; flushStudy(); }
setInterval(() => {
  if (!ST.active || S.role !== "kid" || !S.kid || document.visibilityState !== "visible") return;
  if (Date.now() - ST.lastAct > IDLE_MS) return;
  ST.pend++; if (ST.game) ST.pendGame++;
  S.todaySecs = (S.todaySecs || 0) + 1; S.totalSecs = (S.totalSecs || 0) + 1;
  if (ST.pend >= 30) flushStudy();
}, 1000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") flushStudy(); });
async function flushStudy() {
  if (ST.sending || !ST.pend || !S.kid || S.role !== "kid" || S.studyOff) return;
  ST.sending = true;
  const secs = Math.min(ST.pend, 120), g = Math.min(ST.pendGame, secs);
  try {
    const { error } = await db.rpc("add_study_secs", { p_kid: S.kid.id, p_day: today(), p_secs: secs, p_game_secs: g });
    if (!error) { ST.pend -= secs; ST.pendGame -= g; }
    else if (/function|does not exist|schema cache/i.test(error.message || "")) S.studyOff = true;   // SQL 실행 전
  } catch (e) {}
  ST.sending = false;
}
async function loadStudy(kidId) {
  S.todaySecs = 0; S.totalSecs = 0; S.gameScores = []; S.studyOff = false;
  try {
    const [sl, gs] = await Promise.all([
      db.from("study_log").select("day,secs,game_secs").eq("kid_id", kidId),
      db.from("game_scores").select("*").eq("kid_id", kidId).order("created_at", { ascending: false }).limit(500),
    ]);
    if (sl.error) { S.studyOff = true; return; }
    (sl.data || []).forEach(r => { S.totalSecs += r.secs || 0; if (r.day === today()) S.todaySecs += r.secs || 0; });
    S.gameScores = gs.error ? [] : gs.data || [];
  } catch (e) { S.studyOff = true; }
}
const fmtMin = s => { const m = Math.floor((s || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)}시간 ${m % 60}분` : `${m}분`; };
const LEVELS = [[0, "🌱", "새싹"], [1, "🌿", "새잎"], [3, "🌳", "나무"], [8, "🍎", "열매 나무"], [20, "🏰", "공부 성"], [50, "👑", "공부왕"]];
function levelOf(secs) {
  const h = (secs || 0) / 3600;
  let i = 0; while (i + 1 < LEVELS.length && h >= LEVELS[i + 1][0]) i++;
  const cur = LEVELS[i], nxt = LEVELS[i + 1];
  const pct = nxt ? Math.round((h - cur[0]) / (nxt[0] - cur[0]) * 100) : 100;
  return { icon: cur[1], name: cur[2], lv: i + 1, next: nxt, pct, leftSecs: nxt ? Math.max(0, Math.round(nxt[0] * 3600 - (secs || 0))) : 0 };
}
function studyCard() {
  if (S.studyOff) return "";
  const L = levelOf(S.totalSecs);
  return `<div class="bg-white rounded-2xl p-4 shadow-sm">
    <div class="flex items-center gap-3">
      <div class="text-4xl">${L.icon}</div>
      <div class="flex-1"><p class="text-xs font-bold text-slate-500">공부 레벨 ${L.lv}</p><p class="font-black text-lg">${L.name}</p></div>
      <div class="text-right"><p class="text-xs font-bold text-slate-500">오늘 공부</p><p class="font-black text-indigo-700" id="todayStudy">${fmtMin(S.todaySecs)}</p></div>
    </div>
    <div class="h-2.5 bg-slate-100 rounded-full mt-3 overflow-hidden"><div class="h-2.5 bg-gradient-to-r from-lime-400 to-emerald-500 rounded-full" style="width:${L.pct}%"></div></div>
    <p class="text-[11px] text-slate-500 mt-1.5">누적 <b>${fmtMin(S.totalSecs)}</b>${L.next ? ` · ${L.next[1]} ${L.next[2]}까지 ${fmtMin(L.leftSecs)}` : " · 최고 레벨!"}</p>
  </div>`;
}

// ---------------- 🎮 게임 놀이터 ----------------
const GAMES = {
  pop: { icon: "🎈", name: "단어 풍선 터뜨리기", desc: "뜻에 맞는 영어 풍선을 톡!", from: "from-pink-400 to-rose-500", need: "8개 맞히면 성공" },
  rocket: { icon: "🚀", name: "수학 로켓", desc: "답을 골라 로켓을 우주로!", from: "from-sky-400 to-indigo-500", need: "8개 맞히면 성공" },
  match: { icon: "🃏", name: "짝 맞추기", desc: "영어와 뜻 카드 짝 찾기", from: "from-amber-400 to-orange-500", need: "다 맞추면 성공" },
  spell: { icon: "🧩", name: "철자 블록", desc: "글자 블록으로 단어 만들기", from: "from-emerald-400 to-teal-500", need: "5단어 완성하면 성공" },
};
const GAME_REWARD = 0.25, GAME_REWARD_MAX = 4;   // 성공 한 판에 0.25P, 하루 4번(1P)까지
const gameRewardsToday = () => S.points.filter(p => p.kid_id === S.kid.id && p.day === today() && /^게임 성공 보상/.test(p.reason)).length;
let G = null;
function stopGame() { if (G && G.timer) clearInterval(G.timer); if (G && G.to) clearTimeout(G.to); G = null; }

async function openPlayground() {
  S.mode = "play"; stopGame(); studyStop();
  const best = g => Math.max(0, ...S.gameScores.filter(x => x.game === g).map(x => x.score));
  const played = g => S.gameScores.filter(x => x.game === g && x.day === today()).length;
  const rw = gameRewardsToday();
  view(`<div class="safe-b min-h-screen bg-gradient-to-b from-violet-100 to-sky-50">
    <div class="sticky top-0 z-10 px-4 py-3 flex items-center gap-2 bg-violet-100/90 backdrop-blur">
      <button onclick="leavePlayground()" class="w-10 h-10 rounded-full bg-white shadow-sm font-black text-lg">←</button>
      <p class="flex-1 font-black text-lg">🎮 게임 놀이터</p>
      <span class="text-xs font-bold bg-white rounded-full px-3 py-1.5 shadow-sm">🎁 오늘 보상 ${rw}/${GAME_REWARD_MAX}</span>
    </div>
    <div class="px-4 pb-8">
      <p class="text-sm text-slate-600 mb-4">배운 단어와 우리 학년 계산으로 놀아요! 성공하면 <b>+${GAME_REWARD}P</b> (하루 ${GAME_REWARD_MAX}번까지) · 게임 시간도 공부시간에 쌓여요 ⏱️</p>
      <div class="grid grid-cols-2 gap-3">${Object.entries(GAMES).map(([k, g]) => `
        <button onclick="startGame('${k}')" class="text-left rounded-3xl p-4 text-white shadow-md bg-gradient-to-br ${g.from} active:scale-95 transition">
          <div class="text-5xl mb-2">${g.icon}</div>
          <p class="font-black text-lg leading-tight">${g.name}</p>
          <p class="text-xs text-white/90 mt-1">${g.desc}</p>
          <p class="text-[11px] font-bold mt-2 bg-white/25 rounded-full px-2 py-0.5 inline-block">🏆 최고 ${best(k)}${played(k) ? ` · 오늘 ${played(k)}판` : ""}</p>
        </button>`).join("")}</div>
    </div></div>`);
}
async function leavePlayground() { stopGame(); studyStop(); await loadKidTasks(); renderKidHome(); }

// 게임에 쓸 단어: 지금까지 배운 범위(적어도 20개)
async function gameWords() {
  const st = S.settings[S.kid.id] || {};
  if (!st.en_book) return [];
  const all = await getBookWords(st.en_book);
  const ends = S.tasks.filter(t => t.subject === "en" && t.spec && t.spec.book === st.en_book).map(t => Number(t.spec.end) || 0);
  const upto = Math.max(20, ...ends);
  return all.filter(w => w.no <= upto);
}
function gameShell(title, inner, extra = "") {
  return `<div class="min-h-screen bg-gradient-to-b ${extra || "from-sky-100 to-violet-100"} select-none">
    <div class="px-4 pt-3 pb-2 flex items-center gap-2">
      <button onclick="quitGame()" class="w-10 h-10 rounded-full bg-white shadow-sm font-black text-lg">✕</button>
      <p class="flex-1 font-black">${title}</p>
      <span class="font-black text-lg bg-white rounded-full px-3 py-1 shadow-sm">⭐ <span id="gScore">0</span></span>
    </div>
    <div class="px-4"><div class="h-3 bg-white/70 rounded-full overflow-hidden"><div id="gTime" class="h-3 bg-gradient-to-r from-emerald-400 to-lime-400 rounded-full transition-all" style="width:100%"></div></div></div>
    ${inner}</div>`;
}
function quitGame() { if (G && G.right) return endGame(); stopGame(); openPlayground(); }
function gameTimer(ms, onEnd) {
  G.end = Date.now() + ms; G.total = ms;
  G.timer = setInterval(() => {
    const left = G.end - Date.now(), bar = document.getElementById("gTime");
    if (bar) bar.style.width = Math.max(0, left / G.total * 100) + "%";
    if (left <= 0) { clearInterval(G.timer); onEnd(); }
  }, 150);
}
const setScore = () => { const e = document.getElementById("gScore"); if (e) e.textContent = G.score; };
async function startGame(k) {
  S.mode = "game"; stopGame(); studyStart(true);
  try {
    if (k === "pop" || k === "match" || k === "spell") {
      const ws = await gameWords();
      const ok = k === "spell" ? ws.filter(w => /^[a-z]{3,8}$/i.test(w.en)) : ws;
      if (ok.length < 6) { toast("게임에 쓸 단어가 부족해요. 아빠에게 영어 단어장을 정해 달라고 해요."); return openPlayground(); }
      G = { game: k, score: 0, right: 0, wrong: 0, combo: 0, t0: Date.now(), words: ok };
    } else G = { game: k, score: 0, right: 0, wrong: 0, combo: 0, t0: Date.now() };
    ({ pop: popStart, rocket: rocketStart, match: matchStart, spell: spellStart })[k]();
  } catch (e) { fail(e); openPlayground(); }
}

// 🎈 단어 풍선: 뜻을 보고 맞는 영어 풍선 터뜨리기 (60초)
const BALLOON = ["#f472b6", "#60a5fa", "#fbbf24", "#34d399", "#a78bfa", "#fb7185"];
function popStart() {
  view(gameShell("🎈 단어 풍선 터뜨리기", `
    <div class="text-center mt-3"><p class="text-xs font-bold text-slate-500">이 뜻의 영어 풍선을 터뜨려요!</p><p id="popKo" class="text-3xl font-black mt-1 px-4 break-keep"></p></div>
    <div id="popSky" class="relative mx-4 mt-3 rounded-3xl bg-gradient-to-b from-sky-200 to-sky-50 overflow-hidden" style="height:62vh"></div>`, "from-sky-100 to-pink-50"));
  gameTimer(60000, endGame); popRound();
}
function popRound() {
  if (!G) return;
  const w = G.words[Math.floor(Math.random() * G.words.length)];
  const others = shuffle(G.words.filter(x => x.en !== w.en && x.ko !== w.ko)).slice(0, 3);
  G.cur = w; G.choices = shuffle([w, ...others]);
  document.getElementById("popKo").textContent = w.ko;
  const sky = document.getElementById("popSky"); sky.innerHTML = "";
  const lefts = shuffle([4, 28, 52, 76]);
  G.choices.forEach((c, i) => {
    const b = document.createElement("button");
    const dur = 6.5 - Math.min(2.5, G.right * 0.15), delay = Math.random() * 0.8;
    b.className = "balloon absolute bottom-0 flex flex-col items-center";
    b.style.cssText = `left:${lefts[i]}%;width:22%;animation:rise ${dur}s linear ${delay}s forwards;transform:translateY(110%)`;
    b.innerHTML = `<div style="background:${BALLOON[(i + G.right) % BALLOON.length]};width:100%;aspect-ratio:4/5;border-radius:50% 50% 46% 46%;box-shadow:inset -8px -10px 0 rgba(0,0,0,.08)" class="flex items-center justify-center px-1">
      <span class="text-white font-black text-[15px] leading-tight break-all text-center drop-shadow">${esc(c.en)}</span></div><div style="width:2px;height:40px;background:#94a3b8"></div>`;
    b.onclick = () => popHit(b, c);
    b.addEventListener("animationend", () => { if (G && G.cur === w) { G.combo = 0; popRound(); } });   // 놓치면 다음 문제
    sky.appendChild(b);
  });
}
function popHit(b, c) {
  if (!G || !G.cur || b.dataset.done) return;
  if (c === G.cur) {
    G.right++; G.combo++; G.score += 10 + Math.min(G.combo, 5) * 2; setScore();
    b.innerHTML = `<div class="text-5xl pop">💥</div>`; b.style.animationPlayState = "paused";
    speak(c.en); G.cur = null;
    G.to = setTimeout(popRound, 450);
  } else {
    b.dataset.done = 1; G.wrong++; G.combo = 0;
    b.style.opacity = ".3"; b.style.filter = "grayscale(1)";
  }
}

// 🚀 수학 로켓: 답을 골라 로켓 발사 (45초)
function mathChoices(p) {
  const right = SN_MATH.answerText(p), set = new Set([right]);
  if (p.fmt === "pick") return { right, choices: shuffle([...(p.opts || [right])]) };
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pk = a => a[Math.floor(Math.random() * a.length)];
  for (let g = 0; set.size < 4 && g < 60; g++) {
    let v;
    if (p.fmt === "int") { const x = Number(p.ans) + pk([-10, -2, -1, 1, 2, 10, R(3, 9), -R(3, 9)]); if (x >= 0) v = String(x); }
    else if (p.fmt === "dec") { const d = (String(p.ans).split(".")[1] || "").length || 1, st = 10 ** -d; const x = Number(p.ans) + pk([-1, 1, -10 * st, 10 * st, st, -st, 2 * st]); if (x > 0) v = String(Number(x.toFixed(d))); }
    else if (p.fmt === "frac") { const n = p.ans.n + pk([-1, 1, 2, -2]), d = p.ans.d + pk([0, 0, 1, -1]); if (n > 0 && d > 1) v = p.form === "improper" ? (n > d ? `${n}/${d}` : "") : SN_MATH.fracText(SN_MATH._red(n, d)); }
    else if (p.fmt === "divr") { const q2 = Math.max(0, p.ans.q + pk([-1, 1, 0])), r2 = Math.max(0, p.ans.r + pk([-1, 1, 2, 0])); v = `몫 ${q2}, 나머지 ${r2}`; }
    if (v) set.add(v);
  }
  return { right, choices: shuffle([...set]) };
}
// 로켓: 내 과제 연산 + 우리 학년 분수 문제도 섞어서
const ROCKET_FRAC = { 3: ["frac3", "fracof"], 4: ["fracadd", "fracsub"], 5: ["fracaddd", "fracsubd", "reduce"], 6: ["fracdiv", "fracmul"] };
function rocketKinds() {
  const st = S.settings[S.kid.id] || {};
  const ks = (st.math_kinds || []).filter(k => SN_MATH.KINDS[k]);
  const base = ks.length ? ks : SN_MATH.DEFAULT_KINDS[contentGrade(S.kid.grade, SN_MATH.DEFAULT_KINDS)] || ["times"];
  const fr = (ROCKET_FRAC[contentGrade(S.kid.grade, SN_MATH.DEFAULT_KINDS)] || []).filter(k => SN_MATH.KINDS[k] && !base.includes(k));
  return base.concat(fr);
}
function rocketStart() {
  view(gameShell("🚀 수학 로켓", `
    <div class="relative mx-4 mt-3 rounded-3xl overflow-hidden" style="height:34vh;background:linear-gradient(#0f172a,#312e81 60%,#7c3aed)">
      <div class="absolute inset-0" style="background-image:radial-gradient(white 1px,transparent 1px);background-size:28px 28px;opacity:.35"></div>
      <div id="rkAlt" class="absolute top-2 right-3 text-white font-black text-sm">🛰️ 0 km</div>
      <div id="rocket" class="absolute left-1/2 -translate-x-1/2 text-6xl transition-all duration-500" style="bottom:4%">🚀</div>
      <div class="absolute bottom-0 inset-x-0 h-4 bg-emerald-500"></div>
    </div>
    <div class="mx-4 mt-3 bg-white rounded-3xl shadow-sm p-5 text-center"><p id="rkQ" class="text-3xl font-black break-keep"></p></div>
    <div id="rkC" class="mx-4 mt-3 grid grid-cols-2 gap-2"></div>`, "from-indigo-100 to-violet-100"));
  G.kinds = rocketKinds(); gameTimer(45000, endGame); rocketRound();
}
function rocketRound() {
  if (!G) return;
  const p = SN_MATH.makeSet(G.kinds, 1)[0], c = mathChoices(p);
  G.cur = c.right; G.p = p;
  document.getElementById("rkQ").textContent = p.q + (/\?$/.test(p.q) ? "" : " = ?");
  document.getElementById("rkC").innerHTML = c.choices.map(x => `<button class="rkBtn bg-white rounded-2xl py-4 text-xl font-black shadow-sm active:scale-95 transition">${esc(x)}</button>`).join("");
  document.querySelectorAll(".rkBtn").forEach(b => b.onclick = () => rocketHit(b, b.textContent));
}
function rocketHit(b, v) {
  if (!G || G.locked) return;
  if (v === G.cur) {
    G.right++; G.combo++; G.score += 10 + Math.min(G.combo, 5) * 2; setScore();
    b.classList.add("!bg-emerald-500", "!text-white");
    const r = document.getElementById("rocket"); r.style.bottom = Math.min(70, 4 + G.right * 6) + "%";
    document.getElementById("rkAlt").textContent = `🛰️ ${G.right * 100} km`;
    G.locked = true; G.to = setTimeout(() => { G.locked = false; rocketRound(); }, 350);
  } else {
    G.wrong++; G.combo = 0; b.classList.add("!bg-rose-400", "!text-white"); b.disabled = true;
  }
}

// 🃏 짝 맞추기: 영어 카드와 뜻 카드 6쌍
function matchStart() {
  const ws = shuffle(G.words).slice(0, 6);
  G.cards = shuffle(ws.flatMap((w, i) => [{ id: i, t: w.en, en: true, w }, { id: i, t: w.ko, en: false, w }]));
  G.open = []; G.done = new Set(); G.moves = 0;
  view(gameShell("🃏 짝 맞추기", `<p class="text-center text-xs font-bold text-slate-500 mt-3">영어와 뜻이 같은 카드 두 장을 찾아요!</p>
    <div id="mGrid" class="grid grid-cols-3 gap-2 mx-4 mt-3"></div>`, "from-amber-50 to-orange-100"));
  gameTimer(180000, endGame); matchDraw();
}
function matchDraw() {
  document.getElementById("mGrid").innerHTML = G.cards.map((c, i) => {
    const show = G.open.includes(i) || G.done.has(c.id);
    return `<button onclick="matchTap(${i})" class="rounded-2xl shadow-sm font-black flex items-center justify-center text-center p-1 break-keep transition ${G.done.has(c.id) ? "bg-emerald-100 text-emerald-700 opacity-70" : show ? "bg-white text-slate-800" : "bg-gradient-to-br from-amber-400 to-orange-500 text-white text-3xl"}" style="height:16vh;font-size:${show ? (c.t.length > 8 ? 14 : 18) : 30}px">${show ? esc(c.t) : "?"}</button>`;
  }).join("");
}
function matchTap(i) {
  if (!G || G.busy || G.open.includes(i) || G.done.has(G.cards[i].id)) return;
  G.open.push(i); if (G.cards[i].en) speak(G.cards[i].t);
  matchDraw();
  if (G.open.length < 2) return;
  G.moves++;
  const [a, b] = G.open.map(x => G.cards[x]);
  if (a.id === b.id && a.en !== b.en) {
    G.done.add(a.id); G.right++; G.score += 20; setScore(); G.open = [];
    setTimeout(matchDraw, 200);
    if (G.done.size === 6) { G.score += Math.max(0, 120 - Math.round((Date.now() - G.t0) / 1000)) + Math.max(0, 60 - G.moves * 3); setScore(); G.cleared = true; G.to = setTimeout(endGame, 600); }
  } else { G.busy = true; G.wrong++; G.to = setTimeout(() => { if (!G) return; G.open = []; G.busy = false; matchDraw(); }, 800); }
}

// 🧩 철자 블록: 뜻을 보고 글자 블록을 차례로 눌러 단어 완성 (5단어)
function spellStart() {
  G.list = shuffle(G.words).slice(0, 5); G.wi = 0;
  view(gameShell("🧩 철자 블록", `<div class="text-center mt-3"><p id="spN" class="text-xs font-bold text-slate-500"></p><p id="spKo" class="text-3xl font-black mt-1 px-4 break-keep"></p>
      <button onclick="G && speak(G.w.en)" class="mt-2 text-sm bg-white rounded-full px-3 py-1 shadow-sm">🔊 들어 보기</button></div>
    <div id="spSlots" class="flex flex-wrap justify-center gap-1.5 mx-4 mt-5"></div>
    <div id="spTiles" class="flex flex-wrap justify-center gap-2 mx-4 mt-6"></div>
    <div class="text-center mt-5"><button onclick="spellHint()" class="text-sm font-bold bg-amber-100 text-amber-800 rounded-full px-4 py-2">💡 힌트 (−5점)</button></div>`, "from-emerald-50 to-teal-100"));
  gameTimer(150000, endGame); spellWord();
}
function spellWord() {
  if (!G) return;
  if (G.wi >= G.list.length) { G.cleared = true; return endGame(); }
  G.w = G.list[G.wi]; G.pos = 0; G.hints = 0; G.miss = 0;
  const letters = G.w.en.toLowerCase().split("").map((ch, i) => ({ ch, i, used: false }));
  G.tiles = shuffle(letters);
  for (let k = 0; k < 10 && G.tiles.map(t => t.ch).join("") === G.w.en.toLowerCase(); k++) G.tiles = shuffle(letters);   // 처음부터 정답 순서면 다시 섞기
  document.getElementById("spN").textContent = `${G.wi + 1} / ${G.list.length} 단어`;
  document.getElementById("spKo").textContent = G.w.ko;
  spellDraw();
}
function spellDraw() {
  const en = G.w.en.toLowerCase();
  document.getElementById("spSlots").innerHTML = en.split("").map((ch, i) => `<div class="w-10 h-12 rounded-xl border-2 ${i < G.pos ? "bg-emerald-500 border-emerald-500 text-white" : "bg-white border-slate-300"} flex items-center justify-center text-2xl font-black">${i < G.pos ? ch : ""}</div>`).join("");
  document.getElementById("spTiles").innerHTML = G.tiles.map((t, k) => t.used ? "" : `<button onclick="spellTap(${k})" class="w-12 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white text-2xl font-black shadow-md active:scale-90 transition">${t.ch}</button>`).join("");
}
function spellTap(k) {
  if (!G || G.locked) return;
  const t = G.tiles[k], need = G.w.en.toLowerCase()[G.pos];
  if (t.ch === need) {
    t.used = true; G.pos++; spellDraw();
    if (G.pos === G.w.en.length) {
      G.right++; G.score += Math.max(5, 20 - G.hints * 5 - G.miss * 2); setScore(); speak(G.w.en);
      G.locked = true; G.to = setTimeout(() => { G.locked = false; G.wi++; spellWord(); }, 900);
    }
  } else {
    G.miss++; G.wrong++;
    const btn = document.querySelectorAll("#spTiles button")[G.tiles.filter((x, j) => !x.used && j < k).length];
    if (btn) btn.animate([{ transform: "translateX(-5px)" }, { transform: "translateX(5px)" }], { duration: 80, iterations: 3 });
  }
}
function spellHint() {
  if (!G || G.locked) return;
  const need = G.w.en.toLowerCase()[G.pos], k = G.tiles.findIndex(t => !t.used && t.ch === need);
  if (k >= 0) { G.hints++; spellTap(k); }
}

// 게임 끝: 점수 저장 + 성공이면 보상
async function endGame() {
  if (!G) return;
  const g = G; S.mode = "result"; stopGame(); studyStop();
  const k = g.game;
  const cleared = k === "pop" || k === "rocket" ? g.right >= 8 : !!g.cleared;
  const prevBest = Math.max(0, ...S.gameScores.filter(x => x.game === k).map(x => x.score));
  let reward = 0;
  view(`<div class="min-h-screen bg-gradient-to-b ${cleared ? "from-amber-100 to-pink-100" : "from-slate-100 to-sky-100"} p-6 pt-16 text-center">
    <div class="text-7xl pop">${cleared ? "🏆" : "💪"}</div>
    <p class="text-3xl font-black mt-3">${cleared ? "성공!" : "아깝다!"}</p>
    <p class="text-slate-600 font-bold mt-1">${GAMES[k].name} · ${GAMES[k].need}</p>
    <div class="bg-white rounded-3xl shadow-sm p-5 mt-6">
      <p class="text-5xl font-black text-indigo-700">⭐ ${g.score}</p>
      <p class="text-sm text-slate-500 mt-2">맞힌 것 ${g.right}개${g.wrong ? ` · 틀린 것 ${g.wrong}개` : ""}</p>
      ${g.score > prevBest ? `<p class="mt-2 font-black text-pink-600 pop">🎉 새 최고 점수!</p>` : `<p class="mt-2 text-sm text-slate-500">최고 점수 ${prevBest}</p>`}
      <p id="gReward" class="mt-3 font-black text-emerald-700"></p>
    </div>
    <button onclick="startGame('${k}')" class="w-full mt-6 bg-indigo-600 text-white font-black text-lg rounded-2xl py-4">🔁 한 번 더</button>
    <button onclick="openPlayground()" class="w-full mt-3 bg-white font-black rounded-2xl py-3.5 shadow-sm">🎮 놀이터로</button>
  </div>`);
  try {
    const row = { kid_id: S.kid.id, day: today(), game: k, score: Math.min(100000, g.score), cleared };
    const { error } = await db.from("game_scores").insert(row);
    if (!error) S.gameScores.unshift({ ...row, created_at: new Date().toISOString() });
    if (cleared) {
      const n = gameRewardsToday();
      if (n < GAME_REWARD_MAX && await addPoint(today(), `게임 성공 보상 (${n + 1}/${GAME_REWARD_MAX})`, GAME_REWARD)) {
        reward = GAME_REWARD;
        S.points = (await q(db.from("points").select("*").eq("kid_id", S.kid.id), "포인트")) || S.points;
      }
      const el = document.getElementById("gReward");
      if (el) el.textContent = reward ? `🎁 +${reward}P 받았어요! (오늘 ${n + 1}/${GAME_REWARD_MAX})` : "오늘 게임 보상은 다 받았어요. 내일 또 받아요!";
    }
  } catch (e) { console.error(e); }
}
