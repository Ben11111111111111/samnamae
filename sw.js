// 우리집 공부방: 홈 화면 앱용 서비스 워커
// 앱 파일은 인터넷이 되면 항상 새 것을 받고(고친 내용이 바로 보이게), 끊겼을 때만 저장해 둔 것을 씀.
// Supabase 기록(로그인·과제·포인트)은 저장하지 않음.
const CACHE = "sn-app-v11";
const FILES = ["./", "./index.html", "./config.js", "./content/math.js", "./content/story.js", "./content/story_ui.js", "./content/words.js", "./content/reading.js", "./content/reading_more3.js", "./content/reading_more4.js", "./content/audio.js", "./content/play.js", "./content/hangul.js", "./content/practice.js",
  "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;   // Supabase·CDN은 건드리지 않음
  e.respondWith(
    fetch(e.request).then(r => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});
