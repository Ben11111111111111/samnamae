// 수학 문제 자동 검사: 종류마다 1000문제를 만들어, 식을 따로 계산한 답과 같은지 + 범위가 맞는지 확인
require("../content/math.js");
const M = globalThis.SN_MATH;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; if (fails < 30) console.log("❌ " + m); } };

// 분수(유리수) 계산: [분자, 분모]
const g = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const R = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const k = g(n, d); return [n / k, d / k]; };
const add = (x, y) => R(x[0] * y[1] + y[0] * x[1], x[1] * y[1]);
const sub = (x, y) => R(x[0] * y[1] - y[0] * x[1], x[1] * y[1]);
const mul = (x, y) => R(x[0] * y[0], x[1] * y[1]);
const div = (x, y) => R(x[0] * y[1], x[1] * y[0]);
const decR = s => { const [i, f = ""] = s.split("."); return R(Number(i + f), 10 ** f.length); };

// 식 읽기: 수, 소수, a/b, "w과 n/d", + − × ÷ ( )
function evalExpr(q) {
  const toks = q.replace(/(\d+)과 (\d+)\/(\d+)/g, "[$1,$2,$3]").match(/\[\d+,\d+,\d+\]|\d+\/\d+|\d+\.\d+|\d+|[+−×÷()]/g);
  let i = 0;
  const atom = () => {
    const t = toks[i++];
    if (t === "(") { const v = expr(); i++; return v; }
    if (t[0] === "[") { const [w, n, d] = JSON.parse(t); return R(w * d + n, d); }
    if (t.includes("/")) { const [n, d] = t.split("/").map(Number); return R(n, d); }
    if (t.includes(".")) return decR(t);
    return R(Number(t));
  };
  const term = () => { let v = atom(); while (toks[i] === "×" || toks[i] === "÷") { const op = toks[i++]; const r = atom(); v = op === "×" ? mul(v, r) : div(v, r); } return v; };
  const expr = () => { let v = term(); while (toks[i] === "+" || toks[i] === "−") { const op = toks[i++]; const r = term(); v = op === "+" ? add(v, r) : sub(v, r); } return v; };
  return expr();
}

const ansR = p => p.fmt === "frac" ? R(p.ans.n, p.ans.d) : p.fmt === "dec" ? decR(p.ans) : R(Number(p.ans));
const digits = s => (String(s).match(/\d+/) || [""])[0].length;

for (const [k, def] of Object.entries(M.KINDS)) {
  for (let t = 0; t < 1000; t++) {
    const p = { kind: k, ...def.make() };
    const tag = `${k}: ${p.q} → ${JSON.stringify(p.ans)}`;
    if (k === "place") {
      const m = p.q.match(/^([\d,]+)에서 (\S+)의 자리/);
      const units = { 만: 4, 십만: 5, 백만: 6, 천만: 7, 억: 8, 십억: 9 };
      const ds = m[1].replace(/,/g, "");
      ok(ds.length === 10 && Number(ds[ds.length - 1 - units[m[2]]]) === p.ans, tag);
    } else if (k === "percent") {
      let m;
      if ((m = p.q.match(/^(\d+)의 (\d+)%/))) ok(Number(m[1]) * Number(m[2]) / 100 === p.ans && Number.isInteger(p.ans), tag);
      else if ((m = p.q.match(/^비율 ([\d.]+) →/))) ok(Math.round(Number(m[1]) * 100) === p.ans, tag);
      else if ((m = p.q.match(/^비 (\d+) : (\d+)/))) ok(Number(m[1]) * 100 / Number(m[2]) === p.ans && Number.isInteger(p.ans), tag);
      else ok(false, tag);
    } else if (k === "fracof") {
      const m = p.q.match(/^(\d+)의 (\d+)\/(\d+)는\?$/);
      ok(m && Number(m[1]) * Number(m[2]) / Number(m[3]) === p.ans && Number.isInteger(p.ans) && Number(m[2]) < Number(m[3]), tag);
    } else if (k === "gcd" || k === "lcm") {
      const [a, b] = p.q.match(/\d+/g).map(Number), G = g(a, b);
      ok((k === "gcd" ? G : a * b / G) === p.ans && a !== b, tag);
      if (k === "gcd") ok(p.ans > 1, "최대공약수 1 " + tag); else ok(p.ans !== Math.max(a, b), "최소공배수가 큰 수 그대로 " + tag);
    } else if (k === "reduce") {
      const [n, d] = p.q.match(/\d+/g).map(Number);
      ok(n * p.ans.d === p.ans.n * d && g(p.ans.n, p.ans.d) === 1 && n !== p.ans.n, tag);
      ok(!M.check(p, { n, d }) && !M.check(p, { n: p.ans.n * 2, d: p.ans.d * 2 }), "약분 안 한 답은 오답 " + tag);
    } else if (k === "round") {
      const m = p.q.match(/^([\d,]+) → (올림|버림|반올림)하여 (십|백|천)의 자리/);
      const n = Number(m[1].replace(/,/g, "")), u = { 십: 10, 백: 100, 천: 1000 }[m[3]];
      ok((m[2] === "올림" ? Math.ceil(n / u) * u : m[2] === "버림" ? Math.floor(n / u) * u : Math.round(n / u) * u) === p.ans, tag);
    } else if (k === "average") {
      const xs = p.q.match(/\d+/g).map(Number);
      ok(xs.reduce((a, b) => a + b, 0) / xs.length === p.ans && xs.length >= 3, tag);
    } else if (k === "proportion") {
      let m;
      if ((m = p.q.match(/^비례식 (\d+) : (\d+) = (\d+) : □/))) ok(Number(m[1]) * p.ans === Number(m[2]) * Number(m[3]), tag);
      else if ((m = p.q.match(/^(\d+) → (\d+) : (\d+)로 비례배분/))) ok(Number(m[1]) * Number(m[2]) / (Number(m[2]) + Number(m[3])) === p.ans && Number.isInteger(p.ans), tag);
      else ok(false, tag);
    } else if (k === "fracname") {
      const m = p.q.match(/^(?:(\d+)과 )?(\d+)\/(\d+) → 어떤 분수일까요\?$/);
      const kind = !m ? "" : m[1] ? "대분수" : Number(m[2]) < Number(m[3]) ? "진분수" : "가분수";
      ok(m && p.ans === kind && p.opts.length === 3 && p.opts.includes(p.ans), tag);
      if (m && m[1]) ok(Number(m[2]) < Number(m[3]), "대분수 분수 부분이 진분수 " + tag);
      ok(M.check(p, { v: p.ans }) && !M.check(p, { v: p.opts.find(o => o !== p.ans) }) && !M.check(p, {}), "고르기 채점 " + tag);
      ok(M.answerText(p) === p.ans, "고르기 정답 글자 " + tag);
      continue;
    } else if (k === "tomixed" || k === "toimproper") {
      const v = k === "tomixed" ? (m => m && R(Number(m[1]), Number(m[2])))(p.q.match(/^(\d+)\/(\d+) → 대분수로 나타내면\?$/))
                                : (m => m && R(Number(m[1]) * Number(m[3]) + Number(m[2]), Number(m[3])))(p.q.match(/^(\d+)과 (\d+)\/(\d+) → 가분수로 나타내면\?$/));
      ok(v && v[0] * p.ans.d === p.ans.n * v[1] && p.ans.n > p.ans.d && p.ans.n % p.ans.d > 0, tag);
      const mix = { w: Math.floor(p.ans.n / p.ans.d), n: p.ans.n % p.ans.d, d: p.ans.d }, imp = { n: p.ans.n, d: p.ans.d };
      if (k === "tomixed") {
        ok(M.check(p, mix) && !M.check(p, imp) && !M.check(p, { ...mix, n: mix.n + p.ans.d }) && !M.check(p, { ...mix, w: mix.w + 1 }), "대분수 채점 " + tag);
        ok(M.answerText(p) === `${mix.w} ${mix.n}/${mix.d}`, "대분수 정답 글자 " + tag);
      } else {
        ok(M.check(p, imp) && M.check(p, { w: "", ...imp }) && !M.check(p, mix) && !M.check(p, { n: p.ans.n + 1, d: p.ans.d }), "가분수 채점 " + tag);
        ok(M.answerText(p) === `${p.ans.n}/${p.ans.d}`, "가분수 정답 글자 " + tag);
      }
      continue;
    } else if (p.fmt === "divr") {
      const [a, b] = p.q.split(" ÷ ").map(Number);
      ok(Math.floor(a / b) === p.ans.q && a % b === p.ans.r && p.ans.r > 0, tag);
      if (k === "div21r") ok(a >= 10 && a <= 99 && b >= 2 && b <= 9, "범위 " + tag);
      if (k === "div32r") ok(a >= 100 && a <= 999 && b >= 10 && b <= 99, "범위 " + tag);
    } else {
      const v = evalExpr(p.q), a = ansR(p);
      ok(v[0] === a[0] && v[1] === a[1], tag + " (계산 " + v.join("/") + ")");
      ok(v[0] >= 0, "음수 " + tag);
      if (p.fmt === "int") ok(v[1] === 1, "자연수 아님 " + tag);
      if (p.fmt === "frac") ok(g(p.ans.n, p.ans.d) === 1, "기약분수 아님 " + tag);
    }
    // 범위
    const nums = p.q.match(/\d+(\.\d+)?/g) || [];
    if (k === "add3" || k === "sub3") ok(nums.every(x => digits(x) === 3), "자릿수 " + tag);
    if (k === "mul21") ok(digits(nums[0]) === 2 && digits(nums[1]) === 1, "자릿수 " + tag);
    if (k === "mul31") ok(digits(nums[0]) === 3 && digits(nums[1]) === 1, "자릿수 " + tag);
    if (k === "mul22") ok(digits(nums[0]) === 2 && digits(nums[1]) === 2, "자릿수 " + tag);
    if (k === "mul32") ok(digits(nums[0]) === 3 && digits(nums[1]) === 2, "자릿수 " + tag);
    if (k === "add3") { const [a, b] = nums.map(Number); ok((a % 10) + (b % 10) >= 10 || (a % 100) + (b % 100) >= 100, "받아올림 없음 " + tag); }
    if (k === "sub3") { const [a, b] = nums.map(Number); ok((a % 10) < (b % 10) || (a % 100) < (b % 100), "받아내림 없음 " + tag); }
    // 정답을 그대로 넣으면 맞다고 채점되는지
    const right = p.fmt === "divr" ? { q: p.ans.q, r: p.ans.r } : p.fmt === "frac" ? (p.ans.d === 1 ? { w: p.ans.n } : { n: p.ans.n, d: p.ans.d }) : { v: p.ans };
    ok(M.check(p, right), "정답 채점 " + tag);
    if (p.fmt === "frac" && p.ans.d > 1 && p.ans.n > p.ans.d) {   // 대분수로 넣어도 정답
      ok(M.check(p, { w: Math.floor(p.ans.n / p.ans.d), n: p.ans.n % p.ans.d, d: p.ans.d }), "대분수 채점 " + tag);
      ok(M.check(p, { n: p.ans.n * 2, d: p.ans.d * 2 }), "약분 안 한 답 채점 " + tag);
    }
    const wrong = p.fmt === "divr" ? { q: p.ans.q, r: p.ans.r + 1 } : p.fmt === "frac" ? { n: p.ans.n + 1, d: p.ans.d } : { v: String(Number(p.ans) + 1) };
    ok(!M.check(p, wrong), "오답 채점 " + tag);
  }
}
// 학년 기본 묶음
for (const g2 of [3, 4, 5, 6]) {
  const set = M.makeSet(M.DEFAULT_KINDS[g2], 20);
  ok(set.length === 20 && M.DEFAULT_KINDS[g2].every(k => M.KINDS[k] && M.KINDS[k].grade <= g2 && M.KINDS[k].grade >= g2 - 1), `초${g2} 기본 20문제 (그 학년 + 바로 아래 학년 복습만)`);
  ok(new Set(set.map(p => p.kind)).size === M.DEFAULT_KINDS[g2].length, `초${g2} 모든 종류 섞임`);
}
console.log(Object.keys(M.KINDS).length + "종류 × 1000문제 검사 · 실패: " + fails);
process.exit(fails ? 1 : 0);
