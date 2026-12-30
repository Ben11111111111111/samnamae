// ✏️ 식 세우기(서술형) 풀이 화면: 한 단계씩 따라 하기 → 도움말 → 서술형 답안 보여 주기
// 문제·채점은 content/story.js, 과제 흐름(MA·nextMath)은 index.html
let SQ = null;
const OPS = [["+", "더하기"], ["−", "빼기"], ["×", "곱하기"], ["÷", "나누기"]];
const opName = o => (OPS.find(x => x[0] === o) || ["", ""])[1];
const mathLabel = k => ((SN_MATH.KINDS[k] || window.SN_STORY && SN_STORY.KINDS[k] || {}).label || k);

function renderStory() {
  mathSave(true);
  const p = curProb(), total = MA.probs.length, X = SN_STORY;
  SQ = { p, steps: X.steps(p), i: 0, miss: 0, wrong: false, shown: false, log: [], done: [], v: [], e: "", fb: null, end: false };
  const doneN = total - MA.queue.length - 1, L = X.LV[p.lv];
  const text = p.mode === "free" ? esc(p.q) : esc(p.q).replace(/\d+/g, '<b class="text-violet-700">$&</b>');   // 도움 단계에서는 수를 진하게
  view(`${topBar(MA.t, "식 세우기")}
    <div class="px-4 pb-8">
      ${MA.round === 1 ? `<div class="h-2 bg-slate-200 rounded-full mb-3"><div class="h-2 bg-violet-500 rounded-full" style="width:${Math.round(doneN / total * 100)}%"></div></div>
        <p class="text-sm font-bold text-slate-500 mb-2">${doneN + 1} / ${total} · <span class="text-violet-700">✏️ 식 세우기 ${p.lv}단계 ${esc(L.name)}</span></p>`
        : `<p class="text-sm font-bold text-rose-600 mb-2">🔁 다시 풀기 · 남은 ${MA.queue.length + 1}개</p>`}
      <div class="bg-white rounded-3xl shadow-sm p-5 mb-3"><p id="stQ" class="text-xl font-bold break-keep leading-relaxed">${text} <span class="underline decoration-amber-300 decoration-4 underline-offset-4">${esc(p.ask)}</span></p></div>
      <div id="stBox"></div>
      ${padHtml("t" + MA.t.id + "_" + MA.cur)}
    </div>`);
  padInit("t" + MA.t.id + "_" + MA.cur);
  stEnter();
}
function stEnter() {
  const p = SQ.p, step = SQ.steps[SQ.i];
  SQ.miss = 0; SQ.fb = null; SQ.v = []; SQ.e = ""; SQ.off = [];
  SQ.opts = ["ask", "plan", "why"].includes(step.t) ? shuffle(SN_STORY.options(p, step)) : [];
  if (step.t === "fill") SQ.chips = shuffle([p.stages[step.s].a, p.stages[step.s].b]);
  stPaint();
}
const stStage = () => SQ.p.stages[SQ.steps[SQ.i].s];
const stTwo = () => SQ.p.stages.length > 1;
const stBtn = (label, on, id = "stOk") => `<button id="${id}" onclick="${on}" class="w-full bg-violet-600 text-white font-black text-lg rounded-2xl py-4 mt-3">${label}</button>`;
function stPaint() {
  const box = document.getElementById("stBox"); if (!box) return;
  const p = SQ.p, step = SQ.steps[SQ.i], X = SN_STORY;
  const dots = `<div class="flex gap-1 mb-3">${SQ.steps.map((_, i) => `<div class="h-1.5 flex-1 rounded-full ${i < SQ.i || SQ.end ? "bg-emerald-400" : i === SQ.i ? "bg-violet-500" : "bg-slate-200"}"></div>`).join("")}</div>`;
  const done = SQ.done.length ? `<div class="space-y-1 mb-3">${SQ.done.map(d => `<p class="text-sm font-bold text-emerald-700 break-keep">✅ ${esc(d)}</p>`).join("")}</div>` : "";
  if (SQ.end) { box.innerHTML = dots + stAnswerCard(); return; }
  const s = stStage(), n = stTwo() ? (step.s === 0 ? "먼저, " : "이제, ") : "";
  const pickBtn = (o, i, cls = "") => `<button data-i="${i}" onclick="stPick(${i})" ${SQ.off.includes(i) ? "disabled" : ""} class="stOpt ${cls} rounded-2xl border-2 px-4 py-3.5 font-bold break-keep ${SQ.off.includes(i) ? "bg-slate-100 border-slate-100 text-slate-400 line-through" : SQ.help === i && SQ.miss > 1 ? "bg-emerald-50 border-emerald-400" : "bg-white border-violet-200"}">${o}</button>`;
  let head = "", body = "";
  if (step.t === "ask") { head = "무엇을 구해야 할까요?"; body = `<div class="grid gap-2">${SQ.opts.map((o, i) => pickBtn(esc(o), i, "text-left text-lg")).join("")}</div>`; }
  else if (step.t === "plan") { head = "두 번 계산해야 해요. 무엇을 먼저 구해야 할까요?"; body = `<div class="grid gap-2">${SQ.opts.map((o, i) => pickBtn(esc(o), i, "text-left text-lg")).join("")}</div>`; }
  else if (step.t === "why") { head = "왜 이 식을 세웠나요?"; body = `<div class="grid gap-2">${SQ.opts.map((o, i) => pickBtn(esc(o), i, "text-left text-lg")).join("")}</div>`; }
  else if (step.t === "op") {
    head = `${n}<b class="text-violet-700">${esc(X._J(s.goal, "을/를"))}</b> 구하려면 어떤 셈을 할까요?`;
    body = `<div class="grid grid-cols-2 gap-2">${OPS.map(([o, w], i) => pickBtn(`<span class="text-2xl font-black text-violet-700">${o}</span> ${w}`, i, "text-lg")).join("")}</div>`;
  } else if (step.t === "fill") {
    const slot = i => `<div class="flex-1 min-w-0 text-center">${p.mode === "guide" ? `<p class="text-xs font-bold text-slate-500 mb-1 break-keep min-h-[2rem] flex items-end justify-center">${esc(i ? s.bN : s.aN)}</p>` : ""}<button onclick="stSlot(${i})" class="stSlot w-full rounded-2xl border-2 border-dashed ${SQ.v[i] == null ? "border-violet-300 bg-violet-50 text-violet-300" : "border-violet-500 bg-white"} py-3 text-2xl font-black">${SQ.v[i] == null ? "?" : SQ.chips[SQ.v[i]]}</button></div>`;
    head = `${n}알맞은 수를 눌러 식을 완성해요`;
    body = `<div class="flex items-end gap-2 bg-white rounded-3xl shadow-sm p-4">${slot(0)}<span class="text-3xl font-black pb-2 text-violet-700">${s.op}</span>${slot(1)}</div>
      <div class="flex gap-2 justify-center mt-3">${SQ.chips.map((c, i) => `<button onclick="stChip(${i})" ${SQ.v.includes(i) ? "disabled" : ""} class="stChip px-6 py-3 rounded-2xl text-2xl font-black ${SQ.v.includes(i) ? "bg-slate-100 text-slate-300" : "bg-amber-100 text-amber-900 shadow-sm"}">${c}</button>`).join("")}</div>${stBtn("확인", "stSubmit()")}`;
  } else if (step.t === "eq") {
    head = `${n}${stTwo() ? `<b class="text-violet-700">${esc(X._J(s.goal, "을/를"))}</b> 구하는 ` : ""}식을 써 보세요`;
    const key = (k, cls = "bg-white") => `<button onclick="stKey('${k}')" class="stKey ${cls} rounded-xl py-3 text-2xl font-black shadow-sm active:scale-95 transition">${k}</button>`;
    body = `<div id="stEq" class="bg-white rounded-2xl border-2 border-violet-300 py-4 text-center text-3xl font-black min-h-[4.5rem]">${SQ.e ? esc(SQ.e).replace(/[+−×÷]/g, ' <span class="text-violet-700">$&</span> ') : '<span class="text-slate-300">식</span>'}</div>
      <div class="grid grid-cols-4 gap-2 mt-3">${["1", "2", "3"].map(k => key(k)).join("")}${key("+", "bg-violet-100 text-violet-800")}${["4", "5", "6"].map(k => key(k)).join("")}${key("−", "bg-violet-100 text-violet-800")}${["7", "8", "9"].map(k => key(k)).join("")}${key("×", "bg-violet-100 text-violet-800")}${key("지움", "bg-slate-200 !text-lg")}${key("0")}${key("←", "bg-slate-200")}${key("÷", "bg-violet-100 text-violet-800")}</div>${stBtn("확인", "stSubmit()")}`;
  } else if (step.t === "calc") {
    const inp = (id, u) => `<input id="${id}" inputmode="numeric" autocomplete="off" class="stIn flex-1 min-w-0 w-full text-center text-3xl font-black border-2 border-slate-200 focus:border-violet-500 outline-none rounded-2xl py-3"><span class="text-xl font-black shrink-0">${esc(u.trim())}</span>`;
    head = `${n}계산해서 답을 써요`;
    body = `<div class="bg-white rounded-3xl shadow-sm p-4"><p class="text-center text-3xl font-black mb-3">${esc(X.eqText(s))} =</p><div class="flex items-center gap-2">${s.r ? inp("stA", s.u) + inp("stR", s.ru + " 남음") : inp("stA", s.u)}</div></div>${stBtn("확인", "stSubmit()")}`;
  }
  const old = document.getElementById("stA"), keep = old && step.t === "calc" ? [old.value, (document.getElementById("stR") || {}).value] : null;
  box.innerHTML = `${dots}${done}<p class="font-black text-lg mb-2 break-keep">${head}</p>${body}
    <div id="stFb" class="min-h-[3rem] mt-3">${SQ.fb ? `<div class="${SQ.miss > 1 ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"} rounded-2xl p-3 text-sm font-bold break-keep pop">${SQ.fb}</div>` : ""}</div>`;
  if (step.t === "calc") {
    if (keep) { document.getElementById("stA").value = keep[0]; if (document.getElementById("stR")) document.getElementById("stR").value = keep[1] || ""; }
    document.querySelectorAll(".stIn").forEach(el => el.addEventListener("keydown", e => { if (e.key === "Enter") stSubmit(); }));
    document.getElementById("stA").focus({ preventScroll: true });
  }
}
// 틀렸을 때: 첫 번째는 도움말, 두 번째는 답을 보여 주고 따라 하게
function stMiss(hint, answer) {
  SQ.miss++; SQ.wrong = true;
  if (SQ.miss > 1) { SQ.shown = true; SQ.fb = "👉 " + answer; } else SQ.fb = "💡 " + hint;
  stPaint();
}
function stNext(doneText) {
  if (doneText) SQ.done.push(doneText);
  SQ.log.push([SQ.steps[SQ.i].t, SQ.miss === 0]);
  SQ.i++; SQ.help = null;
  if (SQ.i >= SQ.steps.length) return stFinish();
  stEnter();
}
function stPick(i) {
  const step = SQ.steps[SQ.i], s = stStage(), p = SQ.p;
  if (SQ.off.includes(i)) return;
  if (step.t === "op") {
    if (OPS[i][0] === s.op) return stNext(`${s.goal} → ${opName(s.op)}`);
    SQ.off.push(i); SQ.help = OPS.findIndex(o => o[0] === s.op);
    return stMiss(esc(s.hint), `${esc(s.why)} <b>${opName(s.op)}(${s.op})</b>예요. 눌러 봐요.`);
  }
  const right = SN_STORY.options(p, step)[0];
  if (SQ.opts[i] === right || (step.t === "why" && SQ.opts[i] === s.why)) {
    return stNext(step.t === "ask" ? `구하는 것: ${right}` : step.t === "plan" ? `먼저 구할 것: ${right}` : `까닭: ${s.why}`);
  }
  SQ.off.push(i); SQ.help = SQ.opts.indexOf(right);
  const hint = step.t === "ask" ? "물음표(?)가 있는 마지막 문장을 다시 읽어 봐요. 이미 알려 준 수는 구하지 않아도 돼요."
    : step.t === "plan" ? (SQ.opts[i] === p.stages[1].goal ? "그건 마지막에 구할 것이에요. 그것을 알려면 무엇부터 알아야 할까요?" : "그건 문제에 이미 나와 있어요. 아직 모르는 것을 찾아봐요.")
    : `${opName(s.op)}를 한 까닭이에요. 이야기를 다시 떠올려 봐요.`;
  stMiss(hint, `정답은 <b>${esc(right)}</b> 눌러 봐요.`);
}
function stChip(i) { const at = SQ.v[0] == null ? 0 : SQ.v[1] == null ? 1 : -1; if (at < 0 || SQ.v.includes(i)) return; SQ.v[at] = i; stPaint(); }
function stSlot(i) { SQ.v[i] = null; stPaint(); }
function stKey(k) {
  if (k === "지움") SQ.e = ""; else if (k === "←") SQ.e = SQ.e.slice(0, -1);
  else if (SQ.e.length < 14) SQ.e += k;
  stPaint();
}
function stSubmit() {
  const step = SQ.steps[SQ.i], s = stStage(), X = SN_STORY;
  if (step.t === "fill") {
    if (SQ.v[0] == null || SQ.v[1] == null) return toast("빈칸 두 개를 모두 채워요.");
    const r = X.checkEq(s, `${SQ.chips[SQ.v[0]]}${s.op}${SQ.chips[SQ.v[1]]}`);
    if (r === "ok") return stNext(`식: ${SQ.chips[SQ.v[0]]} ${s.op} ${SQ.chips[SQ.v[1]]}`);
    SQ.v = [];
    return stMiss(s.op === "−" ? "빼기는 큰 수(전체)를 앞에 써요. 무엇에서 무엇을 뺄까요?" : "나누기는 전체 수를 앞에 써요. 무엇을 몇으로 나눌까요?", `식은 <b>${X.eqText(s)}</b>이에요. 따라서 채워 봐요. (${esc(s.aN)} ${s.op} ${esc(s.bN)})`);
  }
  if (step.t === "eq") {
    if (!SQ.e) return toast("식을 먼저 써요.");
    const r = X.checkEq(s, SQ.e);
    if (r === "ok") return stNext(`식: ${SQ.e.replace(/[+−×÷]/, " $& ")}`);
    const hint = r === "form" ? "식은 '수 → 셈 → 수' 차례로 써요. 예: 3 + 2" : r === "num" ? `문제에서 필요한 수를 다시 찾아봐요. 필요한 것: <b>${esc(s.aN)}</b>, <b>${esc(s.bN)}</b>`
      : r === "op" ? esc(s.hint) : s.op === "−" ? "수는 맞았어요! 빼기는 큰 수(전체)를 앞에 써요." : "수는 맞았어요! 나누기는 전체 수를 앞에 써요.";
    SQ.e = "";
    return stMiss(hint, `식은 <b>${X.eqText(s)}</b>이에요. ${esc(s.why)} ${opName(s.op)}를 해요. 따라서 써 봐요.`);
  }
  if (step.t === "calc") {
    const v = id => (document.getElementById(id) || {}).value || "", inp = s.r ? { q: v("stA"), r: v("stR") } : { v: v("stA") };
    if (!v("stA").trim() || (s.r && !v("stR").trim())) return toast("답을 먼저 써요.");
    if (X.checkCalc(s, inp)) return stNext(`${stTwo() ? s.goal : "답"}: ${X.ansText(s)}`);
    stMiss("식은 맞았어요! 계산만 다시 해 봐요. 아래 연습장에 써서 해도 좋아요.", `${X.resText(s)} 이에요. 따라서 써 봐요.`);
  }
}
// 서술형 답안 카드
function stAnswerCard() {
  const p = SQ.p, X = SN_STORY, last = p.stages[p.stages.length - 1], two = stTwo();
  return `<div id="stCard" class="bg-white rounded-3xl shadow-sm p-5 pop">
      <p class="text-center text-2xl font-black ${SQ.wrong ? "text-violet-700" : "text-emerald-600"}">${SQ.wrong ? "👏 끝까지 해냈어요!" : "⭕ 한 번에 다 맞혔어요!"}</p>
      <p class="text-xs text-slate-500 text-center mt-1 mb-3">서술형 답안은 이렇게 써요. 소리 내어 한 번 읽어 봐요</p>
      <div class="bg-amber-50 rounded-2xl p-4 space-y-2 break-keep">${p.stages.map((s, i) => `<p><b class="text-amber-800">[풀이${two ? " " + (i + 1) : ""}]</b> ${esc(X.solText(s))}</p><p class="text-xl font-black pl-2">${esc(X.resText(s))}</p>`).join("")}
        <p class="text-xl font-black"><span class="text-amber-800">[답]</span> ${esc(X.ansText(last))}</p></div>
    </div>${SQ.shown && MA.round === 1 ? `<p class="text-sm font-bold text-rose-600 text-center mt-2">끝에 비슷한 이야기로 한 번 더 연습해요 🔁</p>` : ""}${stBtn("다음", "nextMath()", "stNextBtn")}`;
}
function stFinish() {
  SQ.end = true;
  const c = MA.cur;
  if (!(c in MA.first)) { MA.first[c] = !SQ.wrong; MA.sl = MA.sl || {}; SQ.log.forEach(([t, ok]) => { const m = MA.sl[t] || (MA.sl[t] = [0, 0]); m[1]++; if (ok) m[0]++; }); }
  if (SQ.shown && MA.round === 1) MA.wrongNow.push(c);   // 답을 보고 한 문제만 끝에 한 번 더 (한 번까지만)
  mathSave(false);
  stPaint();
}
// ---------- 과제 끝: 오늘 기록 + 내일 단계 ----------
function storyResult() {
  if (MA.t.status !== "todo") return null;   // 끝낸 과제를 연습으로 다시 할 때는 단계가 바뀌지 않아요
  const ps = MA.probs.map((p, i) => [p, i]).filter(([p]) => p.fmt === "story"); if (!ps.length) return null;
  const r = ps.filter(([, i]) => MA.first[i]).length;
  return { ...SN_STORY.advance(SN_STORY.stateOf(S.tasks, S.kid.grade), ps[0][0].lv, r, ps.length), st: MA.sl || {} };
}
function storyResultHtml(x) {
  if (!x) return "";
  const L = SN_STORY.LV, up = x.next > x.lv, top = x.lv >= SN_STORY.MAX;
  return `<div id="stResult" class="${up ? "bg-gradient-to-br from-amber-200 to-pink-200" : "bg-violet-50"} rounded-2xl p-4 mt-4 text-left">
    <p class="font-black">✏️ 식 세우기 ${x.lv}단계 · 한 번에 ${x.r} / ${x.n}</p>
    <p class="text-sm font-bold mt-1 break-keep">${up ? `🎉 다음부터 ${x.next}단계 '${esc(L[x.next].name)}'로 올라가요!`
      : x.next < x.lv ? `다음에는 ${x.next}단계부터 다시 천천히 해 봐요 💪`
      : top ? "가장 높은 단계예요. 계속 이어 가요 👏"
      : x.up ? `잘했어요! ${SN_STORY.UP_DAYS - x.up}번만 더 이렇게 하면 ${x.lv + 1}단계로 올라가요 ⭐${"⭐".repeat(x.up - 1)}`
      : "10개 중 8개쯤을 한 번에 맞히는 날이 3번 이어지면 다음 단계로 올라가요"}</p></div>`;
}
// ---------- 아빠 화면: 식 세우기 단계 카드 ----------
function storyParentHtml(k, tasks) {
  const X = SN_STORY, now = X.stateOf(tasks, k.grade);
  const rec = tasks.filter(t => t.subject === "math" && t.detail && t.detail.story).sort((a, b) => b.day.localeCompare(a.day));
  const st = {}; rec.slice(0, 7).forEach(t => Object.entries(t.detail.story.st || {}).forEach(([key, [r, n]]) => { const m = st[key] || (st[key] = [0, 0]); m[0] += r; m[1] += n; }));
  const rows = Object.entries(st).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
  return `<div id="stParent" class="bg-white rounded-2xl shadow-sm p-4"><p class="font-black mb-1">✏️ 식 세우기 (서술형)</p>
    <p class="text-sm">지금 <b class="text-violet-700">${now.lv}단계 ${esc(X.LV[now.lv].name)}</b> <span class="text-slate-500">/ ${X.MAX}단계</span></p>
    <p class="text-xs text-slate-500 mb-2">${esc(X.LV[now.lv].tip)} · 한 번에 80% 이상 맞히는 날이 ${X.UP_DAYS}번 이어지면 자동으로 올라가요${now.up ? ` (지금 ${now.up}번)` : ""}</p>
    ${rec.length ? `<div class="flex gap-1.5 flex-wrap mb-2">${rec.slice(0, 7).reverse().map(t => { const s = t.detail.story, x = s.r / s.n; return `<span class="text-xs font-bold rounded-lg px-2 py-1 ${x >= 0.8 ? "bg-emerald-100 text-emerald-800" : x < 0.4 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}">${Number(t.day.slice(5, 7))}/${Number(t.day.slice(8))} · ${s.lv}단계 ${s.r}/${s.n}</span>`; }).join("")}</div>
      <p class="text-xs font-bold text-slate-500 mb-1">어디에서 막히나 (한 번에 맞힌 비율, 최근 7번)</p>
      ${rows.map(([key, [r, n]]) => `<div class="flex justify-between text-sm py-0.5"><span>${esc(X.STEP[key] || key)}</span><b class="${r / n < 0.7 ? "text-rose-600" : "text-emerald-700"}">${Math.round(r / n * 100)}% (${r}/${n})</b></div>`).join("")}` : `<p class="text-sm text-slate-400">아직 기록이 없어요. 아이가 수학 과제를 끝내면 보여요.</p>`}</div>`;
}
