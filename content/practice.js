// =====================================================================
// 우리집 공부방: 💪 더 풀기 · 📒 오답노트 · ✏️ 연습장 · 💾 풀던 곳 이어 하기 · 한글 발음
// (index.html 의 S, db, q, view, toast, esc, speak, addPoint, mathInputs 등을 씀)
// =====================================================================

// ---------------- 한글 발음 (아빠 화면에서 아이별로 끌 수 있음) ----------------
function HG(en) {
  const st = (S.kid && S.settings[S.kid.id]) || {};
  if (st.show_hangul === false) return "";
  return (window.SN_HANGUL || {})[String(en || "").trim().toLowerCase()] || "";
}
const hgTag = (en, cls = "") => { const h = HG(en); return h ? `<span class="hg ${cls}">[${esc(h)}]</span>` : ""; };

// ---------------- 💾 풀던 곳 이어 하기 (이 폰에 저장, 3일 지나면 버림) ----------------
const KEEP_MS = 3 * 864e5;
const PROG = {
  get(id) { try { const v = JSON.parse(localStorage.getItem("sn_prog_" + id) || "null"); return v && Date.now() - v.at < KEEP_MS ? v : null; } catch (e) { return null; } },
  set(id, v) { try { localStorage.setItem("sn_prog_" + id, JSON.stringify({ ...v, at: Date.now() })); } catch (e) {} },
  del(id) { try { localStorage.removeItem("sn_prog_" + id); } catch (e) {} },
};
// 오래된 저장(이어 하기·연습장) 지우기
function cleanLocal() {
  try {
    const old = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!/^sn_(prog_|pad:)/.test(k)) continue;
      let at = 0; try { at = (JSON.parse(localStorage.getItem(k)) || {}).at || 0; } catch (e) {}
      if (Date.now() - at > KEEP_MS) old.push(k);
    }
    old.forEach(k => localStorage.removeItem(k));
  } catch (e) {}
}

// ---------------- ✏️ 연습장: 손가락으로 쓰고 지우기 (문제마다 자동 저장) ----------------
const PAD = { key: null, strokes: [], mode: "pen", cur: null, ctx: null, w: 0, h: 0 };
const padIsOpen = () => LS.get("sn_pad_open") === "1";
function padHtml(key) {
  const open = padIsOpen();
  return `<div class="mt-4" data-pad="${esc(key)}">
    <button onclick="padToggle()" id="padBtn" class="w-full bg-white/80 border-2 border-dashed border-slate-300 rounded-2xl py-2.5 font-bold text-slate-600">${open ? "✏️ 연습장 접기" : "✏️ 연습장 펴기 (손가락으로 쓰고 지워요)"}</button>
    <div id="padBox" class="${open ? "" : "hidden"} mt-2">
      <div class="flex gap-2 mb-2">
        <button id="padPen" onclick="padMode('pen')" class="flex-1 rounded-xl py-2 font-bold shadow-sm">✏️ 쓰기</button>
        <button id="padErase" onclick="padMode('erase')" class="flex-1 rounded-xl py-2 font-bold shadow-sm">🧽 지우개</button>
        <button onclick="padClear()" class="flex-1 rounded-xl py-2 font-bold shadow-sm bg-white">🗑️ 다 지우기</button>
      </div>
      <canvas id="pad" class="w-full bg-white rounded-2xl border border-slate-200 block" style="height:280px;touch-action:none"></canvas>
      <p class="text-[11px] text-slate-400 mt-1 text-center">쓴 것은 자동으로 저장돼요 💾</p>
    </div></div>`;
}
function padInit(key) {
  PAD.key = key; PAD.cur = null;
  try { const v = JSON.parse(localStorage.getItem("sn_pad:" + key) || "null"); PAD.strokes = (v && v.s) || []; } catch (e) { PAD.strokes = []; }
  padModeBtns();
  const c = document.getElementById("pad"); if (!c) return;
  const pos = e => { const r = c.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000) / 1000, Math.round((e.clientY - r.top) / r.height * 1000) / 1000]; };
  c.addEventListener("pointerdown", e => {
    e.preventDefault(); try { c.setPointerCapture(e.pointerId); } catch (x) {}
    PAD.cur = { m: PAD.mode, p: [pos(e)] }; PAD.strokes.push(PAD.cur); padDraw();
  });
  c.addEventListener("pointermove", e => {
    if (!PAD.cur) return; e.preventDefault();
    if (PAD.cur.p.length < 1500) PAD.cur.p.push(pos(e));
    padStroke(PAD.cur, PAD.cur.p.length - 2);
  });
  const end = () => { if (!PAD.cur) return; PAD.cur = null; padSave(); };
  c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end); c.addEventListener("pointerleave", end);
  if (padIsOpen()) padSize();
}
function padSize() {
  const c = document.getElementById("pad"); if (!c || !c.clientWidth) return;
  const r = window.devicePixelRatio || 1;
  PAD.w = c.clientWidth; PAD.h = c.clientHeight;
  c.width = Math.round(PAD.w * r); c.height = Math.round(PAD.h * r);
  PAD.ctx = c.getContext("2d"); PAD.ctx.setTransform(r, 0, 0, r, 0, 0);
  padDraw();
}
function padStroke(s, from = 0) {
  const g = PAD.ctx; if (!g) return;
  g.globalCompositeOperation = s.m === "erase" ? "destination-out" : "source-over";
  g.strokeStyle = "#1e293b"; g.lineWidth = s.m === "erase" ? 26 : 3; g.lineCap = "round"; g.lineJoin = "round";
  g.beginPath();
  const p = s.p, a = p[Math.max(0, from)];
  g.moveTo(a[0] * PAD.w, a[1] * PAD.h);
  if (p.length === 1) g.lineTo(a[0] * PAD.w + 0.1, a[1] * PAD.h + 0.1);
  for (let i = Math.max(0, from) + 1; i < p.length; i++) g.lineTo(p[i][0] * PAD.w, p[i][1] * PAD.h);
  g.stroke();
}
function padDraw() { const g = PAD.ctx; if (!g) return; g.clearRect(0, 0, PAD.w, PAD.h); PAD.strokes.forEach(s => padStroke(s)); }
function padSave() {
  if (!PAD.key) return;
  try { localStorage.setItem("sn_pad:" + PAD.key, JSON.stringify({ at: Date.now(), s: PAD.strokes.slice(-300) })); } catch (e) {}
}
function padToggle() {
  const open = !padIsOpen(); LS.set("sn_pad_open", open ? "1" : "0");
  const b = document.getElementById("padBox"); if (b) b.classList.toggle("hidden", !open);
  const t = document.getElementById("padBtn"); if (t) t.textContent = open ? "✏️ 연습장 접기" : "✏️ 연습장 펴기 (손가락으로 쓰고 지워요)";
  if (open) padSize();
}
function padMode(m) { PAD.mode = m; padModeBtns(); }
function padModeBtns() {
  const on = "bg-indigo-600 text-white", off = "bg-white";
  const p = document.getElementById("padPen"), e = document.getElementById("padErase");
  if (p) p.className = `flex-1 rounded-xl py-2 font-bold shadow-sm ${PAD.mode === "pen" ? on : off}`;
  if (e) e.className = `flex-1 rounded-xl py-2 font-bold shadow-sm ${PAD.mode === "erase" ? on : off}`;
}
function padClear() { PAD.strokes = []; padSave(); padDraw(); }
function padDrop(prefix) {
  try {
    const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith("sn_pad:" + prefix)) ks.push(k); }
    ks.forEach(k => localStorage.removeItem(k));
  } catch (e) {}
}

// ---------------- 📒 오답노트 기록 ----------------
const noteKey = (subject, it) => (subject === "en" ? String(it.en || "").trim().toLowerCase() : `${it.kind}|${it.q}`).slice(0, 200);
function noteWrong(subject, it) {
  if (!S.kid || S.role !== "kid" || !it) return;
  const key = noteKey(subject, it); if (!key) return;
  const data = subject === "en" ? { en: it.en, ko: it.ko } : { kind: it.kind, q: it.q, fmt: it.fmt, ans: it.ans, ...(it.reduce ? { reduce: true } : {}), ...(it.form ? { form: it.form } : {}), ...(it.opts ? { opts: it.opts } : {}) };
  S.notes = S.notes || [];
  const ex = S.notes.find(n => n.subject === subject && n.key === key);
  if (ex) ex.miss = (ex.miss || 1) + 1;
  else S.notes.push({ id: null, kid_id: S.kid.id, subject, key, data, miss: 1, cleared: false, last_wrong: today() });
  try { db.rpc("note_wrong", { p_kid: S.kid.id, p_subject: subject, p_key: key, p_data: data }).then(r => { if (r && r.error) console.warn("오답노트", r.error); }, () => {}); } catch (e) {}
}
async function loadNotes(importOld) {
  try {
    const r = await db.from("wrong_notes").select("*").eq("kid_id", S.kid.id).eq("cleared", false);
    if (r.error) throw r.error;
    S.notes = r.data || []; S.notesOk = true;
  } catch (e) { S.notes = S.notes || []; S.notesOk = false; return; }
  // 처음 한 번: 지난 영어 시험에서 틀린 단어를 오답노트로 가져오기
  const flag = "sn_noteimp_" + S.kid.id;
  if (importOld && !LS.get(flag)) {
    LS.set(flag, "1");   // 처음 열 때 한 번만 (다 졸업해서 빈 뒤에 다시 가져오지 않게)
    if (S.notes.length) return;
    const ts = S.tasks.filter(t => t.subject === "en" && t.detail && (t.detail.wrong || []).length);
    let n = 0;
    for (const t of ts) {
      const words = await getBookWords(t.detail.book || (t.spec || {}).book);
      for (const en of t.detail.wrong) { const w = words.find(x => x.en === en); if (w && n < 60) { noteWrong("en", w); n++; } }
    }
    if (n) { await new Promise(r => setTimeout(r, 400)); return loadNotes(false); }
  }
}

// ---------------- 🎁 추가 포인트 (더 풀기 10개 맞힐 때마다 1P · 오답노트 시험 통과 1P · 하루 한도) ----------------
const EXTRA_RE = /^(더 풀기 보상|오답노트 통과)/;   // (예전 '오답노트 통과'도 하루 한도에 셈)
const extraCap = () => (S.fam && S.fam.extra_cap != null ? num(S.fam.extra_cap) : 3);
const extraToday = () => num(S.points.filter(p => p.kid_id === S.kid.id && p.day === today() && EXTRA_RE.test(p.reason)).reduce((a, p) => a + num(p.amount), 0));
async function extraReward(kind) {
  if (extraToday() + 1 > extraCap()) { toast(`오늘 추가 포인트(${extraCap()}P)는 다 받았어요. 내일 또 받아요! 💪`, 2600); return 0; }
  const n = S.points.filter(p => p.kid_id === S.kid.id && p.day === today() && EXTRA_RE.test(p.reason)).length;
  try {
    if (await addPoint(today(), `${kind} (${n + 1})`, 1)) {
      S.points = (await q(db.from("points").select("*").eq("kid_id", S.kid.id), "포인트")) || S.points;
      toast(`🎉 +1P 받았어요! (오늘 추가 ${extraToday()}/${extraCap()}P)`, 2600);
      return 1;
    }
  } catch (e) { fail(e); }
  return 0;
}

// ---------------- 🧩 철자 맞추기 문제 (영어 시험·오답노트 시험·더 풀기에 섞기) ----------------
const SPELL_SLIP = 1;   // 틀린 글자 1번까지는 정답으로
const canSpell = w => /^[a-z]{2,12}$/i.test(String((w && w.en) || ""));
const spellCount = n => n >= 10 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0;   // 10문제 이상이면 3개, 4문제 이상이면 2개
function spellQ(w) {
  const en = w.en.toLowerCase(), letters = en.split("");
  let tiles = shuffle(letters);
  for (let k = 0; k < 10 && tiles.join("") === en; k++) tiles = shuffle(letters);   // 처음부터 정답 순서면 다시 섞기
  return { type: "spell", dir: "spell", w, tiles: tiles.map(ch => ({ ch, used: false })), pos: 0, miss: 0 };
}
// 문제 목록 중 몇 개를 철자 문제로 바꾸기 (wOf: 문제 → 단어)
function mixSpell(qs, wOf) {
  const can = shuffle(qs.map((q, i) => i).filter(i => canSpell(wOf(qs[i]))));
  can.slice(0, spellCount(qs.length)).forEach(i => { qs[i] = spellQ(wOf(qs[i])); });
  return qs;
}
function spellSlots(Q) {
  const en = Q.w.en.toLowerCase();
  return en.split("").map((ch, i) => `<div class="w-9 h-11 rounded-xl border-2 ${i < Q.pos ? "bg-emerald-500 border-emerald-500 text-white" : "bg-white border-slate-300"} flex items-center justify-center text-xl font-black">${i < Q.pos ? esc(ch) : ""}</div>`).join("");
}
function spellTiles(Q, tapFn) {
  return Q.tiles.map((t, k) => t.used ? "" : `<button data-k="${k}" onclick="${tapFn}(${k})" class="w-12 h-14 rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white text-2xl font-black shadow-md active:scale-90 transition">${esc(t.ch)}</button>`).join("");
}
// ref: 지금 문제를 가리키는 식 (예: "PX.q"), tapFn: 글자 누를 때 부를 함수 이름
function spellHtml(Q, ref, tapFn, head = "") {
  return `<p class="text-sm font-bold text-slate-500 mb-2">${head}🧩 글자를 차례대로 눌러 단어를 만들어요</p>
    <div class="bg-white rounded-3xl shadow-sm p-5 text-center mb-4"><p class="text-3xl font-black break-keep">${esc(Q.w.ko)}</p>
      <button onclick="speak(${ref}.w.en)" class="mt-2 text-sm bg-sky-50 rounded-full px-3 py-1">🔊 들어 보기</button>
      <div id="spSlots" class="flex flex-wrap justify-center gap-1.5 mt-4">${spellSlots(Q)}</div></div>
    <div id="spTiles" class="flex flex-wrap justify-center gap-2">${spellTiles(Q, tapFn)}</div>
    <p class="text-center text-[11px] text-slate-400 mt-3">틀린 글자는 ${SPELL_SLIP}번까지 괜찮아요</p>
    <div id="spFb" class="h-12 flex items-center justify-center font-black text-lg"></div>`;
}
// 글자 하나 누르기 → "miss" | "step" | "done" (done이면 Q.ok에 정답 여부)
function spellTapQ(Q, k, tapFn) {
  if (!Q || Q.done) return null;
  const t = Q.tiles[k]; if (!t || t.used) return null;
  if (t.ch === Q.w.en.toLowerCase()[Q.pos]) {
    t.used = true; Q.pos++;
    const sl = document.getElementById("spSlots"), ti = document.getElementById("spTiles");
    if (sl) sl.innerHTML = spellSlots(Q);
    if (ti) ti.innerHTML = spellTiles(Q, tapFn);
    if (Q.pos < Q.tiles.length) return "step";
    Q.done = true; Q.ok = Q.miss <= SPELL_SLIP;
    const fb = document.getElementById("spFb");
    if (fb) fb.innerHTML = Q.ok ? `<span class="text-emerald-600 pop">⭕ 정답! ${esc(Q.w.en)}</span>` : `<span class="text-rose-600 pop">❌ 글자를 ${Q.miss}번 틀렸어요 · ${esc(Q.w.en)}</span>`;
    speak(Q.w.en);
    return "done";
  }
  Q.miss++;
  const btn = document.querySelector(`#spTiles button[data-k="${k}"]`);
  if (btn) btn.animate([{ transform: "translateX(-5px)" }, { transform: "translateX(5px)" }], { duration: 80, iterations: 3 });
  if (Q.miss === SPELL_SLIP + 1) { const fb = document.getElementById("spFb"); if (fb) fb.innerHTML = `<span class="text-rose-500 text-sm">끝까지 만들어 봐요 💪</span>`; }
  return "miss";
}

// ---------------- 💪 더 풀기 메뉴 ----------------
const PX_BLOCK = 10, PX_NEED = 8;
let PX = null;
const FRAC_KINDS = () => Object.keys(SN_MATH.KINDS).filter(k => /분수|약분/.test(SN_MATH.KINDS[k].label));
function myKindsDefault() {
  const st = S.settings[S.kid.id] || {};
  const ks = (st.math_kinds || []).filter(k => SN_MATH.KINDS[k]);
  return ks.length ? ks : SN_MATH.DEFAULT_KINDS[contentGrade(S.kid.grade, SN_MATH.DEFAULT_KINDS)] || ["times"];
}
async function openMore() {
  S.mode = "more"; if (window.stopGame) stopGame(); studyStop(); PX = null;
  await loadNotes(true);
  const g = Number(contentGrade(S.kid.grade, SN_MATH.DEFAULT_KINDS));
  const opts = [3, 4, 5, 6].filter(x => x <= g).map(x => `<optgroup label="초${x}">${Object.entries(SN_MATH.KINDS).filter(([, v]) => v.grade === x).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join("")}</optgroup>`).join("");
  const nEn = S.notes.filter(n => n.subject === "en").length, nMa = S.notes.filter(n => n.subject === "math").length;
  view(`<div class="safe-b min-h-screen bg-gradient-to-b from-emerald-50 to-sky-50">
    <div class="sticky top-0 z-10 px-4 py-3 flex items-center gap-2 bg-emerald-50/90 backdrop-blur">
      <button onclick="leaveMore()" class="w-10 h-10 rounded-full bg-white shadow-sm font-black text-lg">←</button>
      <p class="flex-1 font-black text-lg">💪 더 풀기</p>
      <span class="text-xs font-bold bg-white rounded-full px-3 py-1.5 shadow-sm">🎁 오늘 추가 ${extraToday()}/${extraCap()}P</span>
    </div>
    <div class="px-4 pb-8 space-y-3">
      <p class="text-sm text-slate-600"><b>10문제 중 8개 이상 맞히면 +1P</b> (오답노트와 합쳐 하루 ${extraCap()}P까지) · 틀린 문제는 📒 오답노트에 모여요</p>
      <button id="pxEnBtn" onclick="pxStart('en')" class="w-full text-left rounded-3xl p-4 text-white shadow-md bg-gradient-to-br from-sky-400 to-blue-600 flex items-center gap-3 active:scale-[.98] transition">
        <div class="text-4xl">🔤</div><div class="flex-1"><p class="font-black text-xl">영어 문제 풀기</p><p class="text-xs text-white/90">뜻 고르기 · 영어 고르기 · 듣고 고르기</p></div><span class="text-2xl">›</span></button>
      <div class="rounded-3xl p-4 text-white shadow-md bg-gradient-to-br from-violet-400 to-fuchsia-600">
        <div class="flex items-center gap-3"><div class="text-4xl">🔢</div><div class="flex-1"><p class="font-black text-xl">수학 문제 풀기</p><p class="text-xs text-white/90">풀 문제를 골라요</p></div></div>
        <select id="pxKind" class="w-full mt-3 rounded-xl px-3 py-2.5 text-slate-800 font-bold">
          <option value="mine">📌 내 과제 연산 섞어서</option><option value="frac">🍕 분수만 모아서</option>${opts}</select>
        <button id="pxMaBtn" onclick="pxStart('math')" class="w-full mt-2 bg-white text-violet-700 font-black rounded-xl py-3">시작 ▶</button></div>
      <button id="noteBtn" onclick="openNotes()" class="w-full text-left rounded-3xl p-4 shadow-md bg-white flex items-center gap-3 active:scale-[.98] transition border-2 border-rose-100">
        <div class="text-4xl">📒</div><div class="flex-1"><p class="font-black text-xl">오답노트</p><p class="text-xs text-slate-500">틀린 영어 ${nEn}개 · 틀린 수학 ${nMa}개 · 시험 통과하면 +1P</p></div><span class="text-2xl text-rose-400">›</span></button>
    </div></div>`);
}
async function leaveMore() { PX = null; studyStop(); await loadKidTasks(); renderKidHome(); }

// 영어 문제 하나 만들기 (뜻 고르기 / 영어 고르기 / 듣고 고르기)
function pxEnQ(w, pool, dir) {
  if (!dir) { const r = Math.random(); dir = r < 0.4 ? "en2ko" : r < 0.75 ? "ko2en" : "listen"; }
  const key = dir === "ko2en" ? "en" : "ko";
  const others = shuffle(pool.filter(x => x.en !== w.en && x[key] !== w[key]));
  const opts = [];
  for (const o of others) { if (opts.length >= 3) break; if (!opts.includes(o[key])) opts.push(o[key]); }
  const choices = shuffle([w[key], ...opts]);
  return { type: "en", w, dir, choices, ans: choices.indexOf(w[key]) };
}
async function enPool() {
  let ws = await gameWords();
  if (ws.length < 8) ws = (await getBookWords("builtin:" + contentGrade(S.kid.grade, window.SN_WORDS || {}))).slice(0, 60);
  return ws;
}
async function pxStart(mode) {
  try {
    if (mode === "en") {
      const pool = await enPool();
      if (pool.length < 4) return toast("영어 단어가 부족해요. 아빠에게 말해 줘요.");
      PX = { mode, pool, right: 0, total: 0, since: 0, uR: 0, uT: 0, last: [] };
    } else {
      const v = (document.getElementById("pxKind") || {}).value || "mine";
      const kinds = v === "mine" ? myKindsDefault() : v === "frac" ? FRAC_KINDS().filter(k => SN_MATH.KINDS[k].grade <= Number(contentGrade(S.kid.grade, SN_MATH.DEFAULT_KINDS))) : [v];
      PX = { mode, kinds: kinds.length ? kinds : myKindsDefault(), right: 0, total: 0, since: 0, uR: 0, uT: 0, n: 0 };
    }
    S.mode = "px"; studyStart(false); pxNext();
  } catch (e) { fail(e); }
}
function pxMake() {
  if (PX.mode === "en") {
    const fresh = PX.pool.filter(w => !PX.last.includes(w.en));
    const w = (fresh.length ? fresh : PX.pool)[Math.floor(Math.random() * (fresh.length || PX.pool.length))];
    PX.last.push(w.en); if (PX.last.length > Math.min(8, PX.pool.length - 1)) PX.last.shift();
    return canSpell(w) && Math.random() < 0.2 ? spellQ(w) : pxEnQ(w, PX.pool);
  }
  PX.n++;
  return { type: "math", p: SN_MATH.makeSet(PX.kinds, 1)[0] };
}
function pxNext() {
  if (!PX) return;
  if (PX.mode === "note") {
    PX.i++;
    if (PX.i >= PX.qs.length) return noteFinish();
    PX.q = PX.qs[PX.i];
  } else {
    PX.q = pxMake();
    padDrop("px_");
  }
  pxRender();
}
const pxPadKey = () => PX.mode === "note" ? "nt_" + PX.i : "px_" + PX.n;
function pxRender() {
  const Q = PX.q, note = PX.mode === "note";
  const title = note ? "📝 오답노트 시험" : PX.mode === "en" ? "🔤 영어 문제 풀기" : "🔢 수학 문제 풀기";
  const status = note
    ? `<div class="h-2 bg-slate-200 rounded-full mb-2"><div class="h-2 bg-rose-500 rounded-full" style="width:${Math.round(PX.i / PX.qs.length * 100)}%"></div></div>
       <p class="text-sm font-bold text-slate-500 mb-2">${PX.i + 1} / ${PX.qs.length} · 맞히면 오답노트에서 졸업 🎓</p>`
    : `<div class="bg-white rounded-2xl p-3 mb-3 shadow-sm"><div class="flex justify-between text-sm font-bold"><span>✅ ${PX.right}개 맞힘 <span class="text-slate-400">(${PX.total}문제)</span></span><span class="text-emerald-700">🎁 이번 10문제 ${PX.bR || 0}/${PX.bT || 0}</span></div>
       <div class="flex gap-1 mt-2">${Array.from({ length: PX_BLOCK }, (_, i) => `<div class="h-2.5 flex-1 rounded-full ${i < (PX.bT || 0) ? ((PX.bRes || [])[i] ? "bg-emerald-400" : "bg-rose-300") : "bg-slate-100"}"></div>`).join("")}</div>
       <p class="text-[11px] text-slate-500 mt-1">10문제 중 ${PX_NEED}개 이상 맞히면 +1P · 오늘 추가 포인트 ${extraToday()}/${extraCap()}P</p></div>
`;
  view(`<div class="sticky top-0 z-10 bg-slate-100/95 backdrop-blur px-4 py-3 flex items-center gap-2">
      <button onclick="${note ? "noteQuit()" : "pxLeave()"}" class="w-10 h-10 rounded-full bg-white shadow-sm font-black text-lg">←</button>
      <p class="flex-1 font-black">${title}</p></div>
    <div class="px-4 pb-8">${status}${pxQHtml(Q)}</div>`);
  if (Q.type === "spell") return;
  if (Q.type === "en") { if (Q.dir !== "ko2en") speak(Q.w.en); return; }
  padInit(pxPadKey());
  const f = document.querySelector("#mIn input"); if (f) f.focus();
  document.querySelectorAll("#mIn input").forEach(el => el.addEventListener("keydown", e => { if (e.key === "Enter") pxMathSubmit(); }));
}
function pxQHtml(Q) {
  if (Q.type === "spell") return spellHtml(Q, "PX.q", "pxSpellTap");
  if (Q.type === "en") {
    const w = Q.w;
    const head = Q.dir === "en2ko"
      ? `<p class="text-sm font-bold text-slate-500 mb-2">뜻으로 알맞은 것은?</p><div class="bg-white rounded-3xl shadow-sm p-6 text-center mb-4"><p class="text-4xl font-black text-sky-700 break-all">${esc(w.en)}</p>${hgTag(w.en, "block text-base text-slate-400 font-bold mt-1")}<button onclick="speak(PX.q.w.en)" class="mt-2 text-2xl">🔊</button></div>`
      : Q.dir === "listen"
      ? `<p class="text-sm font-bold text-slate-500 mb-2">잘 듣고 뜻을 골라요</p><div class="bg-white rounded-3xl shadow-sm p-6 text-center mb-4"><button onclick="speak(PX.q.w.en)" class="text-6xl active:scale-90 transition">🔊</button><p class="text-xs text-slate-400 mt-2">다시 들으려면 눌러요</p></div>`
      : `<p class="text-sm font-bold text-slate-500 mb-2">영어 단어로 알맞은 것은? <span class="font-normal">(🔊로 들어 봐요)</span></p><div class="bg-white rounded-3xl shadow-sm p-6 text-center mb-4"><p class="text-3xl font-black break-keep">${esc(w.ko)}</p></div>`;
    const ch = Q.choices.map((c, i) => Q.dir === "ko2en"
      ? `<div class="flex gap-2"><button data-i="${i}" onclick="pxAnswer(${i})" class="pxc flex-1 bg-white rounded-2xl py-4 px-4 text-lg font-bold shadow-sm text-left">${esc(c)} ${hgTag(c, "text-sm text-slate-400")}</button><button onclick="speak(PX.q.choices[${i}])" class="w-14 shrink-0 bg-white rounded-2xl shadow-sm text-xl">🔊</button></div>`
      : `<button data-i="${i}" onclick="pxAnswer(${i})" class="pxc bg-white rounded-2xl py-4 px-4 text-lg font-bold shadow-sm text-left">${esc(c)}</button>`).join("");
    return head + `<div id="pxChoices" class="grid gap-2">${ch}</div><div id="pxFb" class="h-12 flex items-center justify-center font-black text-lg"></div>`;
  }
  const p = Q.p, kd = SN_MATH.KINDS[p.kind];
  return `<div class="bg-white rounded-3xl shadow-sm p-6 text-center mb-4">${kd ? `<p class="text-xs font-bold text-violet-600 mb-1">${esc(kd.label)}</p>` : ""}<p class="text-4xl font-black break-keep leading-snug">${esc(p.q)}${/\?$/.test(p.q) ? "" : " ="}</p></div>
    <div id="mIn">${mathInputs(p)}</div>
    ${p.fmt === "frac" ? `<p class="text-xs text-slate-500 text-center mt-2">${fracHint(p) || "답이 자연수면 '자연수' 칸에만 써요."}</p>` : ""}
    <div id="pxFb" class="h-14 flex items-center justify-center font-black text-xl"></div>
    <button id="pxBtn" onclick="pxMathSubmit()" class="w-full bg-violet-600 text-white font-black text-lg rounded-2xl py-4">확인</button>
    ${padHtml(pxPadKey())}`;
}
function pxAnswer(i) {
  const Q = PX && PX.q; if (!Q || Q.done) return; Q.done = true;
  const ok = i === Q.ans;
  document.querySelectorAll("#pxChoices .pxc").forEach(b => {
    const k = Number(b.dataset.i);
    if (k === Q.ans) b.className += " !bg-emerald-500 !text-white";
    else if (k === i) b.className += " !bg-rose-500 !text-white";
    b.disabled = true;
  });
  const fb = document.getElementById("pxFb");
  if (fb) fb.innerHTML = ok ? `<span class="text-emerald-600 pop">⭕ 정답!</span>` : `<span class="text-rose-600 pop">❌ ${esc(Q.w.en)} = ${esc(Q.w.ko)}</span>`;
  if (!ok) speak(Q.w.en);
  pxResult(ok);
  setTimeout(pxNext, ok ? 600 : 1600);
}
function pxSpellTap(k) {
  const Q = PX && PX.q;
  if (spellTapQ(Q, k, "pxSpellTap") !== "done") return;
  pxResult(Q.ok);
  setTimeout(pxNext, Q.ok ? 900 : 1800);
}
function pxMathSubmit() {
  const Q = PX && PX.q; if (!Q) return;
  const btn = document.getElementById("pxBtn");
  if (btn.dataset.next) return pxNext();
  if (Q.done) return;
  const p = Q.p, v = id => ($(id) ? $(id).value : "");
  const inp = p.fmt === "divr" ? { q: v("mq"), r: v("mr") } : p.fmt === "frac" ? { w: v("mw"), n: v("mn"), d: v("md") } : { v: v("mv") };
  if (Object.values(inp).every(x => String(x).trim() === "")) return;
  const ok = SN_MATH.check(p, inp); Q.done = true;
  markPick(p, inp);
  pxResult(ok);
  if (ok) { $("pxFb").innerHTML = `<span class="text-emerald-600 pop">⭕ 정답!</span>`; btn.disabled = true; setTimeout(pxNext, 600); return; }
  $("pxFb").innerHTML = `<span class="text-rose-600 pop">❌ 정답은 ${esc(SN_MATH.answerText(p))}</span>`;
  btn.textContent = "다음"; btn.dataset.next = "1";
}
function pxResult(ok) {
  const Q = PX.q;
  if (PX.mode === "note") { PX.res.push({ item: PX.items[PX.i], ok }); return; }
  PX.total++; PX.uT++;
  PX.bT = (PX.bT || 0) + 1; PX.bR = (PX.bR || 0) + (ok ? 1 : 0); (PX.bRes = PX.bRes || []).push(ok);
  if (ok) { PX.right++; PX.uR++; }
  else noteWrong(Q.type === "math" ? "math" : "en", Q.type === "math" ? Q.p : Q.w);
  if (PX.bT >= PX_BLOCK) {   // 10문제 묶음: 8개 이상 맞혀야 1P (막 눌러서 모으지 못하게)
    if (PX.bR >= PX_NEED) extraReward("더 풀기 보상");
    else toast(`이번 10문제는 ${PX.bR}개 맞혔어요. ${PX_NEED}개 이상 맞혀야 +1P예요. 천천히 풀어 봐요 💪`, 2800);
    PX.bT = 0; PX.bR = 0; PX.bRes = [];
  }
  if (PX.uT >= 10) pxFlush();
}
function pxFlush() {
  if (!PX || !PX.uT || !S.kid) return;
  const subj = PX.mode === "note" ? "note" : PX.mode;
  try { db.rpc("add_practice", { p_kid: S.kid.id, p_day: today(), p_subject: subj, p_right: PX.uR, p_total: PX.uT }).then(() => {}, () => {}); } catch (e) {}
  PX.uR = 0; PX.uT = 0;
}
async function pxLeave() { pxFlush(); padDrop("px_"); studyStop(); await openMore(); }

// ---------------- 📒 오답노트 화면 · 시험 ----------------
// 오답이 정규 영어 시험 개수(하루 단어 수)만큼 모이면 시험이 열려요 · 통과하면 1P (모여야 열리니 따로 한도 없음)
const NOTE_CAP = 30;   // 한 번에 최대 30문제
const noteNeed = () => Math.max(5, Math.min(NOTE_CAP, Number(((S.settings || {})[S.kid.id] || {}).en_per_day) || 10));
const NOTE_PASS = "오답노트 통과";   // EXTRA_RE 에 걸려서 더 풀기와 같은 하루 한도에 들어가요
// 오늘 틀린 것은 내일부터 시험에 나와요 (일부러 틀리고 바로 시험 봐서 포인트 모으기 막기)
const noteReady = () => (S.notes || []).filter(n => n.last_wrong && n.last_wrong < today());
async function openNotes() {
  S.mode = "notes"; studyStop(); PX = null;
  await loadNotes(true);
  const tab = S.noteTab || "en";
  const items = S.notes.filter(n => n.subject === tab).sort((a, b) => (b.miss - a.miss) || String(b.last_wrong || "").localeCompare(String(a.last_wrong || "")));
  const nEn = S.notes.filter(n => n.subject === "en").length, nMa = S.notes.filter(n => n.subject === "math").length, all = nEn + nMa;
  const row = n => {
    const d = n.data || {};
    if (n.subject === "en") return `<div class="flex items-center gap-3 py-2.5"><button onclick="speak(${esc(JSON.stringify(d.en || ""))})" class="w-10 h-10 shrink-0 rounded-full bg-sky-50 text-lg">🔊</button>
      <div class="flex-1 min-w-0"><p class="font-black text-lg">${esc(d.en)} ${hgTag(d.en, "text-sm text-slate-400")}</p><p class="text-sm text-slate-600">${esc(d.ko)}</p></div><span class="text-xs font-bold text-rose-600 shrink-0">${n.miss}번 틀림</span></div>`;
    return `<div class="py-2.5"><div class="flex items-start gap-2"><p class="flex-1 font-black text-lg break-keep">${esc(d.q)}${/\?$/.test(d.q || "") ? "" : " ="}</p><span class="text-xs font-bold text-rose-600 shrink-0 mt-1">${n.miss}번 틀림</span></div>
      <details class="text-sm"><summary class="text-slate-500 cursor-pointer">정답 보기</summary><p class="font-bold text-emerald-700 mt-1">${esc(d.fmt ? SN_MATH.answerText(d) : "")}</p></details></div>`;
  };
  view(`<div class="safe-b min-h-screen bg-gradient-to-b from-rose-50 to-amber-50">
    <div class="sticky top-0 z-10 px-4 py-3 flex items-center gap-2 bg-rose-50/90 backdrop-blur">
      <button onclick="openMore()" class="w-10 h-10 rounded-full bg-white shadow-sm font-black text-lg">←</button>
      <p class="flex-1 font-black text-lg">📒 오답노트</p></div>
    <div class="px-4 pb-8 space-y-3">
      ${S.notesOk ? "" : `<div class="bg-amber-100 text-amber-900 rounded-2xl p-3 text-sm font-bold">오답노트를 쓰려면 아빠가 설정을 한 번 더 해야 해요. (아빠에게 말해 줘요)</div>`}
      ${(() => { const need = noteNeed(), ready = noteReady().length, fresh = all - ready, open = ready >= need;
        return open
        ? `<button id="noteTestBtn" onclick="noteStart()" class="w-full rounded-3xl p-4 text-white shadow-md bg-gradient-to-br from-rose-400 to-orange-500 text-left">
        <p class="font-black text-xl">📝 오답노트 시험 보기 (${Math.min(ready, NOTE_CAP)}문제)</p>
        <p class="text-xs text-white/90 mt-1">맞힌 것은 졸업 🎓 · ${100 - missOk()}% 이상 맞히면 +1P (하루 추가 포인트 ${extraToday()}/${extraCap()}P)${fresh ? ` · 오늘 틀린 ${fresh}개는 내일부터` : ""}</p></button>`
        : `<div id="noteTestBtn" class="w-full rounded-3xl p-4 bg-white shadow-sm text-left border-2 border-dashed border-rose-200">
        <p class="font-black text-xl text-slate-500">🔒 오답노트 시험</p>
        <p class="text-sm text-slate-600 mt-1">어제까지 틀린 문제가 <b class="text-rose-600">${need}개</b> 모이면 시험이 열려요 (지금 ${ready}개${fresh ? ` · 오늘 틀린 ${fresh}개는 내일부터 세요` : ""})</p>
        <div class="h-2 bg-rose-100 rounded-full mt-2"><div class="h-2 bg-rose-400 rounded-full" style="width:${Math.min(100, Math.round(ready / need * 100))}%"></div></div>
        <p class="text-xs text-slate-500 mt-2">그동안 아래 틀린 단어·문제를 보면서 다시 외워 둬요 · 통과하면 +1P</p></div>`; })()}
      <div class="flex gap-2">
        <button onclick="S.noteTab='en';openNotes()" class="flex-1 rounded-xl py-2.5 font-black ${tab === "en" ? "bg-slate-900 text-white" : "bg-white"}">🔤 영어 ${nEn}</button>
        <button onclick="S.noteTab='math';openNotes()" class="flex-1 rounded-xl py-2.5 font-black ${tab === "math" ? "bg-slate-900 text-white" : "bg-white"}">🔢 수학 ${nMa}</button></div>
      <div class="bg-white rounded-2xl shadow-sm px-4 divide-y divide-slate-100">${items.length ? items.map(row).join("") : `<p class="py-8 text-center text-slate-400 font-bold">틀린 ${tab === "en" ? "단어" : "문제"}가 없어요 👍</p>`}</div>
    </div></div>`);
}
async function noteStart() {
  if (S.notes.some(n => !n.id)) await loadNotes(false);
  const ready = noteReady();
  if (ready.length < noteNeed()) return toast(`어제까지 틀린 문제가 ${noteNeed()}개 모이면 시험이 열려요 (지금 ${ready.length}개)`);
  const pick = shuffle(ready).sort((a, b) => b.miss - a.miss).slice(0, NOTE_CAP);
  const enItems = pick.filter(n => n.subject === "en");
  let pool = enItems.length ? await enPool() : [];
  const extra = S.notes.filter(n => n.subject === "en").map(n => ({ en: n.data.en, ko: n.data.ko }));
  pool = pool.concat(extra.filter(x => !pool.some(p => p.en === x.en)));
  const items = shuffle(pick);
  const qs = items.map(n => n.subject === "en" ? pxEnQ({ en: n.data.en, ko: n.data.ko }, pool, Math.random() < 0.5 ? "en2ko" : "ko2en") : { type: "math", p: { ...n.data } });
  // 영어 오답 중 2~3개는 철자 맞추기로
  const enIdx = qs.map((q, i) => i).filter(i => qs[i].type === "en" && canSpell(qs[i].w));
  shuffle(enIdx).slice(0, spellCount(qs.filter(q => q.type === "en").length)).forEach(i => { qs[i] = spellQ(qs[i].w); });
  PX = { mode: "note", items, qs, i: 0, res: [], q: qs[0], uR: 0, uT: 0 };
  S.mode = "px"; studyStart(false); padDrop("nt_"); pxRender();
}
async function noteQuit() { if (PX && PX.res.length && !confirm("시험을 그만둘까요? 지금까지 푼 것은 기록되지 않아요.")) return; padDrop("nt_"); await openNotes(); }
async function noteFinish() {
  const n = PX.items.length, ok = PX.res.filter(r => r.ok), right = ok.length, pass = passOf(right, n);
  S.mode = "noteres"; studyStop(); padDrop("nt_");
  PX.uR = right; PX.uT = n; pxFlush();
  const ids = ok.map(r => r.item.id).filter(Boolean);
  if (ids.length) {
    try { const r = await db.rpc("note_clear", { p_kid: S.kid.id, p_ids: ids }); if (r && r.error) throw r.error; } catch (e) { console.warn(e); }
    S.notes = S.notes.filter(x => !ids.includes(x.id));
  }
  PX.res.filter(r => !r.ok).forEach(r => noteWrong(r.item.subject, r.item.subject === "en" ? r.item.data : r.item.data));
  const res = PX.res;
  view(`<div class="min-h-screen bg-gradient-to-b ${pass ? "from-amber-100 to-pink-100" : "from-slate-100 to-sky-100"} p-5 pt-12 text-center safe-b">
    <div class="text-7xl pop">${pass ? "🎓" : "💪"}</div>
    <p class="text-3xl font-black mt-3">${right} / ${n}</p>
    <p class="font-bold mt-1 ${pass ? "text-emerald-700" : "text-rose-600"}">${pass ? "오답노트 시험 통과!" : `${needRight(n)}개 이상 맞혀야 통과예요. 다시 도전!`}</p>
    <p id="noteReward" class="mt-2 font-black text-emerald-700"></p>
    <div class="bg-white rounded-3xl shadow-sm p-4 mt-5 text-left text-sm divide-y divide-slate-100">${res.map(r => { const d = r.item.data || {};
      return `<div class="flex items-center gap-2 py-2"><span>${r.ok ? "🎓" : "❌"}</span><span class="flex-1 font-bold">${r.item.subject === "en" ? `${esc(d.en)} <span class="font-normal text-slate-500">${esc(d.ko)}</span>` : `${esc(d.q)} <span class="font-normal text-slate-500">= ${esc(SN_MATH.answerText(d))}</span>`}</span><span class="text-xs ${r.ok ? "text-emerald-700" : "text-rose-600"} font-bold">${r.ok ? "졸업" : "다시"}</span></div>`; }).join("")}</div>
    <button onclick="openNotes()" class="w-full mt-6 bg-rose-500 text-white font-black text-lg rounded-2xl py-4">📒 오답노트로</button>
    <button onclick="openMore()" class="w-full mt-2 bg-white font-black rounded-2xl py-3">💪 더 풀기로</button>
  </div>`);
  if (pass && n >= noteNeed()) {
    const got = await extraReward(NOTE_PASS);
    const el = document.getElementById("noteReward"); if (el) el.textContent = got ? "🎁 +1P 받았어요!" : `오늘 추가 포인트(${extraCap()}P)는 다 받았어요`;
  }
}
