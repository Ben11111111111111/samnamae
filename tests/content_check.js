// 단어·지문 파일 검사 (형식·개수·중복·정답 번호)
const fs = require("fs"), path = require("path");
global.window = {};
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; if (fails < 30) console.log("❌ " + m); } };
const ROOT = path.join(__dirname, "..");
const counts = [];
if (fs.existsSync(path.join(ROOT, "content/words.js"))) {
  require(path.join(ROOT, "content/words.js"));
  const W = window.SN_WORDS || {};
  ok(["3", "4", "5", "6"].every(g => Array.isArray(W[g]) && W[g].length >= 100), "학년 3·4·5·6 단어 목록");
  const seen = new Map();
  for (const g of Object.keys(W)) {
    W[g].forEach((w, i) => {
      ok(w && String(w.en || "").trim() && String(w.ko || "").trim(), `단어 빈칸 초${g} ${i + 1}번`);
      const k = String(w.en).trim().toLowerCase();
      ok(!seen.has(k), `단어 중복 '${w.en}' (초${seen.get(k)}·초${g})`); seen.set(k, g);
    });
    counts.push(`단어 초${g} ${W[g].length}개`);
  }
} else counts.push("단어 파일 아직 없음");
if (fs.existsSync(path.join(ROOT, "content/reading.js"))) {
  require(path.join(ROOT, "content/reading.js"));
  for (const extra of ["content/reading_more3.js", "content/reading_more4.js"]) if (fs.existsSync(path.join(ROOT, extra))) require(path.join(ROOT, extra));
  const R = window.SN_READING || {};
  const ids = new Set(), titles = new Map();
  for (const g of ["3", "4", "5", "6"]) {
    ok(Array.isArray(R[g]) && R[g].length >= 1, `지문 초${g}`);
    (R[g] || []).forEach(p => {
      ok(!ids.has(p.id), "지문 id 중복 " + p.id); ids.add(p.id);
      ok(!titles.has(p.title), `지문 제목 중복 '${p.title}' (${titles.get(p.title)}·${p.id})`); titles.set(p.title, p.id);
      ok(p.title && p.text && p.text.length > 100, "지문 내용 " + p.id);
      ok(Array.isArray(p.questions) && p.questions.length === 4, "문제 4개 " + p.id);
      (p.questions || []).forEach((q, i) => {
        ok(["main", "detail", "vocab", "infer"].includes(q.type), `문제 종류 ${p.id}-${i + 1}`);
        ok(Array.isArray(q.choices) && q.choices.length === 4 && q.choices.every(c => String(c).trim()), `보기 4개 ${p.id}-${i + 1}`);
        ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3, `정답 번호 ${p.id}-${i + 1}`);
        ok(String(q.why || "").trim(), `정답 이유 ${p.id}-${i + 1}`);
      });
    });
    counts.push(`지문 초${g} ${(R[g] || []).length}편`);
  }
} else counts.push("지문 파일 아직 없음");
console.log(counts.join(" · ") + " · 실패: " + fails);
process.exit(fails ? 1 : 0);
