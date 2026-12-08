// 삼남매 앱: 학년별 산수 연산 문제 자동 만들기 + 채점
// 문제 = { kind, q(보여 줄 식), fmt(답 칸 종류), ans }
//   fmt: "int" 자연수 / "dec" 소수 / "frac" 분수(자연수·분자·분모 칸) / "divr" 몫·나머지 / "pick" 보기 고르기(opts)
//   form: "mixed" 대분수로 써야 정답 / "improper" 가분수로 써야 정답
(function (root) {
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));   // a~b 정수
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
  const red = (n, d) => { const g = gcd(n, d); return { n: n / g, d: d / g }; };
  const fmtNum = n => n.toLocaleString("en-US");
  // 소수: 정수(100배 등)로 계산해서 오차 없이
  const decStr = (v, places) => {
    const neg = v < 0; v = Math.abs(v);
    const p = 10 ** places, ip = Math.floor(v / p), fp = String(v % p).padStart(places, "0").replace(/0+$/, "");
    return (neg ? "-" : "") + ip + (fp ? "." + fp : "");
  };
  // 분수 보여 주기: 가분수면 대분수로 (예: 7/3 → 2 1/3)
  const fracText = ({ n, d }) => {
    if (d === 1) return String(n);
    const w = Math.floor(n / d), r = n % d;
    return w ? `${w} ${r}/${d}` : `${r}/${d}`;
  };
  const mixedText = (w, n, d) => (w ? `${w}과 ${n}/${d}` : `${n}/${d}`);

  const KINDS = {
    // ---------- 초3 ----------
    add3: { grade: 3, label: "세 자리 수 덧셈 (받아올림)", make() {
      let a, b; do { a = ri(100, 899); b = ri(100, 899); } while ((a % 10) + (b % 10) < 10 && (a % 100) + (b % 100) < 100);
      return { q: `${a} + ${b}`, fmt: "int", ans: a + b };
    } },
    sub3: { grade: 3, label: "세 자리 수 뺄셈 (받아내림)", make() {
      let a, b; do { a = ri(300, 999); b = ri(100, a - 50); } while ((a % 10) >= (b % 10) && (a % 100) >= (b % 100));
      return { q: `${a} − ${b}`, fmt: "int", ans: a - b };
    } },
    times: { grade: 3, label: "곱셈구구 섞어 풀기", make() {
      const a = ri(2, 9), b = ri(2, 9); return { q: `${a} × ${b}`, fmt: "int", ans: a * b };
    } },
    mul21: { grade: 3, label: "(두 자리 수) × (한 자리 수)", make() {
      const a = ri(12, 99), b = ri(2, 9); return { q: `${a} × ${b}`, fmt: "int", ans: a * b };
    } },
    mul31: { grade: 3, label: "(세 자리 수) × (한 자리 수)", make() {
      const a = ri(102, 999), b = ri(2, 9); return { q: `${a} × ${b}`, fmt: "int", ans: a * b };
    } },
    mul22: { grade: 3, label: "(두 자리 수) × (두 자리 수)", make() {
      const a = ri(11, 99), b = ri(11, 99); return { q: `${a} × ${b}`, fmt: "int", ans: a * b };
    } },
    div1: { grade: 3, label: "나눗셈 (곱셈구구 안에서, 나머지 없음)", make() {
      const b = ri(2, 9), c = ri(2, 9); return { q: `${b * c} ÷ ${b}`, fmt: "int", ans: c };
    } },
    div21r: { grade: 3, label: "(두 자리 수) ÷ (한 자리 수), 나머지 있음", make() {
      const b = ri(3, 9), c = ri(3, Math.floor(99 / b)), r = ri(1, b - 1);
      const a = b * c + r; if (a > 99) return KINDS.div21r.make();
      return { q: `${a} ÷ ${b}`, fmt: "divr", ans: { q: c, r } };
    } },
    fracof: { grade: 3, label: "분수만큼은 얼마? (예: 12의 2/3)", make() {
      const d = ri(2, 6), n = ri(1, d - 1), k = ri(2, d <= 3 ? 9 : 6);
      return { q: `${d * k}의 ${n}/${d}는?`, fmt: "int", ans: n * k };
    } },
    frac3: { grade: 3, label: "분모가 같은 분수 덧셈·뺄셈 (쉬운 것)", make() {
      const d = ri(3, 12);
      if (Math.random() < 0.5) { const a = ri(1, d - 1), b = ri(1, d - a); return { q: `${a}/${d} + ${b}/${d}`, fmt: "frac", ans: red(a + b, d) }; }
      const a = ri(2, d - 1), b = ri(1, a - 1); return { q: `${a}/${d} − ${b}/${d}`, fmt: "frac", ans: red(a - b, d) };
    } },
    fracname: { grade: 3, label: "진분수·가분수·대분수 알아보기", make() {
      const d = ri(2, 9), t = ri(0, 2), opts = ["진분수", "가분수", "대분수"];
      if (t === 0) return { q: `${ri(1, d - 1)}/${d} → 어떤 분수일까요?`, fmt: "pick", opts, ans: "진분수" };
      if (t === 1) return { q: `${ri(d, d * 3)}/${d} → 어떤 분수일까요?`, fmt: "pick", opts, ans: "가분수" };   // 분자=분모(예: 5/5)도 가분수
      return { q: `${mixedText(ri(1, 5), ri(1, d - 1), d)} → 어떤 분수일까요?`, fmt: "pick", opts, ans: "대분수" };
    } },
    tomixed: { grade: 3, label: "가분수를 대분수로 나타내기", make() {
      const d = ri(2, 9), w = ri(1, 5); let r; do r = ri(1, d - 1); while (gcd(r, d) !== 1);
      return { q: `${w * d + r}/${d} → 대분수로 나타내면?`, fmt: "frac", form: "mixed", ans: { n: w * d + r, d } };
    } },
    toimproper: { grade: 3, label: "대분수를 가분수로 나타내기", make() {
      const d = ri(2, 9), w = ri(1, 5); let r; do r = ri(1, d - 1); while (gcd(r, d) !== 1);
      return { q: `${mixedText(w, r, d)} → 가분수로 나타내면?`, fmt: "frac", form: "improper", ans: { n: w * d + r, d } };
    } },
    // ---------- 초4 ----------
    place: { grade: 4, label: "큰 수 자리값", make() {
      const units = [["일", 0], ["십", 1], ["백", 2], ["천", 3], ["만", 4], ["십만", 5], ["백만", 6], ["천만", 7], ["억", 8], ["십억", 9]];
      const digits = Array.from({ length: 10 }, (_, i) => (i === 9 ? ri(1, 9) : ri(0, 9)));
      const num = Number(digits.slice().reverse().join(""));
      const u = pick(units.slice(4));
      return { q: `${fmtNum(num)}에서 ${u[0]}의 자리 숫자는?`, fmt: "int", ans: digits[u[1]] };
    } },
    mul32: { grade: 4, label: "(세 자리 수) × (두 자리 수)", make() {
      const a = ri(102, 999), b = ri(11, 99); return { q: `${a} × ${b}`, fmt: "int", ans: a * b };
    } },
    div32r: { grade: 4, label: "(세 자리 수) ÷ (두 자리 수), 나머지 있음", make() {
      for (;;) {
        const b = ri(12, 89), c = ri(2, Math.floor(999 / b)), r = ri(1, b - 1), a = b * c + r;
        if (a >= 100 && a <= 999) return { q: `${a} ÷ ${b}`, fmt: "divr", ans: { q: c, r } };
      }
    } },
    fracadd: { grade: 4, label: "분모가 같은 분수 덧셈 (대분수 포함)", make() {
      const d = ri(3, 12), w1 = ri(0, 3), w2 = ri(0, 3), n1 = ri(1, d - 1), n2 = ri(1, d - 1);
      const tot = (w1 * d + n1) + (w2 * d + n2);
      return { q: `${mixedText(w1, n1, d)} + ${mixedText(w2, n2, d)}`, fmt: "frac", ans: red(tot, d) };
    } },
    fracsub: { grade: 4, label: "분모가 같은 분수 뺄셈 (대분수 포함)", make() {
      for (;;) {
        const d = ri(3, 12), w1 = ri(1, 4), w2 = ri(0, w1), n1 = ri(1, d - 1), n2 = ri(1, d - 1);
        const tot = (w1 * d + n1) - (w2 * d + n2);
        if (tot > 0) return { q: `${mixedText(w1, n1, d)} − ${mixedText(w2, n2, d)}`, fmt: "frac", ans: red(tot, d) };
      }
    } },
    decaddsub: { grade: 4, label: "소수 덧셈·뺄셈", make() {
      const p = pick([1, 2]), s = 10 ** p;
      let a = ri(1 * s, 20 * s - 1), b = ri(1 * s, 20 * s - 1);
      if (Math.random() < 0.5) return { q: `${decStr(a, p)} + ${decStr(b, p)}`, fmt: "dec", ans: decStr(a + b, p) };
      if (a < b) [a, b] = [b, a];
      if (a === b) a += 1;
      return { q: `${decStr(a, p)} − ${decStr(b, p)}`, fmt: "dec", ans: decStr(a - b, p) };
    } },
    // ---------- 초5 ----------
    gcd: { grade: 5, label: "최대공약수", make() {
      for (;;) {
        const g = ri(2, 12), a = g * ri(2, 9), b = g * ri(2, 9);
        if (a !== b && gcd(a, b) === g && a <= 99 && b <= 99) return { q: `${a}, ${b}의 최대공약수는?`, fmt: "int", ans: g };
      }
    } },
    lcm: { grade: 5, label: "최소공배수", make() {
      for (;;) {
        const a = ri(2, 15), b = ri(2, 15), l = a * b / gcd(a, b);
        if (a !== b && l <= 120 && l !== Math.max(a, b)) return { q: `${a}, ${b}의 최소공배수는?`, fmt: "int", ans: l };
      }
    } },
    reduce: { grade: 5, label: "약분 (기약분수로)", make() {
      for (;;) {
        const d0 = ri(3, 12), n0 = ri(1, d0 - 1), k = ri(2, 6);
        if (gcd(n0, d0) === 1) return { q: `${n0 * k}/${d0 * k} → 기약분수로 나타내면?`, fmt: "frac", ans: { n: n0, d: d0 }, reduce: true };
      }
    } },
    fracaddd: { grade: 5, label: "분모가 다른 분수의 덧셈", make() {
      const d1 = ri(2, 9), d2 = ri(2, 9); if (d1 === d2) return KINDS.fracaddd.make();
      const w1 = ri(0, 2), w2 = ri(0, 2), n1 = ri(1, d1 - 1), n2 = ri(1, d2 - 1);
      const tot = red((w1 * d1 + n1) * d2 + (w2 * d2 + n2) * d1, d1 * d2);
      return { q: `${mixedText(w1, n1, d1)} + ${mixedText(w2, n2, d2)}`, fmt: "frac", ans: tot };
    } },
    fracsubd: { grade: 5, label: "분모가 다른 분수의 뺄셈", make() {
      for (;;) {
        const d1 = ri(2, 9), d2 = ri(2, 9); if (d1 === d2) continue;
        const w1 = ri(1, 3), w2 = ri(0, w1), n1 = ri(1, d1 - 1), n2 = ri(1, d2 - 1);
        const num = (w1 * d1 + n1) * d2 - (w2 * d2 + n2) * d1;
        if (num > 0) return { q: `${mixedText(w1, n1, d1)} − ${mixedText(w2, n2, d2)}`, fmt: "frac", ans: red(num, d1 * d2) };
      }
    } },
    decmul: { grade: 5, label: "소수의 곱셈", make() {
      if (Math.random() < 0.5) { const a = ri(11, 99), k = ri(2, 9); return { q: `${decStr(a, 1)} × ${k}`, fmt: "dec", ans: decStr(a * k, 1) }; }
      const a = ri(11, 99), b = ri(2, 99);
      const bs = decStr(b, b < 10 ? 1 : 2) === "0" ? "0.2" : decStr(b, b < 10 ? 1 : 2);
      const bp = bs.includes(".") ? bs.split(".")[1].length : 0, bv = Number(bs.replace(".", ""));
      return { q: `${decStr(a, 1)} × ${bs}`, fmt: "dec", ans: decStr(a * bv, 1 + bp) };
    } },
    round: { grade: 5, label: "어림하기 (올림·버림·반올림)", make() {
      const n = ri(1001, 9999), how = pick(["올림", "버림", "반올림"]), [pl, u] = pick([["십", 10], ["백", 100], ["천", 1000]]);
      const ans = how === "올림" ? Math.ceil(n / u) * u : how === "버림" ? Math.floor(n / u) * u : Math.round(n / u) * u;
      return { q: `${fmtNum(n)} → ${how}하여 ${pl}의 자리까지 나타내면?`, fmt: "int", ans };
    } },
    average: { grade: 5, label: "평균 구하기", make() {
      const k = ri(3, 5), avg = ri(10, 90), xs = [];
      for (let i = 0; i < k - 1; i++) xs.push(avg + ri(-9, 9));
      xs.push(avg * k - xs.reduce((a, b) => a + b, 0));
      if (xs.some(x => x <= 0 || x > 120)) return KINDS.average.make();
      return { q: `${xs.join(", ")}의 평균은?`, fmt: "int", ans: avg };
    } },
    fracmul: { grade: 5, label: "분수의 곱셈", make() {
      const d1 = ri(2, 9), d2 = ri(2, 9), n1 = ri(1, d1 - 1) || 1, n2 = ri(1, d2 - 1) || 1;
      return { q: `${n1}/${d1} × ${n2}/${d2}`, fmt: "frac", ans: red(n1 * n2, d1 * d2) };
    } },
    // ---------- 초6 ----------
    fracdiv: { grade: 6, label: "분수의 나눗셈", make() {
      const d1 = ri(2, 9), n1 = ri(1, 2 * d1);
      if (Math.random() < 0.35) {   // 분수 ÷ 자연수
        const k = ri(2, 6); return { q: `${n1}/${d1} ÷ ${k}`, fmt: "frac", ans: red(n1, d1 * k) };
      }
      const d2 = ri(2, 9), n2 = ri(1, d2 - 1) || 1;
      return { q: `${n1}/${d1} ÷ ${n2}/${d2}`, fmt: "frac", ans: red(n1 * d2, d1 * n2) };
    } },
    decdiv: { grade: 6, label: "소수의 나눗셈", make() {
      if (Math.random() < 0.4) {   // 소수 ÷ 자연수 (나누어떨어지게)
        const k = ri(2, 9), qv = ri(11, 199);   // 답 = qv/100
        return { q: `${decStr(qv * k, 2)} ÷ ${k}`, fmt: "dec", ans: decStr(qv, 2) };
      }
      // 소수 ÷ 소수: 답은 자연수 또는 소수 한 자리
      const b = ri(2, 49), qv = pick([ri(2, 30) * 10, ri(11, 99)]);   // b/10, 답 qv/10
      return { q: `${decStr(b * qv, 2)} ÷ ${decStr(b, 1)}`, fmt: "dec", ans: decStr(qv, 1) };
    } },
    percent: { grade: 6, label: "비율과 백분율", make() {
      const t = ri(0, 2);
      if (t === 0) { const p = pick([10, 20, 25, 30, 40, 50, 60, 75]), b = ri(1, 12) * (100 / gcd(p, 100));
        return { q: `${b}의 ${p}%는?`, fmt: "int", ans: b * p / 100 }; }
      if (t === 1) { const v = ri(1, 99); return { q: `비율 ${decStr(v, 2)} → 백분율로 나타내면 몇 %?`, fmt: "int", ans: v }; }
      const b = pick([2, 4, 5, 10, 20, 25, 50]), a = ri(1, b - 1);
      return { q: `비 ${a} : ${b} → 비율을 백분율로 나타내면 몇 %?`, fmt: "int", ans: a * 100 / b };
    } },
    proportion: { grade: 6, label: "비례식과 비례배분", make() {
      if (Math.random() < 0.5) {
        const a = ri(2, 9), b = ri(2, 9), k = ri(2, 8); if (a === b) return KINDS.proportion.make();
        return { q: `비례식 ${a} : ${b} = ${a * k} : □ 에서 □는?`, fmt: "int", ans: b * k };
      }
      const a = ri(1, 7), b = ri(1, 7), k = ri(2, 12); if (a === b) return KINDS.proportion.make();
      return { q: `${(a + b) * k} → ${a} : ${b}로 비례배분하면 앞의 몫은?`, fmt: "int", ans: a * k };
    } },
    mixed: { grade: 5, label: "혼합 계산 (계산 순서)", make() {
      const t = ri(0, 2);
      if (t === 0) { const a = ri(10, 60), c = ri(2, 9), dq = ri(2, 9), e = ri(2, 6), f = ri(1, 9);
        // a + (c×dq) ÷ c × e − f
        return { q: `${a} + ${c * dq} ÷ ${c} × ${e} − ${f}`, fmt: "int", ans: a + dq * e - f }; }
      if (t === 1) { const a = ri(2, 9), b = ri(2, 15), c = ri(1, 9), d = ri(2, 6);
        return { q: `(${b} + ${c}) × ${a} − ${d * a} ÷ ${a}`, fmt: "int", ans: (b + c) * a - d }; }
      const a = ri(20, 90), b = ri(2, 9), c = ri(2, 9), d = ri(1, 20);
      const r = a - b * c + d; if (r < 0) return KINDS.mixed.make();
      return { q: `${a} − ${b} × ${c} + ${d}`, fmt: "int", ans: r };
    } },
  };

  // 학년 기본 연산 (아빠가 바꾸기 전)
  const DEFAULT_KINDS = {
    3: ["add3", "sub3", "times", "mul21", "mul31", "mul22", "div1", "div21r"],
    4: ["place", "mul32", "div32r", "fracadd", "fracsub", "decaddsub"],
    5: ["mixed", "gcd", "lcm", "reduce", "fracaddd", "fracsubd", "fracmul", "decmul", "round", "average"],
    6: ["fracdiv", "decdiv", "percent", "proportion", "fracmul", "mixed"],   // 초5 곱셈·혼합 계산은 복습으로
  };

  // 정해진 종류를 골고루 섞어 count 문제
  function makeSet(kinds, count) {
    const ks = (kinds || []).filter(k => KINDS[k]);
    if (!ks.length) return [];
    const out = [];
    for (let i = 0; i < count; i++) {
      const k = ks[i % ks.length];
      const p = KINDS[k].make();
      out.push({ kind: k, ...p });
    }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  }

  // 채점: 입력 { v } / 분수 { w, n, d } / 나눗셈 { q, r } / 고르기 { v: 고른 말 }
  const numOf = s => { const t = String(s ?? "").replace(/,/g, "").trim(); return t === "" || !/^-?\d*\.?\d+$/.test(t) ? null : t; };
  function check(p, inp) {
    inp = inp || {};
    if (p.fmt === "int") { const t = numOf(inp.v); return t !== null && Number(t) === Number(p.ans); }
    if (p.fmt === "dec") { const t = numOf(inp.v); return t !== null && Math.abs(Number(t) - Number(p.ans)) < 1e-9; }
    if (p.fmt === "pick") return String(inp.v ?? "") === p.ans;
    if (p.fmt === "divr") return Number(numOf(inp.q)) === p.ans.q && Number(numOf(inp.r) ?? 0) === p.ans.r && numOf(inp.q) !== null;
    if (p.fmt === "frac") {
      const w = Number(numOf(inp.w) ?? 0), n = numOf(inp.n), d = numOf(inp.d);
      if (n === null && d === null) return p.ans.d === 1 && w === p.ans.n;   // 자연수 답
      if (n === null || d === null || Number(d) === 0) return false;
      if (p.reduce && (gcd(Number(n), Number(d)) !== 1 || w)) return false;   // 약분 문제는 기약분수로 써야 정답
      if (p.form === "mixed" && !(w >= 1 && Number(n) >= 1 && Number(n) < Number(d))) return false;   // 대분수로 써야 정답
      if (p.form === "improper" && (w || Number(n) < Number(d))) return false;   // 가분수로 써야 정답
      const tn = w * Number(d) + Number(n), td = Number(d);
      return tn * p.ans.d === p.ans.n * td;   // 같은 크기면 정답 (약분 안 해도 맞음)
    }
    return false;
  }
  function answerText(p) {
    if (p.fmt === "divr") return `몫 ${p.ans.q}, 나머지 ${p.ans.r}`;
    if (p.fmt === "frac") return p.form === "improper" ? `${p.ans.n}/${p.ans.d}` : fracText(p.ans);
    return String(p.ans);
  }
  root.SN_MATH = { KINDS, DEFAULT_KINDS, makeSet, check, answerText, fracText, _red: red, _decStr: decStr };
})(typeof window !== "undefined" ? window : globalThis);
