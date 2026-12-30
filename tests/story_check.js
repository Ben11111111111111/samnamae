// ✏️ 식 세우기 문제 검사: 종류·학년마다 500문제 → 답·보기·식 채점·단계 규칙
require("../content/story.js");
const X = globalThis.SN_STORY;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; if (fails < 40) console.log("❌ " + m); } };
const calc = (a, op, b) => op === "+" ? a + b : op === "−" ? a - b : op === "×" ? a * b : Math.floor(a / b);
if (process.argv.includes("--show")) {
  for (const k of Object.keys(X.KINDS)) X._T[k].ones.forEach((f, i) => { const d = f(3); console.log(`[${k}/${i}] ${d.q} ▶ ${d.ask}`); d.stages.forEach(s => console.log("     " + X.solText(s) + "  " + X.resText(s) + " → " + X.ansText(s) + "  | " + s.goal)); });
}
for (const k of Object.keys(X.KINDS)) for (const g of [3, 4]) for (let i = 0; i < 500; i++) {
  const p = X.make(k, g, 1 + i % 5, ["guide", "half", "free"][i % 3], i % 7 === 0), tag = `${k} 초${g}: ${p.q} ${p.ask}`;
  ok(!/undefined|NaN|null/.test(JSON.stringify(p) + p.stages.map(X.solText).join()), "빈 글자 " + tag);
  ok(/\?$/.test(p.ask) && /\.$/.test(p.q), "문장 끝 " + tag);
  ok(!/[은는이가을를]\/|(이는|가는) (이|가) /.test(p.q + p.ask), "조사 " + tag);
  p.stages.forEach((s, si) => {
    const inText = n => new RegExp("(^|\\D)" + n + "(\\D|$)").test(p.q);
    const prev = si ? p.stages[0].ans : null;
    ok([s.a, s.b].every(n => inText(n) || n === prev), "식의 수가 이야기에 있음 " + tag);
    ok(s.ans === calc(s.a, s.op, s.b) && s.ans > 0 && Number.isInteger(s.ans), "답 " + tag);
    if (s.op === "÷") ok(s.a % s.b === (s.r || 0), "나머지 " + tag);
    if (s.op === "−") ok(s.a > s.b, "빼기 순서 " + tag);
    ok(X.checkEq(s, X.eqText(s)) === "ok" && X.checkEq(s, `${s.a}${s.op}${s.b}=${s.ans}`) === "ok", "바른 식 " + tag);
    if (s.a !== s.b) ok(X.checkEq(s, `${s.b}${s.op}${s.a}`) === (s.op === "+" || s.op === "×" ? "ok" : "order"), "거꾸로 쓴 식 " + tag);
    ok(X.checkEq(s, `${s.a}${s.op === "+" ? "−" : "+"}${s.b}`) === "op" && X.checkEq(s, `${s.a + 1}${s.op}${s.b + 1}`) === "num" && X.checkEq(s, "12") === "form", "틀린 식 " + tag);
    ok(X.checkCalc(s, s.r ? { q: s.ans, r: s.r } : { v: s.ans }) && !X.checkCalc(s, s.r ? { q: s.ans, r: s.r + 1 } : { v: s.ans + 1 }), "답 채점 " + tag);
  });
  if (p.stages.length > 1) ok(p.stages[1].a === p.stages[0].ans || p.stages[1].b === p.stages[0].ans, "두 번째 식이 첫 답을 씀 " + tag);
  X.steps(p).forEach(st => { const o = X.options(p, st); if (["ask", "plan", "why"].includes(st.t)) ok(o.length === 3 && new Set(o).size === 3, `보기 3개 다름 (${st.t}) ` + tag + o); });
}
// 단계별 묶음
const modes = lv => X.makeSet(9, 3, lv);
ok(modes(1).every(p => p.mode === "guide" && X.steps(p).map(s => s.t).join() === "ask,op,fill,calc"), "1단계: 구하는 것→셈→식→답");
ok(modes(2).every(p => X.steps(p).map(s => s.t).join() === "op,fill,calc"), "2단계: 셈→식→답");
ok(modes(3).every(p => X.steps(p).map(s => s.t).join() === "eq,calc,why"), "3단계: 식 혼자→답→까닭");
ok(modes(4).filter(p => p.stages.length === 2).length === 3 && modes(4).filter(p => p.stages.length === 2).every(p => X.steps(p)[0].t === "plan"), "4단계: 두 번 계산 3문제");
ok(modes(5).filter(p => p.stages.length === 2).length === 4 && modes(5).every(p => p.mode === "free"), "5단계: 두 번 계산 4문제, 모두 혼자");
ok(new Set(modes(1).map(p => p.kind)).size >= 8, "하루 9문제에 이야기 종류 8가지 이상");
// 비율·섞기
ok(X.pctOf(["add3"]) === 30 && X.pctOf(["add3", "story:0"]) === 0 && X.pctOf(["story:50"]) === 50 && X.countOf(30, 30) === 9 && X.countOf(20, 30) === 6, "비율 기본 30%");
const m = X.mix(Array(21).fill("o"), Array(9).fill("s")); let run = 0, mx = 0; m.forEach(x => { run = x === "s" ? run + 1 : 0; mx = Math.max(mx, run); });
ok(m.length === 30 && m.filter(x => x === "s").length === 9 && mx === 1, "식 세우기가 연산 사이에 고르게 " + m.join(""));
ok(X.mix([], ["s", "s"]).length === 2 && X.mix(["o"], []).length === 1, "한쪽만 있을 때");
// 단계 올리기
let s = X.stateOf([], 3), log = [];
for (let d = 0; d < 14; d++) { const a = X.advance(s, s.lv, 8, 9); log.push(a.lv); s = X.stateOf([{ subject: "math", day: "2026-01-" + String(10 + d), detail: { story: a } }], 3); }
ok(log.join("") === "11122233344455", "80% 이상 3일마다 한 단계씩 " + log.join(""));
s = { lv: 3, up: 0, dn: 0 }; let a = X.advance(s, 3, 2, 9); ok(a.next === 3 && a.dn === 1, "한 번 못하면 그대로"); a = X.advance({ lv: 3, up: 0, dn: 1 }, 3, 2, 9); ok(a.next === 2, "이틀 이어서 못하면 한 단계 아래");
a = X.advance({ lv: 1, up: 2, dn: 0 }, 1, 5, 9); ok(a.next === 1 && a.up === 0, "중간에 60%면 처음부터 다시 3일"); ok(X.stateOf([], 4).lv === 2, "초4는 2단계부터");
console.log(Object.keys(X.KINDS).length + "종류 × 2학년 × 500문제 · 실패: " + fails);
process.exit(fails ? 1 : 0);
