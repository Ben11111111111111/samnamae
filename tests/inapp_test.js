// 카톡·네이버·인스타 앱 안에서 열면 크롬·사파리로 자동으로 다시 열기
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const TW = fs.readFileSync(path.join(__dirname, "..", "..", "pqrs-admin", "tests", "browser", "vendor", "tailwind.global.js"), "utf8");
const FAKE = fs.readFileSync(path.join(__dirname, "fake_supabase.js"), "utf8");
const AND = "Mozilla/5.0 (Linux; Android 14; SM-S918N Build/UP1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36";
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const CASES = [
  ["카톡 (갤럭시)", AND + " KAKAOTALK 10.8.0", /^kakaotalk:\/\/web\/openExternal\?url=http%3A%2F%2Fsn\.test%2Findex\.html/, /크롬·사파리로 여는 중/],
  ["카톡 (아이폰)", IOS + " KAKAOTALK 10.8.0", /^kakaotalk:\/\/web\/openExternal\?url=/, /크롬·사파리로 여는 중/],
  ["네이버 앱 (갤럭시)", AND + " NAVER(inapp; search; 2000; 12.4.0)", /^intent:\/\/sn\.test\/index\.html#Intent;scheme=https;package=com\.android\.chrome;/, /크롬·사파리로 여는 중/],
  ["인스타 (아이폰)", IOS + " Instagram 330.0", null, /사파리로 열어 주세요/],
  ["그냥 크롬 (갤럭시)", "Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", null, /우리집 공부방/],
  ["그냥 사파리 (아이폰)", IOS.replace("Mobile/15E148", "Version/17.5 Mobile/15E148 Safari/604.1"), null, /우리집 공부방/],
];
(async () => {
  const browser = await chromium.launch({ args: ["--mute-audio"] }); let fails = 0;
  const ok = (c, m) => { console.log((c ? "✅ " : "❌ ") + m); if (!c) fails++; };
  for (const [name, ua, ext, screen] of CASES) {
    const ctx = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
    await ctx.route("**/*", route => {
      const u = route.request().url();
      if (u.startsWith("https://cdn.tailwindcss.com")) return route.fulfill({ contentType: "application/javascript", body: TW });
      if (u.includes("supabase-js")) return route.fulfill({ contentType: "application/javascript", body: FAKE });
      if (u.startsWith("http://sn.test/")) {
        const f = u.slice("http://sn.test/".length).split("?")[0] || "index.html";
        if (f === "config.js") return route.fulfill({ contentType: "application/javascript", body: 'window.SN_CONFIG={url:"https://fake.supabase.co",key:"anon"};window.SN_NO_SW=true;' });
        if (fs.existsSync(path.join(ROOT, f))) return route.fulfill({ contentType: f.endsWith(".html") ? "text/html" : "application/javascript", body: fs.readFileSync(path.join(ROOT, f)) });
      }
      return route.fulfill({ status: 204, body: "" });
    });
    await ctx.addInitScript(() => { window.SN_NO_REDIRECT = true; });   // 테스트 브라우저에는 카톡·크롬 앱이 없어서 실제로 넘어가지는 않게
    const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", e => errs.push(String(e)));
    await page.goto("http://sn.test/index.html").catch(() => {});
    await page.waitForTimeout(700);
    const got = await page.evaluate(() => window.SN_EXT || "").catch(() => "");
    ok(ext ? ext.test(got) : !got, `${name}: ${ext ? "바깥 브라우저로 열기 → " + got.slice(0, 60) : "다시 열기 안 함"}`);
    const t = await page.evaluate(() => document.body.innerText).catch(() => "");
    ok(screen.test(t), `${name}: 화면 안내 맞음`);
    ok(!errs.length, `${name}: 오류 없음 ${errs.join(" | ")}`);
    await ctx.close();
  }
  await browser.close(); console.log("실패: " + fails); process.exit(fails ? 1 : 0);
})();
